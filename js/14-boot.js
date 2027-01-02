// ---------- Atualizar a página: puxar para baixo (celular) ou F5 (PC) ----------
// Redesenha a tela aberta buscando tudo de novo; a música continua tocando (não recarrega o app).
let refreshing = false;
const ptrAt = () => { $('ptr').style.top = document.querySelector('header').getBoundingClientRect().bottom - 34 + 'px'; }; // a bolinha desce logo abaixo do topo, sem cobrir o nome
async function pageRefresh() {
  if (refreshing) return;
  refreshing = true;
  const ptr = $('ptr'); ptrAt(); ptr.classList.add('spin'); ptr.style.setProperty('--pull', '64px');
  const t0 = Date.now(), online = navigator.onLine;
  try {
    if (online) {
      localStorage.removeItem('ghm-hnew'); localStorage.removeItem('ghm-halb'); // novidades e álbuns da Home: busca de novo
      const p = view === 'pl' && playlists.find(x => x.id === openPl);
      if (p?.spotify && canFetch()) await importPlaylist(p.spotify).catch(() => {});
      if (syncCode) syncNow();
      liveDirty = true; coverSoon();
    }
    navAt.open();
    devScan(false);
  } finally {
    setTimeout(() => { ptr.classList.remove('spin'); ptr.style.removeProperty('--pull'); refreshing = false; toast(T(online ? 'pageRefreshed' : 'refreshOff')); }, Math.max(0, 700 - (Date.now() - t0)));
  }
}
if (!window.ghm) {
  let y0 = null, x0 = 0, pull = 0;
  const ptr = $('ptr');
  const stop = () => { y0 = null; ptr.classList.remove('armed'); if (!refreshing) ptr.style.removeProperty('--pull'); };
  addEventListener('touchstart', e => {
    const free = e.touches.length === 1 && scrollY <= 0 && !refreshing && !$('np').classList.contains('open') && $('qp').hidden && !e.target.closest('dialog, #djp, #notep, footer, input[type=range], #rw, nav');
    if (free) ptrAt();
    y0 = free ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; pull = 0;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if (!pull && (dx > Math.max(10, dy) || dy < -10)) return stop(); // gesto para o lado (fila) ou rolagem
    if (scrollY > 0 || e.touches.length > 1) return stop();
    pull = dy > 10 ? dy : 0;
    ptr.style.setProperty('--pull', Math.min(pull * .45, 72) + 'px');
    ptr.classList.toggle('armed', pull > 140);
  }, { passive: true });
  addEventListener('touchend', () => { const go = y0 != null && pull > 140; stop(); if (go) pageRefresh(); }, { passive: true });
  addEventListener('touchcancel', stop, { passive: true });
}
// Teclado do celular aberto: o player e o DJ saem da frente do que está sendo digitado.
{
  let tallest = innerHeight, width = innerWidth;
  const typing = () => {
    if (innerWidth !== width) { width = innerWidth; tallest = innerHeight; }
    tallest = Math.max(tallest, innerHeight);
    const field = document.activeElement?.matches?.('input:not([type=range], [type=checkbox], [type=radio], [type=file]), textarea');
    document.documentElement.classList.toggle('typing', !!field && tallest - innerHeight > 150);
  };
  addEventListener('resize', typing); document.addEventListener('focusin', typing); document.addEventListener('focusout', () => setTimeout(typing, 50));
}

// ---------- Sincronização por código ----------
// GHM2: JSON compacto em base64 com IDs (favoritas, playlists com nome e músicas, chave). Os dados vêm de novo das fontes.
const b64e = s => { let b = ''; for (const c of new TextEncoder().encode(s)) b += String.fromCharCode(c); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const makeCode = () => 'GHM2:' + b64e(JSON.stringify({
  f: favs.filter(f => !f.local).map(f => f.id), k: $('withkey')?.checked ? ytKey : '', // a chave só vai se você marcar
  o: Object.fromEntries(Object.entries({ ...lyAuto, ...lyOffs }).filter(([id, v]) => ID_RE.test(id) && Math.abs(v) >= .1).slice(-600).map(([id, v]) => [id, Math.round(v * 10) / 10])),
  p: playlists.filter(p => !p.localPl).map(p => ({ n: p.name, s: p.spotify || '', t: p.tracks.filter(t => !t.local).map(t => t.id) })),
}));
const KEY_RE = /^[A-Za-z0-9_-]{0,80}$/;
function parseCode(s) {
  s = s.trim();
  const m1 = s.match(/^GHM1:([A-Za-z0-9_,]*)(?:;([A-Za-z0-9,]*))?(?:;([A-Za-z0-9_-]*))?$/); // formato antigo
  if (m1) return { f: m1[1].split(',').filter(Boolean), p: (m1[2] || '').split(',').filter(Boolean).map(s => ({ n: '', s, t: [] })), k: m1[3] || '' };
  const m2 = s.match(/^GHM2:([A-Za-z0-9_-]+)$/);
  if (!m2) return null;
  try { // vem de fora: valida cada campo
    const d = JSON.parse(b64d(m2[1]));
    const ids = a => Array.isArray(a) ? a.filter(x => typeof x === 'string' && ID_RE.test(x)) : [];
    return {
      f: ids(d.f), k: typeof d.k === 'string' && KEY_RE.test(d.k) ? d.k : '',
      o: Object.fromEntries(Object.entries(d.o && typeof d.o === 'object' ? d.o : {}).filter(([id, v]) => ID_RE.test(id) && typeof v === 'number' && isFinite(v) && Math.abs(v) <= 30).slice(0, 2000)),
      p: (Array.isArray(d.p) ? d.p : []).filter(p => p && typeof p === 'object').map(p => ({
        n: typeof p.n === 'string' ? p.n.slice(0, 80) : '', s: typeof p.s === 'string' && /^[A-Za-z0-9]{22}$/.test(p.s) ? p.s : '', t: ids(p.t),
      })),
    };
  } catch { return null; }
}
{ // autoteste do código
  const c = 'GHM2:' + b64e(JSON.stringify({ f: ['a1', 'it_1', 'bad id'], k: 'AIza-x', p: [{ n: 'Legal ♥', s: '37i9dQZF1DXcBWIGoYBM5M', t: ['sp_4HCOHRCSQelz2GPX8iTamO', '<x>'] }] }));
  const p = parseCode(c);
  console.assert(p.f.join() === 'a1,it_1' && p.p[0].n === 'Legal ♥' && p.p[0].t.length === 1 && p.k === 'AIza-x' && parseCode('GHM2:!!') === null && parseCode('GHM1:a1;37i9dQZF1DXcBWIGoYBM5M').p[0].s === '37i9dQZF1DXcBWIGoYBM5M', 'parseCode');
}

const setKey = k => { setKeyMem(k); keySave('ytkey', ytKey); };
const setKeyMem = k => { ytKey = k.trim(); paintYtKey(); if (view === 'pl') showPlaylist(playlists.find(p => p.id === openPl)); else if (['search', 'playlists', 'favs', 'queue'].includes(view)) show(view); };
$('ytsave').onclick = () => {
  const v = $('ytkey').value.trim();
  if (!v && ytKey) { $('syncmsg').textContent = T('keySaved'); return; } // campo vazio: continua a chave salva
  if (!/^[A-Za-z0-9_-]{20,}$/.test(v)) { $('syncmsg').textContent = T('badKey'); return; }
  setKey(v); $('ytkey').value = ''; $('syncmsg').textContent = T('keySaved');
};
const paintYtKey = () => { const i = $('ytkey'); if (i) i.placeholder = ytKey ? maskKey(ytKey) : 'AIza…'; };
function openSync() { $('withkey').checked = false; $('mycode').value = makeCode(); $('ytkey').value = ''; paintYtKey(); $('syncmsg').textContent = ''; $('sync').showModal(); }
$('withkey').onchange = () => { $('mycode').value = makeCode(); };
$('copy').onclick = async () => {
  $('mycode').select();
  try { await navigator.clipboard.writeText($('mycode').value); } catch { document.execCommand('copy'); }
  $('syncmsg').textContent = T('copied', favs.length, playlists.length);
};
$('import').onclick = async () => {
  const code = parseCode($('incode').value);
  if (!code) { $('syncmsg').textContent = T('badCode'); return; }
  const say = m => $('syncmsg').textContent = m;
  say(T('importing'));
  try {
    if (code.k && !ytKey) setKey(code.k);
    for (const [id, v] of Object.entries(code.o || {})) if (lyOffs[id] == null) lyAuto[id] = v; // tempos da letra vindos do outro aparelho
    saveAuto();
    const needFavs = code.f.filter(id => !favs.some(f => f.id === id));
    favs = [...favs, ...await tracksByIds(needFavs, (d, n) => say(T('favsProg', d, n)))];
    saveFavs();
    let made = 0;
    for (const c of code.p) {
      let p = c.s ? playlists.find(x => x.spotify === c.s) : playlists.find(x => !x.spotify && x.name === c.n);
      if (!p && c.s && canFetch()) { try { p = await importPlaylist(c.s); } catch {} }
      if (!p) p = newPlaylist(c.n || 'Playlist');
      if (c.n && !c.s) p.name = c.n;
      const have = new Set(p.tracks.map(t => t.id));
      addTracks(p, await tracksByIds(c.t.filter(id => !have.has(id)), (d, n) => say(T('plProg', p.name, d, n))));
      const pos = new Map(c.t.map((id, i) => [id, i]));
      p.tracks.sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
      made++;
    }
    savePls();
    say(T('importOk', needFavs.length, made));
    $('incode').value = '';
    if (view === 'pl') showPlaylist(playlists.find(p => p.id === openPl) || playlists[0]); else show(view);
  } catch { say(T('importErr')); }
};

function paintIdle() { if (idx < 0) { $('ntitle').textContent = T('nothing'); $('nartist').textContent = T('pickOne'); } }
$('ncover').style.visibility = 'hidden';
paintIdle();
playingUI(false);
idb.kvGet('state').then(st => { // o IndexedDB tem a versão mais nova (ex.: o app foi fechado à força)
  if (st?.at > (+localStorage.getItem('ghm-at') || 0)) { playlists = st.pls || playlists; favs = st.favs || favs; saveState(); if (view !== 'search') refreshView(); }
  else if (!st) saveState(); // primeira vez com esta versão: copia o que já existe
}).catch(() => {});
navigator.storage?.persist?.(); // pede ao sistema para não apagar as músicas baixadas
const offReady = idb.all().then(async recs => {
  for (const r of recs) { offline.set(r.track.id, r.track); offSize.set(r.track.id, r.size || 0); if (r.cover) localCover.set(r.track.id, URL.createObjectURL(r.cover)); }
  // arquivos importados antes desta versão: lê as tags (nome, artista, capa) e põe na playlist "Músicas baixadas"
  const old = recs.filter(r => r.track.local && !r.track.tagged);
  if (old.length) {
    await pool(old, 3, async r => { const t = await describeFile(r.blob, r.track.id, r.track.title + '.x'); Object.assign(r.track, t); offline.set(t.id, r.track); if (t._cover) { localCover.set(t.id, URL.createObjectURL(t._cover)); r.cover = t._cover; } delete r.track._cover; await idb.put(t.id, r).catch(() => {}); });
    const lp = localPlaylist(); addTracks(lp, old.map(r => r.track));
    for (const p of playlists) p.tracks.forEach(x => { const o = offline.get(x.id); if (x.local && o) Object.assign(x, { title: o.title, artist: o.artist, album: o.album, duration: o.duration, tagged: true }); });
    savePls();
  }
  edAll();
  if (view !== 'search') refreshView(); else render(shown, '');
}).catch(() => {});
// ---------- Retomada no Android ----------
// O sistema pode fechar o app em segundo plano (Xiaomi e outros) ou a página (a MainActivity recria a tela).
// A página guarda o que toca a cada 2 s; se reabrir logo depois, com música tocando, continua do mesmo ponto.
const RESUME_MS = 30000;
if (window.Capacitor) {
  let rqKey = '';
  setInterval(() => {
    const t = queue[idx];
    if (!t || switching) return;
    const q = [t, ...upNext, ...queue.slice(idx + 1)].slice(0, 300), key = playSeq + '|' + q.length + '|' + qpMoves;
    if (key !== rqKey) { rqKey = key; localStorage.setItem('ghm-rq', JSON.stringify(q, (k, v) => k === 'cover' && typeof v === 'string' && v.startsWith('blob:') ? '' : v)); }
    localStorage.setItem('ghm-rp', JSON.stringify({ p: curTime() || 0, at: Date.now(), want: !!wantPlay, from: qFrom }));
  }, 2000);
  Promise.all([offReady, keysReady]).then(() => {
    try {
      const r = JSON.parse(localStorage.getItem('ghm-rp') || 'null'), q = JSON.parse(localStorage.getItem('ghm-rq') || '[]');
      if (!r?.want || Date.now() - r.at > RESUME_MS || idx >= 0 || !Array.isArray(q) || !q.length) return;
      const ok = q.filter(t => t && typeof t.id === 'string' && typeof t.title === 'string' && (!t.local || offline.has(t.id)));
      if (ok[0] === q[0]) { playTaken(ok, +r.p || 0, String(r.from || ''), r.at); toast(T('backPlay')); }
    } catch {}
  });
}
// ---------- Diálogo de edição ----------
let ED = null;
async function edCoverBlob(file) {
  if (!file || !/^image\/(?!svg)/.test(file.type) || file.size > 3e7) throw new Error('foto');
  const bmp = await createImageBitmap(file), n = Math.min(bmp.width, bmp.height), s = Math.min(n, 600), c = document.createElement('canvas'); c.width = c.height = s;
  c.getContext('2d').drawImage(bmp, (bmp.width - n) / 2, (bmp.height - n) / 2, n, n, 0, 0, s, s); bmp.close?.();
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('foto')), 'image/jpeg', .88));
}
function edPrev() {
  const t = ED.t, orig = (t.local ? localCover.get(t.id) : t.cover) || '';
  const src = ED.cover instanceof Blob ? ED.url : ED.cover === null ? orig : coverOf(t);
  $('edimg').src = src || letterArt(t);
}
const edAudioPaint = () => { const name = ED.audio === undefined ? edits[ED.t.id]?.f : ED.audio?.name; $('edaudionow').textContent = name ? T('edAudioNow', name) : T('edAudioHint'); };
function openEdit(t) {
  ED = { t, cover: undefined, audio: undefined, url: '' };
  $('edsave').disabled = false;
  $('editdlg').returnValue = ''; // o valor de um fechamento anterior ('ok') não pode valer para um cancelamento
  $('edtitle').value = t.title; $('edartist').value = t.artist;
  edPrev(); edAudioPaint(); $('editdlg').showModal();
}
$('edpick').onclick = () => $('edfile').click();
$('edfile').onchange = async () => {
  const f = $('edfile').files[0]; $('edfile').value = '';
  try { const b = await edCoverBlob(f); if (ED.url) URL.revokeObjectURL(ED.url); ED.cover = b; ED.url = URL.createObjectURL(b); edPrev(); } catch { toast(T('edBad')); }
};
$('edaudio').onclick = () => $('edaudiofile').click();
$('edaudiofile').onchange = async () => {
  const f = $('edaudiofile').files[0], d = ED; $('edaudiofile').value = '';
  if (!f || !d) return;
  $('edsave').disabled = true; // o arquivo do celular ou da nuvem só chega quando é lido
  try {
    if (!f.type.startsWith('audio/') && !/\.(mp3|m4a|flac|ogg|wav|opus|aac)$/i.test(f.name)) throw new Error('tipo');
    const blob = new Blob([await f.arrayBuffer()], { type: f.type }), dur = await audioDuration(blob);
    if (!dur) throw new Error('áudio');
    d.audio = { blob, name: f.name, dur };
  } catch { toast(T('edAudioBad')); }
  if (ED === d) { $('edsave').disabled = false; edAudioPaint(); }
};
$('edreset').onclick = () => { const o = real(ED.t); $('edtitle').value = o.title; $('edartist').value = o.artist; ED.cover = null; ED.audio = null; edPrev(); edAudioPaint(); };
$('editdlg').onclose = async () => {
  const d = ED; ED = null;
  if (!d || $('editdlg').returnValue !== 'ok') { if (d?.url) URL.revokeObjectURL(d.url); return; }
  const t = d.t, id = t.id, o = real(t), title = $('edtitle').value.trim(), artist = $('edartist').value.trim(), e = {};
  if (title && title !== o.title.trim()) e.t = title;
  if (artist && artist !== o.artist.trim()) e.a = artist;
  try {
    if (d.cover instanceof Blob) { await idb.kvPut('ec:' + id, d.cover); URL.revokeObjectURL(edCovers.get(id) || ''); edCovers.set(id, d.url); e.c = 1; }
    else if (d.cover === null) { await idb.kvDel('ec:' + id).catch(() => {}); URL.revokeObjectURL(edCovers.get(id) || ''); edCovers.delete(id); }
    else if (edits[id]?.c) e.c = 1;
  } catch { toast(T('edBad')); }
  const old = edits[id]?.f;
  let swapped = d.audio === null && !!old; // voltou ao original
  if (old && d.audio !== null) { e.f = old; e.d = edits[id].d; }
  if (d.audio) try { await idb.kvPut('ea:' + id, d.audio.blob); e.f = d.audio.name; e.d = d.audio.dur; swapped = true; } catch { toast(T('noSpace', 1)); }
  if (Object.keys(e).length) edits[id] = e; else delete edits[id];
  edSave(); edEach(id, edUndo); edEach(id, edApply);
  if (swapped) { // outra versão tem outro tempo: a letra e o ajuste guardados não valem mais
    if (!e.f) await idb.kvDel('ea:' + id).catch(() => {});
    await idb.kvDel('ly:' + id).catch(() => {}); lyMem.delete(id);
    delete lyOffs[id]; localStorage.setItem('ghm-lyoff', JSON.stringify(lyOffs)); delete lyAuto[id]; saveAuto();
  }
  savePls(); refreshView();
  if (queue[idx]?.id === id) { paintNow(); mediaMeta(queue[idx]); document.title = `${queue[idx].title} · GHMusic`; if (swapped) start(idx); } // já toca a versão escolhida
  toast(T('edDone'));
};
const edAll = () => edEach(null, edApply);
// ---------- Primeira abertura ----------
// Três telas curtas, sem pedir conta nem chave. Só para quem acabou de instalar: quem já usava não vê.
const INTRO = [['search', 'introT1', 'introP1'], ['dl', 'introT2', 'introP2'], ['devices', 'introT3', 'introP3']];
let introAt = 0;
function introPaint() {
  const [icon, title, text] = INTRO[introAt], last = introAt === INTRO.length - 1;
  $('introic').innerHTML = ic(icon); $('introt').textContent = T(title); $('introp').textContent = T(text);
  $('introstep').textContent = `${introAt + 1} / ${INTRO.length}`;
  $('intronext').textContent = T(last ? 'introGo' : 'introNext');
  $('introskip').hidden = last; $('introkey').hidden = !(last && canFetch() && !ytKey);
}
const introDone = () => { localStorage.setItem('ghm-intro', '1'); $('intro').close(); };
$('intronext').onclick = () => { if (introAt === INTRO.length - 1) return introDone(); introAt++; introPaint(); };
$('introskip').onclick = introDone;
$('introkey').onclick = () => { introDone(); openWiz(); };
$('intro').addEventListener('cancel', () => localStorage.setItem('ghm-intro', '1')); // Esc / voltar também conta
if (!localStorage.getItem('ghm-intro')) {
  if (localStorage.getItem('ghm-ytwiz') || playlists.length || favs.length || hist.length) localStorage.setItem('ghm-intro', '1');
  else keysReady.then(() => setTimeout(() => { if (!document.querySelector('dialog[open]')) { introPaint(); $('intro').showModal(); } }, 700));
}

// ---------- Atualizações ----------
// Cada versão nova é publicada no GitHub (Releases). O app compara com a sua versão e oferece baixar, com as novidades.
const APP_VERSION = '3.0.2', UPDATE_REPO = 'Gustav4k/GHMusic';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
console.assert(newer('1.2.0', '1.1.9') && !newer('1.1.0', '1.1.0') && newer('1.10.0', '1.9.3') && newer('2.6.4.1', '2.6.4') && !newer('2.6.4', '2.6.4.1') && !newer('2.6.4.1', '2.6.4.1'), 'newer');
let updInfo = null;
// A API do GitHub aceita só 60 consultas por hora por internet (PC e celular no mesmo Wi-Fi dividem o limite).
// Se ela recusar, lê a cópia da última versão que fica no repositório (docs/latest.json), que não tem esse limite.
async function latestRelease() {
  for (const u of [`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, `https://raw.githubusercontent.com/${UPDATE_REPO}/main/docs/latest.json`]) {
    try { const r = await fetchT(u, { cache: 'no-store' }); if (!r.ok) continue; const j = await r.json(); if (j?.tag_name) return j; } catch {}
  }
  throw new Error('sem resposta');
}
async function checkUpdate(manual) {
  if (UPDATE_REPO.includes('REPO')) return;
  try {
    const rel = await latestRelease(), ver = (rel.tag_name || '').replace(/^v/, '');
    if (!newer(ver, APP_VERSION)) { if (manual) toast(T('updNone', APP_VERSION)); return; }
    const want = window.Capacitor ? /\.apk$/i : /\.exe$/i;
    const asset = (rel.assets || []).find(a => want.test(a.name));
    if (!asset) return;
    if (updRun) { if (manual && !$('upd').open) $('upd').showModal(); return; } // já está baixando: não recomeça
    addNote('upd', [ver], relText(rel.body).split('\n').filter(Boolean).slice(0, 6).join('\n')); // fica no sino mesmo se tocar em "Agora não"
    if (!manual && localStorage.getItem('ghm-upd-skip') === ver) return;
    updInfo = { ver, url: asset.browser_download_url, size: asset.size, digest: asset.digest || '' };
    updNotes(rel.body, ver); updState('ask', T('updVer', ver, APP_VERSION));
    if (!$('upd').open) $('upd').showModal();
    if (!manual && set.autoUpd) installUpdate();
  } catch { if (manual) toast(T('updErr')); }
}
// Novidades: as linhas "## …" viram título; o resto é texto comum (nada do GitHub vira HTML).
const noteLines = body => relLang(body).split(/\r?\n/).filter(l => l.trim()).map(l => el(/^#+\s/.test(l) ? 'h3' : 'p', null, mdText(l).replace(/^- /, '• ')));
let relP = null; // novidades da última versão, mostradas em Configurações → Atualizações (uma busca por abertura do app)
const relNotes = () => relP ||= latestRelease().then(r => ({ ver: (r.tag_name || '').replace(/^v/, ''), body: r.body })).catch(() => relP = null);
function updNotes(body, ver) {
  $('updnotes').replaceChildren(...noteLines(body));
  const img = $('updimg'), base = `https://raw.githubusercontent.com/${UPDATE_REPO}/v${ver}/docs/img/novidades-${ver}`; img.hidden = true; // cada versão tem a própria imagem, com o que há de novo nela; sem imagem fica só o texto
  img.onload = () => img.hidden = false; img.onerror = () => { img.onerror = null; img.src = base + '.jpg'; };
  img.src = base + (set.lang === 'pt' ? '' : '-en') + '.jpg';
}
// ask = pergunta · load = baixando (dá para cancelar) · done = instalando (não dá mais)
function updState(st, msg) {
  $('updmsg').textContent = msg;
  $('updbar').hidden = st === 'ask'; if (st !== 'load') $('updbar').value = st === 'done' ? 100 : 0;
  $('updlater').hidden = $('updgo').hidden = st !== 'ask'; $('updstop').hidden = st !== 'load';
  if (st === 'load' && $('upd').open) $('updstop').focus();
}
let updRun = 0, updSeq = 0; // updRun = download em andamento (0 = nenhum)
const updSkip = () => { if (updInfo) localStorage.setItem('ghm-upd-skip', updInfo.ver); $('upd').close(); };
$('updlater').onclick = updSkip;
$('updstop').onclick = () => { updRun = 0; window.ghm?.updateCancel?.(); GHN?.installCancel?.().catch(() => {}); updSkip(); };
const updSay = (p, done) => { if (!updRun) return; if (p < 100) $('updbar').value = p; else updState('done', T(done)); };
const updFail = (msg = T('updErr')) => { updRun = 0; updState('ask', msg); };
window.ghm?.onUpdateProgress?.(p => updSay(p, 'updInstalling'));
const updListen = async () => {
  await nativeOn(GHN, 'updProgress', ({ p }) => updSay(p, 'updInstallingA'));
  await nativeOn(GHN, 'updFailed', () => updFail(T('updErrI')));
};
updListen();
async function installUpdate() {
  if (!updInfo || updRun) return;
  const run = updRun = ++updSeq, mine = () => updRun === run; // cancelado: a resposta do download antigo não mexe mais na tela
  updState('load', T('updGet', updInfo.ver));
  if (window.ghm?.update) { // PC: baixa, troca o .exe antigo pelo novo e reabre
    try { await window.ghm.update(updInfo.url, updInfo.ver, updInfo.digest); } catch { if (mine()) updFail(); }
  } else if (GHN?.installApk) { // Android: baixa e instala por cima, sem passar pelo navegador nem desinstalar
    await updListen();
    if (!mine()) return;
    try { const r = await GHN.installApk({ url: updInfo.url, digest: updInfo.digest }); if (r?.needPermission && mine()) { updFail(T('updPerm')); updBack = true; } } catch { if (mine()) updFail(); }
  } else { updFail(T('updOpen')); location.href = updInfo.url; }
}
$('updgo').onclick = installUpdate;
let updBack = false; // foi dar a permissão: ao voltar, continua sozinho
document.addEventListener('visibilitychange', () => { if (!document.hidden && updBack) { updBack = false; setTimeout(installUpdate, 400); } });
// Procura sozinho: ao abrir, a cada 15 minutos e quando o app (ou a janela do PC) volta para a frente; no máximo a cada 10 minutos.
let updAt = 0;
const updTick = () => { if (Date.now() - updAt > 10 * 60e3) { updAt = Date.now(); checkUpdate(false); } };
setTimeout(updTick, 4000);
// ---------- Títulos que cabem ----------
// Cada título grande fica em no máximo 2 linhas e sem palavra cortada ao meio: se não couber, a fonte diminui aos poucos.
// Refaz só quando o texto, a largura, a fonte ou o tamanho do texto mudam.
const FIT_SEL = 'h1, .hrw h2, .hbig, .rwbig, .rwmid';
function fitTitle(e) {
  const w = e.clientWidth, h = document.documentElement;
  if (!w || !e.isConnected) return;
  const key = [e.textContent, w, h.dataset.font, set.size, set.lang].join('|');
  if (e._fit === key) return;
  e.style.fontSize = ''; e.classList.remove('fitbreak');
  let fs = parseFloat(getComputedStyle(e).fontSize);
  const min = Math.min(fs, 20);
  for (let i = 0; i < 12; i++) {
    const lh = parseFloat(getComputedStyle(e).lineHeight) || fs;
    const lines = Math.round((e.scrollHeight - parseFloat(getComputedStyle(e).paddingBottom || 0)) / lh);
    const wide = e.scrollWidth > e.clientWidth + 1;
    if (!wide && lines <= 2) break;
    if (fs <= min) { if (wide) e.classList.add('fitbreak'); break; }
    fs = Math.max(min, Math.floor(fs * (wide ? Math.min(.94, e.clientWidth / e.scrollWidth) : .9)));
    e.style.fontSize = fs + 'px';
  }
  e._fit = key;
}
var fitQ = 0;
function fitTitles() { if (fitQ) return; fitQ = setTimeout(() => { fitQ = 0; document.querySelectorAll('h1, .hrw h2, .hbig, .rwbig, .rwmid').forEach(fitTitle); }, 30); } // setTimeout: roda mesmo com a janela em segundo plano
new MutationObserver(fitTitles).observe(document.body, { childList: true, subtree: true, characterData: true });
addEventListener('resize', fitTitles);
document.fonts?.ready.then(() => { document.querySelectorAll(FIT_SEL).forEach(e => e._fit = ''); fitTitles(); });
document.fonts?.addEventListener?.('loadingdone', () => { document.querySelectorAll(FIT_SEL).forEach(e => e._fit = ''); fitTitles(); });
fitTitles();
// Idioma pelo país: instalação nova (ou "Automático" nas configurações) confere o país pelo IP ao abrir.
if (set.langAuto) setTimeout(() => set.langAuto && setLang('auto'), 300);
else { nativeLang(); if (!I18N[set.lang]) ensureLang(set.lang).then(b => b && relang()).catch(() => {}); }
setInterval(updTick, 15 * 60e3);
document.addEventListener('visibilitychange', () => !document.hidden && updTick());
addEventListener('focus', updTick); // PC: a janela fica aberta o dia todo; procura também quando você volta para ela
// Sino: tira avisos de versões que já estão instaladas; avisa quando o app acabou de ser atualizado; Retrospectiva pronta.
notes = notes.filter(n => n.k !== 'upd' || newer(String(n.p[0]), APP_VERSION));
{
  const last = localStorage.getItem('ghm-ver');
  if (last !== APP_VERSION) {
    localStorage.setItem('ghm-ver', APP_VERSION);
    if (last || hist.length || favs.length) // quem já usava o app (não numa instalação nova)
      fetchT(`https://api.github.com/repos/${UPDATE_REPO}/releases/tags/v${APP_VERSION}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : {})
        .then(rel => addNote('updated', [APP_VERSION], relText(rel.body))).catch(() => addNote('updated', [APP_VERSION]));
  }
}
rwCheck(); setInterval(rwCheck, 3600e3);
saveNotes();
show('home');
