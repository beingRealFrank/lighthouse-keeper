## Inspiration
Game characters usually talk through menus. A telephone is the oldest voice interface there is, and a crackly call from an old lighthouse keeper fits the fiction: the character lives on the line and you cannot see him.

## What it does
Call **+1 906 401 2203** and Old Marrow, keeper of the Lanternpath lighthouse, answers. He poses three riddles (a tide with no moon, a door that opens only inward, a light that is dimmer the nearer you stand), gives a hint if you ask twice, never gives the answer outright, celebrates when you solve one, and remembers where you are in the story. You can interrupt him mid-sentence and he stops and carries on from what you actually heard.

## How we built it
Twilio [ConversationRelay](https://www.twilio.com/docs/voice/twiml/connect/conversationrelay) does the speech-to-text and text-to-speech and streams the caller's words to a Cloudflare Worker over a WebSocket. The Worker keeps the conversation for each call, sends it to the Claude API (Haiku) and forwards the text to Twilio as it streams in, so the keeper starts speaking about one to two seconds after the caller stops talking. The welcome greeting covers the first-turn start-up. The whole thing runs on Cloudflare, with no server of our own, and a built-in spending limit stops the model calls if the budget runs out.

## Challenges
Latency (solved by streaming and a conversation history kept per call), replies full of stage directions that sound silly when read aloud (solved in the prompt and a text cleaner), and handling interruptions without the model repeating what the caller never heard.

## Accomplishments
A real phone number with a character on the other end, three automated tests (webhook, streaming, interruption) and a recorded call in the [demo video](https://youtu.be/JmzhI4pZAII).

## What we learned
Streaming tokens straight into ConversationRelay matters more for a natural phone call than the choice of model.

## What's next
More characters from the Lanternpath game, keypad choices, and an outbound "the lamp calls you" mode.
