#!/usr/bin/env bash
# Every iOS command lives here; the root package.json `ios:*` scripts call it.
# Usage: ios.sh <gen|build|test|lint|format>
set -euo pipefail

cd "$(dirname "$0")/.."

simulator="${IOS_SIMULATOR:-iPhone 16}"

need_xcodegen() {
  if ! command -v xcodegen >/dev/null 2>&1; then
    echo 'xcodegen not found: brew install xcodegen' >&2
    exit 1
  fi
}

gen() {
  need_xcodegen
  xcodegen generate --quiet
}

xcb() {
  gen
  rm -rf build/last.xcresult
  xcodebuild "$1" \
    -project Margin.xcodeproj \
    -scheme Margin \
    -destination "platform=iOS Simulator,name=$simulator,arch=$(uname -m)" \
    -derivedDataPath build \
    -resultBundlePath build/last.xcresult \
    -quiet
}

# xcodebuild -quiet prints only failing test names, so print the count and
# each failure's message from the result bundle (no count if no test ran).
test_summary() {
  [ -d build/last.xcresult ] || return 0
  xcrun xcresulttool get test-results summary --path build/last.xcresult --compact |
    python3 -c '
import json, sys
d = json.load(sys.stdin)
for f in d.get("testFailures", []):
    print("FAIL %s: %s" % (f["testIdentifierString"], f["failureText"]))
if d["totalTestCount"]:
    print("%d/%d tests passed" % (d["passedTests"], d["totalTestCount"]))
'
}

case "${1:-}" in
  gen) gen ;;
  build) xcb build ;;
  test)
    status=0
    xcb test || status=$?
    test_summary
    exit "$status"
    ;;
  lint) swift format lint --strict --recursive --configuration .swift-format Margin MarginTests ;;
  format) swift format format --in-place --recursive --configuration .swift-format Margin MarginTests ;;
  *)
    echo 'usage: ios.sh <gen|build|test|lint|format>' >&2
    exit 2
    ;;
esac
