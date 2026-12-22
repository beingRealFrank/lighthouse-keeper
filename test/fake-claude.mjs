#!/usr/bin/env node
// Stand-in for the claude CLI: reads stream-json user lines and answers with text deltas then a result.
import readline from 'node:readline';
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (l) => {
  const m = JSON.parse(l); const said = m.message.content[0].text;
  for (const w of [`You said: `, said.slice(0, 200), `.`]) console.log(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: w } } }));
  console.log(JSON.stringify({ type: 'result', result: 'done' }));
});
