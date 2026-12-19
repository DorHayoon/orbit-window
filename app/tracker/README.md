# Local head tracking

Center the webcam above the screen. Sit in your usual viewing position and face the camera when you enable tracking. Keep your face well lit. The first five consecutive detections set the center. Recalibrate if you move your chair or switch viewers. The tracker estimates one viewer's eye position. A strong head turn, backlighting or a partially hidden face can lower accuracy.

The module requests video only. It processes each frame in a local web worker and discards it after inference. It saves no images or landmarks and sends no camera data over the network. Calling `stop()` or leaving the page releases the stream and terminates the worker.

## Integration

Copy the entire `tracker` folder beside the app. Serve it from localhost or HTTPS using `text/javascript` for JS and `application/wasm` for WASM. Use recent Chrome, Edge or Android System WebView with WebGL 2 and WebAssembly SIMD. All runtime assets are bundled.

The mobile profile uses a 77° estimated diagonal field of view, a 35 cm viewing distance and a 15 cm long display edge. Distance and screen length can be adjusted in settings. These values are starting estimates. The front camera is preferred, with a 640 × 480 target and up to 30 frames per second. A private canvas preserves upright frame orientation before transfer to the local worker. The app ends the tracking session when hidden on mobile. Returning to it requires another deliberate camera activation.

```js
import { Tracker } from './tracker/tracker.js';
const t = new Tracker(document.createElement('video'), (state, detail) => {
  console.log(state, detail);
}, { diagonalFov: 60 });

await t.start();           // Run from a button handler and catch startup errors.
const pose = t.sample();   // Call on each render frame.
t.calibrate();             // Optional. Returns false when no face is visible.
t.stop();                  // Call when switching off camera mode.
```

`sample()` returns `{x, y, z, confidence}`. Positions use the calibrated viewing distance as one unit. Positive x points to the viewer's right and positive y points up. The calibrated distance is z = 1. Leaning forward reduces z. Confidence is a freshness weight from 0 to 1 that reaches zero after 350 ms without a valid detection. The neutral result is `{x:0, y:0, z:1, confidence:0}`.

States include `loading`, `requesting`, `searching`, `tracking`, `lost`, `error` and `stopped`. On error, the second callback argument provides a name such as `NotAllowedError`, `NotFoundError`, `NotReadableError` or `ModelError`.

The 60° default matches the [Logitech C310's nominal diagonal field of view](https://www.logitech.com/en-us/shop/p/c310-hd-webcam). It corresponds to about 53.4° horizontally at 1280×720. For another camera, set `diagonalFov` in degrees before startup. Cropping and digital zoom can change the effective angle.

## Third-party assets

Google MediaPipe and its contributors supply the runtime and model under [Apache License 2.0](LICENSE-APACHE.txt).

* [@mediapipe/tasks-vision 0.10.32](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.32) provides the SIMD runtime. The browser bundle retains its original contents under the filename `vision_bundle.js`.
* [MediaPipe Face Landmarker FP16 v1](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) is the unmodified model bundle. See its [model card and licensing information](https://huggingface.co/litert-community/MediaPipe-FaceLandmarker).
