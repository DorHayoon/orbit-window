// A classic worker allows the vendored MediaPipe loader to use importScripts.
// The render thread transfers at most one frame at a time. Return only the
// viewer's eye midpoint and apparent head size, never images or a face mesh.
let model;

async function init() {
  const { FaceLandmarker, FilesetResolver } = await import('./assets/vision_bundle.js');
  const root = new URL('./assets/', self.location.href);
  const files = await FilesetResolver.forVisionTasks(root.href.slice(0, -1));
  model = await FaceLandmarker.createFromOptions(files, {
    baseOptions: {
      modelAssetPath: new URL('face_landmarker.task', root).href,
      delegate: 'CPU'
    },
    runningMode: 'VIDEO',
    numFaces: 1,
    minFaceDetectionConfidence: 0.55,
    minFacePresenceConfidence: 0.55,
    minTrackingConfidence: 0.5,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false
  });
  self.postMessage({type: 'ready'});
}

// Image dimensions are normalized to width. MediaPipe reports depth in
// approximately the same units. Convert the lens's diagonal angle of view to
// the image width at unit distance using the actual capture aspect ratio.

function pose(p, hOverW, diagonalFov) {
  if (!p?.length) return null;
  const widthAtOne = 2 * Math.tan(diagonalFov * Math.PI / 360) / Math.hypot(1, hOverW);
  // Inner and outer canthi remain stable while the gaze moves or eyes blink.
  const u = (p[33].x + p[133].x + p[263].x + p[362].x) * .25;
  const v = (p[33].y + p[133].y + p[263].y + p[362].y) * .25;
  // Combine spans over rigid regions, compensating for yaw and pitch. One
  // horizontal span alone would make a turned head appear to retreat.
  function span(i, j) {
    const a = p[i], b = p[j], dz = a.z - b.z;
    const dx = a.x - b.x + ((a.x + b.x) * .5 - .5) * widthAtOne * dz;
    const dy = (a.y - b.y + ((a.y + b.y) * .5 - .5) * widthAtOne * dz) * hOverW;
    return Math.hypot(dx, dy, dz);
  }
  const size = .38 * span(33, 263) + .21 * span(127, 356)
             + .18 * span(234, 454) + .23 * span(10, 2);
  if (!(size > .026 && size < 1.3 && u > 0 && u < 1 && v > 0 && v < 1)) return null;
  return {x: (.5 - u) * widthAtOne, y: (.5 - v) * hOverW * widthAtOne, size};
}

self.onmessage = async ({data}) => {
  const {frame, time, aspect} = data;
  try {
    if (!frame) return await init();
    const result = model.detectForVideo(frame, time);
    self.postMessage({type: 'pose', time, pose: pose(result.faceLandmarks[0], aspect, data.diagonalFov)});
  } catch (error) {
    self.postMessage({type: 'error', message: String(error)});
  } finally {
    frame?.close();
  }
};
