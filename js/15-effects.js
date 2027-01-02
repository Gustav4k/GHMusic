// ---------- Efeitos: mouse (botão magnético, cartão que inclina), rolagem e menu do perfil ----------
// Os de mouse só ligam com mouse de verdade e Animações em "Completas"; nada aqui é necessário para usar o app.
const fxMouse = matchMedia('(hover:hover) and (pointer:fine)'), fxCalm = matchMedia('(prefers-reduced-motion:reduce)');
const fxOn = () => fxMouse.matches && !fxCalm.matches && set.anim === 'full';
const FX_MAG = '.btn.hot, .playbtn, .bigplay, .go, #djorb, #totop, .hact .ib, .recorb, .qzorb, .djchips .main';
const FX_TILT = '.card .art, .posters .mini, .tiles .mosaic, .gtiles button, .fan, .lhead > .mosaic';
const clamp = (v, n) => Math.max(-n, Math.min(n, v));
// quanto o botão anda até o ponteiro e quanto o cartão vira, a partir do centro
const magPull = (dx, dy) => [clamp(dx * .28, 9), clamp(dy * .28, 9)];
const tiltDeg = (px, py, max = 9) => [(.5 - py) * 2 * max, (px - .5) * 2 * max];
console.assert(magPull(100, -10).join() === '9,-2.8000000000000003' && tiltDeg(.5, .5).every(v => v === 0) && tiltDeg(1, 0).join() === '9,9', 'efeitos');

let fxMag = null, fxTilt = null, fxEv = null, fxRaf = 0;
const magOff = () => { if (fxMag) { fxMag.style.translate = ''; fxMag = null; } };
const tiltOff = () => { if (fxTilt) { fxTilt.style.transform = ''; fxTilt.classList.remove('tilting'); fxTilt = null; } };
function fxFrame() {
  fxRaf = 0;
  const e = fxEv; fxEv = null;
  if (!e) return;
  const at = e.target.closest ? e.target : document.body;
  const m = at.closest(FX_MAG), t = at.closest(FX_TILT);
  if (m !== fxMag) { magOff(); fxMag = m?.disabled ? null : m; }
  if (fxMag) { // o retângulo já inclui o deslocamento atual: desconta para o centro não fugir
    const r = fxMag.getBoundingClientRect(), [ox, oy] = (fxMag.style.translate || '0 0').split(' ').map(parseFloat), [x, y] = magPull(e.clientX - (r.left + r.width / 2 - ox), e.clientY - (r.top + r.height / 2 - (oy || 0)));
    fxMag.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  }
  if (t !== fxTilt) { tiltOff(); fxTilt = t; t?.classList.add('tilting'); }
  if (fxTilt) {
    const r = fxTilt.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height, [a, b] = tiltDeg(px, py);
    fxTilt.style.transform = `perspective(700px) rotateX(${a.toFixed(2)}deg) rotateY(${b.toFixed(2)}deg) scale(1.03)`;
  }
}
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !fxOn()) return;
  fxEv = e; fxRaf ||= requestAnimationFrame(fxFrame);
}, { passive: true });
const fxLeave = () => { magOff(); tiltOff(); fxEv = null; };
document.documentElement.addEventListener('pointerleave', fxLeave); addEventListener('blur', fxLeave);
function fxPaint() { document.documentElement.classList.toggle('fx', fxOn()); if (!fxOn()) fxLeave(); }
new MutationObserver(fxPaint).observe(document.documentElement, { attributeFilter: ['data-anim'] });
fxMouse.addEventListener('change', fxPaint); fxCalm.addEventListener('change', fxPaint); fxPaint();

// ---- rolagem: aparecer ao chegar, topo que se recolhe, voltar ao topo ----
// Tudo nasce visível; só o que o navegador confirma estar abaixo da tela é escondido, e volta ao entrar.
const RV = '.hsec, .hcards, .card, .row, .gtiles button';
const rvIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.remove('rv'); rvIO.unobserve(e.target); }
  else if (e.boundingClientRect.top > innerHeight && set.anim !== 'off' && !fxCalm.matches) e.target.classList.add('rv');
  else if (e.boundingClientRect.bottom < 0) { e.target.classList.remove('rv'); rvIO.unobserve(e.target); } // passou direto (Fim, voltar ao topo)
}), { rootMargin: '0px 0px -6% 0px' });
const rvWatch = n => { if (n.nodeType !== 1) return; if (n.matches(RV)) rvIO.observe(n); n.querySelectorAll(RV).forEach(x => rvIO.observe(x)); };
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(rvWatch))).observe(document.querySelector('main'), { childList: true, subtree: true });
rvWatch(document.querySelector('main'));

const toTop = $('totop'); // fica no topo, ao lado do nome da tela: nada flutua sobre as músicas
toTop.onclick = () => scrollTo({ top: 0, behavior: fxCalm.matches || set.anim === 'off' ? 'instant' : 'smooth' });
// PC: barra de rolagem da página por cima do fundo (a do navegador reserva uma tira sem a cor da capa). Dá para arrastar.
const sbar = el('div'), sthumb = el('i'); sbar.id = 'sbar'; sbar.setAttribute('aria-hidden', 'true'); sbar.append(sthumb); document.body.append(sbar);
const sbMax = () => document.documentElement.scrollHeight - innerHeight;
function sbPaint() {
  const max = sbMax(), h = sbar.clientHeight, t = Math.max(44, h * innerHeight / (max + innerHeight));
  sbar.classList.toggle('none', max < 4);
  sthumb.style.height = t + 'px'; sthumb.style.transform = `translateY(${max > 0 ? scrollY / max * (h - t) : 0}px)`;
}
sthumb.onpointerdown = e => { if (e.button) return; e.preventDefault(); sthumb.setPointerCapture(e.pointerId); sbar.classList.add('drag'); const y0 = e.clientY, s0 = scrollY;
  sthumb.onpointermove = m => scrollTo({ top: s0 + (m.clientY - y0) / Math.max(1, sbar.clientHeight - sthumb.offsetHeight) * sbMax(), behavior: 'instant' }); };
sthumb.onpointerup = sthumb.onpointercancel = () => { sthumb.onpointermove = null; sbar.classList.remove('drag'); };
new ResizeObserver(sbPaint).observe(document.body); addEventListener('resize', sbPaint);
let scRaf = 0;
function onScroll() {
  scRaf = 0;
  const y = scrollY, max = sbMax(); sbPaint();
  document.documentElement.classList.toggle('scrolled', y > 70);
  if (y > 70) $('stitle').textContent = document.querySelector('main h1')?.textContent.replace(/\.$/, '') || '';
  toTop.hidden = y <= 70; toTop.style.setProperty('--p', max > 0 ? Math.min(1, y / max) : 0);
}
addEventListener('scroll', () => scRaf ||= requestAnimationFrame(onScroll), { passive: true });

// ---- pontas das fileiras: somem aos poucos só do lado que ainda tem mais para ver ----
const ROWS = '.hscroll, .gchips';
const edges = e => { const r = e.scrollWidth - e.clientWidth - e.scrollLeft; e.classList.toggle('fl', e.scrollLeft > 4); e.classList.toggle('fr', r > 4); };
const edgeRO = new ResizeObserver(es => es.forEach(e => edges(e.target)));
const edgeWatch = n => { if (n.nodeType !== 1) return; if (n.matches(ROWS)) edgeRO.observe(n); n.querySelectorAll(ROWS).forEach(x => edgeRO.observe(x)); };
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(edgeWatch))).observe(document.querySelector('main'), { childList: true, subtree: true });
edgeWatch(document.querySelector('main'));
document.addEventListener('scroll', e => { if (e.target.matches?.(ROWS)) edges(e.target); }, { capture: true, passive: true });

// ---- setas das prateleiras (a barra de rolagem some) ----
const shelfOf = s => s?.querySelector('.hscroll');
document.addEventListener('pointerover', e => { const s = e.target.closest?.('.hsec'), h = shelfOf(s); if (h) s.classList.toggle('ovf', h.scrollWidth > h.clientWidth + 4); }, { passive: true });
document.addEventListener('click', e => { const b = e.target.closest?.('.harr button'); if (!b) return; const h = shelfOf(b.closest('.hsec')); h?.scrollBy({ left: +b.dataset.d * h.clientWidth * .85, behavior: set.anim === 'off' || fxCalm.matches ? 'instant' : 'smooth' }); });

// ---- menu suspenso do perfil ----
const meMenu = $('memenu'), meBtn = $('mebtn');
// com foto, a foto; sem foto, o ícone de pessoa no traço dos outros botões
function meIcon() { if (prof().photo) return profAvatar(); const a = el('span', 'meic'); a.innerHTML = ic('user'); return a; }
function mePaint() { meBtn.replaceChildren(meIcon()); }
function meOpen(on) {
  if (on === !meMenu.hidden) return;
  if (!on) { const inside = meMenu.contains(document.activeElement); meMenu.hidden = true; meBtn.setAttribute('aria-expanded', 'false'); if (inside) meBtn.focus({ preventScroll: true }); return; }
  closeNotes();
  const P = prof(), cfg = c => () => { $('setbtn').click(); setCatShow(c, true); }, Y = rwYears()[0];
  const head = el('div', 'mehead'), x = el('span'); x.append(el('b', null, P.name || T('profNoName')), el('small', null, fmtListen(stats.total))); head.append(meIcon(), x);
  const item = (icon, label, fn, sub) => { const b = el('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.innerHTML = ic(icon); b.append(el('span', null, label)); if (sub) b.append(el('small', null, sub)); b.onclick = () => { meOpen(false); fn(); }; return b; };
  const got = badgeList();
  meMenu.replaceChildren(head, item('user', T('scAccount'), cfg('acc')), item('brush', T('scLook'), cfg('look')), item('globe', T('sLang'), cfg('lang'), langOwn(set.lang)),
    item('trophy', T('bdTitle'), openBadges, `${got.filter(b => b.got).length}/${got.length}`), ...(Y ? [item('gift', T('rwTitle', Y), () => openRw(Y))] : []),
    item('alarm', T('alMenu'), openAlarm, alarmCfg().on ? alarmCfg().h : ''), item('quiz', T('scHelp'), cfg('help')), item('refresh', T('updCheck'), () => checkUpdate(true), APP_VERSION));
  meMenu.hidden = false; meBtn.setAttribute('aria-expanded', 'true');
}
meBtn.onclick = e => { meOpen(meMenu.hidden); if (e.detail === 0) meMenu.querySelector('button')?.focus(); }; // pelo teclado, o foco entra no menu
document.addEventListener('pointerdown', e => { if (!e.target.closest('#memenu, #mebtn')) meOpen(false); });
meMenu.onkeydown = e => {
  const l = [...meMenu.querySelectorAll('button')], i = l.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[e.key];
  if (to != null) { e.preventDefault(); l.at(to % l.length).focus(); } else if (e.key === 'Escape') { e.stopPropagation(); meOpen(false); } else if (e.key === 'Tab') meOpen(false);
};
mePaint(); applySettings(); onScroll();
