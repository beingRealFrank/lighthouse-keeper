import http from 'node:http';
let n = 0;
http.createServer((req, res) => {
  let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => {
    n++; const m = JSON.parse(b); console.log('fake got', req.headers['x-api-key'], m.messages.length, 'msgs');
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const ev = (o) => res.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
    ev({ type: 'message_start', message: { usage: { input_tokens: 1000000 } } });
    for (const t of ['Ah, ', 'traveller, ', 'the tide *turns*.']) ev({ type: 'content_block_delta', delta: { type: 'text_delta', text: t } });
    ev({ type: 'message_delta', usage: { output_tokens: 1000000 } });
    ev({ type: 'message_stop' }); res.end();
  });
}).listen(9911, () => console.log('fake up'));
