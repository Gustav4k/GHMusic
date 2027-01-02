// ---------- Tempo ouvido ----------
// Conta o tempo em que a música realmente tocou (pelo relógio do player, não do sistema): base do contador da Home e da Retrospectiva.
const newYear = () => ({ s: 0, n: 0, a: {}, k: {}, m: Array(12).fill(0), h: Array(24).fill(0), d: {}, dj: 0 });
const dayKey = d => String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
const slim = t => { const o = { ...t }; delete o.ytTry; for (const k of ['cover', 'src']) if (/^blob:/.test(o[k] || '')) delete o[k]; return o; };
function loadStats() {
  try { const s = JSON.parse(localStorage.getItem('ghm-stats') || 'null'); if (s && typeof s.total === 'number' && s.y && typeof s.y === 'object') return s; } catch {}
  const s = { total: 0, y: {} }; // primeira vez: aproveita o histórico que o DJ já guardava
  for (const x of hist) {
    const d = new Date(x.at), y = s.y[d.getFullYear()] ||= newYear(), secs = Math.max(0, Math.min(+x.secs || 0, 3600)), dk = dayKey(d);
    s.total += secs; y.s += secs; y.m[d.getMonth()] += secs; y.h[d.getHours()] += secs; y.d[dk] = (y.d[dk] || 0) + secs;
    const a = firstArtist(x.artist); if (a) y.a[a] = (y.a[a] || 0) + secs;
    const k = y.k[x.id] ||= { t: { id: x.id, title: x.title, artist: x.artist, partial: true }, s: 0, n: 0 };
    k.s += secs; if (secs >= 30) { k.n++; y.n++; }
  }
  return s;
}
// Tempo ouvido: cada aparelho conta o seu (myStats); o que aparece (stats) é a soma com os outros aparelhos sincronizados.
function mergeStats(list) {
  const out = { total: 0, y: {} };
  for (const s of list) {
    if (!s?.y) continue;
    out.total += +s.total || 0;
    for (const [yr, y] of Object.entries(s.y)) {
      const o = out.y[yr] ||= newYear();
      o.s += +y.s || 0; o.n += +y.n || 0; o.dj += +y.dj || 0;
      (y.m || []).forEach((v, i) => o.m[i] += +v || 0); (y.h || []).forEach((v, i) => o.h[i] += +v || 0);
      for (const [k, v] of Object.entries(y.d || {})) o.d[k] = (o.d[k] || 0) + (+v || 0);
      for (const [k, v] of Object.entries(y.a || {})) o.a[k] = (o.a[k] || 0) + (+v || 0);
      for (const [id, k] of Object.entries(y.k || {})) { const x = o.k[id] ||= { t: k.t, s: 0, n: 0 }; x.s += +k.s || 0; x.n += +k.n || 0; if (x.t?.partial && k.t && !k.t.partial) x.t = k.t; }
    }
  }
  return out;
}
console.assert(mergeStats([{ total: 60, y: { 2026: { ...newYear(), s: 60, d: { '0101': 60 } } } }, { total: 30, y: { 2026: { ...newYear(), s: 30, d: { '0101': 10, '0102': 20 } } } }]).y[2026].d['0101'] === 70, 'mergeStats');
const loadOther = () => { try { const o = JSON.parse(localStorage.getItem('ghm-stats-other') || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
let myStats = loadStats(), otherStats = loadOther(), statDirty = true, stLast = null, stSess = 0, stCounted = false;
myStats.y[new Date().getFullYear()] ||= newYear();
let stats = mergeStats([myStats, ...Object.values(otherStats)]);
stats.y[new Date().getFullYear()] ||= newYear();
const saveStats = () => { if (!statDirty) return; statDirty = false; try { localStorage.setItem('ghm-stats', JSON.stringify(myStats)); } catch {} syncSoon(); };
function addListen(t, secs) {
  const now = new Date(), dk = dayKey(now), newDay = !stats.y[now.getFullYear()]?.d[dk];
  stSess += secs;
  const count = !stCounted && stSess >= 30; if (count) stCounted = true; // conta como "tocou" depois de 30 s
  for (const st of stats === myStats ? [myStats] : [myStats, stats]) { // o deste aparelho e o total que aparece
    const y = st.y[now.getFullYear()] ||= newYear();
    st.total += secs; y.s += secs; y.m[now.getMonth()] += secs; y.h[now.getHours()] += secs; y.d[dk] = (y.d[dk] || 0) + secs;
    const a = firstArtist(t.artist); if (a && a !== T('localArtist')) y.a[a] = (y.a[a] || 0) + secs;
    const k = y.k[t.id] ||= { t: slim(t), s: 0, n: 0 };
    k.s += secs; if (k.t.partial) k.t = slim(t);
    if (count) { y.n++; k.n++; }
    const ids = Object.keys(y.k);
    if (ids.length > 800) ids.sort((p, q) => y.k[q].s - y.k[p].s).slice(500).forEach(id => delete y.k[id]); // guarda só as mais ouvidas
  }
  statDirty = true;
  milestones(newDay);
  if (view === 'home') paintCount(false);
}
function statTick() {
  const t = queue[idx];
  if (!t || isPaused() || ytInAd()) { stLast = null; return; }
  const c = curTime(), w = Date.now();
  // nunca conta mais que o tempo real que passou (pular para frente não vale)
  if (stLast?.id === t.id) { const d = Math.min((c - stLast.c) / speed, (w - stLast.w) / 1000 + 1.5); if (d > 0 && d < 3600) addListen(t, d); }
  stLast = { id: t.id, c, w };
}
const statReset = () => { statTick(); stLast = null; stSess = 0; stCounted = false; };
setInterval(statTick, 5000);
setInterval(saveStats, 30000);
addEventListener('pagehide', () => { statTick(); saveStats(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { statTick(); saveStats(); } });
const unit = (n, k) => `${n.toLocaleString(locale())} ${T(n === 1 ? k + '1' : k)}`;
// até 999 minutos mostra minutos; depois arredonda para horas, dias e anos
function fmtListen(secs) {
  const min = Math.floor(secs / 60);
  if (min < 1000) return unit(min, 'uMin');
  const h = Math.floor(min / 60), d = Math.floor(h / 24), y = Math.floor(d / 365);
  const two = (a, ka, b, kb) => b ? unit(a, ka) + T('and') + unit(b, kb) : unit(a, ka);
  if (d < 1) return two(h, 'uHour', min % 60, 'uMin');
  if (y < 1) return two(d, 'uDay', h % 24, 'uHour');
  return two(y, 'uYear', d % 365, 'uDay');
}
if (set.lang === 'pt') console.assert(fmtListen(999 * 60) === '999 minutos' && fmtListen(60000) === '16 horas e 40 minutos' && fmtListen(86400 * 3 + 3600) === '3 dias e 1 hora' && fmtListen(86400 * 2) === '2 dias' && fmtListen(86400 * 400) === '1 ano e 35 dias', 'fmtListen');
function streak() {
  let n = 0; const d = new Date();
  if (!stats.y[d.getFullYear()]?.d[dayKey(d)]) d.setDate(d.getDate() - 1); // hoje ainda sem música: conta até ontem
  while (stats.y[d.getFullYear()]?.d[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const MILES = [100, 500, 1000, 5000, 10000, 25000, 50000, 100000, 250000, 525600];
function milestones(newDay) {
  if (!set.noteMile) return;
  const min = stats.total / 60, got = +localStorage.getItem('ghm-mile') || 0, m = MILES.filter(x => x <= min && x > got).pop();
  if (m) { localStorage.setItem('ghm-mile', m); addNote('mile', [m * 60]); }
  if (newDay) { const s = streak(); if ([3, 7, 14, 30, 100, 365].includes(s)) addNote('streak', [s, new Date().toDateString()]); }
}

// ---------- Conquistas ----------
// Calculadas do tempo ouvido que o app já guarda (soma dos aparelhos sincronizados).
function bestStreak(years) {
  const days = Object.entries(years).flatMap(([y, v]) => Object.keys(v.d || {}).filter(k => v.d[k] > 0).map(k => Date.UTC(+y, +k.slice(0, 2) - 1, +k.slice(2)) / 864e5)).sort((a, b) => a - b);
  let best = 0, run = 0, last;
  for (const d of days) { run = d === last + 1 ? run + 1 : 1; best = Math.max(best, run); last = d; }
  return best;
}
console.assert(bestStreak({ 2025: { d: { '1231': 5 } }, 2026: { d: { '0101': 5, '0102': 5, '0110': 5 } } }) === 3 && bestStreak({}) === 0, 'bestStreak');
const BADGES = [['bdStreak', 'flame', [3, 7, 30, 100]], ['bdArtists', 'spark', [10, 50, 200]], ['bdHours', 'clock', [1, 10, 100, 500]], ['bdSongs', 'queue', [50, 250, 1000]],
  ['bdPls', 'folder', [1, 5]], ['bdFound', 'search', [1, 20]], ['bdNight', 'moon', [1, 10]]];
function badgeValues() {
  const ys = Object.values(stats.y), keys = f => new Set(ys.flatMap(y => Object.keys(y[f] || {}))).size;
  return { bdStreak: bestStreak(stats.y), bdArtists: keys('a'), bdHours: Math.floor(stats.total / 3600), bdSongs: keys('k'),
    bdPls: playlists.filter(p => !p.localPl && !p.spotify && !p.soundcloud).length, bdFound: +localStorage.getItem('ghm-found') || 0,
    bdNight: Math.floor(ys.reduce((n, y) => n + (y.h || []).slice(0, 5).reduce((a, b) => a + (+b || 0), 0), 0) / 3600) };
}
// Medalha ganha fica ganha (ghm-badges), mesmo que o número caia depois (ex.: playlist apagada).
// Completou todas: aparece um nível novo, uma medalha por tipo valendo o dobro da anterior. E assim por diante.
function badgeList(v = badgeValues(), have = new Set(JSON.parse(localStorage.getItem('ghm-badges') || '[]'))) {
  const make = level => ([k, icon, steps]) => (level === 1 ? steps : [steps.at(-1) * 2 ** (level - 1)]).map(n => {
    const id = k + ':' + n, got = v[k] >= n || have.has(id);
    return { id, k, icon, n, level, got, p: got ? 1 : Math.min(1, v[k] / n), v: Math.min(v[k], n) };
  });
  const list = BADGES.flatMap(make(1));
  for (let level = 2; list.every(b => b.got); level++) list.push(...BADGES.flatMap(make(level)));
  return list;
}
{
  const zero = Object.fromEntries(BADGES.map(b => [b[0], 0])), full = Object.fromEntries(BADGES.map(b => [b[0], b[2].at(-1)]));
  const one = badgeList(zero, new Set()), two = badgeList(full, new Set());
  console.assert(one.length === BADGES.flatMap(b => b[2]).length && !one.some(b => b.got) && two.length === one.length + BADGES.length
    && two.at(-1).level === 2 && !two.at(-1).got && two.at(-1).n === 2 * BADGES.at(-1)[2].at(-1)
    && badgeList(zero, new Set(two.filter(b => b.got).map(b => b.id))).length === two.length, 'níveis das conquistas');
}
function badgeCheck() {
  const saved = JSON.parse(localStorage.getItem('ghm-badges') || 'null'), have = new Set(saved || []);
  const list = badgeList(), fresh = list.filter(b => b.got && !have.has(b.id)), level = list.at(-1).level;
  if (level > (+localStorage.getItem('ghm-bdlv') || 1)) { localStorage.setItem('ghm-bdlv', level); if (set.noteMile) addNote('badgeLv', [level]); }
  if (!fresh.length) { if (!saved) localStorage.setItem('ghm-badges', '[]'); return; }
  localStorage.setItem('ghm-badges', JSON.stringify([...have, ...fresh.map(b => b.id)]));
  if (saved && set.noteMile) for (const b of fresh) addNote('badge', [T(b.k, b.n)]); // na primeira vez não enche o sino
}
function openBadges() {
  badgeCheck();
  const list = badgeList(), got = list.filter(b => b.got).length, level = list.at(-1).level;
  $('bdsum').textContent = T('bdCount', got, list.length) + (level > 1 ? ` · ${T('bdLevel', level)}` : '');
  // o nível mais novo em cima; dentro de cada um, as ganhas primeiro
  $('bdlist').replaceChildren(...[...list].sort((a, b) => b.level - a.level || b.got - a.got).map((b, i) => {
    const m = el('div', 'medal' + (b.got ? ' got' : '')); m.style.setProperty('--i', Math.min(i, 20));
    m.innerHTML = `<span class="mi">${ic(b.got ? b.icon : b.icon)}</span><b></b><span class="mbar"><i></i></span><small></small>`;
    m.querySelector('b').textContent = T(b.k, b.n);
    m.querySelector('i').style.width = Math.round(b.p * 100) + '%';
    m.querySelector('small').textContent = b.got ? '✓' : `${b.v} / ${b.n}`;
    return m;
  }));
  if (!$('badges').open) $('badges').showModal();
}
setInterval(badgeCheck, 60000); setTimeout(badgeCheck, 8000);

// ---------- Notificações (sino) ----------
// Ficam só neste aparelho. Texto vindo de fora (notas de versão do GitHub) entra sempre como texto, nunca como HTML.
let notes = (() => { try { const a = JSON.parse(localStorage.getItem('ghm-notes') || '[]'); return Array.isArray(a) ? a.filter(n => n && typeof n.k === 'string' && Array.isArray(n.p)) : []; } catch { return []; } })();
const noteOpen = new Set();
const NOTE = { upd: ['refresh', 'nUpd', 'nUpdB'], updated: ['check', 'nUpdated', 'nUpdatedB'], rw: ['gift', 'nRw', 'nRwB'], mile: ['clock', 'nMile', 'nMileB'], streak: ['flame', 'nStreak', 'nStreakB'], badge: ['trophy', 'nBadge', 'nBadgeB'], badgeLv: ['trophy', 'nBadgeLv', 'nBadgeLvB'] };
const saveNotes = () => { notes = notes.slice(0, 60); localStorage.setItem('ghm-notes', JSON.stringify(notes)); paintBell(); };
function addNote(k, p = [], body = '') {
  const id = k + ':' + p.join('|');
  if (notes.some(n => n.id === id)) return;
  notes.unshift({ id, k, p, body: String(body).slice(0, 3000), at: Date.now(), read: false });
  saveNotes();
  const b = $('bellbtn'); b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring');
}
function paintBell() {
  const n = notes.filter(x => !x.read).length, b = $('bellbtn');
  if (n) b.dataset.n = n > 9 ? '9+' : n; else delete b.dataset.n;
  if (!$('notep').hidden) renderNotes();
}
const ago = at => { const m = Math.round((Date.now() - at) / 6e4); return m < 1 ? T('agoNow') : m < 60 ? T('agoMin', m) : m < 1440 ? T('agoH', Math.round(m / 60)) : T('agoD', Math.round(m / 1440)); };
function renderNotes() {
  const list = $('notelist'); $('noteweek').replaceChildren(weekChart());
  if (!notes.length) { list.replaceChildren(el('p', 'help', T('notesEmpty'))); return; }
  list.replaceChildren(...notes.map(n => {
    const [icn, tk, bk] = NOTE[n.k] || NOTE.upd;
    const b = el('button', 'note' + (n.read ? '' : ' new') + (noteOpen.has(n.id) ? ' open' : '')); b.setAttribute('role', 'listitem');
    const i = el('span', 'ni'); i.innerHTML = ic(icn);
    const txt = el('span');
    txt.append(el('b', null, T(tk, n.k === 'mile' ? unit(Math.round(+n.p[0] / 60), 'uMin') : n.p[0])), el('p', null, n.body || T(bk)), el('time', null, ago(n.at)));
    b.append(i, txt);
    b.onclick = () => {
      n.read = true;
      if (n.k === 'upd') { closeNotes(); checkUpdate(true); }
      else if (n.k === 'rw') { closeNotes(); openRw(+n.p[0]); }
      else if (n.k === 'mile' || n.k === 'streak') { closeNotes(); show('home'); }
      else if (n.k === 'badge' || n.k === 'badgeLv') { closeNotes(); openBadges(); }
      else noteOpen.has(n.id) ? noteOpen.delete(n.id) : noteOpen.add(n.id);
      saveNotes();
    };
    return b;
  }));
}
function closeNotes() {
  if ($('notep').hidden) return;
  $('notep').hidden = true; $('bellbtn').setAttribute('aria-expanded', 'false');
  if (notes.some(n => !n.read)) { notes.forEach(n => n.read = true); saveNotes(); } // abriu e viu: deixa de contar como novo
}
$('bellbtn').onclick = () => { if (!$('notep').hidden) return closeNotes(); renderNotes(); $('notep').hidden = false; $('bellbtn').setAttribute('aria-expanded', 'true'); };
$('noteall').onclick = () => { notes.forEach(n => n.read = true); saveNotes(); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#notep, #bellbtn')) closeNotes(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeNotes(); });
const mdText = s => String(s || '').replace(/\r/g, '').replace(/^#+\s*/gm, '').replace(/\*\*/g, '').trim();
// Novidades: em português primeiro e, depois do título "English", em inglês
const relLang = s => { const [pt, en] = String(s || '').split(/^## English\s*$/m); return set.lang === 'pt' || !en ? pt : en; };
const relText = s => mdText(relLang(s));

// ---------- Capa: cor de destaque e fundo ----------
function coverAccent(src) {
  if (!src) return;
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = src;
  img.decode().then(() => { // capa sem permissão de leitura (CORS): fica a cor anterior
    const c = document.createElement('canvas'); c.width = c.height = 24;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data; let best = null, bs = -1;
    for (let i = 0; i < d.length; i += 4) {
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), sc = (mx ? (mx - mn) / mx : 0) * (mx / 255) * (mx > 70 ? 1 : .2);
      if (sc > bs) { bs = sc; best = [d[i], d[i + 1], d[i + 2]]; }
    }
    if (!best || bs < .12) return;
    coverHot = '#' + best.map(v => v.toString(16).padStart(2, '0')).join('');
    if (set.accent === 'cover') applySettings();
  }).catch(() => {});
}
function setBgFx(src) {
  if (set.bg !== 'glow' || !src) return;
  const im = $('bgfx').querySelector('img');
  if (im.getAttribute('src') === src) return;
  im.classList.remove('vis'); im.onload = () => im.classList.add('vis'); im.src = src;
}
function coverLook() { const t = queue[idx], cv = t && coverOf(t); if (cv) { setBgFx(cv); if (set.accent === 'cover') coverAccent(cv); } }

// ---------- Home ----------
const findTrack = id => {
  for (const y of Object.values(stats.y)) { const k = y.k[id]; if (k && !k.t.partial) return k.t; }
  return favs.find(f => f.id === id) || playlists.map(p => p.tracks.find(t => t.id === id)).find(Boolean);
};
function recentTracks() {
  const seen = new Set(), out = [];
  if (queue[idx]) { out.push(queue[idx]); seen.add(queue[idx].id); }
  for (let i = hist.length - 1; i >= 0 && out.length < 14; i--) {
    const id = hist[i].id; if (seen.has(id)) continue; seen.add(id);
    const t = findTrack(id); if (t) out.push(t);
  }
  return out;
}
const yearArtists = Y => Object.entries(stats.y[Y]?.a || {}).sort((a, b) => b[1] - a[1]);
const artistTrack = name => {
  for (const y of Object.values(stats.y)) for (const k of Object.values(y.k)) if (firstArtist(k.t.artist) === name && coverOf(k.t)) return k.t;
  return favs.find(t => firstArtist(t.artist) === name && coverOf(t)) || playlists.map(p => p.tracks.find(t => firstArtist(t.artist) === name && coverOf(t))).find(Boolean);
};
// números em destaque dentro do texto (montado com nós de texto, sem HTML)
function withNums(box, text) { box.replaceChildren(...text.split(/(\d[\d.,]*)/).map((s, i) => i % 2 ? el('em', null, s) : document.createTextNode(s))); }
let countRaf = 0;
function paintCount(anim) {
  const big = $('hbig'), sub = $('hsub'); if (!big) return;
  const Y = new Date().getFullYear(), y = stats.y[Y] || newYear(), total = stats.total, s = streak();
  cancelAnimationFrame(countRaf);
  if (anim && set.anim !== 'off' && total > 60) { // conta de 0 até o total
    const t0 = performance.now();
    const f = now => { const k = Math.min(1, (now - t0) / 1600); withNums(big, fmtListen(total * (1 - (1 - k) ** 3))); if (k < 1) countRaf = requestAnimationFrame(f); };
    countRaf = requestAnimationFrame(f);
  } else withNums(big, fmtListen(total));
  const pill = (txt, icn) => { const p = el('span', 'pill'); if (icn) p.innerHTML = ic(icn); p.append(txt); return p; };
  const pills = [];
  if (!total) pills.push(pill(T('hEmpty')));
  if (total >= 60000) pills.push(pill(T('hTotalMin', Math.floor(total / 60).toLocaleString(locale()))));
  if (total) pills.push(pill(T('hYear', Y, fmtListen(y.s))), pill(T('hToday', fmtListen(y.d[dayKey(new Date())] || 0))));
  if (s >= 2) pills.push(pill(T('hStreak', s), 'flame'));
  sub.replaceChildren(...pills);
}
function hSection(k, more, content) {
  const s = el('section', 'hsec'), h = el('h3', null, T(k));
  if (more) { const b = el('button', null, T(more[0])); b.onclick = more[1]; h.append(b); }
  { const a = el('span', 'harr'); for (const [d, i, k2] of [[-1, 'back', 'shBack'], [1, 'fwd', 'shFwd']]) { const b = el('button'); b.type = 'button'; b.dataset.d = d; b.innerHTML = ic(i); b.setAttribute('aria-label', T(k2)); b.title = T(k2); a.append(b); } h.append(a); }
  s.append(h, content); return s;
}
function scroller(list) {
  const s = el('div', 'hscroll');
  list.forEach((t, i) => {
    const b = el('button', 'mini'), a = el('span', 'art'); fillArt(a, t);
    b.append(a, el('div', 't', t.title), el('div', 'a', t.artist));
    b.setAttribute('aria-label', T('playX', t.title, t.artist)); b.onclick = () => playFrom(list, i);
    s.append(b);
  });
  return s;
}
async function artistRadio(name) {
  if (!canFetch()) { show('search'); $('q').value = name; search(name); return; }
  if (djBusy) return;
  djBusy = true; toast(T('hRadio', name));
  const r = await djLocal('mix', [name]).catch(() => null);
  djBusy = false;
  if (r?.tracks.length) playAll(r.tracks, false); else toast(T('djErr'));
}
// ---------- Artistas e álbuns (catálogo público do iTunes/Apple Music; funciona no PC, no celular e no navegador) ----------
// Artista: as mais tocadas no topo (como uma playlist) e, embaixo, os álbuns e singles. Álbum: igual a uma playlist.
let pageSeq = 0;
const itCountry = () => { try { return JSON.parse(localStorage.getItem('ghm-geo') || '{}').c || 'BR'; } catch { return 'BR'; } };
const itj = async path => { const r = await fetchT(`https://itunes.apple.com/${path}&country=${itCountry()}`, {}, 12000); if (!r.ok) throw new Error(r.status); return (await r.json()).results || []; };
const itArt = (u, n = 600) => (u || '').replace('100x100', `${n}x${n}`);
const isSingle = a => / - (Single|EP)$/i.test(a.collectionName || '') || (a.trackCount > 0 && a.trackCount < 5); // remixes avulsos também
const albumName = a => (a.collectionName || '').replace(/ - (Single|EP)$/i, '');
const avatar = (name, src) => { const av = el('span', 'av'), ini = () => { av.replaceChildren(name[0]?.toUpperCase() || '♪'); av.style.background = `hsl(${hue(name)} 55% 45%)`; };
  if (src) { const i = new Image(); i.alt = ''; i.loading = 'lazy'; i.onerror = ini; i.src = src; av.append(i); } else ini(); return av; };
// Foto do artista (o iTunes não tem; o Deezer tem): guardada por nome, para não buscar de novo
const picCache = (() => { try { const o = JSON.parse(localStorage.getItem('ghm-apic') || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } })();
const picJobs = new Map();
function artistPic(name) {
  const k = norm(name);
  if (!k) return Promise.resolve('');
  if (k in picCache) return Promise.resolve(picCache[k]);
  if (!canFetch()) return Promise.resolve('');
  if (!picJobs.has(k)) picJobs.set(k, dzArtist(name).then(a => {
    const u = a && artistLike(a.name, name) ? a.picture_big || a.picture_medium || '' : '';
    picCache[k] = /^https:\/\//.test(u) && !/\/artist\/\//.test(u) ? u : ''; // "/artist//" = sem foto (imagem padrão do Deezer)
    const keys = Object.keys(picCache); if (keys.length > 600) keys.slice(0, keys.length - 600).forEach(x => delete picCache[x]);
    try { localStorage.setItem('ghm-apic', JSON.stringify(picCache)); } catch {}
    return picCache[k];
  }).catch(() => '').finally(() => picJobs.delete(k)));
  return picJobs.get(k);
}
// troca a inicial pela foto quando ela chega (com um leve aparecer)
function avatarPic(av, name) {
  artistPic(name).then(u => { if (!u) return; const i = new Image(); i.alt = ''; i.decoding = 'async'; i.className = 'pic'; i.onload = () => { av.style.background = ''; av.replaceChildren(i); }; i.src = u; });
  return av;
}
function artistRow(list) {
  const ch = el('div', 'chips2');
  for (const a of list) {
    const b = el('button', 'achip'), tx = el('span');
    tx.append(el('b', null, a.artistName)); if (a.primaryGenreName) tx.append(el('small', null, a.primaryGenreName));
    b.append(avatarPic(avatar(a.artistName), a.artistName), tx); b.onclick = () => openArtist(a.artistId); ch.append(b);
  }
  return ch;
}
function albumRow(list) {
  const s = el('div', 'hscroll');
  for (const a of list) {
    const b = el('button', 'mini'), art = el('span', 'art'); fillArt(art, { title: albumName(a), cover: itArt(a.artworkUrl100, 300) });
    if (a.isNew) b.append(el('span', 'newtag', T(isSingle(a) ? 'newSingle' : 'newAlbum'))); // novidade: o selo (fora do recorte da capa, que pode ser redonda) e "há 3 dias"
    b.append(art, el('div', 't', albumName(a)), el('div', 'a', [a.isNew ? daysAgo(a.releaseDate) : a.releaseDate?.slice(0, 4), a.artistName].filter(Boolean).join(' · ')));
    b.onclick = () => openAlbum(a.collectionId); s.append(b);
  }
  return s;
}
// Cabeçalho igual ao das playlists: capa, tipo, nome, detalhes e botões de tocar / aleatório + extras
function pageHead(cover, round, kicker, title, meta, tracks, extra = []) {
  const h = el('div', 'plhead' + (round ? ' artistp' : ''));
  h.innerHTML = `<span class="art"></span><div style="min-width:0"><button class="back">${ic('back')}${T('backSearch')}</button><div class="kicker"></div><h1></h1><div class="meta"></div>
    <div class="plbtns"><button class="bigplay" aria-label="${T('playPl')}">${ic('play')}</button><button class="icon" data-a="shuffle" aria-label="${T('shufflePl')}" title="${T('shufflePl')}">${ic('shuffle')}</button></div></div>`;
  fillArt(h.querySelector('.art'), { title, cover });
  h.querySelector('.kicker').textContent = kicker; h.querySelector('h1').textContent = title; h.querySelector('.meta').append(...meta);
  h.querySelector('.back').onclick = () => backTo('search');
  h.querySelector('.bigplay').onclick = () => playAll(tracks, false);
  h.querySelector('[data-a=shuffle]').onclick = () => playAll(tracks, true);
  h.querySelector('.plbtns').append(...extra);
  return h;
}
const btnX = (icon, label, fn) => { const b = el('button', 'btn'); b.innerHTML = ic(icon); b.append(label); b.onclick = fn; return b; };
function pageWait(v) { show(v); $('list').className = 'rows'; $('list').innerHTML = `<p class="msg">${T('searching')}</p>`; return ++pageSeq; }
const uniqBy = (list, key) => { const seen = new Set(); return list.filter(x => { const k = key(x); return !seen.has(k) && seen.add(k); }); };
async function openArtist(id) {
  visit('artist:' + id, () => openArtist(id));
  const seq = pageWait('artist');
  try {
    // a Apple devolve as músicas do artista já na ordem das mais ouvidas
    const [songs, albums] = await Promise.all([itj(`lookup?id=${id}&entity=song&limit=60`), itj(`lookup?id=${id}&entity=album&limit=200`)]);
    if (seq !== pageSeq) return;
    const a = songs.find(x => x.wrapperType === 'artist') || albums.find(x => x.wrapperType === 'artist') || {};
    const top = uniqBy(songs.filter(x => x.wrapperType === 'track' && x.previewUrl).map(fromItunes), t => simTitle(t.title)).slice(0, 25);
    const alb = uniqBy(albums.filter(x => x.wrapperType === 'collection'), x => norm(albumName(x))).sort((x, y) => (y.releaseDate || '').localeCompare(x.releaseDate || ''));
    const main = alb.filter(x => !isSingle(x)), singles = alb.filter(isSingle);
    const meta = [a.primaryGenreName, main.length ? T('nAlbums', main.length) : ''].filter(Boolean).join(' · ');
    tasteAdd(a.artistName || top[0]?.artist, 1.5);
    const pic = await Promise.race([artistPic(a.artistName || top[0]?.artist || ''), new Promise(r => setTimeout(() => r(''), 2500))]);
    if (seq !== pageSeq) return;
    $('top').replaceChildren(pageHead(pic || itArt(main[0]?.artworkUrl100 || alb[0]?.artworkUrl100), true, T('artistK'), a.artistName || top[0]?.artist || '', [meta], top,
      [shareBtn(() => shareIt({ k: 'ar', i: String(id), t: a.artistName || '' }, a.artistName || 'GHMusic')), btnX('spark', T('artistRadio'), () => artistRadio(a.artistName || top[0]?.artist))]), el('h3', 'pagesec', T('topTracks')));
    renderRows(top, null);
    $('below').replaceChildren(...[main.length && hSection('albumsK', null, albumRow(main)), singles.length && hSection('singlesK', null, albumRow(singles))].filter(Boolean));
  } catch { if (seq === pageSeq) $('list').innerHTML = `<p class="msg">${T('offlineNet')}</p>`; }
}
// Só sugere artistas que batem com o que foi digitado: o nome exato ("Coldplay" -> só o Coldplay) ou um nome que está
// dentro da busca ("coldplay yellow" -> Coldplay). Nada de "Coldplay Mindfulness". Álbuns: desse artista ou com o texto no nome.
function searchPicks(q, artists, albums) {
  const k = s => norm(s) || (s || '').toLowerCase().replace(/\s+/g, ' ').trim(); // russo, japonês… o norm só guarda letras latinas
  const nq = k(q), words = ` ${nq} `;
  if (!nq) return { arts: [], albums: [] };
  const exact = artists.filter(a => k(a.artistName) === nq);
  const inside = artists.filter(a => k(a.artistName).length > 2 && words.includes(` ${k(a.artistName)} `)).sort((x, y) => k(y.artistName).length - k(x.artistName).length);
  const arts = uniqBy(exact.length ? exact : inside.slice(0, 1), a => k(a.artistName)).slice(0, 3); // sem nome exato: só o nome mais longo que está na busca
  const ids = new Set(arts.map(a => a.artistId));
  return { arts, albums: albums.filter(x => ids.has(x.artistId) || k(albumName(x)).includes(nq)) };
}
console.assert(searchPicks('Coldplay', [{ artistName: 'Coldplay', artistId: 1 }, { artistName: 'ColdPlay Wu', artistId: 2 }, { artistName: 'Coldplay Mindfulness', artistId: 3 }], [{ artistId: 1, collectionName: 'Parachutes' }, { artistId: 3, collectionName: 'Calm' }]).arts.length === 1
  && searchPicks('coldplay yellow', [{ artistName: 'Yellow', artistId: 2 }, { artistName: 'Coldplay', artistId: 1 }], []).arts.map(a => a.artistId).join() === '1'
  && searchPicks('blinding lights', [{ artistName: 'Lights', artistId: 9 }, { artistName: 'Blind', artistId: 8 }], [{ artistId: 7, collectionName: 'Blinding Lights - Single' }]).albums.length === 1
  && searchPicks('Кино', [{ artistName: 'Кино', artistId: 5 }, { artistName: 'Кинопром', artistId: 6 }], [{ artistId: 6, collectionName: 'X' }]).arts.map(a => a.artistId).join() === '5', 'searchPicks');
async function openArtistNamed(name) {
  try { const a = (await itj(`search?term=${encodeURIComponent(name)}&media=music&entity=musicArtist&limit=1`))[0]; if (a) return openArtist(a.artistId); } catch {}
  artistRadio(name);
}
async function openAlbum(id) {
  visit('album:' + id, () => openAlbum(id));
  const seq = pageWait('album');
  try {
    const r = await itj(`lookup?id=${id}&entity=song&limit=200`);
    if (seq !== pageSeq) return;
    const al = r.find(x => x.wrapperType === 'collection') || {};
    const tracks = r.filter(x => x.wrapperType === 'track' && x.previewUrl).sort((x, y) => (x.discNumber - y.discNumber) || (x.trackNumber - y.trackNumber)).map(fromItunes);
    const total = tracks.reduce((s2, t) => s2 + (t.duration || 0), 0);
    const who = el('button', 'linkb', al.artistName || ''); who.onclick = () => al.artistId && openArtist(al.artistId);
    const meta = [who, ' · ' + [al.releaseDate?.slice(0, 4), nMus(tracks.length), total ? fmtLong(total) : ''].filter(Boolean).join(' · ')];
    const name = albumName(al), save = btnX('plus', T('saveAsPl'), () => { const n = `${name} · ${al.artistName || ''}`; addTracks(newPlaylist(n), tracks); toast(T('addedTo', n)); });
    $('top').replaceChildren(pageHead(itArt(al.artworkUrl100), false, T(isSingle(al) ? 'singleK' : 'albumK'), name, meta, tracks, [shareBtn(() => shareIt({ k: 'al', i: String(id), t: name }, `${name} — ${al.artistName || ''}`)), save]));
    renderRows(tracks, null);
  } catch { if (seq === pageSeq) $('list').innerHTML = `<p class="msg">${T('offlineNet')}</p>`; }
}
// Usuário novo: o DJ pede uma pesquisa para aprender o gosto (cada música tocada, favorita ou playlist ensina)
function tasteAsk() { $('djp').hidden = true; if ($('np').classList.contains('open')) closeNp(); show('search'); toast(T('tasteAsk')); }
function tasteCard() {
  const c = el('section', 'notice taste'), f = el('form'), i = el('input', 'field');
  i.type = 'search'; i.placeholder = T('tastePh'); i.setAttribute('aria-label', T('tastePh'));
  const go = el('button', 'btn hot'); go.type = 'submit'; go.innerHTML = ic('spark'); go.append(T('navSearch'));
  f.append(i, go); f.onsubmit = e => { e.preventDefault(); const q = i.value.trim(); if (!q) return i.focus(); lastQ = q; show('search'); };
  c.append(el('b', null, T('tasteT')), el('span', 'help', T('tasteHelp')), f);
  return c;
}
// Novidades: álbuns, EPs e singles que os artistas que você mais ouve lançaram nos últimos 45 dias (os mais novos primeiro).
// Guardado por 12 h. Sem nenhuma novidade, a seção nem aparece e a Home fica como sempre.
async function homeNew() {
  const top = djProfile().top.slice(0, 10), key = top.join('|');
  try { const c = JSON.parse(localStorage.getItem('ghm-hnew') || 'null'); if (c?.key === key && Date.now() - c.at < 432e5) return c.list; } catch {}
  const since = new Date(Date.now() - 45 * 864e5).toISOString(), now = new Date(Date.now() + 864e5).toISOString();
  const per = await Promise.all(top.map(async name => {
    try {
      const a = (await itj(`search?term=${encodeURIComponent(name)}&media=music&entity=musicArtist&limit=1`))[0];
      if (!a || norm(a.artistName) !== norm(name)) return [];
      const al = (await itj(`lookup?id=${a.artistId}&entity=album&limit=25&sort=recent`)).filter(x => x.wrapperType === 'collection' && x.releaseDate >= since && x.releaseDate <= now);
      return uniqBy(al, x => norm(albumName(x)));
    } catch { return []; }
  }));
  const list = per.flat().sort((x, y) => (y.releaseDate || '').localeCompare(x.releaseDate || '')).slice(0, 14)
    .map(x => ({ collectionId: x.collectionId, collectionName: x.collectionName, artistName: x.artistName, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, trackCount: x.trackCount, isNew: true }));
  try { localStorage.setItem('ghm-hnew', JSON.stringify({ key, at: Date.now(), list })); } catch {}
  return list;
}
const daysAgo = iso => { const d = Math.max(0, Math.floor((Date.now() - new Date(iso)) / 864e5)); return d === 0 ? T('today') : d === 1 ? T('yesterday') : T('nDaysAgo', d); };
// Álbuns dos artistas que você mais ouve (o DJ sabe pelo histórico, favoritas e playlists). Guardado por um dia.
async function homeAlbums() {
  const top = djProfile().top.slice(0, 6), key = top.join('|');
  try { const c = JSON.parse(localStorage.getItem('ghm-halb') || 'null'); if (c?.key === key && Date.now() - c.at < 864e5) return c.list; } catch {}
  const per = await Promise.all(top.map(async name => {
    try {
      const a = (await itj(`search?term=${encodeURIComponent(name)}&media=music&entity=musicArtist&limit=1`))[0];
      if (!a || norm(a.artistName) !== norm(name)) return [];
      const al = (await itj(`lookup?id=${a.artistId}&entity=album&limit=30`)).filter(x => x.wrapperType === 'collection' && !isSingle(x));
      return uniqBy(al, x => norm(albumName(x))).sort((x, y) => (y.releaseDate || '').localeCompare(x.releaseDate || '')).slice(0, 3);
    } catch { return []; }
  }));
  const list = [];
  for (let i = 0; i < 3; i++) for (const p of per) if (p[i]) list.push(p[i]); // intercala: um de cada artista por vez
  const keep = list.slice(0, 14).map(x => ({ collectionId: x.collectionId, collectionName: x.collectionName, artistName: x.artistName, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, trackCount: x.trackCount }));
  if (keep.length) try { localStorage.setItem('ghm-halb', JSON.stringify({ key, at: Date.now(), list: keep })); } catch {}
  return keep;
}
// ---------- Compartilhar (link próprio do GHMusic, como no Spotify) ----------
// O link leva os dados no próprio endereço (depois do #, que nem chega ao servidor): o código da música, os códigos
// das músicas da playlist ou o número do álbum/artista. A página do link abre o app (ghmusic://). Tudo que chega por
// um link é conferido antes de usar.
const LINK_WEB = 'https://gustav4k.github.io/GHMusic/';
const b64u = bytes => { let b = ''; for (let i = 0; i < bytes.length; i += 8192) b += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function zipBytes(bytes, mode) { const cs = mode === 'z' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'); return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(cs)).arrayBuffer()); }
async function linkFor(d) {
  let bytes = new TextEncoder().encode(JSON.stringify(d)), pre = '';
  if (bytes.length > 500 && window.CompressionStream) { bytes = await zipBytes(bytes, 'z'); pre = 'z.'; } // playlist grande: link mais curto
  const url = LINK_WEB + '#d=' + pre + b64u(bytes);
  // Playlist grande: o Windows não abre links com mais de ~2000 letras. As músicas vão cifradas para o servidor e o link leva só a chave.
  if (url.length > 2000 && d.k === 'p' && d.t.length) try { return await shortLink(d); } catch (e) { console.warn('link curto', e); } // sem internet: vai o link longo
  return url;
}
async function shortLink(d) {
  const code = cleanCode(newSyncCode()), { chan, key } = await syncKeys(code, 'ghm-link');
  const r = await rawFetch(SYNC_URL + chan, { method: 'PUT', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: 0, data: await sealDoc(d, key) }) });
  if (!r.ok) throw new Error('servidor ' + r.status);
  return linkFor({ k: 'p', n: d.n, c: code, q: d.t.length, t: [] });
}
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
async function readLink(raw) {
  const m = String(raw || '').match(/[#?&]d=(z\.)?([A-Za-z0-9_-]{4,20000})/);
  if (!m) return null;
  try {
    let bytes = unb64u(m[2]); if (m[1]) bytes = await zipBytes(bytes, 'u');
    let d = JSON.parse(new TextDecoder().decode(bytes));
    if (!d || typeof d !== 'object') return null;
    if (d.k === 'p' && d.c) { // link curto: busca e decifra a playlist
      const { chan, key } = await syncKeys(String(d.c), 'ghm-link'), r = await rawFetch(SYNC_URL + chan, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
      if (!syncValid(d.c) || !r.ok) return null;
      d = await openDoc((await r.json()).data, key);
    }
    if (d.k === 's' && ID_RE.test(d.i || '')) return { k: 's', i: d.i, t: str(d.t, 200), a: str(d.a, 200) };
    if (d.k === 'p' && Array.isArray(d.t)) return { k: 'p', n: str(d.n, 80) || 'Playlist', s: /^[A-Za-z0-9]{22}$/.test(d.s || '') ? d.s : '', t: d.t.filter(x => typeof x === 'string' && ID_RE.test(x)).slice(0, 500) };
    if ((d.k === 'al' || d.k === 'ar') && /^\d{1,15}$/.test(String(d.i))) return { k: d.k, i: String(d.i), t: str(d.t, 200) };
  } catch {}
  return null;
}
async function shareIt(d, title) {
  const url = await linkFor(d), text = `${title} · GHMusic`;
  if (GHN?.share) { try { await GHN.share({ title: text, text: text + '\n' + url }); return; } catch {} } // Android: menu de compartilhar do sistema
  if (navigator.share && !window.ghm) { try { await navigator.share({ title: text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  try {
    await navigator.clipboard.writeText(url);
    toast(T('linkCopied')); bumpBtn(document.querySelectorAll(`button[aria-label="${T('share')}"]`), '✓ ' + T('linkCopied')); // o aviso do player passa despercebido: avisa também no botão
  } catch { askName(T('linkCopy'), url); } // o app de PC não tem prompt()
}
const shareTrack = t => shareIt({ k: 's', i: t.id, t: t.title, a: t.artist }, `${t.title} — ${t.artist}`);
const sharePl = p => shareIt({ k: 'p', n: p.name, s: p.spotify || '', t: p.tracks.filter(t => !t.local && ID_RE.test(t.id)).map(t => t.id).slice(0, 500) }, p.name);
const shareBtn = fn => { const b = el('button', 'icon'); b.innerHTML = ic('share'); b.setAttribute('aria-label', T('share')); b.title = T('share'); b.onclick = fn; return b; };
// Abrir um link recebido: música toca; playlist aparece com "Salvar"; álbum e artista abrem as páginas deles
async function openLink(raw) {
  const d = await readLink(raw);
  if (!d) { toast(T('linkBad')); return; }
  if (d.k === 'al') return openAlbum(d.i);
  if (d.k === 'ar') return openArtist(d.i);
  if (d.k === 's') {
    let t = null; try { [t] = await tracksByIds([d.i]); } catch {}
    if (t) { playFrom([t], 0); return; }
    lastQ = `${d.a} ${d.t}`.trim(); show('search'); return; // não achou pelo código: procura pelo nome
  }
  visit('link:' + raw, () => openLink(raw)); // o Voltar sai da playlist compartilhada para onde se estava
  const seq = pageWait('album');
  let tracks = []; try { tracks = await tracksByIds(d.t); } catch {}
  if (seq !== pageSeq) return;
  const save = btnX('plus', T('saveAsPl'), () => { const np = newPlaylist(d.n); addTracks(np, tracks); toast(T('addedTo', d.n)); });
  const total = tracks.reduce((x, t) => x + (t.duration || 0), 0);
  $('top').replaceChildren(pageHead(tracks.find(t => t.cover)?.cover || '', false, T('sharedPl'), d.n, [[nMus(tracks.length), total ? fmtLong(total) : ''].filter(Boolean).join(' · ')], tracks, [save]));
  renderRows(tracks, null);
}
window.ghm?.onOpenLink?.(u => openLink(u));
if (GHN?.takeLink) setTimeout(async () => { await nativeOn(GHN, 'link', d => d?.url && openLink(d.url)); try { const r = await GHN.takeLink(); if (r?.url) openLink(r.url); } catch {} }, 1200);
function rwBanner() {
  const Y = new Date().getFullYear(), ready = rwYears(), now = ready.includes(Y), box = el('div');
  const b = el('button', 'hrw' + (now ? '' : ' soon')); b.innerHTML = '<i></i><i></i><i></i>';
  if (now) {
    const g = el('span', 'go'); g.innerHTML = ic('play');
    b.append(el('span', 'kicker', T('rwHi')), el('h2', null, T('rwTitle', Y)), el('p', null, T('rwLive')), g);
    b.setAttribute('aria-label', T('rwTitle', Y) + ' · ' + T('rwOpen')); b.onclick = () => openRw(Y);
  } else {
    const days = Math.max(1, Math.ceil((rwOpenAt(Y) - Date.now()) / 864e5));
    b.append(el('span', 'kicker', T('rwTitle', Y)), el('h2', null, T('rwSoon', Y, days)), el('p', null, T('rwSoonB')));
    b.disabled = true;
  }
  box.append(b);
  const old = ready.filter(y => y !== Y);
  if (old.length) { const o = el('div', 'hold'); o.append(el('span', 'kicker', T('rwPast'))); for (const y of old) { const p = el('button', 'pill', T('rwTitle', y)); p.onclick = () => openRw(y); o.append(p); } box.append(o); }
  return box;
}
let homeSeq = 0;
function showHome() {
  const seq = ++homeSeq, title = $('title');
  title.replaceChildren(T('djG' + period(new Date().getHours())) + (profFirst() ? ', ' + profFirst() : ''), el('em', null, '.'));
  if (set.dj) { const m = el('button', 'btn hot'); m.innerHTML = ic('spark'); m.append(T('djMix')); m.onclick = () => djSet('mix'); $('bar').append(m); }
  $('bar').append(recButton());
  const wrap = el('div', 'home');
  const c = el('section', 'hcount'), big = el('div', 'hbig'), sub = el('div', 'hsub'); big.id = 'hbig'; sub.id = 'hsub';
  c.append(el('span', 'kicker', T('hTime')), big, sub);
  const newbie = !djProfile().top.length;
  if (newbie) wrap.append(tasteCard()); // usuário novo: primeiro descobrir o gosto, nada de sugerir artista pronto
  { const list = badgeList(), got = `${list.filter(x => x.got).length}/${list.length}`;
    const mk = (cls, icon, short, label, fn) => { const x = el('button', cls); x.type = 'button'; x.innerHTML = ic(icon); x.append(el('b', null, short)); x.setAttribute('aria-label', label); x.title = label; x.onclick = fn; return x; };
    const btns = el('div', 'hbtns');
    btns.append(mk('bdbtn', 'trophy', got, `${T('bdTitle')} · ${got}`, openBadges), mk('qzbtn', 'quiz', T('shQuiz'), T('qzTitle'), openQuiz),
      mk('ftbtn', 'hourglass', T('shTime'), T('ftTitle'), openFt), mk('fcbtn', 'focus', focus ? fcLeft() : T('shFocus'), T('fcTitle'), openFocus),
      mk('snbtn', 'moon', T('shNight'), T('snTitle'), openNight), mk('wkbtn', 'alarm', alarmShort(alarmCfg()), T('alMenu'), openAlarm));
    c.append(btns); }
  wrap.append(c, rwBanner());
  if (set.hRecent) { const r = recentTracks(); if (r.length) { const s = hSection('hRecent', null, scroller(set.shell === 'gallery' && r.length < 12 ? uniqBy([...r, ...topPlayed(), ...libTracks()], sameKey).slice(0, 12) : r)); // Galeria: completa a parede com o que é seu
     s.classList.add('posters'); { const h = s.querySelector('.hscroll'); h.dataset.w = [12, 9, 6, 3].find(n => h.childElementCount >= n) || 1; } // quantas capas fecham a parede sem buraco
     wrap.append(s); } }
  if (!newbie) { wrap.append(homeCards()); const m = madeTiles(), pl = plTiles(); if (m.length) wrap.append(shelf('svMade', tileRow(m))); if (pl.length) wrap.append(hSection('navPlaylists', ['hAll', () => show('playlists')], tileRow(pl))); }
  if (set.hArtists && newbie) { // com gosto conhecido, os artistas aparecem no cartão ao lado das mais ouvidas
    let arts = yearArtists(new Date().getFullYear()).slice(0, 10);
    if (arts.length < 4) arts = [...arts, ...djProfile().top.filter(n => !arts.some(a => a[0] === n)).slice(0, 8 - arts.length).map(n => [n, 0])];
    if (arts.length) {
      const ch = el('div', 'chips2');
      for (const [name, secs] of arts) {
        const b = el('button', 'achip'), av = el('span', 'av'), t = artistTrack(name), cv = t && coverOf(t);
        const ini = () => { av.replaceChildren(name[0]?.toUpperCase() || '♪'); av.style.background = `hsl(${hue(name)} 55% 45%)`; };
        if (cv) { const i = new Image(); i.alt = ''; i.loading = 'lazy'; i.onerror = ini; i.src = cv; av.append(i); } else ini();
        const tx = el('span'); tx.append(el('b', null, name)); if (secs) tx.append(el('small', null, fmtListen(secs)));
        b.append(avatarPic(av, name), tx); b.onclick = () => openArtistNamed(name); ch.append(b);
      }
      wrap.append(hSection('hArtists', null, ch));
    }
  }
  if (set.hNew && !newbie) { const s3 = hSection('hNew', null, el('div')); s3.hidden = true; s3.classList.add('hnew'); wrap.insertBefore(s3, wrap.children[2] || null); homeNew().then(list => { if (seq === homeSeq && list.length) { s3.lastChild.replaceWith(albumRow(list)); s3.hidden = false; } }).catch(() => {}); }
  if (set.hAlbums && !newbie) { const s2 = hSection('hAlbums', null, el('div')); s2.hidden = true; wrap.append(s2); homeAlbums().then(list => { if (seq === homeSeq && list.length) { s2.lastChild.replaceWith(albumRow(list)); s2.hidden = false; } }); }
  if (set.hTrend) wrap.append(hSection('hTrend', ['hAll', () => show('trend')], el('div')));
  $('top').replaceChildren(wrap);
  paintCount(true);
  if (!set.hTrend) { $('list').replaceChildren(); shown = []; return; }
  $('list').className = 'grid'; $('list').innerHTML = `<p class="msg">${T('loading')}</p>`;
  audius('/tracks/trending').then(ts => seq === homeSeq && view === 'home' && render(ts.slice(0, 12), T('noTrend')))
    .catch(() => { if (seq === homeSeq && view === 'home') $('list').innerHTML = `<p class="msg">${T('offlineNet')}</p>`; });
}

