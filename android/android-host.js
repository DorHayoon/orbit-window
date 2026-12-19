// Only a trusted activation of the camera control can initiate video capture.
// A token survives local model initialization, then is consumed once.
(() => {
  const devices = navigator.mediaDevices;
  if (!devices?.getUserMedia) return;
  let armedUntil = -1;
  const original = devices.getUserMedia.bind(devices);
  const active = new Set();
  let generation = 0;
  document.addEventListener('click', e => {
    if (e.isTrusted && !document.hidden && e.target.closest?.('#cam')) {
      armedUntil = document.getElementById('cam').getAttribute('aria-pressed') === 'true'
        ? -1 : performance.now() + 30000;
    }
  }, true);
  devices.getUserMedia = async constraints => {
    if (document.hidden || !constraints?.video || constraints.audio ||
        performance.now() > armedUntil) {
      throw new DOMException('Tap the video control to start', 'NotAllowedError');
    }
    armedUntil = -1;
    const current = generation;
    const stream = await original({
      audio: false,
      video: {...constraints.video, facingMode: {ideal: 'user'}}
    });
    if (document.hidden || current !== generation) {
      stream.getTracks().forEach(track => track.stop());
      throw new DOMException('Capture canceled', 'AbortError');
    }
    active.add(stream);
    stream.addEventListener('inactive', () => active.delete(stream), {once:true});
    return stream;
  };
  window.orbitNativePause = () => {
    generation++;
    armedUntil = -1;
    try { window.orbitPause?.(); }
    finally {
      for (const stream of active) stream.getTracks().forEach(track => track.stop());
      active.clear();
    }
  };
  window.addEventListener('pagehide', window.orbitNativePause);
})();
