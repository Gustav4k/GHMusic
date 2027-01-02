// ---------- Desenho ----------
function setTitle(k) { $('title').innerHTML = T(k); }
const coverIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { coverIO.unobserve(e.target); e.target._load?.(); } }), { rootMargin: '400px' });
let coverBusy = 0; const coverWait = [];
const coverSlot = () => coverBusy < 6 ? (coverBusy++, Promise.resolve()) : new Promise(r => coverWait.push(r));
const coverDone = () => { const n = coverWait.shift(); n ? n() : coverBusy--; };
function fillArt(box, t) {
  const ph = () => { const p = el('span', 'ph', (t.title || t.name || '♪')[0]?.toUpperCase()); p.style.background = `hsl(${hue(t.title || t.name || '')} 55% 45%)`; return p; };
  const img = src => { const i = new Image(); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = src; i.onerror = () => i.replaceWith(ph()); return i; };
  const cover = t.tracks ? plCover(t) : coverOf(t);
  box.prepend(cover ? img(cover) : ph());
  if (!cover && t.id?.startsWith?.('sp_')) {
    box._load = async () => {
      await coverSlot();
      try { t.cover = await spotifyCover(t); if (t.cover) { box.firstChild.replaceWith(img(t.cover)); syncCover(t); saveSoon(); if (queue[idx]?.id === t.id) paintNow(); } } catch {}
      coverDone();
    };
    coverIO.observe(box);
  }
}
// A mesma música pode estar em várias listas: espalha a capa encontrada.
function syncCover(t) { for (const p of playlists) for (const x of p.tracks) if (x.id === t.id && !x.cover) x.cover = t.cover; for (const x of favs) if (x.id === t.id && !x.cover) x.cover = t.cover; }

// "COMPLETA" só quando o app já achou a música inteira; ainda não procurada mostra a duração, sem prometer nada
const badge = t => {
  if (isOff(t)) return T('badgeOff') + ' ✓';
  if (!t.preview) return fmt(t.duration);
  if ((t.id.startsWith('sc_') && !t.snip) || (ytKey && ytCache[t.id]?.length)) return T('badgeFull');
  return ytKey && !ytCache[t.id] ? fmt(t.duration) : T(t.src || t.snip ? 'badgePrev' : 'badgeNoPrev');
};
const isFav = t => favs.some(f => f.id === t.id);
function favBtn(b, t, after) {
  const paint = () => { b.innerHTML = ic(isFav(t) ? 'heartF' : 'heart'); b.setAttribute('aria-pressed', isFav(t)); b.setAttribute('aria-label', T('fav')); };
  b.onclick = () => { favs = isFav(t) ? favs.filter(f => f.id !== t.id) : [...favs, t]; saveFavs(); view === 'favs' ? show('favs') : paint(); after?.(); syncFavViews(t); };
  b.hidden = !!t.local; // arquivos do aparelho não entram nas favoritas
  b._paint = paint; paint();
}
// Coração da barra do player e da lista mostram o mesmo estado.
$('nadd').onclick = $('npadd').onclick = () => openAddTo(follow?.t || queue[idx]);
function syncFavViews(t) { document.querySelectorAll('.fav, #nfav').forEach(b => b._t?.id === t.id && b._paint?.()); if (queue[idx]?.id === t.id) widgetPush(); }
function playFrom(list, i) { if (!(i >= 0 && i < list.length)) return; queue = list.slice(); qFrom = qSource(); qStop = false; start(i, true); } // índice fora da lista tocaria a última música (start dá a volta)
let qStop = false; // fila limpa: quando a música atual acabar, para (não volta para as que já tocaram)
// ---------- Fila (painel como no Spotify) ----------
let qpTab = 'q', qFrom = '';
let recent = (() => { try { const r = JSON.parse(localStorage.getItem('ghm-recent') || '[]'); return Array.isArray(r) ? r.filter(t => t && typeof t.id === 'string') : []; } catch { return []; } })();
// de onde veio a fila: nome da playlist/álbum/artista, a busca ou a aba
const qSource = () => view === 'search' ? (lastQ ? `“${lastQ}”` : T('navSearch'))
  : ['pl', 'album', 'artist'].includes(view) ? (document.querySelector('main .plhead h1')?.textContent || '').trim()
  : T({ home: 'navStart', trend: 'navHome', playlists: 'navPlaylists', offline: 'navOffline', local: 'navLocal', favs: 'navFavs' }[view] || 'navStart');
function qpRecent(t) {
  recent = [t, ...recent.filter(x => x.id !== t.id)].slice(0, 50);
  try { localStorage.setItem('ghm-recent', JSON.stringify(recent)); } catch {}
}
function qpRow(t, play, on, remove) {
  const r = el('div', 'qprow' + (on ? ' on' : '') + (remove ? ' rm' : '') + (qpFresh.has(t.id) && !on ? ' fresh' : ''));
  r.innerHTML = `<button class="qpplay"><span class="qpart"><span class="art"></span><span class="qpgo">${ic(on && !isPaused() ? 'pause' : 'play')}</span></span><span class="qpt"><b></b><small></small></span></button>${remove ? `<button class="ib qprm">${ic('close')}</button>` : ''}<button class="ib qpmore">${ic('more')}</button>`;
  if (remove) { const x = r.querySelector('.qprm'); x.setAttribute('aria-label', T('qpRemove')); x.title = T('qpRemove'); x.onclick = () => { remove(); toast(T('qpRemoved', t.title)); if (set.anim === 'off') return qpPaint(); r.classList.add('leaving'); setTimeout(qpPaint, 260); }; } // sai deslizando e a lista fecha o espaço
  r.querySelector('b').textContent = t.title; r.querySelector('small').textContent = t.artist;
  fillArt(r.querySelector('.art'), t);
  const pb = r.querySelector('.qpplay'); pb.setAttribute('aria-label', T('playX', t.title, t.artist)); pb.onclick = play;
  const mb = r.querySelector('.qpmore'); mb.setAttribute('aria-label', T('moreOpts')); mb.onclick = () => openAddTo(t);
  return r;
}
let qpMoves = 0; // muda a cada troca de ordem (o Android guarda a fila de novo)
// nova ordem da parte mostrada; se a fila mudou enquanto a pessoa arrastava, não mexe
function qpReorder(arr, from, was, now) {
  if (was.length !== now.length || was.some((t, k) => arr[from + k] !== t)) return false;
  arr.splice(from, now.length, ...now); return true;
}
console.assert((a => qpReorder(a, 1, ['b', 'c'], ['c', 'b']) && a.join('') === 'acbd' && !qpReorder(a, 1, ['b', 'c'], ['c', 'b']))(['a', 'b', 'c', 'd']), 'qpReorder');
function qpPaint() {
  nowPaint();
  const p = $('qp'); if (!p || p.hidden || p.querySelector('.lifted')) return; // arrastando: redesenha ao soltar
  $('qptq').setAttribute('aria-selected', qpTab === 'q'); $('qptr').setAttribute('aria-selected', qpTab === 'r');
  const out = [], more = [], h = txt => el('h3', null, txt), cur = queue[idx];
  // parte da fila que dá para reordenar; save recebe a ordem de antes e a nova
  const sortable = (tracks, rows, save) => {
    const w = el('div', 'qplist');
    rows.forEach((r, k) => { r._t = tracks[k]; const g = el('button', 'qpgrip'); g.innerHTML = ic('grip'); g.setAttribute('aria-label', T('plMove', r._t.title)); g.title = T('plMove', r._t.title); r.prepend(g);
      rowDrag(g, r, w, () => { const now = [...w.children].map(x => x._t); if (save(tracks, now)) { tracks = now; qpMoves++; nowPaint(); } else qpPaint(); }, $('qpbody')); });
    w.append(...rows.slice(0, 24)); if (rows.length > 24) more.push([w, rows.slice(24)]);
    return w;
  };
  if (qpTab === 'q') {
    if (cur) {
      out.push(h(T('qpNow')), qpRow(cur, () => { toggle(); setTimeout(qpPaint, 80); }, true));
      // cada música da fila tem o X para tirar; "Limpar" esvazia a parte toda (a que está tocando continua)
      const head = (txt, clear) => { const d = el('div', 'qpsec'); d.append(h(txt)); const b = el('button', 'qpclear', T('qpClear')); b.onclick = () => { clear(); toast(T('qpCleared')); qpPaint(); }; d.append(b); return d; };
      if (upNext.length) out.push(head(T('qpNext'), () => { upNext = []; }), sortable([...upNext], upNext.map((t, j) => qpRow(t, () => { const u = upNext.indexOf(t); if (u < 0) return qpPaint(); upNext.splice(u, 1); queue.splice(idx + 1, 0, t); start(idx + 1, true); }, false, () => upNext.splice(upNext.indexOf(t), 1))), (was, now) => was.length === upNext.length && qpReorder(upNext, 0, was, now)));
      const rest = queue.slice(idx + 1, idx + 201), at = idx;
      if (rest.length) out.push(head(qFrom ? T('qpFrom', qFrom) : T('qpLater'), () => { queue = [queue[idx]]; idx = 0; qStop = true; }), sortable(rest, rest.map((t, j) => qpRow(t, () => { const k = queue.indexOf(t, idx + 1); if (k < 0) return qpPaint(); start(k, true); }, false, () => { const k = queue.indexOf(t, idx + 1); if (k > idx) queue.splice(k, 1); if (idx >= queue.length - 1) qStop = true; })), (was, now) => {
        if (idx !== at || !qpReorder(queue, at + 1, was, now)) return false;
        if (shuffle) { setShuffle(false); toast(T('qpShufOff')); } // no aleatório a ordem escolhida não valeria
        return true;
      }));
    }
    if (out.length < 3) out.push(el('p', 'qpempty', T('queueEmpty')));
  } else {
    if (recent.length) out.push(...recent.map(t => qpRow(t, () => { if (idx < 0) { queue = [t]; start(0, true); } else { queue.splice(idx + 1, 0, t); start(idx + 1, true); } }, t.id === cur?.id)));
    else out.push(el('p', 'qpempty', T('qpNoRecent')));
  }
  // primeiro só o que cabe na tela; o resto entra quando a animação de abrir já terminou (quadros leves = 60 fps)
  const seq = ++qpSeq, first = out.slice(0, 24), later = out.slice(24);
  $('qpbody').replaceChildren(...first);
  if (later.length || more.length) setTimeout(() => { if (seq === qpSeq) { $('qpbody').append(...later); more.forEach(([w, r]) => w.append(...r)); } }, 360);
}
let qpSeq = 0;
let qpTimer = 0;
// o painel termina logo acima da barra do player (a altura muda com o estilo da barra)
function qpFit() { if (footSide()) return $('qp').style.setProperty('--qpb', '16px'); const f = document.querySelector('footer').getBoundingClientRect(); $('qp').style.setProperty('--qpb', Math.max(16, Math.round(innerHeight - f.top + 12)) + 'px'); }
addEventListener('resize', () => { if (!$('qp').hidden) qpFit(); });
function qpOpen(on = $('qp').hidden, fromHistory) {
  const p = $('qp'); clearTimeout(qpTimer); if (on) qpFit();
  if (on && p.hidden && !history.state?.qp) history.pushState({ qp: 1 }, ''); // botão voltar do Android fecha a fila
  if (!on && !p.hidden && !fromHistory && history.state?.qp) history.back();
  if (on) { p.hidden = false; qpPaint(); void p.offsetWidth; p.classList.add('show'); } // reflow: a transição começa já, sem esperar quadro
  else { p.classList.remove('show'); qpTimer = setTimeout(() => { p.hidden = true; }, 320); }
  document.querySelectorAll('.qbtn').forEach(b => b.setAttribute('aria-pressed', on));
  document.body.classList.toggle('qpon', on);
}
document.querySelectorAll('.qbtn').forEach(b => b.onclick = () => qpOpen());
$('qpx').onclick = () => qpOpen(false);
$('qptq').onclick = () => { qpTab = 'q'; qpPaint(); }; $('qptr').onclick = () => { qpTab = 'r'; qpPaint(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('qp').hidden && !document.querySelector('dialog[open]')) qpOpen(false); });

function render(tracks, empty) {
  shown = tracks; tracks.forEach(edApply);
  const list = $('list'); list.className = 'grid';
  if (!tracks.length) { list.innerHTML = `<p class="msg">${empty}</p>`; return; }
  list.replaceChildren(...tracks.map((t, i) => {
    const card = el('div', 'card' + (queue[idx]?.id === t.id ? ' on' : '') + (isBlocked(t) ? ' blk' : '')); if (i < 20) card.style.setProperty('--i', i);
    card.setAttribute('role', 'listitem');
    card.dataset.swipe = T('swipeQueue');
    card.innerHTML = `<button class="art"><span class="go" aria-hidden="true">${ic('play')}</span></button><button class="fav"></button>
      <button class="qadd">${ic('addc')}</button>
      <div class="num"><span>${String(i + 1).padStart(2, '0')}</span><span></span></div><div class="t"></div><div class="a"></div><div class="links"></div>`;
    const qadd = card.querySelector('.qadd'); qadd.setAttribute('aria-label', T('addTo')); qadd.title = T('addTo');
    const links = card.querySelector('.links');
    if (t.preview && !ytKey) { const b = el('button', 'addkey', T('enableFull')); b.onclick = openFull; links.append(b); }
    if (canOffline(t)) links.append(offlineBtn(t));
    if (t.local) { const b = el('button', 'addkey'); b.innerHTML = ic('addc') + T('addToPl'); b.onclick = () => openAddTo(t); links.append(b); }
    if (t.download) { const a = el('a', 'addkey', T('saveFile')); a.href = t.download; a.target = '_blank'; a.rel = 'noopener'; links.append(a); }
    const art = card.querySelector('.art');
    fillArt(art, t);
    art.setAttribute('aria-label', T('playX', t.title, t.artist));
    art.onclick = () => playFrom(tracks, tracks.indexOf(t));
    qadd.onclick = () => openAddTo(t);
    card.querySelector('.t').textContent = t.title;
    card.querySelector('.a').textContent = t.artist;
    paintDl(card, t);
    const fb = card.querySelector('.fav'); fb._t = t; favBtn(fb, t);
    swipeToQueue(card, t);
    return card;
  }));
}

function renderRows(tracks, p, full, none) {
  shown = tracks; tracks.forEach(edApply);
  const list = $('list'); list.className = 'rows';
  if (!tracks.length) { list.innerHTML = `<p class="msg">${none || T('plEmpty')}</p>`; return; }
  const head = el('div', 'rhead'); head.innerHTML = `<span style="text-align:right">#</span><span>${T('titleCol')}</span><span>${ic('clock')}</span><span></span><span></span>`;
  list.replaceChildren(head, ...tracks.map((t, i) => {
    const row = el('div', 'row' + (queue[idx]?.id === t.id ? ' on' : '') + (isBlocked(t) ? ' blk' : '')); if (i < 20) row.style.setProperty('--i', i);
    row.setAttribute('role', 'listitem');
    row.dataset.swipe = T('swipeQueue');
    row.innerHTML = `<span class="n">${(full ? full.indexOf(t) : i) + 1}</span><button class="rplay"><span class="art"></span><span style="min-width:0"><div class="t"></div><div class="a"></div></span></button><span class="d"></span><button class="fav"></button><button class="more">${ic('more')}</button>`;
    row.querySelector('.t').textContent = t.title;
    row.querySelector('.a').textContent = t.artist + (t.preview && !ytKey && !t.src ? ' · ' + T('noPreview') : '');
    paintDl(row, t);
    row.querySelector('.d').textContent = fmt(t.duration);
    fillArt(row.querySelector('.art'), t);
    const play = row.querySelector('.rplay');
    play.setAttribute('aria-label', T('playX', t.title, t.artist));
    play.onclick = () => { const k = (full || tracks).indexOf(t); if (k >= 0) playFrom(full || tracks, k); else playFrom([t], 0); };
    const fb = row.querySelector('.fav'); fb._t = t; favBtn(fb, t);
    const more = row.querySelector('.more'); more.setAttribute('aria-label', T('moreOpts')); more.onclick = () => openAddTo(t, p);
    swipeToQueue(row, t);
    return row;
  }));
}

// ---------- Diálogos ----------
function askName(title, value = '') {
  return new Promise(res => {
    const d = $('namedlg'); $('namet').textContent = title; $('namein').value = value; d.returnValue = '';
    d.onclose = () => res(d.returnValue === 'ok' && $('namein').value.trim() ? $('namein').value.trim() : null);
    d.showModal(); $('namein').select();
  });
}
// a mesma música, venha de onde vier (Spotify, Deezer, iTunes…): mesmo nome e mesmo artista principal
const isSameTrack = (a, b) => a.id === b.id || (!!a.title && simTitle(a.title) === simTitle(b.title) && norm(firstArtist(a.artist)) === norm(firstArtist(b.artist)));
function openAddTo(t, inPl) {
  if (!t) return;
  $('addtot').textContent = T('add');
  $('addtoname').replaceChildren(trackLine(t, [t.artist, t.duration ? fmt(t.duration) : ''].filter(Boolean).join(' · ')));
  const has = playlists.filter(p => p !== inPl && p.tracks.some(x => isSameTrack(x, t)));
  $('addtoin').hidden = !has.length; $('addtoin').textContent = has.length ? '✓ ' + T('inPls', has.map(p => p.name).join(', ')) : '';
  const item = (icon, label, sub, fn, on) => { const b = el('button', on ? 'on' : null); b.innerHTML = ic(icon); b.append(label); if (sub) b.append(el('span', null, sub)); b.onclick = () => { $('addto').close(); fn(); }; return b; };
  const items = [item('queue', T('playNext'), T('queueSub'), () => addToQueue(t)), item('edit', T('edTrack'), '', () => openEdit(t))];
  if (canFetch() && t.artist && t.artist !== T('localArtist')) items.push(item('radio', T('srTitle'), '', () => songRadio(t)));
  {
    items.push(item('plus', T('newPl'), '', async () => { const n = await askName(T('newPlT')); if (n) { addTracks(newPlaylist(n), [t]); toast(T('addedTo', n)); } }));
    const pls = playlists.filter(p => p !== inPl && !p.localPl).sort((a, b) => has.includes(b) - has.includes(a)); // onde já está, primeiro
    for (const p of pls) {
      if (has.includes(p)) items.push(item('check', p.name, T('inPlTap'), () => { p.tracks = p.tracks.filter(x => !isSameTrack(x, t)); savePls(); toast(T('rmFrom', p.name)); if (view === 'pl' && openPl === p.id) showPlaylist(p); }, true));
      else items.push(item('addc', p.name, nMus(p.tracks.length), () => { const ok = addTracks(p, [t]); toast(ok ? T('addedTo', p.name) : T('alreadyIn', p.name)); if (ok) bumpBtn([$('nadd'), $('npadd')], '✓'); if (view === 'pl' && openPl === p.id) showPlaylist(p); }));
    }
  }
  if (!t.local && ID_RE.test(t.id)) items.push(item('share', T('share'), T('shareSub'), () => shareTrack(t)));
  if (canOffline(t)) items.push(offline.has(t.id) ? item('trash', T('rmDl'), T('freeSpace'), () => removeOffline(t)) : item('dl', T('dlOffline'), '', () => saveOffline(t).catch(() => toast(T('dlErr')))));
  if (t.local) items.push(item('trash', T('rmLocal'), '', () => removeOffline(t)));
  if (inPl) items.push(item('close', T('rmFromPl'), '', () => { inPl.tracks = inPl.tracks.filter(x => x.id !== t.id); savePls(); showPlaylist(inPl); }));
  {
    const sk = blkSong(t), art = firstArtist(t.artist), ak = blkNorm(art);
    const sb = set.blk.some(b => b.k === 't' && b.key === sk), ab = set.blk.some(b => b.k === 'a' && b.key === ak);
    items.push(item(sb ? 'check' : 'ban', T(sb ? 'blkUndoSong' : 'blkSong'), sb ? '' : T('blkSongSub'), () => blkToggle('t', sk, `${t.title} · ${art}`)));
    if (ak) items.push(item(ab ? 'check' : 'ban', T(ab ? 'blkUndoArtist' : 'blkArtist', art), '', () => blkToggle('a', ak, art)));
  }
  $('addtolist').replaceChildren(...items);
  $('addto').showModal();
}
// aviso por cima de tudo (letra em tela cheia, Retrospectiva, janelas): popover entra na camada de cima do navegador
let toastT = 0;
function toast(msg) {
  let t = $('toast');
  if (!t) { t = el('div'); t.id = 'toast'; t.popover = 'manual'; t.setAttribute('role', 'status'); document.body.append(t); }
  clearTimeout(toastT);
  try { t.hidePopover(); } catch {}
  t.textContent = msg;
  try { t.showPopover(); } catch {}
  // com popover o texto fica (o aviso ainda está saindo); WebView antigo não tem popover e só some se esvaziar
  toastT = setTimeout(() => { try { t.hidePopover(); } catch { t.textContent = ''; } }, Math.max(2600, String(msg).length * 70));
}

// ---------- Telas ----------
let loadSeq = 0;
async function load(path, emptyKey) {
  const seq = ++loadSeq, stale = () => seq !== loadSeq || view !== 'trend'; // trocou de gênero ou de tela antes de chegar
  $('list').className = 'grid';
  $('list').innerHTML = `<p class="msg">${T('loading')}</p>`;
  try { const l = await audius(path); if (!stale()) render(l, T(emptyKey)); }
  catch { if (!stale()) $('list').innerHTML = `<p class="msg">${T('offlineNet')}</p>`; }
}
let searchSeq = 0;
let lastQ = '';
async function search(q) {
  lastQ = q;
  $('below').replaceChildren();
  const seq = ++searchSeq; // ignora respostas de buscas antigas que chegam atrasadas
  $('list').className = 'grid';
  $('list').innerHTML = `<p class="msg">${T('searching')}</p>`;
  const enc = encodeURIComponent(q);
  // Fontes: Apple (iTunes), Deezer (só no app; ~120 milhões de músicas) e Audius (artistas independentes, música inteira)
  const dzs = canFetch() ? dzJson(`https://api.deezer.com/search?q=${enc}&limit=40`).then(j => (j.data || []).filter(t => t.readable !== false).map(fromDeezer)) : Promise.resolve([]);
  const [it, au, ar, al, dz] = await Promise.allSettled([
    itunes(`https://itunes.apple.com/search?term=${enc}&media=music&entity=song&limit=50&country=${itCountry()}`),
    audius(`/tracks/search?query=${enc}`), itj(`search?term=${enc}&media=music&entity=musicArtist&limit=8`), itj(`search?term=${enc}&media=music&entity=album&limit=14`), dzs,
  ]);
  if (seq !== searchSeq) return;
  const top = []; // artistas e álbuns aparecem antes das músicas
  const { arts, albums } = searchPicks(q, ar.value || [], al.value || []);
  if (arts.length === 1) tasteAdd(arts[0].artistName, 1); // pesquisou um artista: o DJ anota
  if (arts.length) top.push(hSection('artistsK', null, artistRow(arts)));
  if (albums.length) top.push(hSection('albumsK', null, albumRow(albums)));
  $('top').replaceChildren(...top);
  if (it.status === 'rejected' && au.status === 'rejected' && dz.status === 'rejected' && !top.length) { $('list').innerHTML = `<p class="msg">${T('offlineNet')}</p>`; return; }
  // a mesma música em duas lojas aparece uma vez só (fica a primeira: Apple, depois Deezer)
  const seen = new Set(), key = t => norm(firstArtist(t.artist)) + '|' + simTitle(t.title);
  const store = [...(it.value || []), ...(dz.value || [])].filter(t => { const k = key(t); return !seen.has(k) && seen.add(k); });
  render([...store, ...(au.value || [])], T('noResults'));
}

let enterT = 0;
function pageEnter() { const m = document.querySelector('main'); m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => m.classList.remove('enter'), 2500); }
// parte preenchida das barras (posição/volume) segue o valor
function paintRange(r) { if (r) r.style.setProperty('--fill', ((r.value - (r.min || 0)) / ((r.max || 100) - (r.min || 0)) * 100 || 0) + '%'); }
document.addEventListener('input', e => { if (e.target.type === 'range') paintRange(e.target); });
// abas: a roda do mouse rola para o lado, e a aba aberta fica sempre à vista
function navEdges() { const n = document.querySelector('nav'); if (!n) return; n.classList.toggle('more-l', n.scrollLeft > 2); n.classList.toggle('more-r', n.scrollLeft + n.clientWidth < n.scrollWidth - 2); }
{
  const n = document.querySelector('nav');
  n.addEventListener('wheel', e => { if (n.scrollWidth > n.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { n.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  n.addEventListener('scroll', navEdges, { passive: true }); addEventListener('resize', navEdges);
}
// seta "voltar" das telas: se veio de lá, desfaz (senão o Voltar do celular ficaria indo e vindo)
const backTo = v => navStack.at(-1)?.key === v ? navBack() : show(v);
function show(v) {
  if (!['pl', 'artist', 'album', 'folder'].includes(v)) visit(v, () => show(v)); // essas anotam quem as abre (precisam saber qual)
  view = v; pageEnter();
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.view === ({ pl: 'playlists', folder: 'playlists' }[v] || v)));
  $('srchbtn').setAttribute('aria-pressed', ['search', 'artist', 'album'].includes(v));
  const cur = document.querySelector('nav button[aria-current=true]'); if (cur) { cur.scrollIntoView({ block: 'nearest', inline: 'nearest' }); setTimeout(navEdges, 400); }
  $('head').hidden = ['pl', 'artist', 'album', 'folder'].includes(v); $('top').replaceChildren(); $('below').replaceChildren();
  const bar = $('bar'); bar.innerHTML = '';
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (v === 'home') showHome();
  if (v === 'trend') { setTitle('tHome'); load('/tracks/trending', 'noTrend'); }
  if (v === 'search') {
    setTitle('tSearch');
    bar.innerHTML = `<input type="search" id="q" placeholder="${T('searchPh')}" aria-label="${T('navSearch')}">`;
    let timer;
    bar.append(recButton());
    $('q').oninput = e => { clearTimeout(timer); const q = e.target.value.trim(); timer = setTimeout(() => q && search(q), 350); };
    if (lastQ) { $('q').value = lastQ; search(lastQ); } else { $('q').focus(); render([], T('searchHint')); }
  }
  if (v === 'playlists') showLibrary();
  if (v === 'local') {
    setTitle('tLocal');
    bar.append(filePickers());
    const lp = playlists.find(p => p.localPl);
    if (lp) { const o = el('button', 'btn hot'); o.innerHTML = ic('play') + T('openLocalPl'); o.onclick = () => showPlaylist(lp); bar.append(o); }
    render([...offline.values()].filter(t => t.local), T('localEmpty'));
  }
  if (v === 'offline') {
    setTitle('tOffline');
    const list = [...offline.values()].filter(t => !t.local);
    bar.append(el('span', 'help', T('offSummary', list.length, (offlineBytes() / 1048576).toFixed(0))));
    const all = el('button', 'btn'); all.innerHTML = ic('dl') + T('dlFavs'); all.onclick = () => saveMany(favs); bar.append(all);
    render(list, T('offEmpty'));
  }
  if (v === 'favs') { setTitle('tFavs'); render(favs, T('favsEmpty')); }
  if (v === 'trend') $('top').append(genreChips());
  if (['favs', 'offline', 'local'].includes(v) && shown.length) $('top').append(listHead(shown));
  if (v !== 'search' || !lastQ) $('below').append(...shelvesFor(v));
}

// Campo de colar: link de playlist do Spotify, ou várias músicas copiadas (Ctrl+A, Ctrl+C no Spotify do PC).
function pasteBox(target) {
  const wrap = el('div', 'bar');
  wrap.innerHTML = `<input class="field" type="text" inputmode="url" id="plurl" placeholder="${target ? T('pasteTracks') : T('pastePl')}" aria-label="${T('spotifyLink')}">
    <button class="btn" id="plpaste">${T('paste')}</button><button class="btn hot" id="plgo">${target ? T('addBtn') : T('importBtn')}</button>`;
  const say = m => { const s = $('plstatus') || el('p', 'help'); s.id = 'plstatus'; s.textContent = m; wrap.after(s); };
  const go = async () => {
    const text = $('plurl').value;
    if (!canFetch()) return say(T('needApp'));
    try {
      if (/ghmusic/i.test(text) && /[#?&]d=(z[.])?[A-Za-z0-9_-]{4}/.test(text)) { $('plurl').value = ''; $('plstatus')?.remove(); await openLink(text); return; } // link compartilhado pelo próprio app
      const sc = scLinks(text);
      if (sc.length) { await importSc(sc, target, say); $('plurl').value = ''; $('plstatus')?.remove(); return; }
      const tids = spotifyTrackIds(text);
      if (tids.length) {
        const p = target || newPlaylist(T('imported'));
        const fresh = tids.filter(id => !p.tracks.some(t => t.id === 'sp_' + id));
        const got = await tracksByIds(fresh.map(id => 'sp_' + id), (d, n) => say(T('fetchingTracks', d, n)));
        const n = addTracks(p, got);
        $('plurl').value = ''; showPlaylist(p); toast(T('nAdded', n));
        return;
      }
      say(T('fetchingPl'));
      const id = await resolvePlaylistId(text);
      if (!id) return say(T('badLink'));
      $('plurl').value = ''; showPlaylist(await importPlaylist(id, say));
    } catch { say(T(scLinks(text).length ? 'scErr' : 'spErr')); }
  };
  wrap.querySelector('#plgo').onclick = go;
  wrap.querySelector('#plurl').onkeydown = e => e.key === 'Enter' && go();
  // Botão Colar: lê a área de transferência direto (no PC pelo app; no celular pelo navegador interno, se permitido).
  wrap.querySelector('#plpaste').onclick = async () => {
    try { $('plurl').value = window.ghm ? await window.ghm.readClipboard() : await navigator.clipboard.readText(); go(); }
    catch { $('plurl').focus(); say(T('clipErr')); }
  };
  return wrap;
}

function showLibrary() {
  setTitle('tPlaylists');
  const bar = $('bar'); bar.replaceChildren(pasteBox());
  const nb = el('button', 'btn'); nb.innerHTML = ic('plus') + T('newPlBtn');
  nb.onclick = async () => { const n = await askName(T('newPlT')); if (n) showPlaylist(newPlaylist(n)); };
  bar.firstChild.append(nb);
  if (playlists.some(p => !p.localPl && p.tracks.length)) { const d = el('button', 'btn dpbtn'); d.innerHTML = ic('dup'); d.setAttribute('aria-label', T('dpOpen')); d.title = T('dpOpen'); d.onclick = openDup; bar.firstChild.append(d); }
  shown = [];
  const list = $('list'); list.className = 'grid';
  if (!playlists.length) { list.innerHTML = `<p class="msg">${T('libEmpty')}</p>`; return; }
  // fixadas primeiro, depois as pastas, depois as playlists soltas
  const pinned = playlists.filter(p => p.pin), loose = playlists.filter(p => !p.pin && !p.folder);
  list.replaceChildren(...[...pinned.map(plCard), ...plFolders().map((f, i) => folderCard(f, pinned.length + i)), ...loose.map((p, i) => plCard(p, pinned.length + i))]);
}
const plFolders = () => [...new Set(playlists.map(p => p.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b));
function folderCard(name, i) {
  const inside = playlists.filter(p => p.folder === name);
  const card = el('div', 'card plcard folder'); card.setAttribute('role', 'listitem'); if (i < 20) card.style.setProperty('--i', i);
  card.innerHTML = `<button class="art"><span class="fgrid"></span><span class="fmark">${ic('folder')}</span></button><div class="num"><span></span></div><div class="t"></div><div class="a"></div>`;
  const art = card.querySelector('.art');
  for (const p of inside.slice(0, 4)) { const c = el('span', 'art'); fillArt(c, p); card.querySelector('.fgrid').append(c); }
  art.setAttribute('aria-label', T('openPl', name)); art.onclick = () => showFolder(name);
  card.querySelector('.num span').textContent = T('plFolder');
  card.querySelector('.t').textContent = name;
  card.querySelector('.a').textContent = T('folderN', inside.length);
  card.onclick = e => { if (!e.target.closest('button')) showFolder(name); };
  return card;
}
let openFolder = '';
function showFolder(name) {
  const inside = playlists.filter(p => p.folder === name);
  if (!inside.length) return show('playlists');
  visit('folder:' + name, () => showFolder(name), () => !playlists.some(p => p.folder === name));
  if (view !== 'folder') show('folder');
  openFolder = name;
  const h = el('div', 'folderhead');
  h.innerHTML = `<button class="back">${ic('back')}${T('backPl')}</button><h1></h1><div class="plbtns">
    <button class="btn" data-a="rename">${ic('edit')}${T('rename')}</button><button class="btn" data-a="undo">${ic('close')}${T('folderUndo')}</button></div>`;
  h.querySelector('h1').textContent = name;
  h.querySelector('.back').onclick = () => backTo('playlists');
  h.querySelector('[data-a=rename]').onclick = async () => {
    const n = (await askName(T('folderNewT'), name))?.slice(0, 40);
    if (!n || n === name) return;
    inside.forEach(p => p.folder = n); savePls(); navAt = { key: 'folder:' + n, open: () => showFolder(n), gone: () => !playlists.some(p => p.folder === n) }; showFolder(n);
  };
  h.querySelector('[data-a=undo]').onclick = () => { inside.forEach(p => delete p.folder); savePls(); toast(T('folderRemoved')); backTo('playlists'); };
  $('top').replaceChildren(h);
  const list = $('list'); list.className = 'grid'; shown = [];
  list.replaceChildren(...[...inside.filter(p => p.pin), ...inside.filter(p => !p.pin)].map(plCard));
}
function plFolderMenu(p) {
  $('addtot').textContent = T('plFolder'); $('addtoname').textContent = p.name; $('addtoin').hidden = true;
  const item = (icon, label, fn, on) => { const b = el('button', on ? 'on' : null); b.innerHTML = ic(icon); b.append(label); b.onclick = () => { $('addto').close(); fn(); }; return b; };
  const move = name => { if (name) p.folder = name; else delete p.folder; savePls(); if (name) toast(T('folderMoved', name)); showPlaylist(p); };
  $('addtolist').replaceChildren(
    item('plus', T('folderNew'), async () => { const n = (await askName(T('folderNewT')))?.slice(0, 40); if (n) move(n); }),
    ...plFolders().map(f => item(f === p.folder ? 'check' : 'folder', f, () => move(f), f === p.folder)),
    ...(p.folder ? [item('close', T('folderOut'), () => move(''))] : []));
  $('addto').showModal();
}
function plCard(p, i) {
    const card = el('div', 'card plcard'); card.setAttribute('role', 'listitem'); if (i < 20) card.style.setProperty('--i', i);
    card.innerHTML = `<button class="art"><span class="go" aria-hidden="true">${ic('play')}</span></button><div class="num"><span></span></div><div class="t"></div><div class="a"></div>`;
    const art = card.querySelector('.art');
    fillArt(art, p);
    art.setAttribute('aria-label', T('openPl', p.name));
    art.onclick = () => showPlaylist(p);
    card.querySelector('.num span').textContent = p.spotify ? 'SPOTIFY' : 'GHMUSIC';
    if (p.pin) { const m = el('span', 'pinmark'); m.innerHTML = ic('pin'); m.title = T('plPinned'); card.querySelector('.num').append(m); }
    card.querySelector('.t').textContent = p.name;
    card.querySelector('.a').textContent = T('playlistN', nMus(p.tracks.length));
    const { can, done } = dlCount(p.tracks);
    if (done) { const full = done === p.tracks.length, m = el('div', 'dlmeta' + (full ? ' full' : ''), full ? '✓ ' + T('dlDoneShort') : '↓ ' + T('dlOffOf', done, p.tracks.length)); m.title = m.textContent; card.append(m); }
    card.onclick = e => { if (!e.target.closest('button')) showPlaylist(p); }; // a linha/cartão inteiro abre a playlist
    return card;
}

function showPlaylist(p) {
  const id = p.id, find = () => playlists.find(x => x.id === id);
  visit('pl:' + id, () => showPlaylist(find()), () => !find());
  if (view !== 'pl') show('pl');
  openPl = p.id;
  const h = el('div', 'plhead');
  const b = (a, icon, label) => `<button class="icon" data-a="${a}" aria-label="${label}" title="${label}">${ic(icon)}</button>`;
  h.innerHTML = `<span class="art"></span><div style="min-width:0"><button class="back">${ic('back')}${T('backPl')}</button><div class="kicker"></div><h1></h1><div class="meta"></div><div class="dlmeta"></div>
    <div class="plbtns"><button class="bigplay" aria-label="${T('playPl')}">${ic('play')}</button>${b('shuffle', 'shuffle', T('shufflePl'))}${b('dl', 'dl', T('dlPl'))}
    <button class="btn" data-a="add">${ic('plus')}${T('addBtn')}</button>${b('pin', 'pin', T(p.pin ? 'plUnpin' : 'plPin'))}${b('folder', 'folder', T('plFolder'))}${b('rename', 'edit', T('rename'))}
    ${p.spotify ? b('refresh', 'refresh', T('refresh')) : ''}${b('del', 'trash', T('delPl'))}</div></div>`;
  fillArt(h.querySelector('.art'), p);
  if (!p.localPl) h.querySelector('[data-a=add]').before(shareBtn(() => sharePl(p)));
  h.querySelector('.kicker').textContent = p.localPl ? T('fromDevicePl') : p.spotify ? T('fromSpotify') : T('fromGh');
  if (p.localPl) h.querySelectorAll('[data-a=dl], .dlmeta').forEach(e => e.remove()); // tudo aqui já está no aparelho
  h.querySelector('h1').textContent = p.name;
  const total = p.tracks.reduce((s, t) => s + (t.duration || 0), 0);
  h.querySelector('.meta').innerHTML = `${p.owner ? '<b></b> · ' : ''}${nMus(p.tracks.length)}${total ? ', ' + fmtLong(total) : ''}`;
  if (p.owner) h.querySelector('.meta b').textContent = p.owner;
  h.querySelector('.back').onclick = () => navStack.at(-1)?.key.startsWith('folder:') ? navBack() : backTo('playlists');
  const pinB = h.querySelector('[data-a=pin]'); pinB.setAttribute('aria-pressed', !!p.pin);
  pinB.onclick = () => { if (p.pin) delete p.pin; else { p.pin = Date.now(); toast(T('plPinned')); } savePls(); showPlaylist(p); };
  h.querySelector('[data-a=folder]').onclick = () => plFolderMenu(p);
  h.querySelector('.bigplay').onclick = () => playAll(p.tracks, false);
  h.querySelector('[data-a=shuffle]').onclick = () => playAll(p.tracks, true);
  const box = el('div', 'addbox'); box.hidden = true;
  if (p.localPl) box.append(el('div', 'help', T('addLocalHelp')), filePickers());
  else box.append(el('div', 'help', T('addHelp')), pasteBox(p));
  h.querySelector('[data-a=dl]')?.addEventListener('click', () => saveMany(p.tracks));
  h.querySelector('[data-a=add]').onclick = () => { box.hidden = !box.hidden; if (!box.hidden) box.querySelector('input:not([type=file])')?.focus(); };
  h.querySelector('[data-a=rename]').onclick = async () => { const n = await askName(T('renameT'), p.name); if (n) { p.name = n; savePls(); showPlaylist(p); } };
  h.querySelector('[data-a=refresh]')?.addEventListener('click', async e => {
    if (!canFetch()) return toast(T('refreshApp'));
    const btn = e.currentTarget; btn.style.opacity = .4;
    try { showPlaylist(await importPlaylist(p.spotify)); toast(T('refreshed')); } catch { btn.style.opacity = ''; toast(T('refreshErr')); }
  });
  const del = h.querySelector('[data-a=del]');
  del.onclick = () => {
    if (del.dataset.sure) { playlists = playlists.filter(x => x !== p); savePls(); show('playlists'); return; }
    del.dataset.sure = 1; del.className = 'btn hot'; del.textContent = T('confirmDel');
    setTimeout(() => { delete del.dataset.sure; del.className = 'icon'; del.innerHTML = ic('trash'); }, 4000);
  };
  const parts = [h, box];
  if (p.capped) { const n = el('div', 'notice'); n.append(el('b', null, T('capped')), el('span', 'help', T('cappedHelp'))); parts.push(n); }
  if (p.tracks.length > 1) parts.push(plTools(p));
  $('top').replaceChildren(...parts);
  renderRows(p.tracks, p);
  paintPlDl(p);
  if (p.stale && canFetch()) importPlaylist(p.spotify).then(np => openPl === np.id && view === 'pl' && showPlaylist(np)).catch(() => {});
}

// procurar dentro da playlist e mudar a ordem arrastando
function plTools(p) {
  const bar = el('div', 'pltools');
  const q = el('input', 'field'); q.type = 'search'; q.placeholder = T('plFind'); q.setAttribute('aria-label', T('plFind'));
  const sort = el('button', 'btn'); sort.innerHTML = ic('grip') + T('plSort'); sort.setAttribute('aria-pressed', 'false');
  q.oninput = () => {
    const words = fold(q.value).split(/\s+/).filter(Boolean);
    renderRows(words.length ? p.tracks.filter(t => { const s = fold(`${t.title} ${t.artist}`); return words.every(w => s.includes(w)); }) : p.tracks, p, p.tracks, words.length ? T('plNoMatch') : '');
  };
  sort.onclick = () => {
    const on = sort.getAttribute('aria-pressed') !== 'true';
    sort.setAttribute('aria-pressed', on); sort.innerHTML = ic(on ? 'check' : 'grip') + T(on ? 'plSortDone' : 'plSort');
    q.hidden = on; q.value = ''; help.hidden = !on;
    if (on) renderSort(p); else renderRows(p.tracks, p);
  };
  const help = el('span', 'help', T('plSortHelp')); help.hidden = true;
  bar.append(q, help, sort);
  return bar;
}
// muda a ordem sem pulo: quem trocou de lugar desliza do lugar antigo ao novo
function slideRows(list, change, still) {
  const was = new Map([...list.children].map(r => [r, r.getBoundingClientRect().top]));
  change();
  if (set.anim === 'off') return;
  for (const [r, top] of was) {
    if (r === still) continue;
    r._slide?.cancel(); // a posição lida acima já incluía o deslize em andamento
    const dy = top - r.getBoundingClientRect().top;
    if (dy) r._slide = r.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}
// Alça que muda a linha de lugar, com o dedo, o mouse ou as setas. box: a caixa que rola (sem ela, a página).
function rowDrag(g, row, list, save, box) {
  g.onkeydown = e => {
    const other = e.key === 'ArrowUp' ? row.previousSibling : e.key === 'ArrowDown' ? row.nextSibling : null;
    if (!other) return;
    e.preventDefault(); slideRows(list, () => list.insertBefore(other, e.key === 'ArrowUp' ? row.nextSibling : row)); save(); g.scrollIntoView({ block: 'nearest' });
  };
  g.onpointerdown = e => {
    if (e.button) return;
    e.preventDefault(); row._slide?.cancel();
    let y = e.clientY;
    const hold = y - row.getBoundingClientRect().top; // onde o dedo segurou a linha
    row.classList.add('lifted');
    // a linha acompanha o dedo, sem sair da lista (offsetTop é o lugar dela sem o transform)
    const follow = () => { const to = Math.max(0, Math.min(list.offsetHeight - row.offsetHeight, y - hold - list.getBoundingClientRect().top)); row.style.transform = `translateY(${to - row.offsetTop}px)`; };
    const place = () => { // os vizinhos deslizam para o outro lado; a linha arrastada não sai do lugar no documento
      const rows = [...list.children], at = rows.indexOf(row), inList = y - list.getBoundingClientRect().top;
      let to = rows.findIndex(r => inList < r.offsetTop + r.offsetHeight); if (to < 0) to = rows.length - 1;
      if (to !== at) slideRows(list, () => {
        for (let k = at; k < to; k++) list.insertBefore(row.nextSibling, row);
        for (let k = at; k > to; k--) list.insertBefore(row.previousSibling, row.nextSibling);
      }, row);
      follow();
    };
    const move = ev => { if (ev.pointerId === e.pointerId) { y = ev.clientY; place(); } }; // um segundo dedo não puxa a linha
    const edge = setInterval(() => { const q = box?.getBoundingClientRect(), v = y > (q ? q.bottom - 50 : innerHeight - 170) ? 10 : y < (q ? q.top + 50 : 90) ? -10 : 0; if (v) { (box || window).scrollBy({ top: v, behavior: 'instant' }); place(); } }, 16);
    const end = ev => {
      if (ev.pointerId !== e.pointerId) return;
      clearInterval(edge); removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      slideRows(list, () => { row.style.transform = ''; row.classList.remove('lifted'); }); // encaixa no lugar
      if (row.isConnected) save();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };
}
function renderSort(p) {
  const list = $('list'); list.className = 'rows sorting';
  const save = () => { p.tracks = [...list.children].map(r => r._t); p.ordered = true; savePls(); [...list.children].forEach((r, i) => r.querySelector('.n').textContent = i + 1); };
  shown = [];
  list.replaceChildren(...p.tracks.map((t, i) => {
    const row = el('div', 'row sort'); row._t = t; row.setAttribute('role', 'listitem');
    row.innerHTML = `<span class="n">${i + 1}</span><span class="rplay"><span class="art"></span><span style="min-width:0"><div class="t"></div><div class="a"></div></span></span><button class="grip">${ic('grip')}</button>`;
    row.querySelector('.t').textContent = t.title; row.querySelector('.a').textContent = t.artist;
    fillArt(row.querySelector('.art'), t);
    const g = row.querySelector('.grip'); g.setAttribute('aria-label', T('plMove', t.title)); g.title = T('plMove', t.title);
    rowDrag(g, row, list, save);
    return row;
  }));
}

// Como no Spotify: arrastar uma música para a direita com o dedo põe ela na fila.
function swipeToQueue(elm, t) {
  const LIMIT = 80;
  let id = null, x0 = 0, y0 = 0, dx = 0, active = false;
  elm.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; active = false; });
  elm.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!active) {
      if (mx > 12 && mx > Math.abs(my) * 1.5) { active = true; try { elm.setPointerCapture(id); } catch {} elm.classList.remove('settle'); elm.classList.add('swiping'); }
      else if (Math.abs(my) > 12 || mx < -12) { id = null; return; } // é rolagem, não gesto
    }
    if (active) { dx = Math.max(0, Math.min(mx, 140)); elm.style.transform = `translateX(${dx}px)`; elm.classList.toggle('armed', dx > LIMIT); }
  });
  const end = e => {
    if (e.pointerId !== id) return;
    id = null;
    if (!active) return;
    elm.classList.remove('swiping', 'armed'); elm.classList.add('settle'); elm.style.transform = '';
    if (dx > LIMIT) { addToQueue(t); navigator.vibrate?.(15); }
    elm._swiped = true; setTimeout(() => elm._swiped = false, 80); // o toque que termina o gesto não é um "tocar música"
  };
  elm.addEventListener('pointerup', end); elm.addEventListener('pointercancel', end);
  elm.addEventListener('click', e => { if (elm._swiped) { e.stopPropagation(); e.preventDefault(); } }, true);
}

// o botão da fila dá um pulo e um "+1" sobe dele; a música entra no painel deslizando
const qpFresh = new Set();
function bumpBtn(btns, label = '+1') {
  for (const b of btns) {
    if (!b || b.offsetParent === null) continue;
    b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    if (set.anim === 'off') continue;
    const r = b.getBoundingClientRect(), f = el('span', 'plusone', label); f.style.left = r.left + r.width / 2 + 'px'; f.style.top = r.top + r.height / 2 + 'px';
    document.body.append(f); setTimeout(() => f.remove(), 950);
  }
}
function addToQueue(t) {
  if (idx < 0) { queue = [t]; start(0); return; }
  upNext.push(t); toast(T('inQueue', t.title));
  qpFresh.add(t.id); setTimeout(() => qpFresh.delete(t.id), 1500); bumpBtn(document.querySelectorAll('.qbtn'));
  qpPaint();
}

