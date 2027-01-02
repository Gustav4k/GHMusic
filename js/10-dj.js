// ---------- DJ com IA ----------
// Aprende com o que você ouve neste aparelho: músicas completas, puladas, favoritas, playlists e horário.
// Sem chave: o DJ local monta sets com seus artistas e com artistas parecidos (rádio e "relacionados" do Deezer).
// Com chave da Anthropic: o Claude Haiku 5.5 escolhe o set e apresenta como um DJ de rádio.
let hist = JSON.parse(localStorage.getItem('ghm-hist') || '[]'), listen = null;
let djKey = localStorage.getItem('ghm-djkey') || '', djBusy = false, djAhead = null; // djAhead: { q: fila, p: próximo bloco }
// ---------- IA do usuário (qualquer provedor) ----------
// A mesma chave serve para o DJ e para traduzir letras. Claude usa o SDK oficial; os outros, a API no formato
// "chat completions" que todos eles aceitam. A chave é do usuário e fica só no aparelho dele (cofre criptografado).
const AI = {
  claude: { name: 'Claude', model: 'claude-haiku-5-5' },
  openai: { name: 'ChatGPT', url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  gemini: { name: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.5-flash' },
  groq: { name: 'Groq', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'llama-3.3-70b-versatile' },
  openrouter: { name: 'OpenRouter', url: 'https://openrouter.ai/api/v1/chat/completions', model: 'openrouter/auto' },
  deepseek: { name: 'DeepSeek', url: 'https://api.deepseek.com/chat/completions', model: 'deepseek-chat' },
  xai: { name: 'Grok', url: 'https://api.x.ai/v1/chat/completions', model: 'grok-3-mini' },
  mistral: { name: 'Mistral', url: 'https://api.mistral.ai/v1/chat/completions', model: 'mistral-small-latest' },
  nvidia: { name: 'NVIDIA', url: 'https://integrate.api.nvidia.com/v1/chat/completions', model: 'nvidia/nemotron-3.5-lightning-30b-a3b' },
  together: { name: 'Together AI', url: 'https://api.together.xyz/v1/chat/completions', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
  fireworks: { name: 'Fireworks', url: 'https://api.fireworks.ai/inference/v1/chat/completions', model: 'accounts/fireworks/models/llama-v3p3-70b-instruct' },
  perplexity: { name: 'Perplexity', url: 'https://api.perplexity.ai/chat/completions', model: 'sonar' },
  cerebras: { name: 'Cerebras', url: 'https://api.cerebras.ai/v1/chat/completions', model: 'llama-3.3-70b' },
  cohere: { name: 'Cohere', url: 'https://api.cohere.ai/compatibility/v1/chat/completions', model: 'command-a-03-2025' },
  huggingface: { name: 'Hugging Face', url: 'https://router.huggingface.co/v1/chat/completions', model: 'meta-llama/Llama-3.3-70B-Instruct' },
  qwen: { name: 'Qwen (Alibaba)', url: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen-plus' },
  moonshot: { name: 'Kimi (Moonshot)', url: 'https://api.moonshot.ai/v1/chat/completions', model: 'kimi-k2-0905-preview' },
  sambanova: { name: 'SambaNova', url: 'https://api.sambanova.ai/v1/chat/completions', model: 'Meta-Llama-3.3-70B-Instruct' },
};
// pelo começo da chave dá para saber de quem ela é (DeepSeek e Mistral não têm marca: escolha na lista)
const aiGuess = k => /^sk-ant-/.test(k) ? 'claude' : /^sk-or-/.test(k) ? 'openrouter' : /^gsk_/.test(k) ? 'groq' : /^xai-/.test(k) ? 'xai' : /^AIza/.test(k) ? 'gemini'
  : /^nvapi-/.test(k) ? 'nvidia' : /^tgp_/.test(k) ? 'together' : /^fw_/.test(k) ? 'fireworks' : /^pplx-/.test(k) ? 'perplexity' : /^csk-/.test(k) ? 'cerebras' : /^hf_/.test(k) ? 'huggingface' : /^sk-/.test(k) ? 'openai' : '';
const aiProv = () => AI[set.aiProv] ? set.aiProv : aiGuess(djKey) || 'claude';
const aiName = () => AI[aiProv()].name;
const aiAuto = {}; // modelo trocado sozinho quando o padrão saiu do ar (as IAs aposentam modelos com frequência)
const aiModel = () => (set.aiModel || '').trim() || aiAuto[aiProv()] || AI[aiProv()].model;
// O modelo padrão não existe mais: pergunta à própria IA quais modelos ela tem e escolhe um de conversa
async function aiNewModel(prov) {
  let list;
  if (window.ghm?.aiModels) list = await window.ghm.aiModels(prov, djKey);
  else { const r = await fetchT(AI[prov].url.replace(/\/chat\/completions$/, '/models'), { headers: { Authorization: 'Bearer ' + djKey } }); list = r.ok ? await r.text() : ''; }
  let ids = []; try { const j = JSON.parse(list); ids = (j.data || j.models || []).map(m => String(m.id || m.name || '')).filter(Boolean); } catch {}
  const bad = /embed|guard|safety|rerank|whisper|tts|speech|audio|image|vision|-vl|vlm|clip|moderation|detector|retriever|pii|starcoder|code|calibration|translate/i;
  const ok = ids.filter(i => !bad.test(i));
  const pick = ok.find(i => /instruct|chat|turbo|versatile|lightning|flash|mini|small|sonar|command/i.test(i)) || ok[0];
  if (pick && pick !== aiModel()) { aiAuto[prov] = pick; return true; }
  return false;
}
console.assert(aiGuess('nvapi-x') === 'nvidia' && aiGuess('hf_x') === 'huggingface' && aiGuess('sk-ant-x') === 'claude' && aiGuess('sk-proj-x') === 'openai' && aiGuess('gsk_x') === 'groq' && aiGuess('AIzaX') === 'gemini' && aiGuess('sk-or-v1') === 'openrouter' && aiGuess('xyz') === '', 'aiGuess');
// lê o JSON da resposta mesmo se vier com ```json ou texto em volta
const jsonIn = t => { const a = t.indexOf('{'), b = t.lastIndexOf('}'); return JSON.parse(a >= 0 && b > a ? t.slice(a, b + 1) : '{}'); };
// Pergunta à IA e devolve um objeto. err.auth = chave recusada.
// envia o pedido à IA: no PC sai pelo app (só para os endereços da lista); no celular, direto
async function aiSend(prov, body) {
  if (window.ghm?.aiPost) return window.ghm.aiPost(prov, djKey, body);
  const r = await fetchT(AI[prov].url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + djKey }, body }, 90000);
  return { status: r.status, text: await r.text() };
}
async function aiJSON(system, user, schema, maxTokens = 4000, opt = {}) {
  const prov = aiProv();
  if (prov === 'claude') {
    const Anthropic = await loadSdk();
    const client = new Anthropic({ apiKey: djKey, dangerouslyAllowBrowser: true });
    try {
      const msg = await client.messages.create({ model: aiModel(), max_tokens: maxTokens, output_config: { effort: 'low', format: { type: 'json_schema', schema } }, system, messages: [{ role: 'user', content: user }] }, { timeout: 60000, maxRetries: 1 });
      if (msg.stop_reason === 'refusal' || msg.stop_reason === 'max_tokens') throw new Error(msg.stop_reason);
      return jsonIn(msg.content.find(b => b.type === 'text')?.text || '{}');
    } catch (e) { if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) e.auth = true; throw e; }
  }
  const body = JSON.stringify({ model: opt.model || aiModel(), temperature: opt.temp ?? .7, max_tokens: maxTokens, response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: system + '\n\nAnswer ONLY with one JSON object that follows this JSON Schema: ' + JSON.stringify(schema) }, { role: 'user', content: user }] });
  let { status, text } = await aiSend(prov, body);
  if (status === 400 && /response_format|json_object|not supported/i.test(String(text))) ({ status, text } = await aiSend(prov, body.replace(',"response_format":{"type":"json_object"}', '')));
  if (status === 401 || status === 403 || (status === 400 && /api.?key/i.test(String(text)))) { const e = new Error('auth'); e.auth = true; throw e; } // Gemini recusa chave com 400
  if (opt.model && [400, 404, 410, 422].includes(status) && /model/i.test(String(text))) return aiJSON(system, user, schema, maxTokens, { ...opt, model: '' }); // modelo de tradução saiu do ar: usa o normal
  if ([400, 404, 410, 422].includes(status) && /model/i.test(String(text)) && !(set.aiModel || '').trim() && !aiAuto[prov] && await aiNewModel(prov).catch(() => false))
    return aiJSON(system, user, schema, maxTokens, opt); // tenta de novo uma vez com o modelo novo
  if (status < 200 || status >= 300) throw new Error('ia ' + status + ' ' + String(text).slice(0, 160));
  return jsonIn(JSON.parse(text).choices?.[0]?.message?.content || '{}');
}
// ---------- Chaves guardadas com segurança ----------
// PC: proteção do Windows (DPAPI) no main.js. Celular: Android Keystore. Só no navegador (sem app) fica no armazenamento da página.
const SEC = window.ghm?.secretGet ? { get: n => window.ghm.secretGet(n), set: (n, v) => window.ghm.secretSet(n, v) }
  : window.Capacitor?.Plugins?.GHNative && window.Capacitor.getPlatform?.() === 'android' ? { get: async n => (await window.Capacitor.Plugins.GHNative.secretGet({ name: n })).value, set: (n, v) => window.Capacitor.Plugins.GHNative.secretSet({ name: n, value: v }) } : null;
const LS_KEY = { ytkey: 'ghm-ytkey', djkey: 'ghm-djkey', synckey: 'ghm-synckey', auddkey: 'ghm-auddkey' };
let auddKey = localStorage.getItem('ghm-auddkey') || '';
const maskKey = k => k ? k.slice(0, 4) + '…' + '•'.repeat(8) : '';
async function keySave(name, v) {
  if (SEC) { try { await SEC.set(name, v); localStorage.removeItem(LS_KEY[name]); return; } catch {} }
  if (v) localStorage.setItem(LS_KEY[name], v); else localStorage.removeItem(LS_KEY[name]); // sem cofre disponível
}
// Abre o cofre: chaves antigas em texto aberto vão para ele (só some do armazenamento depois de guardada lá)
const keysReady = (async () => {
  if (!SEC) return;
  for (const n of ['ytkey', 'djkey', 'auddkey']) {
    try {
      const old = localStorage.getItem(LS_KEY[n]);
      if (old) { await SEC.set(n, old); localStorage.removeItem(LS_KEY[n]); }
      const v = await SEC.get(n);
      if (typeof v === 'string' && v) { if (n === 'ytkey') { if (v !== ytKey) setKeyMem(v); } else if (n === 'djkey') djKey = v; else auddKey = v; }
    } catch {}
  }
})();
// ---------- Assistente: chave do YouTube para ouvir as músicas inteiras ----------
const GKEY_RE = /^AIza[0-9A-Za-z_-]{35}$/;
let wizTimer = 0, wizTried = '';
async function ytCheck(k) { // pergunta ao próprio YouTube se a chave funciona
  try {
    const r = await fetchT(`https://www.googleapis.com/youtube/v3/search?part=id&type=video&maxResults=1&q=music&key=${encodeURIComponent(k)}`, {}, 12000);
    if (r.ok) return 'ok';
    const why = JSON.stringify((await r.json().catch(() => ({}))).error || '');
    return /quota/i.test(why) ? 'ok' : /accessNotConfigured|has not been used|is disabled|SERVICE_DISABLED/i.test(why) ? 'off' : 'bad';
  } catch { return 'net'; }
}
async function clipKey() { // só uma chave do Google é lida da área de transferência
  try {
    const v = window.ghm?.readClipboard ? (await window.ghm.readClipboard() || '').trim() : GHN?.clipKey ? (await GHN.clipKey()).key || '' : '';
    return GKEY_RE.test(v) ? v : '';
  } catch { return ''; }
}
async function wizTry(k, auto) {
  const say = m => $('wizmsg').textContent = m;
  k = (k || '').trim();
  if (!/^[A-Za-z0-9_-]{30,60}$/.test(k)) { if (!auto) say(T('badKey')); return; }
  say(T('wizChecking'));
  const r = await ytCheck(k);
  if (r === 'ok') {
    setKey(k); $('wizkey').value = ''; say(T('wizOk'));
    window.ghm?.clearClipboardIf?.(k); GHN?.clipClear?.({ value: k }).catch?.(() => {}); // tira a chave da área de transferência
    clearInterval(wizTimer); setTimeout(() => $('ytwiz').close(), 1600); toast(T('wizOk'));
  } else say(T({ off: 'wizOff', bad: 'wizBad', net: 'offlineNet' }[r]));
}
const wizWatch = async () => { if (!$('ytwiz').open) return; const k = await clipKey(); if (k && k !== wizTried) { wizTried = k; $('wizkey').value = k; wizTry(k, true); } };
function openWiz() {
  if (!canFetch()) { openSync(); $('fullh').scrollIntoView(); return; } // navegador: só dá para colar a chave
  localStorage.setItem('ghm-ytwiz', '1');
  $('wizmsg').textContent = ytKey ? T('wizHave', maskKey(ytKey)) : ''; $('wizkey').value = ''; wizTried = '';
  if (!$('ytwiz').open) $('ytwiz').showModal();
  clearInterval(wizTimer); wizTimer = setInterval(wizWatch, 1200);
}
const wizOpen = async which => {
  try { if (window.ghm?.openGoogle) await window.ghm.openGoogle(which); else await GHN.openGoogle({ which }); } catch { toast(T('offlineNet')); }
};
$('wizgo1').onclick = () => wizOpen('enable'); $('wizgo2').onclick = () => wizOpen('key');
$('wizsave').onclick = () => wizTry($('wizkey').value);
$('wizkey').onpaste = () => setTimeout(() => wizTry($('wizkey').value), 0);
$('ytwiz').addEventListener('close', () => clearInterval(wizTimer));
$('ytwizopen').onclick = () => { $('sync').close(); openWiz(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) wizWatch(); }); // voltou do Google com a chave copiada
const period = h => h < 6 ? 0 : h < 12 ? 1 : h < 18 ? 2 : 3;
function logListen(done) {
  if (!listen) return;
  const t = listen, secs = Math.round(done ? t.duration || curTime() : curTime()) || 0;
  listen = null;
  hist.push({ id: t.id, title: t.title, artist: t.artist, at: Date.now(), h: new Date().getHours(), secs, done: !!done, skip: !done && secs >= 2 && secs < 30 && (t.duration || 0) > 45 });
  hist = hist.slice(-600);
  localStorage.setItem('ghm-hist', JSON.stringify(hist)); syncSoon();
}
// O que você procura também diz seu gosto: artista pesquisado (+1), página de artista aberta (+1,5). Perde força em 60 dias.
const taste = (() => { try { const t = JSON.parse(localStorage.getItem('ghm-taste') || '{}'); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; } catch { return {}; } })();
function tasteAdd(artist, w) {
  const a = firstArtist(artist || '').slice(0, 120); if (!a) return;
  const x = taste[a] || { w: 0, at: 0 }; x.w = Math.min(12, x.w + w); x.at = Date.now(); taste[a] = x;
  const keys = Object.keys(taste); if (keys.length > 300) keys.sort((p, q) => taste[p].at - taste[q].at).slice(0, keys.length - 300).forEach(k => delete taste[k]);
  try { localStorage.setItem('ghm-taste', JSON.stringify(taste)); } catch {}
}
function djProfile() {
  const sc = new Map(), add = (a, w) => { a = firstArtist(a); if (a && a !== T('localArtist')) sc.set(a, (sc.get(a) || 0) + w); };
  const now = Date.now(), hours = [0, 0, 0, 0];
  for (const x of hist) { add(x.artist, (x.skip ? -1.5 : x.done ? 2 : 1) * Math.max(.3, 1 - (now - x.at) / 5184e6)); if (!x.skip) hours[period(x.h)]++; } // últimos 60 dias pesam mais
  for (const f of favs) add(f.artist, 3);
  for (const [a, x] of Object.entries(taste)) add(a, x.w * Math.max(.2, 1 - (now - x.at) / 5184e6)); // pesquisas e páginas de artista
  for (const p of playlists) for (const t of p.tracks.slice(0, 400)) add(t.artist, .25);
  const ranked = [...sc].filter(([a]) => !isBlocked({ title: '', artist: a })).sort((a, b) => b[1] - a[1]);
  return { top: ranked.filter(([, s]) => s > 0).map(([a]) => a), skipped: ranked.filter(([, s]) => s < -1).map(([a]) => a).reverse(), hours, n: hist.length };
}
const shuffleArr = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// tira repetidas e o que tocou há pouco; espalha para não ter o mesmo artista duas vezes seguidas
const fresh = list => { const seen = new Set(hist.slice(-60).map(x => x.id)), keys = new Set(); return list.filter(t => { const k = norm(firstArtist(t.artist)) + '|' + simTitle(t.title); if (seen.has(t.id) || keys.has(k)) return false; keys.add(k); return true; }); };
const spread = list => { const out = [], rest = [...list]; while (rest.length) { const i = rest.findIndex(t => firstArtist(t.artist) !== firstArtist(out.at(-1)?.artist)); out.push(...rest.splice(Math.max(0, i), 1)); } return out; };
console.assert(spread([{ artist: 'A' }, { artist: 'A' }, { artist: 'B' }]).map(t => t.artist).join('') === 'ABA' && fresh([{ id: 'x1', title: 'S', artist: 'A' }, { id: 'x2', title: 'S (Remastered)', artist: 'A' }]).length === 1, 'dj spread/fresh');

// Deezer: catálogo público com artistas parecidos, rádio por artista e prévias de 30 s.
const dzJson = async url => { const t = await getText(url); return JSON.parse(t.slice(t.indexOf('{'))); };
const fromDeezer = t => ({ id: 'dz_' + t.id, title: t.title, artist: t.artist?.name || '', album: t.album?.title, duration: t.duration || 30, preview: true,
  cover: t.album?.cover_xl || t.album?.cover_big || '', src: t.preview || '', srcAt: Date.now() });
const dzArtist = async name => { const d = (await dzJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=5`)).data || []; return d.find(a => norm(a.name) === norm(name)) || d[0]; };
const dzTracks = async path => ((await dzJson(`https://api.deezer.com/${path}`)).data || []).filter(t => t.readable !== false).map(fromDeezer);
async function dzFind(artist, title) {
  const d = (await dzJson(`https://api.deezer.com/search?q=${encodeURIComponent(`artist:"${artist}" track:"${title}"`)}&limit=5`)).data || [];
  const x = d.find(t => simTitle(t.title) === simTitle(title) && artistLike(t.artist?.name, artist)) || d.find(t => artistLike(t.artist?.name, artist));
  return x ? fromDeezer(x) : null;
}

async function djLocal(kind, seeds) {
  const p = djProfile();
  seeds ||= shuffleArr(p.top.slice(0, 12)).slice(0, kind === 'discover' ? 3 : 4);
  const greet = T('djG' + period(new Date().getHours()));
  if (!seeds.length) return { say: T('djNewLine'), tracks: shuffleArr(await audius('/tracks/trending')).slice(0, 15) };
  const known = async names => (await Promise.all(names.map(n => dzArtist(n).then(a => a && artistLike(a.name, n) ? a : null).catch(() => null)))).filter(Boolean);
  let arts = await known(seeds);
  if (!arts.length) arts = await known(shuffleArr(p.top.slice(0, 12)).slice(0, 3)); // nenhum achado: volta ao seu gosto
  const each = async (list, fn) => (await Promise.all(list.map(x => fn(x).catch(() => [])))).flat();
  if (kind === 'discover') {
    const known = new Set([...p.top, ...p.skipped].map(norm));
    const rel = shuffleArr((await each(arts, a => dzJson(`https://api.deezer.com/artist/${a.id}/related?limit=8`).then(d => d.data || []))).filter(a => !known.has(norm(a.name)))).slice(0, 6);
    return { say: T('djDiscLine', seeds.slice(0, 2).join(' & ')), tracks: spread(fresh(shuffleArr(await each(rel, a => dzTracks(`artist/${a.id}/top?limit=3`))))).slice(0, 15) };
  }
  if (kind === 'favs' && favs.length) {
    const mine = shuffleArr(favs.filter(f => !f.local).slice()).slice(0, 9);
    const deep = await each(arts.slice(0, 3), a => dzTracks(`artist/${a.id}/top?limit=4`));
    return { say: T('djFavLine'), tracks: spread([...mine, ...fresh(shuffleArr(deep)).slice(0, 6)]) };
  }
  // mix: rádio de cada artista seu (já mistura parecidos) + os sucessos dele
  const radio = await each(arts, a => dzTracks(`artist/${a.id}/radio?limit=12`));
  const mine = await each(arts, a => dzTracks(`artist/${a.id}/top?limit=4`));
  const tracks = spread(fresh(shuffleArr([...shuffleArr(mine).slice(0, 7), ...shuffleArr(radio).slice(0, 12)]))).slice(0, 15);
  return { say: T('djSetLine', greet, tracks.length, seeds.slice(0, 3).join(', ')), tracks };
}

// Claude Haiku 5.5 pelo SDK oficial da Anthropic (anthropic.js, carregado só quando há chave).
let sdkP = null;
const loadSdk = () => sdkP ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'anthropic.js'; s.onload = () => res(window.Anthropic); s.onerror = () => { sdkP = null; rej(new Error('sdk')); }; document.head.append(s); });
const DJ_SYSTEM = `You are DJ GH, the personal DJ inside the GHMusic music app. From the listener's profile, build a set of 15 real, existing songs (artist and title exactly as on streaming services) for their request.
Mix about 60% songs by or close to artists they love with 40% fresh discoveries that fit. Avoid artists they often skip and songs they just played. Order the set so the energy flows.
For a mood (chill, energy, focus) or a free-text request, follow it while staying close to their taste. "continue" means keep the vibe of the songs listed in the request.
Write "say": one or two short sentences in the listener's language, warm, like a radio host introducing the set and why it fits them. Do not invent facts about the artists.`;
const DJ_SCHEMA = { type: 'object', additionalProperties: false, required: ['say', 'picks'], properties: {
  say: { type: 'string' },
  picks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['artist', 'title'], properties: { artist: { type: 'string' }, title: { type: 'string' } } } } } };
async function djClaude(kind, ask) {
  const p = djProfile();
  const out = await aiJSON(DJ_SYSTEM, JSON.stringify({
      request: ask || kind, language: langEn(set.lang), local_time: new Date().toString().slice(0, 21),
      top_artists: p.top.slice(0, 25), often_skipped: p.skipped.slice(0, 10),
      recently_played: hist.slice(-25).map(x => `${x.artist} — ${x.title}${x.skip ? ' (skipped)' : ''}`),
      favorites_sample: shuffleArr(favs.slice()).slice(0, 20).map(f => `${f.artist} — ${f.title}`),
    }), DJ_SCHEMA);
  const found = new Array(15);
  await pool((out.picks || []).slice(0, 15).map((x, i) => [x, i]), 4, async ([x, i]) => { found[i] = await dzFind(String(x.artist), String(x.title)).catch(() => null); });
  return { say: String(out.say || '').slice(0, 300), tracks: spread(fresh(found.filter(Boolean))) };
}
async function djBuild(kind, ask, seeds) {
  let note = '';
  const allowed = r => ({ ...r, tracks: r.tracks.filter(t => !isBlocked(t)) });
  if (djKey && canFetch()) {
    try { const r = allowed(await djClaude(kind, ask)); if (r.tracks.length >= 3) return r; }
    catch (e) { if (e?.auth) note = T('djKeyErr', aiName()); }
  }
  const r = await djLocal(['discover', 'favs'].includes(kind) ? kind : 'mix', seeds);
  if (note) r.say = note;
  return allowed(r);
}
function djTalk(text) {
  if (!text) return;
  $('djline').textContent = text;
  const b = $('djsay');
  if ($('djp').hidden) { b.textContent = text; b.classList.add('on'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('on'), 7000); }
  if (set.djVoice) djSpeak(text);
}
// ---------- Voz do DJ ----------
// Voz neural masculina (Piper) rodando no próprio aparelho, no PC e no celular. No PC os arquivos vêm no app e o modelo é
// conferido pelo main.js; no celular, motor e modelo são baixados uma vez (no Wi-Fi), conferidos (SHA-256) e guardados.
// Enquanto não está pronta, ou se falhar, a voz do sistema. A música abaixa devagar enquanto ele fala e volta depois.
const VOICE = { pt: 'pt_BR-faber-medium', en: 'en_US-ryan-medium', es: 'es_MX-ald-medium' };
const VOICE_DL = { // caminho no repositório oficial do Piper, SHA-256 do modelo e da configuração
  'pt_BR-faber-medium': ['pt/pt_BR/faber/medium/', '858555e3a064209c57088fe6bd70c4c3dc54d03eaa00c45d5ecaf43a33f95aa7', '7e694de195ae3fc36dd732c445eb04fb49b649854893cb5506b978f0d50a1d6f'],
  'en_US-ryan-medium': ['en/en_US/ryan/medium/', 'abf4c274862564ed647ba0d2c47f8ee7c9b717d27bdad9219100eb310db4047a', '44034c056cb15681b2ad494307c7f3f2e4499d1253c700c711fa0a4607ffe78d'],
  'es_MX-ald-medium': ['es/es_MX/ald/medium/', '019b3803293c93e34a206dd2e53a3889209a514e786fd7144f7b70196c579b63', 'efab736e62e5321dd5d063d1b46e63c59ce655419816355b81d025c1a8d6b03c'],
};
const PIPER_CDN = { 'piper_phonemize.wasm': ['https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm', 'b777cd107a91d2bcc6a1ea46f2c26a662a7407394fe84589198aeaa83dd7a9d6'],
  'piper_phonemize.data': ['https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data', '29f1025eb23a5b5c192cd14a6efbce4509402ff265405072ee6f7d1a09b78f8c'],
  'ort.wasm': [ORT_CDN.url, ORT_CDN.sha] };
const neuralVoice = () => !!VOICE[set.lang] && (!!window.ghm?.ttsVoice || (!!GHN && typeof WebAssembly === 'object' && !!window.crypto?.subtle));
const voiceHave = key => !!window.ghm?.ttsVoice || localStorage.getItem('ghm-voice') === key; // celular: já baixada
let ttsKey = '', ttsP = null, ttsCtx = null, ttsNode = null, duckT = 0, voiceWarned = false;
function fadeLevel(to, ms) {
  clearInterval(duckT);
  const from = audio.volume, t0 = performance.now();
  duckT = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); setLevel(from + (to - from) * k * (2 - k)); if (k >= 1) clearInterval(duckT); }, 30);
}
const duck = () => { djTalking = true; fadeLevel(savedVol() * .28, 450); }, unduck = () => { djTalking = false; fadeLevel(savedVol(), 1100); };
const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.append(s); });
const bytesOf = u8 => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
function piperReady() {
  const key = VOICE[set.lang] || VOICE.pt;
  if (ttsKey === key) return Promise.resolve();
  return ttsP ||= (async () => {
    if (!window.GHTTS) await loadScript('tts.js');
    const g = window.ghm;
    if (g?.ttsVoice) {
      const [ortWasm, piperWasm, piperData, v] = await Promise.all([g.ttsAsset('ort.wasm'), g.ttsAsset('piper_phonemize.wasm'), g.ttsAsset('piper_phonemize.data'), g.ttsVoice(key)]);
      await window.GHTTS.init({ ortWasm: bytesOf(ortWasm), piperWasm: bytesOf(piperWasm), piperData: bytesOf(piperData), model: new Uint8Array(v.model), config: JSON.parse(v.config) });
    } else { // celular: baixa uma vez, confere cada arquivo e guarda
      let shown = -10; const prog = (got, total) => { const p = total ? Math.round(got / total * 100) : 0; if (total > 5e6 && p >= shown + 10 && !voiceHave(key)) { shown = p; toast(T('voiceDlA', p)); } };
      const [dir, msha, csha] = VOICE_DL[key], base = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/' + dir + key;
      const [ortWasm, piperWasm, piperData, model, cfg] = await Promise.all([pinned(...PIPER_CDN['ort.wasm']), pinned(...PIPER_CDN['piper_phonemize.wasm']), pinned(...PIPER_CDN['piper_phonemize.data']), pinned(base + '.onnx', msha, prog), pinned(base + '.onnx.json', csha)]);
      await window.GHTTS.init({ ortWasm, piperWasm, piperData, model: new Uint8Array(model), config: JSON.parse(new TextDecoder().decode(cfg)) });
      localStorage.setItem('ghm-voice', key);
    }
    ttsKey = key;
  })().finally(() => { ttsP = null; });
}
window.ghm?.onTtsProgress?.(p => toast(T('voiceDl', p)));
nativeOn(GHN, 'ttsDone', () => unduck());
// "DJ" como se fala hoje (e não "dê-jota"): grafia que o motor de voz lê do jeito certo em cada idioma.
// Conferido no fonemizador: pt "didjêi" -> dʒidʒˈei, es "diyéi" -> diʝˈei; em inglês "DJ" já sai "dee-jay".
const DJ_SAY = { pt: 'didjêi', en: 'DJ', es: 'diyéi' };
const speakable = text => text.replace(/\bD\.?\s?J(s?)\b\.?/g, (_, pl) => (DJ_SAY[set.lang] || 'DJ') + pl);
console.assert(speakable('Oi, eu sou o DJ GH e os DJs').includes('didjêi GH') || set.lang !== 'pt', 'speakable');
async function djSpeak(text) {
  text = speakable(String(text || '').slice(0, 600)); if (!text) return;
  // celular: a voz neural só depois de baixada (no Wi-Fi); até lá, a do sistema
  const neural = neuralVoice() && (voiceHave(VOICE[set.lang]) || ttsKey === VOICE[set.lang]);
  if (!neural && neuralVoice() && GHN && navigator.onLine && navigator.connection?.type !== 'cellular') piperReady().catch(e => console.warn('voz neural', e)); // baixa em segundo plano
  if (!neural && GHN?.speak) { await nativeOn(GHN, 'ttsDone', () => unduck()); duck(); try { await GHN.speak({ text, lang: locale() }); return; } catch { unduck(); } }
  if (neural) {
    try {
      await piperReady();
      const { pcm, rate } = await window.GHTTS.speak(text);
      let peak = 0; for (const x of pcm) peak = Math.max(peak, Math.abs(x)); if (peak > 0) { const g = .9 / peak; for (let i = 0; i < pcm.length; i++) pcm[i] *= g; }
      ttsCtx ||= new AudioContext(); await ttsCtx.resume();
      try { if (ttsNode) ttsNode.onended = null; ttsNode?.stop(); } catch {}
      const buf = ttsCtx.createBuffer(1, pcm.length, rate); buf.copyToChannel(pcm, 0);
      ttsNode = ttsCtx.createBufferSource(); ttsNode.buffer = buf; ttsNode.connect(ttsCtx.destination);
      ttsNode.onended = unduck; duck(); ttsNode.start(ttsCtx.currentTime + .25);
      return;
    } catch (e) {
      console.warn('voz neural', e); if (!voiceWarned) { voiceWarned = true; toast(T('voiceErr')); }
      if (GHN?.speak) { await nativeOn(GHN, 'ttsDone', () => unduck()); duck(); try { await GHN.speak({ text, lang: locale() }); return; } catch { unduck(); } }
    }
  }
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text); u.lang = locale(); u.rate = 1;
  const vs = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith(u.lang.slice(0, 2)));
  u.voice = vs.find(v => /natural|neural|online/i.test(v.name)) || vs.find(v => v.lang.replace('_', '-') === u.lang) || vs[0] || null;
  duck(); u.onend = u.onerror = unduck;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
async function djSet(kind, ask, how) {
  if (djBusy) return;
  if (!ask && !djProfile().top.length) { tasteAsk(); return; } // ainda não sabe seu gosto: pede uma pesquisa
  djBusy = true; $('djorb').classList.add('busy'); $('djline').textContent = T('djThinking');
  const picked = chosenSeq;
  const res = await djBuild(kind, ask).catch(() => null);
  djBusy = false; $('djorb').classList.remove('busy');
  if (!res?.tracks.length) { $('djline').textContent = T('djErr'); return; }
  // escolheu uma música enquanto o DJ pensava: o set entra na fila, não passa por cima dela
  if (idx >= 0 && (how === 'queue' || picked !== chosenSeq)) { upNext.push(...res.tracks); res.tracks.forEach(t => qpFresh.add(t.id)); setTimeout(() => qpFresh.clear(), 1500); bumpBtn(document.querySelectorAll('.qbtn'), '+' + res.tracks.length); qpPaint(); }
  else { queue = res.tracks; start(0, false); }
  $('djorb').classList.add('live');
  for (const st of stats === myStats ? [myStats] : [myStats, stats]) (st.y[new Date().getFullYear()] ||= newYear()).dj++; statDirty = true;
  djTalk(res.say);
}
// DJ contínuo: quando a fila chega na última música, o próximo bloco já vem sendo preparado.
const djExtends = () => set.dj && set.djAuto && !shuffle && idx >= 0 && idx === queue.length - 1 && queue !== fixedQ;
const djSeeds = () => [...new Set(queue.slice(-8).map(t => firstArtist(t.artist)).filter(Boolean))].slice(-3);
function djPrepare() {
  if (djAhead?.q !== queue) djAhead = { q: queue, p: djBuild('continue', 'continue: ' + queue.slice(-6).map(t => `${t.artist} — ${t.title}`).join('; '), djSeeds()).catch(() => null) };
  return djAhead.p;
}
async function djExtend() {
  const seq = playSeq, res = await djPrepare();
  if (seq !== playSeq) return; // outra música foi escolhida (ou já avançou) enquanto o DJ pensava: não troca
  djAhead = null;
  // nada repetido: nem a mesma faixa, nem a mesma música vinda de outra fonte (nome + artista), nem as 30 últimas tocadas
  const key = t => simTitle(t.title) + '|' + norm(firstArtist(t.artist)), seen = new Set([...queue, ...recent.slice(0, 30)].map(key));
  const add = (res?.tracks || []).filter(t => !seen.has(key(t)) && seen.add(key(t)));
  if (!add.length) { if (qStop) { if (!isPaused()) toggle(); return; } return start(idx + 1); }
  queue.push(...add);
  next(); // o que foi posto em "A seguir" enquanto isso toca antes
  djTalk(T('djMoreLine', add.length));
}
function djDna() {
  const p = djProfile();
  if (!p.top.length) return T('djDnaEmpty');
  const h = p.hours.indexOf(Math.max(...p.hours));
  return [T('djDna', p.top.slice(0, 3).join(', ')), p.n > 10 ? T('djDnaHour', T('djP' + h)) : '', p.skipped.length ? T('djDnaSkip', p.skipped.slice(0, 2).join(', ')) : '', '· ' + (djKey ? T('djAI', aiName()) : T('djLocal'))].filter(Boolean).join(' ');
}
function renderDj() {
  const c = $('djchips'); c.replaceChildren();
  const chip = (k, fn, cls) => { const b = el('button', cls, T(k)); b.onclick = fn; c.append(b); };
  chip('djMix', () => djSet('mix'), 'main');
  chip('djDiscover', () => djSet('discover'));
  chip('djFavs', () => djSet('favs'));
  if (djKey) { chip('djChill', () => djSet('chill')); chip('djEnergy', () => djSet('energy')); chip('djFocus', () => djSet('focus')); }
  if (idx >= 0) chip('djQueue', () => djSet('mix', '', 'queue'));
  $('djask').hidden = !djKey;
  djMore();
  const a = $('djauto'); a.setAttribute('aria-checked', !!set.djAuto); a.onclick = () => { set.djAuto = !set.djAuto; saveSet(); renderDj(); };
  $('djdna').textContent = djDna();
  if (!$('djline').textContent) $('djline').textContent = T('djHello', T('djG' + period(new Date().getHours())));
}
const applyDj = () => { $('djorb').hidden = !set.dj; if (!set.dj) { $('djp').hidden = true; $('djsay').classList.remove('on'); } };
$('djorb').onclick = () => { const p = $('djp'); p.hidden = !p.hidden; if (!p.hidden) { renderDj(); $('djsay').classList.remove('on'); } };
$('djx').onclick = () => $('djp').hidden = true;
$('djask').onsubmit = e => { e.preventDefault(); const q = $('djq').value.trim(); if (q) { djSet('ask', q); $('djq').value = ''; } };
document.addEventListener('pointerdown', e => { if (!$('djp').hidden && !e.target.closest('#djp, #djorb')) $('djp').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('djp').hidden = true; });
applyDj();

