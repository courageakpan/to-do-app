const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add support for react-native-reanimated
config.resolver.alias = {
  'react-native-reanimated': 'react-native-reanimated',
};

module.exports = config;