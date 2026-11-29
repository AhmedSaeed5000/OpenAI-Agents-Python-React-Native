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
# Warm the app on the device: the first start downloads and evaluates the dev bundle from Metro.
# Wait (up to 5 min) until the quickstart's text input is on screen, so the first probed page does not
# spend its whole wait on the bundle. A device screenshot and the JS log go to logs/ for diagnosis.
adb logcat -c || true
adb shell am start -W -a android.intent.action.VIEW -d copilotqa://page/quickstart com.mycopilotapp || true
ready=
for i in $(seq 1 60); do
  adb shell uiautomator dump /sdcard/qa-ui.xml >/dev/null 2>&1 && adb exec-out cat /sdcard/qa-ui.xml 2>/dev/null | grep -q 'class="android.widget.EditText"' && { ready=1; break; }
  sleep 5
done
echo "app warm-up: ${ready:+ready}${ready:-NOT ready after 5 min}"
adb exec-out screencap -p > logs/device-warmup.png || true
adb exec-out cat /sdcard/qa-ui.xml > logs/device-warmup-ui.xml 2>/dev/null || true
adb logcat -d -s ReactNativeJS:V ReactNative:V AndroidRuntime:E > logs/device-logcat.txt 2>/dev/null || true
cd autorecorder
IDS=${PAGES//,/ }
if [ "${MODE:-record}" = "probe" ]; then
  xvfb-run -a npx tsx ../.qa/tools/probe.mts $IDS --health --repeat 1 --retry-fail 1 --parallel 1 2>&1 | tee ../logs/probe.log
else
  xvfb-run -a npm run record -- --pages="$PAGES" 2>&1 | tee ../logs/record.log
fi
adb logcat -d -s ReactNativeJS:V ReactNative:V AndroidRuntime:E > ../logs/device-logcat-end.txt 2>/dev/null || true
exit 0
