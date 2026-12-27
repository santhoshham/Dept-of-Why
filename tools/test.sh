#!/bin/sh
# Runs every check on the site. From the project folder: sh tools/test.sh
# Needs Rust, Node, Python 3 and Google Chrome (set CHROME if it is not found).
cd "$(dirname "$0")/.." || exit 1
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[ -x "$CHROME" ] || { echo "Google Chrome not found. Set CHROME to its path."; exit 1; }

T=$(mktemp -d)
cargo run -q -- build || exit 1
cp tools/browser-test.html dist/_e2e.html
python3 -m http.server 4199 --bind 127.0.0.1 --directory dist >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; rm -rf dist/_e2e.html "$T"' EXIT
sleep 1

cargo test -q >"$T/unit" 2>&1 &
UNIT=$!
node tools/points-check.js . >"$T/points" 2>&1 &
POINTS=$!
"$CHROME" --headless=new --disable-gpu --user-data-dir="$T/chrome" --no-first-run \
  --window-size=1400,1000 --virtual-time-budget=300000 \
  --dump-dom http://127.0.0.1:4199/_e2e.html >"$T/browser" 2>/dev/null

BAD=0
wait $UNIT || BAD=1
wait $POINTS || BAD=1
grep -E "test result|error" "$T/unit"
tail -1 "$T/points"
echo "browser checks passed: $(grep -cE '(^|>)PASS ' "$T/browser")"
if grep -E '(^|>)FAIL ' "$T/browser"; then BAD=1; fi
grep -q '^DONE' "$T/browser" || { echo "The browser test did not finish."; BAD=1; }

if [ $BAD -eq 0 ]; then echo "ALL GOOD"; else echo "SOMETHING FAILED"; exit 1; fi
