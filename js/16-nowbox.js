// ---------- Quadro "Tocando agora" dos estilos Trilho (lateral) e Imersivo (destaque da Home) ----------
let nbT = null; // o que o quadro mostra: a música atual ou, parado, a última ouvida
function nowPaint() {
  const box = $('nowbox'); if (!box) return;
  const cur = queue[idx];
  nbT = cur || recentTracks()[0] || libTracks()[0] || null;
  box.hidden = !nbT; if (!nbT) return;
  $('nbart').src = coverOf(nbT) || letterArt(nbT); $('nbtitle').textContent = nbT.title; $('nbartist').textContent = nbT.artist;
  const next = cur ? [...upNext, ...queue.slice(idx + 1, idx + 4)].slice(0, 3) : [];
  $('nbnextbox').hidden = !next.length;
  $('nbnext').replaceChildren(...next.map(t => { const b = el('button'), i = el('img'), d = el('span'); i.alt = ''; i.src = coverOf(t) || letterArt(t); d.append(el('b', null, t.title), el('small', null, t.artist)); b.append(i, d);
    b.onclick = () => { const u = upNext.indexOf(t); if (u >= 0) { upNext.splice(u, 1); queue.splice(idx + 1, 0, t); } const k = queue.indexOf(t, idx + 1); if (k > 0) start(k, true); }; return b; }));
  nowLy();
}
// A tela da música só acompanha a letra enquanto está aberta; o quadro tem a própria conta.
let nbI = -2, nbLines = null;
function nowLy() {
  const t = queue[idx], lines = t && lyFor === t.id && !follow ? lyLines : [];
  const at = ytInAd() ? -1 : (curTime() || 0) + lyOff + LY_LEAD * playRate();
  let i = -1; while (i + 1 < lines.length && lines[i + 1].t <= at) i++;
  if (i === nbI && lines === nbLines) return;
  nbI = i; nbLines = lines; const from = Math.max(0, i - 1);
  $('nbly').replaceChildren(...lines.slice(from, from + 4).map((l, j) => { const b = el('button', from + j === i ? 'on' : null, l.text); b.onclick = () => { l.el.onclick(); nowLy(); }; return b; })); // tocar na linha leva a música até ela
}
setInterval(() => { if (!document.hidden && $('nowbox').getClientRects().length && !$('np').classList.contains('open')) nowLy(); }, 200);
$('nbplay').onclick = () => queue[idx] ? toggle() : nbT && playFrom([nbT], 0);
$('nbart').onclick = () => queue[idx] ? tryOpenNp() : nbT && playFrom([nbT], 0);
$('nbqueue').onclick = () => qpOpen(true);
$('nbrec').onclick = () => openRec();
nowPaint();
Promise.resolve(offReady).then(nowPaint);
