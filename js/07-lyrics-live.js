// ---------- Letra ao vivo por IA (PC: músicas que tocam pelo YouTube) ----------
// O YouTube não entrega o áudio ao app; no PC o app já ouve o som que sai do computador (como na sincronia da letra).
// Enquanto a música toca, grava trechos de 20 s, manda à IA que ouve áudio (veja STT) e a letra vai aparecendo no tempo certo.
// Trechos com pausa, anúncio ou pulo são descartados; trechos "sem voz" também (o Whisper inventa frases no silêncio).
// Quando cobre 80% da música, a letra é guardada: da próxima vez abre direto, até sem internet.
let LT = null;
const liveOk = t => speed === 1 && (!!window.ghm || !!SYA) && set.aiLive && canHear() && navigator.onLine && !t.local && (mode !== 'audio' || (t.preview && !!ytKey));
function liveStop() {
  if (!LT) return;
  const s = LT; LT = null; s.stopped = true; clearTimeout(s.timer);
  try { if (s.rec?.state === 'recording') s.rec.stop(); } catch {}
  s.stream?.getTracks().forEach(x => x.stop());
  if (SYA) SYA.pcmStart({ on: false }).catch(() => {});
}
// PCM 16 bits mono (vem do Android em base64) -> arquivo WAV
function pcmWav(b64, rate) {
  const bin = atob(b64), n = bin.length, v = new DataView(new ArrayBuffer(44 + n));
  const w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, bin.charCodeAt(i));
  return new Blob([v.buffer], { type: 'audio/wav' });
}
// Celular: a captura do som do próprio app (a mesma da sincronia da letra) guarda trechos de 20 s para a IA
async function liveAndroid(t, s) {
  if (lyFor === t.id) lyMsg(T('lyLive', hearName()), T('lyLiveHint'));
  await syncListen();
  if (!SY.on) { SY.askedRun = false; await syncStart(true); } // pede a autorização do Android (uma vez por abertura)
  let st = null;
  for (let i = 0; (i < 15 || SY.starting) && i < 200 && LT === s; i++) { st = await SYA.pcmStart({ on: true }).catch(() => null); if (st?.capturing) break; await new Promise(r => setTimeout(r, 300)); }
  if (LT !== s) return;
  if (!st?.capturing) { liveStop(); if (lyFor === t.id) lyMsg(T('lyNone')); return; } // recusou a captura ou Android antigo
  const round = async () => {
    if (s.stopped || LT !== s || queue[idx]?.id !== s.id) return liveStop();
    await SYA.pcmTake().catch(() => {}); // começa do zero
    const at = curTime(), t0 = performance.now(), okStart = !isPaused() && !ytInAd();
    s.timer = setTimeout(async () => {
      const r = await SYA.pcmTake().catch(() => null), secs = (performance.now() - t0) / 1000, moved = curTime() - at;
      if (s.stopped || LT !== s) return;
      round();
      if (!r?.data || !okStart || isPaused() || ytInAd() || Math.abs(moved - secs) > 2.5 || secs < 4) return; // pausou, anúncio ou pulou
      liveSend(s, pcmWav(r.data, r.rate || 22050), at, secs, 'trecho.wav');
    }, 20000);
  };
  round();
}
async function liveTranscribe(t) {
  liveStop();
  const s = { id: t.id, lines: [], covered: 0, stopped: false, lang: titleLang(t) };
  LT = s;
  if (!window.ghm) return liveAndroid(t, s);
  try { s.stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true }); } catch { if (LT === s) LT = null; return; }
  if (LT !== s) { s.stream.getTracks().forEach(x => x.stop()); return; }
  s.stream.getVideoTracks().forEach(v => v.stop()); // só o som; a imagem é descartada
  const track = s.stream.getAudioTracks()[0];
  if (!track) return liveStop();
  if (lyFor === t.id) lyMsg(T('lyLive', hearName()), T('lyLiveHint'));
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
  const round = () => {
    if (s.stopped || LT !== s || queue[idx]?.id !== s.id) return liveStop();
    const rec = new MediaRecorder(new MediaStream([track]), { mimeType: mime, audioBitsPerSecond: 64000 });
    const parts = [], at = curTime(), t0 = performance.now(), okStart = !isPaused() && !ytInAd() && mode !== 'audio';
    rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => {
      const secs = (performance.now() - t0) / 1000, moved = curTime() - at;
      if (!s.stopped) round(); // o próximo trecho começa na hora
      if (!okStart || isPaused() || ytInAd() || Math.abs(moved - secs) > 2.5 || secs < 4) return; // pausou, anúncio ou pulou
      liveSend(s, new Blob(parts, { type: 'audio/webm' }), at, secs);
    };
    rec.start(); s.rec = rec;
    s.timer = setTimeout(() => { try { if (rec.state === 'recording') rec.stop(); } catch {} }, 20000);
  };
  round();
}
async function liveSend(s, blob, at, secs, name = 'trecho.webm') {
  if (blob.size < 4000) return;
  if (!canHear()) return;
  let add;
  try { const got = await aiHear(blob, name, { prompt: hearPrompt(queue[idx]?.id === s.id ? queue[idx] : { title: '', artist: '' }, s.lines.filter(l => l.t < at)), lang: s.lang }); if (got.lang && !s.lang) s.lang = got.lang; add = got.map(x => ({ t: at + x.t, text: x.text })); }
  catch (e) { if (e?.auth) { toast(T('djKeyErr', aiName())); liveStop(); } else if (!remoteHear()) { toast(T('asrErr')); liveStop(); } return; }
  s.covered += secs;
  if (add.length) { s.lines.push(...add); s.lines.sort((a, b) => a.t - b.t); s.lines = dropLoops(s.lines); }
  if (!s.lang && s.lines.length >= 6) s.lang = lyDetect(s.lines.map(l => l.text)); // um trecho não vira outro idioma no meio
  if (lyFor !== s.id || !s.lines.length) return;
  ly = { synced: s.lines.slice(), plain: '', src: T('lyAiSrc', hearName()), ai: true, aiV: AI_LY_V, alts: [], v: LY_V };
  lySynced();
  const t = queue[idx], dur = curDur() || t?.duration || 0;
  if (dur && s.covered >= dur * .8 && s.lines.length >= 4 && !s.saved) { // letra quase completa: revisa, guarda e libera a tradução
    s.saved = true;
    const fixed = t?.id === s.id ? await aiFixLyrics(t, s.lines.slice()).catch(() => null) : null;
    if (fixed) { // troca só as linhas revisadas; as que chegaram durante a revisão ficam
      const m = new Map(fixed.map(l => [l.t, l.text]));
      s.lines = s.lines.map(l => m.has(l.t) ? { t: l.t, text: m.get(l.t) } : l);
      ly = { ...ly, synced: s.lines.slice(), src: T('lyAiFixSrc', hearName()) }; if (lyFor === s.id) lySynced();
    }
    lyMem.set(s.id, ly); idb.kvPut('ly:' + s.id, ly).catch(() => {});
    if (t?.id === s.id) trSetup(t);
  }
}
async function getLyrics(t) {
  const mem = lyMem.get(t.id);
  const oldAi = x => x?.ai && x.aiV !== AI_LY_V && canHear(); // transcrição antiga (sem contexto nem revisão): refaz
  if (mem && !(mem.none && !mem.aiTried && canHear()) && !oldAi(mem)) return mem;
  const saved = await idb.kvGet('ly:' + t.id).catch(() => null);
  const aiRetry = saved?.none && !saved.aiTried && canHear() && navigator.onLine; // sem letra antes, agora com IA que transcreve
  if (saved && (saved.v === LY_V || saved.picked || !navigator.onLine) && !aiRetry && !oldAi(saved)) { lyMem.set(t.id, saved); return saved; }
  let res; // guardada com regras antigas: busca de novo com a validação nova (sem internet, fica a antiga)
  try { res = await findLyrics(t); } catch (e) { if (saved && !saved.none) { lyMem.set(t.id, saved); return saved; } throw e; }
  if (res.none) { // não achou pelo nome que veio: tenta com o nome oficial da música
    const c = await canonicalTrack(t).catch(() => null);
    const r2 = c && await findLyrics(c).catch(() => null);
    if (r2 && !r2.none) res = r2;
  }
  if (res.none) { const r3 = await aiTranscribe(t).catch(() => null); if (r3) res = r3; else if (canHear()) res.aiTried = true; } // última opção: a IA ouve o áudio (tenta uma vez só)
  lyMem.set(t.id, res);
  idb.kvPut('ly:' + t.id, res).catch(() => {});
  return res;
}

let ly = null, lyFor = null, lyIdx = -1, lyOff = 0, lyRaf = 0, lyManual = 0, lyHold = 0, lyLines = [];
const lyOffs = JSON.parse(localStorage.getItem('ghm-lyoff') || '{}'); // ajuste fino por música
// A letra só acompanha o tempo quando a música toca inteira (YouTube, Audius ou baixada); prévia de 30 s não bate.
const lyCanSync = () => { const t = queue[idx]; return !!t && (!t.preview || mode !== 'audio' || isOff(t)); };
function lyMsg(text, small) { $('ly').className = 'ly plain'; $('lyin').style.transform = ''; $('lyin').replaceChildren(el('div', 'lymsg', text), ...(small ? [el('div', 'lysrc', small)] : [])); $('offs').hidden = true; lyLines = []; }
async function loadLyrics(t) {
  lyTr = null; lyLang = ''; $('trbtn').hidden = true; trMenu(false);
  if (!set.lyrics) { lyFor = null; ly = null; lyLines = []; return; } // letras desligadas: nem busca
  liveStop();
  lyFor = t.id; ly = null; lyIdx = -1; lyManual = 0;
  lyOff = lyOffFor(t); lyOffLabel(); $('lyalt').hidden = true;
  lyMsg(T('lyLoading'));
  let res;
  try { res = await getLyrics(t); } catch { if (lyFor === t.id) lyMsg(navigator.onLine ? T('lyNone') : T('lyOffline')); return; }
  if (lyFor !== t.id) return;
  ly = res;
  if (res.none) { lyMsg(T('lyNone')); if (liveOk(t)) liveTranscribe(t); return; }
  if (res.instrumental) return lyMsg(T('lyInstr'), T('lySource'));
  lySynced();
  $('lyalt').hidden = !res.alts?.length; $('lyalt').title = T('lyAlt'); $('lyalt').setAttribute('aria-label', T('lyAlt'));
  trSetup(t);
}
// (Re)desenha as linhas: sincronizada quando dá, senão o texto corrido.
// Letra sem tempos (Genius, lyrics.ovh…): distribui as linhas pela música, pelo tamanho de cada uma, para a letra rolar sozinha.
// É aproximado: tocar na linha que está sendo cantada acerta o tempo do resto (e a sincronia automática também ajusta).
function lyEstimate(plain, dur) {
  const rows = plain.split('\n').map(x => x.trim());
  const w = rows.map(x => x ? 4 + x.length : 14); // linha vazia = pausa entre as partes
  const a = Math.min(15, dur * .06), b = dur * .93, tot = w.reduce((x, y) => x + y, 0) || 1;
  let acc = 0; const out = [];
  rows.forEach((x, i) => { if (x) out.push({ t: a + (b - a) * acc / tot, text: x }); acc += w[i]; });
  return out;
}
console.assert((l => l.length === 3 && l[0].t < l[1].t && l[2].t < 93)(lyEstimate('a\nbb\n\nccc', 100)), 'lyEstimate');
function lySynced() {
  const t = queue[idx];
  if (!ly || lyFor !== t?.id || ly.none || ly.instrumental) return;
  if (!ly.synced?.length && ly.plain && lyCanSync()) { const d = curDur() || t.duration; if (d > 30) ly = { ...ly, synced: lyEstimate(ly.plain, d), est: true }; }
  const sync = ly.synced && lyCanSync();
  const box = $('ly'), inner = $('lyin');
  lyIdx = -1; lyManual = 0;
  $('offs').hidden = !sync;
  if (!sync) {
    box.className = 'ly plain'; inner.style.transform = '';
    const lines = (ly.plain || (ly.synced || []).map(l => l.text).join('\n')).split('\n');
    inner.replaceChildren(...(t.preview && ly.synced ? [el('div', 'lysrc', T('lyPreview'))] : []), ...lines.map(lyP), el('div', 'lysrc' + (ly?.ai ? ' aisrc' : ''), lyCredit()));
    lyLines = []; return;
  }
  box.className = 'ly';
  lyLines = ly.synced.filter(l => l.text).map(l => { const p = lyP(l.text); p.onclick = () => { if (ly.est) lyAnchor(l); else seekTo(Math.max(0, l.t - lyOff)); lyManual = 0; }; return { ...l, el: p }; });
  inner.replaceChildren(...lyLines.map(l => l.el), el('div', 'lysrc' + (ly?.ai ? ' aisrc' : ''), lyCredit()));
  inner.style.transform = `translateY(${box.clientHeight * .38}px)`;
}
// tempo aproximado: a linha tocada é a que está sendo cantada agora
function lyAnchor(l) {
  const t = queue[idx]; if (!t) return;
  lyOff = Math.round((l.t - curTime()) * 10) / 10; lyOffs[t.id] = lyOff; localStorage.setItem('ghm-lyoff', JSON.stringify(lyOffs)); lyOffLabel();
}
function setLyActive(i) {
  if (i === lyIdx) return;
  lyLines[lyIdx]?.el.classList.remove('on', 'fill');
  lyLines.forEach((l, j) => l.el.classList.toggle('past', j < i));
  lyIdx = i;
  $('ly').style.setProperty('--lsp', playRate());
  const cur = lyLines[i];
  if (cur) cur.el.classList.add('on', 'fill');
  lyPlace(); nowLy();
}
// Centraliza a linha atual com transform (animado pela GPU, 60 fps+).
function lyPlace() {
  const box = $('ly'), cur = lyLines[Math.max(lyIdx, 0)];
  if (!cur) return;
  const anchor = box.clientHeight * .38, mid = l => l.el.offsetTop + l.el.offsetHeight / 2;
  const base = anchor - mid(cur) + (lyIdx < 0 ? cur.el.offsetHeight : 0);
  // rolar com o dedo/mouse: no máximo até o primeiro verso descer ao centro ou o último subir até ele
  const yMax = anchor - mid(lyLines[0]) + cur.el.offsetHeight, yMin = anchor - mid(lyLines.at(-1));
  const y = Math.min(yMax, Math.max(yMin, base + lyManual));
  lyManual = y - base;
  $('lyin').style.transform = `translate3d(0,${y}px,0)`;
}
// Tempo suave: entre as leituras do player, avança pelo relógio da tela.
let stBase = 0, stAt = 0;
// A linha acende um pouco antes de ser cantada (o olho lê antes; a animação leva ~0,3 s).
const LY_LEAD = 0.45;
const playRate = () => mode === 'sc' && !scw.hooked ? 1 : speed; // velocidade que está soando de verdade
function smoothTime(now) {
  const real = curTime(), playing = !isPaused();
  const est = stBase + (playing ? (now - stAt) / 1000 * playRate() : 0);
  if (!playing || Math.abs(real - est) > .3) { stBase = real; stAt = now; return real; }
  return est;
}
function lyFrame(now) {
  if (!$('np').classList.contains('open')) { lyRaf = 0; return; }
  lyRaf = requestAnimationFrame(lyFrame);
  if (follow || idx < 0) return;
  const ad = ytInAd();
  $('lyad').hidden = !ad || !lyLines.length; $('lyad').textContent = T('lyAd');
  if (ad) { stBase = 0; stAt = now; if (lyIdx !== -1) { lyLines.forEach(l => l.el.classList.remove('on', 'fill', 'past')); lyIdx = -1; lyPlace(); } } // segura a letra no começo
  const tm = ad ? 0 : smoothTime(now), d = curDur();
  $('npcur').textContent = fmt(tm); $('npdur').textContent = fmt(d);
  if (d && !npSeeking) { $('npseek').value = tm / d * 100; paintRange($('npseek')); }
  if (ad || !lyLines.length) return;
  const at = tm + lyOff + LY_LEAD * playRate(); // o mesmo tempo de relógio antes do canto, em qualquer velocidade
  let i = lyIdx;
  if (i < 0 || lyLines[i].t > at) i = -1;
  while (i + 1 < lyLines.length && lyLines[i + 1].t <= at) i++;
  if (i !== lyIdx) setLyActive(i);
  if (lyManual && now > lyHold) { lyManual = 0; lyPlace(); } // volta a seguir a música depois de 3 s
  const cur = lyLines[i];
  if (cur && set.anim === 'full') {
    const end = lyLines[i + 1]?.t ?? cur.t + 4;
    cur.el.style.setProperty('--p', Math.min(100, Math.max(0, (at - cur.t) / Math.max(.4, end - cur.t) * 100)).toFixed(1));
  }
}
// Arrastar/rolar a letra com o dedo ou a roda do mouse; ela volta sozinha depois.
{
  const box = $('ly'); let y0 = null;
  box.addEventListener('wheel', e => { if (!lyLines.length) return; e.preventDefault(); lyManual -= e.deltaY; lyHold = performance.now() + 3000; $('lyin').classList.add('drag'); lyPlace(); clearTimeout(box._t); box._t = setTimeout(() => $('lyin').classList.remove('drag'), 120); }, { passive: false });
  box.addEventListener('touchstart', e => { if (lyLines.length) { y0 = e.touches[0].clientY; $('lyin').classList.add('drag'); } }, { passive: true });
  box.addEventListener('touchmove', e => { if (y0 == null) return; const y = e.touches[0].clientY; lyManual += y - y0; y0 = y; lyHold = performance.now() + 3000; lyPlace(); }, { passive: true });
  box.addEventListener('touchend', () => { y0 = null; $('lyin').classList.remove('drag'); });
}
const setLyOff = d => { const t = queue[idx]; if (!t) return; lyOff = Math.round((lyOff + d) * 10) / 10; lyOffs[t.id] = lyOff; localStorage.setItem('ghm-lyoff', JSON.stringify(lyOffs)); lyOffLabel(); syncStop(); }; // ajuste manual: vale o que você escolheu
$('lyminus').onclick = () => setLyOff(-.5);
$('lyplus').onclick = () => setLyOff(.5);
let npSeeking = false;
$('npseek').oninput = e => { if (follow) return followScrub(e.target, 'npcur'); npSeeking = true; const d = curDur(); if (d) seekTo(e.target.value / 100 * d); };
$('npseek').onchange = e => { npSeeking = false; if (follow) followScrub(e.target, 'npcur', true); };

// ---------- Tradução da letra ----------
// O idioma é detectado no próprio app. Em inglês: oferece português; em português: oferece inglês; em outro idioma: os dois.
// Tradutor: Claude Haiku 5.5 quando há chave (sem limite); senão o MyMemory (gratuito, poucas letras por dia).
// Cada tradução fica guardada no aparelho e não é pedida de novo. A letra é tratada só como texto.
let lyLang = '', lyTr = null; // lyTr: { id, to, map: Map(original -> tradução), by, busy }
const LY_STOP = {
  pt: 'não você vocês eu é é que de do da dos das com uma um para pra meu minha meus nós nos te se por mas como ele ela vou tô tá também nunca coração amor quero sem mim tudo isso agora ainda então seu sua aqui foi vai está estou ser ter tem',
  en: "the you and i to me my it is in that your love we be all on with for so oh baby when know don't just like what this can i'm it's you're never heart want got night feel",
  es: 'que el la de y yo tu tú mi me no te es en lo por con una amor quiero corazón para pero como más cuando está si sé contigo nada vida porque esta mis',
  fr: "je tu le la les et de des un une que qui pas est mon ma moi toi pour dans avec mais comme c'est j'ai ne suis tout",
  it: 'che il di e non sono mi ti un una per con ma come io tu amore cuore è sei della più',
  de: 'ich du und der die das nicht ist mein mich dich ein eine mit auf für wie aber wenn bin sie es',
};
const LY_SETS = Object.fromEntries(Object.entries(LY_STOP).map(([k, v]) => [k, new Set(v.split(' '))]));
function lyDetect(lines) {
  const txt = lines.join(' '), letters = (txt.match(/\p{L}/gu) || []).length || 1;
  const share = re => (txt.match(re) || []).length / letters;
  if (share(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) > .08) return 'ja';
  for (const [k, re] of [['el', /\p{Script=Greek}/gu], ['ru', /\p{Script=Cyrillic}/gu], ['ko', /\p{Script=Hangul}/gu], ['zh', /\p{Script=Han}/gu], ['ar', /\p{Script=Arabic}/gu], ['he', /\p{Script=Hebrew}/gu], ['hi', /\p{Script=Devanagari}/gu], ['th', /\p{Script=Thai}/gu]])
    if (share(re) > .5) return k;
  const words = txt.toLowerCase().match(/[\p{L}']+/gu) || [];
  const sc = Object.fromEntries(Object.keys(LY_SETS).map(k => [k, words.filter(w => LY_SETS[k].has(w)).length]));
  sc.pt += Math.min(20, (txt.match(/[ãõ]/g) || []).length * 2); sc.es += Math.min(20, (txt.match(/[ñ¿¡]/g) || []).length * 2); sc.de += Math.min(20, (txt.match(/[ßäöü]/g) || []).length);
  const [[a, s1], [, s2]] = Object.entries(sc).sort((x, y) => y[1] - x[1]);
  return s1 >= Math.max(3, words.length * .04) && s1 > s2 * 1.25 ? a : '';
}
console.assert(lyDetect(['Eu não sei o que fazer com você, meu amor']) === 'pt' && lyDetect(["I don't know what to do with you, baby"]) === 'en' && lyDetect(['Yo no sé qué hacer contigo, mi corazón']) === 'es' && lyDetect(['Τα μαύρα μάτια σου']) === 'el' && lyDetect(['君の名前を呼ぶよ']) === 'ja', 'lyDetect');
const langName = c => { try { const n = new Intl.DisplayNames([locale()], { type: 'language' }).of(c); return n[0].toUpperCase() + n.slice(1); } catch { return c; } };
const trTargets = src => [...new Set([set.lang, 'en'])].filter(x => x !== src); // o idioma do app (de qualquer país) e o inglês
const lyTexts = () => ly?.synced ? ly.synced.map(l => l.text) : (ly?.plain || '').split('\n');
const lyTrOf = s => lyTr?.map?.get(s.trim()) || '';
function lyP(s) { const p = el('p', 'lyl', s || ' '); const tr = s && lyTrOf(s); if (tr && tr.trim() !== s.trim()) p.append(el('span', 'lytr', tr)); return p; }
const lyCredit = () => (ly?.src ? 'Letra: ' + ly.src : T('lySource')) + (ly?.est ? ' · ' + T('lyEst') : '') + (lyTr?.map ? ' · ' + T('trBy', lyTr.by) : '');
function trPaint() {
  const b = $('trbtn'), on = !!lyTr?.to;
  b.innerHTML = lyTr?.busy ? '<span class="trdots" aria-hidden="true"><i></i><i></i><i></i></span>' : ic('translate'); b.append(el('span', 'trl', on ? lyTr.to.replace('ai:', '').toUpperCase() + (lyTr.to.startsWith('ai:') && (lyTr.busy || !['Google', 'MyMemory'].includes(lyTr.by)) ? ' ✦' : '') : T('trBtn')));
  b.setAttribute('aria-busy', !!lyTr?.busy); b.setAttribute('aria-pressed', on);
  b.setAttribute('aria-label', T('trBtn')); b.title = T('trBtn');
}
function trMenu(open) {
  const m = $('trmenu'), b = $('trbtn');
  if (open == null) open = m.hidden;
  m.hidden = !open; b.setAttribute('aria-expanded', open);
  if (!open) return;
  const item = (label, to) => { const x = el('button', null, label); x.setAttribute('role', 'menuitemradio'); x.setAttribute('aria-checked', (lyTr?.to || '') === to); x.onclick = () => { trMenu(false); trApply(to); }; return x; };
  const ai = djKey && canFetch() ? trTargets(lyLang).map(c => item('✦ ' + T('trToAI', langName(c), aiName()), 'ai:' + c)) : []; // com chave de IA: tradução que entende gírias
  m.replaceChildren(el('small', null, lyLang ? T('trSong', langName(lyLang)) : T('trUnknown')), ...trTargets(lyLang).map(c => item(T('trTo', langName(c)), c)), ...ai, item(T('trOrig'), ''));
  menuPlace(m, b);
}
// celular: a caixa (do tamanho do texto) abre embaixo do botão e é empurrada para dentro da tela se passar da borda
function menuPlace(m, b) {
  m.style.left = m.style.maxHeight = '';
  if (getComputedStyle(b.parentElement).position === 'static') {
    const bar = b.closest('.npbar'), w = m.offsetWidth, max = bar.clientWidth - w - 10;
    m.style.left = Math.max(10, Math.min(b.offsetLeft, max)) + 'px';
  }
  if (!m.hidden) m.style.maxHeight = Math.max(160, innerHeight - m.getBoundingClientRect().top - 8) + 'px';
}
$('trbtn').onclick = e => { e.stopPropagation(); trMenu(); };
document.addEventListener('pointerdown', e => { const w = e.target.closest('.trwrap'); if (!w?.contains($('trmenu'))) trMenu(false); if (!w?.contains($('slmenu'))) slMenu(false); if (!w?.contains($('spmenu'))) spMenu(false); });
function trSetup(t) {
  const lines = lyTexts().filter(Boolean);
  if (!lines.length || lyFor !== t.id) return;
  lyLang = lyDetect(lines);
  $('trbtn').hidden = false; trPaint();
  const last = (set.trTo || '').replace('ai:', '');
  if (last && trTargets(lyLang).includes(last) && (!set.trTo.startsWith('ai:') || djKey)) trApply(set.trTo, true); // continua traduzindo como da última vez
}
async function trApply(to, auto) {
  const t = queue[idx]; if (!t || !ly || lyFor !== t.id) return;
  if (!auto) { set.trTo = to; saveSet(); }
  if (!to) { lyTr = null; lySynced(); trPaint(); return; }
  lyTr = { id: t.id, to, map: null, by: '', busy: true }; trPaint();
  try {
    const r = await translateLyrics(t, lyTexts(), lyLang, to.replace('ai:', ''), to.startsWith('ai:'));
    if (lyTr?.id !== t.id || lyTr.to !== to) return; // trocou de música ou de idioma no meio
    Object.assign(lyTr, { map: r.map, by: r.by, busy: false }); lySynced();
  } catch (e) { if (lyTr?.id === t.id) lyTr = null; if (!auto || e.message === 'quota') toast(T(e.message === 'quota' ? 'trQuota' : 'trErr')); }
  trPaint();
}
// useAI: o usuário escolheu "com IA" (entende gírias); sem isso, o Google Tradutor
async function translateLyrics(t, lines, src, to, useAI) {
  const key = `tr7:${t.id}:${to}` + (useAI ? ':ai' : '') + (ly?.src && ly.src !== 'LRCLIB' ? ':' + ly.src : ''), saved = await idb.kvGet(key).catch(() => null);
  if (saved?.map) return { map: new Map(saved.map), by: saved.by };
  const uniq = [...new Set(lines.map(s => s.trim()).filter(s => /\p{L}/u.test(s)))].slice(0, 400);
  let out = null, by = aiName();
  if (useAI && djKey && canFetch()) { try { out = await trClaude(uniq, src, to); } catch (e) { if (e?.auth) toast(T('djKeyErr', aiName())); } }
  // Grátis: Google Tradutor público (sem chave, sem limite apertado); a MyMemory (5 mil letras por dia) fica de reserva
  if (!out) try { out = await trContext(uniq, await trGoogle(uniq, to, 'auto', false, 1, src), to); by = 'Google'; } catch {} // idioma detectado linha a linha: letras misturam idiomas
  if (!out) { out = await trFree(uniq, '', to); by = 'MyMemory'; } // idioma detectado: letras misturam idiomas
  const map = new Map(uniq.map((s, i) => [s, String(out[i] || '').slice(0, 500)]));
  idb.kvPut(key, { map: [...map], by }).catch(() => {});
  return { map, by };
}
const EN_NAME = { pt: 'Brazilian Portuguese', en: 'English', es: 'Spanish' };
const langEn = c => EN_NAME[c] || (() => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(c); } catch { return c; } })();
// modelo mais forte só para traduzir (o padrão do Groq deixava gírias em inglês: "Você donut")
const TR_MODEL = { groq: 'openai/gpt-oss-120b', openai: 'gpt-4.1-mini', gemini: 'gemini-2.5-flash', openrouter: 'google/gemini-2.5-flash', nvidia: 'moonshotai/kimi-k3.1-pro' };
async function trClaude(lines, src, to) {
  const tgt = langEn(to);
  const o = await aiJSON(`You are a professional song-lyrics translator. Translate every input line into ${tgt}.
Rules:
- Return {"lines":[{"lang":"...","text":"..."}, ...]} with EXACTLY ${lines.length} items, in the same order: item i is input line i. Never merge, split, skip or reorder lines.
- FIRST identify the language of EACH line on its own ("lang": ISO code such as fr, ar, en, es; transliterated Arabic written in Latin letters is "ar"), then translate that line from that language. Songs often MIX languages (French verses with Arabic lines, English with Spanish), so never assume one language for the whole song. Use the other lines only as context for the meaning.
- A sentence often runs across several lines. Translate the WHOLE sentence and then spread it over those same lines, so that read in order it is fluent, natural ${tgt} (move words between neighbouring lines of one sentence when ${tgt} word order needs it).
- Keep gender, number, person and tense consistent through the song: decide who is speaking, to whom, and about whom.
- Before answering, reread the whole translation as a native ${tgt} speaker and rewrite anything that sounds literal or makes no sense. Natural does not mean formal: keep the song's own register, so slang stays slang, swearing stays swearing${to === 'pt' ? ' and casual forms (pra, tá, tô, cê) are welcome' : ''}; never tidy it into textbook language.
- Translate by MEANING, never word for word. Slang, idioms and street talk become the equivalent natural slang a ${tgt} speaker really uses${to === 'pt' ? ' (Brazilian Portuguese as Brazilians actually talk)' : ''}.
- Never leave words of the original language in the translation, except names, brands and vocal sounds (oh, yeah, la la). Do not invent verbs from foreign words.
${to === 'pt' ? `- Examples: "I ghost" -> "eu sumo" / "dou um perdido"; "You donut" -> "Seu bobão"; "no cap" -> "sem mentira"; "she ride with me" -> "ela fecha comigo"; "Check your nose, fam" -> "Olha esse nariz, mano"; "Il dit qu'il a beaucoup changé" -> "Ele diz que mudou muito".\n` : ''}- Keep the tone (romantic, aggressive, funny, explicit) without censoring. Read the whole song first so each line fits the story.
- Output only the translated text of each line: no notes, quotes, numbering or explanations.`,
    JSON.stringify({ target: tgt, lines }), // sem "idioma da música": cada linha é reconhecida sozinha
    { type: 'object', additionalProperties: false, required: ['lines'], properties: { lines: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['lang', 'text'], properties: { lang: { type: 'string' }, text: { type: 'string' } } } } } }, 16000,
    { temp: .2, model: (set.aiModel || '').trim() ? '' : TR_MODEL[aiProv()] || '' });
  if (!Array.isArray(o.lines) || o.lines.length !== lines.length) throw new Error('count');
  return o.lines.map(x => String(x?.text ?? x ?? ''));
}
// Pedido com tempo limite: um serviço lento nunca deixa a tradução presa em "Traduzindo…"
async function fetchT(url, opt = {}, ms = 15000) {
  const c = new AbortController(); let tm;
  const late = new Promise((_, rej) => tm = setTimeout(() => { c.abort(); rej(new DOMException('tempo esgotado', 'TimeoutError')); }, ms));
  try { return await Promise.race([fetch(url, { ...opt, signal: c.signal }), late]); } finally { clearTimeout(tm); }
}
// Só o texto da letra vai e volta; a resposta é lida como dados (JSON) e mostrada como texto, nunca como HTML.
async function trGoogle(lines, to, from = 'auto', raw = false, par = 1, hint = '') {
  const detected = []; // idioma que o Google achou em cada linha (só com from = auto)
  // Cada linha vai como um "q" separado e volta uma tradução por linha, na mesma ordem (sem depender de quebrar o texto).
  const ask = async (c, at) => {
    const qs = new URLSearchParams({ client: 'dict-chrome-ex', sl: from, tl: GT_CODE[to] || to }); for (const l of c) qs.append('q', l);
    const r = await fetchT(`https://clients5.google.com/translate_a/t?${qs}`); // GET: o Android recusa o POST (429)
    if (!r.ok) throw new Error(r.status === 429 ? 'quota' : 'tr');
    const j = await r.json();
    const parts = (Array.isArray(j) ? j : []).map(p => typeof p === 'string' ? p : typeof p?.[0] === 'string' ? p[0] : '');
    if (parts.length !== c.length) throw new Error('count');
    j.forEach((p, k) => { detected[at + k] = Array.isArray(p) ? p[1] : ''; });
    return raw ? parts : parts.map(unent).map(x => x.trim());
  };
  const chunks = []; let cur = [], size = 0;
  const enc = l => encodeURIComponent(l).length + 3; // endereço com no máximo ~3500 caracteres por pedido
  for (let l of lines) { l = l.slice(0, 300); if (cur.length && (size + enc(l) > 3500 || cur.length >= 60)) { chunks.push(cur); cur = []; size = 0; } cur.push(l); size += enc(l); }
  if (cur.length) chunks.push(cur);
  const res = new Array(chunks.length); let next = 0; // par: quantos pedidos ao mesmo tempo (letras: 1; textos do app: 4)
  await Promise.all(Array.from({ length: Math.min(par, chunks.length) }, async () => { while (next < chunks.length) { const i = next++; res[i] = await ask(chunks[i], chunks.slice(0, i).reduce((n, c) => n + c.length, 0)); } }));
  const out = res.flat();
  // hint = idioma da música. Linhas curtas ("Vi", "Go!", "no cap") sozinhas enganam a detecção; se o Google achou outro idioma
  // e a linha está na mesma escrita da música, traduz de novo dizendo o idioma. Linhas longas ou de outra escrita
  // (verso em árabe numa música em francês) ficam com a detecção da própria linha.
  if (hint && from === 'auto' && !raw) {
    const latin = l => !/[^\p{Script=Latin}\P{L}]/u.test(l), NONLAT = ['ja', 'el', 'ru', 'ko', 'zh', 'ar', 'he', 'hi', 'th'];
    const redo = lines.map((l, i) => i).filter(i => detected[i] && detected[i] !== hint && lines[i].split(/\s+/).length <= 4 && latin(lines[i]) === !NONLAT.includes(hint));
    if (redo.length) try { (await trGoogle(redo.map(i => lines[i]), to, hint)).forEach((x, k) => { if (x) { out[redo[k]] = x; detected[redo[k]] = hint; } }); } catch {}
  }
  out.langs = detected; // idioma de cada linha (o trContext junta as vizinhas do mesmo idioma)
  return out;
}
// Linha a linha o tradutor não sabe que a frase continua ("Sinto falta de / a garota"). Aqui as linhas vizinhas do mesmo
// idioma vão juntas, separadas por " / ", e voltam separadas igual. Se o número de partes não bater, fica a linha a linha.
function trBlocks(lines, langs, to) {
  const out = []; let b = null;
  lines.forEach((l, i) => {
    const g = langs[i];
    if (!g || g === to || l.includes('/')) { b = null; return; }
    if (!b || b.lang !== g || b.at.length >= 6 || b.len + l.length > 260) out.push(b = { lang: g, at: [], len: 0 });
    b.at.push(i); b.len += l.length + 3;
  });
  return out.filter(x => x.at.length > 1);
}
const trSplit = (text, originals) => {
  const parts = String(text).split('/').map(x => x.trim());
  if (parts.length !== originals.length || parts.some(x => !x)) return null;
  return parts.map((x, k) => /^\P{L}*\p{Lu}/u.test(originals[k]) ? x.replace(/\p{L}/u, c => c.toLocaleUpperCase()) : x);
};
console.assert(trBlocks(['a', 'b', 'c', 'd'], ['en', 'en', 'fr', 'fr'], 'pt').map(x => x.at.join('')).join() === '01,23' && trBlocks(['a', 'b'], ['pt', 'pt'], 'pt').length === 0, 'trBlocks');
console.assert(trSplit('sinto falta/da garota', ['I miss', 'The girl']).join('|') === 'Sinto falta|Da garota' && trSplit('tudo junto', ['a', 'b']) === null, 'trSplit');
async function trContext(lines, out, to) {
  const blocks = trBlocks(lines, out.langs || [], to);
  for (const lang of new Set(blocks.map(b => b.lang))) {
    const mine = blocks.filter(b => b.lang === lang);
    try {
      (await trGoogle(mine.map(b => b.at.map(i => lines[i]).join(' / ')), to, lang)).forEach((text, k) => {
        const parts = trSplit(text, mine[k].at.map(i => lines[i]));
        if (parts) mine[k].at.forEach((i, j) => { out[i] = parts[j]; });
      });
    } catch {} // sem o contexto vale a tradução linha a linha
  }
  return out;
}
// Nome de cada idioma escrito nele mesmo (Русский, 日本語…)
const langOwn = c => { try { const n = new Intl.DisplayNames([LOCALE[c] || c], { type: 'language' }).of(c); return n[0].toLocaleUpperCase(c) + n.slice(1); } catch { return c; } };
// Textos do app num idioma sem tradução escrita à mão: traduz do inglês pelo Google Tradutor, só o que mudou desde a última vez.
// A tradução é conferida antes de valer: mesmas marcas {0} e mesmas tags; texto sem tag não pode ganhar < ou >. Senão fica o inglês.
let langBusy = '';
const I18N_AUTO_VER = 2;
const BRANDS = ['GHMusic', 'Claude', 'Anthropic', 'Haiku', 'Spotify', 'YouTube', 'LRCLIB', 'Deezer', 'Audius', 'Genius', 'MyMemory', 'Google', 'NetEase', 'Kugou', 'GitHub', 'Android', 'Windows'];
const BRAND_RE = new RegExp(`\\b(${BRANDS.join('|')})\\b`, 'g');
async function ensureLang(lang) {
  if (I18N[lang] || !canFetch()) return false;
  const store = 'ghm-i18n-' + lang;
  let c = null; try { c = JSON.parse(localStorage.getItem(store) || 'null'); } catch {}
  c = c?.d && c?.src && c.ver === I18N_AUTO_VER ? c : { ver: I18N_AUTO_VER, d: {}, src: {} };
  const todo = Object.entries(I18N.en).filter(([k, v]) => typeof v === 'string' && v.trim() && c.src[k] !== v);
  if (!todo.length) { I18N_AUTO[lang] = c.d; return false; }
  langBusy = lang; if ($('settings').open) renderSettings();
  try {
    // nomes próprios (Claude, Spotify…) viram marcas {50}, {51}… que o tradutor não mexe, e voltam depois
    const hide = v => v.replace(BRAND_RE, m => `{${50 + BRANDS.indexOf(m)}}`);
    const out = await trGoogle(todo.map(([, v]) => hide(v)), lang, 'en', true, 4);
    const marks = v => (v.match(/\{\d+\}/g) || []).sort().join();
    const tags = v => (v.match(/<\/?[a-z][^>]*>/gi) || []).join();
    todo.forEach(([k, v], i) => {
      let t = String(out[i] || '').trim();
      if (!t || marks(t) !== marks(hide(v)) || tags(t) !== tags(v) || (!/[<>]/.test(v) && /[<>]/.test(t))) { delete c.d[k]; c.src[k] = v; return; }
      t = t.replace(/\{(\d\d)\}/g, (m, n) => BRANDS[n - 50] ?? m);
      if (!v.includes('"')) t = t.replace(/"/g, '”'); // alguns textos entram em atributos HTML: aspas retas só se o original tiver
      t = v.match(/^\s*/)[0] + t + v.match(/\s*$/)[0]; // mantém os espaços das pontas (" e " -> " и ")
      c.d[k] = t; c.src[k] = v;
    });
    try { localStorage.setItem(store, JSON.stringify(c)); } catch {}
    I18N_AUTO[lang] = c.d;
    return true;
  } finally { langBusy = ''; }
}
// País: primeiro o fuso horário do aparelho (o sistema ajusta pelo lugar onde a pessoa está; não erra com IP de operadora
// que os bancos de IP põem nos EUA, nem com VPN). Fuso desconhecido: 3 serviços de IP ao mesmo tempo, vale a maioria.
// Só o código do país é guardado (nunca o IP), por 1 dia, e é refeito se o fuso mudar.
const TZ_CC = (() => {
  const m = {}, add = (cc, zones) => zones.split(' ').forEach(z => m[z] = cc);
  add('BR', 'America/Sao_Paulo America/Bahia America/Fortaleza America/Recife America/Maceio America/Belem America/Araguaina America/Santarem America/Manaus America/Boa_Vista America/Porto_Velho America/Cuiaba America/Campo_Grande America/Rio_Branco America/Eirunepe America/Noronha');
  add('US', 'America/New_York America/Chicago America/Denver America/Los_Angeles America/Phoenix America/Anchorage America/Juneau America/Boise America/Detroit America/Menominee America/Adak America/Nome America/Sitka America/Yakutat Pacific/Honolulu');
  add('PT', 'Europe/Lisbon Atlantic/Madeira Atlantic/Azores'); add('ES', 'Europe/Madrid Atlantic/Canary Africa/Ceuta');
  add('MX', 'America/Mexico_City America/Cancun America/Merida America/Monterrey America/Matamoros America/Chihuahua America/Ojinaga America/Mazatlan America/Bahia_Banderas America/Hermosillo America/Tijuana');
  add('CO', 'America/Bogota'); add('CL', 'America/Santiago America/Punta_Arenas'); add('PE', 'America/Lima'); add('VE', 'America/Caracas'); add('UY', 'America/Montevideo'); add('PY', 'America/Asuncion'); add('BO', 'America/La_Paz'); add('EC', 'America/Guayaquil');
  add('GB', 'Europe/London'); add('FR', 'Europe/Paris'); add('DE', 'Europe/Berlin'); add('IT', 'Europe/Rome'); add('NL', 'Europe/Amsterdam'); add('PL', 'Europe/Warsaw'); add('TR', 'Europe/Istanbul');
  add('RU', 'Europe/Moscow'); add('JP', 'Asia/Tokyo'); add('KR', 'Asia/Seoul'); add('CN', 'Asia/Shanghai'); add('IN', 'Asia/Kolkata Asia/Calcutta'); add('AO', 'Africa/Luanda'); add('MZ', 'Africa/Maputo');
  return m;
})();
const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
const tzCountry = z => TZ_CC[z] || (/^America\/(Argentina\/|Buenos_Aires)/.test(z) ? 'AR' : /^America\/(Indiana|Kentucky|North_Dakota)\//.test(z) ? 'US' : '');
console.assert(tzCountry('America/Sao_Paulo') === 'BR' && tzCountry('America/Argentina/Cordoba') === 'AR' && tzCountry('America/Indiana/Knox') === 'US' && tzCountry('Etc/UTC') === '', 'tzCountry');
async function ipCountry() {
  const ask = async (u, pick) => { try { const r = await fetchT(u, {}, 6000); const c = pick(await r.text()); return /^[A-Z]{2}$/.test(c || '') ? c : ''; } catch { return ''; } };
  const got = (await Promise.all([
    ask('https://api.country.is/', t => JSON.parse(t).country),
    ask('https://get.geojs.io/v1/ip/country.json', t => JSON.parse(t).country),
    ask('https://www.cloudflare.com/cdn-cgi/trace', t => (t.match(/^loc=([A-Z]{2})$/m) || [])[1]),
  ])).filter(Boolean);
  const n = {}; got.forEach(c => n[c] = (n[c] || 0) + 1);
  return got.sort((a, b) => n[b] - n[a])[0] || ''; // maioria; empate: o primeiro que respondeu na ordem acima
}
async function geoLang(fresh) {
  const z = tzName(); let c = '';
  try { const g = JSON.parse(localStorage.getItem('ghm-geo') || 'null'); if (!fresh && g?.v === 2 && g.tz === z && Date.now() - g.at < 864e5) c = g.c; } catch {}
  if (!c) c = tzCountry(z) || (canFetch() ? await ipCountry() : '');
  if (c) localStorage.setItem('ghm-geo', JSON.stringify({ v: 2, c, tz: z, at: Date.now() }));
  return COUNTRY_LANG[c] || navLang();
}
function relang() { // redesenha tudo no idioma novo
  applySettings(); show(view === 'pl' ? 'playlists' : view); paintIdle(); playingUI(idx >= 0 && !isPaused());
  if (idx >= 0) loadLyrics(queue[idx]);
  if ($('settings').open) renderSettings();
  applyLyOn(); wgLast = ''; widgetPush(); nativeLang();
}
// Android 13+: avisos, widget e atalho (textos do sistema) no idioma escolhido no app; no automático, o do celular
const nativeLang = () => GHN?.setLang?.({ lang: set.langAuto ? '' : locale() })?.catch?.(() => {});
async function setLang(v, fresh) { // fresh: a pessoa escolheu "Automático" agora: detecta de novo
  set.langAuto = v === 'auto';
  const lang = set.langAuto ? await geoLang(fresh) : LANGS.includes(v) ? v : 'en';
  if (v === 'auto' && !set.langAuto) return; // a pessoa escolheu um idioma enquanto o país era descoberto
  const changed = set.lang !== lang;
  set.lang = lang; saveSet(); if (changed || $('settings').open) relang();
  const built = await ensureLang(lang).catch(() => false);
  if (built && set.lang === lang) { relang(); if (changed) toast(T('langReady', langOwn(lang))); }
}
const MM_CODE = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };
const unent = s => new DOMParser().parseFromString(s, 'text/html').documentElement.textContent; // a resposta vira texto puro
async function trFree(lines, src, to) {
  const pair = encodeURIComponent(`${src ? MM_CODE[src] || src : 'autodetect'}|${MM_CODE[to] || to}`), bytes = s => new TextEncoder().encode(s).length;
  const ask = async q => {
    const r = await fetchT(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${pair}`);
    if (r.status === 429) throw new Error('quota');
    const j = await r.json();
    if (j.quotaFinished || /QUOTA|LIMIT|FREE TRANSLATIONS/i.test(j.responseDetails || '') || +j.responseStatus === 429) throw new Error('quota');
    if (j.responseStatus !== 200 && j.responseStatus !== '200') throw new Error('tr');
    return unent(j.responseData?.translatedText || '');
  };
  const chunks = []; let cur = [];
  for (const l of lines) { if (cur.length && bytes([...cur, l].join('\n')) > 450) { chunks.push(cur); cur = []; } cur.push(l.slice(0, 200)); }
  if (cur.length) chunks.push(cur);
  const out = [];
  for (const c of chunks) { // um pedaço por vez (o serviço aceita até 500 bytes por pedido)
    const parts = (await ask(c.join('\n'))).split('\n');
    if (parts.length === c.length) out.push(...parts); else for (const l of c) out.push(await ask(l)); // quebrou as linhas: traduz uma a uma
  }
  return out;
}

// ---------- Letras ligadas ou desligadas ----------
function applyLyOn() {
  $('np').classList.toggle('nolyr', !set.lyrics);
  const b = $('lytog'); b.innerHTML = ic(set.lyrics ? 'lyoff' : 'mic'); b.setAttribute('aria-label', T(set.lyrics ? 'lyHide' : 'lyShow')); b.title = T(set.lyrics ? 'lyHide' : 'lyShow');
  if (set.lyrics && idx >= 0) {
    if (lyFor !== queue[idx].id) loadLyrics(queue[idx]);
    else if (ly && !ly.none && !ly.instrumental) { $('trbtn').hidden = false; trPaint(); } // a letra já estava carregada
  }
  if (!set.lyrics) { $('trbtn').hidden = true; trMenu(false); }
}
$('lytog').onclick = () => { set.lyrics = !set.lyrics; saveSet(); applyLyOn(); };
applyLyOn();

