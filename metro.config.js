// Metro setup for expo-sqlite on web, as the Expo SDK 58 docs describe
// (https://docs.expo.dev/versions/latest/sdk/sqlite/#web-setup): serve SQLite's .wasm file, and
// send the two headers that allow SharedArrayBuffer, which SQLite on web needs.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm');

config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
