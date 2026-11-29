// babel-preset-expo: written by install-expo-modules (Multimodal Attachments page: "On a bare React
// Native app, Expo modules need the expo package set up first").
// react-native-worklets plugin with Bundle Mode: react-native-streamdown's installation guide, which the
// Prebuilt Components and Markdown pages link to ("a required react-native-worklets setup"). The preset
// would add its own worklets plugin without these options, so it is turned off there.
const workletsPluginOptions = {
  bundleMode: true,
  importForwarding: {
    moduleNames: ['remend'],
  },
};

module.exports = {
  presets: [['babel-preset-expo', { worklets: false }]],
  plugins: [['react-native-worklets/plugin', workletsPluginOptions]],
};
