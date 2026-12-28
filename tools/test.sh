#!/bin/sh
# Runs every check on the site. From the project folder: sh tools/test.sh
# Needs Rust, Node (after `npm install`) and Google Chrome or Edge.
# Set CHROME to its path if it is not found.
cd "$(dirname "$0")/.." || exit 1
for GUESS in "$CHROME" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  "/c/Program Files/Google/Chrome/Application/chrome.exe" "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; do
  [ -x "$GUESS" ] && { CHROME="$GUESS"; break; }
done
[ -x "$CHROME" ] || { echo "Google Chrome not found. Set CHROME to its path."; exit 1; }

T=$(mktemp -d)
cargo run -q -- build || exit 1
# Two copies of the site: one as built, one where the owner has changed things.
cp -r dist "$T/plain" && cp -r dist "$T/live" && mkdir "$T/live/api" || exit 1
cp tools/browser-test.html "$T/plain/_e2e.html"
cp tools/live-test.html "$T/live/_e2e.html"
echo '{"hidden":["dsa/how-dynamic-arrays-grow"],"announcement":"<b>Hello</b> & welcome","pinned":"os/race-condition"}' >"$T/live/api/state"
node tools/serve.mjs "$T/plain" 4199 &
S1=$!
node tools/serve.mjs "$T/live" 4198 &
S2=$!
trap 'kill $S1 $S2 2>/dev/null; rm -rf "$T" 2>/dev/null' EXIT
sleep 1

browse() { # name, port
  "$CHROME" --headless=new --disable-gpu --user-data-dir="$T/profile-$1" --no-first-run \
    --window-size=1400,1000 --virtual-time-budget=300000 \
    --dump-dom "http://127.0.0.1:$2/_e2e.html" >"$T/$1.txt" 2>/dev/null
}

# None of these depend on each other, so they run at the same time.
cargo test -q >"$T/unit" 2>&1 & UNIT=$!
node tools/points-check.js . >"$T/points" 2>&1 & POINTS=$!
npm test >"$T/worker" 2>&1 & WORKER=$!
browse plain-page 4199 & B1=$!
browse live-page 4198 & B2=$!

BAD=0
wait $UNIT || BAD=1
wait $POINTS || BAD=1
wait $WORKER || BAD=1
wait $B1; wait $B2
grep -E "test result|error" "$T/unit"
tail -1 "$T/points"
grep -E "^(ℹ|#) (pass|fail)|^(✖|not ok)" "$T/worker"
for NAME in plain-page live-page; do
  echo "$NAME checks passed: $(grep -cE '(^|>)PASS ' "$T/$NAME.txt")"
  if grep -E '(^|>)FAIL ' "$T/$NAME.txt"; then BAD=1; fi
  grep -q '^DONE' "$T/$NAME.txt" || { echo "The $NAME test did not finish."; BAD=1; }
done

if [ $BAD -eq 0 ]; then echo "ALL GOOD"; else echo "SOMETHING FAILED"; exit 1; fi
