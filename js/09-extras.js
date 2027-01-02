// ---------- Nunca mais tocar ----------
// set.blk: [{ k: 't' (música) | 'a' (artista), key, name }]. O bloqueado sai da sequência (próxima, anterior, aleatório,
// "tocar tudo", DJ, despertador). Tocar com o dedo numa música bloqueada continua valendo: foi a pessoa que escolheu.
const blkNorm = s => norm(s) || (s || '').toLowerCase().trim(); // outras escritas somem no norm
function blkSong(t) { return (simTitle(t.title) || blkNorm(t.title)) + '|' + blkNorm(firstArtist(t.artist)); }
function blkArtists(t) { return String(t.artist || '').split(/,|&| feat\.? | ft\.? | x /i).map(blkNorm).filter(Boolean); }
function isBlocked(t, list = set.blk) {
  if (!t || !list?.length) return false;
  const song = blkSong(t), arts = blkArtists(t);
  return list.some(b => b.k === 'a' ? arts.includes(b.key) : b.key === song);
}
// primeira posição tocável a partir de "from", andando para a frente (1) ou para trás (-1); -1 = nada pode tocar
function openIdx(q, from, dir, list) { for (let n = 0; n < q.length; n++) { const i = ((from + n * dir) % q.length + q.length) % q.length; if (!isBlocked(q[i], list)) return i; } return -1; }
const backIdx = () => { const i = openIdx(queue, idx - 1, -1); return i < 0 ? idx : i; };
function playAll(list, shuffled) {
  const open = list.filter(t => !isBlocked(t));
  if (!open.length) { if (list.length) toast(T('blkAll')); return; }
  setShuffle(shuffled); playFrom(open, shuffled ? Math.floor(Math.random() * open.length) : 0);
}
{
  const bl = [{ k: 'a', key: blkNorm('Zé Ruim') }, { k: 't', key: blkSong({ title: 'Chata (Remastered)', artist: 'Ana' }) }];
  const q = [{ title: 'Boa', artist: 'Ana' }, { title: 'Chata', artist: 'Ana' }, { title: 'Outra', artist: 'Bia, Zé Ruim' }, { title: 'Fim', artist: 'Bia' }];
  console.assert(!isBlocked(q[0], bl) && isBlocked(q[1], bl) && isBlocked(q[2], bl) && openIdx(q, 1, 1, bl) === 3 && openIdx(q, -1, -1, bl) === 3 && openIdx([q[1]], 0, 1, bl) === -1 && !isBlocked({ title: 'Άλλο', artist: 'Άλλος' }, bl), 'nunca mais tocar');
}
function blkPaint() { $('list').querySelectorAll(':scope > .card:not(.plcard), :scope > .row').forEach((c, i) => c.classList.toggle('blk', isBlocked(shown[i]))); }
function blkToggle(k, key, name) {
  const has = set.blk.some(b => b.k === k && b.key === key);
  set.blk = has ? set.blk.filter(b => !(b.k === k && b.key === key)) : [...set.blk, { k, key, name }]; // lista nova: a sincronização percebe
  saveSet(); blkPaint(); qpPaint();
  toast(T(has ? 'blkUndone' : 'blkDone', name));
  if (!has && idx >= 0 && !isPaused() && isBlocked(queue[idx])) next(); // era a que está tocando
}

// ---------- Timer para dormir ----------
// 0 = desligado; número = hora de parar; 'end' = no fim da música. Confere pelo relógio: em segundo plano os timers atrasam.
var sleepAt = 0, sleptSeq = 0, sleepSoft = false; // sleepSoft: modo sono, o som vai sumindo no último minuto
function sleepSet(min) {
  sleepSoft = false;
  sleepAt = min === 'end' ? 'end' : min ? Date.now() + min * 60000 : 0;
  sleepPaint();
  if (min) toast(min === 'end' ? T('sleepSetEnd') : T('sleepSet', min));
}
function sleepPaint() {
  const b = $('slbtn'), left = sleepAt && sleepAt !== 'end' ? Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) : 0, sig = `${left}|${sleepAt === 'end'}|${speed}`;
  if (b._sig === sig) return;
  b._sig = sig;
  const pc = !!window.ghm, fast = speed === 1 ? '' : speed + '×', mark = left || (pc ? '' : fast), badge = v => v ? `<span class="slmin">${v}</span>` : '';
  b.innerHTML = ic(pc ? 'moon' : 'sliders') + badge(mark); // no celular o menu tem várias coisas, não só o sono
  b.setAttribute('aria-pressed', !!sleepAt || (!pc && !!fast));
  $('spbtn').innerHTML = ic('gauge') + badge(fast);
  $('spbtn').setAttribute('aria-pressed', !!fast);
}
function sleepStop(ms) {
  fcStop(); // quem vai dormir não quer a música voltando depois da pausa
  sleepAt = 0; sleptSeq = playSeq; sleepPaint();
  dropHold(); // estava esperando outro app calar: não volta mais sozinha
  if (!isPaused()) fadeStop(ms, T('sleepDone'), false); else wantPlay = false;
}
function sleepCheck() {
  if (!sleepAt) return;
  if (sleepAt === 'end') { const d = curDur(), left = d - curTime(); if (wantPlay && !isPaused() && d > 0 && left <= 8) sleepStop(Math.max(500, (left - .5) * 1000)); }
  else if (Date.now() >= sleepAt - (sleepSoft && !switching && !isPaused() ? 60000 : 0)) sleepStop(sleepSoft ? 60000 : 8000);
  else sleepPaint();
}
setInterval(sleepCheck, 500);
function speedRow() {
  const row = el('div', 'sprow');
  row.setAttribute('role', 'group'); row.setAttribute('aria-label', T('spTitle'));
  row.append(...SPEEDS.map(v => {
    const x = el('button', null, v + '×'), name = `${v}× · ${T(speedName(v))}`; x.setAttribute('aria-label', name); x.title = name; x.setAttribute('aria-pressed', speed === v);
    x.onclick = e => { e.stopPropagation(); speedSet(v); [...row.children].forEach(o => o.setAttribute('aria-pressed', o === x)); };
    return x;
  }));
  return row;
}
function slMenu(open) {
  const m = $('slmenu'), b = $('slbtn');
  if (open == null) open = m.hidden;
  m.hidden = !open; b.setAttribute('aria-expanded', open);
  if (!open) return;
  const item = (label, v, on) => { const x = el('button', null, label); x.setAttribute('role', 'menuitemradio'); x.setAttribute('aria-checked', on); x.onclick = () => { slMenu(false); sleepSet(v); }; return x; };
  const rs = el('button', 'rsitem', T('restNow')); rs.setAttribute('role', 'menuitem'); rs.onclick = e => { e.stopPropagation(); slMenu(false); restOn(); };
  const al = el('button', null, T('alMenu')); al.setAttribute('role', 'menuitem'); al.onclick = e => { e.stopPropagation(); slMenu(false); openAlarm(); };
  m.replaceChildren(el('small', null, T('sleepT')), item(T('sleepOff'), 0, !sleepAt), ...[15, 30, 60].map(n => item(T('sleepMin', n), n, false)), item(T('sleepEnd'), 'end', sleepAt === 'end'), ...(window.ghm ? [] : [el('small', null, T('spTitle')), speedRow(), rs, al]));
  menuPlace(m, b);
}
function spMenu(open) {
  const m = $('spmenu'), b = $('spbtn');
  if (open == null) open = m.hidden;
  m.hidden = !open; b.setAttribute('aria-expanded', open);
  if (!open) return;
  m.replaceChildren(el('small', null, T('spTitle')), speedRow());
  menuPlace(m, b);
}
if (window.ghm) $('slbtn').dataset.i18nAl = 'sleepT'; // o nome do botão não promete mais a velocidade
$('spbtn').onclick = e => { e.stopPropagation(); spMenu(); };
$('restbtn').onclick = () => restOn();
$('alarmbtn').onclick = () => openAlarm();
$('slbtn').onclick = e => { e.stopPropagation(); slMenu(); };
sleepPaint();

// ---------- Menus do app (no lugar dos do sistema: lista, relógio, cor e botão direito) ----------
// botão com cara de campo que abre a lista do app; .set(opções [[valor, texto]], valor) e .value como num <select>
function pickField(btn, onPick) {
  let opts = [];
  const text = el('span');
  btn.type = 'button'; btn.classList.add('field', 'pick'); btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = ic('down'); btn.prepend(text);
  btn.set = (list, v) => { opts = list; btn.value = v; text.textContent = (opts.find(o => o[0] === v) || [, ''])[1]; btn.setAttribute('aria-label', `${btn.dataset.title}: ${text.textContent}`); if (btn.thumbs) peek(btn); };
  btn.onclick = () => {
    $('pickt').textContent = btn.dataset.title;
    let sel = null;
    $('picklist').replaceChildren(...opts.map(([v, label]) => {
      const o = el('button'); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', v === btn.value);
      o.append(el('i'), el('span', null, label)); const th = btn.thumbs?.(v); if (th?.length) o.append(mosaic(th));
      o.onclick = () => { btn.set(opts, v); $('pickdlg').close(); onPick?.(v); };
      if (v === btn.value) sel = o;
      return o;
    }));
    const D = $('pickdlg'), drop = innerWidth > 760;
    D.classList.toggle('drop', drop); D.style.cssText = '';
    D.showModal();
    if (drop) { // menu suspenso colado no botão; sem espaço embaixo, abre para cima
      const r = btn.getBoundingClientRect(), w = Math.max(r.width, 260), below = innerHeight - r.bottom - 16, up = below < 220 && r.top > below, h = Math.min(D.scrollHeight, up ? r.top - 16 : below, 420);
      D.style.cssText = `width:${w}px;max-height:${h}px;left:${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px;top:${up ? r.top - h - 6 : r.bottom + 6}px;transform-origin:${up ? 'bottom' : 'top'}`;
    }
    (sel || $('picklist').firstElementChild)?.focus({ preventScroll: true });
    sel?.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  return btn;
}
$('pickdlg').addEventListener('click', e => { if (e.target === $('pickdlg')) $('pickdlg').close(); }); // toque fora fecha
$('picklist').onkeydown = e => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
  e.preventDefault();
  const l = [...$('picklist').children];
  l[(l.indexOf(document.activeElement) + d + l.length) % l.length]?.focus();
};

// Relógio: o mesmo desenho do relógio do celular (hora grande, mostrador com 24 h), com as cores do app
const two = n => String(n).padStart(2, '0');
// ponto do mostrador (centro 0,0; y para baixo) → hora (anel de dentro = 13 a 23 e 00) ou minuto
function tmPick(x, y, mode) {
  const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
  if (mode === 'm') return Math.round(turn * 60) % 60;
  const k = Math.round(turn * 12) % 12;
  return Math.hypot(x, y) < 88 ? (k ? k + 12 : 0) : k || 12;
}
console.assert(tmPick(0, -105, 'h') === 12 && tmPick(105, 0, 'h') === 3 && tmPick(0, -70, 'h') === 0 && tmPick(-70, 0, 'h') === 21 && tmPick(0, 105, 'm') === 30 && tmPick(-1, -100, 'm') === 0, 'tmPick');
const TM = { h: 7, m: 0, mode: 'h', done: null };
const tmSpot = (v, mode) => { const a = (mode === 'm' ? v / 60 : (v % 12) / 12) * 2 * Math.PI, r = mode === 'h' && (v === 0 || v > 12) ? 70 : 105; return [130 + r * Math.sin(a), 130 - r * Math.cos(a)]; };
function tmPaint() {
  const m = TM.mode, v = TM[m], [x, y] = tmSpot(v, m);
  $('tmh').textContent = two(TM.h); $('tmm').textContent = two(TM.m);
  $('tmh').setAttribute('aria-pressed', m === 'h'); $('tmm').setAttribute('aria-pressed', m === 'm');
  if (document.activeElement !== $('tmih')) $('tmih').value = two(TM.h);
  if (document.activeElement !== $('tmim')) $('tmim').value = two(TM.m);
  const nums = m === 'h' ? Array.from({ length: 24 }, (_, i) => i) : Array.from({ length: 12 }, (_, i) => i * 5);
  const text = n => { const [tx, ty] = tmSpot(n, m); return `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" class="${n === v ? 'on' : ''}${m === 'h' && (n === 0 || n > 12) ? ' in' : ''}">${m === 'm' || n === 0 ? two(n) : n}</text>`; };
  const face = $('tmface');
  face.innerHTML = `<circle class="bg" cx="130" cy="130" r="127"/><line x1="130" y1="130" x2="${x}" y2="${y}"/><circle class="dot" cx="130" cy="130" r="4"/><circle class="knob" cx="${x}" cy="${y}" r="18"/>`
    + (m === 'm' && v % 5 ? `<circle class="tip" cx="${x}" cy="${y}" r="3"/>` : '') + nums.map(text).join('');
  face.setAttribute('aria-label', T(m === 'h' ? 'tmHour' : 'tmMinute'));
  face.setAttribute('aria-valuemin', 0); face.setAttribute('aria-valuemax', m === 'h' ? 23 : 59); face.setAttribute('aria-valuenow', v);
}
function tmKeys(on) {
  $('tmkeys').hidden = !on; $('tmbig').hidden = on; $('tmface').style.visibility = on ? 'hidden' : '';
  $('timedlg').classList.toggle('typing', on);
  $('tmkb').setAttribute('aria-pressed', on); $('tmkb').innerHTML = ic(on ? 'clock' : 'kbd');
  tmPaint();
  if (on) $('tmih').focus();
}
function openTime(value, done) {
  const [h, m] = value.split(':').map(Number);
  Object.assign(TM, { h: h || 0, m: m || 0, mode: 'h', done });
  $('tmih').setAttribute('aria-label', T('tmHour')); $('tmim').setAttribute('aria-label', T('tmMinute'));
  tmKeys(false);
  $('timedlg').showModal();
  $('tmface').focus({ preventScroll: true });
}
{
  const face = $('tmface');
  const at = e => {
    const r = face.getBoundingClientRect(), k = 260 / r.width;
    TM[TM.mode] = tmPick((e.clientX - r.left) * k - 130, (e.clientY - r.top) * k - 130, TM.mode);
    tmPaint();
  };
  face.onpointerdown = e => { e.preventDefault(); face.focus({ preventScroll: true }); face.setPointerCapture(e.pointerId); at(e); };
  face.onpointermove = e => face.hasPointerCapture(e.pointerId) && at(e);
  face.onpointerup = () => { if (TM.mode === 'h') { TM.mode = 'm'; tmPaint(); } }; // escolheu a hora: passa para os minutos
  face.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); return TM.mode === 'h' ? (TM.mode = 'm', tmPaint()) : $('tmset').click(); }
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const max = TM.mode === 'h' ? 24 : 60; TM[TM.mode] = (TM[TM.mode] + d + max) % max; tmPaint();
  };
  for (const [id, k, max] of [['tmih', 'h', 23], ['tmim', 'm', 59]]) {
    const i = $(id);
    i.oninput = () => { i.value = i.value.replace(/\D/g, ''); TM[k] = Math.min(max, +i.value || 0); tmPaint(); if (k === 'h' && i.value.length === 2) $('tmim').focus(); };
    i.onfocus = () => i.select();
    i.onblur = () => { i.value = two(TM[k]); };
    i.onkeydown = e => { if (e.key === 'Enter') $('tmset').click(); };
  }
}
$('tmh').onclick = () => { TM.mode = 'h'; tmPaint(); };
$('tmm').onclick = () => { TM.mode = 'm'; tmPaint(); };
$('tmkb').onclick = () => tmKeys($('tmkeys').hidden);
$('tmclear').onclick = () => { TM.h = TM.m = 0; TM.mode = 'h'; $('tmih').blur(); $('tmim').blur(); tmPaint(); };
$('tmcancel').onclick = () => $('timedlg').close();
$('tmset').onclick = () => { $('timedlg').close(); TM.done?.(`${two(TM.h)}:${two(TM.m)}`); };

// Cor de destaque: matiz, saturação e brilho
function hsvHex(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(5) + f(3) + f(1);
}
function hexHsv(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, v ? d / v : 0, v];
}
console.assert(['#ff5a1f', '#1ed760', '#3d8bff', '#9b6bff', '#000000', '#ffffff', '#808080'].every(c => hsvHex(...hexHsv(c)) === c), 'hsv');
const COL = { done: null, hex: '' };
function colPaint(typed) {
  const h = +$('colh').value, s = $('cols').value / 100, v = $('colv').value / 100;
  if (!typed) COL.hex = hsvHex(h, s, v);
  $('colsw').style.background = COL.hex;
  if (!typed) $('colhex').value = COL.hex;
  $('colh').style.setProperty('--grad', 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)');
  $('cols').style.setProperty('--grad', `linear-gradient(90deg,${hsvHex(h, 0, v)},${hsvHex(h, 1, v)})`);
  $('colv').style.setProperty('--grad', `linear-gradient(90deg,#000,${hsvHex(h, s, 1)})`);
}
function colFrom(hex) { const [h, s, v] = hexHsv(hex); $('colh').value = Math.round(h); $('cols').value = Math.round(s * 100); $('colv').value = Math.round(v * 100); }
function openColor(hex, done) { COL.done = done; COL.hex = hex.toLowerCase(); colFrom(COL.hex); colPaint(true); $('colhex').value = COL.hex; $('colordlg').showModal(); }
$('colh').oninput = $('cols').oninput = $('colv').oninput = () => colPaint();
$('colhex').oninput = () => { const m = $('colhex').value.trim().match(/^#?([0-9a-f]{6})$/i); if (!m) return; COL.hex = '#' + m[1].toLowerCase(); colFrom(COL.hex); colPaint(true); };
$('colhex').onkeydown = e => { if (e.key === 'Enter') $('colset').click(); };
$('colcancel').onclick = () => $('colordlg').close();
$('colset').onclick = () => { $('colordlg').close(); COL.done?.(COL.hex); };

// PC: menu do botão direito (recortar, copiar, colar) no estilo do app
if (window.ghm?.edit) { // shortcut: sem navegação por setas no menu; Ctrl+X/C/V/A seguem valendo
  const menu = el('div'); menu.id = 'ctxmenu'; menu.setAttribute('role', 'menu'); menu.popover = 'manual';
  const isOpen = () => menu.matches(':popover-open'), close = () => { if (isOpen()) menu.hidePopover(); }; // continua na página, para a saída animar
  menu.onpointerdown = e => e.preventDefault(); // o campo continua com o foco e a seleção
  document.addEventListener('contextmenu', e => {
    close();
    const t = e.target.closest?.('input:not([type=range]),textarea,[contenteditable=true]');
    const sel = t && 'selectionStart' in t && t.selectionStart != null ? t.selectionEnd > t.selectionStart : !!String(getSelection());
    if (e.defaultPrevented || (!t && !sel)) return;
    e.preventDefault();
    if (t && document.activeElement !== t) t.focus();
    menu.replaceChildren(...[['cut', 'edCut', 'X', t && sel], ['copy', 'edCopy', 'C', sel], ['paste', 'edPaste', 'V', t], ['selectAll', 'edAll', 'A', true]].map(([act, k, key, on]) => {
      const b = el('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.disabled = !on;
      b.append(el('span', null, T(k)), el('small', null, 'Ctrl+' + key));
      b.onclick = () => { close(); window.ghm.edit(act); };
      return b;
    }));
    (e.target.closest('dialog') || document.body).append(menu); // dentro do diálogo aberto, senão fica sem clique
    menu.showPopover();
    menu.style.left = Math.max(8, Math.min(e.clientX, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(e.clientY, innerHeight - menu.offsetHeight - 8)) + 'px';
  });
  document.addEventListener('pointerdown', e => { if (!menu.contains(e.target)) close(); }, true);
  document.addEventListener('keydown', e => { if (isOpen() && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (!['Control', 'Shift', 'Alt'].includes(e.key)) close(); }, true);
  addEventListener('blur', close); addEventListener('resize', close);
  document.addEventListener('scroll', close, true);
}

// ---------- Despertador com música ----------
// Guardado só neste aparelho. No celular quem acorda é o Android (AlarmReceiver); no PC, o relógio do app aberto.
const EVERY = [0, 1, 2, 3, 4, 5, 6]; // dias da semana como no JavaScript: 0 = domingo; lista vazia = toca uma vez só
// próxima vez depois de agora, num dos dias marcados
function nextAlarm(h, days = [], now = new Date()) {
  const [hh, mm] = h.split(':').map(Number), d = new Date(now);
  d.setHours(hh, mm, 0, 0);
  while (d <= now || (days.length && !days.includes(d.getDay()))) { d.setDate(d.getDate() + 1); d.setHours(hh, mm, 0, 0); }
  return d.getTime();
}
{
  const on = (days, d, m) => nextAlarm('07:00', days, new Date(2026, 0, 1, d, m)), day = n => new Date(2026, 0, n, 7).getTime(); // 1/1/2026 é quinta
  console.assert(on([], 6, 59) === day(1) && on([], 7, 0) === day(2) && on([5], 6, 0) === day(2) && on([0, 6], 6, 0) === day(3) && on([4], 7, 0) === day(8), 'nextAlarm');
}
// depois de tocar (a soneca também): o que repete volta no horário marcado, o de uma vez só desliga
function afterRing(a, now = new Date()) { const { snooze, ...b } = a; if (b.days.length) b.at = nextAlarm(b.h, b.days, now); else b.on = false; return b; }
{
  const z = { on: true, h: '07:00', days: [], at: 1, snooze: true }, now = new Date(2026, 0, 1, 7, 11);
  console.assert(!afterRing(z, now).on && !afterRing(z, now).snooze && afterRing({ ...z, days: [1] }, now).at === new Date(2026, 0, 5, 7).getTime(), 'afterRing');
}
function alarmCfg() {
  let a = null; try { a = JSON.parse(localStorage.getItem('ghm-alarm') || 'null'); } catch {}
  if (!a || !/^\d\d:\d\d$/.test(a.h)) a = { on: false, h: '07:00', src: 'favs', days: EVERY, at: 0 };
  const days = Array.isArray(a.days) ? a.days : a.daily === false ? [] : EVERY; // até a 2.3.0 era só "todos os dias" ou não
  a.days = EVERY.filter(d => days.includes(d)); delete a.daily;
  if (a.on && a.at < Date.now() - 600000) { // a hora passou sem a página saber (PC suspenso, aviso dispensado no celular)
    delete a.snooze; if (a.days.length) a.at = nextAlarm(a.h, a.days); else a.on = false;
  }
  return a;
}
function alarmWhen(at) {
  const d = new Date(at), time = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  const gap = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return gap <= 0 ? T('alToday', time) : gap === 1 ? T('alTomorrow', time) : T('alOn', d.toLocaleDateString(locale(), { weekday: 'long' }), time);
}
const alarmLine = a => a.on && (a.days.length || a.at > Date.now()) ? T('alNext', alarmWhen(a.at > Date.now() ? a.at : nextAlarm(a.h, a.days))) : T('alNone');
const alarmSources = () => [{ id: 'favs', name: T('navFavs'), tracks: favs }, ...playlists.filter(p => p.tracks.length)];
const alarmShort = a => a.on ? a.h : T('shAlarm'); // atalho da Home: ligado mostra a hora
const alarmSave = a => { localStorage.setItem('ghm-alarm', JSON.stringify(a)); const b = document.querySelector('.hbtns .wkbtn b'); if (b) b.textContent = alarmShort(a); };
async function alarmArm(a) { // false = sem permissão para avisar
  alarmSave(a);
  if (!GHN?.alarmSet) return true;
  if (!a.on) { await GHN.alarmCancel(); return true; }
  const r = await GHN.alarmSet({ at: a.at, days: a.days.reduce((m, d) => m | 1 << d, 0), next: a.snooze && a.days.length ? nextAlarm(a.h, a.days) : 0, title: T('alWake'), text: T('alWakeB'), stop: T('alStop') });
  return !!r?.ok;
}
pickField($('alsrc'));
const AL_PRESETS = [['alOnce', []], ['alDaily', EVERY], ['alWorkdays', [1, 2, 3, 4, 5]], ['alWeekend', [0, 6]]];
let alDays = [];
function daysPaint() {
  [...$('alpre').children].forEach((b, i) => b.setAttribute('aria-pressed', AL_PRESETS[i][1].join() === alDays.join()));
  [...$('aldays').children].forEach((b, d) => b.setAttribute('aria-pressed', alDays.includes(d)));
}
const timeShow = h => { $('altime').value = h; $('altime').textContent = h; $('altime').setAttribute('aria-label', `${T('alTime')}: ${h}`); };
$('altime').onclick = () => openTime($('altime').value, timeShow);
function alarmPaint() {
  const a = alarmCfg(), list = alarmSources(), empty = !list.some(x => x.tracks.length);
  timeShow(a.h);
  $('alsrc').dataset.title = T('alSrc');
  $('alsrc').set(list.map(x => [x.id, `${x.name} · ${nMus(x.tracks.length)}`]), (list.find(x => x.id === a.src && x.tracks.length) || list.find(x => x.tracks.length) || list[0]).id);
  const btn = (text, onclick) => { const b = el('button', null, text); b.type = 'button'; b.onclick = () => { onclick(); daysPaint(); }; return b; };
  $('alpre').replaceChildren(...AL_PRESETS.map(([k, days]) => btn(T(k), () => alDays = [...days])));
  $('aldays').replaceChildren(...EVERY.map(d => {
    const day = new Date(2026, 0, 4 + d); // 4/1/2026 é domingo
    const b = btn(day.toLocaleDateString(locale(), { weekday: 'short' }).replace('.', ''), () => alDays = EVERY.filter(x => x === d ? !alDays.includes(x) : alDays.includes(x)));
    b.setAttribute('aria-label', day.toLocaleDateString(locale(), { weekday: 'long' }));
    return b;
  }));
  alDays = [...a.days]; daysPaint();
  $('alstatus').textContent = empty ? T('alEmpty') : alarmLine(a);
  $('alhint').textContent = T(GHN?.alarmSet ? 'alHintPhone' : 'alHintPc');
  $('aloff').hidden = !a.on;
}
function openAlarm() { alarmPaint(); $('alarmdlg').showModal(); }
$('alsave').onclick = async () => {
  const h = $('altime').value;
  const a = { on: true, h, src: $('alsrc').value, days: [...alDays], at: nextAlarm(h, alDays) };
  if (!await alarmArm(a).catch(() => false)) { await alarmArm({ ...a, on: false }).catch(() => {}); alarmPaint(); $('alstatus').textContent = T('alNoNotif'); return; }
  alarmPaint(); toast(T('alNext', alarmWhen(a.at)));
};
$('aloff').onclick = async () => { await alarmArm({ ...alarmCfg(), on: false }).catch(() => {}); alarmPaint(); };

let ringT = 0, ringRamp = 0, ringing = false;
const rampStop = () => { clearInterval(ringRamp); ringRamp = 0; };
function alarmRing() {
  if (ringing) return;
  ringing = true;
  const a = afterRing(alarmCfg());
  alarmSave(a);
  if (GHN?.alarmSet && a.on) alarmArm(a).catch(() => {});
  restOff(); sleepAt = 0; sleepPaint(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); closeNotes();
  const src = alarmSources().find(x => x.id === a.src), ok = l => (l || []).filter(t => !isBlocked(t));
  const list = ok(src?.tracks).length ? ok(src.tracks) : ok(favs).length ? ok(favs) : ok(recent);
  const target = Math.max(.5, savedVol()); // volume baixo demais não acorda ninguém
  if (list.length) {
    dropHold(); setShuffle(true);
    queue = list.slice(); qFrom = src?.name || ''; qStop = false;
    setLevel(target * .08);
    start(Math.floor(Math.random() * queue.length), false);
    const t0 = Date.now();
    rampStop();
    let quiet = false;
    ringRamp = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / 60000); // um minuto subindo
      setLevel(target * (.08 + .92 * k));
      if (!quiet && !isPaused() && curTime() > 1) { quiet = true; GHN?.alarmQuiet?.(); } // a música está tocando: cala o toque do aparelho
      if (k === 1 && quiet) rampStop();
    }, 500);
  }
  const paint = () => {
    $('ringclock').textContent = new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
    $('ringsong').textContent = queue[idx] ? `${queue[idx].title} · ${queue[idx].artist}` : '';
  };
  paint(); ringT = setInterval(paint, 1000);
  $('ringdlg').showModal();
}
function alarmDone(hush) { // hush: parou ou soneca, o volume volta ao de sempre
  if (!ringing) return;
  ringing = false; clearInterval(ringT); rampStop();
  GHN?.alarmStop?.();
  if (idx >= 0) setLevel(hush ? savedVol() : Math.max(.5, savedVol()));
}
// os botões encerram na hora: o evento 'close' só sai no próximo quadro (e cobre o Esc/voltar)
$('ringdlg').addEventListener('close', () => alarmDone());
$('ringkeep').onclick = () => { alarmDone(); $('ringdlg').close(); };
$('ringstop').onclick = () => { wantPlay = false; if (idx >= 0) pausePlayer(); alarmDone(true); $('ringdlg').close(); };
$('ringsnooze').onclick = async () => {
  wantPlay = false; if (idx >= 0) pausePlayer(); alarmDone(true); $('ringdlg').close();
  const a = alarmCfg(), s = { ...a, on: true, snooze: true, at: Date.now() + 600000 };
  await alarmArm(s).catch(() => {});
  toast(T('alSnoozed'));
};
setTimeout(() => { // depois que a página terminou de montar (usa o lado nativo, declarado mais abaixo)
  if (GHN?.alarmSet) {
    const take = () => GHN.alarmTake().then(r => r?.pending && alarmRing()).catch(() => {});
    nativeOn(GHN, 'alarm', take).then(take).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) take(); });
  } else setInterval(() => {
    const a = alarmCfg(); // mais de 10 min depois da hora (PC suspenso) ele já vem remarcado ou desligado: não toca fora de hora
    if (a.on && Date.now() >= a.at) alarmRing();
  }, 2000);
}, 1200);

// ---------- Modo descanso ----------
// Música tocando e ninguém mexendo: capa grande, relógio e letra. Qualquer toque, tecla ou movimento do mouse volta.
var restShown = false, restSeen = Date.now(), restLock = null, restTimer = 0, restAt = null, restNight = false;
const lyAt = (lines, s) => { let i = -1; while (i + 1 < lines.length && lines[i + 1].t <= s) i++; return i; };
console.assert(lyAt([{ t: 1 }, { t: 5 }], 0) === -1 && lyAt([{ t: 1 }, { t: 5 }], 3) === 0 && lyAt([{ t: 1 }, { t: 5 }], 9) === 1, 'lyAt');
function restPaint() {
  const t = queue[idx]; if (!t) return restOff();
  const now = new Date();
  $('rsclock').textContent = now.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  $('rsdate').textContent = now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const cv = coverOf(t) || letterArt(t);
  if ($('rscover').getAttribute('src') !== cv) { $('rscover').src = cv; $('rsbg').src = cv; }
  $('rstitle').textContent = t.title; $('rsartist').textContent = t.artist;
  let cur = '', nxt = '';
  if (set.lyrics && lyFor === t.id && ly?.synced?.length && lyCanSync()) {
    const lines = ly.synced.filter(l => l.text), i = lyAt(lines, curTime() + lyOff);
    cur = lines[i]?.text || ''; nxt = lines[i + 1]?.text || '';
  }
  if ($('rsline').textContent !== cur) { $('rsline').textContent = cur; $('rsline').classList.remove('in'); void $('rsline').offsetWidth; $('rsline').classList.add('in'); }
  $('rsnext').textContent = nxt;
  $('rest').style.setProperty('--drift', ((now.getMinutes() % 5) - 2) * 4 + 'px'); // tela parada marca: o conteúdo muda de lugar de tempos em tempos
}
function restOn(night = sleepSoft && !!sleepAt) {
  if (restShown || idx < 0) return;
  restNight = night; $('rest').classList.toggle('night', night);
  restShown = true; restAt = null; closeNotes(); $('djp').hidden = true;
  const r = $('rest'); r.hidden = false; restPaint(); void r.offsetWidth; r.classList.add('show');
  restTimer = setInterval(restPaint, 300);
  if (!night) navigator.wakeLock?.request('screen').then(l => { if (restShown) restLock = l; else l.release(); }).catch(() => {});
}
function restOff() {
  restSeen = Date.now();
  if (!restShown) return;
  restShown = false; clearInterval(restTimer); restLock?.release().catch(() => {}); restLock = null;
  const r = $('rest'); r.classList.remove('show'); setTimeout(() => { if (!restShown) r.hidden = true; }, 360);
}
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, e => {
  if (!restShown) { restSeen = Date.now(); return; }
  if (e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); restOff(); } // a tecla só acorda; não pausa nem pula
}, { capture: true, passive: false });
$('rest').onclick = restOff; // o clique no próprio descanso não chega ao que está embaixo
addEventListener('mousemove', e => {
  if (!restShown) { restSeen = Date.now(); return; }
  restAt ||= { x: e.screenX, y: e.screenY };
  if (Math.hypot(e.screenX - restAt.x, e.screenY - restAt.y) > 12) restOff(); // esbarrão de nada não conta
}, { passive: true });
setInterval(() => {
  if (restShown) { if (!restNight && isPaused() && !switching && !wantPlay) restOff(); return; }
  if (!set.rest || idx < 0 || document.hidden || isPaused() || document.querySelector('dialog[open]') || !$('rw').hidden || document.documentElement.classList.contains('typing')) { restSeen = Math.max(restSeen, isPaused() || document.hidden ? Date.now() : restSeen); return; }
  if (Date.now() - restSeen > set.rest * 1000) restOn();
}, 1000);

// ---------- Gestos no player ----------
// Deslizar para os lados troca de música, para cima abre a tela cheia; dois toques na capa favoritam.
function swipeable(elm, up) {
  let x0 = null, y0 = 0, dx = 0, dy = 0, dir = '';
  elm.addEventListener('touchstart', e => {
    x0 = e.touches.length === 1 && !e.target.closest('input, .onchip') ? e.touches[0].clientX : null;
    y0 = e.touches[0].clientY; dx = dy = 0; dir = '';
  }, { passive: true });
  elm.addEventListener('touchmove', e => {
    if (x0 == null) return;
    dx = e.touches[0].clientX - x0; dy = e.touches[0].clientY - y0;
    if (!dir && Math.hypot(dx, dy) > 12) dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : dy < 0 && up ? 'up' : 'no';
    if (dir === 'x') elm.style.setProperty('--swx', Math.max(-56, Math.min(56, dx * .45)) + 'px');
  }, { passive: true });
  const end = e => {
    if (x0 == null) return;
    x0 = null; elm.style.removeProperty('--swx');
    if (!dir) return;
    elm._swiped = true; setTimeout(() => elm._swiped = false, 80); // o dedo que desliza não "clica"
    if (e.type === 'touchcancel') return;
    if (dir === 'x' && Math.abs(dx) > 60 && (idx >= 0 || follow)) act2(dx < 0 ? 'next' : 'back');
    else if (dir === 'up' && dy < -40) up();
  };
  elm.addEventListener('touchend', end); elm.addEventListener('touchcancel', end);
  elm.addEventListener('click', e => { if (elm._swiped) { e.stopPropagation(); e.preventDefault(); } }, true);
}
// no gesto, "voltar" troca de música mesmo (o botão ⏮ volta ao começo se já passou de 3 s)
const act2 = c => (follow && remoteCtl(c)) || (c === 'back' ? start(backIdx()) : next());
swipeable(document.querySelector('footer'), tryOpenNp);
swipeable(document.querySelector('.nphead'));
function coverFav(x, y) {
  const t = follow?.t || queue[idx];
  if (!t || t.local) return;
  favs = isFav(t) ? favs.filter(f => f.id !== t.id) : [...favs, t];
  saveFavs(); view === 'favs' ? show('favs') : syncFavViews(t); $('nfav')._paint?.();
  toast(T(isFav(t) ? 'favOn' : 'favOff'));
  const box = document.querySelector('.nphead'), r = box.getBoundingClientRect(), h = el('span', 'heartpop');
  h.innerHTML = ic(isFav(t) ? 'heartF' : 'heart'); h.style.left = x - r.left + 'px'; h.style.top = y - r.top + 'px';
  h.onanimationend = () => h.remove(); setTimeout(() => h.remove(), 1200);
  box.append(h);
}
let coverTap = 0;
$('npcover').addEventListener('click', e => { const now = performance.now(); if (now - coverTap < 350) { coverTap = 0; coverFav(e.clientX, e.clientY); } else coverTap = now; });

