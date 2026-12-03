// Mini player: tudo que vem da janela principal entra como texto (textContent), nunca como HTML.
const I = {
  play: '<path class="f" d="M8 5.2v13.6c0 .8.9 1.3 1.6.8l10.2-6.8a1 1 0 0 0 0-1.6L9.6 4.4C8.9 3.9 8 4.4 8 5.2z"/>',
  pause: '<rect class="f" x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect class="f" x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/>',
  prev: '<path d="M6 5v14"/><path class="f" d="M19 5.9v12.2c0 .8-.9 1.3-1.6.8l-8.6-6.1a1 1 0 0 1 0-1.6l8.6-6.1c.7-.5 1.6 0 1.6.8z"/>',
  next: '<path d="M18 5v14"/><path class="f" d="M5 5.9v12.2c0 .8.9 1.3 1.6.8l8.6-6.1a1 1 0 0 0 0-1.6L6.6 5.1C5.9 4.6 5 5.1 5 5.9z"/>',
  heart: '<path d="M12 20.2s-7.6-4.6-9.3-9.4C1.6 7.6 3.6 4.6 6.8 4.6c2.2 0 3.6 1.4 5.2 3.3 1.6-1.9 3-3.3 5.2-3.3 3.2 0 5.2 3 4.1 6.2-1.7 4.8-9.3 9.4-9.3 9.4z"/>',
  heartF: '<path class="f" d="M12 20.2s-7.6-4.6-9.3-9.4C1.6 7.6 3.6 4.6 6.8 4.6c2.2 0 3.6 1.4 5.2 3.3 1.6-1.9 3-3.3 5.2-3.3 3.2 0 5.2 3 4.1 6.2-1.7 4.8-9.3 9.4-9.3 9.4z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const $ = id => document.getElementById(id);
$('prev').innerHTML = ic('prev'); $('next').innerHTML = ic('next'); $('x').innerHTML = ic('close');
document.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => window.mini.cmd(b.dataset.cmd));
// Arrastar: segure qualquer parte fora dos botões e mova (a janela acompanha o ponteiro).
let drag = null;
const bar = $('bar');
bar.addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target.closest('button')) return;
  drag = { x: e.screenX, y: e.screenY, moved: false }; bar.setPointerCapture(e.pointerId); document.body.classList.add('drag');
});
bar.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.screenX - drag.x, dy = e.screenY - drag.y;
  if (!dx && !dy) return;
  drag.x = e.screenX; drag.y = e.screenY; drag.moved = true;
  window.mini.move(dx, dy);
});
const dragEnd = () => { if (drag?.moved) window.mini.moved(); drag = null; document.body.classList.remove('drag'); };
bar.addEventListener('pointerup', dragEnd); bar.addEventListener('pointercancel', dragEnd);
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
window.mini.onPos((pos, dur) => {
  $('cur').textContent = fmt(Math.min(pos, dur || pos)); $('dur').textContent = fmt(dur);
  $('fill').style.transform = `scaleX(${dur ? Math.min(1, pos / dur) : 0})`;
});
window.mini.onState(s => {
  document.documentElement.classList.toggle('light', !!s.light);
  document.documentElement.dataset.anim = s.anim || 'full';
  if ($('t').textContent !== (s.title || 'GHMusic')) for (const e of [$('t'), $('a'), $('img')]) { e.classList.remove('swap'); void e.offsetWidth; e.classList.add('swap'); } // música nova
  document.documentElement.style.setProperty('--hot', s.hot);
  $('t').textContent = s.title || 'GHMusic';
  $('a').textContent = s.artist || '';
  $('cover').title = s.open;
  const img = $('img');
  if (s.art) { if (img.getAttribute('src') !== s.art) img.src = s.art; img.hidden = false; } else { img.removeAttribute('src'); img.hidden = true; }
  $('play').innerHTML = ic(s.playing ? 'pause' : 'play');
  $('fav').hidden = !s.canFav;
  $('fav').innerHTML = ic(s.fav ? 'heartF' : 'heart'); $('fav').setAttribute('aria-pressed', !!s.fav);
  document.body.classList.add('on');
});
