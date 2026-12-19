const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Support optional native-only modules (react-native-iap) gracefully on web.
config.resolver.platforms = ['ios', 'android', 'native', 'web'];

module.exports = config;
