// Voz neural do DJ no PC (Piper). Empacotado em tts.js com `npm run tts`.
// Tudo roda no próprio computador: o WASM chega pronto (lido pelo app da pasta tts/), nada é baixado como código.
import * as ort from 'onnxruntime-web/wasm';
import createPiperPhonemize from '@diffusionstudio/piper-wasm/build/piper_phonemize.js';

let session = null, cfg = null, phonWasm = null, phonData = null;

async function init({ ortWasm, piperWasm, piperData, model, config }) {
  ort.env.wasm.wasmBinary = ortWasm;
  ort.env.wasm.numThreads = 1; // sem isolamento de origem não há threads; uma basta para frases curtas
  ort.env.wasm.proxy = false;
  phonWasm = piperWasm; phonData = piperData; cfg = config;
  session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
}

// texto -> números de fonemas (espeak-ng, dentro do WASM do Piper)
function phonemize(text) {
  return new Promise((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => !done && reject(new Error('phonemize timeout')), 15000);
    createPiperPhonemize({
      wasmBinary: phonWasm,
      getPreloadedPackage: () => phonData,
      locateFile: u => u,
      print: line => { if (done) return; try { const ids = JSON.parse(line).phoneme_ids; done = true; clearTimeout(timer); resolve(ids); } catch {} },
      printErr: () => {},
    }).then(m => m.callMain(['-l', cfg.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']))
      .catch(e => { done = true; clearTimeout(timer); reject(e); });
  });
}

// frases curtas: a entonação fica mais natural e cada pedaço sai rápido
const sentences = text => (text.match(/[^.!?…]+[.!?…]*/g) || []).map(s => s.trim()).filter(Boolean);

async function speak(text, { speed = 1 } = {}) {
  if (!session) throw new Error('voz não iniciada');
  const rate = cfg.audio.sample_rate, gap = new Float32Array(Math.round(rate * .22)), out = [];
  const inf = cfg.inference || {};
  for (const s of sentences(text)) {
    const ids = await phonemize(s);
    const feeds = {
      input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
      scales: new ort.Tensor('float32', Float32Array.from([inf.noise_scale ?? .667, (inf.length_scale ?? 1) / speed, inf.noise_w ?? .8]), [3]),
    };
    if (Object.keys(cfg.speaker_id_map || {}).length) feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
    const { output } = await session.run(feeds);
    out.push(output.data, gap);
  }
  const pcm = new Float32Array(out.reduce((n, a) => n + a.length, 0));
  let o = 0; for (const a of out) { pcm.set(a, o); o += a.length; }
  return { pcm, rate };
}

window.GHTTS = { init, speak };
