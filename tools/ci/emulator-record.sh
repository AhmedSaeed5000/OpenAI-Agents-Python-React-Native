#!/usr/bin/env bash
# CI only, inside reactivecircus/android-emulator-runner (the emulator is booted). Installs the APK,
# points the device at Metro, warms the bundle, then records (MODE=record) or probes (MODE=probe) the
# shard's pages ($PAGES, comma-separated). One emulator per job: the probe runs one page at a time.
set -uo pipefail
adb wait-for-device
adb install -r apk/app-debug.apk
adb reverse tcp:8081 tcp:8300
# Bundle Mode writes worklet modules on the fly; Metro may need a second request to index them.
for i in 1 2 3; do
  curl -s -o /dev/null --max-time 600 "http://localhost:8300/index.bundle?platform=android&dev=true&minify=false" && break
  sleep 5
done
mkdir -p logs
cd autorecorder
IDS=${PAGES//,/ }
if [ "${MODE:-record}" = "probe" ]; then
  xvfb-run -a npx tsx ../.qa/tools/probe.mts $IDS --health --repeat 1 --retry-fail 1 --parallel 1 2>&1 | tee ../logs/probe.log
else
  xvfb-run -a npm run record -- --pages="$PAGES" 2>&1 | tee ../logs/record.log
fi
exit 0
