// ---------- Sincronia automática da letra ----------
// A letra de cada fonte foi marcada numa versão da música; o áudio que toca (vídeo do YouTube, arquivo) pode começar
// um pouco antes ou depois. No PC, enquanto a música toca, o app ouve o som que sai do computador, mede quando há voz
// (energia na faixa da voz) e compara com os momentos em que a letra diz que há canto. O deslocamento que mais combina
// vira o ajuste da letra (só o atraso/adiantamento; a música não muda). Nada é gravado: a análise é feita na memória.
// O ajuste fica guardado por música; os botões − e + continuam valendo como ajuste seu, e tocar no valor volta ao automático.
let lyAuto = (() => { try { const o = JSON.parse(localStorage.getItem('ghm-lyauto') || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } })();
const saveAuto = () => { const k = Object.keys(lyAuto); for (const x of k.slice(0, Math.max(0, k.length - 3000))) delete lyAuto[x]; localStorage.setItem('ghm-lyauto', JSON.stringify(lyAuto)); };
const lyOffFor = t => lyOffs[t.id] ?? lyAuto[t.id] ?? 0;
function lyOffLabel() {
  const t = queue[idx], b = $('lyoff'), manual = !!t && (lyOffs[t.id] != null || (!syncOK() && lyAuto[t.id] == null)); // sem medição (celular) e sem valor vindo do PC: mostra o número puro
  const v = (lyOff >= 0 ? '+' : '') + lyOff.toFixed(1) + 's';
  b.textContent = manual ? v : T('lyAutoLbl', v);
  b.title = manual ? (SYA && !set.lySyncA ? T('lyTapAuto') : T('lyBackAuto')) : T('lyAutoHint');
  b.classList.toggle('auto', !manual); b.classList.toggle('busy', !manual && SY.on && SY.id === t?.id);
}
$('lyoff').onclick = () => { // volta ao automático
  const t = queue[idx]; if (!t) return;
  if (SYA && !set.lySyncA && lyOffs[t.id] == null) return openSettingsAt('set-lysync'); // celular sem a medição ligada: leva direto à opção
  if (lyOffs[t.id] == null) return;
  delete lyOffs[t.id]; localStorage.setItem('ghm-lyoff', JSON.stringify(lyOffs));
  lyOff = lyOffFor(t); lyOffLabel(); SY.done.delete(t.id);
};
const SY = { on: false, starting: false, stream: null, ctx: null, an: null, fd: null, timer: 0, id: '', samples: [], last: null, first: null, from0: false, done: new Set(), estAt: 0, askedRun: false, err: '' };
let djTalking = false;
// Ouvintes de eventos do app Android: registrados de novo logo antes de cada uso (o registro feito na abertura,
// com a ponte nativa ainda subindo, às vezes se perde), sempre trocando o anterior para não duplicar.
const nativeHandles = {};
async function nativeOn(plugin, ev, fn) {
  if (!plugin?.addListener) return;
  try { await (await nativeHandles[ev])?.remove?.(); } catch {}
  nativeHandles[ev] = plugin.addListener(ev, fn);
  try { await nativeHandles[ev]; } catch {}
}
// No celular: o serviço nativo (GHNative) ouve só o som do próprio app e manda a energia da voz a cada 50 ms.
const SYA = window.Capacitor?.getPlatform?.() === 'android' ? window.Capacitor.Plugins?.GHNative : null;
const syncOK = () => window.ghm ? set.lySync : !!SYA && set.lySyncA;
const syncWanted = () => syncOK() && speed === 1 && idx >= 0 && !isPaused() && lyLines.length > 4 && lyCanSync() && lyOffs[queue[idx].id] == null && !SY.done.has(queue[idx].id) && !(window.ghm && document.hidden);
function syncStop(force) {
  if (SYA) { // a autorização do Android vale por sessão: só desliga de verdade quando a opção é desligada
    if (force) { SYA.syncStop().catch(() => {}); SY.on = false; }
    if (idx >= 0) lyOffLabel(); return;
  }
  clearInterval(SY.timer); SY.timer = 0;
  SY.stream?.getTracks().forEach(t => t.stop()); SY.ctx?.close().catch(() => {});
  Object.assign(SY, { on: false, stream: null, ctx: null, an: null });
  if (idx >= 0) lyOffLabel();
}
async function syncStart(byUser) {
  if (SY.on || SY.starting) return;
  if (SYA) { // pede a autorização do sistema uma vez por abertura do app (ou quando você toca em "Ativar agora")
    if (SY.askedRun && !byUser) return;
    SY.askedRun = true; SY.starting = true; SY.err = '';
    await syncListen();
    const was = wantPlay; // o diálogo de autorização do Android pausa o player: volta a tocar se estava tocando
    try { const r = await SYA.syncStart(); SY.on = !!r?.on; } catch (e) { SY.err = String(e?.message || e); }
    if (was && isPaused()) setTimeout(() => { if (isPaused()) toggle(); }, 600);
    SY.starting = false; if (idx >= 0) lyOffLabel(); if ($('settings').open) renderSettings();
    return;
  }
  SY.starting = true;
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    stream.getVideoTracks().forEach(t => t.stop()); // só o som; a imagem da janela é descartada na hora
    const ctx = new AudioContext(), an = ctx.createAnalyser();
    an.fftSize = 2048; an.smoothingTimeConstant = 0;
    ctx.createMediaStreamSource(stream).connect(an);
    Object.assign(SY, { on: true, stream, ctx, an, fd: new Float32Array(1024) });
    SY.timer = setInterval(syncSample, 50);
  } catch (e) { console.warn('sincronia', e); set.lySync && (SY.failed = (SY.failed || 0) + 1); }
  SY.starting = false;
  lyOffLabel();
}
function syncSample() { // PC: lê o espectro do som de saída
  if (!SY.an || !syncWanted()) return;
  SY.an.getFloatFrequencyData(SY.fd);
  const hz = SY.ctx.sampleRate / 2048, lo = Math.round(250 / hz), hi = Math.round(3500 / hz);
  let band = 0, all = 0;
  for (let k = 2; k < 512; k++) { const e = 10 ** (SY.fd[k] / 10); all += e; if (k >= lo && k < hi) band += e; }
  syncPush(curTime(), band, all);
}
// Celular: chegam 5 quadros de 50 ms de uma vez; o último acabou de tocar
// atraso entre o som sair do player e o quadro chegar aqui (saída de áudio + captura + ponte), em segundos de relógio
const SYA_LAG = .2;
const onSyncFrames = ({ f }) => {
  if (!syncWanted() || !Array.isArray(f)) return;
  const now = curTime(), n = f.length / 2, rate = (mode === 'yt' ? yt?.getPlaybackRate?.() : audio.playbackRate) || 1;
  for (let i = 0; i < n; i++) syncPush(now - ((n - 1 - i) * .05 + SYA_LAG) * rate, +f[2 * i], +f[2 * i + 1]);
};
const onSyncState = ({ on, why }) => { SY.on = !!on; if (!on && why && why !== 'parou') SY.err = why; if (idx >= 0) lyOffLabel(); if ($('settings').open) renderSettings(); };
const syncListen = async () => { await nativeOn(SYA, 'syncFrames', onSyncFrames); await nativeOn(SYA, 'syncState', onSyncState); };
syncListen();
function syncPush(s, band, all) {
  const t = queue[idx];
  if (!t || !syncWanted()) return;
  if (SY.id !== t.id) Object.assign(SY, { id: t.id, samples: [], first: null, from0: curTime() < .8, estAt: 0, last: null });
  if (djTalking || ytInAd() || isPaused() || !(s >= 0)) return;
  // começo da música: se o áudio demora a soar (silêncio no início do vídeo), a letra já começa atrasada na medida certa
  if (SY.first == null && all > 1e-9) {
    SY.first = s;
    if (SY.from0 && s > .4 && s < 6 && lyAuto[t.id] == null) { lyOff = -Math.round((s - .15) * 10) / 10; lyOffLabel(); }
  }
  if (all > 1e-7) SY.samples.push([s, Math.log10(band + 1e-12)]);
  if (performance.now() - SY.estAt > 5000) { SY.estAt = performance.now(); syncEstimate(t); }
}
// Pearson entre a "voz" medida e a máscara da letra, para cada deslocamento de −8 a +8 s
function syncEstimate(t) {
  const BIN = .1, bins = new Map();
  for (const [s, v] of SY.samples) { const k = Math.round(s / BIN), b = bins.get(k); if (b) { b[0] += v; b[1]++; } else bins.set(k, [v, 1]); }
  if (bins.size < 300) return; // ~30 s de música
  if (bins.size >= 1500 && lyAuto[t.id] != null) { SY.done.add(t.id); syncStop(); return; } // já mediu bastante
  const ks = [...bins.keys()].sort((a, b) => a - b), raw = ks.map(k => bins.get(k)[0] / bins.get(k)[1]);
  const avg = (a, w) => a.map((_, i) => { let x = 0, n = 0; for (let j = Math.max(0, i - w); j <= Math.min(a.length - 1, i + w); j++) { x += a[j]; n++; } return x / n; });
  const s1 = avg(raw, 2), s2 = avg(raw, 40), v = s1.map((x, i) => x - s2[i]);
  const L = lyLines, STEP = .05, end = (L.at(-1)?.t || 0) + 20, M = new Uint8Array(Math.ceil(end / STEP) + 1);
  L.forEach((l, i) => { const next = L[i + 1]?.t ?? l.t + 6, d = Math.min(next - l.t - .15, .4 + .075 * l.text.replace(/\s/g, '').length, 7); for (let x = Math.max(0, Math.round(l.t / STEP)); x < Math.min(M.length, Math.round((l.t + d) / STEP)); x++) M[x] = 1; });
  const n = v.length; let mv = 0; for (const x of v) mv += x; mv /= n; let vv = 0; for (const x of v) vv += (x - mv) ** 2;
  const res = [];
  for (let o = -8; o <= 8.001; o += STEP) {
    let sm = 0, smm = 0, svm = 0;
    for (let i = 0; i < n; i++) { const j = Math.round((ks[i] * BIN + o) / STEP), m = j >= 0 && j < M.length ? M[j] : 0; sm += m; smm += m; svm += (v[i] - mv) * m; }
    const mm = sm / n, varM = smm - n * mm * mm; // m é 0/1: Σm² = Σm
    res.push([o, varM > 0 ? svm / Math.sqrt(vv * varM) : 0]);
  }
  const best = res.reduce((a, b) => b[1] > a[1] ? b : a), second = res.filter(r => Math.abs(r[0] - best[0]) > .6).reduce((a, b) => b[1] > a[1] ? b : a, [0, -1]);
  const sure = best[1] >= .15 && best[1] - second[1] >= .05;
  if (!sure) return;
  const o = Math.round(best[0] * 20) / 20;
  if (SY.last != null && Math.abs(SY.last - o) <= .25) { // duas medições seguidas concordam
    const val = Math.round((SY.last + o) / 2 * 10) / 10;
    lyAuto[t.id] = val; saveAuto();
    if (lyOffs[t.id] == null && queue[idx]?.id === t.id) { lyOff = val; lyOffLabel(); }
    if (bins.size >= 1200) { SY.done.add(t.id); syncStop(); } // 2 minutos de música bastam: para de ouvir
  }
  SY.last = o;
}
console.assert(typeof syncEstimate === 'function', 'sync');
setInterval(() => { if (syncWanted()) syncStart(); else if (SY.on && !SYA) syncStop(); }, 1000);

// Letra errada: troca pela próxima fonte encontrada (e lembra a escolha nesta música)
$('lyalt').onclick = async () => {
  const t = queue[idx]; if (!t || !ly?.alts?.length) return;
  const [next, ...rest] = ly.alts, cur = { ...ly }; delete cur.alts;
  const res = { ...next, alts: [...rest, cur], v: cur.v };
  lyMem.set(t.id, res); idb.kvPut('ly:' + t.id, res).catch(() => {});
  delete lyAuto[t.id]; saveAuto(); SY.done.delete(t.id); SY.id = ''; // outra letra, outro tempo: mede de novo
  await loadLyrics(t);
  toast(T('lyAltDone', res.src || 'LRCLIB'));
};

// Fundo: a capa desfocada, trocando com fade e girando devagar.
let bgFlip = 0;
function setNpBg(src) {
  const imgs = $('np').querySelectorAll('.npbg img');
  if (imgs[bgFlip].getAttribute('src') === src) return;
  bgFlip ^= 1;
  imgs[bgFlip].onload = () => { imgs[bgFlip].classList.add('vis'); imgs[bgFlip ^ 1].classList.remove('vis'); };
  imgs[bgFlip].src = src;
}
function openNp() {
  const np = $('np');
  if (np.classList.contains('open')) return;
  np.hidden = false;
  np.offsetHeight; // aplica a posição inicial antes de animar a subida
  np.classList.add('open'); lySynced();
  document.documentElement.classList.add('npopen'); window.ghm?.titleBar?.(document.documentElement.classList.contains('nplight')); // fundo escuro (menos na Galeria clara): botões da janela brancos
  if (!history.state?.np) history.pushState({ np: 1 }, ''); // botão voltar do Android fecha a tela
  if (!lyRaf) lyRaf = requestAnimationFrame(lyFrame);
}
function closeNp(fromHistory) {
  const np = $('np');
  np.classList.remove('open'); slMenu(false); spMenu(false);
  document.documentElement.classList.remove('npopen'); window.ghm?.titleBar?.(isLight());
  setTimeout(() => { if (!np.classList.contains('open')) np.hidden = true; }, 460);
  if (!fromHistory && history.state?.np) history.back();
}
// Botão Voltar do Android (MainActivity pergunta): fecha a camada de cima; sem nada aberto, volta para a tela anterior
window.ghmBack = () => {
  if (restShown) { restOff(); return true; }
  const d = document.querySelector('dialog.over[open]') || document.querySelector('dialog[open]'); if (d) { d.close(); return true; } // .over = aberto por cima de outro
  if (!$('qp').hidden) { qpOpen(false); return true; }
  if (!$('trmenu').hidden) { trMenu(false); return true; }
  if (!$('slmenu').hidden) { slMenu(false); return true; }
  if (!$('spmenu').hidden) { spMenu(false); return true; }
  if (!meMenu.hidden) { meOpen(false); return true; }
  if (!$('notep').hidden) { closeNotes(); return true; }
  if (!$('djp').hidden) { $('djp').hidden = true; return true; }
  if (!$('rw').hidden) { closeRw(); return true; }
  if ($('np').classList.contains('open')) { closeNp(); return true; }
  navBack(); return true;
};
addEventListener('popstate', e => { if (!$('qp').hidden) { qpOpen(false, true); return; } if ($('np').classList.contains('open') && !e.state?.np) closeNp(true); });
$('npclose').onclick = () => closeNp();
const tryOpenNp = () => (idx >= 0 || follow) && openNp(); // acompanhando outro aparelho também há o que mostrar
$('npopen').onclick = $('lybtn').onclick = $('ntitle').onclick = tryOpenNp;
addEventListener('resize', () => lyLines.length && lyPlace());

// ---------- Pausa suave quando outro app toca ----------
// PC: o app vigia as sessões de mídia do Windows (main.js); quando outro app começa, a música abaixa aos poucos e pausa.
// Android: o próprio sistema pausa a música quando outro app pega o áudio; o app só não pode dar play de novo (externalPause).
const GHN = window.Capacitor?.Plugins?.GHNative;
// Xiaomi e outros fecham o app em segundo plano e a música para: na primeira música, pede uma vez a liberação do sistema
function batteryOnce() {
  if (!GHN?.batteryAsk || localStorage.getItem('ghm-batask')) return;
  localStorage.setItem('ghm-batask', '1');
  GHN.batteryOk().then(r => { if (!r.ok) { toast(T('batteryWhy')); setTimeout(() => GHN.batteryAsk(), 2500); } }).catch(() => {});
}
const savedVol = () => +(localStorage.getItem('ghm-vol') ?? 0.8);
const setLevel = v => { audio.volume = v; yt?.setVolume?.(v * 100); scw.setVolume(v * 100); };
let fadeT = 0;
function fadeStop(ms, msg, hold = true) {
  if (idx < 0 || isPaused()) return;
  wantPlay = false; clearInterval(fadeT); if (hold) holdResume(true);
  const v0 = savedVol(), t0 = performance.now(), seq = playSeq;
  fadeT = setInterval(() => {
    const k = Math.max(0, 1 - (performance.now() - t0) / ms);
    if (seq !== playSeq || wantPlay) { clearInterval(fadeT); setLevel(v0); return; } // trocou de música ou deu play de novo
    setLevel(v0 * k * k);
    if (!k) { clearInterval(fadeT); pausePlayer(); setTimeout(() => setLevel(v0), 250); if (msg) toast(msg); }
  }, 40);
}
// Android: pausada porque outro app começou a tocar. Quando o outro calar (você saiu dele), volta sozinha, abrindo o som aos poucos.
var extHold = 0; // número da música que está esperando para voltar
function holdResume(known) {
  if (!GHN?.holdResume || idx < 0) return;
  extHold = playSeq;
  nativeOn(GHN, 'holdEnd', holdEnd).then(() => GHN.holdResume({ on: true, known: !!known })).catch(() => { extHold = 0; });
  widgetPush(); // continua querendo tocar: a página fica ativa em segundo plano
}
function dropHold() { if (!extHold) return; extHold = 0; GHN.holdResume({ on: false }).catch(() => {}); widgetPush(); }
function holdEnd({ go } = {}) {
  const mine = extHold && extHold === playSeq; extHold = 0;
  if (go && mine && !wantPlay && isPaused()) fadeIn(); else widgetPush();
}
function fadeIn() {
  wantPlay = true; kickTries = 0; openVolume(); resume(); widgetPush();
}
// o próprio Android devolveu o som (interrupção curta): a volta também abre aos poucos
function cameBack() { if (!extHold) return; const mine = extHold === playSeq; dropHold(); if (mine) openVolume(); }
function openVolume() {
  clearInterval(fadeT);
  const seq = playSeq;
  setLevel(savedVol() * .3);
  toast(T('backPlay'));
  let t0 = 0; const asked = performance.now();
  fadeT = setInterval(() => {
    const now = performance.now(), gone = seq !== playSeq || !wantPlay;
    if (!t0 && !gone && isPaused() && now - asked < 8000) return; // ainda não começou a sair som
    t0 ||= now;
    const k = gone ? 1 : Math.min(1, (now - t0) / 800);
    setLevel(savedVol() * (gone ? 1 : .3 + .7 * k)); // já começa audível: a abertura não pode parecer atraso
    if (k === 1) clearInterval(fadeT);
  }, 50);
}
window.ghm?.onOtherMedia?.(() => fadeStop(2500, T('otherApp')));
// Android: outro app tocando junto (ex.: TikTok só abaixa o volume dos outros, então o sistema não pausa a música).
// O Android não diz de quem é cada player, e o próprio app deixa o antigo "tocando" por uns 10 s depois de trocar de
// música. Por isso: os que existem ou nascem até 5 s depois de a música (re)começar são do app; "outro app" é um player
// novo depois disso, com o GHMusic fora da tela (na tela, quem está ouvindo é você: nunca pausa sozinho).
const foreign = (ids, mine, fg) => !fg && ids.length > 1 && ids.some(i => !mine.has(i));
console.assert(!foreign([1, 2], new Set([1, 2]), false) && !foreign([1, 3], new Set([1]), true) && !foreign([3], new Set([1]), false) && foreign([1, 3], new Set([1]), false), 'foreign');
if (GHN?.watchAudio) {
  let ids = [], fg = true, mine = new Set(), calm = 0, since = 0;
  const onPlayers = o => { ids = o?.ids || []; fg = !!o?.fg; };
  setInterval(() => {
    const now = Date.now();
    if (switching || isPaused() || djTalking || ytInAd() || (mode === 'audio' && audio.readyState < 3)) calm = now;
    if (idx < 0 || now - calm < 5000) { mine = new Set(ids); since = 0; return; }
    since = foreign(ids, mine, fg) ? since || now : 0;
    if (since && now - since > 1500) { mine = new Set(ids); since = 0; fadeStop(1500, T('otherApp')); }
  }, 500);
  const watch = () => nativeOn(GHN, 'audioPlayers', onPlayers).then(() => GHN.watchAudio()).catch(() => {});
  setTimeout(watch, 2000); document.addEventListener('visibilitychange', watch);
}

