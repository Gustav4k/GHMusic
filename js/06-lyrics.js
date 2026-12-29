// ---------- Letras (LRCLIB: base aberta de letras sincronizadas) ----------
const lyMem = new Map();
const cleanTitle = s => s.replace(/\s*[\(\[](feat|ft|with|prod|from)[^\)\]]*[\)\]]/ig, '').replace(/\s+-\s+.*$/, '').replace(/\s+(feat|ft)\.?\s.*$/i, '').trim();
const firstArtist = s => (s || '').split(/,|&| feat\.? | x | e /i)[0].trim();
console.assert(localMatch({ title: 'Paparazzi', artist: 'Lady Gaga' }, 'paparazzi', 'lady gaga') && !localMatch({ title: 'Paparazzi', artist: 'Xzibit' }, 'paparazzi', 'lady gaga')
  && !localMatch({ title: 'Hold On, Going Home', artist: 'Drake' }, 'hold on', 'justin bieber') && !localMatch({ title: 'Imagine Dragons Believer Remix Mashup', artist: '' }, 'believer', 'imagine dragons')
  && localMatch({ title: 'Lady Gaga - Paparazzi', artist: '' }, 'paparazzi', 'lady gaga') && !localMatch({ title: 'Paparazzi', artist: '' }, 'paparazzi', 'lady gaga'), 'localMatch');
console.assert(cleanTitle('Halili (feat. Zaho)') === 'Halili' && cleanTitle('Song - Remastered 2011') === 'Song' && firstArtist('Justice, Tame Impala') === 'Justice', 'cleanTitle');
function parseLrc(txt) {
  const out = [];
  for (const line of txt.split('\n')) {
    const stamps = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of stamps) out.push({ t: +m[1] * 60 + +m[2], text });
  }
  return out.sort((a, b) => a.t - b.t);
}
console.assert(parseLrc('[00:01.50] a\n[00:03.00][01:00.00] b').map(l => l.t + l.text).join() === '1.5a,3b,60b', 'parseLrc');
// Procura em seis fontes ao mesmo tempo e fica com a melhor: primeiro letras com tempo
// (LRCLIB, NetEase, Kugou), depois só o texto (LRCLIB, Genius, lyrics.ovh).
const simTitle = s => norm(cleanTitle(s || '')).replace(/\b(remaster(ed)?|version|edit|mix|live|ao vivo|\d{4})\b/g, '').replace(/\s+/g, ' ').trim();
const artistLike = (a, b) => { const x = norm(a), y = norm(b); return !!x && !!y && (x.includes(y) || y.includes(x) || x.split(' ')[0] === y.split(' ')[0]); };
const LY_CREDIT = /^.{0,24}?(作词|作曲|编曲|制作人|词|曲|lyrics? by|composed by|produced by|written by|arranged by|composer|lyricist|producer)\s*[:：]/i;
const b64utf8 = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
const fromJson = text => JSON.parse(text.slice(text.indexOf('{')));
console.assert(LY_CREDIT.test('Lyrics by：Ed Sheeran') && LY_CREDIT.test('作词 : 某') && !LY_CREDIT.test('The club isn’t the best place') && b64utf8('w6k=') === 'é', 'lyrics helpers');
const LY_V = 4;
const VERSION_WORDS = /^(remaster(ed)?|\d{4}|version|versao|versión|live|ao vivo|en vivo|acoustic|acustico|acústico|radio edit|edit|mono|stereo|deluxe|explicit|clean|single|album|original|mix|feat|ft|with)( |$)/;
// título da fonte serve se for igual, ou igual mais um sufixo de versão ("Song - Remastered 2011", "Song (Ao Vivo)")
function titleFits(found, want) {
  const a = simTitle(found || ''), b = simTitle(want || '');
  if (!a || !b) { // títulos em outra escrita (grego, japonês…) somem na normalização: compara o texto como está
    const x = (found || '').toLowerCase().replace(/\s+/g, ' ').trim(), y = (want || '').toLowerCase().replace(/\s+/g, ' ').trim();
    return !a && !b && (x === y || x.startsWith(y) || y.startsWith(x));
  }
  if (a === b) return true;
  if (!a.startsWith(b)) return false;
  return VERSION_WORDS.test(norm(found).slice(norm(want).length).replace(/[^\p{L}\p{N} ]/gu, ' ').trim());
}
// semelhança entre duas letras (palavras em comum), para ver se duas fontes falam da mesma música
const lyWords = r => new Set(norm((r.synced ? r.synced.map(l => l.text).join(' ') : r.plain) || '').split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2));
function lySim(a, b) { const A = lyWords(a), B = lyWords(b); if (!A.size || !B.size) return 0; let i = 0; for (const w of A) if (B.has(w)) i++; return i / Math.min(A.size, B.size); }
console.assert(titleFits('Song - Remastered 2011', 'Song') && titleFits('Song (Ao Vivo)', 'Song') && !titleFits('Love Story', 'Love') && !titleFits('Lovely', 'Love') && titleFits('Τα μαύρα μάτια σου', 'Τα Μαύρα Μάτια Σου') && !titleFits('Другая песня', 'Τα μαύρα μάτια σου'), 'titleFits');
async function findLyrics(t) {
  t = real(t);
  const enc = encodeURIComponent, title = cleanTitle(t.title), artist = firstArtist(t.artist);
  const dur = t.duration && !(t.preview && t.duration === 30) ? t.duration : 0;
  const app = canFetch(); // fontes sem liberação para navegador: só pelo app (PC/celular)
  let net = false; // alguma fonte respondeu: "não achou" é de verdade, não falta de internet
  const ask = async url => { const r = await fetchT(url); if (r.ok || r.status === 404) net = true; if (!r.ok) throw new Error(r.status); return r.json(); };
  const askText = async url => { const r = await getText(url); net = true; return r; };
  const near = (secs, tol = 3) => !dur || Math.abs(secs - dur) <= tol;
  const sameSong = (name, who, secs) => titleFits(name, title) && (artistLike(who, artist) || (dur && near(secs, 1.5) && simTitle(name) === simTitle(title))) && (!dur || near(secs, 12));
  const ent = s => s.replace(/&(apos|#39);/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const clean = lines => lines.map(x => ({ ...x, text: ent(x.text) })).filter(x => x.text && !LY_CREDIT.test(x.text) && !(x.t < 1 && norm(x.text).includes(norm(title)) && norm(x.text).includes(norm(artist))));

  const lrclib = async () => {
    const okTitle = x => titleFits(x.trackName, title);
    const fit = x => (dur ? Math.abs((x.duration || 0) - dur) : 0);
    const score = x => (x.syncedLyrics ? 0 : 1000) + fit(x) + (x.instrumental ? 500 : 0) + (artistLike(x.artistName, artist) ? 0 : 300);
    // outra versão (ao vivo, remix, clipe longo) tem outro tempo: com letra sincronizada, só até 12 s de diferença
    const pick = list => list.filter(x => (x.syncedLyrics || x.plainLyrics || x.instrumental) && okTitle(x) && (artistLike(x.artistName, artist) || (dur && fit(x) <= 2 && simTitle(x.trackName) === simTitle(title))) && !(x.syncedLyrics && dur && fit(x) > 12 && !x.plainLyrics)).sort((a, b) => score(a) - score(b))[0];
    let best = null;
    for (const url of [
      `https://lrclib.net/api/search?track_name=${enc(title)}&artist_name=${enc(artist)}`,
      `https://lrclib.net/api/search?track_name=${enc(title)}`,
      `https://lrclib.net/api/search?q=${enc(title + ' ' + artist)}`,
    ]) {
      try { best = pick(await ask(url)) || best; } catch {}
      if (best?.syncedLyrics || best?.instrumental) break;
    }
    return best;
  };
  const netease = async () => {
    const s = fromJson(await askText(`https://music.163.com/api/search/get?s=${enc(title + ' ' + artist)}&type=1&limit=8`));
    const songs = (s.result?.songs || []).filter(x => sameSong(x.name, x.artists?.map(a => a.name).join(' '), x.duration / 1000)).sort((a, b) => Math.abs(a.duration / 1000 - dur) - Math.abs(b.duration / 1000 - dur));
    for (const sg of songs.slice(0, 3)) {
      const lines = clean(parseLrc(fromJson(await askText(`https://music.163.com/api/song/lyric?id=${sg.id}&lv=1`)).lrc?.lyric || ''));
      if (lines.length > 4) return lines;
    }
  };
  const kugou = async () => {
    const s = fromJson(await askText(`https://lyrics.kugou.com/search?ver=1&man=yes&client=pc&keyword=${enc(artist + ' - ' + title)}&duration=${Math.round(dur * 1000)}&hash=`));
    const found = (s.candidates || []).filter(x => sameSong(x.song, x.singer, x.duration / 1000)).sort((a, b) => Math.abs(a.duration / 1000 - dur) - Math.abs(b.duration / 1000 - dur));
    for (const x of found.slice(0, 2)) {
      if (!/^\d+$/.test(x.id) || !/^[0-9A-Fa-f]+$/.test(x.accesskey)) continue;
      const d = fromJson(await askText(`https://lyrics.kugou.com/download?ver=1&client=pc&id=${x.id}&accesskey=${x.accesskey}&fmt=lrc&charset=utf8`));
      const lines = clean(parseLrc(d.content ? b64utf8(d.content) : ''));
      if (lines.length > 4) return lines;
    }
  };
  const genius = async () => {
    const s = fromJson(await askText(`https://genius.com/api/search/song?q=${enc(title + ' ' + artist)}&per_page=5`));
    const hit = (s.response?.sections?.[0]?.hits || []).map(h => h.result).find(r => simTitle(r.title) === simTitle(title) && artistLike(r.primary_artist?.name || r.artist_names, artist));
    if (!/^\/[A-Za-z0-9-]{1,200}-lyrics$/.test(hit?.path || '')) return;
    const html = await askText('https://genius.com' + hit.path);
    const doc = new DOMParser().parseFromString(html.slice(html.indexOf('<')), 'text/html'); // só lê o texto; nada da página é executado
    doc.querySelectorAll('[data-exclude-from-selection]').forEach(e => e.remove());
    doc.querySelectorAll('[data-lyrics-container] br').forEach(b => b.replaceWith('\n'));
    const txt = [...doc.querySelectorAll('[data-lyrics-container]')].map(e => e.textContent).join('\n')
      .split('\n').filter(l => !/^\s*\[[^\]]*\]\s*(\(x\d+\))?\s*$/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim(); // sem "[Refrão]", "[Verso 1]"…
    return txt.length > 40 ? txt : undefined;
  };
  const ovh = async () => {
    try { const o = await ask(`https://api.lyrics.ovh/v1/${enc(artist)}/${enc(title)}`); return o.lyrics?.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim() || undefined; } catch {}
  };
  const got = p => p.then(v => v, () => undefined);
  const [lr, ne, kg] = await Promise.all([got(lrclib()), app ? got(netease()) : undefined, app ? got(kugou()) : undefined]);
  if (lr?.instrumental) return { instrumental: true, v: LY_V };
  const cands = [];
  if (lr?.syncedLyrics) cands.push({ synced: parseLrc(lr.syncedLyrics), plain: lr.plainLyrics || '', src: 'LRCLIB' });
  if (ne) cands.push({ synced: ne, plain: '', src: 'NetEase' });
  if (kg) cands.push({ synced: kg, plain: '', src: 'Kugou' });
  // se a primeira discorda das outras duas, que concordam entre si, ela provavelmente é de outra música
  if (cands.length === 3 && lySim(cands[0], cands[1]) < .25 && lySim(cands[0], cands[2]) < .25 && lySim(cands[1], cands[2]) > .5) cands.push(cands.shift());
  if (!cands.length && lr?.plainLyrics) cands.push({ synced: null, plain: lr.plainLyrics, src: 'LRCLIB' });
  if (!cands.length) {
    const [gn, ov] = await Promise.all([app ? got(genius()) : undefined, got(ovh())]);
    if (gn) cands.push({ synced: null, plain: gn, src: 'Genius' });
    if (ov) cands.push({ synced: null, plain: ov, src: 'lyrics.ovh' });
  }
  if (!cands.length) { if (!net) throw new Error('sem internet'); return { none: true, v: LY_V }; }
  return { ...cands[0], alts: cands.slice(1, 4), v: LY_V };
}
// Cérebro local do DJ ajudando a letra: títulos de vídeo ("(Official Video)", "ft."), canais "VEVO"/"- Topic"…
// O catálogo da Apple dá o nome oficial; entre candidatos parecidos, ganha um artista que você já ouve.
async function canonicalTrack(t) {
  let artist = firstArtist(t.artist).replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').trim();
  const raw = t.title.replace(/\s*[([][^)\]]*(official|oficial|video|vídeo|audio|áudio|lyric|letra|clipe|visualizer|hd|4k)[^)\]]*[)\]]/ig, '').trim();
  const m = raw.match(/^(.+?)\s+[-–—]\s+(.+)$/), squash = s => norm(s).replace(/ /g, ''); // vídeo: "Artista - Música"
  const vid = m && (artistLike(m[1], artist) || squash(m[1]) === squash(artist) || squash(artist).includes(squash(m[1])));
  if (vid) artist = m[1].trim();
  const title = cleanTitle(vid ? m[2] : t.title);
  if (!artist || !title || t.local) return null;
  const r = await itj(`search?term=${encodeURIComponent(artist + ' ' + title)}&media=music&entity=song&limit=10`);
  const dur = t.duration && !(t.preview && t.duration === 30) ? t.duration : 0, mine = new Set(djProfile().top.slice(0, 40).map(norm));
  const ok = r.filter(x => x.trackName && x.artistName && titleFits(x.trackName, title) && (artistLike(x.artistName, artist) || mine.has(norm(firstArtist(x.artistName))))
    && (!dur || Math.abs(x.trackTimeMillis / 1000 - dur) <= 12));
  const best = ok.sort((a, b) => (mine.has(norm(firstArtist(b.artistName))) - mine.has(norm(firstArtist(a.artistName)))) || ((simTitle(b.trackName) === simTitle(title)) - (simTitle(a.trackName) === simTitle(title))))[0];
  if (!best) return null;
  const c = { ...t, title: best.trackName, artist: best.artistName, duration: dur || best.trackTimeMillis / 1000, preview: false };
  return norm(c.title) !== norm(t.title) || norm(c.artist) !== norm(t.artist) ? c : null;
}
// Transcrição por IA (Whisper, no ChatGPT ou na Groq): só quando nenhuma fonte de letra achou a música, e só com o
// áudio que o app tem nas mãos (baixadas, arquivos do aparelho, Audius). O YouTube não entrega o áudio ao app.
// Entende árabe e dezenas de línguas e devolve os tempos de cada trecho. Fica guardada: depois abre sem internet.
// IAs que ouvem áudio: as de "transcrição" (Whisper e parecidas) e as que entendem áudio no chat (Gemini, OpenRouter)
const STT = {
  openai: { url: 'https://api.openai.com/v1/audio/transcriptions', model: 'whisper-1' },
  groq: { url: 'https://api.groq.com/openai/v1/audio/transcriptions', model: 'whisper-large-v3' },
  mistral: { url: 'https://api.mistral.ai/v1/audio/transcriptions', model: 'voxtral-mini-latest', extra: { 'timestamp_granularities[]': 'segment' } },
  together: { url: 'https://api.together.xyz/v1/audio/transcriptions', model: 'openai/whisper-large-v3' },
  fireworks: { url: 'https://audio-prod.api.fireworks.ai/v1/audio/transcriptions', model: 'whisper-v3' },
  gemini: { chat: 'gemini-2.5-flash' }, openrouter: { chat: 'google/gemini-2.5-flash' },
};
const remoteHear = () => !!djKey && !!STT[aiProv()];
// ---------- Ouvido local: Whisper no próprio aparelho ----------
// Para quando a IA da chave não ouve áudio (Claude, NVIDIA, DeepSeek…) ou não há chave: o aparelho transcreve sozinho, de graça.
// Baixa uma vez (~80 MB): cada arquivo é conferido pela impressão digital (SHA-256) publicada e fica guardado no aparelho.
// No celular, o primeiro download espera o Wi-Fi.
// PC: modelo "small" (~250 MB, bem mais preciso em música); celular: "base" (~77 MB, mais leve). Cada um preso a uma versão.
const ASR_COMMON = { 'added_tokens.json': '9715fd2243b6f06a5858b5e32950d2853f73dd5bc201aafcf76f5082a2d8acd1', 'merges.txt': '2df2990a395e35e8dfbc7511e08c12d56018d8d04691e0133e5d63b21e154dc6',
  'normalizer.json': 'bf1c507dc8724ca9cf9903640dacfb69dae2f00edee4f21ceba106a7392f26dd', 'preprocessor_config.json': 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
  'special_tokens_map.json': 'e67ae3a0aaa99abcd9f187138e12db1f65c16a14761c50ef10eef2c174a7a691', 'tokenizer.json': '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566',
  'vocab.json': '50d6a919f0a0601d56a04eb583c780d18553aa388254ba3158eb6a00f13e2c1a' };
const ASR_MODELS = {
  'whisper-base': { rev: '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c', sha: { ...ASR_COMMON, 'config.json': 'f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b',
    'generation_config.json': '61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0', 'tokenizer_config.json': '2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573',
    'onnx/encoder_model_quantized.onnx': '5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46', 'onnx/decoder_model_merged_quantized.onnx': 'fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b' } },
  'whisper-small': { rev: '36050c46d777d46dc4b5f43f6d90574fc38f8732', sha: { ...ASR_COMMON, 'config.json': '457854d452f17661e197d74aee12b8e74fb75ba30ebfaa7426d0d61ea1e08a18',
    'generation_config.json': 'f538b28220c6a6d6f1af1458d4141cacb4ef4963df3de98a19490440c412ddf0', 'tokenizer_config.json': '2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce',
    'onnx/encoder_model_quantized.onnx': 'a43a83f3c5361cd591cfa7c36f14b43cf7cb22f47a415cc14a8d557be800fa92', 'onnx/decoder_model_merged_quantized.onnx': 'ec07c3cbb64172c39791e26ee870a65ac22b458c36722bfe2776b3dbf741e0c9' } },
};
const ASR_ID = window.ghm ? 'whisper-small' : 'whisper-base', ASR = ASR_MODELS[ASR_ID], ASR_BASE = `https://huggingface.co/onnx-community/${ASR_ID}/resolve/${ASR.rev}/`;
// motor (o mesmo da voz do DJ): no PC vem dentro do app; no celular, da CDN do pacote oficial, conferido
const ORT_CDN = { url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm', sha: '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d' };
const rawFetch = (...a) => (window.CapacitorWebFetch || window.fetch)(...a); // celular: o fetch nativo do navegador (arquivos grandes, sem passar pela ponte)
const sha256hex = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
const dlJobs = new Map();
function pinned(url, sha, progress) { // baixa uma vez, confere e guarda; da próxima vez vem do aparelho
  if (dlJobs.has(sha)) return dlJobs.get(sha);
  const job = (async () => {
    const hit = await idb.kvGet('dl:' + sha).catch(() => null);
    if (hit instanceof ArrayBuffer) return hit;
    let r = null;
    for (let a = 0; a < 3 && !r; a++) { try { r = await rawFetch(url); if (!r.ok) throw new Error('download ' + r.status); } catch (e) { r = null; if (a === 2) throw e; await new Promise(x => setTimeout(x, 1500 * (a + 1))); } } // rede instável: tenta de novo
    const total = +r.headers.get('content-length') || 0, reader = r.body.getReader(), parts = [];
    let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; progress?.(got, total); }
    const buf = new Uint8Array(got); let o = 0; for (const x of parts) { buf.set(x, o); o += x.length; }
    if (await sha256hex(buf.buffer) !== sha) throw new Error('arquivo diferente do publicado'); // não usa nada adulterado
    await idb.kvPut('dl:' + sha, buf.buffer).catch(() => {});
    return buf.buffer;
  })().finally(() => dlJobs.delete(sha));
  dlJobs.set(sha, job); return job;
}
let asrP = null, asrQ = Promise.resolve();
const asrHave = () => localStorage.getItem('ghm-asr') === ASR_ID + '@' + ASR.rev; // já baixado neste aparelho
const asrCan = () => set.aiLive && typeof WebAssembly === 'object' && !!window.crypto?.subtle && canFetch() && (asrHave() || (navigator.onLine && navigator.connection?.type !== 'cellular'));
// o motor roda num worker (asr.js); aqui só a conversa com ele
let asrW = null, asrN = 0;
const asrJobs = new Map();
function asrCall(msg, transfer = []) {
  return new Promise((res, rej) => { const id = ++asrN; asrJobs.set(id, { res, rej }); asrW.postMessage({ ...msg, id }, transfer); });
}
function asrReset(why) { asrW?.terminate(); asrW = null; asrP = null; for (const j of asrJobs.values()) j.rej(new Error(why)); asrJobs.clear(); }
function asrReady() {
  return asrP ||= (async () => {
    let shown = -10, seen = 0;
    const prog = (got, total) => { if (total < 5e6) return; seen = Math.round(got / total * 100); if (seen >= shown + 10 && !asrHave()) { shown = seen; toast(T('asrDl', seen)); } };
    const wasm = window.ghm?.ttsAsset ? bytesOf(await window.ghm.ttsAsset('ort.wasm')) : await pinned(ORT_CDN.url, ORT_CDN.sha, prog);
    const files = {}; // só os arquivos listados (e conferidos) vão para o motor
    for (const [name, sha] of Object.entries(ASR.sha)) files[name] = await pinned(ASR_BASE + name, sha, prog);
    asrW = new Worker('asr.js');
    asrW.onmessage = ({ data }) => { const j = asrJobs.get(data.id); if (!j) return; asrJobs.delete(data.id); data.err ? j.rej(new Error(data.err)) : j.res(data.out); };
    asrW.onerror = e => asrReset(e.message || 'ouvido parou');
    await asrCall({ type: 'init', wasm, files, revision: ASR.rev, model: 'onnx-community/' + ASR_ID }, [...new Set(Object.values(files))]);
    localStorage.setItem('ghm-asr', ASR_ID + '@' + ASR.rev);
  })().catch(e => { asrReset(String(e?.message || e)); throw e; });
}
// transcreve no aparelho, um trecho por vez (não trava o celular)
function localHear(blob, ctx = {}) {
  const run = async () => {
    await asrReady();
    const pcm = await to16k(blob);
    const lines = await asrCall({ type: 'run', pcm, lang: /^[a-z]{2}$/.test(ctx.lang || '') ? ctx.lang : null });
    const out = lines.map(x => ({ t: Math.max(0, +x.t || 0), text: String(x.text || '').trim().slice(0, 300) })).filter(x => /\p{L}/u.test(x.text) && !/^(♪|\[.*\]|\(.*\))$/.test(x.text) && !lyJunk(x.text));
    out.local = true; return out;
  };
  const p = asrQ.then(run, run); asrQ = p.catch(() => {}); return p;
}
const canHear = () => remoteHear() || asrCan();
const hearName = () => remoteHear() ? aiName() : T('asrName');
// áudio -> WAV 16 kHz mono (o formato que todas as IAs de chat aceitam)
// áudio -> PCM mono 16 kHz (o que o Whisper usa)
async function to16k(blob) {
  const ctx = new OfflineAudioContext(1, 1, 16000);
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000), src = off.createBufferSource();
  src.buffer = buf; src.connect(off.destination); src.start();
  return (await off.startRendering()).getChannelData(0);
}
async function toWav(blob) {
  const pcm = await to16k(blob), out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const w = (o, t) => [...t].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, 16000, true); out.setUint32(28, 32000, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
  return new Uint8Array(out.buffer);
}
// Ouve o áudio e devolve as linhas cantadas [{ t: segundos, text }]. err.auth = chave recusada.
// ctx: { prompt: nome da música + fim do trecho anterior (o Whisper usa como pista de vocabulário), lang: idioma já descoberto }
async function aiHear(blob, name, ctx = {}) {
  if (!remoteHear()) return localHear(blob, ctx); // a IA da chave não ouve áudio (ou não há chave): o aparelho ouve
  const prov = aiProv(), cfg = STT[prov];
  if (!cfg) return [];
  const clean = list => list.map(x => ({ t: Math.max(0, +x.t || 0), text: String(x.text || '').trim().slice(0, 300) })).filter(x => /\p{L}/u.test(x.text) && !/^(♪|\[.*\]|\(.*\))$/.test(x.text) && !lyJunk(x.text));
  if (cfg.chat) { // Gemini/OpenRouter: o áudio vai dentro do chat, e a IA devolve as linhas com o segundo em que começam
    const wav = blob.type === 'audio/wav' ? new Uint8Array(await blob.arrayBuffer()) : await toWav(blob), b64 = b64u(wav).replace(/-/g, '+').replace(/_/g, '/');
    const body = JSON.stringify({ model: (set.aiModel || '').trim() || cfg.chat, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [
      { type: 'text', text: 'Transcribe the SUNG lyrics of this music audio, in the original language and script, exactly as sung. Do not translate, do not guess or invent words; skip parts without vocals. ' + LY_SLANG + ' Answer ONLY with JSON: {"lines":[{"start":seconds_from_start_of_this_audio,"text":"line"}]}. If there are no vocals, answer {"lines":[]}.' + (ctx.prompt ? ' Context (song name and the lines just before this audio; use it only to spell names and words right): ' + ctx.prompt : '') },
      { type: 'input_audio', input_audio: { data: b64 + '='.repeat((4 - b64.length % 4) % 4), format: 'wav' } }] }] });
    let { status, text } = await aiSend(prov, body);
    if (status === 400 && /response_format|json_object/i.test(String(text))) ({ status, text } = await aiSend(prov, body.replace(',"response_format":{"type":"json_object"}', '')));
    if (status === 401 || status === 403 || (status === 400 && /api.?key/i.test(String(text)))) { const e = new Error('auth'); e.auth = true; throw e; }
    if (status < 200 || status >= 300) return [];
    const o = jsonIn(JSON.parse(text).choices?.[0]?.message?.content || '{}');
    return clean((Array.isArray(o.lines) ? o.lines : []).map(x => ({ t: x.start, text: x.text })));
  }
  const fields = { model: cfg.model, response_format: 'verbose_json', ...(cfg.extra || {}) };
  if (prov !== 'mistral') { if (ctx.prompt) fields.prompt = ctx.prompt.slice(-190); if (/^[a-z]{2}$/.test(ctx.lang || '')) fields.language = ctx.lang; }
  let status, text;
  if (window.ghm?.aiStt) ({ status, text } = await window.ghm.aiStt(prov, djKey, new Uint8Array(await blob.arrayBuffer()), name, fields)); // PC: pelo app
  else {
    const fd = new FormData(); fd.append('file', blob, name); for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    const r = await fetchT(cfg.url, { method: 'POST', headers: { Authorization: 'Bearer ' + djKey }, body: fd }, 180000); status = r.status; text = await r.text();
  }
  if (status === 401 || status === 403) { const e = new Error('auth'); e.auth = true; throw e; }
  if (status < 200 || status >= 300) return [];
  const j = JSON.parse(text);
  const out = clean((j.segments || []).filter(x => !(x.no_speech_prob > .6) && !(x.compression_ratio > 2.6)).map(x => ({ t: x.start, text: x.text })));
  out.lang = ISO_LANG[String(j.language || '').toLowerCase()] || (/^[a-z]{2}$/.test(j.language || '') ? j.language : ''); // trava o idioma nos próximos trechos
  return out;
}
const lyJunk = s => /amara\.org|legendas? (pela|por) |legendado por|transcri[çc][ãa]o e legendas|obrigad[oa] por (assistir|ver)|inscreva-se no (meu )?canal|thanks? (you )?for watching|subt[íi]tulos?( realizados)? por |sous-titr(es|age)|untertitel(ung)? (von|der|im)|sottotitoli (a cura|creati)|ご視聴|字幕(by|志愿者)/i.test(s) || /^[\s♪\[(]*(music|m[úu]sica|applause|aplausos?|laughter|silence|instrumental)[\s.!)\]♪]*$/i.test(s); // o Whisper escreve "Music" onde não há voz
console.assert(lyJunk('Music') && lyJunk('[Música]') && !lyJunk('Music box') && lyJunk('Legendas pela comunidade Amara.org') && lyJunk('Obrigado por assistir!') && lyJunk('Thanks for watching') && !lyJunk('Obrigado por me amar') && !lyJunk('Watching you sleep'), 'lyJunk');
const ISO_LANG = { portuguese: 'pt', english: 'en', spanish: 'es', japanese: 'ja', french: 'fr', italian: 'it', german: 'de', korean: 'ko', arabic: 'ar', russian: 'ru', chinese: 'zh', hindi: 'hi', turkish: 'tr', polish: 'pl', dutch: 'nl' };
function titleLang(t) {
  const words = fold(`${t.title || ''}`).replace(/\(.*?\)|\[.*?\]/g, ' ').match(/[a-z']+/g) || [];
  const n = {}; for (const [k, set1] of Object.entries(LY_SETS)) n[k] = words.filter(w => set1.has(w)).length;
  const [[k1, v1], [, v2]] = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return v1 >= 1 && v1 > v2 ? k1 : '';
}
// tira as repetições em sequência que o reconhecimento inventa em trechos sem voz ("I'm gonna say…" 15 vezes)
const dropLoops = lines => lines.filter((l, i) => !(i >= 2 && norm(l.text) === norm(lines[i - 1].text) && norm(l.text) === norm(lines[i - 2].text)));
const hearPrompt = (t, lines = []) => { const tail = lines.slice(-3).map(l => l.text).join(' '); return `${t.title} — ${t.artist}.` + (tail ? ' ' + tail : ''); };
// Coerência não é formalidade: a gíria da música fica (vale para escrever, revisar e traduzir a letra)
const LY_SLANG = 'Slang, street talk, regional words, swear words, contractions, invented words and vocal sounds are CORRECT in lyrics: never replace them with standard or formal language, and never "fix" their grammar (examples: tá, tô, pra, cê, mó, parça, "nós vai", gonna, ain\'t, finna, pa\' na\').';
// Revisão: a IA de texto (qualquer uma) relê a transcrição e corrige palavras ouvidas errado, sem mudar o tempo das linhas
const AI_LY_V = 4; // letras transcritas antes desta versão são refeitas
async function aiFixLyrics(t, lines) {
  if (!djKey || lines.length < 4) return null;
  const o = await aiJSON(`You fix speech-recognition errors in song lyrics. The lines below were transcribed automatically from a SUNG track with music behind the voice, so some words were misheard (wrong words that sound alike, broken names, nonsense phrases).
Song: "${t.title}" by ${t.artist}. Use what the title says (for example the anime, game or character it is about) to get names and terms right.
Rules:
- Return {"lines":[...]} with EXACTLY ${lines.length} strings, same order, one per input line. Never merge, split, drop or reorder lines.
- Fix what is misheard: replace it with the words that sound similar AND make sense in context (story, rhyme, grammar, the names from the title). Keep the original language of each line.
- Every line must make sense in its language, written the way the singer says it, with correct accents and spelling (Brazilian spelling for Portuguese). Read neighbouring lines as one sentence.
- ${LY_SLANG}
- A line that makes no sense must be rewritten as the most plausible phrase that sounds like it, in the same register as the rest of the song; first consider that it may be slang you should keep.
- Keep everything that already makes sense exactly as it is. Do not add new verses, do not translate, do not censor.`,
    JSON.stringify({ lines: lines.map(l => l.text) }),
    { type: 'object', additionalProperties: false, required: ['lines'], properties: { lines: { type: 'array', items: { type: 'string' } } } }, 8000, { temp: .1 });
  if (!Array.isArray(o.lines) || o.lines.length !== lines.length) return null;
  return lines.map((l, i) => ({ t: l.t, text: String(o.lines[i] || l.text).trim().slice(0, 300) || l.text }));
}
async function aiTranscribe(t) {
  if (!canHear() || !canFetch() || !navigator.onLine) return null;
  let blob = null;
  if (offline.has(t.id) || t.local) blob = (await idb.get(t.id).catch(() => null))?.blob || null;
  else if (/^https:\/\//.test(t.src || '') && !t.id.startsWith('it_') && !t.id.startsWith('dz_') && !t.id.startsWith('sp_')) { // Audius: música inteira
    const r = await fetchT(t.src, {}, 60000).catch(() => null); if (r?.ok) blob = await r.blob();
  }
  if (!blob || blob.size < 2e4 || blob.size > 24e6) return null; // limite das IAs: 25 MB
  let synced;
  try { synced = dropLoops(await aiHear(blob, 'song.' + ((blob.type.split('/')[1] || 'mp3').replace('mpeg', 'mp3').slice(0, 5)), { prompt: hearPrompt(t), lang: titleLang(t) })); }
  catch (e) { if (e?.auth) toast(T('djKeyErr', aiName())); else console.warn('transcrever', e); return null; }
  if (synced.length < 4) return null; // quase nada cantado (instrumental)
  const fixed = await aiFixLyrics(t, synced).catch(() => null);
  return { synced: fixed || synced, plain: '', src: T(fixed ? 'lyAiFixSrc' : 'lyAiSrc', hearName()), ai: true, aiV: AI_LY_V, alts: [], v: LY_V };
}
// ---------- Reconhecer músicas e achar pela letra ----------
// Ouve um trecho (som do aparelho ou microfone). Com token da AudD, identifica pelo som; sem token, o "ouvido" escreve o
// que é cantado e a busca por trecho de letra acha a música. A mesma busca serve para o que a pessoa digitar.
const lyTokens = s => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// quanto do trecho aparece na letra (pares de palavras seguidas), de 0 a 1
function lyCover(snip, lyric) {
  const a = lyTokens(snip), L = ' ' + lyTokens(lyric).join(' ') + ' ';
  if (a.length < 2) return a.length && L.includes(` ${a[0]} `) ? 1 : 0;
  let hit = 0;
  for (let i = 0; i < a.length - 1; i++) if (L.includes(` ${a[i]} ${a[i + 1]} `)) hit++;
  return hit / (a.length - 1);
}
console.assert(lyCover('no escape from reality', 'Caught in a landslide,\nNo escape from reality') === 1 && lyCover('banana azul voadora', 'no escape') === 0, 'lyCover');
const REC_COVERS = /karaok|tribute|made famous|instrumental|tabata|workout|\bcover\b|originally performed/i;
async function lyricFind(text) {
  const w = lyTokens(text);
  if (!w.length) return [];
  const mid = Math.max(0, (w.length >> 1) - 5);
  const queries = [...new Set([w.slice(0, 14), w.slice(mid, mid + 12), w.slice(-12)].map(a => a.join(' ')))].filter(q => q.length > 3);
  const cand = new Map();
  const add = (title, artist, id, rank) => {
    if (!title || !artist || artist === '群星') return; // "vários artistas" da NetEase: não diz de quem é
    const k = (simTitle(title) || fold(title)) + '|' + fold(firstArtist(artist));
    let c = cand.get(k); if (!c) cand.set(k, c = { title: String(title).slice(0, 200), artist: String(artist).slice(0, 200), id: 0, score: 0, cover: 0 });
    c.score += 1 / (rank + 1); c.id ||= +id || 0;
    if (title.length < c.title.length) c.title = String(title).slice(0, 200);
  };
  let answered = false;
  await Promise.allSettled([
    ...queries.map(async q => { // NetEase: procura dentro das letras (o /search/get devolve vazio quando o cookie dela volta junto)
      const j = fromJson(await getText(`https://music.163.com/api/cloudsearch/pc?s=${encodeURIComponent(q)}&type=1006&limit=8`));
      answered = true;
      (j.result?.songs || []).forEach((s, i) => add(s.name, (s.ar || s.artists || []).map(a => a.name).join(', '), s.id, i));
    }),
    (async () => { // Deezer: trechos que são o próprio nome da música (refrão)
      const j = await dzJson(`https://api.deezer.com/search?q=${encodeURIComponent(w.slice(0, 8).join(' '))}&limit=8`);
      answered = true;
      (j.data || []).forEach((t, i) => add(t.title, t.artist?.name, 0, i + 1));
    })(),
  ]);
  if (!answered) throw new Error('net');
  const top = [...cand.values()].sort((a, b) => b.score - a.score).slice(0, 10);
  await pool(top, 4, async c => { // confere o trecho contra a letra de verdade
    if (!c.id) return;
    try { const j = fromJson(await getText(`https://music.163.com/api/song/lyric?id=${c.id}&lv=1`)); c.cover = lyCover(text, String(j.lrc?.lyric || '').replace(/\[[^\]]*\]/g, ' ')); } catch {}
  });
  const rank = c => c.cover * 10 + c.score - (REC_COVERS.test(c.title + ' ' + c.artist) ? 3 : 0);
  return top.sort((a, b) => rank(b) - rank(a)).slice(0, 5).map(c => ({ title: c.title, artist: c.artist, sure: c.cover >= .5 && w.length >= 4 }));
}
async function auddFind(blob) {
  const fd = new FormData(); fd.append('api_token', auddKey); fd.append('file', blob, 'clip.wav');
  const j = await (await rawFetch('https://api.audd.io/', { method: 'POST', body: fd, signal: AbortSignal.timeout(30000) })).json();
  if (j.status !== 'success') throw new Error('audd ' + (j.error?.error_code || ''));
  const r = j.result;
  return r?.title ? { title: String(r.title).slice(0, 200), artist: String(r.artist || '').slice(0, 200), sure: true } : null;
}
const recCanHear = () => remoteHear() || (typeof WebAssembly === 'object' && !!window.crypto?.subtle && canFetch() && (asrHave() || (navigator.onLine && navigator.connection?.type !== 'cellular')));
const recList = () => { try { const r = JSON.parse(localStorage.getItem('ghm-recog') || '[]'); return Array.isArray(r) ? r.filter(x => x && x.title) : []; } catch { return []; } };
let recBusy = false, recStopper = null, recUnseen = false, recSeq = 0;
const recSay = (k, ...a) => { $('recmsg').textContent = k ? T(k, ...a) : ''; };
function recState(on) {
  recBusy = on;
  $('recorb').classList.toggle('on', on); $('recorb').disabled = on; $('recalt').disabled = on; $('recstop').hidden = !on;
}
// a música achada vira uma que dá para tocar (Deezer; se não, iTunes)
async function recTrack(r) {
  const dz = canFetch() ? await dzFind(firstArtist(r.artist), r.title).catch(() => null) : null;
  if (dz) return dz;
  const list = await itunes(`https://itunes.apple.com/search?term=${encodeURIComponent(r.artist + ' ' + r.title)}&media=music&entity=song&limit=5&country=${itCountry()}`).catch(() => []);
  return list.find(t => titleFits(t.title, r.title) && artistLike(t.artist, r.artist)) || null;
}
async function recShow(box, list, label) {
  const seq = box._seq = (box._seq || 0) + 1;
  const rows = list.map(r => {
    const d = el('div', 'recrow');
    d.append(el('b', null, r.title), el('small', null, r.artist));
    return d;
  });
  box.replaceChildren(...rows);
  await pool(list.map((r, i) => [r, i]), 3, async ([r, i]) => {
    const t = await recTrack(r);
    if (box._seq !== seq) return;
    const tag = label ? ' · ' + T(r.sure ? 'recSure' : 'recMaybe') : '';
    if (t) {
      const row = qpRow(t, () => { $('recdlg').close(); playFrom([t], 0); });
      row.querySelector('small').textContent = t.artist + tag;
      rows[i].replaceWith(row); rows[i] = row;
    } else { // não está nas lojas: abre a busca com o nome
      const b = el('button', 'btn', T('recFind'));
      b.onclick = () => { $('recdlg').close(); lastQ = `${r.artist} ${r.title}`; show('search'); };
      rows[i].classList.add('off'); rows[i].append(b);
      rows[i].querySelector('small').textContent = r.artist + tag;
    }
  });
}
function recHistPaint() {
  const list = recList().slice(0, 8);
  $('rechistbox').hidden = !list.length;
  if (list.length) recShow($('rechist'), list);
}
async function recRun(blob, seq, tried) { // do trecho gravado até o resultado (tried: o Android já perguntou à AudD)
  const stale = () => seq !== recSeq;
  recState(true); recSay('recThinking'); $('recheard').textContent = ''; $('recres').replaceChildren();
  let list = [], why = 'recNone';
  try {
    if (!navigator.onLine) why = 'recNet';
    else {
      if (auddKey && !tried) {
        try { const r = await auddFind(blob); if (r) list = [r]; }
        catch (e) { console.warn('audd', e); if (/audd 90\d/.test(e.message)) toast(T('recKeyBad')); }
      }
      if (!list.length) {
        if (!recCanHear()) why = 'recNeedWifi';
        else {
          const heard = (await aiHear(blob, 'clip.wav', {})).map(l => l.text).join(' ').trim();
          if (stale()) return;
          if (heard) $('recheard').textContent = T('recHeard', heard.slice(0, 140));
          if (lyTokens(heard).length < 3) why = 'recNoVoice';
          else list = await lyricFind(heard);
        }
      }
    }
  } catch (e) { console.warn('reconhecer', e); if (e?.auth) toast(T('djKeyErr', aiName())); why = e.message === 'net' ? 'recNet' : 'recNone'; }
  if (!stale()) recPresent(list, why);
}
function recPresent(list, why, told) { // told: o aviso do Android já tem o nome
  recState(false);
  recSay(list.length ? '' : why);
  if (list.length) {
    recShow($('recres'), list, true);
    const best = list[0];
    if (best.sure) {
      localStorage.setItem('ghm-found', (+localStorage.getItem('ghm-found') || 0) + 1);
      localStorage.setItem('ghm-recog', JSON.stringify([{ title: best.title, artist: best.artist, at: Date.now() }, ...recList().filter(x => x.title !== best.title || x.artist !== best.artist)].slice(0, 30)));
      recHistPaint(); badgeCheck();
    }
  }
  const head = list.length ? `${list[0].title} · ${list[0].artist}` : T(why);
  if (!told) GHN?.recResult?.({ title: list.length ? head : T('recTitle'), text: list.length ? T(list[0].sure ? 'recSure' : 'recMaybe') : head }).catch(() => {});
  recUnseen = document.hidden;
}
// PC (e navegador): espera o som começar e grava 12 s
async function recCapture(source, signal) {
  const raw = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  const stream = source === 'mic' ? await navigator.mediaDevices.getUserMedia({ audio: raw })
    : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: raw });
  stream.getVideoTracks().forEach(t => t.stop());
  const ctx = new AudioContext();
  try {
    if (!stream.getAudioTracks().length) throw new Error('sem som');
    const an = ctx.createAnalyser(), data = new Float32Array(an.fftSize = 2048);
    ctx.createMediaStreamSource(stream).connect(an);
    const tick = () => new Promise(r => setTimeout(r, 100)), loud = () => { an.getFloatTimeDomainData(data); return data.some(v => Math.abs(v) > (source === 'mic' ? .02 : .004)); };
    recSay('recWait');
    for (let i = 0; !loud(); i++) { if (signal.aborted) return null; if (i > 250) return 'silent'; await tick(); }
    const rec = new MediaRecorder(new MediaStream(stream.getAudioTracks())), parts = [];
    rec.ondataavailable = e => parts.push(e.data);
    const done = new Promise(r => rec.onstop = r);
    rec.start(500);
    for (let s = 12; s > 0 && !signal.aborted; s--) { recSay('recHearing', s); for (let i = 0; i < 10 && !signal.aborted; i++) await tick(); }
    rec.stop(); await done;
    return signal.aborted ? null : new Blob(parts, { type: rec.mimeType });
  } finally { stream.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {}); }
}
async function recListen(source) {
  if (recBusy) return;
  if (!navigator.onLine) return recSay('recNet');
  const seq = ++recSeq;
  if (idx >= 0 && !isPaused()) toggle(); // a nossa música não pode entrar no trecho
  recState(true); $('recheard').textContent = ''; $('recres').replaceChildren();
  if (GHN?.recStart) { // celular: o Android grava e avisa quando terminar
    recSay(source === 'phone' ? 'recOtherWait' : 'recListening');
    recStopper = () => GHN.recCancel().catch(() => {});
    try { await GHN.recStart({ source }); } catch { if (seq === recSeq) { recState(false); recSay('recErr'); } }
    return;
  }
  const abort = new AbortController();
  recStopper = () => abort.abort();
  try {
    const got = await recCapture(source, abort.signal);
    if (seq !== recSeq || !got) return;
    if (got === 'silent') { recState(false); return recSay(source === 'mic' ? 'recSilentMic' : 'recSilent'); }
    await recRun(new Blob([await toWav(got)], { type: 'audio/wav' }), seq);
  } catch (e) { console.warn('ouvir', e); if (seq === recSeq) { recState(false); recSay('recErr'); } }
}
function recCancel() {
  recSeq++; recStopper?.(); recStopper = null;
  recState(false); recSay(GHN?.recStart ? 'recIdlePhone' : 'recIdlePc');
}
function openRec() {
  recUnseen = false;
  if (!recBusy && !$('recres').childElementCount && !$('recmsg').textContent) recSay(GHN?.recStart ? 'recIdlePhone' : 'recIdlePc');
  $('recalt').textContent = T(GHN?.recStart ? 'recOtherApp' : 'recGoMic');
  $('recorb').setAttribute('aria-label', T(GHN?.recStart ? 'recGoMic' : 'recGoPc'));
  $('recshort').hidden = !GHN?.tileAdd;
  $('reckey').value = ''; $('reckey').placeholder = auddKey ? maskKey(auddKey) : T('recKeyPh');
  recHistPaint();
  if (!$('recdlg').open) $('recdlg').showModal();
}
function recButton() { const b = el('button', 'btn'); b.innerHTML = ic('listen'); b.append(T('recOpen')); b.onclick = openRec; return b; }
$('recorb').onclick = () => recListen(GHN?.recStart ? 'mic' : 'system');
$('recalt').onclick = () => recListen(GHN?.recStart ? 'phone' : 'mic');
$('recstop').onclick = recCancel;
$('recdlg').addEventListener('close', () => { if (recBusy && !window.Capacitor) recCancel(); }); // no celular a pessoa sai para o outro app: continua
$('recly').onsubmit = async e => {
  e.preventDefault();
  const q = $('recq').value.trim();
  if (!q) return;
  if (recBusy) recCancel();
  const seq = ++recSeq;
  $('recheard').textContent = ''; $('recres').replaceChildren(); recSay('recThinking'); $('recq').blur();
  try {
    const list = await lyricFind(q);
    if (seq !== recSeq) return;
    recSay(list.length ? '' : 'recNone');
    if (list.length) { await recShow($('recres'), list, true); $('recres').scrollIntoView({ block: 'nearest', behavior: set.anim === 'off' ? 'auto' : 'smooth' }); }
  } catch { if (seq === recSeq) recSay('recNet'); }
};
$('reckey').onchange = () => {
  const v = $('reckey').value.trim();
  if (v && !/^[A-Za-z0-9_-]{16,100}$/.test(v)) return toast(T('djKeyBad'));
  auddKey = v; keySave('auddkey', v); $('reckey').value = ''; $('reckey').placeholder = v ? maskKey(v) : T('recKeyPh'); toast(T(v ? 'recKeySaved' : 'recKeyOff'));
};
$('rectile').onclick = async () => { const r = await GHN.tileAdd().catch(() => null); if (!r?.ok) toast(T('recShortHint')); };
$('recwidget').onclick = async () => { const r = await GHN.recWidgetPin().catch(() => null); if (!r?.ok) toast(T('recNoWidget')); };
setTimeout(() => { // depois que a página terminou de montar (usa o lado nativo, declarado mais abaixo)
  if (!GHN?.recTake) return;
  let taking = false;
  const take = async () => {
    if (taking) return;
    taking = true;
    try {
      const r = await GHN.recTake();
      if (r.has) {
        const seq = ++recSeq;
        recStopper = () => GHN.recCancel().catch(() => {}); // “parar” também desliga o serviço que espera o nome
        if (r.silent) { recState(false); recSay(r.source === 'mic' ? 'recSilentMic' : 'recSilent'); if (!document.hidden) openRec(); else recUnseen = true; }
        else {
          if (!document.hidden) openRec(); else recUnseen = true;
          if (r.title) { $('recheard').textContent = ''; recPresent([{ title: String(r.title), artist: String(r.artist || ''), sure: true }], '', true); } // o Android já descobriu
          else await recRun(new Blob([fromB64(r.data)], { type: 'audio/wav' }), seq, r.tried);
        }
      } else if (recBusy && !r.running && recStopper && $('recmsg').textContent !== T('recThinking')) { recState(false); recSay('recIdlePhone'); } // cancelado pelo aviso
    } catch (e) { console.warn('reconhecer', e); }
    taking = false;
  };
  const back = async () => {
    if (document.hidden) return;
    await take();
    const o = await GHN.recOpened().catch(() => null);
    if (o?.open || recUnseen) openRec();
  };
  nativeOn(GHN, 'recDone', take).catch(() => {});
  nativeOn(GHN, 'recError', () => { recState(false); recSay('recErr'); }).catch(() => {});
  document.addEventListener('visibilitychange', back);
  back();
}, 1500);

