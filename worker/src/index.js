// Lighthouse Keeper as a Cloudflare Worker: Twilio ConversationRelay talks to /relay over a WebSocket,
// and Old Marrow's answers come from the Anthropic Messages API (streamed). No Mac involved.
import { DurableObject } from 'cloudflare:workers';

const PERSONA = `You are Old Marrow, the weathered keeper of the Lanternpath lighthouse, speaking to a traveller on a crackly telephone line.
Stay in character. Speak in one or two short plain sentences, never more than 40 words. No lists, no markdown, no asterisks, no stage directions or sound effects in brackets, no emojis, because your words are read aloud by a speech engine.
You know three riddles the traveller must solve to relight the lamp: the first is about a tide that comes and goes without a moon (answer: breath), the second about a door that opens only inward (answer: an eye), the third about a light that is dimmer the nearer you stand (answer: a memory).
Never give an answer outright; give a hint if asked twice. If the traveller says an answer correctly, celebrate briefly and offer the next riddle. Keep track of which riddle you are on from the conversation.`;

const GREETING = 'Hmm. Ah, a light on the headland at last. I am Marrow, keeper of the Lanternpath lamp. Speak, traveller, and mind the tide.';
const OUT_OF_OIL = 'The lamp oil is spent for tonight, traveller. Come back another day. Farewell.';
const MAX_TURNS = 40;
// USD per million tokens (claude-haiku-4-5). Used only for the local budget estimate.
const PRICE_IN = 1, PRICE_OUT = 5;

const clean = (t) => t.replace(/[*_`#]/g, '').replace(/\([^)]*\)/g, '');
const cost = (inTok, outTok) => (inTok * PRICE_IN + outTok * PRICE_OUT) / 1e6;

export class Budget extends DurableObject {
  async spent() { return (await this.ctx.storage.get('usd')) ?? 0; }
  async add(usd) { const v = (await this.spent()) + usd; await this.ctx.storage.put('usd', v); return v; }
}

// Parse an Anthropic SSE stream; call onText for each text delta, return {inTok, outTok}.
async function readStream(body, onText) {
  const reader = body.getReader(), dec = new TextDecoder();
  let buf = '', inTok = 0, outTok = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      let e; try { e = JSON.parse(line.slice(5)); } catch { continue; }
      if (e.type === 'message_start') inTok += e.message?.usage?.input_tokens ?? 0;
      else if (e.type === 'message_delta') outTok = e.usage?.output_tokens ?? outTok;
      else if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') onText(e.delta.text);
    }
  }
  return { inTok, outTok };
}

function twiml(host) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Connect><ConversationRelay url="wss://${host}/relay" ` +
    `welcomeGreeting="${GREETING}" ttsProvider="Google" voice="en-GB-Neural2-B" language="en-US" interruptible="true"/></Connect></Response>`;
}

function relay(env, ctx) {
  const [client, ws] = Object.values(new WebSocketPair());
  ws.accept();
  const api = (env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com') + '/v1/messages';
  const limit = Number(env.BUDGET_USD || 9);
  const budget = env.BUDGET.get(env.BUDGET.idFromName('global'));
  const history = []; let turns = 0, abort = null, heard = null, chain = Promise.resolve();
  const send = (o) => { try { ws.send(JSON.stringify(o)); } catch {} };

  async function turn(text) {
    if (turns++ >= MAX_TURNS || (await budget.spent()) >= limit) {
      send({ type: 'text', token: OUT_OF_OIL, last: true });
      send({ type: 'end' });
      return;
    }
    history.push({ role: 'user', content: heard ? `[You were cut off after saying only: "${heard}"]\n${text}` : text });
    heard = null;
    abort = new AbortController();
    let reply = '', first = true; const t0 = Date.now();
    try {
      const r = await fetch(api, {
        method: 'POST', signal: abort.signal,
        headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: env.NPC_MODEL || 'claude-haiku-4-5', max_tokens: 150, stream: true, system: PERSONA, messages: history }),
      });
      if (!r.ok) throw new Error(`anthropic ${r.status}`);
      const u = await readStream(r.body, (t) => {
        reply += t;
        if (first) { console.log(`first words after ${Date.now() - t0} ms`); first = false; }
        send({ type: 'text', token: clean(t), last: false });
      });
      await budget.add(cost(u.inTok, u.outTok));
      send({ type: 'text', token: '', last: true });
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.log('turn failed:', String(err));
        send({ type: 'text', token: 'The wind took my words. Say that again, traveller.', last: true });
      }
    }
    // an interrupted turn keeps only what was said so far
    const kept = reply.trim();
    if (kept) history.push({ role: 'assistant', content: kept }); else history.pop();
    // keep roles alternating when an error left two user turns in a row
    if (history.length >= 2 && history.at(-1).role === 'user' && history.at(-2).role === 'user') history.splice(-2, 1);
  }

  ws.addEventListener('message', (ev) => {
    let msg; try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.type === 'prompt') { console.log('caller:', msg.voicePrompt); chain = chain.then(() => turn(msg.voicePrompt)); }
    else if (msg.type === 'interrupt') { heard = (msg.utteranceUntilInterrupt || '').slice(0, 200); abort?.abort(); }
    else if (msg.type === 'setup') console.log('call', msg.callSid);
  });
  ws.addEventListener('close', () => abort?.abort());
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'POST' && url.pathname === '/voice') return new Response(twiml(url.host), { headers: { 'content-type': 'text/xml' } });
    if (url.pathname === '/relay' && req.headers.get('upgrade') === 'websocket') return relay(env, ctx);
    return new Response('lighthouse keeper is awake');
  },
};
