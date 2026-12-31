// ---------- Spotify (páginas públicas, sem login) ----------
// O navegador bloqueia por CORS; no app de PC (window.ghm) e no Android (CapacitorHttp) funciona.
const getText = async (url, token) => {
  if (window.ghm) return window.ghm.getText(url, token);
  // SoundCloud: pede a versão de computador (a de celular não traz os dados das músicas)
  const headers = token ? { Authorization: 'Bearer ' + token, Accept: 'application/json' }
    : /^https:\/\/(soundcloud\.com|on\.soundcloud\.com|api-v2\.soundcloud\.com|a-v2\.sndcdn\.com)\//.test(url) ? { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' }
    : /^https:\/\/(genius\.com|lyrics\.kugou\.com)\//.test(url) ? { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' } : {};
  const http = window.Capacitor?.Plugins?.CapacitorHttp; // Android: requisição nativa, sem CORS
  if (http) { const r = await http.get({ url, headers, responseType: 'text' }); if (r.status >= 400) throw new Error(r.status); return (r.url || '') + '\n' + (typeof r.data === 'string' ? r.data : JSON.stringify(r.data)); }
  const r = await fetchT(url, { headers }, 20000); if (!r.ok) throw new Error(r.status); return r.text();
};
const spotifyId = (s, kind) => s.match(new RegExp(`${kind}[/:]([A-Za-z0-9]{22})`))?.[1];
const spotifyTrackIds = s => [...new Set([...s.matchAll(/track[/:]([A-Za-z0-9]{22})/g)].map(m => m[1]))];
console.assert(spotifyId('https://open.spotify.com/intl-pt/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x', 'playlist') === '37i9dQZF1DXcBWIGoYBM5M' && !spotifyId('oi', 'playlist')
  && spotifyTrackIds('https://open.spotify.com/track/4HCOHRCSQelz2GPX8iTamO\nhttps://open.spotify.com/track/4HCOHRCSQelz2GPX8iTamO\nspotify:track:3h5T5JypYU7huFiVYhv1dr').length === 2, 'spotifyId');
// Links curtos do app de celular (spotify.link/…) são abertos para descobrir a playlist de verdade.
async function resolvePlaylistId(s) {
  const id = spotifyId(s, 'playlist');
  if (id) return id;
  const short = s.match(/https:\/\/(spotify\.link\/[A-Za-z0-9]+|spotify\.app\.link\/[A-Za-z0-9?=&_-]+)/)?.[0];
  if (!short) return null;
  // Só a URL final (1ª linha) ou o og:url: o resto da página tem outras playlists que não são a sua.
  const text = await getText(short), finalUrl = text.split('\n')[0];
  return spotifyId(finalUrl, 'playlist') || spotifyId(text.match(/property="og:url" content="([^"]+)"/)?.[1] || '', 'playlist');
}
async function spotifyState(kind, id) {
  const html = await getText(`https://open.spotify.com/embed/${kind}/${id}`);
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
  if (!m) throw new Error('sem dados');
  return JSON.parse(m[1]).props.pageProps.state;
}
const spotifyEntity = async (kind, id) => (await spotifyState(kind, id)).data.entity;
// Token anônimo que o próprio embed do Spotify entrega; vale ~1 h, guardado por 30 min.
let spTok = null;
async function spotifyToken(trackId, state) {
  if (spTok && Date.now() - spTok.at < 30 * 60e3) return spTok.v;
  const v = (state || await spotifyState('track', trackId)).settings?.session?.accessToken;
  if (!v) throw new Error('sem token');
  spTok = { v, at: Date.now() };
  return v;
}
// Dados de uma música (nome, artistas, duração, capa) num pedido leve; serve para playlists com centenas de músicas.
const b62hex = s => { let n = 0n; for (const c of s) n = n * 62n + BigInt('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(c)); return n.toString(16).padStart(32, '0'); };
console.assert(b62hex('4HCOHRCSQelz2GPX8iTamO') === '9a8c0ad3bcf94cef96823827ca3c4e56', 'b62hex');
async function spotifyMeta(id, token) {
  const text = await getText(`https://spclient.wg.spotify.com/metadata/4/track/${b62hex(id)}?market=from_token`, token);
  const d = JSON.parse(text.slice(text.indexOf('{')));
  const img = d.album?.cover_group?.image || [];
  const file = (img.find(i => i.size === 'DEFAULT') || img[0])?.file_id;
  return { id: 'sp_' + id, title: d.name, artist: (d.artist || []).map(a => a.name).join(', '), duration: (d.duration || 0) / 1000,
    preview: true, cover: file ? 'https://i.scdn.co/image/' + file : '', src: '' };
}
// Ordem completa das músicas (o embed só mostra 100). Lê em blocos se o Spotify cortar a lista.
async function spotifyAllIds(spId, token) {
  const ids = [];
  for (let from = 0, guard = 0; guard < 50; guard++) {
    const url = `https://spclient.wg.spotify.com/playlist/v2/playlist/${spId}` + (from ? `?from=${from}&length=100` : '');
    const text = await getText(url, token);
    const d = JSON.parse(text.slice(text.indexOf('{')));
    const items = d.contents?.items || [];
    ids.push(...items.map(i => i.uri?.match(/^spotify:track:([A-Za-z0-9]{22})$/)?.[1]).filter(Boolean));
    from += items.length;
    if (!d.contents?.truncated || !items.length || from >= (d.length || 0)) break;
  }
  return [...new Set(ids)];
}
const fromSpotify = t => {
  const id = t.uri.split(':').pop();
  return { id: 'sp_' + id, title: t.title || t.name, artist: (t.subtitle || t.artists?.map(a => a.name).join(', ') || '').replace(/ /g, ' '),
    duration: (t.duration || 30000) / 1000, preview: true, cover: t.visualIdentity?.image?.at(-1)?.url || '', src: t.audioPreview?.url || '' };
};
// Capa de cada música: oEmbed do Spotify (aceita CORS em qualquer lugar), buscada só quando a capa aparece na tela.
async function spotifyCover(t) {
  const r = await fetchT(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${t.id.slice(3)}`);
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).thumbnail_url || '';
}

// ---------- SoundCloud (páginas públicas, sem login) ----------
// Lê só os dados das músicas (nome, artista, duração, capa) para tocar pelo caminho de sempre (YouTube com a chave, letra etc.).
// Aceita: música (soundcloud.com/artista/musica), álbum/playlist (…/sets/…) e o link curto do app (on.soundcloud.com/…).
const SC_RESERVED = new Set(['sets', 'likes', 'tracks', 'albums', 'reposts', 'followers', 'following', 'popular-tracks', 'comments', 'spotlight', 'toptracks', 'playlists']);
function scLinks(text) {
  const out = [];
  for (const m of String(text).matchAll(/https?:\/\/(?:(?:www\.|m\.)?soundcloud\.com\/([A-Za-z0-9_-]{1,100})\/(sets\/)?([A-Za-z0-9_-]{1,200})|on\.soundcloud\.com\/([A-Za-z0-9]{1,40}))/g)) {
    if (m[4]) out.push('https://on.soundcloud.com/' + m[4]);
    else if (m[2] || !SC_RESERVED.has(m[3])) out.push(`https://soundcloud.com/${m[1]}/${m[2] ? 'sets/' : ''}${m[3]}`);
  }
  return [...new Set(out)];
}
console.assert(scLinks('ouve https://soundcloud.com/forss/flickermood?si=x e https://m.soundcloud.com/forss/sets/soulhack https://soundcloud.com/forss/likes https://on.soundcloud.com/AbC12').join() === 'https://soundcloud.com/forss/flickermood,https://soundcloud.com/forss/sets/soulhack,https://on.soundcloud.com/AbC12', 'scLinks');
// "Artista - Música" é comum no título do SoundCloud: separa para achar a música certa (YouTube, letra)
function fromSc(v) {
  const meta = v.publisher_metadata?.artist, m = String(v.title || '').match(/^(.+?)\s+[-–—]\s+(.+)$/);
  let artist = meta || v.user?.username || '', title = v.title || '';
  const lc = x => String(x || '').toLowerCase().trim();
  if (m && (!meta || lc(m[1]).includes(lc(meta)) || lc(meta).includes(lc(m[1])))) { artist = meta || m[1]; title = m[2]; }
  const art = (v.artwork_url || v.user?.avatar_url || '').replace(/-large\./, '-t500x500.');
  return { id: 'sc_' + v.id, title: title.trim(), artist: artist.trim(), duration: (v.full_duration || v.duration || 0) / 1000, preview: true, ...(v.policy === 'SNIP' && { snip: true }), cover: /^https:\/\//.test(art) ? art : '', src: '' };
}
console.assert(fromSc({ id: 1, title: 'Drake - Hotline Bling', user: { username: 'uploader' }, duration: 1000 }).artist === 'Drake' && fromSc({ id: 2, title: 'Flickermood', user: { username: 'Forss' }, publisher_metadata: { artist: 'Forss' }, duration: 2000 }).title === 'Flickermood', 'fromSc');
const scHydration = html => { const m = html.match(/window\.__sc_hydration\s*=\s*(\[.*?\]);\s*<\/script>/s); return m ? JSON.parse(m[1]) : []; };
// chave pública que o próprio site do SoundCloud usa (está nos arquivos do site); só para ler nomes de músicas de playlists
let scCid = '';
async function scClientId(html) {
  if (scCid) return scCid;
  const assets = [...(html || await getText('https://soundcloud.com/discover')).matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[0-9a-z-]{1,60}\.js/g)].map(m => m[0]).reverse();
  for (const a of assets.slice(0, 6)) { const c = (await getText(a).catch(() => '')).match(/client_id:"([A-Za-z0-9]{16,64})"/)?.[1]; if (c) return scCid = c; }
  throw new Error('sem chave do SoundCloud');
}
async function scTracks(ids, html) {
  const cid = await scClientId(html), got = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const text = await getText(`https://api-v2.soundcloud.com/tracks?ids=${ids.slice(i, i + 50).join(',')}&client_id=${cid}`);
    JSON.parse(text.slice(text.indexOf('['))).forEach(v => got.set(String(v.id), fromSc(v)));
  }
  return ids.map(id => got.get(String(id))).filter(Boolean);
}
// Lê um link: devolve { kind: 'track', tracks } ou { kind: 'playlist', pl, tracks }
async function scRead(url) {
  const text = await getText(url), html = text.slice(text.indexOf('\n') + 1);
  const h = scHydration(html), snd = h.find(x => x.hydratable === 'sound')?.data, pl = h.find(x => x.hydratable === 'playlist')?.data;
  if (pl) {
    const full = new Map(pl.tracks.filter(t => t.title).map(t => [String(t.id), fromSc(t)]));
    const missing = pl.tracks.filter(t => !t.title).map(t => String(t.id)).slice(0, 1000);
    if (missing.length) (await scTracks(missing, html)).forEach(t => full.set(t.id.slice(3), t));
    return { kind: 'playlist', pl, tracks: pl.tracks.map(t => full.get(String(t.id))).filter(Boolean) };
  }
  if (snd) return { kind: 'track', tracks: [fromSc(snd)] };
  throw new Error('sem dados');
}
async function importSc(links, target, say) {
  const tracks = []; let last = null;
  for (const [i, u] of links.entries()) {
    say(T('scReading', i + 1, links.length));
    const r = await scRead(u);
    if (r.kind === 'playlist' && !target) { // álbum/playlist vira uma playlist do app (importar de novo atualiza)
      const pl = r.pl, art = (pl.artwork_url || r.tracks[0]?.cover || '').replace(/-large\./, '-t500x500.');
      let p = playlists.find(x => x.soundcloud === String(pl.id));
      if (!p) { p = { id: 'scp_' + pl.id, soundcloud: String(pl.id), spotify: '', tracks: [] }; playlists.unshift(p); }
      Object.assign(p, { name: String(pl.title || 'SoundCloud').slice(0, 80), owner: pl.user?.username || '', cover: /^https:\/\//.test(art) ? art : '', tracks: p.ordered ? keepOrder(p.tracks, r.tracks) : r.tracks });
      savePls(); last = p;
    } else tracks.push(...r.tracks);
  }
  if (tracks.length) { last = target || newPlaylist(T('imported')); const n = addTracks(last, tracks); toast(T('nAdded', n)); }
  if (last) showPlaylist(last);
}
// Busca músicas pelos IDs (sincronização e "Adicionar músicas copiadas"), na ordem pedida.
const ID_RE = /^(it_\d{1,15}|dz_\d{1,15}|sc_\d{1,15}|sp_[A-Za-z0-9]{22}|[A-Za-z0-9]{1,20})$/;
async function tracksByIds(ids, progress) {
  const got = new Map();
  const it = ids.filter(id => id.startsWith('it_')).map(id => id.slice(3));
  for (let i = 0; i < it.length; i += 100) (await itunes(`https://itunes.apple.com/lookup?id=${it.slice(i, i + 100).join(',')}&country=BR`)).forEach(t => got.set(t.id, t));
  const au = ids.filter(id => !/^(it|sp|dz|sc)_/.test(id));
  for (let i = 0; i < au.length; i += 50) {
    const r = await fetchT(`${API}/tracks?${au.slice(i, i + 50).map(id => 'id=' + id).join('&')}&${APP}`);
    if (r.ok) (await r.json()).data.filter(t => t.is_streamable !== false && !t.stream_conditions).map(fromAudius).forEach(t => got.set(t.id, t));
  }
  await pool(ids.filter(id => id.startsWith('dz_')), 4, async id => { try { got.set(id, fromDeezer(await dzJson(`https://api.deezer.com/track/${id.slice(3)}`))); } catch {} });
  const sc = ids.filter(id => id.startsWith('sc_'));
  if (sc.length) try { (await scTracks(sc.map(id => id.slice(3)))).forEach(t => got.set(t.id, t)); } catch {}
  const sp = ids.filter(id => id.startsWith('sp_'));
  let done = 0;
  if (sp.length) {
    const token = await spotifyToken(sp[0].slice(3));
    // Tenta de novo esperando mais a cada vez, se o Spotify recusar por excesso de pedidos.
    const fetchOne = async id => {
      for (let a = 0; a < 4; a++) {
        try { return await spotifyMeta(id.slice(3), token); }
        catch { await new Promise(r => setTimeout(r, 800 * 2 ** a)); }
      }
    };
    await pool(sp, 6, async id => { const t = await fetchOne(id); if (t) got.set(id, t); progress?.(++done, sp.length); });
  }
  return ids.map(id => got.get(id)).filter(Boolean);
}

// ---------- Armazenamento (IndexedDB) ----------
// Músicas baixadas, arquivos do aparelho, letras e uma cópia do estado ficam no IndexedDB do app.
const idb = (() => {
  let dbp;
  const db = () => dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('ghmusic', 2);
    r.onupgradeneeded = () => { for (const n of ['songs', 'kv']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
    r.onsuccess = () => { r.result.onclose = () => dbp = null; res(r.result); }; r.onerror = () => rej(r.error);
  });
  const once = async (p, store, mode, fn) => { const d = await p; return new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }); };
  // a conexão pode cair (ou nem abrir) com o app aberto há dias: reabre e tenta mais uma vez
  const tx = (store, mode, fn) => { const used = db(); return once(used, store, mode, fn).catch(e => {
    if (e?.name === 'QuotaExceededError') throw e;
    if (dbp === used) { dbp = null; used.then(d => d.close(), () => {}); }
    return once(db(), store, mode, fn);
  }); };
  return { get: k => tx('songs', 'readonly', s => s.get(k)), put: (k, v) => tx('songs', 'readwrite', s => s.put(v, k)), del: k => tx('songs', 'readwrite', s => s.delete(k)), all: () => tx('songs', 'readonly', s => s.getAll()),
    kvGet: k => tx('kv', 'readonly', s => s.get(k)), kvPut: (k, v) => tx('kv', 'readwrite', s => s.put(v, k)),
    kvPrefix: async p => { const r = IDBKeyRange.bound(p, p + '\uffff'), [k, v] = await Promise.all([tx('kv', 'readonly', s => s.getAllKeys(r)), tx('kv', 'readonly', s => s.getAll(r))]); return k.map((key, i) => [key.slice(p.length), v[i]]); },
    kvDel: k => tx('kv', 'readwrite', s => s.delete(k)),
    kvCovers: () => idb.kvPrefix('cv:') };
})();

// ---------- Capas sem internet ----------
// As capas das playlists, favoritas, baixadas e do que tocou ficam guardadas no aparelho; se a imagem não carregar, vem a cópia.
const coverMem = new Map(); // endereço da capa -> blob: da cópia
idb.kvPrefix('ec:').then(all => { all.forEach(([id, b]) => edCovers.set(id, URL.createObjectURL(b))); if (all.length) refreshView(); }).catch(() => {});
const coverReady = idb.kvCovers().then(all => all.forEach(([u, b]) => coverMem.set(u, URL.createObjectURL(b)))).catch(() => {});
async function coverKeep(u) {
  await coverReady;
  if (!/^https:\/\//.test(u || '') || coverMem.has(u) || coverMem.size >= 4000) return; // shortcut: sem despejo das antigas; 4000 capas ≈ 200 MB
  try {
    const r = await (window.CapacitorWebFetch || fetch)(u, { cache: 'reload', signal: AbortSignal.timeout(20000) }); // "reload": a cópia da tela pode ter sido gravada sem permissão de leitura
    const b = r.ok && await r.blob();
    if (!b || !/^image\//.test(b.type) || b.size > 2e6) return;
    await idb.kvPut('cv:' + u, b); coverMem.set(u, URL.createObjectURL(b));
  } catch {}
}
let coverScanning = false;
async function coverScan() {
  if (coverScanning || !navigator.onLine) return;
  coverScanning = true;
  try {
    const urls = new Set([...offline.values(), ...queue, ...upNext, ...favs].map(coverOf));
    for (const p of playlists) { urls.add(p.cover); p.tracks.forEach(t => urls.add(coverOf(t))); }
    await pool([...urls], 3, coverKeep);
  } finally { coverScanning = false; }
}
let coverScanT = 0;
const coverSoon = () => { clearTimeout(coverScanT); coverScanT = setTimeout(coverScan, 4000); };
addEventListener('online', coverSoon);
// sem capa nenhuma: um quadro com a inicial, nunca o ícone de imagem quebrada
const letterArt = t => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="hsl(${hue(t?.title || '')} 55% 45%)"/><text x="50" y="68" font-size="52" font-family="sans-serif" font-weight="700" text-anchor="middle" fill="#fff">${[...(t?.title || '♪')][0].toUpperCase().replace(/[<&]/, '♪')}</text></svg>`);
document.addEventListener('error', e => { // roda antes do onerror da própria imagem
  const i = e.target, u = i.tagName === 'IMG' && i.getAttribute('src');
  if (!u || !/^https:/.test(u)) return;
  e.stopImmediatePropagation();
  coverReady.then(() => {
    if (i.getAttribute('src') !== u) return;
    if (coverMem.has(u)) i.src = coverMem.get(u);
    else if (i.id === 'ncover' || i.id === 'npcover') i.src = letterArt(queue[idx]);
    else i.onerror?.(e);
  });
}, true);

