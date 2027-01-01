#!/bin/bash
# starts a simulator, serves the site, lets the fingers of hand/Hand.swift go over it and prints the film as text
set -x
DEVICE="${DEVICE:-iPhone 17}"; cd "$(dirname "$0")/../.."
ID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
D=json.load(sys.stdin)['devices']
print([d['udid'] for r in sorted(D) if 'iOS' in r for d in D[r] if d['name']==sys.argv[1]][-1])" "$DEVICE")
xcrun simctl boot "$ID" & 
npm install --silent --no-audit --no-fund > /dev/null 2>&1
node tests/iphone/serve.mjs < /dev/null & SITE=$!
(cd tests/iphone && xcodebuild build-for-testing -quiet -project hand.xcodeproj -scheme hand -destination "id=$ID" -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=NO 2>&1 | tail -20)
xcrun simctl bootstatus "$ID" -b | tail -1
# Safari shows a tip when it starts for the first time
xcrun simctl openurl "$ID" http://localhost:8788/; sleep 12; xcrun simctl terminate "$ID" com.apple.mobilesafari
xcrun simctl io "$ID" recordVideo --codec h264 --force /tmp/film.mov & FILM=$!
sleep 1
(cd tests/iphone && perl -e "alarm 300; exec @ARGV" xcodebuild test-without-building -project hand.xcodeproj -scheme hand -destination "id=$ID" -derivedDataPath /tmp/dd 2>&1 | grep -v "^$" | tail -60)
kill -INT $FILM; sleep 5; kill $SITE
avconvert --source /tmp/film.mov --preset Preset960x540 --output /tmp/film.mp4 --replace 2>&1 | tail -2; ls -la /tmp/film.*
set +x
echo FILM-BEGIN; base64 -b 4000 -i /tmp/film.mp4; echo FILM-END
