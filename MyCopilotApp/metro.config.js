// expo/metro-config: written by install-expo-modules (Multimodal Attachments page).
// getBundleModeMetroConfig + the .worklets/ watch folder: react-native-streamdown's installation guide.
const { getDefaultConfig } = require('expo/metro-config');
const { mergeConfig } = require('@react-native/metro-config');
const { getBundleModeMetroConfig } = require('react-native-worklets/bundleMode');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {};

const merged = mergeConfig(getDefaultConfig(__dirname), config);

// Watch the .worklets/ output directory
merged.watchFolders.push(
  require('path').resolve(__dirname, 'node_modules/react-native-worklets/.worklets'),
);

module.exports = getBundleModeMetroConfig(merged);
