// ---------- Qual música é essa? ----------
// Toca um trecho de uma música sua e você escolhe entre quatro nomes. Usa um <audio> à parte: o player, a fila,
// a notificação e o tempo ouvido não mudam (e nada fora desta janela entrega a resposta).
const QZ_ROUNDS = 10, QZ_SECS = 10;
const qzName = t => simTitle(t.title) || t.title.toLowerCase().trim();
// um nome por título: duas opções nunca têm o mesmo nome
const qzPool = lists => [...new Map(lists.flat().filter(t => t?.id && t.title).map(t => [qzName(t), t])).values()];
const qzPoints = secs => 100 + Math.round(100 * Math.max(0, 1 - secs / QZ_SECS)); // quanto mais rápido, mais pontos
console.assert(qzPool([[{ id: 'a', title: 'Song' }, { id: 'b', title: 'song (Live)' }], [{ id: 'c', title: 'Other' }, null, { id: 'd' }]]).length === 2, 'qzPool');
console.assert(qzPoints(0) === 200 && qzPoints(5) === 150 && qzPoints(60) === 100, 'qzPoints');
// só o que está nas suas playlists (favoritas inclusive): é a base de tudo que o jogo pergunta
const qzMine = () => qzPool([favs, ...playlists.map(p => p.tracks)]).filter(t => !isBlocked(t));
const qzBest = () => +localStorage.getItem('ghm-quiz') || 0;
// 7 perguntas das suas e 3 parecidas (mais parecidas se você tem poucas); o resto fica de reserva
function qzMix(mine, near) {
  const a = shuffleArr(mine.slice()), b = shuffleArr(near.slice()), n = Math.min(b.length, Math.max(3, QZ_ROUNDS - a.length)), m = QZ_ROUNDS - n;
  return [...shuffleArr([...a.slice(0, m), ...b.slice(0, n)]), ...shuffleArr([...a.slice(m), ...b.slice(n)])].map(t => ({ t, wrong: [] }));
}
{
  const list = (k, n) => Array.from({ length: n }, (_, i) => ({ k })), count = (m, n) => qzMix(list('m', m), list('n', n)).slice(0, 10).filter(q => q.t.k === 'm').length;
  console.assert(count(20, 20) === 7 && count(2, 20) === 2 && count(20, 0) === 10, 'qzMix');
}
// o DJ olha o seu gosto: artistas das suas playlists (os que você mais ouve primeiro) e o que toca na rádio deles
async function qzNear(mine) {
  const own = new Map(mine.filter(t => !t.local && t.artist).map(t => [norm(firstArtist(t.artist)), firstArtist(t.artist)]));
  const liked = djProfile().top.filter(a => own.has(norm(a))).slice(0, 10);
  const seeds = shuffleArr([...new Set([...liked, ...shuffleArr([...own.values()]).slice(0, Math.max(0, 6 - liked.length))])]).slice(0, 4);
  const arts = (await Promise.all(seeds.map(n => dzArtist(n).then(a => a && artistLike(a.name, n) ? a : null).catch(() => null)))).filter(Boolean);
  const list = (await Promise.all(arts.map(a => dzTracks(`artist/${a.id}/radio?limit=15`).catch(() => [])))).flat();
  const have = new Set(mine.map(qzName));
  return qzPool([list]).filter(t => !have.has(qzName(t)) && !isBlocked(t)).map(t => ({ ...t, near: true }));
}
const QZ_SYSTEM = `You prepare a "name that song" quiz inside the GHMusic app. Write 12 questions. Each question is one real, existing song (artist and title exactly as on streaming services) plus 3 wrong options: other real songs that are plausible (same style, era and language), never with the same title.
About 8 answers must be songs copied exactly from "playlist_songs"; the others must be songs closely related to that taste that are NOT in that list. Do not repeat answers and do not favour one artist.`;
const QZ_SONG = { artist: { type: 'string' }, title: { type: 'string' } };
const QZ_SCHEMA = { type: 'object', additionalProperties: false, required: ['questions'], properties: { questions: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['artist', 'title', 'wrong'], properties: {
  ...QZ_SONG, wrong: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['artist', 'title'], properties: QZ_SONG } } } } } } };
// a resposta vem de fora: só textos curtos, sem título repetido; música sua vira a sua faixa, a outra fica como "parecida"
function qzClean(out, mine) {
  const song = x => typeof x?.title === 'string' && typeof x.artist === 'string' && x.title.trim() ? { id: 'ai', title: x.title.trim().slice(0, 200), artist: x.artist.trim().slice(0, 200) } : null;
  const list = v => Array.isArray(v) ? v.slice(0, 15) : [], seen = new Set(), qs = [];
  for (const q of list(out?.questions)) {
    const s = song(q);
    if (!s || seen.has(qzName(s))) continue;
    seen.add(qzName(s));
    const t = mine.find(m => qzName(m) === qzName(s) && artistLike(m.artist, s.artist)) || { ...s, near: true };
    if (!isBlocked(t)) qs.push({ t, wrong: qzPool([list(q.wrong).map(song)]).filter(w => qzName(w) !== qzName(t)).slice(0, 3) });
  }
  return qs;
}
{
  const r = qzClean({ questions: [{ artist: 'A', title: 'One', wrong: [{ artist: 'B', title: 'one' }, { artist: 'B', title: 'Two' }, { title: 3 }, null] }, { artist: 'A', title: 'One', wrong: [] }, { artist: 'C', title: '' }, 7] }, []);
  console.assert(r.length === 1 && r[0].t.near && r[0].wrong.length === 1 && r[0].wrong[0].title === 'Two', 'qzClean');
}
async function qzAI(mine) {
  const p = djProfile();
  return qzClean(await aiJSON(QZ_SYSTEM, JSON.stringify({
    playlist_songs: shuffleArr(mine.filter(t => !t.local)).slice(0, 60).map(t => `${t.artist} — ${t.title}`), top_artists: p.top.slice(0, 20), often_skipped: p.skipped.slice(0, 10),
  }), QZ_SCHEMA), mine);
}
const qzA = new Audio();
let qz = null, qzBlob = '', qzResume = null;

async function qzSound(t) { // { url, random } ou null; random: arquivo inteiro, começa num ponto qualquer
  const blob = await audioBlob(t);
  if (blob) return { url: URL.createObjectURL(blob), random: true };
  if (t.id.startsWith('it_') && t.src) return { url: t.src };
  if (t.id.startsWith('dz_') && t.src && Date.now() - t.srcAt < 6e5) return { url: t.src }; // prévia do Deezer vence logo
  if (canOffline(t)) return { url: t.src, random: true }; // Audius: música inteira
  // o resto (Spotify, YouTube, SoundCloud, Deezer): a prévia oficial de 30 s do catálogo do iTunes, se for a mesma música
  const list = await itj(`search?term=${encodeURIComponent(firstArtist(t.artist) + ' ' + cleanTitle(t.title))}&media=music&entity=song&limit=8`).catch(() => []);
  const hit = list.filter(x => x.previewUrl).map(fromItunes).find(x => isSameTrack(x, t));
  return hit ? { url: hit.src, cover: hit.cover } : null;
}
function qzSilence() {
  qzA.pause(); qzA.removeAttribute('src'); qzA.load();
  if (qzBlob) URL.revokeObjectURL(qzBlob);
  qzBlob = '';
}
function qzBar(on) { const f = $('qzfill'); f.classList.remove('on'); if (on) { void f.offsetWidth; f.classList.add('on'); } }
function qzScreen({ info = '', msg = '', go = '', stage = false, opts = [] }) {
  $('qzinfo').textContent = info; $('qzmsg').textContent = msg;
  $('qzgo').textContent = go; $('qzgo').hidden = !go;
  $('qzstage').hidden = !stage;
  $('qzopts').replaceChildren(...opts);
}
function openQuiz() {
  qz = null; qzSilence();
  const any = qzMine().length;
  qzScreen(!any ? { info: T('qzFew') } : { info: T('qzIntro', QZ_ROUNDS), msg: qzBest() ? T('qzBest', qzBest()) : '', go: T('qzStart'), opts: [coverFan(qzMine())] });
  $('quizdlg').showModal();
}
const qzWait = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, []))]); // internet lenta não prende o jogo
async function qzStart() {
  const mine = qzMine();
  if (!mine.length) return openQuiz();
  if (idx >= 0 && !isPaused()) { qzResume = playSeq; wantPlay = false; dropHold(); pausePlayer(); } // volta ao fechar o jogo
  const g = qz = { round: 0, score: 0, hits: 0, left: [], total: 0, note: '' };
  qzScreen({ msg: T('qzBuilding') });
  const ai = set.dj && djKey && canFetch() ? qzWait(qzAI(mine).catch(e => { if (e?.auth) g.note = T('djKeyErr', aiName()); return []; }), 30000) : [];
  const [picked, near] = await Promise.all([ai, qzWait(qzNear(mine).catch(() => []), 12000)]);
  if (qz !== g) return; // fecharam enquanto o DJ montava
  g.pool = qzPool([mine, near]);
  // o que a IA mandou vai na frente; o sorteio do DJ completa (ou faz tudo, sem IA)
  const have = new Set(picked.map(q => qzName(q.t))), playing = queue[idx] && qzName(queue[idx]); // a do player aparece lá atrás: não vira pergunta
  const all = [...picked, ...qzMix(mine, near).filter(q => !have.has(qzName(q.t)))].filter(q => qzName(q.t) !== playing);
  if (g.pool.length < 4 || !all.length) { qz = null; return qzScreen({ info: T('qzFew') }); }
  g.left = all.reverse(); g.total = Math.min(QZ_ROUNDS, all.length); // pop() tira da frente
  qzNext();
}
const qzHead = () => T('qzRound', qz.round, qz.total, qz.score);
async function qzPlay(from) { // toca o trecho (de novo)
  qzA.currentTime = from; qzA.volume = Math.max(.2, savedVol());
  await qzA.play(); qzBar(true);
}
async function qzNext() {
  const g = qz;
  if (!g) return;
  if (g.round === g.total) return qzEnd();
  g.round++; g.answered = false; g.cur = null; g.art = ''; g.t0 = 0; qzSilence(); qzBar(false);
  $('qzcover').hidden = true;
  qzScreen({ info: qzHead(), msg: T('qzLoading'), stage: true });
  for (let misses = 0; misses < 8 && g.left.length; misses++) {
    const q = g.left.pop(), t = q.t, s = await qzSound(t).catch(() => null);
    if (qz !== g) { if (s?.url.startsWith('blob:')) URL.revokeObjectURL(s.url); return; } // fecharam o jogo
    if (!s) continue;
    qzSilence();
    if (s.url.startsWith('blob:')) qzBlob = s.url;
    qzA.src = s.url;
    const ok = await new Promise(res => { qzA.onloadedmetadata = () => res(true); qzA.onerror = () => res(false); setTimeout(() => res(false), 12000); });
    if (qz !== g) return;
    if (!ok) continue;
    g.cur = t; g.art = coverOf(t) || s.cover || '';
    g.from = s.random && qzA.duration > 40 && isFinite(qzA.duration) ? qzA.duration * (.2 + Math.random() * .5) : 0;
    const used = new Set([t, ...q.wrong].map(qzName));
    const others = [...q.wrong, ...shuffleArr(g.pool.filter(x => !used.has(qzName(x)))).slice(0, 3 - q.wrong.length)];
    qzScreen({ info: qzHead(), msg: g.round === 1 ? g.note : '', stage: true, opts: shuffleArr([t, ...others]).map(o => {
      const b = el('button'); b.type = 'button'; b.dataset.right = o === t;
      const tx = el('span'); tx.append(el('b', null, o.title), el('small', null, o.artist || ''));
      b.append(tx); b.onclick = () => qzAnswer(b);
      return b;
    }) });
    await qzPlay(g.from).catch(() => {}); // sem permissão de tocar sozinho: o botão redondo toca
    if (qz === g) { g.t0 = performance.now(); $('qzorb').focus({ preventScroll: true }); }
    return;
  }
  if (g.round === 1 || g.left.length) { qzScreen({ info: qzHead(), msg: T('qzNoSound'), go: T('qzRedo') }); qz = null; return; }
  g.round--; g.total = g.round; qzEnd(); // acabaram as músicas com trecho
}
function qzAnswer(btn) {
  const g = qz;
  if (!g || g.answered) return;
  g.answered = true;
  const right = btn.dataset.right === 'true', pts = right ? qzPoints((performance.now() - (g.t0 || performance.now())) / 1000) : 0;
  g.score += pts; g.hits += right;
  for (const b of $('qzopts').children) {
    const yes = b.dataset.right === 'true';
    b.disabled = true;
    if (yes || b === btn) { b.className = yes ? 'ok' : 'no'; b.insertAdjacentHTML('beforeend', ic(yes ? 'check' : 'close')); } // o ícone vale para quem não distingue as cores
  }
  if (g.art) { $('qzcover').src = g.art; $('qzcover').hidden = false; }
  $('qzinfo').textContent = qzHead();
  $('qzmsg').textContent = (right ? T('qzRight', pts) : T('qzWrong', g.cur.title)) + (g.cur.near ? ' · ' + T('qzRel') : '');
  $('qzgo').textContent = T(g.round === g.total ? 'qzSee' : 'qzNext'); $('qzgo').hidden = false;
  $('qzgo').focus({ preventScroll: true });
  $('qzgo').scrollIntoView({ block: 'nearest' });
}
function qzEnd() {
  const g = qz; qz = null; qzSilence();
  const record = g.score > qzBest();
  if (record) localStorage.setItem('ghm-quiz', g.score);
  qzScreen({ info: T('qzEnd', g.score, g.hits, g.total), msg: record ? T('qzNewBest') : T('qzBest', qzBest()), go: T('qzRedo') });
}
qzA.ontimeupdate = () => { if (qz && qzA.currentTime - qz.from >= QZ_SECS && !qzA.paused) qzA.pause(); };
qzA.onpause = () => $('qzfill').style.animationPlayState = 'paused';
qzA.onplaying = () => $('qzfill').style.animationPlayState = '';
$('qzorb').onclick = () => qz?.cur && qzPlay(qz.from).then(() => { qz.t0 ||= performance.now(); }).catch(() => {});
$('qzgo').onclick = () => (qz?.answered ? qzNext() : qzStart());
$('quizdlg').addEventListener('close', () => {
  if ($('quizdlg').open) return; // o aviso de fechado chega atrasado: não derruba uma partida nova
  qz = null; qzSilence();
  // volta a música que estava tocando, se nada mais assumiu o player (despertador, controle remoto…)
  if (qzResume === playSeq && !wantPlay && !ringing) { wantPlay = true; kickTries = 0; resume(); }
  qzResume = null;
});

// ---------- Rádio desta música ----------
// parecidas com ESTA música: com chave, a IA escolhe; sem ela, a rádio do artista no Deezer (ele e parecidos)
const srPick = (list, t) => spread(uniqBy(list.filter(x => !isSameTrack(x, t) && !isBlocked(x)), qzName)).slice(0, 20);
{
  const t = { id: 'a', title: 'Alvo', artist: 'Ana' }, r = srPick([{ id: 'b', title: 'Alvo (Live)', artist: 'Ana' }, { id: 'c', title: 'Um', artist: 'Bia' }, { id: 'd', title: 'um', artist: 'Bia' }, { id: 'e', title: 'Dois', artist: 'Caio' }], t);
  console.assert(r.map(x => x.id).join() === 'c,e', 'srPick');
}
// quem pode ser o artista: o da faixa, o do "Original - Título (Remix)" e o convidado
const srNames = t => { const parts = (t.title || '').split(/\s[-–—]\s/), feat = t.title?.match(/\b(?:feat|ft)\.?\s+([^()\[\]]+)/i)?.[1];
  return [...new Set([t.artist, parts.length > 1 ? parts[0] : '', feat].map(s => firstArtist(s || '').trim()).filter(Boolean))]; };
console.assert(srNames({ title: 'Justice - Flower (feat. Bia)', artist: 'Tom' }).join() === 'Tom,Justice,Bia', 'srNames');
async function songSimilar(t) {
  const found = [];
  if (set.dj && djKey) try {
    const out = await aiJSON(DJ_SYSTEM, JSON.stringify({ request: `songs closely related to "${t.artist} — ${t.title}" (same style, mood and era); do not include that song`, language: langEn(set.lang) }), DJ_SCHEMA);
    await pool((out?.picks || []).slice(0, 15), 4, async x => { const y = await dzFind(String(x.artist), String(x.title)).catch(() => null); if (y) found.push(y); });
  } catch (e) { if (e?.auth) toast(T('djKeyErr', aiName())); }
  if (found.length < 8) for (const name of srNames(t)) {
    const a = await dzArtist(name).catch(() => null);
    if (!a || !artistLike(a.name, name)) continue;
    const radio = await dzTracks(`artist/${a.id}/radio?limit=40`).catch(() => []);
    found.push(...radio);
    if (radio.length) break; // artista pequeno pode estar no catálogo sem ter rádio
  }
  // sem rádio em lugar nenhum: sendo do Audius, vale o que está em alta no mesmo gênero
  if (srPick(found, t).length < 8 && canOffline(t)) {
    const genre = (await fetchT(`${API}/tracks/${encodeURIComponent(t.id)}?${APP}`).then(r => r.json()).catch(() => null))?.data?.genre;
    if (genre) found.push(...shuffleArr(await audius(`/tracks/trending?genre=${encodeURIComponent(genre)}&time=month`).catch(() => [])));
  }
  return srPick(found, t);
}
async function songRadio(t) {
  if (djBusy) return toast(T('srBusy'));
  djBusy = true; toast(T('srMaking', t.title));
  const picked = chosenSeq;
  const list = await songSimilar(t).catch(() => []);
  djBusy = false;
  if (!list.length) return toast(T('srNone'));
  // escolheu outra música enquanto montava: a rádio entra na fila, não passa por cima
  if (chosenSeq !== picked) { upNext.push(...list); qpPaint(); return toast(T('srQueued')); }
  qStop = false; qFrom = T('srFrom', t.title);
  if (queue[idx] && isSameTrack(queue[idx], t) && !isPaused()) { queue = [queue[idx], ...list]; idx = 0; qpPaint(); } // continua tocando
  else { queue = [t, ...list]; start(0, true); }
  toast(T('srReady', list.length));
}

// ---------- Fila com hora de acabar ----------
// só entra música que toca inteira (prévia de 30 s estragaria a conta)
const ftWhole = t => !isBlocked(t) && t.duration > 20 && (isOff(t) || (navigator.onLine && (!t.preview || !!ytKey || t.id.startsWith('sc_'))));
// várias montagens sorteadas; fica a que chega mais perto do tempo, sem passar de 20 s
function ftFit(list, secs, len, tries = 300) {
  let best = [], bestSum = 0;
  for (let n = 0; n < tries && Math.abs(secs - bestSum) > 5; n++) {
    const pick = []; let sum = 0;
    for (const t of shuffleArr(list.slice())) if (sum + len(t) <= secs + 20) { pick.push(t); sum += len(t); }
    if (Math.abs(secs - sum) < Math.abs(secs - bestSum)) { best = pick; bestSum = sum; }
  }
  return best;
}
console.assert(ftFit([100, 200, 300], 300, d => d).reduce((a, b) => a + b, 0) === 300 && !ftFit([400], 300, d => d).length && ftFit([100], 900, d => d).length === 1, 'ftFit');
const ftClock = at => new Date(at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
const ftSources = () => [{ id: 'all', name: T('ftAll'), tracks: [...favs, ...playlists.flatMap(p => p.tracks)] }, ...alarmSources()];
let ftMin = 30;
function ftPaint(fromInput) {
  [...$('ftpre').children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.min === ftMin));
  if (!fromInput) $('ftmin').value = ftMin || '';
  $('ftinfo').textContent = ftMin ? T('ftEnds', ftMin, ftClock(Date.now() + ftMin * 60000)) : '';
  $('ftgo').disabled = !ftMin;
}
function openFt() {
  const list = ftSources(), src = $('ftsrc');
  src.dataset.title = T('ftSrc'); src.set(list.map(s => [s.id, s.name]), list.some(s => s.id === src.value) ? src.value : 'all');
  $('ftpre').replaceChildren(...[15, 25, 45, 60].map(n => { const b = el('button', null, T('fcMin', n)); b.type = 'button'; b.dataset.min = n; b.onclick = () => { ftMin = n; ftPaint(); }; return b; }));
  ftPaint();
  $('ftdlg').showModal();
}
function ftStart() {
  const src = ftSources().find(s => s.id === $('ftsrc').value);
  const len = t => t.duration / speed;
  const pick = spread(ftFit(uniqBy((src?.tracks || []).filter(ftWhole), qzName), ftMin * 60, len));
  if (!pick.length) { $('ftinfo').textContent = T('ftNone'); return; }
  const sum = pick.reduce((n, t) => n + len(t), 0), end = ftClock(Date.now() + sum * 1000);
  $('ftdlg').close();
  setShuffle(false); setRepeat(false); upNext = [];
  queue = pick; fixedQ = queue; qStop = true; qFrom = T('ftFrom', end); // acaba e para: o DJ não emenda outra
  start(0, true);
  toast(sum < ftMin * 60 - 300 ? T('ftShort', fmtLong(sum)) : T('ftReady', pick.length, fmtLong(sum), end));
}
pickField($('ftsrc'));
$('ftmin').oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3); ftMin = Math.min(600, +e.target.value); ftPaint(true); };
$('ftmin').onkeydown = e => { if (e.key === 'Enter' && ftMin) ftStart(); };
$('ftuntil').onclick = () => openTime(two(new Date(Date.now() + ftMin * 60000).getHours()) + ':' + two(new Date(Date.now() + ftMin * 60000).getMinutes()), h => {
  ftMin = Math.min(600, Math.max(1, Math.round((nextAlarm(h) - Date.now()) / 60000))); ftPaint();
});
$('ftgo').onclick = ftStart;

// ---------- Modo foco ----------
// foco → pausa → foco …; a última rodada de foco não tem pausa depois
const fcNext = f => f.resting ? { ...f, resting: false, round: f.round + 1 } : f.round < f.rounds ? { ...f, resting: true } : null;
{
  let f = { rounds: 2, round: 1, resting: false }; const seen = [];
  for (; f; f = fcNext(f)) seen.push(f.round + (f.resting ? 'p' : 'f'));
  console.assert(seen.join() === '1f,1p,2f', 'fcNext');
}
let focus = null; // { work, rest, rounds, round, resting, end, held }
const fcSet = { work: 25, rest: 5, rounds: 4, ...(() => { try { return JSON.parse(localStorage.getItem('ghm-focus') || '{}'); } catch { return {}; } })() };
const fcLeft = () => fmt(Math.max(0, Math.ceil((focus.end - Date.now()) / 1000)));
function fcChime() {
  try {
    ttsCtx ||= new AudioContext(); ttsCtx.resume();
    [660, 880].forEach((hz, i) => { const o = ttsCtx.createOscillator(), g = ttsCtx.createGain(), at = ttsCtx.currentTime + i * .18; o.frequency.value = hz; g.gain.setValueAtTime(Math.max(.05, savedVol() * .3), at); g.gain.exponentialRampToValueAtTime(.001, at + .35); o.connect(g).connect(ttsCtx.destination); o.start(at); o.stop(at + .36); });
  } catch {}
}
function fcPaint() {
  const run = !!focus;
  $('fcset').hidden = run; $('fcrun').hidden = !run;
  if (run) { $('fcphase').textContent = T(focus.resting ? 'fcRest' : 'fcWork'); $('fcclock').textContent = fcLeft(); $('fcround').textContent = T('fcRound', focus.round, focus.rounds); }
  const b = document.querySelector('.fcbtn b'); if (b) b.textContent = run ? fcLeft() : T('shFocus');
}
function fcMusic(resting) {
  if (resting) { focus.held = !isPaused() || wantPlay ? playSeq : 0; if (focus.held) { if (isPaused()) wantPlay = false; else fadeStop(2500, null, false); } return; }
  if (focus.held === playSeq && !wantPlay && !ringing) fadeIn(); // só volta o que o foco pausou
  focus.held = 0;
}
function fcStep(now = Date.now()) {
  const next = fcNext(focus);
  fcChime();
  if (!next) { const total = focus.work * focus.rounds; fcMusic(true); focus = null; toast(T('fcDone', total)); return fcPaint(); }
  focus = { ...next, end: now + (next.resting ? next.rest : next.work) * 60000 };
  fcMusic(focus.resting);
  toast(focus.resting ? T('fcNowRest', focus.rest) : T('fcNowWork'));
  fcPaint();
}
function fcStop() {
  if (!focus) return;
  focus = null; fcPaint();
}
setInterval(() => { if (!focus) return; if (Date.now() >= focus.end) fcStep(); else fcPaint(); }, 500);
function openFocus() {
  const seg = (id, key, opts, label) => $(id).replaceChildren(...opts.map(n => { const b = el('button', null, label(n)); b.type = 'button'; b.setAttribute('aria-pressed', fcSet[key] === n); b.onclick = () => { fcSet[key] = n; [...$(id).children].forEach(x => x.setAttribute('aria-pressed', x === b)); }; return b; }));
  seg('fcwork', 'work', [15, 25, 50], String); seg('fcrest', 'rest', [3, 5, 10], String); seg('fcrounds', 'rounds', [1, 2, 4, 6], String);
  const list = [{ id: '', name: T('fcKeep') }, ...alarmSources().filter(s => s.tracks.length)], src = $('fcsrc');
  src.dataset.title = T('fcMusic'); src.set(list.map(s => [s.id, s.name]), list.some(s => s.id === src.value) ? src.value : '');
  fcPaint();
  $('fcdlg').showModal();
}
function fcStart() {
  localStorage.setItem('ghm-focus', JSON.stringify(fcSet));
  const src = alarmSources().find(s => s.id === $('fcsrc').value) || (idx < 0 ? alarmSources().find(s => s.tracks.length) : null);
  focus = { ...fcSet, round: 1, resting: false, held: 0, end: Date.now() + fcSet.work * 60000 };
  if (src?.tracks.length) playAll(src.tracks, true);
  else if (idx >= 0 && isPaused()) fadeIn();
  fcPaint();
}
pickField($('fcsrc'));
$('fcgo').onclick = fcStart;
$('fcskip').onclick = () => focus && fcStep();
$('fcstop').onclick = () => { fcStop(); $('fcdlg').close(); };

// ---------- Acelerada e desacelerada ----------
// o tom muda junto (o jeito das versões "slowed" e "sped up"): esticar o áudio para manter o tom suja o som.
// No YouTube quem liga isso é o main.js (PC) e a MainActivity (celular), de dentro do player.
const SPEEDS = [.5, .65, .75, .85, .9, 1, 1.15, 1.25, 1.5, 2];
const speedName = v => v === 1 ? 'spNormal' : v < .8 ? 'spSlower' : v < 1 ? 'spSlow' : v <= 1.2 ? 'spFast' : 'spFaster';
audio.preservesPitch = false;
audio.defaultPlaybackRate = audio.playbackRate = speed;
// a velocidade escolhida vale até a pessoa mudar: se o sistema ou o player voltar a 1× (sair do app, apagar a tela, outra música), corrige
const speedKeep = () => {
  if (audio.playbackRate !== speed) audio.defaultPlaybackRate = audio.playbackRate = speed;
  if (mode === 'yt') ytRate(); else if (mode === 'sc' && scw.hooked) scw.rate(speed);
};
for (const n of ['ratechange', 'loadedmetadata', 'playing']) audio.addEventListener(n, () => { if (audio.playbackRate !== speed) speedKeep(); });
document.addEventListener('visibilitychange', speedKeep); setInterval(() => { if (speed !== 1 && idx >= 0 && !isPaused()) speedKeep(); }, 2000);
function speedSet(v) {
  speed = v; localStorage.setItem('ghm-speed', v);
  audio.defaultPlaybackRate = audio.playbackRate = v;
  if (mode === 'yt') ytRate();
  if (mode === 'sc') scw.rate(v);
  if (v !== 1) { syncStop(); liveStop(); } // a sincronia da letra e a letra ao vivo contam o tempo em 1×
  else { // voltou a 1×: a sincronia volta sozinha (setInterval); a letra ao vivo recomeça de onde parou
    const t = queue[idx];
    if (t && !LT && lyFor === t.id && (ly?.none || (ly?.ai && !lyMem.has(t.id))) && liveOk(t)) { const keep = ly.none ? [] : ly.synced.slice(); liveTranscribe(t); if (LT) LT.lines = keep; }
  }
  sleepPaint(); // o botão da lua mostra a velocidade
  if (v !== 1 && mode === 'sc' && !scw.hooked) toast(T('spNo')); // navegador comum: sem o gancho do app, o SoundCloud não deixa
}
// ---------- Caça às repetidas ----------
// repetida = mesmo nome e artista; remix, ao vivo e afins são outra música (aqui se apaga, então é rigoroso)
const dupKey = t => fold(t.title || '').replace(/[([]\s*(?:(?:official|oficial|music|video|audio|lyrics?|letra|clipe|visualizer|hd|4k)\s*)+[)\]]/g, ' ').replace(/[([]\s*(?:feat|ft)\.?\s[^)\]]*[)\]]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + '|' + blkNorm(firstArtist(t.artist));
console.assert(dupKey({ title: 'Song (Official Video)', artist: 'A' }) === dupKey({ title: 'song (feat. B)', artist: 'A, B' }) && dupKey({ title: 'Song (Remix)', artist: 'A' }) !== dupKey({ title: 'Song', artist: 'A' }) && dupKey({ title: 'Song - Live', artist: 'A' }) !== dupKey({ title: 'Song', artist: 'A' }) && dupKey({ title: '夜', artist: 'A' }) !== dupKey({ title: '朝', artist: 'A' }), 'dupKey');
function dupFind(lists) { // same: repetida dentro da playlist; across: a mesma em várias
  const same = [], where = new Map();
  for (const p of lists) {
    const g = new Map();
    for (const t of p.tracks) { const k = dupKey(t); g.set(k, [...(g.get(k) || []), t]); }
    for (const [key, ts] of g) {
      if (ts.length > 1) same.push({ p, key, t: ts[0], extra: ts.length - 1 });
      if (!where.has(key)) where.set(key, { key, t: ts[0], pls: [] });
      where.get(key).pls.push(p);
    }
  }
  return { same, across: [...where.values()].filter(x => x.pls.length > 1) };
}
// tira o que foi marcado: all = todas as cópias daquela playlist; senão fica a primeira
function dupRemove(p, key, all) {
  let kept = all;
  p.tracks = p.tracks.filter(t => { if (dupKey(t) !== key) return true; if (!kept) { kept = true; return true; } return false; });
}
{
  const p = { tracks: [{ title: 'A', artist: 'x' }, { title: 'B', artist: 'x' }, { title: 'a', artist: 'x' }] }, q = { tracks: [{ title: 'A', artist: 'x' }] }, f = dupFind([p, q]);
  console.assert(f.same.length === 1 && f.same[0].extra === 1 && f.across.length === 1, 'dupFind');
  dupRemove(p, f.same[0].key, false); const one = p.tracks.length; dupRemove(p, f.same[0].key, true);
  console.assert(one === 2 && p.tracks.length === 1, 'dupRemove');
}
let dupUndo = null, dupSure = 0;
const dupBoxes = () => [...$('dpbody').querySelectorAll('input:checked')];
function dupCount() {
  clearTimeout(dupSure);
  const n = dupBoxes().reduce((s, c) => s + c._n, 0), b = $('dpgo');
  delete b.dataset.sure; b.textContent = T('dpRemove', n); b.disabled = !n;
}
function dupPaint(msg) {
  const f = dupFind(playlists.filter(p => !p.localPl)), body = $('dpbody'), out = [];
  const row = (title, sub, n, checked, run) => {
    const l = el('label', 'dprow'), c = el('input'), tx = el('span');
    c.type = 'checkbox'; c.checked = checked; c._n = n; c._run = run;
    tx.append(el('b', null, title), el('small', null, sub)); l.append(c, tx);
    c.onchange = dupCount;
    return l;
  };
  if (msg) out.push(el('p', 'a', msg));
  if (f.same.length) out.push(el('h3', null, T('dpSame')), ...f.same.map(x => row(`${x.t.title} · ${x.t.artist}`, T('dpExtra', x.p.name, x.extra), x.extra, true, () => dupRemove(x.p, x.key, false))));
  if (f.across.length) {
    out.push(el('h3', null, T('dpAcross')), el('p', 'help', T('dpAcrossHelp')));
    for (const x of f.across) {
      const rows = x.pls.map(p => row(`${x.t.title} · ${x.t.artist}`, T('dpFrom', p.name), 1, false, () => dupRemove(p, x.key, true)));
      rows.forEach((l, i) => { const c = l.firstChild; c._pl = x.pls[i]; c.onchange = () => { if (rows.every(r => r.firstChild.checked)) { c.checked = false; toast(T('dpKeep')); } dupCount(); }; });
      out.push(...rows);
    }
  }
  if (!f.same.length && !f.across.length) out.push(el('p', 'help', T('dpNone')));
  else if (playlists.some(p => p.spotify)) out.push(el('p', 'help', T('dpSpotify')));
  body.replaceChildren(...out);
  $('dpgo').hidden = !f.same.length && !f.across.length;
  $('dpundo').hidden = !dupUndo;
  dupCount();
}
const dupDone = () => { savePls(); if (view === 'pl') showPlaylist(playlists.find(p => p.id === openPl)); else if (view === 'playlists') showLibrary(); };
function openDup() { dupUndo = null; dupPaint(); $('dpdlg').showModal(); }
$('dpgo').onclick = () => {
  const b = $('dpgo'), marked = dupBoxes(), n = marked.reduce((s, c) => s + c._n, 0);
  if (!n) return;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('dpSure', n); dupSure = setTimeout(dupCount, 4000); return; }
  dupUndo = playlists.map(p => [p.id, p.tracks.slice()]);
  marked.forEach(c => c._run());
  dupDone(); dupPaint(T('dpDone', n)); $('dpdlg').scrollTop = 0;
};
$('dpundo').onclick = () => {
  for (const [id, tracks] of dupUndo || []) { const p = playlists.find(x => x.id === id); if (p) p.tracks = tracks; }
  dupUndo = null; dupDone(); dupPaint(T('dpUndone'));
};

// ---------- Modo sono ----------
// música calma + timer com o som sumindo devagar + tela escura (sem segurar a tela acesa)
// só as faixas calmas do jogo
const NIGHT_C418 = ['Subwoofer Lullaby', 'Sweden', 'Wet Hands', 'Dry Hands', 'Minecraft', 'Mice on Venus', 'Haggstrom', 'Living Mice', 'Moog City', 'Danny', 'Key', 'Door', 'Clark', 'Oxygène', 'Taswell', 'Beginning'];
const NIGHT_CALM = ['Marconi Union', 'Max Richter', 'Ludovico Einaudi', 'Brian Eno', 'Nils Frahm', 'Ólafur Arnalds', 'Joep Beving'];
// músicas conhecidas, cantadas e calmas
const NIGHT_HITS = [['Coldplay', 'The Scientist'], ['Ed Sheeran', 'Photograph'], ['Billie Eilish', 'ocean eyes'], ['Lord Huron', 'The Night We Met'], ['Cigarettes After Sex', 'Apocalypse'], ['Joji', 'Glimpse of Us'], ['Lewis Capaldi', 'Someone You Loved'], ['James Arthur', "Say You Won't Let Go"], ['Keane', 'Somewhere Only We Know'], ['Adele', 'Make You Feel My Love'], ['Bon Iver', 'Skinny Love'], ['Norah Jones', "Don't Know Why"], ['Jack Johnson', 'Better Together'], ['John Mayer', 'Slow Dancing in a Burning Room'], ['Radiohead', 'No Surprises'], ['Daughter', 'Youth'],
  ['Tiago Iorc', 'Amei Te Ver'], ['ANAVITÓRIA', 'Trevo (Tu)'], ['Rubel', 'Quando Bate Aquela Saudade'], ['Djavan', 'Oceano'], ['Marisa Monte', 'Ainda Bem'], ['Nando Reis', 'Por Onde Andei'], ['Melim', 'Meu Abrigo'], ['Los Hermanos', 'Último Romance']];
const nightSet = { src: '', min: 30, ...(() => { try { return JSON.parse(localStorage.getItem('ghm-night') || '{}'); } catch { return {}; } })() };
const nightMin = v => Math.min(720, Math.max(0, parseInt(v, 10) || 0)); // até 12 h; 0 = falta digitar
console.assert(nightMin('90') === 90 && nightMin(999) === 720 && nightMin('') === 0, 'nightMin');
// catálogo (C418 e pianistas) só toca inteiro com a chave do YouTube; sem ela seriam prévias de 30 s
const nightSources = () => [...(ytKey && canFetch() ? [{ id: 'c418', name: T('snC418') }, { id: 'calm', name: T('snCalm') }, { id: 'hits', name: T('snHits') }] : [{ id: 'free', name: T('snFree') }]), ...alarmSources().filter(s => s.tracks.length)];
// no Audius qualquer um publica: só o que tem cara de calmo e não é longo demais
const nightOk = t => t.duration >= 90 && t.duration <= 900 && !/remix|phonk|trap|drill|beat|hardstyle|techno|club|mix\b/i.test(t.title);
console.assert(nightOk({ title: 'Piano Lullaby', duration: 200 }) && !nightOk({ title: 'Sleep Trap Beat', duration: 200 }) && !nightOk({ title: 'Rain', duration: 3600 }), 'nightOk');
async function nightList(id) {
  if (id === 'c418') {
    const all = await dzTracks('search?q=' + encodeURIComponent('C418 Minecraft Volume Alpha') + '&limit=50'), calm = NIGHT_C418.map(simTitle);
    return all.filter(t => norm(t.artist) === 'c418' && calm.includes(simTitle(t.title)));
  }
  if (id === 'hits') {
    const out = [];
    await pool(NIGHT_HITS, 4, async ([a, n]) => { const t = await dzFind(a, n).catch(() => null); if (t && simTitle(t.title) === simTitle(n)) out.push(t); });
    return out;
  }
  if (id === 'calm') return (await Promise.all(NIGHT_CALM.map(n => dzArtist(n).then(a => a && artistLike(a.name, n) ? dzTracks(`artist/${a.id}/top?limit=6`) : []).catch(() => [])))).flat();
  if (id === 'free') return (await Promise.all(['calm piano', 'sleep ambient', 'lullaby'].map(q => audius('/tracks/search?query=' + encodeURIComponent(q)).catch(() => [])))).flat().filter(nightOk);
  return alarmSources().find(s => s.id === id)?.tracks || [];
}
function nightPaint(fromInput) {
  [...$('snpre').children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.min === nightSet.min));
  if (!fromInput) $('snmin').value = nightSet.min || '';
  $('sninfo').textContent = [nightSet.min ? T('snEnds', ftClock(Date.now() + nightSet.min * 60000)) : '', ytKey ? '' : T('snNeedKey')].filter(Boolean).join(' ');
  $('sngo').disabled = !nightSet.min;
}
function openNight() {
  const list = nightSources(), src = $('snsrc');
  src.dataset.title = T('fcMusic'); src.set(list.map(s => [s.id, s.name]), list.some(s => s.id === nightSet.src) ? nightSet.src : list[0].id);
  $('snpre').replaceChildren(...[15, 30, 45, 60].map(n => { const b = el('button', null, T('fcMin', n)); b.type = 'button'; b.dataset.min = n; b.onclick = () => { nightSet.min = n; nightPaint(); }; return b; }));
  nightSet.min = nightMin(nightSet.min) || 30;
  nightPaint();
  $('sndlg').showModal();
}
async function nightStart() {
  const id = $('snsrc').value, min = nightSet.min; // o tempo vale como estava no toque em Boa noite
  if (!min) return;
  nightSet.src = id; localStorage.setItem('ghm-night', JSON.stringify(nightSet));
  $('sngo').disabled = true; $('sninfo').textContent = T('snLoading');
  const picked = chosenSeq;
  const list = shuffleArr(uniqBy((await nightList(id).catch(() => [])).filter(t => !isBlocked(t)), qzName)).slice(0, 40);
  $('sngo').disabled = false;
  if (!$('sndlg').open || chosenSeq !== picked) return; // desistiu ou escolheu outra música enquanto carregava
  if (!list.length) { $('sninfo').textContent = T('snNone'); return; }
  $('sndlg').close();
  fcStop(); setShuffle(false); setRepeat(false); upNext = [];
  queue = list; fixedQ = queue; qStop = false; qFrom = T('snTitle'); // o DJ não emenda música agitada
  start(0, false);
  sleepSet(min); sleepSoft = true;
  restOn(true);
}
pickField($('snsrc'));
$('snmin').oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3); nightSet.min = nightMin(e.target.value); nightPaint(true); };
$('snmin').onkeydown = e => { if (e.key === 'Enter') nightStart(); };
$('snuntil').onclick = () => { const d = new Date(Date.now() + (nightSet.min || 30) * 60000); openTime(two(d.getHours()) + ':' + two(d.getMinutes()), h => { nightSet.min = nightMin(Math.max(1, Math.round((nextAlarm(h) - Date.now()) / 60000))); nightPaint(); }); };
$('sngo').onclick = nightStart;

// ---------- Retrospectiva ----------
// A de cada ano abre em 27 de novembro e continua contando até 31 de dezembro. As antigas ficam guardadas.
const rwOpenAt = y => new Date(y, 10, 27);
const rwYears = () => Object.keys(stats.y).map(Number).filter(y => Date.now() >= rwOpenAt(y)).sort((a, b) => b - a);
function rwCheck() { for (const y of rwYears()) addNote('rw', [y]); }
// o ano dia a dia: melhor dia, maior sequência e o dia da semana em que mais se ouviu
function rwDays(Y, days) {
  let best = null, run = 0, long = 0; const wd = Array(7).fill(0);
  for (const d = new Date(Y, 0, 1); d.getFullYear() === Y; d.setDate(d.getDate() + 1)) {
    const v = days[dayKey(d)] || 0;
    if (v <= 0) { run = 0; continue; }
    long = Math.max(long, ++run); wd[d.getDay()] += v;
    if (!best || v > best.v) best = { d: new Date(d), v };
  }
  return { best, long, weekday: wd.indexOf(Math.max(...wd)) };
}
console.assert((r => r.long === 3 && r.best.v === 90 && r.best.d.getDate() === 2 && r.weekday === 5)(rwDays(2026, { '0101': 10, '0102': 90, '0103': 5, '0210': 1 })), 'rwDays');
// perfil de ouvinte: o traço mais forte do ano
function rwKind(D) {
  const share = D.secs ? (D.arts[0]?.[1] || 0) / D.secs : 0;
  if (share >= .35) return ['Fan', D.arts[0][0], Math.round(Math.min(1, share) * 100)];
  if (D.replay?.n >= 15) return ['Replay', D.replay.t.title, D.replay.n];
  if (D.arts.length >= 40) return ['Explorer', D.arts.length];
  return [['Owl', 'Early', 'Mix', 'Mix'][D.per]];
}
function rwData(Y) {
  const y = stats.y[Y] || newYear();
  const arts = Object.entries(y.a).sort((a, b) => b[1] - a[1]);
  const songs = Object.values(y.k).filter(k => k.s >= 1).sort((a, b) => b.s - a.s || b.n - a.n);
  const per = [0, 0, 0, 0]; y.h.forEach((v, h) => per[period(h)] += v);
  let topA = arts.slice(0, 5).map(([n, s]) => ({ n, s })), fromLib = false;
  if (topA.length < 3) { // pouco ouvido ainda: completa com os artistas da coleção
    const lib = djProfile().top.filter(n => !topA.some(a => a.n === n)).slice(0, 5 - topA.length);
    if (lib.length) { fromLib = !topA.length; topA = [...topA, ...lib.map(n => ({ n, s: 0 }))]; }
  }
  const mx = a => a.indexOf(Math.max(...a));
  const replay = Object.values(y.k).filter(k => k.n >= 3).sort((a, b) => b.n - a.n || b.s - a.s)[0];
  return { Y, y, secs: y.s, days: Object.keys(y.d).length, arts, songs, topA, fromLib, peakH: mx(y.h), peakM: mx(y.m), per: mx(per), replay, ...rwDays(Y, y.d) };
}
let rwI = 0, rwN = 0, rwAt = 0, rwHold = 0, rwRaf = 0, rwLast = 0;
const RW_MS = 6500;
function rwSlide(h, ...kids) {
  const s = el('div', 'rwslide'); s.style.setProperty('--h', h);
  const bg = el('div', 'rwbg'); bg.innerHTML = '<i></i><i></i><i></i>';
  const inn = el('div', 'rwin'); kids.filter(Boolean).forEach((k, i) => { k.style.setProperty('--i', i); inn.append(k); });
  s.append(bg, inn); return s;
}
const rwCover = t => {
  const ph = () => { const p = el('span', 'ph', (t?.title || '♪')[0]?.toUpperCase()); p.style.background = `hsl(${hue(t?.title || '')} 55% 45%)`; return p; };
  const cv = t && coverOf(t); if (!cv) return ph();
  const i = new Image(); i.alt = ''; i.onerror = () => i.replaceWith(ph()); i.src = cv; return i;
};
function rwList(items) { // items: [{img, name, sub, val, w}]
  const ol = el('ol', 'rwlist');
  items.forEach((x, j) => {
    const li = el('li'); li.style.setProperty('--j', j);
    const nm = el('span', 'nm'); nm.append(el('span', null, x.name)); if (x.sub) nm.append(el('small', null, x.sub));
    li.append(el('span', 'rn', j + 1), x.img, nm, el('span', 'v', x.val));
    if (x.w != null) { const bw = el('span', 'rwbarw'), bb = el('b'); bb.style.setProperty('--w', Math.max(4, x.w * 100) + '%'); bw.append(bb); li.append(el('span'), el('span'), bw); }
    ol.append(li);
  });
  return ol;
}
function openRw(Y) {
  Y ||= rwYears()[0] || new Date().getFullYear();
  const D = rwData(Y), root = $('rw'), thin = D.secs < 120, cur = Y === new Date().getFullYear();
  const txt = (s, cls = 'rwtxt') => el('p', cls, s);
  const slides = [];
  // 1. abertura
  const year = el('div', 'rwbig rwyear'); [...String(Y)].forEach((ch, j) => { const s = el('span', null, ch); s.style.setProperty('--j', j); year.append(s); });
  const ttl = el('h2', 'rwmid', T('rwTitle', '').trim()); ttl.id = 'rwt';
  slides.push(rwSlide(275, el('span', 'rwk', 'GHMusic'), ttl, year, txt(thin ? T('rwThin', Y) : cur ? T('rwLive') : T('rwHi'))));
  // comparação com o ano anterior (quando houve um)
  const prevTxt = () => {
    const p = stats.y[Y - 1]?.s || 0, pct = p >= 600 ? Math.round((D.secs - p) / p * 100) : 0;
    return pct ? txt(T(pct > 0 ? 'rwMore' : 'rwLess', Math.abs(pct).toLocaleString(locale()), Y - 1)) : null;
  };
  // 2. minutos
  const mins = el('div', 'rwbig rwnum', '0'); mins.dataset.count = Math.floor(D.secs / 60);
  const albums = D.secs / 2700;
  slides.push(rwSlide(20, el('span', 'rwk', T('rwHeard')), mins, el('div', 'rwmid', T('rwMinutes')),
    txt((Math.floor(D.secs / 60) >= 1000 ? fmtListen(D.secs) + '. ' : '') + T('rwAlbums', albums < 10 ? albums.toLocaleString(locale(), { maximumFractionDigits: 1 }) : Math.round(albums).toLocaleString(locale()), D.days)),
    prevTxt()));
  // 3. artista do ano
  const A = D.topA[0];
  if (A) {
    const disc = el('div', 'rwdisc'); disc.append(rwCover(artistTrack(A.n)));
    const info = el('div'); info.append(el('div', 'rwmid', A.n)); if (A.s) info.append(txt(T('rwWith', fmtListen(A.s))));
    const row = el('div', 'rwrow'); row.append(disc, info);
    slides.push(rwSlide(330, el('span', 'rwk', T('rwTopA') + (D.fromLib ? ' · ' + T('rwFromLib') : '')), row));
  }
  // 4. top 5 artistas
  if (D.topA.length >= 2) {
    const max = D.topA[0].s || 1;
    slides.push(rwSlide(200, el('span', 'rwk', T('rwTop5A')), rwList(D.topA.map(a => ({ img: rwCover(artistTrack(a.n)), name: a.n, val: a.s ? fmtListen(a.s) : '', w: a.s ? a.s / max : null })))));
  }
  // 5. músicas do ano
  if (D.songs.length) {
    slides.push(rwSlide(150, el('span', 'rwk', T('rwTopS')), rwList(D.songs.slice(0, 5).map(k => ({ img: rwCover(k.t), name: k.t.title, sub: k.t.artist, val: k.n > 1 ? T('rwTimes', k.n) : fmtListen(k.s) })))));
  }
  // a música no repeat
  if (D.replay) {
    const cv = el('div', 'rwcover'); cv.append(rwCover(D.replay.t));
    const info = el('div'); info.append(el('div', 'rwmid rwsong', D.replay.t.title), txt(D.replay.t.artist), txt(T('rwReplayN', D.replay.n.toLocaleString(locale()))));
    const row = el('div', 'rwrow'); row.append(cv, info);
    slides.push(rwSlide(100, el('span', 'rwk', T('rwReplayT')), row));
  }
  // calendário: um quadradinho por dia
  if (!thin && D.days >= 2 && D.best) {
    const cal = el('div', 'rwcal');
    for (let m = 0; m < 12; m++) for (let day = 1; day <= 31; day++) {
      const d = new Date(Y, m, day), real = d.getMonth() === m, v = real ? D.y.d[dayKey(d)] || 0 : 0;
      const c = el('i', !real ? 'no' : v === D.best.v && +d === +D.best.d ? 'pk' : v > 0 ? 'on' : '');
      if (v > 0) c.style.setProperty('--v', Math.min(1, v / D.best.v));
      cal.append(c);
    }
    const big = el('div', 'rwmid'); withNums(big, T('rwDaysT', D.days));
    const fmtD = o => new Intl.DateTimeFormat(locale(), o);
    slides.push(rwSlide(180, el('span', 'rwk', T('rwCal')), big, cal,
      txt(T('rwBestDay', fmtD({ day: 'numeric', month: 'long' }).format(D.best.d), fmtListen(D.best.v))),
      txt((D.long >= 2 ? T('rwStreakT', D.long) + ' ' : '') + T('rwWeekday', fmtD({ weekday: 'long' }).format(new Date(2023, 0, 1 + D.weekday))))));
  }
  // 6. relógio e meses
  if (!thin) {
    const hmax = Math.max(...D.y.h) || 1, clock = el('div', 'rwclock');
    D.y.h.forEach((v, h) => { const i = el('i', h === D.peakH ? 'pk' : ''); i.style.setProperty('--h2', h); i.style.setProperty('--v', v / hmax); clock.append(i); });
    clock.append(el('span', null, D.peakH + 'h'));
    const mmax = Math.max(...D.y.m) || 1, months = el('div', 'rwmonths'), mf = new Intl.DateTimeFormat(locale(), { month: 'short' });
    D.y.m.forEach((v, m) => { const c = el('div', m === D.peakM ? 'pk' : ''), b = el('b'); b.style.setProperty('--v', v / mmax); c.style.setProperty('--j', m); c.append(b, mf.format(new Date(Y, m, 1)).replace('.', '')); months.append(c); });
    const side = el('div'); side.style.display = 'grid'; side.style.gap = '18px';
    side.append(txt(T('rwPeak', D.peakH)), months, txt(T('rwMonth', new Intl.DateTimeFormat(locale(), { month: 'long' }).format(new Date(Y, D.peakM, 1)))));
    const row = el('div', 'rwrow'); row.append(clock, side);
    slides.push(rwSlide(45, el('div', 'rwmid', T('rwHourT', T('rwP' + D.per))), row));
  }
  // 7. variedade, DJ e coleção
  const an = el('div', 'rwmid'), sn = el('div', 'rwmid');
  withNums(an, T('rwArtistsN', D.arts.length.toLocaleString(locale()))); withNums(sn, T('rwSongsN', D.songs.length.toLocaleString(locale())));
  slides.push(rwSlide(250, el('span', 'rwk', T('rwVariety')), an, sn, D.y.n ? txt(T('rwPlays', D.y.n.toLocaleString(locale()))) : null, txt(D.y.dj ? T('rwDj', D.y.dj) : T('rwNoDj')), favs.length || playlists.length ? txt(T('rwLib', favs.length, playlists.length)) : null));
  // perfil de ouvinte
  const kind = thin ? null : rwKind(D), kindName = kind ? T('rwKind' + kind[0]) : '';
  if (kind) slides.push(rwSlide(350, el('span', 'rwk', T('rwKindT')), el('div', 'rwmid', kindName), txt(T('rwKind' + kind[0] + 'B', ...kind.slice(1)))));
  // 8. resumo
  const card = el('div', 'rwcard'), cell = (k, v, wide) => { const d = el('div', wide ? 'wide' : ''); d.append(el('small', null, T(k)), el('b', null, v)); card.append(d); };
  cell('rwListened', fmtListen(D.secs), true);
  cell('rwTopArtistS', A?.n || T('rwNone')); cell('rwSongOfYear', D.songs[0] ? `${D.songs[0].t.title}` : T('rwNone')); cell('rwHours', D.secs ? D.peakH + 'h' : T('rwNone'));
  if (kind) { cell('rwDaysS', D.days); cell('rwStreakS', unit(D.long, 'uDay')); cell('rwKindS', kindName); }
  const btns = el('div', 'rwbtns');
  const bSave = el('button', 'btn hot'); bSave.innerHTML = ic('plus'); bSave.append(T('rwSave')); bSave.onclick = () => rwSave(D, bSave); bSave.hidden = !D.songs.length;
  const bShare = el('button', 'btn'); bShare.innerHTML = ic('share'); bShare.append(T('rwShare')); bShare.onclick = () => rwShare(D, A);
  const bAgain = el('button', 'btn'); bAgain.innerHTML = ic('refresh'); bAgain.append(T('rwAgain')); bAgain.onclick = () => rwGo(0);
  btns.append(bSave, bShare, bAgain);
  slides.push(rwSlide(300, el('span', 'rwk', T('rwSummary', Y)), el('div', 'rwmid', T('rwTitle', Y)), card, btns));

  const bars = el('div', 'bars'); slides.forEach(() => bars.append(el('i')));
  const x = el('button', 'rwx'); x.innerHTML = ic('close'); x.setAttribute('aria-label', T('close')); x.onclick = () => closeRw();
  const logo = el('div', 'rwlogo'); logo.innerHTML = 'GH<span>Music</span>';
  const tap = el('div', 'rwtap'), tl = el('div'), tr = el('div'); tap.append(tl, tr);
  let downAt = 0;
  tap.onpointerdown = () => { downAt = performance.now(); rwHold = 1; };
  tap.onpointerup = tap.onpointercancel = tap.onpointerleave = () => { rwHold = 0; };
  tl.onclick = () => performance.now() - downAt < 350 && rwGo(rwI - 1);
  tr.onclick = () => performance.now() - downAt < 350 && rwGo(rwI + 1);
  root.replaceChildren(bars, logo, ...slides, tap, x, el('div', 'rwhint', T('rwTap')));
  root.hidden = false;
  document.documentElement.classList.add('npopen'); window.ghm?.titleBar?.(false);
  if (!history.state?.rw) history.pushState({ rw: 1 }, ''); // botão voltar do Android fecha
  rwGo(0);
  cancelAnimationFrame(rwRaf); rwLast = performance.now(); rwRaf = requestAnimationFrame(rwFrame);
  // trilha: se nada estiver tocando, toca as músicas do ano
  const play = D.songs.slice(0, 25).map(k => k.t).filter(t => !t.partial);
  if ((idx < 0 || isPaused()) && play.length) { queue = play; start(0, false); } // sem abrir a tela da letra por cima
}
function rwGo(i) {
  const sl = [...$('rw').querySelectorAll('.rwslide')]; rwN = sl.length;
  rwI = Math.max(0, Math.min(i, rwN - 1));
  sl.forEach((s, j) => s.classList.toggle('on', j === rwI));
  $('rw').querySelector('.rwtap').hidden = rwI === rwN - 1; // no resumo, os botões ficam livres para tocar
  $('rw').querySelector('.rwhint').hidden = rwI > 0;
  rwAt = performance.now();
  sl[rwI].querySelectorAll('[data-count]').forEach(e => {
    const to = +e.dataset.count, t0 = performance.now();
    if (set.anim === 'off') { e.textContent = to.toLocaleString(locale()); return; }
    const f = now => { const k = Math.min(1, Math.max(0, (now - t0 - 450) / 1700)); e.textContent = Math.round(to * (1 - (1 - k) ** 3)).toLocaleString(locale()); if (k < 1 && !$('rw').hidden) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}
function rwFrame(now) {
  if ($('rw').hidden) return;
  if (rwHold) rwAt += now - rwLast; // segurando o dedo: pausa
  rwLast = now;
  const p = Math.min(1, (now - rwAt) / RW_MS);
  $('rw').querySelectorAll('.bars i').forEach((b, j) => b.style.setProperty('--p', j < rwI ? 1 : j === rwI ? p : 0));
  if (p >= 1 && rwI < rwN - 1) rwGo(rwI + 1);
  rwRaf = requestAnimationFrame(rwFrame);
}
function closeRw(fromHistory) {
  const r = $('rw'); if (r.hidden) return;
  r.hidden = true; r.replaceChildren(); cancelAnimationFrame(rwRaf);
  if (!$('np').classList.contains('open')) { document.documentElement.classList.remove('npopen'); window.ghm?.titleBar?.(isLight()); }
  if (!fromHistory && history.state?.rw) history.back();
}
addEventListener('popstate', () => closeRw(true));
document.addEventListener('keydown', e => {
  if ($('rw').hidden) return;
  if (e.key === 'Escape') closeRw();
  if (e.key === 'ArrowRight') rwGo(rwI + 1);
  if (e.key === 'ArrowLeft') rwGo(rwI - 1);
});
async function rwSave(D, btn) {
  btn.disabled = true;
  const top = D.songs.slice(0, 50).map(k => k.t);
  const need = top.filter(t => t.partial && ID_RE.test(t.id)).map(t => t.id);
  let got = []; if (need.length) try { got = await tracksByIds(need); } catch {}
  const byId = new Map([...top.filter(t => !t.partial), ...got].map(t => [t.id, t]));
  const name = T('rwPlName', D.Y), p = playlists.find(x => x.name === name && !x.spotify && !x.localPl) || newPlaylist(name); // salvar de novo não duplica
  addTracks(p, top.map(t => byId.get(t.id)).filter(Boolean));
  btn.replaceChildren(T('rwSaved', name)); toast(T('rwSaved', name));
}
async function rwShare(D, A) {
  const text = T('rwShareTxt', D.Y, fmtListen(D.secs), A?.n || T('rwNone'));
  if (GHN?.share) { try { await GHN.share({ title: T('rwTitle', D.Y), text }); return; } catch {} } // Android: menu do sistema
  try { if (navigator.share && !window.ghm) { await navigator.share({ title: T('rwTitle', D.Y), text }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast(T('rwCopied')); } catch {}
}

