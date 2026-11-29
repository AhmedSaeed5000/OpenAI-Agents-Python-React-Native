#!/usr/bin/env bash
# CI, before Metro starts. react-native-streamdown's installation guide (linked from the Prebuilt
# Components and Markdown pages) sets up react-native-worklets Bundle Mode, which writes worklet modules
# into node_modules/react-native-worklets/.worklets/ on the fly. Metro indexes files when it starts, so
# a first bundle fails with "Failed to get the SHA-1 for .../.worklets/<id>.js"; the guide's fix is a
# Metro patch kept in the worklets repository (not in the npm package), its fallback is to reload.
# Here: one throwaway bundle generates every worklet module before Metro starts, so the dev server
# finds them all (checked locally: the first one-shot bundle fails like that, the second succeeds).
set -u
cd MyCopilotApp
mkdir -p node_modules/react-native-worklets/.worklets
npx react-native bundle --platform android --dev true --entry-file index.js \
  --bundle-output /tmp/worklets-warm.js --assets-dest /tmp/worklets-warm-assets > /tmp/worklets-warm.log 2>&1 \
  || echo "first bundle failed as expected ($(grep -m1 -o 'Failed to get the SHA-1' /tmp/worklets-warm.log || echo 'other error, see below'))"
echo "worklet modules: $(ls node_modules/react-native-worklets/.worklets | wc -l)"
exit 0
