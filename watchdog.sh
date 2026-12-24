#!/bin/bash
# Keeps the Lighthouse Keeper reachable at https://keeper.tagwrightpdf.com (named Cloudflare tunnel, fixed address):
# server up (tmux 'keeper'), tunnel up, Twilio number webhook pointing at it. Run from cron (cronrun) every 5 min and @reboot.
set -u
export PATH=/opt/homebrew/bin:/Users/frank/.nvm/versions/node/v24.22.3/bin:/Users/frank/.local/bin:$PATH
D=/Users/frank/work/contests/entries/twilio-voice/lighthouse-keeper; S=/Users/frank/work/contests/state; WLT=/Users/frank/code/clio/bin/wlt
HOST=keeper.tagwrightpdf.com; mkdir -p $S
tmux has-session -t keeper 2>/dev/null || tmux new-session -d -s keeper "cd $D && CLAUDE_BIN=/Users/frank/.local/bin/claude PORT=8080 node server.mjs >> $S/keeper.log 2>&1"
pgrep -f "cloudflared tunnel --config /Users/frank/.cloudflared/config-keeper.yml" >/dev/null || nohup cloudflared tunnel --config /Users/frank/.cloudflared/config-keeper.yml run lighthouse-keeper >> $S/tunnel.log 2>&1 &
sleep 5
# Secrets are read only when the webhook actually needs setting: each read costs 1Password quota (clio-agents#188).
if [ "$(cat $S/webhook-set 2>/dev/null)" != "https://$HOST/voice" ]; then
SID=$($WLT secret raw --service clio.twilio_sid 2>/dev/null); TOK=$($WLT secret raw --service clio.twilio_token 2>/dev/null); NUM=$(cat $S/twilio-number-sid 2>/dev/null)
if [ -n "$SID" ] && [ -n "$TOK" ] && [ -n "$NUM" ]; then
  curl -s -u "$SID:$TOK" -X POST "https://api.twilio.com/2010-04-01/Accounts/$SID/IncomingPhoneNumbers/$NUM.json" --data-urlencode "VoiceUrl=https://$HOST/voice" --data-urlencode "VoiceMethod=POST" >/dev/null && echo "https://$HOST/voice" > $S/webhook-set
fi
fi
code=$(curl -s -m 15 -o /dev/null -w "%{http_code}" -X POST https://$HOST/voice)
echo "$(date -u +%FT%TZ) health https://$HOST/voice -> $code"
[ "$code" = "200" ]
