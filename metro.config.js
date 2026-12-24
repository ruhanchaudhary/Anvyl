// Metro setup for expo-sqlite on web, as the Expo SDK 58 docs describe
// (https://docs.expo.dev/versions/latest/sdk/sqlite/#web-setup): serve SQLite's .wasm file, and
// send the two headers that allow SharedArrayBuffer, which SQLite on web needs.
const diagnosticsChannel = require('node:diagnostics_channel');

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm');

// The docs set the headers in `server.enhanceMiddleware`, but Expo answers `/` before that runs.
// Opening the app at `/` then left storage blocked on every screen. Node announces each request on
// this channel before anything answers it, so every page gets the headers.
diagnosticsChannel.subscribe('http.server.request.start', ({ response }) => {
  response.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
});

module.exports = config;
