module.exports = function hmrWsLoader(source) {
  if (typeof source !== 'string' || !source.includes('new window.WebSocket(')) {
    return source;
  }
  return source.replace(
    /new window\.WebSocket\(/g,
    'new (window.__beautenHmrWebSocket || window.WebSocket)('
  );
};
