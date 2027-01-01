// ---------- Playlists ----------
let playlists = JSON.parse(localStorage.getItem('ghm-pls') || '[]'), openPl = null;
for (const p of playlists) { // versões antigas: todas as faixas com a capa da playlist e sem duração real
  if (!('spotify' in p)) { p.spotify = /^[A-Za-z0-9]{22}$/.test(p.id) ? p.id : ''; p.stale = !!p.spotify; p.tracks.forEach(t => { if (t.cover === p.cover) t.cover = ''; }); }
  if (p.capped) p.stale = true;
}
let saveTimer;
// Playlists e favoritas vão para o localStorage E para o IndexedDB: se o sistema matar o app (comum no Android),
// o localStorage pode não ter sido gravado ainda; o IndexedDB grava na hora. Ao abrir, vale o mais novo.
function saveState() {
  syncTrack();
  const at = Date.now();
  const noBlob = (k, v) => k === 'cover' && typeof v === 'string' && v.startsWith('blob:') ? '' : v; // capa de arquivo local é recriada ao abrir
  const pls = JSON.parse(JSON.stringify(playlists, noBlob));
  localStorage.setItem('ghm-pls', JSON.stringify(pls)); localStorage.setItem('ghm-favs', JSON.stringify(favs, noBlob)); localStorage.setItem('ghm-at', at);
  idb.kvPut('state', { pls, favs: JSON.parse(JSON.stringify(favs, noBlob)), at }).catch(() => {});
  syncSoon(); coverSoon();
}
const savePls = saveState, saveFavs = saveState;
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveState, 800); };
const localCover = new Map(); // id do arquivo -> capa (tirada das tags do arquivo)
// capa do Audius pode apontar para um servidor morto (nem responde); o mesmo arquivo existe no servidor oficial
// ---------- Editar nome, artista e capa ----------
// Guardado neste aparelho (ghm-edits; as capas no IndexedDB). O nome editado vai para as playlists; o de origem fica em ot/oa,
// e é ele que a busca do áudio, da letra e do arquivo local usam: renomear não pode fazer tocar outra música.
let edits = (() => { try { const e = JSON.parse(localStorage.getItem('ghm-edits') || '{}'); return e && typeof e === 'object' ? e : {}; } catch { return {}; } })();
const edCovers = new Map(); // id -> blob: da capa escolhida
const edSave = () => localStorage.setItem('ghm-edits', JSON.stringify(edits));
const real = t => t.ot == null && t.oa == null ? t : { ...t, title: t.ot ?? t.title, artist: t.oa ?? t.artist };
function edApply(t) {
  const e = t && edits[t.id]; if (!e) return t;
  if (e.t != null && t.title !== e.t) { t.ot ??= t.title; t.title = e.t; }
  if (e.a != null && t.artist !== e.a) { t.oa ??= t.artist; t.artist = e.a; }
  return t;
}
function edUndo(t) { if (t.ot != null) { t.title = t.ot; delete t.ot; } if (t.oa != null) { t.artist = t.oa; delete t.oa; } }
const edEach = (id, fn) => { for (const t of [...queue, ...upNext, ...favs, ...recent, ...shown, ...playlists.flatMap(p => p.tracks), ...offline.values()]) if (!id || t.id === id) fn(t); };
console.assert((() => { const t = { id: 'x', title: 'A', artist: 'B' }, k = edits.x; edits.x = { t: 'C' }; edApply(t); const ok = t.title === 'C' && real(t).title === 'A' && t.artist === 'B'; edUndo(t); if (k) edits.x = k; else delete edits.x; return ok && t.title === 'A' && t.ot == null; })(), 'edApply');
const coverOf = t => (edCovers.get(t.id) || (t.local ? localCover.get(t.id) : t.cover) || '').replace(/^https:\/\/[^/]+(?=\/content\/\w+\/\d+x\d+\.jpg$)/, 'https://creatornode.audius.co');
const plCover = p => p.cover || coverOf((!navigator.onLine && p.tracks.find(t => coverMem.has(coverOf(t)))) || p.tracks.find(t => coverOf(t)) || {});
function newPlaylist(name) {
  const p = { id: 'gh_' + Date.now().toString(36), name, cover: '', spotify: '', tracks: [] };
  playlists.unshift(p); savePls(); return p;
}
function addTracks(p, tracks) {
  const have = new Set(p.tracks.map(t => t.id));
  const add = tracks.filter(t => !have.has(t.id) && have.add(t.id));
  p.tracks.push(...add.map(t => ({ ...t }))); savePls();
  return add.length;
}
// ordem escolhida pela pessoa: as conhecidas ficam onde estavam, as novas entram no fim
function keepOrder(old, now) { const at = new Map(old.map((t, i) => [t.id, i])); return [...now].sort((a, b) => (at.get(a.id) ?? 1e9) - (at.get(b.id) ?? 1e9)); }
console.assert(keepOrder([{ id: 'c' }, { id: 'a' }], [{ id: 'a' }, { id: 'b' }, { id: 'c' }]).map(t => t.id).join('') === 'cab', 'keepOrder');
async function importPlaylist(spId, progress) {
  const st = await spotifyState('playlist', spId), e = st.data.entity;
  let fresh = e.trackList.map(fromSpotify), full = false;
  try { // completa além das 100: pega a lista inteira e busca só as que faltam
    // shortcut: no máximo 1000 músicas por playlist (cada uma é uma busca e ocupa o armazenamento local); subir se precisar.
    const token = st.settings?.session?.accessToken;
    if (token) spTok = { v: token, at: Date.now() };
    const all = (await spotifyAllIds(spId, token)).slice(0, 1000);
    if (all.length) {
      const known = new Map([...fresh, ...(playlists.find(x => x.spotify === spId)?.tracks || [])].map(t => [t.id, t]));
      const missing = all.map(id => 'sp_' + id).filter(id => !known.has(id));
      (await tracksByIds(missing, (d, n) => progress?.(T('fetchingTracks', d, n)))).forEach(t => known.set(t.id, t));
      fresh = all.map(id => known.get('sp_' + id)).filter(Boolean);
      full = true;
    }
  } catch {} // sem a lista completa, fica com as 100 do embed
  let p = playlists.find(x => x.spotify === spId);
  if (p) { // atualiza mantendo capas já buscadas e músicas que você adicionou além das 100
    const old = new Map(p.tracks.map(t => [t.id, t]));
    fresh.forEach(t => { if (!t.cover) t.cover = old.get(t.id)?.cover || ''; });
    const ids = new Set(fresh.map(t => t.id)), all = [...fresh, ...p.tracks.filter(t => !ids.has(t.id))];
    p.tracks = p.ordered ? keepOrder(p.tracks, all) : all;
  } else { p = { id: spId, spotify: spId, tracks: fresh }; playlists.unshift(p); }
  Object.assign(p, { name: e.name, owner: e.subtitle || '', cover: e.coverArt?.sources?.[0]?.url || p.cover || '', capped: !full && fresh.length >= 100, stale: false });
  savePls();
  return p;
}

// ---------- Offline ----------
// Só dá para baixar o que é livre: faixas completas do Audius (os artistas publicam para isso) e seus próprios arquivos.
// Músicas comerciais (Spotify/iTunes/YouTube) não: os serviços não permitem e seria cópia sem licença.
const offline = new Map(); // id -> dados da música (o áudio fica no IndexedDB)
const offSize = new Map();
let offUrl = null;
const offlineBytes = () => [...offSize.values()].reduce((a, b) => a + b, 0);
const canOffline = t => !t.preview && !t.local && /^https:\/\/api\.audius\.co\//.test(t.src || '');
// Seus arquivos de música (aba "No aparelho") são ligados às músicas de mesmo nome das playlists:
// a música passa a tocar do arquivo, sem internet. Nome do arquivo tipo "Artista - Título.mp3".
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
function localFor(t) {
  if (t.local) return t;
  const r = real(t), title = norm(cleanTitle(r.title || '')), artist = norm(firstArtist(r.artist));
  if (title.length < 3) return null;
  for (const l of offline.values()) {
    if (!l.local) continue;
    if (localMatch(real(l), title, artist)) return l;
  }
  return null;
}
// Antes bastava o título (8+ letras) aparecer no nome do arquivo: "Paparazzi" de outro artista, ou um título dentro de outro maior, tocava no lugar.
// Agora: o artista tem que bater (quando os dois têm) e o título ocupa pelo menos 70% do nome do arquivo (sem o artista).
function localMatch(l, title, artist) {
  const lt = norm(cleanTitle(l.title || '')), la = norm(firstArtist(l.artist)), name = ` ${norm((l.artist || '') + ' ' + (l.title || ''))} `;
  if (!name.includes(` ${title} `)) return false;
  if (artist && la && !(la.includes(artist) || artist.includes(la)) && !name.includes(` ${artist} `)) return false; // outro artista
  if (artist && !la && !name.includes(artist)) return false;
  if (!artist && title.length < 8) return false;
  const rest = name.replace(` ${artist} `, ' ').trim();
  return title.length >= .7 * Math.max(lt.length, 1) || title.length >= .7 * rest.length;
}
const isOff = t => !!edits[t.id]?.f || offline.has(t.id) || !!localFor(t);
// áudio guardado no aparelho para esta música: o arquivo que você escolheu no lugar vale mais que o baixado
async function audioBlob(t) {
  if (edits[t.id]?.f) { const b = await idb.kvGet('ea:' + t.id).catch(() => null); if (b) return b; }
  const l = offline.has(t.id) ? t : localFor(t);
  return l ? (await idb.get(l.id).catch(() => null))?.blob || null : null;
}
const webFetch = window.CapacitorWebFetch || fetch; // no Android, o fetch nativo do WebView baixa o áudio direto
const downloading = new Set();
async function saveOffline(t, quiet) {
  if (offline.has(t.id) || !canOffline(t)) return;
  if (!quiet) toast(T('dlStart', t.title));
  downloading.add(t.id); markTrack(t.id);
  try {
    const r = await webFetch(t.src);
    if (!r.ok) throw new Error(r.status);
    const blob = await r.blob();
    // Confere que veio áudio de verdade e inteiro, antes de marcar como baixada.
    const expected = +r.headers.get('content-length') || 0;
    if (!/^audio\//.test(blob.type) || blob.size < 20000 || (expected && blob.size !== expected)) throw new Error('download incompleto');
    const track = { ...t };
    await idb.put(t.id, { track, blob, size: blob.size, at: Date.now() });
    const back = await idb.get(t.id); // relê do armazenamento: só conta se ficou gravado
    if (back?.blob?.size !== blob.size) throw new Error('não gravou');
    offline.set(t.id, track); offSize.set(t.id, blob.size); coverKeep(coverOf(t));
    getLyrics(t).catch(() => {}); // guarda a letra junto, para ver offline
  } finally { downloading.delete(t.id); markTrack(t.id); }
  if (!quiet) { toast(T('dlReady', t.title)); refreshView(); }
}
// Atualiza só as linhas/discos dessa música e o resumo da playlist, sem redesenhar a tela.
function markTrack(id) {
  const items = $('list').querySelectorAll(':scope > .card, :scope > .row');
  shown.forEach((t, i) => { if (t.id === id && items[i]) paintDl(items[i], t); });
  if (view === 'pl') paintPlDl(playlists.find(p => p.id === openPl));
}
function paintDl(item, t) {
  const a = item.querySelector('.a'); if (!a) return;
  a.querySelector('.dlok, .dling')?.remove();
  if (isOff(t)) { const s = el('span', 'dlok'); s.innerHTML = ic('check'); s.title = T('dlPlDone'); s.setAttribute('aria-label', T('dlDoneShort')); a.prepend(s); }
  else if (downloading.has(t.id)) a.prepend(el('span', 'dling'));
  const b = item.querySelector('.offbtn'); if (b) b.innerHTML = offline.has(t.id) ? ic('dlDone') + T('offlineOk') : ic('dl') + (downloading.has(t.id) ? T('downloading') : T('download'));
  const n = item.querySelector('.num span:last-child'); if (n) n.textContent = badge(t);
}
const dlCount = list => { const can = list.filter(t => canOffline(t) || isOff(t)); return { can: can.length, done: can.filter(isOff).length }; };
function paintPlDl(p) {
  const m = document.querySelector('.dlmeta'), b = document.querySelector('[data-a=dl]');
  if (!p || !m) return;
  const { can, done } = dlCount(p.tracks), all = can > 0 && done === can;
  const total = p.tracks.length;
  // conta sobre a playlist inteira: "Baixada" só quando todas tocam sem internet
  m.textContent = !total ? '' : !can ? T('dlPlNone') : (done === total ? '✓ ' + T('dlPlDone') : done ? '↓ ' + T('dlOffOf', done, total) : T('dlPlCan', can)) + (downloading.size ? T('dlBusy') : '');
  m.classList.toggle('full', all);
  if (b) { b.classList.toggle('done', all); b.innerHTML = ic(all ? 'dlDone' : 'dl'); b.title = all ? T('dlAll') : T('dlPl'); }
}
async function saveMany(list) {
  const todo = list.filter(t => canOffline(t) && !offline.has(t.id));
  if (!todo.length) return toast(list.some(canOffline) ? T('allDone') : T('noneDl'));
  let done = 0, fail = 0;
  await pool(todo, 3, async t => { try { await saveOffline(t, true); } catch { fail++; } toast(T('dlProg', ++done, todo.length)); });
  toast(fail ? T('dlRes', done - fail, fail) : T('dlOk', done));
  if (view === 'pl') paintPlDl(playlists.find(p => p.id === openPl)); else if (['offline', 'playlists'].includes(view)) show(view);
}
async function removeOffline(t) {
  await idb.del(t.id).catch(() => {});
  offline.delete(t.id); offSize.delete(t.id);
  if (t.local) { delete edits[t.id]; edSave(); idb.kvDel('ea:' + t.id).catch(() => {}); localCover.delete(t.id); for (const p of playlists) p.tracks = p.tracks.filter(x => x.id !== t.id); savePls(); }
  refreshView();
}
function refreshView() { if (view === 'folder') showFolder(openFolder); else if (view === 'pl') showPlaylist(playlists.find(p => p.id === openPl)); else if (['offline', 'local', 'playlists'].includes(view)) show(view); else render(shown, ''); }
function offlineBtn(t) {
  const b = el('button', 'addkey offbtn');
  b.onclick = () => offline.has(t.id) ? openAddTo(t) : (b.innerHTML = ic('dl') + T('downloading'), saveOffline(t).catch(() => { paintDl(b.closest('.card'), t); toast(T('dlErr')); }));
  return b;
}


// ---------- Arquivos do aparelho ----------
// Lê título, artista, álbum e capa das tags ID3 (MP3). Sem tags, usa o nome do arquivo, sem sufixos de site.
function cleanFileName(name) {
  return name.replace(/\.[^.]+$/, '').replace(/[\s_-]*(?:www\.)?[a-z0-9-]+\.(?:org|com|net|io|cc|to|me|ru|xyz|app|site)$/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
}
console.assert(cleanFileName('Beat It_spotdown.org.mp3') === 'Beat It' && cleanFileName('C\'est La Vie_spotdown.org.mp3') === 'C\'est La Vie' && cleanFileName('Cheb Mami - Halili.mp3') === 'Cheb Mami - Halili', 'cleanFileName');
async function readTags(blob) {
  const out = {};
  try {
    const h = new Uint8Array(await blob.slice(0, 10).arrayBuffer());
    if (h[0] !== 0x49 || h[1] !== 0x44 || h[2] !== 0x33) return out; // "ID3"
    const ver = h[3], ss = (b, i) => (b[i] & 127) << 21 | (b[i + 1] & 127) << 14 | (b[i + 2] & 127) << 7 | (b[i + 3] & 127);
    const buf = new Uint8Array(await blob.slice(10, 10 + ss(h, 6)).arrayBuffer());
    const dec = (enc, b) => {
      if (enc === 1 && b[0] === 0xfe) return new TextDecoder('utf-16be').decode(b.subarray(2));
      return new TextDecoder(['latin1', 'utf-16le', 'utf-16be', 'utf-8'][enc] || 'utf-8').decode(enc === 1 && b[0] === 0xff ? b.subarray(2) : b);
    };
    const text = d => dec(d[0], d.subarray(1)).replace(/\0.*$/s, '').trim();
    for (let i = 0; i + 10 <= buf.length;) {
      const id = String.fromCharCode(buf[i], buf[i + 1], buf[i + 2], buf[i + 3]);
      if (!/^[A-Z0-9]{4}$/.test(id)) break;
      const size = ver === 4 ? ss(buf, i + 4) : (buf[i + 4] << 24 | buf[i + 5] << 16 | buf[i + 6] << 8 | buf[i + 7]) >>> 0;
      const d = buf.subarray(i + 10, i + 10 + size); i += 10 + size;
      if (id === 'TIT2') out.title = text(d);
      if (id === 'TPE1') out.artist = text(d).replace(/\//g, ', ');
      if (id === 'TALB') out.album = text(d);
      if (id === 'APIC' && !out.cover) {
        const enc = d[0]; let p = 1; const mz = d.indexOf(0, p); const mime = new TextDecoder('latin1').decode(d.subarray(p, mz)); p = mz + 2; // tipo de imagem: 1 byte
        if (enc === 1 || enc === 2) { while (p + 1 < d.length && (d[p] || d[p + 1])) p += 2; p += 2; } else { while (p < d.length && d[p]) p++; p++; }
        out.cover = new Blob([d.slice(p)], { type: /image\//.test(mime) ? mime : 'image/jpeg' });
      }
    }
  } catch {}
  return out;
}
const audioDuration = blob => new Promise(res => {
  const a = new Audio(), u = URL.createObjectURL(blob), done = v => { URL.revokeObjectURL(u); res(isFinite(v) ? Math.round(v) : 0); };
  a.preload = 'metadata'; a.onloadedmetadata = () => done(a.duration); a.onerror = () => done(0); setTimeout(() => done(0), 5000); a.src = u;
});
async function describeFile(blob, id, name) {
  const tags = await readTags(blob);
  return { id, title: tags.title || cleanFileName(name), artist: tags.artist || T('localArtist'), album: tags.album || '', duration: await audioDuration(blob), local: true, tagged: true, _cover: tags.cover };
}
// A playlist "Músicas baixadas": tudo que você importa do aparelho, com as mesmas funções das outras, tocando sem internet.
function localPlaylist() {
  let p = playlists.find(x => x.localPl);
  if (!p) { p = { id: 'gh_local', name: T('localPlName'), cover: '', spotify: '', localPl: true, tracks: [] }; playlists.unshift(p); savePls(); }
  return p;
}
async function importFiles(fileList) {
  const files = [...fileList].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|flac|ogg|wav|opus|aac)$/i.test(f.name));
  if (!files.length) return;
  const p = localPlaylist(), got = [];
  let n = 0, fail = 0, why = '';
  await pool(files, 3, async f => {
    const id = 'local:' + f.name + f.size;
    let t = offline.get(id);
    if (!t) {
      let blob;
      // lê tudo agora: arquivo do celular ou da nuvem só chega quando é lido
      try { blob = new Blob([await f.arrayBuffer()], { type: f.type }); } catch { fail++; why = 'read'; return; }
      const d = await describeFile(blob, id, f.name), cover = d._cover; delete d._cover;
      try { await idb.put(id, { track: d, blob, size: f.size, cover: cover || null, at: Date.now() }); } catch (e) { fail++; why = e?.name || 'Error'; return; }
      offline.set(id, d); offSize.set(id, f.size); if (cover) localCover.set(id, URL.createObjectURL(cover));
      t = d;
    }
    got.push(t); toast(T('importingFiles', ++n, files.length));
  });
  // mantém a ordem da pasta
  const order = new Map(files.map((f, i) => ['local:' + f.name + f.size, i]));
  got.sort((a, b) => order.get(a.id) - order.get(b.id));
  const added = addTracks(p, got);
  toast(!fail ? T('filesAdded', added, p.name) : why === 'read' ? T('noRead', fail) : why === 'QuotaExceededError' ? T('noSpace', fail) : T('noKeep', fail, why));
  showPlaylist(p);
}
function filePickers() {
  const w = el('div', 'bar');
  w.innerHTML = `<label class="btn">${ic('plus')}${T('files')}<input type="file" accept="audio/*" multiple hidden></label>
    <label class="btn" ${window.Capacitor ? 'hidden' : ''}>${ic('plus')}${T('folder')}<input type="file" webkitdirectory hidden></label>`;
  w.querySelectorAll('input').forEach(i => i.onchange = () => { importFiles(i.files); i.value = ''; });
  return w;
}

