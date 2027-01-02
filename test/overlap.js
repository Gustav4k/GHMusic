// Procura sobreposição na tela (usado pelo e2e): roda dentro da página e devolve a lista do que está um em cima do outro.
// Compara textos e botões entre si e com a área dos botões da janela do Windows; conteúdo que passa por trás do topo e do player não conta.
module.exports = `(() => {
  const desk = document.documentElement.classList.contains('desk'), W = innerWidth, H = innerHeight, out = [];
  const z = window.ghm ? +getComputedStyle(document.documentElement).getPropertyValue('--z') || 1 : 1;
  const clips = new Map(), clip = p => { if (!clips.has(p)) clips.set(p, getComputedStyle(p).overflowY !== 'visible' ? p.getBoundingClientRect() : null); return clips.get(p); };
  const box = e => { // só a parte que aparece: o que está rolado para fora de uma caixa não conta
    let m = e; if (!e.matches('button, a, input, nav, footer, header') && !e.firstElementChild && e.textContent.trim()) { m = document.createRange(); m.selectNodeContents(e); } // texto: só as letras, não a caixa
    const r = m.getBoundingClientRect(), o = { l: r.left, t: r.top, r: r.right, b: r.bottom, e };
    for (let p = m === e ? e.parentElement : e; p && p !== document.body; p = p.parentElement) { const q = clip(p); if (q) { o.l = Math.max(o.l, q.left); o.t = Math.max(o.t, q.top); o.r = Math.min(o.r, q.right); o.b = Math.min(o.b, q.bottom); } }
    return o;
  };
  const seen = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('.rv');
  const name = e => (e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : e.tagName) + ' "' + (e.textContent || '').trim().slice(0, 18) + '"';
  const hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
  const items = root => [...root.querySelectorAll('button, a, input, h1, h2, h3, b, small, p, span, label, time, div, li')].filter(e => {
    const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > H || !r.width) return false;
    if (!seen(e) || e.closest('.art, .mosaic, .fan, .peek, .disc, .lyin, svg, .hscroll .mini') && !e.matches('.hscroll .mini')) return false;
    if (e.closest('.posters') && e.matches('.mini')) return false; // parede: capas coladas ou inclinadas de propósito
    return e.matches('button, a, input') || (!e.firstElementChild && e.textContent.trim());
  }).map(box).filter(r => r.r - r.l > 1 && r.b - r.t > 1);
  const pairs = (list, where) => { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (!a.e.contains(b.e) && !b.e.contains(a.e) && hit(a, b)) out.push(where + ': ' + name(a.e) + ' x ' + name(b.e)); } };
  const outside = (list, where) => list.forEach(a => (a.l < -2 || a.r > W + 2) && !a.e.closest('.hscroll, .gchips, .settabs, .qptabs, .styles') && out.push(where + ' fora da tela: ' + name(a.e)));
  const win = desk ? { l: W - 138 / z, t: 0, r: W, b: 34 / z, e: document.createElement('i') } : null; if (win) win.e.id = 'botoes-da-janela';
  const d = [...document.querySelectorAll('dialog[open]')].at(-1);
  if (d) { // só o que aparece na janela (o resto está rolado)
    const v = box(d), body = d.id === 'settings' && W > 760 ? box(document.getElementById('setbody')) : v, l = items(d).filter(r => r.t >= v.t - 1 && r.b <= v.b + 1 && (!r.e.closest('#setbody') || r.b <= body.b));
    pairs(l, d.id); outside(l, d.id); return [...new Set(out)];
  }
  const np = document.getElementById('np');
  if (np.classList.contains('open')) {
    const l = items(np.querySelector('.npbar')), c = ['.npbar', '.nptxt', '.npfoot', '.ly'].map(q => np.querySelector(q)).filter(seen).map(box);
    pairs([...l, ...(win ? [win] : [])], 'tela da música, topo'); pairs(items(np.querySelector('.npleft')), 'tela da música'); pairs(c, 'tela da música, blocos'); outside([...l, ...items(np.querySelector('.npleft'))], 'tela da música');
    return [...new Set(out)];
  }
  const head = box(document.querySelector('header')), foot = box(document.querySelector('footer')), nav = box(document.querySelector('nav')), side = foot.t < 10;
  const chrome = [...items(document.querySelector('header')), ...items(document.querySelector('nav')), ...items(document.querySelector('footer'))];
  pairs([...chrome, ...(win ? [win] : [])], 'topo, menu e player'); pairs([nav, foot], 'menu x player'); outside(chrome, 'topo, menu e player');
  if (nav.b > H + 2 || foot.b > H + 2) out.push('menu ou player abaixo da tela');
  const bottom = side ? H : Math.min(foot.t, nav.t > H / 2 ? nav.t : H), main = items(document.querySelector('main')).filter(r => r.t >= head.b - 1 && r.b <= bottom);
  pairs(main, 'conteúdo'); outside(main, 'conteúdo');
  for (const q of ['#djsay', '#ytbox', '#toast']) { const e = document.querySelector(q); if (e && seen(e) && e.offsetWidth && !e.classList.contains('off')) { const o = box(e); if (o.r - o.l > 1) chrome.forEach(c => hit(o, c) && out.push(q + ' sobre ' + name(c.e))); } } // o que flutua nunca cobre um botão
  return [...new Set(out)];
})()`;
