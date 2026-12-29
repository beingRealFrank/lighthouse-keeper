import WebSocket from 'ws';
const ws = new WebSocket('ws://127.0.0.1:8787/relay');
const out = []; let turns = 0;
ws.on('open', () => { ws.send(JSON.stringify({ type: 'setup', callSid: 'CAtest' })); ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'hello' })); });
ws.on('message', (d) => { const m = JSON.parse(d.toString()); out.push(m); console.log(JSON.stringify(m));
  if (m.last) { if (++turns < 3) ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'again ' + turns })); else setTimeout(() => process.exit(0), 300); } });
setTimeout(() => { console.log('timeout'); process.exit(1); }, 15000);
