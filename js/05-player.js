// ---------- Tocar ----------
// Música completa: o player oficial do YouTube toca a faixa comercial dentro do app.
let ytKey = localStorage.getItem('ghm-ytkey') || '', yt = null, ytApiP = null, mode = 'audio', playSeq = 0;
const ytCache = JSON.parse(localStorage.getItem('ghm-yt') || '{}'); // trackId -> videoIds: busca só uma vez por música
const openFull = () => openWiz();
const ytApi = () => ytApiP ||= new Promise((res, rej) => {
  window.onYouTubeIframeAPIReady = () => { yt = new YT.Player('yt', { width: '100%', height: '100%', playerVars: { playsinline: 1, autoplay: 1, rel: 0 }, events: { onReady: res, onStateChange: ytState, onError: ytError } }); };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytApiP = null; rej(); }; document.head.append(s);
});
// Vídeos já conferidos (título e canal). A lista antiga só ordenava pela duração — e karaokê tem a mesma duração.
const ytChecked = new Set(JSON.parse(localStorage.getItem('ghm-ytv') || '[]'));
const isoSecs = s => { const m = (s || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
console.assert(isoSecs('PT4M2S') === 242 && isoSecs('PT1H1S') === 3601, 'isoSecs');
// Nunca a versão errada: karaokê, instrumental, playback, cover, remix, acelerada, reação, tutorial, loop de horas…
// (a não ser que a própria música tenha essa palavra no nome, ex.: "Piano Man", "… (Remix)").
const fold = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const YT_BAD = /\b(karaok\w*|instrumental\w*|sem voz|sin voz|playback|backing ?track|minus ?one|off ?vocal|no vocals?|without vocals?|acapella|a cappella|cover|remix|8d|slowed|sped ?up|nightcore|reverb|bass ?boost\w*|react\w*|reacao|reagindo|reagimos|reaccion|tutorial|como tocar|how to play|piano|guitar|violao|drum|1 hora|1 hour|10 hours|loop|ytp\w*|reedit\w*|edit|versao|version|parodia|parody|shorts|rehearsal|ensaio|remake|live|ao vivo|en vivo|concert|show)\b/g;
const ytBad = (text, t) => { const own = fold(`${t.title} ${t.artist}`); return (fold(text).match(YT_BAD) || []).some(w => !own.includes(w)); };
const plain = s => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();
// nome principal: antes de ":", "|", "(", "[", " - " ("Rap do Zoro: O Maior…" -> "rap do zoro")
const mainTitle = s => plain((s || '').split(/\s[-–—]\s|[:|([\]]/)[0]) || plain(s);
// nota do vídeo (menor = melhor); Infinity = descartado
function ytScore(v, t) {
  const title = v.snippet?.title || '', chRaw = v.snippet?.channelTitle || '', ch = fold(chRaw), dur = isoSecs(v.contentDetails?.duration);
  if (ytBad(title, t) || ytBad(chRaw, t)) return Infinity; // karaokê, react, nightcore… no título ou no canal
  const main = mainTitle(t.title);
  if (main && !` ${plain(title)} `.includes(` ${main} `)) return Infinity; // nem é essa música
  let s = 0;
  if (t.duration > 40 && dur) { const d = Math.abs(dur - t.duration); if (d > Math.max(45, t.duration * .25)) return Infinity; s += d; } // Shorts, versões de 1 hora…
  const topic = / - topic$/.test(ch), chName = ch.replace(/ - topic$/, '');
  // tem que ser do artista: o canal é dele (inclusive "ArtistaVEVO" e "Artista - Topic") ou o nome dele está no título
  const art = plain((t.artist || '').split(/,|&|\bfeat\b|\bft\b/i)[0]), chOk = artistLike(chName, t.artist) || (!!art && ch.replace(/[^a-z0-9]/g, '').includes(art.replace(/ /g, '')));
  if (art && !chOk && !` ${plain(title)} `.includes(` ${art} `)) { // outro artista… ou canal da gravadora/do compositor:
    // vale se a duração é a mesma e os créditos do vídeo citam o artista ou o álbum (nome de álbum com 2 palavras ou mais)
    const desc = ` ${plain(v.snippet?.description)} `, credits = [art, ...(t.album || '').split(/[/([:]/).map(plain).filter(x => x.includes(' '))];
    if (!(t.duration > 40 && Math.abs(dur - t.duration) <= 2 && credits.some(x => desc.includes(` ${x} `)))) return Infinity;
  }
  if (chOk) s -= topic ? 90 : 60; // "Artista - Topic" é o áudio oficial
  return s;
}
console.assert(ytBad('Karaokê - Rap do Zoro', { title: 'Rap do Zoro', artist: '7 Minutoz' }) && !ytBad('Rap do Zoro (Official Audio)', { title: 'Rap do Zoro', artist: '7 Minutoz' }) && !ytBad('Billy Joel - Piano Man', { title: 'Piano Man', artist: 'Billy Joel' }) && ytBad('Blinding Lights (Instrumental)', { title: 'Blinding Lights', artist: 'The Weeknd' }) && ytBad('ANC NIGHTCORE', { title: 'x', artist: 'y' }) && mainTitle('Rap do Zoro: O Maior Espadachim do Mundo (Nerd Hits)') === 'rap do zoro' && mainTitle('Get Lucky (feat. Pharrell)') === 'get lucky', 'ytBad');
async function ytSearch(t, q) {
  const r = await fetchT(`https://www.googleapis.com/youtube/v3/search?part=id&type=video&videoEmbeddable=true&safeSearch=none&maxResults=10&q=${encodeURIComponent(q)}&key=${encodeURIComponent(ytKey)}`);
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).items.map(i => i.id.videoId).filter(Boolean);
}
// "artista + nome" traz o canal oficial na frente; palavras extras ("audio", "-karaoke") pioravam a busca
const ytQueries = t => (t = real(t), [...new Set([`${t.artist} ${t.title.replace(/[|()[\]]/g, ' ').replace(/\s+/g, ' ')}`.trim(), `${t.artist} ${mainTitle(t.title)}`.trim()])]);
// confere título, canal e duração (pedido barato: 1 unidade); null = não deu para conferir agora
async function ytVet(t, ids) {
  t = real(t);
  if (!ids.length) return [];
  try {
    const r = await fetchT(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${ids.join(',')}&key=${encodeURIComponent(ytKey)}`);
    if (!r.ok) return null;
    const items = (await r.json()).items; items.forEach(v => ytDurs.set(v.id, isoSecs(v.contentDetails?.duration))); ytDurSave();
    return items.map(v => [v.id, ytScore(v, t)]).filter(([, s]) => s < Infinity).sort((a, b) => a[1] - b[1]).map(([id]) => id);
  } catch { return null; }
}
// "não achei" vale por uma semana: depois procura de novo (antes ficava na prévia para sempre)
const ytNone = JSON.parse(localStorage.getItem('ghm-ytn') || '{}'), ytWait = 7 * 864e5;
function ytSave(t, ids) {
  ytCache[t.id] = ids; localStorage.setItem('ghm-yt', JSON.stringify(ytCache));
  if (ids.length) delete ytNone[t.id]; else ytNone[t.id] = Date.now();
  localStorage.setItem('ghm-ytn', JSON.stringify(ytNone));
  markTrack(t.id);
}
async function ytIds(t) {
  let ids = ytCache[t.id];
  if (ids && ytChecked.has(t.id) && (ids.length || Date.now() - (ytNone[t.id] || 0) < ytWait)) return ids;
  let good = ids ? await ytVet(t, ids) : [];
  // nada salvo, ou os salvos eram karaokê etc.: busca (a segunda forma só se a primeira não trouxer a música certa)
  for (const q of ytQueries(t)) { if (good === null || good.length) break; ids = await ytSearch(t, q); good = await ytVet(t, ids); } // null: sem rede para conferir, não gasta outra busca
  if (good) { ids = good; ytChecked.add(t.id); localStorage.setItem('ghm-ytv', JSON.stringify([...ytChecked])); }
  else ids = ids.filter(id => id); // sem conferir (rede): usa, mas confere de novo na próxima vez
  ytSave(t, ids);
  return ids;
}
// ---------- SoundCloud: toca a própria música no player oficial deles ----------
// Música do SoundCloud não tem prévia e quase nunca está igual no YouTube: antes ela era pulada.
// Conversa por mensagens com o player (sem rodar script de fora dentro do app); imita o player do YouTube.
const SC_ORIGIN = 'https://w.soundcloud.com';
const scw = {
  f: null, st: 0, pos: 0, dur: 0, done: null, hooked: false, // hooked: o app (PC e celular) pôs um gancho no player para mudar a velocidade
  rate(v) { this.f?.contentWindow?.postMessage(JSON.stringify({ ghmRate: v }), SC_ORIGIN); },
  say(method, value) { this.f?.contentWindow?.postMessage(JSON.stringify({ method, value }), SC_ORIGIN); },
  load(id) { // true = carregada e pronta para tocar
    this.stopVideo();
    const f = this.f = el('iframe'); f.id = 'sc'; f.allow = 'autoplay'; f.title = 'SoundCloud';
    this.st = 3; this.pos = this.dur = 0; this.hooked = false;
    return new Promise(res => {
      const timer = setTimeout(() => this.done?.(false), 10000);
      this.done = ok => { clearTimeout(timer); this.done = null; res(ok); };
      f.src = `${SC_ORIGIN}/player/?url=${encodeURIComponent('https://api.soundcloud.com/tracks/' + Number(id))}&auto_play=false&show_teaser=false&show_artwork=false&buying=false&sharing=false&download=false`;
      $('ytbox').append(f);
    });
  },
  stopVideo() { this.done?.(false); this.f?.remove(); this.f = null; this.st = 0; },
  playVideo() { this.say('play'); },
  pauseVideo() { this.say('pause'); },
  seekTo(t) { this.pos = t; this.say('seekTo', t * 1000); },
  setVolume(v) { this.say('setVolume', v); },
  getCurrentTime() { return this.pos; },
  getDuration() { return this.dur; },
  getPlayerState() { return this.st; }, // mesmos números do YouTube: 0 fim, 1 tocando, 2 pausado, 3 carregando
};
// velocidade dentro do player do YouTube (o gancho do app mantém; o pedido normal da API fica como reserva)
const ytRate = () => { if (!yt?.setPlaybackRate) return; if (!ytInAd() && yt.getPlaybackRate?.() !== speed) yt.setPlaybackRate(speed); yt.getIframe?.()?.contentWindow?.postMessage(JSON.stringify({ ghmRate: speed }), 'https://www.youtube.com'); };
addEventListener('message', e => { if (e.origin === 'https://www.youtube.com' && e.source === yt?.getIframe?.()?.contentWindow && typeof e.data === 'string' && e.data.includes('ghmHook')) ytRate(); });
addEventListener('message', e => {
  if (!scw.f || e.source !== scw.f.contentWindow || e.origin !== SC_ORIGIN) return;
  let m; try { m = JSON.parse(e.data); } catch { return; }
  const at = (+m.value?.currentPosition || 0) / 1000, live = mode === 'sc' && !switching;
  if (m.ghmHook) { scw.hooked = true; scw.rate(speed); sleepPaint(); return; } // o gancho avisou que está no player: manda a velocidade de agora
  if (m.method === 'ready') { for (const n of ['play', 'pause', 'finish', 'playProgress', 'error']) scw.say('addEventListener', n); scw.setVolume(audio.volume * 100); scw.say('getDuration'); }
  else if (m.method === 'getDuration') { scw.dur = (+m.value || 0) / 1000; if (scw.dur) scw.st = 2; scw.done?.(scw.dur > 0); }
  else if (m.method === 'error') { if (scw.done) scw.done(false); else if (live) cantPlay(T('scNoPlay')); }
  else if (!live) { if (m.method === 'play') scw.pauseVideo(); }
  else if (m.method === 'playProgress') scw.pos = at;
  else if (m.method === 'play') { if (!wantPlay && document.hidden) return scw.pauseVideo(); scw.st = 1; cameBack(); wantPlay = true; playingUI(true); }
  else if (m.method === 'pause') { scw.st = 2; playingUI(false); if (at < scw.dur - 1.5) externalPause(); } // no fim ele "pausa" antes de avisar que acabou
  else if (m.method === 'finish') { scw.st = 0; ended(); }
});
const emb = () => mode === 'sc' ? scw : yt; // player de música completa em uso
const pausePlayer = () => mode === 'audio' ? audio.pause() : emb()?.pauseVideo?.();
// Não deu para tocar. Se a pessoa escolheu essa música, avisa e espera: nunca troca por outra. Na fila, segue em frente.
let chosenSeq = 0;
function cantPlay(msg) {
  const seq = playSeq, chosen = chosenSeq === seq, slept = sleptSeq === seq && !wantPlay; // timer já disparou: fica parado
  $('nartist').textContent = $('npartist').textContent = `${queue[idx].artist} · ${msg}`;
  switching = false; wantPlay = false; playingUI(false);
  if (!chosen && !slept && queue.length > 1) setTimeout(() => seq === playSeq && next(), 2500);
}
function ytState(e) {
  if (mode !== 'yt' || switching) { if (e.data === 1) yt.pauseVideo(); return; } // vídeo antigo voltou a tocar: para
  if (e.data === 1 && !wantPlay && document.hidden) { yt.pauseVideo(); return; } // o sistema retomou sozinho depois de outro app tocar: continua pausado
  if (e.data === 1) { cameBack(); wantPlay = true; playingUI(true); ytRate(); }
  if (e.data === 2) { playingUI(false); if (!ytInAd()) externalPause(); }
  if (e.data === 0) ended();
}
function ytError(e) { // vídeo bloqueado para players embutidos: tenta o próximo resultado, senão toca a prévia
  const t = queue[idx], ids = ytCache[t.id] || [];
  if (mode !== 'yt' || switching) return; // erro atrasado de um vídeo antigo
  t.ytTry = (t.ytTry || 0) + 1;
  if (ids[t.ytTry]) ytLoad(ids[t.ytTry], sbCache.get(ids[t.ytTry]));
  else { if ([100, 101, 150].includes(e?.data)) ytSave(t, []); playAudio(t, T('noFull')); } // nenhum toca aqui dentro
}
async function playAudio(t, note) {
  mode = 'audio'; $('ytbox').hidden = true; $('vidbtn').hidden = true; yt?.stopVideo?.(); scw.stopVideo();
  if (isOff(t)) { // baixada ou arquivo seu: toca do aparelho, sem internet
    const seq = playSeq, blob = await audioBlob(t);
    if (seq !== playSeq) return;
    if (blob) { if (offUrl) URL.revokeObjectURL(offUrl); offUrl = URL.createObjectURL(blob); switching = false; audio.src = offUrl; audio.play().catch(() => {}); $('nartist').textContent = `${t.artist} · ↓ ${T('fromDevice')}`; lySynced(); return; }
  }
  if (t.id.startsWith('dz_') && canFetch() && Date.now() - (t.srcAt || 0) > 6e5) { // a prévia do Deezer expira: pega um endereço novo
    const seq = playSeq;
    try { t.src = (await dzJson(`https://api.deezer.com/track/${t.id.slice(3)}`)).preview || t.src; t.srcAt = Date.now(); } catch {}
    if (seq !== playSeq) return;
  }
  if (!t.src && t.id.startsWith('sp_') && canFetch() && !t.noPreview) { // músicas vindas em lote não trazem a prévia: busca na hora
    const seq = playSeq;
    try { t.src = (await spotifyEntity('track', t.id.slice(3))).audioPreview?.url || ''; } catch {}
    if (!t.src) t.noPreview = true;
    if (seq !== playSeq) return;
  }
  if (!t.src) { // música do Spotify sem prévia e sem chave do YouTube, ou do SoundCloud que não abriu
    audio.removeAttribute('src');
    return cantPlay(T(t.id.startsWith('sc_') ? 'scNoPlay' : 'noPrevMsg'));
  }
  if (note) $('nartist').textContent = $('npartist').textContent = `${t.artist} · ${note}`; // também na tela da música
  switching = false; audio.src = t.src; audio.play().catch(() => {}); // só agora a música nova está no player
  lySynced();
}

// refaz a animação de entrada de um elemento (troca de música, avisos)
function swapAnim(...els) { for (const e of els) { if (!e) continue; e.classList.remove('swap'); void e.offsetWidth; e.classList.add('swap'); } }
function paintNow() {
  const t = queue[idx]; if (!t) return;
  if ($('ntitle').textContent !== t.title) { swapAnim($('ntitle'), $('nartist'), $('nptitle'), $('npartist')); for (const e of [$('ncover'), $('npcover')]) { e.classList.remove('cswap', 'swap'); void e.offsetWidth; e.classList.add('cswap'); } }
  $('ntitle').textContent = t.title;
  const cv = coverOf(t);
  $('ncover').src = cv || letterArt(t); $('ncover').style.visibility = ''; delete $('ncover').dataset.f; coverKeep(cv);
  $('nptitle').textContent = t.title; $('npartist').textContent = t.artist;
  $('npcover').src = cv || letterArt(t); if (cv) { setNpBg(cv); coverLook(); }
  const nf = $('nfav'); nf._t = t; favBtn(nf, t);
  $('nadd').hidden = $('npadd').hidden = false;
  nowPaint();
}
async function start(i, byUser) {
  if (!queue.length) return;
  statReset();
  logListen(false);
  idx = (i + queue.length) % queue.length;
  const t = edApply(queue[idx]), seq = ++playSeq;
  if (byUser) { chosenSeq = seq; batteryOnce(); }
  listen = t;
  if (djExtends() && canFetch()) djPrepare(); // prepara o próximo bloco
  switching = true; audio.pause(); yt?.stopVideo?.(); scw.stopVideo();
  wantPlay = true; kickTries = 0; startAt = performance.now(); dropHold(); if (follow) followPaint();
  $('nartist').textContent = t.artist;
  paintNow(); qpRecent(t); qpPaint();
  document.title = `${t.title} · GHMusic`;
  document.querySelectorAll('#list > .card, #list > .row').forEach(c => c.classList.remove('on'));
  const j = shown.findIndex(x => x.id === t.id);
  if (j >= 0) $('list').querySelectorAll(':scope > .card, :scope > .row')[j]?.classList.add('on');
  mediaMeta(t);
  loadLyrics(t);
  if (byUser && set.autoLy) openNp();
  if (t.id.startsWith('sc_') && navigator.onLine && !isOff(t)) { // toca a própria, não uma "parecida" do YouTube
    $('ytbox').hidden = $('vidbtn').hidden = false; $('ytbox').classList.add('sc');
    const ok = await scw.load(t.id.slice(3));
    if (seq !== playSeq) return;
    // o SoundCloud libera só 30 s de algumas: prefere a versão inteira do YouTube, se houver
    const teaser = ok && scw.dur > 29 && scw.dur < 31;
    if (teaser) t.snip = true;
    const whole = teaser && ytKey ? await ytIds(t).catch(() => []) : [];
    if (seq !== playSeq) return;
    if (ok && !whole.length) {
      mode = 'sc'; ytSkip = []; ytVid = ''; switching = false; audio.pause();
      $('nartist').textContent = `${t.artist} · SoundCloud`;
      scw.setVolume(audio.volume * 100); scw.playVideo(); lySynced(); return;
    }
    scw.stopVideo(); // o SoundCloud não liberou: tenta pelo caminho de sempre
  }
  if (t.preview && ytKey && !isOff(t)) {
    try {
      const ids = await ytIds(t);
      const [, segs] = await Promise.all([ytApi(), ids.length ? sbQuick(ids[0]) : null]);
      if (seq !== playSeq) return; // o usuário já trocou de música
      if (ids.length) { mode = 'yt'; $('ytbox').classList.remove('sc'); switching = false; audio.pause(); t.ytTry = 0; $('ytbox').hidden = false; $('vidbtn').hidden = false; yt.setVolume(audio.volume * 100); ytLoad(ids[0], segs); lySynced(); }
      else playAudio(t, T('noFull'));
    } catch { if (seq === playSeq) playAudio(t, T('ytDown')); }
  } else playAudio(t);
  if (t.duration == null) audio.onloadedmetadata = () => { t.duration = audio.duration; };
}

let shuffle = false, repeat = false;
const setShuffle = on => { shuffle = on; document.querySelectorAll('[data-ctl=shuffle]').forEach(b => b.setAttribute('aria-pressed', on)); };
const setRepeat = on => { repeat = on; document.querySelectorAll('[data-ctl=repeat]').forEach(b => b.setAttribute('aria-pressed', on)); };
const next = () => {
  if (qStop && !upNext.length && idx >= queue.length - 1 && !djExtends()) { if (!isPaused()) toggle(); return; }
  if (upNext.length) { queue.splice(idx + 1, 0, upNext.shift()); start(idx + 1); }
  else if (djExtends()) djExtend();
  else {
    const open = shuffle ? queue.map((_, i) => i).filter(i => !isBlocked(queue[i])) : null;
    const i = open ? open[Math.floor(Math.random() * open.length)] ?? -1 : openIdx(queue, idx + 1, 1);
    if (i < 0) { if (!isPaused()) toggle(); return; } // a fila inteira está bloqueada
    start(i);
  }
};
// Anúncio do YouTube: o player informa o tempo e a duração do anúncio, não da música.
// É anúncio se o vídeo tocando não é o que pedimos, ou se dura bem menos que a música.
let ytVid = '';
function ytInAd() {
  if (mode !== 'yt' || !yt?.getDuration) return false;
  const id = yt.getVideoData?.()?.video_id, d = yt.getDuration(), want = queue[idx]?.duration || 0;
  if (id && ytVid && id !== ytVid) return true;
  if (!d) return yt.getPlayerState?.() === 1; // tocando sem duração ainda: não é a música
  return want > 60 ? d < want * .6 : d < 45;
}
console.assert(typeof ytInAd() === 'boolean', 'ytInAd');
// ---------- Só a música: pula introdução e trechos que não são música (SponsorBlock) ----------
// Base pública e colaborativa que marca, em cada vídeo do YouTube, introdução, falas, "se inscreva", créditos…
// A consulta é anônima: vai só o começo (4 letras) do código embaralhado do vídeo; a base devolve vários vídeos e o app escolhe.
// O tempo do app (barra, letra, sincronia, letra ao vivo) conta só a música: a introdução de 9 s some e a letra bate.
let ytSkip = []; // trechos [início, fim] do vídeo atual, em segundos do vídeo
const sbCache = new Map();
function sbPick(list) { // só o que é seguro pular: "não é música", introdução e final; o resto só se estiver no começo ou no fim
  const segs = list.filter(x => Array.isArray(x.segment) && x.segment[1] - x.segment[0] >= 1).filter(x => {
    const [a, b] = x.segment, d = x.videoDuration || 0;
    return ['music_offtopic', 'intro', 'outro'].includes(x.category) || a < 1 || (d && b >= d - 1);
  }).map(x => [Math.max(0, +x.segment[0]), +x.segment[1]]).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [a, b] of segs) { const l = out.at(-1); if (l && a <= l[1] + .5) l[1] = Math.max(l[1], b); else out.push([a, b]); }
  return out;
}
console.assert(JSON.stringify(sbPick([{ category: 'intro', segment: [0, 9] }, { category: 'selfpromo', segment: [0, 8.8] }, { category: 'selfpromo', segment: [60, 70], videoDuration: 220 }, { category: 'music_offtopic', segment: [200, 220] }])) === '[[0,9],[200,220]]', 'sbPick');
async function sbSegments(vid) {
  if (sbCache.has(vid)) return sbCache.get(vid);
  try {
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(vid)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 4);
    const r = await fetchT(`https://sponsor.ajay.app/api/skipSegments/${hash}?categories=${encodeURIComponent('["music_offtopic","intro","outro","sponsor","selfpromo","interaction","preview"]')}&actionTypes=${encodeURIComponent('["skip"]')}`, {}, 4000);
    if (!r.ok && r.status !== 404) return []; // fora do ar: toca normal, tenta de novo na próxima vez
    const segs = r.ok ? sbPick((await r.json()).find(x => x.videoID === vid)?.segments || []) : [];
    sbCache.set(vid, segs); return segs;
  } catch { return []; }
}
// Só pula o que o vídeo tem A MAIS que a música oficial: se o vídeo tem o mesmo tamanho da música, a "introdução"
// marcada faz parte dela (pular desalinharia a letra). Vídeo 20 s mais longo com 20 s de introdução: pula.
function sbFit(segs, vd, td) {
  if (!segs.length || !(vd > 0) || !(td > 40)) return segs;
  const extra = vd - td, len = x => x.reduce((n, [a, b]) => n + b - a, 0);
  if (extra < 3) return [];
  if (len(segs) <= extra + 5) return segs;
  const first = segs[0]; // não cabe tudo: fica só a introdução do começo, se couber
  return first[0] < 1 && first[1] - first[0] <= extra + 5 ? [first] : [];
}
console.assert(sbFit([[0, 24]], 219, 218).length === 0 && sbFit([[0, 9]], 239, 218).length === 1 && sbFit([[0, 9], [200, 230]], 240, 218).length === 1 && sbFit([[0, 9]], 230, 0).length === 1, 'sbFit');
// duração de cada vídeo (vem junto na conferência do vídeo; guardada para saber já ao abrir)
const ytDurs = new Map((() => { try { return Object.entries(JSON.parse(localStorage.getItem('ghm-ytd') || '{}')); } catch { return []; } })());
const ytDurSave = () => { try { localStorage.setItem('ghm-ytd', JSON.stringify(Object.fromEntries([...ytDurs].slice(-3000)))); } catch {} };
let ytFitFor = '';
// trechos do vídeo em até 0,9 s; se a base demorar, null (começa a tocar e aplica quando chegar)
const sbQuick = vid => Promise.race([sbSegments(vid), new Promise(r => setTimeout(() => r(null), 900))]);
function ytLoad(vid, segs) {
  const td = queue[idx]?.duration, vd = ytDurs.get(vid);
  ytVid = vid; ytSkip = segs ? sbFit(segs, vd, td) : []; ytFitFor = vd ? vid : '';
  if (!segs) sbSegments(vid).then(x => { if (ytVid === vid) { ytSkip = x; ytFitFor = ''; } });
  const st = vd && ytSkip[0]?.[0] < 1 ? ytSkip[0][1] : 0; // introdução no começo: já abre na música (só com a duração conferida)
  yt.loadVideoById({ videoId: vid, startSeconds: st }); // sempre explícito: o YouTube retomaria de onde o mesmo vídeo parou
}
// tempo do vídeo <-> tempo da música (descontando os trechos pulados)
const v2s = (v, segs = ytSkip) => segs.reduce((x, [a, b]) => x - Math.max(0, Math.min(v, b) - a), v);
const s2v = (t, segs = ytSkip) => segs.reduce((v, [a, b]) => v >= a ? v + b - a : v, t);
console.assert(v2s(20, [[0, 9]]) === 11 && s2v(11, [[0, 9]]) === 20 && v2s(5, [[0, 9]]) === 0 && s2v(0, [[0, 9]]) === 9 && v2s(150, [[0, 9], [100, 110]]) === 131 && s2v(131, [[0, 9], [100, 110]]) === 150, 'v2s');
function ytSkipCheck() { // a cada meio segundo: entrou num trecho marcado, pula (no fim do vídeo, já vai para a próxima)
  if (mode !== 'yt' || !ytSkip.length || ytInAd() || isPaused()) return;
  const v = yt.getCurrentTime?.() || 0, d = yt.getDuration?.() || 0;
  if (d && ytFitFor !== ytVid) { ytFitFor = ytVid; if (!ytDurs.has(ytVid)) { ytDurs.set(ytVid, Math.round(d)); ytDurSave(); } ytSkip = sbFit(ytSkip, d, queue[idx]?.duration); if (!ytSkip.length) return; } // agora com a duração real do vídeo
  if (d && ytSkip.reduce((n, [a, b]) => n + b - a, 0) > d * .5) { ytSkip = []; return; } // marcação estranha (mais da metade): ignora
  const seg = ytSkip.find(([a, b]) => v >= a - .05 && v < b - .3);
  if (!seg) return;
  if (d && seg[1] >= d - 1.5) return ended();
  yt.seekTo(seg[1], true);
}
const curTime = () => mode === 'audio' ? audio.currentTime : ytInAd() ? 0 : v2s(emb()?.getCurrentTime?.() || 0);
const curDur = () => mode === 'audio' ? audio.duration : ytInAd() ? queue[idx]?.duration || 0 : Math.max(0, (emb()?.getDuration?.() || 0) - ytSkip.reduce((n, [a, b]) => n + b - a, 0));
const seekTo = s => mode === 'audio' ? (audio.currentTime = s) : (!ytInAd() && emb().seekTo(s2v(s), true));
const isPaused = () => mode === 'audio' ? audio.paused : emb()?.getPlayerState?.() !== 1;
const prev = () => curTime() > 3 ? seekTo(0) : start(backIdx());
// wantPlay: o app deve estar tocando. Só o usuário (pausar) desliga. Se o player parar sozinho
// (troca de música na fila, Android bloqueando o play sem toque, tela apagada), o app dá play de novo.
var speed = (v => v >= .5 && v <= 2 ? v : 1)(+localStorage.getItem('ghm-speed')), fixedQ = null; // velocidade escolhida; fila com hora de acabar (não é emendada pelo DJ)
let wantPlay = false, kickTries = 0, startAt = 0, switching = false; // switching: entre parar uma música e a próxima começar
const resume = () => mode === 'audio' ? audio.play().catch(() => {}) : emb()?.playVideo?.();
// um pulinho no botão de play/pausa
const pulse = () => document.querySelectorAll('[data-ctl=play]').forEach(b => { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); });
const toggle = () => {
  pulse();
  if (idx < 0) return shown.length && playFrom(shown, 0);
  dropHold(); // a pessoa mandou: não volta mais sozinha
  if (isPaused()) { wantPlay = true; kickTries = 0; resume(); } else { wantPlay = false; pausePlayer(); }
  widgetPush(); // Android: avisa logo que quer tocar (a página volta a ficar "visível" para tocar em segundo plano)
};
setInterval(() => {
  if (!wantPlay || switching || idx < 0 || !isPaused() || kickTries > 8) return; // trocando de música: nunca retoma o player antigo
  if (mode === 'audio' && (!audio.getAttribute('src') || audio.ended)) return;
  if (mode !== 'audio' && [0, 3].includes(emb()?.getPlayerState?.())) return; // terminou ou ainda carregando
  if (++kickTries > 8) return toast(T('playStuck')); // desistiu: diz, em vez de ficar parado sem explicação
  resume();
}, 1200);
let visAt = 0; document.addEventListener('visibilitychange', () => { visAt = performance.now(); });
function externalPause() {
  if (!wantPlay || performance.now() - startAt < 2000) return; // troca de música: pausas normais do player
  if (performance.now() - visAt < 3000) return; // o app acabou de sair/voltar da tela: pausa do sistema, o app retoma sozinho
  wantPlay = false; if (GHN) toast(T('otherApp')); holdResume(); // no PC, pausa assim é tecla ou fone, não outro app
}
function playingUI(on) {
  mediaState(on);
  playingIcons(on);
}
function playingIcons(on) {
  document.querySelectorAll('[data-ctl=play]').forEach(b => { b.innerHTML = ic(on ? 'pause' : 'play'); b.setAttribute('aria-label', T(on ? 'pause' : 'play')); });
  document.querySelector('footer').classList.toggle('playing', on);
  $('nbplay').innerHTML = ic(on ? 'pause' : 'play');
  $('np').classList.toggle('paused', !on);
}
const ended = () => {
  logListen(true);
  // timer: para no fim da música; quem deu play de novo depois dele (por qualquer botão) segue a fila
  if (sleepAt === 'end' || (sleptSeq === playSeq && !wantPlay)) { sleepAt = 0; sleptSeq = 0; sleepPaint(); wantPlay = false; playingUI(false); return; }
  repeat ? start(idx) : next();
};
let adShown = false;
const tick = () => {
  if (follow) return; // o player mostra a música do outro aparelho
  const ad = ytInAd();
  if (ad !== adShown) { adShown = ad; const t = queue[idx]; if (t) $('nartist').textContent = ad ? `${t.artist} · ${T('adShort')}` : t.artist; }
  const c = curTime(), d = curDur(); $('cur').textContent = fmt(c); $('dur').textContent = fmt(d); if (d) { $('seek').value = c / d * 100; paintRange($('seek')); }
  if (Date.now() - (stLast?.w || 0) > 5000) statTick(); }; // eventos do player chegam mesmo com o app em segundo plano

// Vídeo escondido por padrão; o botão de vídeo mostra/esconde e a escolha fica salva.
const setVid = on => { $('ytbox').classList.toggle('off', !on); $('vidbtn').setAttribute('aria-pressed', on); localStorage.setItem('ghm-vid', on ? '1' : ''); };
$('vidbtn').onclick = () => setVid($('ytbox').classList.contains('off'));
setVid(!!localStorage.getItem('ghm-vid'));
const CTL = { play: toggle, next, prev, shuffle: () => setShuffle(!shuffle), repeat: () => setRepeat(!repeat) };
const act = c => (follow && remoteCtl(c)) || CTL[c](); // acompanhando outro aparelho, o comando vai para ele
document.querySelectorAll('[data-ctl]').forEach(b => b.onclick = () => act(b.dataset.ctl));
var scrubAt = 0; // arrastando a barra do outro aparelho: não repinta por cima do dedo
function followScrub(bar, label, send) {
  const to = bar.value / 100 * (follow.d || follow.t.duration || 0);
  $(label).textContent = fmt(to); scrubAt = send ? 0 : Date.now();
  if (send) remoteCtl('seek', to);
}
audio.onplay = () => { if (mode !== 'audio' || switching || (!wantPlay && document.hidden)) { audio.pause(); return; } cameBack(); wantPlay = true; playingUI(true); }; // pausado por outro app: o sistema não retoma sozinho // inclui o sistema retomando depois de uma ligação
audio.onpause = () => { playingUI(false); if (!audio.ended && audio.currentTime > 1) externalPause(); };
audio.onended = ended;
audio.onerror = () => { if (idx >= 0 && mode === 'audio' && audio.getAttribute('src')) cantPlay(T(chosenSeq === playSeq ? 'unavail' : 'skipping')); };
audio.ontimeupdate = tick;
setInterval(() => { if (mode !== 'audio' && emb()?.getCurrentTime) { ytSkipCheck(); tick(); } }, 500);
$('seek').oninput = e => { if (follow) return followScrub(e.target, 'cur'); const d = curDur(); if (d) seekTo(e.target.value / 100 * d); };
$('seek').onchange = e => { if (follow) followScrub(e.target, 'cur', true); };
const setVol = v => { audio.volume = v; yt?.setVolume?.(v * 100); scw.setVolume(v * 100); localStorage.setItem('ghm-vol', v); for (const id of ['vol', 'npvol', 'svol']) { const s = $(id); if (s) { s.value = v; paintRange(s); } } $('npmute').innerHTML = ic(v > 0 ? 'vol' : 'volx'); };
// o volume está no player de baixo (PC) e na tela da música (PC e celular); os dois controlam a mesma coisa
for (const id of ['vol', 'npvol']) {
  $(id).oninput = e => { if (!follow?.rc) return setVol(+e.target.value); scrubAt = Date.now(); paintRange(e.target); };
  $(id).onchange = e => { if (follow?.rc) { scrubAt = 0; remoteCtl('vol', +e.target.value); } };
}
let volBack = .8; // volume de antes de silenciar
$('npmute').onclick = () => { const v = +$('npvol').value; if (v > 0) { volBack = v; setVol(0); } else setVol(volBack); if (follow?.rc) remoteCtl('vol', +$('npvol').value); };
setVol(+(localStorage.getItem('ghm-vol') ?? 0.8));
document.onkeydown = e => { if (e.key === 'F5') { e.preventDefault(); if (!e.repeat) pageRefresh(); } if (e.code === 'Space' && !/INPUT|BUTTON|TEXTAREA/.test(e.target.tagName) && !$('quizdlg').open) { e.preventDefault(); act('play'); } if (e.key === 'Escape' && $('np').classList.contains('open')) closeNp(); };
// ---------- Controles do sistema: tela de bloqueio, notificação, widget e fones ----------
// No Android o plugin MediaSession cria um serviço em primeiro plano (a música continua com a tela apagada ou fora do app),
// a notificação/widget de mídia e recebe os botões de fones Bluetooth e com fio (toque, 2 toques = próxima, 3 = anterior).
const MSP = window.Capacitor?.Plugins?.MediaSession;
// nunca deixa um erro do plugin parar o app (algumas funções dele não devolvem Promise)
const msp = (fn, ...a) => { try { const r = MSP?.[fn]?.(...a); r?.catch?.(() => {}); } catch {} };
const nativeArt = new Map();
async function artFor(t) { // o Android não lê endereços blob: (capas de arquivos locais): converte para imagem embutida
  const c = navigator.onLine ? coverOf(t) : coverMem.get(coverOf(t)) || coverOf(t); // sem internet, a notificação usa a cópia
  if (!c.startsWith('blob:')) return c;
  if (nativeArt.has(c)) return nativeArt.get(c);
  const img = new Image(); img.src = c; await img.decode().catch(() => {});
  const cv = document.createElement('canvas'), k = Math.min(1, 400 / Math.max(img.width || 1, img.height || 1));
  cv.width = Math.max(1, img.width * k); cv.height = Math.max(1, img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  const d = cv.toDataURL('image/jpeg', .85); nativeArt.set(c, d); return d;
}
async function mediaMeta(t) {
  const art = await artFor(t).catch(() => '');
  const m = { title: t.title, artist: t.artist, album: t.album || 'GHMusic', artwork: art ? [{ src: art, sizes: '512x512', type: 'image/jpeg' }] : [] };
  if (MSP) msp('setMetadata', m);
  else if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata(m);
  widgetPush();
}
function mediaState(on) {
  const st = idx < 0 ? 'none' : on ? 'playing' : 'paused';
  if (MSP) msp('setPlaybackState', { playbackState: st });
  else if ('mediaSession' in navigator) navigator.mediaSession.playbackState = st;
  widgetPush();
}
// ---------- Widgets: tela inicial do Android e mini player flutuante do PC ----------
// Os dois só recebem o estado (texto, capa, tocando/pausado) e devolvem toques nos botões; nada além disso.
// Botão do mini player no player do app (PC): mostra/esconde a barrinha flutuante a qualquer momento
if (window.ghm?.miniToggle) {
  const mb = $('minibtn'); mb.hidden = false;
  mb.onclick = () => { if (idx < 0) return toast(T('miniNeedSong')); window.ghm.miniToggle(); };
  window.ghm.onMiniVis?.(on => mb.setAttribute('aria-pressed', !!on));
}
var WGN = window.Capacitor?.Plugins?.GHNative, wgLast = '', wgSeq = 0; // var: saveSet pode chamar antes desta linha
async function widgetPush() {
  if (!window.ghm?.mini && !WGN?.widget) return;
  const seq = ++wgSeq, t = idx >= 0 ? queue[idx] : null, h = document.documentElement;
  let art = t ? await artFor(t).catch(() => '') : '';
  if (seq !== wgSeq) return; // chegou um estado mais novo enquanto a capa carregava
  if (!/^https:\/\/|^data:image\/(jpeg|png|webp);base64,/.test(art)) art = '';
  const st = { has: !!t, title: t?.title || '', artist: t?.artist || '', art, playing: !!t && !isPaused(), want: !!t && (wantPlay || !!extHold), fav: !!t && isFav(t), canFav: !!t && !t.local,
    light: isLight(), anim: set.anim, hot: getComputedStyle(h).getPropertyValue('--hot').trim() || '#ff5a1f', mono: !!MONO[h.dataset.theme], idle: T('wgIdle'), open: T('wgOpen') };
  if (window.ghm?.mini) { // PC: textos e cores para o painel de personalizar do mini player
    const css = getComputedStyle(h);
    st.menu = Object.fromEntries(Object.entries({ custom: 'mnCustom', title: 'mnTitle', shape: 'mnShape', bar: 'mnBar', pill: 'mnPill', card: 'mnCard', compact: 'mnCompact', bg: 'mnBg', app: 'mnApp', dark: 'thDark', light: 'thLight', accent: 'mnAccent', opacity: 'mnOpacity', prog: 'mnProg', fav: 'mnFav', aPrev: 'prev', aNext: 'next', aPlay: 'play', aPause: 'pause', aFav: 'fav', aClose: 'close' }).map(([k, v]) => [k, T(v)]));
    st.theme = Object.fromEntries(['card', 'paper', 'ink', 'dim', 'line', 'hot', 'onhot', 'serif', 'sans'].map(k => [k, css.getPropertyValue('--' + k).trim()]));
    st.theme.sharp = h.dataset.corners === 'sharp';
  }
  const k = JSON.stringify(st) + set.mini; if (k === wgLast) return; wgLast = k;
  if (window.ghm?.mini) window.ghm.mini(st, set.mini);
  else WGN.widget(st).catch(() => {});
}
function wgFav() {
  const t = queue[idx]; if (!t || t.local) return;
  favs = isFav(t) ? favs.filter(f => f.id !== t.id) : [...favs, t]; saveFavs(); syncFavViews(t);
  if (view === 'favs') show('favs');
}
const WG_CMD = { play: toggle, next, prev, fav: wgFav };
window.ghm?.onMiniCmd?.(c => Object.hasOwn(WG_CMD, c) && WG_CMD[c]());
const wgListen = () => nativeOn(WGN, 'widget', d => Object.hasOwn(WG_CMD, d?.action) && WG_CMD[d.action]());
if (WGN?.widget) { setTimeout(() => { wgListen(); widgetPush(); }, 1500); document.addEventListener('visibilitychange', () => !document.hidden && wgListen()); }
setInterval(() => {
  if (idx < 0) return;
  const d = curDur(), p = curTime();
  window.ghm?.miniPos?.(p || 0, d || 0); // tempo do mini player (PC)
  if (!(d > 0) || !(p >= 0) || p > d) return;
  const pos = { duration: d, position: p, playbackRate: speed };
  if (MSP) msp('setPositionState', pos);
  else try { navigator.mediaSession?.setPositionState?.(pos); } catch {}
}, 1000);
const MEDIA_ACTIONS = {
  play: () => { if (isPaused()) toggle(); }, pause: () => { dropHold(); if (!isPaused()) toggle(); },
  nexttrack: next, previoustrack: prev, stop: () => { dropHold(); if (!isPaused()) toggle(); },
  seekto: d => d?.seekTime != null && seekTo(d.seekTime),
  seekforward: () => seekTo(Math.min(curDur(), curTime() + 10)), seekbackward: () => seekTo(Math.max(0, curTime() - 10)),
};
for (const [a, f] of Object.entries(MEDIA_ACTIONS)) {
  if (MSP) msp('setActionHandler', { action: a }, f);
  else try { navigator.mediaSession?.setActionHandler(a, f); } catch {}
}
// trocar de aba pelo menu: com a transição nativa (a tela antiga sai e a nova entra); sem suporte ou sem animação, troca direto
const goTab = v => show(v); // sem foto da tela antiga por cima da nova: cada tela já tem a própria entrada
document.querySelectorAll('nav button').forEach(b => b.onclick = () => goTab(b.dataset.view));
$('srchbtn').onclick = () => goTab('search');

