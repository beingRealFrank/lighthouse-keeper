# Lighthouse Keeper: a phone-callable NPC (Twilio Voice AI Hackathon)

> ## Call it
> **Dial +1 906 401 2203** and talk to Old Marrow, keeper of a dark lighthouse. [Watch the demo video](https://youtu.be/JmzhI4pZAII).
> Submission text: [SUBMISSION.md](SUBMISSION.md). The number answers from a Cloudflare Worker (see `worker/`); `server.mjs` is the original Node version that ran on a laptop.


Call a number and talk to Old Marrow, the keeper of the Lanternpath lighthouse. He poses three riddles, gives hints, and reacts when you answer.
Built on **Twilio ConversationRelay**: Twilio does the speech-to-text and text-to-speech and streams the caller's words to this
server over a WebSocket; the server streams Marrow's reply back token by token so speech starts within about a second.

* `server.mjs`: HTTP `/voice` returns the TwiML (`<Connect><ConversationRelay>`), WebSocket `/relay` handles `setup`, `prompt`, `interrupt`, `dtmf`.
* One long-lived `claude` process per call (`claude -p --input-format stream-json --output-format stream-json --include-partial-messages`), so there is no per-turn start-up and text deltas are forwarded as they arrive.
* `test-client.mjs`: simulates Twilio's messages so you can test with no phone.

```bash
npm install
export PUBLIC_HOST=your-tunnel-host CLAUDE_BIN=claude
node server.mjs                       # then point the Twilio number's voice webhook at https://$PUBLIC_HOST/voice
node test-client.mjs                  # local test without Twilio
```
Measured locally with Haiku: first words about 0.7 to 1.1 s after the caller stops talking (about 3.5 s on the first turn, covered by the welcome greeting).

## Tests
`npm test` boots the server against a fake `claude` binary and checks the TwiML webhook and that the WebSocket streams text tokens and ends with `last: true` (no phone, no network).

Interruption: when Twilio sends an `interrupt` message the server drops the rest of that reply and tells the model, on the next turn, what the caller actually heard (`utteranceUntilInterrupt`). Model turns are serialized per call so an interrupted turn finishes before the next user message goes in.
