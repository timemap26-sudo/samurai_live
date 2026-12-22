// Classic worker on purpose: MediaPipe loads its WebAssembly glue with importScripts.
let det;
onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'init') {
      const [{ HandLandmarker }, { Detector }] = await Promise.all([import('../vendor/mediapipe/vision_bundle.mjs'), import('./core.js')]);
      det = new Detector(HandLandmarker, m.fileset, m.model); await det.init(m.only); postMessage({ type: 'ready', delegate: det.delegate });
    } else if (m.type === 'reset') det?.reset();
    else if (m.type === 'frame') {
      let hands = []; try { hands = det.detect(m.bmp, m.bmp.width, m.bmp.height, m.t); det.fails = 0; } catch (e) { if (++det.fails > 4) throw e; } finally { m.bmp.close(); }
      postMessage({ type: 'hands', hands, t: m.t, gen: m.gen, ms: det.ms });
    }
  } catch (e) { postMessage({ type: 'error', message: String(e?.message || e) }); }
};
