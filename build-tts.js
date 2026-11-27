// Prepara a voz neural do DJ para o app de PC: empacota tts.js e copia os WASM dos pacotes npm para tts/.
// (a pasta tts/ não vai para o git; é refeita a cada build)
const fs = require('fs'), { execSync } = require('child_process');
execSync('npx esbuild tts-entry.js --bundle --minify --format=iife --platform=browser --target=chrome110 --external:fs --external:path --outfile=tts.js', { stdio: 'inherit' });
fs.mkdirSync('tts', { recursive: true });
fs.copyFileSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'tts/ort.wasm');
for (const f of ['piper_phonemize.wasm', 'piper_phonemize.data']) fs.copyFileSync('node_modules/@diffusionstudio/piper-wasm/build/' + f, 'tts/' + f);
console.log('Pronto: tts.js e tts/');
