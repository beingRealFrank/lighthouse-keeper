# Lighthouse Keeper on Cloudflare Workers

`src/index.js`: POST /voice returns the ConversationRelay TwiML; /relay is the WebSocket. Replies stream from the Anthropic Messages API (Haiku). A Durable Object keeps an estimated spend total; at BUDGET_USD (9) the keeper says a goodbye line and hangs up instead of calling the API. Calls are also capped at 40 turns.

Secret: `ANTHROPIC_API_KEY`, set with `wrangler secret put` (value on stdin). Never in the repo.
Local test: `node test/fake-anthropic.mjs` and `npx wrangler dev --var ANTHROPIC_API_KEY:x --var ANTHROPIC_BASE_URL:http://127.0.0.1:9911`, then `node test/client.mjs`.
