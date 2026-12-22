// Lighthouse Keeper: a phone-callable NPC built on Twilio ConversationRelay.
// Twilio handles speech-to-text and text-to-speech; this server receives the caller's words over a
// WebSocket and answers with text. The "brain" is the claude CLI in print mode.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 8080;
const HOST = process.env.PUBLIC_HOST;           // e.g. abc.trycloudflare.com (no scheme)
const CLAUDE = process.env.CLAUDE_BIN || 'claude';
const MODEL = process.env.NPC_MODEL || 'haiku';

const PERSONA = `You are Old Marrow, the weathered keeper of the Lanternpath lighthouse, speaking to a traveller on a crackly telephone line.
Stay in character. Speak in one or two short plain sentences, never more than 40 words. No lists, no markdown, no asterisks, no stage directions or sound effects in brackets, no emojis, because your words are read aloud by a speech engine.
You know three riddles the traveller must solve to relight the lamp: the first is about a tide that comes and goes without a moon (answer: breath), the second about a door that opens only inward (answer: an eye), the third about a light that is dimmer the nearer you stand (answer: a memory).
Never give an answer outright; give a hint if asked twice. If the traveller says an answer correctly, celebrate briefly and offer the next riddle. Keep track of which riddle you are on from the conversation.`;

const sessions = new Map();   // callSid -> { proc, buf, onText, onDone }

// One long-lived claude process per call (stream-json in and out), so there is no start-up cost per turn
// and text is forwarded to the caller's speech engine the moment the first words arrive.
function startBrain() {
  const proc = spawn(CLAUDE, ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--include-partial-messages', '--verbose',
    '--model', MODEL, '--tools', '', '--strict-mcp-config', '--no-session-persistence', '--disable-slash-commands', '--system-prompt', PERSONA],
    { stdio: ['pipe', 'pipe', 'ignore'] });
  const brain = { proc, onText: null, onDone: null };
  let buf = '';
  proc.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      try {
        const e = JSON.parse(line);
        if (e.type === 'stream_event' && e.event?.type === 'content_block_delta' && e.event.delta?.type === 'text_delta') brain.onText?.(e.event.delta.text);
        else if (e.type === 'result') brain.onDone?.();
      } catch {}
    }
  });
  return brain;
}
const clean = (t) => t.replace(/[*_`#]/g, '').replace(/\([^)]*\)/g, '');
async function say(brain, text, ws) {
  // one model turn at a time: an interrupted turn must finish (its output is dropped) before the next user message is sent
  while (brain.turn) await brain.turn;
  let release; brain.turn = new Promise((r) => (release = r));
  const done = () => { brain.turn = null; release(); };
  return new Promise((resolve) => {
    let first = true; const t0 = Date.now();
    brain.interrupted = false;
    if (brain.heard) { text = `[You were cut off after saying only: "${brain.heard}"]\n${text}`; brain.heard = null; }
    brain.onText = (t) => { if (brain.interrupted) return; if (first) { console.log(`first words after ${Date.now() - t0} ms`); first = false; } ws.send(JSON.stringify({ type: 'text', token: clean(t), last: false })); };
    brain.onDone = () => { if (!brain.interrupted) ws.send(JSON.stringify({ type: 'text', token: '', last: true })); console.log(`reply done in ${Date.now() - t0} ms`); done(); resolve(); };
    brain.proc.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } }) + '\n');
  });
}

// POST /voice  -> TwiML that hands the call to ConversationRelay
const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/voice')) {
    const host = HOST || req.headers.host;
    res.writeHead(200, { 'Content-Type': 'text/xml' });
    res.end(`<?xml version="1.0" encoding="UTF-8"?><Response><Connect><ConversationRelay url="wss://${host}/relay" ` +
      `welcomeGreeting="Ah, a light on the headland at last. I am Marrow, keeper of the Lanternpath lamp. Speak, traveller, and mind the tide." ` +
      `ttsProvider="Google" voice="en-GB-Neural2-B" language="en-US" interruptible="true"/></Connect></Response>`);
    return;
  }
  res.writeHead(200); res.end('lighthouse keeper is awake');
});

const wss = new WebSocketServer({ server, path: '/relay' });
wss.on('connection', (ws) => {
  let sid = 'local', brain = null;
  ws.on('message', async (raw) => {
    const msg = JSON.parse(raw.toString());
    if (msg.type === 'setup') { sid = msg.callSid || sid; brain = startBrain(); sessions.set(sid, brain); console.log('call', sid);
      // warm the model while the welcome greeting plays, so the caller's first turn is fast (output discarded)
      say(brain, '[The call has just connected. Reply with the single word: ready]', { send() {} }).catch(() => {}); }
    else if (msg.type === 'prompt' && brain) { console.log('caller:', msg.voicePrompt); await say(brain, msg.voicePrompt, ws); }
    else if (msg.type === 'interrupt' && brain) { brain.interrupted = true; brain.heard = (msg.utteranceUntilInterrupt || '').slice(0, 200); console.log('interrupted at:', brain.heard); }
    else if (msg.type === 'dtmf') console.log('dtmf', msg.digit);
  });
  ws.on('close', () => { brain?.proc.kill(); sessions.delete(sid); });
});
server.listen(PORT, () => console.log('listening on', PORT));
