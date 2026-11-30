// Prepara a voz neural do DJ (tts.js) e o "ouvido" que escreve letras (asr.js), e copia os WASM dos pacotes npm para tts/.
// (a pasta tts/ não vai para o git; é refeita a cada build)
const fs = require('fs'), esbuild = require('esbuild');
// a versão "bundle" traz o código auxiliar do motor embutido (a mesma que a voz do DJ usa); só o binário vem de fora
const ortWasm = require('path').join(__dirname, 'node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs');
(async () => {
  await esbuild.build({ entryPoints: ['tts-entry.js'], bundle: true, minify: true, format: 'iife', platform: 'browser', target: 'chrome110', external: ['fs', 'path'], outfile: 'tts.js', logLevel: 'error' });
  // a biblioteca do Whisper pede a versão do motor com WebGPU; usa a mesma versão comum da voz do DJ (um só motor, sem código de fora)
  await esbuild.build({
    entryPoints: ['asr-entry.js'], bundle: true, minify: true, format: 'iife', platform: 'browser', target: 'chrome110', outfile: 'asr.js', logLevel: 'error',
    external: ['fs', 'path', 'url', 'sharp', 'onnxruntime-node', 'node:*'],
    plugins: [{ name: 'ort-wasm', setup(b) { b.onResolve({ filter: /^onnxruntime-web(\/webgpu)?$/ }, () => ({ path: ortWasm })); } }],
  });
  fs.mkdirSync('tts', { recursive: true });
  fs.copyFileSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'tts/ort.wasm');
  for (const f of ['piper_phonemize.wasm', 'piper_phonemize.data']) fs.copyFileSync('node_modules/@diffusionstudio/piper-wasm/build/' + f, 'tts/' + f);
  console.log('Pronto: tts.js, asr.js e tts/');
})().catch(e => { console.error(e); process.exit(1); });
