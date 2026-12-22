import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';

const PORT = 8099;
async function boot() {
  const p = spawn('node', ['server.mjs'], { env: { ...process.env, PORT: String(PORT), CLAUDE_BIN: new URL('./fake-claude.mjs', import.meta.url).pathname }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r) => p.stdout.on('data', (d) => /listening/.test(String(d)) && r()));
  return p;
}

test('voice webhook returns ConversationRelay TwiML', async () => {
  const p = await boot();
  try {
    const r = await fetch(`http://localhost:${PORT}/voice`, { method: 'POST' });
    const xml = await r.text();
    assert.match(xml, /<ConversationRelay /); assert.match(xml, /wss:\/\/localhost:8099\/relay/); assert.match(xml, /interruptible="true"/);
  } finally { p.kill(); }
});

test('relay streams text tokens and ends with last:true', async () => {
  const p = await boot();
  try {
    const ws = new WebSocket(`ws://localhost:${PORT}/relay`); await new Promise((r) => ws.on('open', r));
    ws.send(JSON.stringify({ type: 'setup', callSid: 'CAtest' }));
    ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'hello keeper', last: true }));
    const toks = []; await new Promise((r) => ws.on('message', (m) => { const j = JSON.parse(m); toks.push(j); if (j.last) r(); }));
    assert.ok(toks.length >= 3); assert.equal(toks.at(-1).last, true);
    assert.match(toks.map((t) => t.token).join(''), /You said: hello keeper/);
    ws.close();
  } finally { p.kill(); }
});

test('interrupt stops further tokens and the next turn is told what was heard', async () => {
  const p = await boot();
  try {
    const ws = new WebSocket(`ws://localhost:${PORT}/relay`); await new Promise((r) => ws.on('open', r));
    ws.send(JSON.stringify({ type: 'setup', callSid: 'CAint' }));
    ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'first', last: true }));
    await new Promise((r) => { const h = (m) => { if (JSON.parse(m).last) { ws.off('message', h); r(); } }; ws.on('message', h); });
    ws.send(JSON.stringify({ type: 'interrupt', utteranceUntilInterrupt: 'Ah, traveller' }));
    await new Promise((r) => setTimeout(r, 300));
    const got = []; const h = (m) => got.push(JSON.parse(m)); ws.on('message', h);
    ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'second', last: true }));
    await new Promise((r) => { const iv = setInterval(() => { if (got.some((x) => x.last)) { clearInterval(iv); r(); } }, 50); });
    assert.match(got.map((x) => x.token).join(''), /cut off after saying only: "Ah, traveller"/);
    ws.close();
  } finally { p.kill(); }
});
