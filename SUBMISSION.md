# Lighthouse Keeper: Twilio Voice AI Hackathon packet (draft, fill <...> after the live test)

Name: Lighthouse Keeper
Track: Track 2, The Voice-First NPC
Tagline: Phone the keeper of a dark lighthouse and talk your way through three riddles to relight the lamp.
Repo (public): https://github.com/beingRealFrank/lighthouse-keeper
Phone number to dial: +1 906 401 2203   (inbound dial-in; no outbound trigger)
Demo video (YouTube, <3 min): https://youtu.be/JmzhI4pZAII
Built with: Twilio ConversationRelay (STT/TTS handled by Twilio), Node.js + ws, Claude (Haiku) streamed through the claude CLI, cloudflared tunnel.

## Inspiration
Game NPCs usually talk through menus. A phone line is the oldest voice interface there is, and a crackly call from an old lighthouse keeper fits the fiction: the character lives on the line and you cannot see him.

## What it does
You call a number and Old Marrow, keeper of the Lanternpath lighthouse, answers. He poses three riddles (a tide with no moon, a door that opens only inward, a light dimmer the nearer you stand), gives hints if you ask twice, never gives the answer outright, celebrates when you solve one, and remembers where you are in the story. You can interrupt him mid-sentence.

## How we built it
ConversationRelay does speech-to-text and text-to-speech and streams the caller's words to our server over a WebSocket. The server keeps one long-lived Claude process per call (stream-json in and out), so there is no per-turn start-up cost, and forwards text deltas to Twilio the moment they arrive so speech starts about a second after the caller stops talking (about 0.7 to 1.1 s measured locally; the first turn is covered by the welcome greeting). The persona prompt keeps replies to one or two sentences with no markdown or stage directions, because the text is read aloud. A cron watchdog keeps the server and the tunnel up and repoints the Twilio number if the tunnel URL changes.

## Challenges
Latency (solved by streaming and a persistent process), model replies full of asterisks and stage directions that sound silly when spoken (solved in the prompt and a text cleaner), and keeping a free trial-tier phone line reachable for judges.

## What's next
More characters from the Lanternpath game, DTMF choices, and an outbound "the lamp calls you" mode.

## Testing instructions
Dial +1 906 401 2203 from any phone and say hello. Try interrupting, ask for a hint twice, and answer "breath" to the first riddle.
