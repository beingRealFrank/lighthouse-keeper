#!/bin/bash
# Keeps the Lighthouse Keeper reachable: server up, cloudflared quick tunnel up, Twilio number webhook pointing at the tunnel.
# Needs: Twilio creds in Keychain (clio.twilio_sid, clio.twilio_token) and the number's SID in state/twilio-number-sid.
# Run from cron every 5 minutes (cron cannot read the Keychain: creds come from `wlt secret raw`).
set -u
export PATH=/opt/homebrew/bin:/Users/frank/.nvm/versions/node/v24.22.3/bin:/Users/frank/.local/bin:$PATH
D=/Users/frank/work/contests/entries/twilio-voice/lighthouse-keeper; S=/Users/frank/work/contests/state; WLT=/Users/frank/code/clio/bin/wlt
mkdir -p $S; LOG=$S/tunnel.log
SID=$($WLT secret raw --service clio.twilio_sid 2>/dev/null); TOK=$($WLT secret raw --service clio.twilio_token 2>/dev/null)
NUM=$(cat $S/twilio-number-sid 2>/dev/null)
tmux has-session -t keeper 2>/dev/null || tmux new-session -d -s keeper "cd $D && CLAUDE_BIN=/Users/frank/.local/bin/claude PORT=8080 node server.mjs >> $S/keeper.log 2>&1"
if ! pgrep -f "cloudflared tunnel --url http://localhost:8080" >/dev/null; then
  nohup cloudflared tunnel --url http://localhost:8080 >> $LOG 2>&1 &
  sleep 12
fi
URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' $LOG | tail -1)
[ -z "$URL" ] && exit 1
if [ "$URL" != "$(cat $S/tunnel-url 2>/dev/null)" ] && [ -n "$SID" ] && [ -n "$TOK" ] && [ -n "$NUM" ]; then
  curl -s -u "$SID:$TOK" -X POST "https://api.twilio.com/2010-04-01/Accounts/$SID/IncomingPhoneNumbers/$NUM.json" \
    --data-urlencode "VoiceUrl=$URL/voice" --data-urlencode "VoiceMethod=POST" >/dev/null && echo "$URL" > $S/tunnel-url
fi
echo "$(date -u +%FT%TZ) ok $URL"
