const { getDefaultConfig } = require('expo/metro-config');
const { webviewDemo } = require('./scripts/webview-demo.cjs');

const config = getDefaultConfig(__dirname);
const enhanceMiddleware = config.server.enhanceMiddleware;

config.server.enhanceMiddleware = (middleware, server) =>
  webviewDemo(enhanceMiddleware?.(middleware, server) ?? middleware);

module.exports = config;
