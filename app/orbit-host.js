// Keep the bundled localhost server alive, even for a minimized app window.
// The scene and camera operate independently of this connection.
(() => {
  if (location.protocol !== 'http:' || location.hostname !== '127.0.0.1') return;
  let stream, id;
  function start() {
    if (stream) return;
    id = crypto.randomUUID().replaceAll('-', '');
    stream = new EventSource('/__orbit/ping?' + id);
  }
  function stop() {
    if (!stream) return;
    stream.close();
    stream = null;
    navigator.sendBeacon('/__orbit/close?' + id);
  }
  start();
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', start);
})();
