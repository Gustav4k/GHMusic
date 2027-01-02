// ---------- Prateleiras: o que enche as telas e janelas com a música da própria pessoa ----------
// Tudo sai do que já está no aparelho (tempo ouvido, favoritas, playlists, tocadas há pouco); só gêneros e "Para baixar" buscam no Audius.
const sameKey = t => simTitle(t.title) + '|' + norm(firstArtist(t.artist));
const libTracks = () => uniqBy([...favs, ...playlists.flatMap(p => p.tracks)], sameKey);
const sumTime = list => list.reduce((s, t) => s + (t.duration || 0), 0);
const nTime = list => [nMus(list.length), sumTime(list) ? fmtLong(sumTime(list)) : ''].filter(Boolean).join(' · ');
function topPlayed(n = 30) { // mais ouvidas: este ano e, se for pouco, também os anteriores
  const out = [];
  for (const Y of Object.keys(stats.y).sort().reverse()) {
    out.push(...Object.values(stats.y[Y].k).filter(k => !k.t.partial && k.s >= 30).sort((a, b) => b.s - a.s).map(k => k.t));
    if (out.length >= n) break;
  }
  return uniqBy(out, sameKey).slice(0, n);
}
function weekDays(now = new Date()) { // últimos 7 dias, hoje por último
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i); return { d, s: stats.y[d.getFullYear()]?.d[dayKey(d)] || 0 }; });
}
console.assert(weekDays(new Date(2027, 0, 2)).map(x => dayKey(x.d)).join() === '1227,1228,1229,1230,1231,0101,0102', 'weekDays');
// Listas prontas: [{ id, name, tracks }], só as que têm pelo menos 3 músicas
function madeLists() {
  const lib = libTracks(), by = new Map();
  for (const t of lib) { const a = firstArtist(t.artist); if (a && a !== T('localArtist')) by.set(a, [...(by.get(a) || []), t]); }
  const arts = [...by].filter(([, l]) => l.length >= 3).sort((a, b) => b[1].length - a[1].length).slice(0, 8);
  return [{ id: 'top', name: T('svTop'), tracks: topPlayed() }, { id: 'recent', name: T('hRecent'), tracks: uniqBy(recent, sameKey) }, { id: 'favs', name: T('navFavs'), tracks: favs },
    { id: 'all', name: T('svAll'), tracks: lib }, ...arts.map(([a, l]) => ({ id: 'a:' + a, name: T('svOnly', a), tracks: l }))].filter(m => m.tracks.length >= 3);
}
function openMade(id) {
  const m = madeLists().find(x => x.id === id);
  if (!m) return show('playlists');
  visit('made:' + id, () => openMade(id)); pageWait('album');
  $('srchbtn').setAttribute('aria-pressed', false); document.querySelector('nav [data-view=playlists]').setAttribute('aria-current', true);
  const h = pageHead(coverOf(m.tracks.find(t => coverOf(t)) || {}), false, T('svMade'), m.name, [nTime(m.tracks)], m.tracks,
    [btnX('plus', T('saveAsPl'), () => { addTracks(newPlaylist(m.name), m.tracks); toast(T('addedTo', m.name)); })]);
  const b = h.querySelector('.back'); b.lastChild.textContent = T('navPlaylists'); b.onclick = () => backTo('playlists');
  $('top').replaceChildren(h); renderRows(m.tracks, null);
}

// ---- peças ----
function mosaic(tracks) { // até 4 capas diferentes; com menos de 4, uma só
  const box = el('span', 'mosaic'), with_ = uniqBy(tracks.filter(coverOf), coverOf), n = with_.length >= 4 ? 4 : 1;
  for (const t of (with_.length ? with_ : tracks).slice(0, n)) { const a = el('span', 'art'); fillArt(a, t); box.append(a); }
  box.classList.toggle('one', n === 1); return box;
}
function tileRow(items) { // [{ name, tracks, open }]
  const s = el('div', 'hscroll tiles');
  for (const m of items) { const b = el('button', 'mini'); b.append(mosaic(m.tracks), el('div', 't', m.name), el('div', 'a', nMus(m.tracks.length))); b.onclick = m.open; s.append(b); }
  return s;
}
function trackLine(t, sub) { const r = el('span', 'tline'), a = el('span', 'art'), x = el('span'); fillArt(a, t); x.append(el('b', null, t.title), el('small', null, sub || t.artist)); r.append(a, x); return r; }
function miniList(list, n = 5) {
  const box = el('div', 'mlist');
  list.slice(0, n).forEach((t, i) => { const b = el('button'); b.append(trackLine(t), el('time', null, fmt(t.duration))); b.setAttribute('aria-label', T('playX', t.title, t.artist)); b.onclick = () => playFrom(list, i); box.append(b); });
  return box;
}
function artistDots(names, fn) {
  const box = el('div', 'dots');
  for (const n of names) {
    const t = artistTrack(n), b = el('button'), av = avatar(n, t && coverOf(t));
    b.append(avatarPic(av, n), el('small', null, n)); b.title = n; b.onclick = () => fn(n); box.append(b);
  }
  return box;
}
function weekChart() {
  const days = weekDays(), max = Math.max(60, ...days.map(x => x.s)), tot = days.reduce((s, x) => s + x.s, 0), box = el('div', 'week'), bars = el('div', 'wbars');
  for (const { d, s } of days) {
    const c = el('span'), i = el('i'); i.style.height = Math.max(4, s / max * 100) + '%'; if (!s) i.className = 'zero';
    c.title = `${d.toLocaleDateString(locale(), { weekday: 'long' })}: ${fmtListen(s)}`;
    c.append(i, el('small', null, d.toLocaleDateString(locale(), { weekday: 'narrow' }))); bars.append(c);
  }
  box.append(el('b', null, fmtListen(tot)), el('small', null, T('svWeek')), bars);
  box.setAttribute('role', 'img'); box.setAttribute('aria-label', `${T('svWeek')}: ${fmtListen(tot)}`);
  return box;
}
function hCard(title, content, more) { const c = el('section', 'hcard'), h = el('h3', null, title); if (more) { const b = el('button', null, T('hAll')); b.onclick = more; h.append(b); } c.append(h, content); return c; }
const plTiles = (list = playlists) => list.filter(p => p.tracks.length).map(p => ({ name: p.name, tracks: p.tracks, open: () => showPlaylist(p) }));
const madeTiles = () => madeLists().map(m => ({ ...m, open: () => m.id === 'favs' ? show('favs') : openMade(m.id) }));

// ---- gêneros (catálogo do Audius) ----
const GENRES = [['Rock', 8], ['Pop', 330], ['Electronic', 200, 'svElec'], ['Hip-Hop/Rap', 28], ['R&B/Soul', 285], ['Jazz', 42], ['Classical', 35, 'svClass'], ['Lo-Fi', 165], ['House', 190], ['Metal', 0], ['Ambient', 180], ['Folk', 95]];
function goGenre(g) { show('trend'); genreMark(g); load('/tracks/trending' + (g ? '?genre=' + encodeURIComponent(g) : ''), 'noTrend'); }
const genreMark = g => document.querySelectorAll('.gchips button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === g));
function genreChips() {
  const s = el('div', 'gchips');
  for (const [g, , k] of [['', 0, 'svAny'], ...GENRES]) { const b = el('button', null, k ? T(k) : g); b.dataset.g = g; b.setAttribute('aria-pressed', !g); b.onclick = () => { genreMark(g); load('/tracks/trending' + (g ? '?genre=' + encodeURIComponent(g) : ''), 'noTrend'); }; s.append(b); }
  return s;
}
function genreTiles() {
  const s = el('div', 'gtiles');
  for (const [g, h, k] of GENRES) { const b = el('button', null, k ? T(k) : g); b.style.setProperty('--h', h); b.onclick = () => goGenre(g); s.append(b); }
  return s;
}

// ---- o que cada tela mostra embaixo da lista ----
const shelf = (k, content) => hSection(k, null, content);
function shelvesFor(v) {
  const arts = djProfile().top.slice(0, 10), made = madeTiles(), rec = uniqBy(recent, sameKey).slice(0, 14), out = [];
  const add = (ok, ...a) => ok && out.push(shelf(...a));
  if (v === 'playlists') { add(made.length, 'svMade', tileRow(made)); add(arts.length, 'hArtists', artistDots(arts, openArtistNamed)); add(rec.length, 'hRecent', scroller(rec)); add(true, 'svGenres', genreTiles()); }
  if (v === 'favs') { add(made.length > 1, 'svMade', tileRow(made.filter(m => m.id !== 'favs'))); add(arts.length, 'hArtists', artistDots(arts, openArtistNamed)); add(rec.length, 'hRecent', scroller(rec)); }
  if (v === 'search') { add(rec.length, 'hRecent', scroller(rec)); add(true, 'svGenres', genreTiles()); add(arts.length, 'hArtists', artistDots(arts, openArtistNamed)); add(made.length, 'svMade', tileRow(made)); }
  if (v === 'pl' || v === 'folder') add(made.length, 'svMade', tileRow(made));
  if (v === 'offline' || v === 'local') {
    const get = shelf('svGet', el('div')); get.hidden = true; out.push(get);
    audius('/tracks/trending').then(l => { l = l.filter(t => t.download && !isOff(t)).slice(0, 14); if (l.length && get.isConnected) { get.lastChild.replaceWith(scroller(l)); get.hidden = false; } }).catch(() => {});
    add(made.length, 'svMade', tileRow(made)); add(rec.length, 'hRecent', scroller(rec));
  }
  return out;
}
// Resumo no alto de Favoritas, Baixadas e No aparelho: capas, quantas são, quanto dura e tocar tudo
function listHead(list) {
  const h = el('section', 'lhead'), x = el('div'), bt = el('div', 'plbtns');
  const play = btnX('play', T('svPlayAll'), () => playAll(list, false)); play.classList.add('hot');
  bt.append(play, btnX('shuffle', T('shuffle'), () => playAll(list, true)));
  x.append(el('b', null, nTime(list)), el('small', null, uniqBy(list.map(t => ({ n: firstArtist(t.artist) })), a => a.n).slice(0, 4).map(a => a.n).join(', ')), bt);
  h.append(mosaic(list), x); return h;
}
// Home: três cartões lado a lado
function homeCards() {
  const box = el('div', 'hcards'), top = topPlayed(), arts = djProfile().top.slice(0, 8), nextUp = queue.slice(idx + 1, idx + 6), lib = top.length >= 3 ? top : libTracks();
  if (lib.length) box.append(hCard(T(top.length >= 3 ? 'svTop' : 'svAll'), miniList(lib), lib.length >= 3 ? () => openMade(top.length >= 3 ? 'top' : 'all') : null));
  if (set.hArtists && arts.length) box.append(hCard(T('hArtists'), artistDots(arts, openArtistNamed)));
  const week = hCard(T('svWeekT'), weekChart());
  if (nextUp.length) { const l = el('div', 'mlist'); nextUp.slice(0, 2).forEach((t, i) => { const b = el('button'); b.append(trackLine(t), el('time', null, fmt(t.duration))); b.onclick = () => start(idx + 1 + i, true); l.append(b); }); week.append(el('h3', null, T('svNext')), l); }
  box.append(week); return box;
}

// ---- DJ: o que toca agora, o que vem e rádio dos seus artistas ----
function djMore() {
  const box = $('djmore'), t = queue[idx], arts = djProfile().top.slice(0, 8), kids = [];
  if (t) { const nx = queue.slice(idx + 1, idx + 4); kids.push(el('h3', null, T('nowPlaying')), trackLine(t)); if (nx.length) { const l = el('div', 'mlist'); nx.forEach((n, i) => { const b = el('button'); b.append(trackLine(n), el('time', null, fmt(n.duration))); b.onclick = () => start(queue.indexOf(n), true); l.append(b); }); kids.push(el('h3', null, T('svNext')), l); } }
  if (arts.length) kids.push(el('h3', null, T('svRadio')), artistDots(arts, artistRadio));
  box.replaceChildren(...kids);
}
// ---- janelas que pedem "qual música": mostram as capas do que foi escolhido ----
const srcTracks = v => v === 'all' ? libTracks() : v === '' ? queue : alarmSources().find(s => s.id === v)?.tracks || [];
function peek(btn) {
  let p = btn._peek;
  if (!p) { p = btn._peek = el('div', 'peek'); btn.closest('.alrow').after(p); }
  const list = srcTracks(btn.value), c = uniqBy(list.filter(coverOf), coverOf).slice(0, 6);
  p.hidden = !list.length; if (!list.length) return p.replaceChildren();
  const arts = el('div'); for (const t of c.length ? c : list.slice(0, 6)) { const a = el('span', 'art'); fillArt(a, t); arts.append(a); }
  p.replaceChildren(arts, el('small', null, nTime(list)));
}
function coverFan(tracks) { const f = el('div', 'fan'); for (const t of shuffleArr(uniqBy(tracks.filter(coverOf), coverOf)).slice(0, 5)) { const a = el('span', 'art'); fillArt(a, t); f.append(a); } return f; }
for (const id of ['alsrc', 'ftsrc', 'fcsrc', 'snsrc']) $(id).thumbs = srcTracks;
