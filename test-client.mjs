// Simulates Twilio ConversationRelay messages so the server can be tested without a phone.
import WebSocket from 'ws';
const ws = new WebSocket(`ws://localhost:${process.env.PORT || 8080}/relay`);
const lines = ['Hello Marrow, who are you?', 'What is the first riddle?', 'Is the answer breath?'];
ws.on('open', async () => {
  ws.send(JSON.stringify({ type: 'setup', callSid: 'CAtest', from: '+15555550100' }));
  for (const l of lines) { ws.send(JSON.stringify({ type: 'prompt', voicePrompt: l, lang: 'en-US', last: true })); await new Promise((r) => { let out = ''; const h = (m) => { const j = JSON.parse(m); out += j.token; if (j.last) { ws.off('message', h); console.log('> ' + l + '\n< ' + out + '\n'); r(); } }; ws.on('message', h); }); }
  ws.close();
});
