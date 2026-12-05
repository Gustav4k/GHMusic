// "Ouvido" local para escrever letras: Whisper (base) rodando no próprio aparelho. Empacotado em asr.js pelo build-tts.js.
// O motor (onnxruntime) é o mesmo da voz do DJ e o código vem todo empacotado aqui; de fora só chegam o binário do motor e o
// modelo, entregues pela página já conferidos (SHA-256) e guardados no aparelho (veja asrReady no index.html).
import { pipeline, env } from '@huggingface/transformers';

let asr = null;
async function init({ wasm, fetchFn, cache, progress, revision, model }) {
  env.allowLocalModels = false;
  env.useBrowserCache = false;
  env.useFSCache = false;
  env.useWasmCache = false;
  env.useCustomCache = true;
  env.customCache = cache;
  env.fetch = fetchFn;
  const w = env.backends.onnx.wasm;
  w.wasmPaths = undefined; // a biblioteca aponta para a CDN (código de fora); sem isso o motor usa o código empacotado aqui
  w.wasmBinary = wasm;
  w.numThreads = 1; // sem isolamento de origem não há threads
  w.proxy = false;
  asr = await pipeline('automatic-speech-recognition', model || 'onnx-community/whisper-base', { dtype: 'q8', device: 'wasm', revision, progress_callback: progress });
}

// pcm: Float32Array mono 16 kHz. Devolve [{ t: segundos, text }]
// trechos de ~20 s: limite curto de texto evita que ele "invente" sem parar em trechos sem voz
const key = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// a mesma frase 3 vezes ou mais: o modo com tempos entrou em repetição ("E aí | E aí | E aí…")
const looped = lines => { const n = {}; for (const l of lines) { const k = key(l.text); if (k) n[k] = (n[k] || 0) + 1; } return Object.values(n).some(c => c >= 3); };
// sem idioma a biblioteca assume inglês (e "traduz" o que é cantado em outra língua): pergunta ao modelo qual é
async function detectLang(pcm) {
  try {
    const from = pcm.length > 960000 ? Math.floor(pcm.length / 3) : 0; // a introdução costuma ser só instrumental
    const { input_features } = await asr.processor(pcm.subarray(from, from + 480000));
    const cfg = asr.model.generation_config;
    const out = await asr.model.generate({ inputs: input_features, decoder_input_ids: [[cfg.decoder_start_token_id]], max_new_tokens: 1 });
    const id = Number(out.tolist()[0].at(-1));
    return Object.keys(cfg.lang_to_id || {}).find(k => cfg.lang_to_id[k] === id)?.slice(2, -2) || null;
  } catch (e) { console.warn('idioma', e); return null; }
}
async function transcribe(pcm, lang) {
  if (!asr) throw new Error('ouvido não iniciado');
  lang ||= await detectLang(pcm);
  const opt = { task: 'transcribe', language: lang || null,chunk_length_s: 30, stride_length_s: 5, max_new_tokens: 128, no_repeat_ngram_size: 8 };
  const out = await asr(pcm, { ...opt, return_timestamps: true });
  const lines = (out.chunks || []).map(c => ({ t: Array.isArray(c.timestamp) ? +c.timestamp[0] || 0 : 0, text: String(c.text || '') }));
  if (!looped(lines)) return lines;
  // de novo sem tempos (esse modo não trava) e as frases espalhadas pelo trecho, pelo tamanho de cada uma
  const text = String((await asr(pcm, opt)).text || '');
  // quebra na pontuação e onde começa frase com maiúscula ("… espadas Então uma garota …"), como as linhas de uma letra
  const parts = text.split(/(?<=[.!?,;])\s+|\s+(?=\p{Lu})/u).map(x => x.trim()).filter(x => key(x));
  const merged = []; for (const p of parts) { const l = merged.at(-1); if (l && l.length < 25) merged[merged.length - 1] = l + ' ' + p; else merged.push(p); } // junta pedaços curtos
  const dur = pcm.length / 16000, total = merged.reduce((n, x) => n + x.length, 0) || 1;
  let acc = 0;
  return merged.map(x => { const t = dur * acc / total; acc += x.length; return { t, text: x }; }).filter((l, i, a) => !looped(a.slice(0, i + 1)));
}

// Roda num worker (a tela não trava enquanto o aparelho transcreve). A página manda os arquivos já conferidos e os pedidos.
self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'init') {
      const fetchFn = async url => { const name = String(url).match(/\/resolve\/[^/]+\/([^?#]+)/)?.[1] || ''; return m.files[name] ? new Response(m.files[name]) : new Response(null, { status: 404 }); };
      await init({ wasm: m.wasm, fetchFn, cache: { match: async () => undefined, put: async () => {} }, progress: () => {}, revision: m.revision, model: m.model });
      m.files = null;
      self.postMessage({ id: m.id });
    } else self.postMessage({ id: m.id, out: await transcribe(m.pcm, m.lang) });
  } catch (e) { self.postMessage({ id: m.id, err: String(e?.message || e) }); }
};
