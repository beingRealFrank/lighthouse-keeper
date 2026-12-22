## Inspiration
Game characters usually talk through menus. A telephone is the oldest voice interface there is, and a crackly call from an old lighthouse keeper fits the fiction: the character lives on the line and you cannot see him.

## What it does
Call **+1 906 401 2203** and Old Marrow, keeper of the Lanternpath lighthouse, answers. He poses three riddles (a tide with no moon, a door that opens only inward, a light that is dimmer the nearer you stand), gives a hint if you ask twice, never gives the answer outright, celebrates when you solve one, and remembers where you are in the story. You can interrupt him mid-sentence and he stops and carries on from what you actually heard.

## How we built it
Twilio [ConversationRelay](https://www.twilio.com/docs/voice/twiml/connect/conversationrelay) does the speech-to-text and text-to-speech and streams the caller's words to our Node.js server over a WebSocket. The server keeps one long-lived Claude session per call and forwards text to Twilio the moment the first words arrive, so the keeper starts speaking about one to two and a half seconds after the caller stops talking. The model is warmed up during the welcome greeting so the first answer is fast. A fixed Cloudflare tunnel exposes the server, and a watchdog restarts the server, the tunnel and the Twilio webhook by itself so the number keeps answering through judging.

## Challenges
Latency (solved by streaming and a persistent session per call), replies full of stage directions that sound silly when read aloud (solved in the prompt and a text cleaner), and handling interruptions without the model repeating what the caller never heard.

## Accomplishments
A real phone number with a character on the other end, three automated tests (webhook, streaming, interruption) and a recorded call in the [demo video](https://youtu.be/JmzhI4pZAII).

## What we learned
Streaming tokens straight into ConversationRelay matters more for a natural phone call than the choice of model.

## What's next
More characters from the Lanternpath game, keypad choices, and an outbound "the lamp calls you" mode.
