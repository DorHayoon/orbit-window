const clamp = (x, min, max) => Math.min(Math.max(x, min), max);
const release = stream => stream?.getTracks().forEach(track => track.stop());
const empty = () => ({x: 0, y: 0, z: 1, confidence: 0});
const maxAgeMs = 350;

// Smooth small measurement errors without damping larger, deliberate motion.
// A short, bounded prediction fills in between camera exposures on fast displays.
class Axis {
  constructor(value, depth = false) {
    this.raw = this.value = value;
    this.velocity = this.lead = 0;
    this.depth = depth;
  }
  update(raw, dt) {
    const speed = clamp((raw - this.raw) / dt, -2, 2);
    this.raw = raw;
    this.velocity += (speed - this.velocity) * (1 - Math.exp(-24 * dt));
    const motion = Math.abs(this.velocity);
    const active = this.depth ? clamp((motion - .05) / .48, 0, 1)
                              : clamp((motion - .012) / .32, 0, 1);
    const hz = this.depth ? 1.25 + 10 * active : 2.8 + 14 * active;
    this.value += (raw - this.value) * (1 - Math.exp(-2 * Math.PI * hz * dt));
    this.lead = clamp(this.velocity * active, -.7, .7);
  }
  predict(ageMs) {
    return this.value + this.lead * clamp(ageMs, 0, this.depth ? 18 : 30) / 1000;
  }
}

export class Tracker {
  constructor(video, onStatus = () => {}, {diagonalFov = 60,mobile=false} = {}) {
    this.mobile=mobile;
    this.video = video;
    this.onStatus = onStatus;
    this.diagonalFov = clamp(Number(diagonalFov) || 60, 15, 155);
    this._status = 'stopped';
    this._session = null;
    this._leave = () => this.stop();
  }

  _state(code, detail = '') {
    if (code === this._status) return;
    this._status = code;
    this.onStatus(code, detail);
  }

  async start() {
    if (this._session) return this._session.ready;
    const s = this._session = {history: [], busy: false, last: -Infinity};
    window.addEventListener('pagehide', this._leave);
    s.ready = this._start(s);
    return s.ready;
  }

  async _start(s) {
    const check = () => {
      if (s !== this._session) throw new DOMException('Tracking stopped', 'AbortError');
    };
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new DOMException('Use HTTPS or localhost', 'NotSupportedError');
      this._state('loading');
      check();
      const worker = s.worker = new Worker(new URL('./face-worker.js', import.meta.url));
      await new Promise((resolve, reject) => {
        s.reject = reject;
        const fail = message => {
          if (s !== this._session) return;
          const error = new DOMException(message, 'ModelError');
          if (s.reject) reject(error);
          else this._fail(s, error);
        };
        s.timer = setTimeout(() => fail('Model startup timed out'), 20000);
        worker.onerror = e => fail(e.message || 'Worker unavailable');
        worker.onmessageerror = () => fail('Worker transfer failed');
        worker.onmessage = ({data}) => {
          if (s !== this._session) return;
          if (data.type === 'error') return fail(data.message);
          if (data.type === 'ready') {
            clearTimeout(s.timer);
            s.reject = null;
            return resolve();
          }
          s.busy = false;
          this._receive(s, data.pose, data.time);
        };
        worker.postMessage({type: 'start'});
      });
      check();
      this._state('requesting');
      check();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {facingMode: {ideal: 'user'}, width: {ideal: this.mobile?640:1280}, height: {ideal: this.mobile?480:720},
                frameRate: {ideal: this.mobile?30:60, max: this.mobile?30:60}}
      });
      if (s !== this._session) release(stream);
      check();
      s.stream = stream;
      const v = this.video;
      v.muted = true;
      v.playsInline = true;
      v.srcObject = stream;
      stream.getVideoTracks()[0].onended = () =>
        this._fail(s, new DOMException('Camera disconnected', 'NotReadableError'));
      await v.play();
      check();
      this._state('searching');
      check();
      this._schedule(s);
      s.watch = setInterval(() => {
        if (s !== this._session) return;
        const now = performance.now();
        if (s.axes && now - s.last > maxAgeMs) this._state('lost');
        if (s.busy && now - s.sent > 5000 && !document.hidden)
          this._fail(s, new DOMException('Tracker timed out', 'ModelError'));
      }, 100);
    } catch (e) {
      this._fail(s, e);
      throw e;
    }
  }

  _schedule(s) {
    const v = this.video;
    const tick = () => {
      if (s !== this._session) return;
      this._schedule(s);
      if (s.busy || v.readyState < 2 || !v.videoWidth || v.currentTime === s.frameTime) return;
      s.frameTime = v.currentTime;
      this._send(s);
    };
    if (v.requestVideoFrameCallback) s.frame = v.requestVideoFrameCallback(tick);
    else s.raf = requestAnimationFrame(tick);
  }

  async _send(s) {
    const v = this.video;
    s.busy = true;
    const time = s.sent = performance.now();
    let frame;
    try {
      // Draw the upright frame in WebView to respect sensor rotation, even
      // when a browser does not expose WebCodecs or transferable VideoFrames.
      if(!this.mobile&&typeof VideoFrame==='function'){
        try{frame=new VideoFrame(v)}catch{}
      }
      if(!frame){
        const canvas=s.canvas??=document.createElement('canvas');
        const scale=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));
        const w=Math.round(scale*v.videoWidth),h=Math.round(scale*v.videoHeight);
        if(canvas.width!==w||canvas.height!==h){
          canvas.width=w;canvas.height=h;
          if(s.aspect&&Math.sign(s.aspect-1)!==Math.sign(h/w-1)){
            s.history.length=0;s.axes=s.center=null;
            this._state('searching');
          }
          s.aspect=h/w;
        }
        canvas.getContext('2d',{alpha:false}).drawImage(v,0,0,w,h);
        frame=await createImageBitmap(canvas);
      }
      if (s !== this._session) return frame.close();
      s.worker.postMessage({frame, time, aspect: v.videoHeight / v.videoWidth,
                            diagonalFov: this.diagonalFov}, [frame]);
    } catch (e) {
      frame?.close();
      s.busy = false;
      this._fail(s, e);
    }
  }

  _receive(s, pose, time) {
    if (!pose) {
      s.history.length = 0;
      return;
    }
    const dt = (time - s.last) / 1000;
    if (dt > maxAgeMs / 1000) s.history.length = 0;
    s.last = time;
    s.history.push(pose);
    if (s.history.length > 5) s.history.shift();
    if (!s.center) {
      if (s.history.length >= 5) this.calibrate();
      return;
    }
    const z = clamp(s.center.size / pose.size, .25, 3);
    const x = pose.x * z - s.center.x;
    const y = pose.y * z - s.center.y;
    if (dt > maxAgeMs / 1000) {
      s.axes = [new Axis(x), new Axis(y), new Axis(z, true)];
    } else {
      const step = clamp(dt, 1 / 120, .15);
      s.axes[0].update(x, step);
      s.axes[1].update(y, step);
      s.axes[2].update(z, step);
    }
    this._state('tracking');
  }

  calibrate() {
    const s = this._session;
    if (!s?.history.length || performance.now() - s.last > maxAgeMs) return false;
    const mean = key => s.history.reduce((sum, p) => sum + p[key], 0) / s.history.length;
    s.center = {x: mean('x'), y: mean('y'), size: mean('size')};
    s.axes = [new Axis(0), new Axis(0), new Axis(1, true)];
    this._state('tracking');
    return true;
  }

  sample() {
    const s = this._session;
    if (!s?.axes) return empty();
    const age = performance.now() - s.last;
    if (age > maxAgeMs) return empty();
    return {
      x: s.axes[0].predict(age),
      y: s.axes[1].predict(age),
      z: clamp(s.axes[2].predict(age), .25, 3),
      confidence: clamp((maxAgeMs - age) / 180, 0, 1)
    };
  }

  _fail(s, error) {
    if (this._session !== s) return;
    this._dispose();
    this._state('error', error.name || 'CameraError');
  }

  _dispose() {
    const s = this._session;
    if (!s) return;
    this._session = null;
    window.removeEventListener('pagehide', this._leave);
    clearTimeout(s.timer);
    clearInterval(s.watch);
    if (s.frame != null) this.video.cancelVideoFrameCallback(s.frame);
    if (s.raf != null) cancelAnimationFrame(s.raf);
    s.worker?.terminate();
    s.reject?.(new DOMException('Tracking stopped', 'AbortError'));
    release(s.stream);
    if (s.stream && this.video.srcObject === s.stream) {
      this.video.pause();
      this.video.srcObject = null;
    }
  }

  stop() {
    this._dispose();
    this._state('stopped');
  }
}
