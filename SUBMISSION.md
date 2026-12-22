# Lighthouse Keeper: Devpost submission, in form order

Everything below is ready to paste. Every URL is under 255 characters. Track: **Track 2, The Voice-First NPC**.

## 1. Project name
Lighthouse Keeper

## 2. Elevator pitch (tagline)
A game character you can phone: call a number and talk Old Marrow through three riddles.

## 3. Thumbnail (3:2 PNG, 1500x1000)
Upload from the repo: https://raw.githubusercontent.com/beingRealFrank/lighthouse-keeper/main/thumbnail.png

## 4. About the project (paste as raw markdown)
```markdown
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
```

## 5. Built with
Twilio ConversationRelay, Twilio Voice, Node.js, WebSocket (ws), Claude (Anthropic), Cloudflare Tunnel

## 6. "Try it out" links (one per field, each under 255 characters)
- Code repository: https://github.com/beingRealFrank/lighthouse-keeper
- Phone number to dial: tel:+19064012203  (also written out: +1 906 401 2203)

## 7. Video demo link (public YouTube, 2:02, under the 3-minute limit)
https://youtu.be/JmzhI4pZAII

## 8. Image gallery (3:2 PNGs, 1500x1000)
- https://raw.githubusercontent.com/beingRealFrank/lighthouse-keeper/main/screenshots/01-test-call.png
- https://raw.githubusercontent.com/beingRealFrank/lighthouse-keeper/main/screenshots/02-how-it-works.png
- https://raw.githubusercontent.com/beingRealFrank/lighthouse-keeper/main/screenshots/03-call-the-keeper.png

## 9. Track
Track 2: The Voice-First NPC

## 10. Testing instructions for judges
Call +1 906 401 2203 from any phone and say hello. No login or setup needed. Try interrupting, ask for a hint twice, and answer "breath" to the first riddle. The number is live through February 16, 2027.

## 11. Which AI tools did you use? (answer truthfully, as on the form)
Claude (Anthropic) is the live "brain" of the character during calls, and Claude, used through Claude Code, was also used to write and test the code and this submission text. ElevenLabs text-to-speech generated the narration in the demo video. Twilio's ConversationRelay provides the caller-facing speech recognition and voice.

## 12. Other checks
New project created for this hackathon during the submission period. Your own answers on the form: date-of-birth/eligibility boxes and any skills/likelihood dropdowns.
