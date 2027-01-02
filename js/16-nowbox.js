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
function nowLy() {
  const box = $('nbly'); if (!box) return;
  const mine = lyFor && lyFor === queue[idx]?.id, i = Math.max(lyIdx, 0), from = Math.max(0, i - 1);
  box.replaceChildren(...(mine ? lyLines.slice(from, from + 4).map((l, j) => el('p', from + j === lyIdx ? 'on' : null, l.el.firstChild?.textContent || l.el.textContent)) : []));
}
$('nbplay').onclick = () => queue[idx] ? toggle() : nbT && playFrom([nbT], 0);
$('nbart').onclick = () => queue[idx] ? tryOpenNp() : nbT && playFrom([nbT], 0);
$('nbqueue').onclick = () => qpOpen(true);
$('nbrec').onclick = () => openRec();
nowPaint();
Promise.resolve(offReady).then(nowPaint);
