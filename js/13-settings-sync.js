// ---------- Tela de configurações ----------
const THUMB = { dark: ['#161616', '#fff'], light: ['#fff', '#111'], amoled: ['#000', '#fff'], midnight: ['#0a0f1f', '#eef1ff'], forest: ['#0c1411', '#eaf4ee'], sepia: ['#f2e8d5', '#2b2117'], rose: ['#fff3f5', '#2a0f17'], bw: ['#000', '#fff'], wb: ['#fff', '#000'] }; // fundo e texto da miniatura
function renderSettings() {
  $('sett').textContent = T('settings');
  const body = $('setbody');
  // cada tema numa aba: as seções (h3) vão para a aba do seu tema
  const box = Object.fromEntries(SET_CATS.map(([c]) => { const d = el('div', 'setcat'); d.dataset.cat = c; d.setAttribute('role', 'tabpanel'); return [c, d]; }));
  let cur = box.ly;
  const h3 = k => { cur = box[SET_OF[k]] || cur; cur.append(el('h3', null, T(k))); };
  let rowN = 0;
  const row = (k, ctrl, hint) => { const r = el('div', 'set'), s = el('span', null, T(k)); r.style.setProperty('--i', rowN++); if (hint) s.append(el('small', null, T(hint))); r.append(s, ctrl); cur.append(r); return r; };
  const seg = (key, opts, after) => {
    const s = el('div', 'seg');
    for (const [v, k, ff] of opts) { const b = el('button', null, T(k)); if (ff) b.style.fontFamily = ff; b.setAttribute('aria-pressed', set[key] === v); b.onclick = () => { set[key] = v; saveSet(); after?.(); renderSettings(); }; s.append(b); }
    return s;
  };
  const sw = (on, fn) => { const b = el('button', 'sw'); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', on); b.onclick = () => { fn(b.getAttribute('aria-checked') !== 'true'); renderSettings(); }; return b; };
  const homeAgain = () => view === 'home' && show('home');
  // Letras primeiro: é o que mais se procura (inclui padronizar o adiantamento/atraso de todas as letras)
  h3('sLyrics');
  if (window.ghm) row('sLySync', sw(set.lySync, on => { set.lySync = on; saveSet(); if (!on) syncStop(); }), 'sLySyncHint').id = 'set-lysync';
  if (SYA) { // celular: a medição vale para todas as músicas enquanto estiver ligada
    const r = row('sLySync', sw(set.lySyncA, on => { set.lySyncA = on; saveSet(); if (on) syncStart(true); else syncStop(true); }), 'sLySyncHintA'); r.id = 'set-lysync';
    r.querySelector('span').append(el('small', null, set.lySyncA ? T(SY.on ? 'lySyncOn' : SY.err ? 'lySyncDenied' : 'lySyncIdle') : ''));
    if (set.lySyncA && !SY.on) { const b = el('button', 'btn'); b.innerHTML = ic('refresh'); b.append(T('lySyncNow')); b.onclick = () => syncStart(true); row('lySyncNow', b); }
  }
  if (window.ghm || SYA) row('lySyncCount', el('span', 'help', T('lySyncCountN', Object.keys(lyAuto).length)));
  row('sLyOn', sw(set.lyrics, on => { set.lyrics = on; saveSet(); applyLyOn(); }), 'sLyOnHint');
  if (window.ghm || SYA) row('sAiLive', sw(set.aiLive, on => { set.aiLive = on; saveSet(); if (!on) liveStop(); }), 'sAiLiveHint');
  row('sAutoLy', sw(set.autoLy, on => { set.autoLy = on; saveSet(); }), 'sAutoLyHint');
  h3('sAppearance');
  const pr = el('div', 'styles');
  for (const k of Object.keys(PRESETS)) { const P = { ...LOOK_DEF, ...PRESETS[k] }, b = el('button'), th = el('span', `sthumb ${P.shell === 'gallery' ? 'gal' : ''} ${P.wall}`), [bg, fg] = THUMB[P.theme] || THUMB.dark;
    th.style.cssText = `--bg:${bg};--fg:${fg};--ac:${MONO[P.theme] || (P.accent === 'cover' ? coverHot || '#c98a1b' : P.accent)}`; th.append(...Array.from({ length: 5 }, () => el('i'))); b.append(th, T(k));
    b.setAttribute('aria-pressed', Object.keys(LOOK_DEF).every(x => set[x] === P[x])); b.onclick = () => { Object.assign(set, LOOK_DEF, PRESETS[k]); saveSet(); coverLook(); renderSettings(); if (view === 'home') show('home'); }; pr.append(b); }
  row('sPresets', pr, 'sPresetsHint');
  const thr = row('sTheme', seg('theme', [['dark', 'thDark'], ['light', 'thLight'], ['amoled', 'thAmoled'], ['midnight', 'thMidnight'], ['forest', 'thForest'], ['sepia', 'thSepia'], ['rose', 'thRose'], ['bw', 'thBW'], ['wb', 'thWB'], ['auto', 'thAuto']]));
  if (MONO[document.documentElement.dataset.theme]) thr.querySelector('span').append(el('small', null, T('thMonoHint')));
  const sws = el('div', 'swatches');
  for (const c of ACCENTS) { const b = el('button'); b.style.background = c; b.setAttribute('aria-pressed', set.accent === c); b.setAttribute('aria-label', c); b.onclick = () => { set.accent = c; saveSet(); renderSettings(); }; sws.append(b); }
  const cov = el('button', 'cov'); cov.setAttribute('aria-pressed', set.accent === 'cover'); cov.setAttribute('aria-label', T('accCover')); cov.title = T('accCover');
  cov.onclick = () => { set.accent = 'cover'; saveSet(); coverLook(); renderSettings(); };
  const own = /^#[0-9a-f]{6}$/i.test(set.accent) && !ACCENTS.includes(set.accent);
  const pick = el('button', 'pickc'); pick.innerHTML = ic('edit'); pick.setAttribute('aria-pressed', own); pick.setAttribute('aria-label', T('accCustom')); pick.title = T('accCustom');
  if (own) { pick.style.background = set.accent; pick.style.color = '#fff'; }
  pick.onclick = () => openColor(/^#[0-9a-f]{6}$/i.test(set.accent) ? set.accent : '#ff5a1f', c => { set.accent = c; saveSet(); renderSettings(); });
  sws.append(cov, pick);
  row('sAccent', sws);
  row('sFont', seg('font', [['inter', 'bInter', 'Inter'], ['serif', 'fSerif', 'Georgia,serif'], ['sans', 'fSans', '"Segoe UI",system-ui'], ['fraunces', 'fFraunces', 'Fraunces'], ['grotesk', 'fGrotesk', '"Space Grotesk"'], ['bebas', 'fBebas', '"Bebas Neue"'], ['syne', 'fSyne', 'Syne'], ['caveat', 'fCaveat', 'Caveat'], ['mono', 'fMono', '"JetBrains Mono"']]));
  row('sBody', seg('body', [['system', 'bSystem', 'system-ui'], ['inter', 'bInter', 'Inter'], ['atkinson', 'bAtk', 'Atkinson'], ['grotesk', 'fGrotesk', '"Space Grotesk"'], ['mono', 'fMono', '"JetBrains Mono"']]));
  row('sH1', seg('h1', [['solid', 'h1Solid'], ['outline', 'h1Outline'], ['grad', 'h1Grad']]));
  row('sSize', seg('size', [['s', 'szS'], ['m', 'szM'], ['l', 'szL'], ['xl', 'szXL']]));
  h3('sLayout');
  row('sGrid', seg('grid', [['big', 'grBig'], ['compact', 'grCompact'], ['list', 'grList']]));
  row('sShell', seg('shell', [['glass', 'shGlass'], ['rail', 'shRail'], ['immersive', 'shImmersive'], ['gallery', 'shGallery']], homeAgain));
  if (set.shell === 'gallery') row('sWall', seg('wall', [['mosaic', 'wlMosaic'], ['frame', 'wlFrame'], ['polaroid', 'wlPolaroid'], ['color', 'wlColor']]));
  row('sBar', seg('bar', [['float', 'barFloat'], ['dock', 'barDock'], ['mini', 'barMini']]));
  row('sCovers', seg('covers', [['square', 'cvSquare'], ['round', 'cvRound']]));
  row('sCorners', seg('corners', [['round', 'cnRound'], ['sharp', 'cnSharp']]));
  row('sBg', seg('bg', [['plain', 'bgPlain'], ['glow', 'bgGlow'], ['aurora', 'bgAurora'], ['grain', 'bgGrain']], coverLook));
  row('sLySize', seg('ly', [['s', 'szS'], ['m', 'szM'], ['l', 'szL'], ['xl', 'szXL']]));
  const rs = el('button', 'btn'); rs.innerHTML = ic('refresh'); rs.append(T('sReset')); rs.onclick = () => { Object.assign(set, LOOK_DEF, LOOK_START); saveSet(); renderSettings(); };
  row('sReset', rs);
  h3('sHomeSec');
  row('sHomeRecent', sw(set.hRecent, on => { set.hRecent = on; saveSet(); homeAgain(); }));
  row('sHomeArtists', sw(set.hArtists, on => { set.hArtists = on; saveSet(); homeAgain(); }));
  row('sHomeNew', sw(set.hNew, on => { set.hNew = on; saveSet(); homeAgain(); }));
  row('sHomeAlbums', sw(set.hAlbums, on => { set.hAlbums = on; saveSet(); homeAgain(); }));
  row('sHomeTrend', sw(set.hTrend, on => { set.hTrend = on; saveSet(); homeAgain(); }));
  h3('sNotes');
  row('sNoteMile', sw(set.noteMile, on => { set.noteMile = on; saveSet(); }), 'sNoteMileHint');
  if (window.ghm) { h3('sWidget'); row('sMini', seg('mini', [['bg', 'miniBg'], ['always', 'miniAlways'], ['off', 'miniOff']], () => { wgLast = ''; widgetPush(); }), 'sMiniHint'); }
  else if (GHN) {
    h3('sWidget');
    const wb = el('button', 'btn'); wb.innerHTML = ic('plus'); wb.append(T('wgAdd'));
    wb.onclick = async () => { let ok = false; try { ok = (await GHN.widgetPin()).ok; } catch {} if (!ok) toast(T('sWidgetAHint')); };
    row('sWidgetA', wb, 'sWidgetAHint');
  }
  h3('sMotion');
  row('sMotion', seg('anim', [['full', 'anFull'], ['reduced', 'anRed'], ['off', 'anOff']]), 'sMotionHint');
  row('sPfx', seg('pfx', [['none', 'fxNone'], ['fade', 'pfFade'], ['rise', 'pfRise'], ['zoom', 'pfZoom'], ['slide', 'pfSlide'], ['blur', 'pfBlur']], () => show(view === 'pl' ? 'playlists' : view)), 'sPfxHint');
  row('sLyfx', seg('lyfx', [['fill', 'lyFill'], ['glow', 'lyGlow'], ['pop', 'lyPop'], ['slide', 'lySlide'], ['rise', 'lyRise']]));
  row('sCfx', seg('cfx', [['still', 'cStill'], ['breathe', 'cBreathe'], ['float', 'cFloat'], ['tilt', 'cTilt'], ['spin', 'cSpin']]));
  row('sEq', seg('eq', [['off', 'fxNone'], ['on', 'eqOn']]), 'sEqHint');
  h3('sPlayback');
  const vol = el('input'); vol.type = 'range'; vol.id = 'svol'; vol.min = 0; vol.max = 1; vol.step = .01; vol.value = audio.volume; paintRange(vol); vol.setAttribute('aria-label', T('sVolume')); vol.oninput = () => setVol(+vol.value);
  row('sVolume', vol);
  row('sVideo', sw(!$('ytbox').classList.contains('off'), on => setVid(on)));
  { const b = el('button', 'btn'); b.innerHTML = ic('alarm'); b.append(T('alOpen')); b.onclick = () => { $('settings').close(); openAlarm(); };
    const a = alarmCfg(), r = row('alTitle', b); r.querySelector('span').append(el('small', null, alarmLine(a))); }
  row('sRest', seg('rest', [[0, 'restOff'], [30, 'rest30'], [60, 'rest60'], [120, 'rest120'], [300, 'rest300']]), 'sRestHint');
  if (GHN?.batteryAsk) { // Xiaomi e outros: economia de bateria para a música e deixa o app lento para abrir
    const bb = el('button', 'btn'); bb.innerHTML = ic('check'); bb.append(T('batteryBtn')); bb.onclick = () => GHN.batteryAsk();
    const br = row('sBattery', bb, 'sBatteryHint');
    GHN.batteryOk().then(r => { if (r.ok) { bb.disabled = true; bb.replaceChildren(T('batteryOk')); } }).catch(() => {});
  }
  {
    const chips = el('div', 'blkchips');
    for (const b of set.blk) {
      const c = el('button'); c.innerHTML = ic('close'); c.prepend(el('span', null, b.name));
      c.onclick = () => { blkToggle(b.k, b.key, b.name); renderSettings(); };
      chips.append(c);
    }
    row('sBlocked', chips, set.blk.length ? 'sBlockedHint' : 'sBlockedNone').classList.add('wide');
  }
  h3('sProfile');
  { // perfil: foto, nome, @usuário e um resumo do que você já ouviu
    const P = prof(), card = el('div', 'profcard'), head = el('div', 'profhead');
    const pick = el('button', 'profav'); pick.setAttribute('aria-label', T('profPhoto')); pick.title = T('profPhoto');
    pick.append(profAvatar(P)); const ed = el('span', 'ed'); ed.innerHTML = ic('edit'); pick.append(ed);
    const fi = el('input'); fi.type = 'file'; fi.accept = 'image/*'; fi.hidden = true;
    pick.onclick = () => fi.click();
    fi.onchange = async () => { try { profSet({ photo: await profPhoto(fi.files[0]) }); toast(T('profPhotoOk')); } catch { toast(T('profPhotoBad')); } renderSettings(); };
    const who = el('div', 'profwho'), nm = el('b', null, P.name || T('profNoName')), us = el('small', null, P.user ? '@' + P.user : '');
    const ys = Object.keys(stats.y).map(Number).filter(Boolean).sort()[0]; if (ys) us.textContent = [P.user ? '@' + P.user : '', T('profSince', ys)].filter(Boolean).join(' · ');
    who.append(nm, us);
    if (P.photo) { const rm = el('button', 'btn'); rm.textContent = T('profPhotoDel'); rm.onclick = () => { profSet({ photo: '' }); renderSettings(); }; who.append(rm); }
    head.append(pick, who, fi);
    const form = el('div', 'profform');
    const field = (k, label, input) => { const l = el('label'); l.append(el('span', null, T(label)), input); form.append(l); return input; };
    const ni = field('name', 'profName', el('input', 'field')); ni.maxLength = 40; ni.value = P.name; ni.placeholder = T('profNamePh'); ni.autocomplete = 'off';
    ni.onchange = () => { const v = ni.value.trim().slice(0, 40); profSet({ name: v }); nm.textContent = v || T('profNoName'); pick.firstChild.replaceWith(profAvatar()); if (view === 'home') showHome(); };
    const ui = field('user', 'profUser', el('input', 'field')); ui.maxLength = 21; ui.value = P.user ? '@' + P.user : ''; ui.placeholder = '@' + T('profUserPh'); ui.autocomplete = 'off'; ui.spellcheck = false;
    ui.onchange = () => { const v = profUser(ui.value); ui.value = v ? '@' + v : ''; profSet({ user: v }); us.textContent = v ? '@' + v : ''; };
    const v = badgeValues(), got = badgeList().filter(b => b.got).length, chips = el('div', 'profstats');
    for (const [k, n] of [['bdHours', v.bdHours], ['bdSongs', v.bdSongs], ['bdArtists', v.bdArtists], ['bdStreak', v.bdStreak]]) { const b = el('button', null, T(k, n)); b.onclick = () => { $('settings').close(); openBadges(); }; chips.append(b); }
    const bg = el('button', null, T('bdCount', got, badgeList().length)); bg.onclick = () => { $('settings').close(); openBadges(); }; chips.append(bg);
    card.append(head, form, chips); cur.append(card);
    const two = el('div', 'acctwo'), best = topPlayed(4); two.append(hCard(T('svWeekT'), weekChart())); if (best.length) two.append(hCard(T('svTop'), miniList(best, 4))); cur.append(two);
    cur.append(el('small', 'profnote', T('profNote')));
  }
  h3('sAccount');
  { // sincronizar aparelhos automaticamente
    const box = el('div', 'syncbox');
    if (syncCode) {
      const st = el('small', null, syncErr ? T('syncErrNow') : syncAt ? T('syncLast', new Date(syncAt).toLocaleString(locale(), { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })) : T('syncFirst'));
      const now = el('button', 'btn'); now.innerHTML = ic('sync') + T('syncNowBtn'); now.onclick = async () => { now.disabled = true; const ok = await syncNow(); toast(T(ok ? 'syncDone' : 'syncErrNow')); renderSettings(); };
      const see = el('button', 'btn'); see.innerHTML = ic('key') + T('syncSeeCode'); see.onclick = () => syncShowCode();
      const off = el('button', 'btn'); off.textContent = T('syncOffBtn'); off.onclick = async () => { if (!off.dataset.sure) { off.dataset.sure = 1; off.className = 'btn hot'; off.textContent = T('syncOffSure'); return; } await syncOff(); toast(T('syncOffDone')); renderSettings(); };
      box.append(now, see, off);
      const r = row('sSyncAuto', box, 'sSyncAutoOn'); r.querySelector('span').append(st); r.id = 'set-sync';
    } else {
      const on = el('button', 'btn hot'); on.innerHTML = ic('sync') + T('syncCreate'); on.onclick = async () => { on.disabled = true; const c = newSyncCode(); const ok = await syncStartWith(c); if (!ok) { await syncOff(); toast(T('syncErrNow')); renderSettings(); return; } renderSettings(); syncShowCode(); };
      const join = el('button', 'btn'); join.innerHTML = ic('key') + T('syncJoin'); join.onclick = async () => { const c = await askName(T('syncJoinT'), ''); if (!c) return; if (!syncValid(c)) { toast(T('syncBadCode')); return; } toast(T('syncJoining')); const ok = await syncStartWith(c, true); if (!ok) { await syncOff(); toast(T('syncErrNow')); } else toast(T('syncDone')); renderSettings(); };
      box.append(on, join);
      row('sSyncAuto', box, 'sSyncAutoHint').id = 'set-sync';
    }
  }
  const fb = el('button', 'btn'); fb.innerHTML = ic('key') + T('configure'); fb.onclick = () => { $('settings').close(); openFull(); };
  row('sFull', fb, ytKey ? 'sFullOn' : 'sFullOff');
  h3('sDj');
  row('sDjOn', sw(set.dj, on => { set.dj = on; saveSet(); applyDj(); }), 'sDjOnHint');
  const ps = pickField(el('button', 'aisel'), v => { set.aiProv = v; set.aiModel = ''; saveSet(); renderSettings(); }); ps.dataset.title = T('sAiProv');
  ps.set(Object.entries(AI).map(([k, v]) => [k, v.name]), aiProv());
  row('sAiProv', ps, 'sAiProvHint');
  const kin = el('input', 'field'); kin.type = 'password'; kin.autocomplete = 'off'; kin.spellcheck = false; kin.placeholder = djKey ? maskKey(djKey) : T('sDjKeyPh'); kin.setAttribute('aria-label', T('sDjKeyPh')); kin.value = ''; // a chave salva nunca volta para a tela
  const kr = row('sDjKey', kin, 'sDjKeyHint');
  // lista das IAs aceitas e, enquanto digita/cola, qual delas foi reconhecida
  const allowed = el('small', 'aiok', T('aiAllowed', Object.values(AI).map(a => a.name).join(', ')) + ' ' + T('aiHearList', Object.keys(STT).map(k => AI[k].name).join(', ')));
  const seen = el('small', 'aiseen', djKey ? T('aiUsing', aiName()) : '');
  kr.querySelector('span').append(allowed, seen);
  kin.oninput = () => {
    const v = kin.value.trim(), g = aiGuess(v);
    seen.textContent = !v ? (djKey ? T('aiUsing', aiName()) : '') : g ? T('aiSeen', AI[g].name) + (STT[g] ? '' : ' · ' + T('aiNoHear')) : T('aiPick');
  };
  kin.onchange = () => {
    const v = kin.value.trim(), ok = !v || /^[A-Za-z0-9_.-]{20,400}$/.test(v);
    kr.querySelector('small').textContent = ok ? T('djKeySaved') : T('djKeyBad');
    if (!ok) return;
    djKey = v; keySave('djkey', v); kin.value = '';
    const g = aiGuess(v); if (v && g && g !== set.aiProv) { set.aiProv = g; set.aiModel = ''; saveSet(); } // reconhece o provedor pela chave
    renderSettings();
  };
  const mi = el('input', 'field'); mi.autocomplete = 'off'; mi.spellcheck = false; mi.maxLength = 80; mi.placeholder = AI[aiProv()].model; mi.value = set.aiModel || ''; mi.setAttribute('aria-label', T('sAiModel'));
  mi.onchange = () => { const v = mi.value.trim(); if (!v || /^[A-Za-z0-9._:\/-]{1,80}$/.test(v)) { set.aiModel = v; saveSet(); } else mi.value = set.aiModel || ''; };
  row('sAiModel', mi, 'sAiModelHint');
  if (window.ghm || GHN || window.speechSynthesis) {
    const vr = row('sDjVoice', sw(set.djVoice, on => { set.djVoice = on; saveSet(); }), 'sDjVoiceHint');
    if (window.ghm || GHN) vr.querySelector('span').append(el('small', null, T('sDjVoiceNote')));
    const tb = el('button', 'btn'); tb.innerHTML = ic('vol'); tb.append(T('voiceTest')); tb.onclick = () => djSpeak(T('voiceTestLine'));
    row('voiceTest', tb);
  }
  h3('sLang');
  // os três idiomas escritos à mão, cada um no próprio idioma: quem não lê o idioma atual também acha o seu
  const lb = el('div', 'langbig');
  for (const [l, sub] of [['en', 'The whole app in English'], ['pt', 'O app todo em português'], ['es', 'Toda la app en español']]) {
    const b = el('button', null, langOwn(l)); b.lang = l; b.append(el('small', null, sub)); b.setAttribute('aria-pressed', !set.langAuto && set.lang === l); b.onclick = () => setLang(l); lb.append(b);
  }
  cur.append(lb);
  const geo = localStorage.getItem('ghm-geo') ? JSON.parse(localStorage.getItem('ghm-geo')).c : '', lg = el('div', 'langgrid');
  for (const l of ['auto', ...LANGS]) { // todos à vista, cada um no próprio idioma
    const auto = l === 'auto', b = el('button', auto ? 'auto' : null, auto ? T('langAuto') + (set.langAuto ? ` · ${langOwn(set.lang)}` + (geo ? ` (${geo})` : '') : '') : langOwn(l));
    if (!auto) b.lang = l; b.setAttribute('aria-pressed', auto ? !!set.langAuto : !set.langAuto && set.lang === l); b.onclick = () => setLang(l, true); lg.append(b);
  }
  cur.append(el('p', 'help langhint', T(langBusy ? 'langPrep' : 'sLangHint')), lg);
  h3('sData');
  const sb = el('button', 'btn'); sb.innerHTML = ic('sync') + T('open'); sb.onclick = () => { $('settings').close(); openSync(); };
  row('sSync', sb, 'sSyncHint');
  const cb = el('button', 'btn'); cb.innerHTML = ic('trash') + T('sClear');
  cb.onclick = async () => {
    if (!cb.dataset.sure) { cb.dataset.sure = 1; cb.className = 'btn hot'; cb.textContent = T('sClearConfirm'); return; }
    for (const t of [...offline.values()].filter(t => !t.local)) { await idb.del(t.id).catch(() => {}); offline.delete(t.id); offSize.delete(t.id); }
    toast(T('cleared')); refreshView(); renderSettings();
  };
  const r = row('sStorage', cb); r.querySelector('span').append(el('small', null, `${(offlineBytes() / 1048576).toFixed(0)} MB`));
  h3('sAbout');
  const ub = el('button', 'btn'); ub.innerHTML = ic('refresh') + T('updCheck'); ub.onclick = () => { $('settings').close(); checkUpdate(true); };
  row('sAutoUpd', sw(set.autoUpd, on => { set.autoUpd = on; saveSet(); }), 'sAutoUpdHint');
  const vr = row('updCheck', ub); vr.querySelector('span').textContent = 'GHMusic'; vr.querySelector('span').append(el('small', null, T('sVersion', APP_VERSION)));
  { const nw = el('div', 'relnotes'); cur.append(nw); relNotes().then(r => r && nw.append(el('h3', null, `${T('updNews')} · ${r.ver}`), ...noteLines(r.body))).catch(() => {}); }
  // como usar: um assunto por <details>, fechado até tocar
  box.help.append(el('p', 'a', T('hlIntro')), ...HELP.map(([k, n]) => {
    const d = el('details', 'howto'), ul = el('ul');
    for (let i = 1; i <= n; i++) ul.append(el('li', null, T(k + i)));
    d.append(el('summary', null, T(k + 'T')), ul);
    return d;
  }));
  const cats = SET_CATS.filter(([c]) => box[c].childElementCount);
  if (!cats.some(([c]) => c === setCat)) setCat = cats[0][0];
  for (const c of Object.values(box)) { // linhas seguidas do mesmo assunto formam um cartão
    let g = null;
    for (const n of [...c.children]) { if (!n.matches('.set, .howto')) { g = null; continue; } if (!g) n.before(g = el('div', 'sgroup')); g.append(n); }
  }
  const tabs = $('settabs');
  tabs.replaceChildren(...cats.map(([c, k]) => { const b = el('button'); b.innerHTML = ic(SET_IC[c]); b.append(T(k) + (c === 'lang' && set.lang !== 'en' ? ' · Language' : '')); b.setAttribute('role', 'tab'); b.dataset.cat = c; b.onclick = () => setCatShow(c, true); return b; }));
  body.replaceChildren(...cats.map(([c]) => box[c]));
  setCatShow(setCat);
}
const SET_CATS = [['acc', 'scAccount'], ['lang', 'sLang'], ['help', 'scHelp'], ['look', 'scLook'], ['anim', 'scAnim'], ['ly', 'scLyrics'], ['play', 'scPlay'], ['dj', 'scDj'], ['gen', 'scGeneral'], ['upd', 'scUpdates']];
const SET_IC = { acc: 'user', lang: 'globe', help: 'quiz', look: 'brush', anim: 'motion', ly: 'mic', play: 'play', dj: 'spark', gen: 'gear', upd: 'refresh' };
const SET_OF = { sProfile: 'acc', sAccount: 'acc', sData: 'acc', sAppearance: 'look', sLayout: 'look', sHomeSec: 'look', sMotion: 'anim', sLyrics: 'ly', sPlayback: 'play', sWidget: 'play', sDj: 'dj', sLang: 'lang', sNotes: 'gen', sAbout: 'upd' };
const HELP = [['hlPlay', 3], ['hlGest', 4], ['hlLib', 4], ['hlOff', 2], ['hlSleep', 2], ['hlLyr', 3], ['hlSyn', 2], ['hlRem', 3], ['hlDj', 2], ['hlBg', 2], ['hlRec', 4], ['hlQuiz', 2], ['hlRadio', 2], ['hlTime', 2], ['hlFocus', 2], ['hlNight', 2], ['hlSpeed', 2], ['hlDup', 2], ['hlFind', 2], ['hlOrg', 3], ['hlBlk', 2], ['hlRest', 2], ['hlAlm', 3], ['hlBd', 2], ['hlMore', 3]]; // [chave, quantos itens]
console.assert(HELP.every(([k, n]) => ['pt', 'en', 'es'].every(l => I18N[l][k + 'T'] && I18N[l][k + n] && !I18N[l][k + (n + 1)])), 'ajuda: textos');
let setCat = 'acc';
function setCatShow(c, byUser) {
  setCat = c;
  document.querySelectorAll('#setbody .setcat').forEach(d => { const on = d.dataset.cat === c; d.hidden = !on; if (on && byUser) { d.classList.remove('in'); void d.offsetWidth; d.classList.add('in'); setTimeout(() => d.classList.remove('in'), 400); } });
  document.querySelectorAll('#settabs button').forEach(b => { const on = b.dataset.cat === c; b.setAttribute('aria-selected', on); if (on && byUser) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  if (byUser) $('settings').scrollTop = $('setbody').scrollTop = 0; // celular rola a janela; PC, só o lado direito
}
const dlgOpening = d => { d.classList.add('opening'); setTimeout(() => d.classList.remove('opening'), 900); };
$('setbtn').onclick = () => { renderSettings(); dlgOpening($('settings')); $('settings').showModal(); };
function syncShowCode() { // mostra o código para digitar/colar no outro aparelho
  const d = $('namedlg'); $('namet').textContent = T('syncCodeT'); $('namein').value = syncCode; $('namein').readOnly = true; d.returnValue = '';
  const help = el('p', 'a syncmsg', T('syncCodeHelp')); $('namein').after(help);
  d.onclose = () => { $('namein').readOnly = false; help.remove(); };
  d.showModal(); $('namein').select();
  try { navigator.clipboard.writeText(syncCode); toast(T('syncCopied')); } catch {}
}
function openSettingsAt(id) { renderSettings(); $('settings').showModal(); const r = $(id); if (r) { setCatShow(r.closest('.setcat').dataset.cat); r.scrollIntoView({ block: 'center' }); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 1800); } }

// ---------- Sincronização automática entre aparelhos ----------
// Um código de pareamento (só nos seus aparelhos) gera o canal e a chave. O servidor guarda um pacote criptografado
// (AES-GCM, ponta a ponta) e não consegue ler nada. Cada aparelho lê, mescla e grava; se outro gravou antes, mescla de novo.
// Mescla: playlist/favorita/configuração/ajuste de letra = a mudança mais recente ganha (apagar também conta);
// histórico e gosto = união; tempo ouvido = soma dos aparelhos. Chaves (YouTube/IA) não sincronizam.
const SYNC_URL = 'https://ghmusic-sync.ghmusic.workers.dev/v1/';
var SYNC_SKIP = new Set(['mini', 'lySync', 'lySyncA', 'aiProv', 'aiModel', 'animV', 'lookV']); // só fazem sentido em um aparelho
const syncDev = localStorage.getItem('ghm-dev') || (() => { const d = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('ghm-dev', d); return d; })();
var syncMeta = (() => { try { const m = JSON.parse(localStorage.getItem('ghm-meta') || '{}'); return { pl: {}, plDel: {}, fav: {}, set: {}, off: {}, ...m }; } catch { return { pl: {}, plDel: {}, fav: {}, set: {}, off: {} }; } })();
const saveMeta = () => { try { localStorage.setItem('ghm-meta', JSON.stringify(syncMeta)); } catch {} };
const plSig = p => p.name + '|' + (p.cover || '') + '|' + (p.pin ? 1 : 0) + '|' + (p.folder || '') + '|' + p.tracks.filter(t => !t.local).map(t => t.id).join(',');
// var (e não let): saveState/saveSet podem rodar na abertura, antes deste trecho; aí só não marcam nada
var plSnap = null, favSnap = null, setSnap = { ...set }, offSnap = { ...lyOffs }, syncApplying = false;
function syncTrack() { // chamado a cada gravação: o que mudou desde a última vez ganha a hora de agora
  if (!syncMeta) return;
  const now = Date.now();
  const pls = new Map(playlists.filter(p => !p.localPl).map(p => [p.id, plSig(p)]));
  if (plSnap && !syncApplying) {
    for (const [id, sig] of pls) if (plSnap.get(id) !== sig) { syncMeta.pl[id] = now; delete syncMeta.plDel[id]; }
    for (const id of plSnap.keys()) if (!pls.has(id)) syncMeta.plDel[id] = now;
  }
  plSnap = pls;
  const fv = new Set(favs.filter(t => !t.local).map(t => t.id));
  if (favSnap && !syncApplying) {
    for (const id of fv) if (!favSnap.has(id)) syncMeta.fav[id] = { at: now, on: true };
    for (const id of favSnap) if (!fv.has(id)) syncMeta.fav[id] = { at: now, on: false };
  }
  favSnap = fv;
  if (!syncApplying) for (const [id, v] of Object.entries(lyOffs)) if (offSnap[id] !== v) syncMeta.off[id] = now;
  offSnap = { ...lyOffs };
  saveMeta();
}
function syncTrackSet() {
  if (!syncMeta) return;
  const now = Date.now();
  if (!syncApplying) for (const k of Object.keys(set)) if (!SYNC_SKIP.has(k) && JSON.stringify(set[k]) !== JSON.stringify(setSnap[k])) syncMeta.set[k] = now;
  setSnap = { ...set }; saveMeta();
}
syncTrack();
// ---- criptografia (a chave nunca sai do aparelho) ----
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const newSyncCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => B32[b & 31]).join('').match(/.{4}/g).join('-');
const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
const syncValid = c => cleanCode(c).length === 20;
async function syncKeys(code, ns = 'ghm') {
  const c = cleanCode(code), enc = new TextEncoder();
  const chan = await sha256hex(enc.encode(ns + '-canal|' + c));
  const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode(ns + '-chave|' + c)), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { chan, key };
}
const toB64 = u8 => { let b = ''; for (let i = 0; i < u8.length; i += 8192) b += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(b); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pipeBytes = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
async function sealDoc(doc, key) {
  const zip = await pipeBytes(new TextEncoder().encode(JSON.stringify(doc)), new CompressionStream('gzip'));
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, zip));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return toB64(out);
}
async function openDoc(data, key) {
  const u8 = fromB64(data), plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.subarray(0, 12) }, key, u8.subarray(12)));
  return JSON.parse(new TextDecoder().decode(await pipeBytes(plain, new DecompressionStream('gzip'))));
}
// ---- o pacote deste aparelho e a mescla ----
function syncDoc() {
  const slimT = t => slim({ ...t });
  const pl = {}, fav = {}, setO = {}, off = {};
  for (const p of playlists) if (!p.localPl) pl[p.id] = { at: syncMeta.pl[p.id] || 0, p: { ...p, tracks: p.tracks.filter(t => !t.local).map(slimT) } };
  for (const [id, at] of Object.entries(syncMeta.plDel)) if (!pl[id]) pl[id] = { at, del: true };
  for (const t of favs) if (!t.local) fav[t.id] = { at: syncMeta.fav[t.id]?.at || 0, on: true, t: slimT(t) };
  for (const [id, m] of Object.entries(syncMeta.fav)) if (!m.on && !fav[id]) fav[id] = { at: m.at, on: false };
  for (const k of Object.keys(set)) if (!SYNC_SKIP.has(k)) setO[k] = { at: syncMeta.set[k] || 0, v: set[k] };
  for (const [id, v] of Object.entries(lyOffs)) off[id] = { at: syncMeta.off[id] || 0, v };
  return { v: 1, pl, fav, set: setO, off, hist: hist.slice(-600), taste, stats: { ...otherStats, [syncDev]: myStats } };
}
// empate: fica o deste aparelho; mas o aparelho que acabou de entrar com o código adota o que já existia (aparência etc.)
var syncPreferRemote = false;
const newerOf = (a, b) => !b ? a : !a ? b : (b.at || 0) > (a.at || 0) || (syncPreferRemote && (b.at || 0) === (a.at || 0)) ? b : a;
function mergeDoc(mine, theirs) {
  if (!theirs) return mine;
  const by = k => { const o = {}; for (const id of new Set([...Object.keys(mine[k] || {}), ...Object.keys(theirs[k] || {})])) o[id] = newerOf(mine[k]?.[id], theirs[k]?.[id]); return o; };
  const hk = h => h.at + '|' + h.id, seen = new Set(), hs = [...(mine.hist || []), ...(theirs.hist || [])].filter(h => h && !seen.has(hk(h)) && seen.add(hk(h))).sort((a, b) => a.at - b.at).slice(-600);
  const ts = { ...(theirs.taste || {}) }; for (const [a, x] of Object.entries(mine.taste || {})) if (!ts[a] || (x.at || 0) >= (ts[a].at || 0)) ts[a] = x;
  // cada aparelho é dono do próprio tempo; dos outros vale o maior (o tempo só cresce), nunca a cópia velha guardada aqui
  const st = { ...(mine.stats || {}) };
  for (const [dev, x] of Object.entries(theirs.stats || {})) if (!st[dev] || (dev !== syncDev && (+x?.total || 0) >= (+st[dev].total || 0))) st[dev] = x;
  return { v: 1, pl: by('pl'), fav: by('fav'), set: by('set'), off: by('off'), hist: hs, taste: ts, stats: st };
}
{ // autoteste da mescla
  const a = { pl: { x: { at: 5, p: { id: 'x', name: 'A' } } }, fav: { f: { at: 9, on: false } }, set: { theme: { at: 1, v: 'dark' } }, off: {}, hist: [{ at: 1, id: 'a' }], taste: {}, stats: { d1: { total: 1 }, d2: { total: 1 } } };
  const b = { pl: { x: { at: 7, p: { id: 'x', name: 'B' } }, y: { at: 3, del: true } }, fav: { f: { at: 4, on: true } }, set: { theme: { at: 2, v: 'light' } }, off: {}, hist: [{ at: 1, id: 'a' }, { at: 2, id: 'b' }], taste: {}, stats: { d2: { total: 2 } } };
  const m = mergeDoc(a, b);
  console.assert(m.pl.x.p.name === 'B' && m.pl.y.del && m.fav.f.on === false && m.set.theme.v === 'light' && m.hist.length === 2 && m.stats.d1.total === 1 && m.stats.d2.total === 2, 'mergeDoc');
}
// o que aparece nas abas (para saber se a sincronização trouxe algo novo)
const screenSig = () => JSON.stringify([playlists.map(p => ({ ...p, tracks: p.tracks.map(t => slim({ ...t })) })), favs.map(t => t.id)]);
function applyDoc(d) { // põe o resultado da mescla no app (sem marcar como mudança nova)
  syncApplying = true;
  const sig = screenSig(), oldPls = playlists, oldFavs = favs, oldOther = canon(otherStats);
  let changed = false;
  try {
    const keepLocal = playlists.filter(p => p.localPl), byId = new Map(playlists.map(p => [p.id, p]));
    const live = Object.entries(d.pl || {}).filter(([, x]) => !x.del && x.p).map(([id, x]) => { const old = byId.get(id); const loc = old ? old.tracks.filter(t => t.local) : []; return { ...x.p, id, tracks: [...x.p.tracks, ...loc] }; });
    const order = new Map(playlists.map((p, i) => [p.id, i]));
    live.sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1));
    playlists = [...live, ...keepLocal];
    for (const [id, x] of Object.entries(d.pl || {})) { if (x.del) { syncMeta.plDel[id] = x.at; delete syncMeta.pl[id]; } else { syncMeta.pl[id] = x.at; delete syncMeta.plDel[id]; } }
    const favById = new Map(favs.map(t => [t.id, t])), localFavs = favs.filter(t => t.local);
    const onFavs = Object.entries(d.fav || {}).filter(([, x]) => x.on && x.t).map(([id, x]) => favById.get(id) || x.t);
    const fOrder = new Map(favs.map((t, i) => [t.id, i]));
    onFavs.sort((a, b) => (fOrder.get(a.id) ?? 1e9) - (fOrder.get(b.id) ?? 1e9));
    favs = [...onFavs, ...localFavs];
    for (const [id, x] of Object.entries(d.fav || {})) syncMeta.fav[id] = { at: x.at, on: x.on };
    let setChanged = false, langChanged = false;
    for (const [k, x] of Object.entries(d.set || {})) { if (SYNC_SKIP.has(k)) continue; syncMeta.set[k] = x.at; if (JSON.stringify(set[k]) !== JSON.stringify(x.v)) { set[k] = x.v; setChanged = true; if (k === 'lang' || k === 'langAuto') langChanged = true; } }
    for (const [id, x] of Object.entries(d.off || {})) { syncMeta.off[id] = x.at; if (typeof x.v === 'number') lyOffs[id] = x.v; }
    localStorage.setItem('ghm-lyoff', JSON.stringify(lyOffs));
    if (Array.isArray(d.hist)) { hist = d.hist.slice(-600); localStorage.setItem('ghm-hist', JSON.stringify(hist)); }
    if (d.taste && typeof d.taste === 'object') { for (const [a, x] of Object.entries(d.taste)) taste[a] = x; try { localStorage.setItem('ghm-taste', JSON.stringify(taste)); } catch {} }
    otherStats = Object.fromEntries(Object.entries(d.stats || {}).filter(([dev, x]) => dev !== syncDev && x?.y));
    try { localStorage.setItem('ghm-stats-other', JSON.stringify(otherStats)); } catch {}
    stats = mergeStats([myStats, ...Object.values(otherStats)]); stats.y[new Date().getFullYear()] ||= newYear();
    changed = screenSig() !== sig;
    if (!changed) { playlists = oldPls; favs = oldFavs; } // nada novo: mantém os mesmos objetos que a tela já usa
    saveState(); saveMeta();
    changed ||= setChanged;
    if (setChanged) { localStorage.setItem('ghm-set', JSON.stringify(set)); setSnap = { ...set }; applySettings(); coverLook?.(); if (langChanged) relang(); }
  } finally { syncApplying = false; }
  if (view === 'home' && canon(otherStats) !== oldOther) paintCount(false); // só se o tempo do outro aparelho mudou
  if (!changed || document.querySelector('dialog[open]')) return;
  const y = scrollY;
  if (view === 'pl' && !playlists.some(p => p.id === openPl)) show('playlists'); // apagada no outro aparelho
  else if (['pl', 'playlists', 'offline', 'local'].includes(view)) { refreshView(); scrollTo({ top: y, behavior: 'instant' }); }
  else if (view === 'favs') { show(view); scrollTo({ top: y, behavior: 'instant' }); }
}
// mesma informação, em qualquer ordem de chaves
const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
// ---- ida e volta com o servidor ----
var syncCode = '', syncVer = +localStorage.getItem('ghm-sync-ver') || 0, syncBusy = null, syncAgain = false, syncT = 0, syncAt = +localStorage.getItem('ghm-sync-at') || 0, syncErr = '';
const syncOn = () => !!syncCode && navigator.onLine;
function syncSoon(ms = 1200) { if (!syncCode || syncApplying) return; clearTimeout(syncT); syncT = setTimeout(syncNow, ms); }
function syncNow() {
  if (!syncOn()) return Promise.resolve(false);
  if (syncBusy) { syncAgain = true; return syncBusy; } // já tem um envio: manda de novo logo que ele acabar
  return syncBusy = (async () => {
    const { chan, key } = await syncKeys(syncCode), url = SYNC_URL + chan;
    let r = await rawFetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20000) }), remote = null;
    if (r.ok) { const j = await r.json(); syncVer = j.ver; remote = await openDoc(j.data, key); } else if (r.status === 404) syncVer = 0; else throw new Error('servidor ' + r.status);
    const first = !syncAt || !!syncErr;
    let wrote = false;
    for (let tries = 0; tries < 4; tries++) {
      const merged = mergeDoc(syncDoc(), remote);
      if (remote) applyDoc(merged);
      if (remote && canon(merged) === canon(remote)) break; // o servidor já tem tudo: não grava de novo
      wrote = true;
      const data = await sealDoc(merged, key);
      r = await rawFetch(url, { method: 'PUT', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: syncVer, data }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { syncVer = j.ver; break; }
      if (r.status !== 409) throw new Error('servidor ' + r.status);
      syncVer = j.ver || 0; remote = j.data ? await openDoc(j.data, key) : null; // outro aparelho gravou antes: mescla com o dele e tenta de novo
    }
    syncAt = Date.now(); syncErr = '';
    localStorage.setItem('ghm-sync-ver', syncVer); localStorage.setItem('ghm-sync-at', syncAt);
    if ((first || wrote) && $('settings').open && setCat === 'acc') renderSettings();
    return true;
  })().catch(e => { syncErr = String(e.message || e); console.warn('sincronizar', e); return false; }).finally(() => { syncBusy = null; if (syncAgain) { syncAgain = false; syncSoon(300); } });
}
// busca automática: começa ao abrir com código salvo e também logo que o aparelho é pareado com o app já aberto
let syncPollT = 0;
function startSyncPoll() { if (!syncPollT) syncPollT = setInterval(() => { if (syncCode && !document.hidden) syncNow(); }, 8000); }
async function syncStartWith(code, join) {
  if (!syncValid(code)) return false;
  syncCode = cleanCode(code).match(/.{4}/g).join('-'); syncVer = 0;
  await keySave('synckey', syncCode);
  syncPreferRemote = !!join;
  startSyncPoll();
  try { return await syncNow(); } finally { syncPreferRemote = false; }
}
async function syncOff() { syncCode = ''; await keySave('synckey', ''); localStorage.removeItem('ghm-sync-ver'); localStorage.removeItem('ghm-sync-at'); }
keysReady.then(async () => {
  try { syncCode = SEC ? (await SEC.get('synckey')) || '' : localStorage.getItem('ghm-synckey') || ''; } catch {}
  if (syncCode) { syncNow(); startSyncPoll(); }
});
document.addEventListener('visibilitychange', () => { if (syncCode) document.hidden ? (saveStats(), syncNow()) : syncNow(); });

// ---------- Aparelhos: "Tocando em…", conectar a um dispositivo e Bluetooth ----------
// Canal separado do de sincronização (mesmo código de pareamento, mesma criptografia): cada aparelho publica o que está
// tocando e recebe comandos ('take' = toque isto aqui; 'stop' = pare, passou para outro). Vale com o GHMusic aberto.
const DEV_KIND = window.Capacitor?.isNativePlatform?.() ? 'phone' : 'pc';
const devNative = window.ghm?.devices ? () => window.ghm.devices() : GHN?.devices ? ask => GHN.devices({ ask: !!ask }) : null;
let devName = DEV_KIND === 'pc' ? 'PC' : 'Android', btList = [];
let liveDevs = {}, liveBusy = false, liveAt = 0, liveWroteAt = 0, liveSig = '', liveErr = false, liveDirty = true, liveAck = '', liveAckSent = '', livePos = null, livePending = null;
const liveSeen = new Map(), liveStamp = new Map(), liveDone = new Set(), liveOut = [];

// qual desenho usar para o aparelho Bluetooth: primeiro pelo nome, depois pela classe que ele anuncia
function btKind(name, cod = 0) {
  const n = String(name || '').toLowerCase();
  if (/buds|pods|tws|earbud|earphone|in-ear|\bear\b|fone|\bwf-|neckband/.test(n)) return 'earbuds';
  if (/\bwh-|headset|headphone|over-ear|studio|quietcomfort|momentum|\btune ?\d{3}/.test(n)) return 'headset';
  if (/\bcar\b|carro|multim[ií]dia|uconnect|\bsync\b|mylink|carplay|handsfree|hands-free|pioneer|kenwood/.test(n)) return 'car';
  if (/speaker|caixa|\bflip\b|\bcharge\b|\bgo ?\d|boombox|soundbar|sound bar|xtreme|partybox|soundlink|boom|\becho\b|\bnest\b|\bsrs-/.test(n)) return 'speaker';
  const major = (cod >> 8) & 31, minor = (cod >> 2) & 63;
  if (major === 4) { if (minor === 8 || minor === 2) return 'car'; if (minor === 5 || minor === 7 || minor === 10) return 'speaker'; if (minor === 1) return 'headset'; }
  return 'earbuds';
}
console.assert(btKind('Galaxy Buds2') === 'earbuds' && btKind('WH-1000XM5') === 'headset' && btKind('JBL Flip 5') === 'speaker' && btKind('HB20 Multimídia') === 'car' && btKind('XYZ', 0x240420) === 'car' && btKind('XYZ', 0x240414) === 'speaker' && btKind('XYZ', 0x240404) === 'headset' && btKind('XYZ') === 'earbuds', 'btKind');

async function devScan(ask) {
  if (!devNative) return;
  try {
    const r = await devNative(ask);
    if (r?.name) devName = String(r.name).slice(0, 40);
    let list = (r?.bt || []).map(b => ({ name: String(b.name || '').slice(0, 60), cod: +b.cod || 0, out: !!b.out })).filter(b => b.name);
    if (DEV_KIND === 'pc' && list.length) { // PC: é a saída de som atual se o nome aparece no aparelho padrão do Windows
      const outs = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []) || [];
      const def = (outs.find(d => d.kind === 'audiooutput' && d.deviceId === 'default')?.label || '').toLowerCase();
      list = list.map(b => ({ ...b, out: def.includes(b.name.toLowerCase()) }));
    }
    btList = list;
  } catch (e) { console.warn('aparelhos', e); }
  devPaint();
}
const openOutput = () => window.ghm?.openSound ? window.ghm.openSound() : GHN?.outputSwitcher?.().catch(() => {});

// o que vem do canal é conferido antes de usar
const safeUrl = u => /^https:\/\/[^\s"'<>\\]+$/.test(u || '') ? u : '';
function liveTrack(t) {
  if (!t || t.local || typeof t.title !== 'string' || !ID_RE.test(t.id || '')) return null;
  const o = { id: t.id, title: t.title.slice(0, 200), artist: String(t.artist || '').slice(0, 200), duration: +t.duration || 0, preview: !!t.preview, cover: safeUrl(t.cover), src: safeUrl(t.src) };
  if (typeof t.album === 'string') o.album = t.album.slice(0, 200);
  return o;
}
console.assert(liveTrack({ id: 'dz_1', title: 'a', cover: 'javascript:x' }).cover === '' && !liveTrack({ id: '"><img', title: 'a' }), 'liveTrack');
function liveClean(d) {
  const out = { dev: {}, cmd: {} }, now = Date.now();
  for (const [id, v] of Object.entries(d?.dev || {})) if (/^[0-9a-f]{16}$/.test(id) && v && Math.abs(now - v.at) < 864e5)
    out.dev[id] = { n: String(v.n || '?').slice(0, 40), k: v.k === 'pc' ? 'pc' : 'phone', at: +v.at, playing: !!v.playing, title: String(v.title || '').slice(0, 200), t: liveTrack(v.t), q: (Array.isArray(v.q) ? v.q : []).slice(0, 20).map(liveTrack).filter(Boolean), p: +v.p || 0, sp: Math.min(2, Math.max(.5, +v.sp || 1)), d: +v.d || 0, v: Math.min(1, Math.max(0, +v.v || 0)), rc: !!v.rc, f: /^[0-9a-f]{16}$/.test(v.f) ? v.f : '', ack: String(v.ack || '') };
  for (const [id, a] of Object.entries(d?.cmd || {})) if (out.dev[id] && Array.isArray(a)) {
    const l = a.filter(c => c && typeof c.id === 'string' && Math.abs(now - c.at) < 120000);
    if (l.length) out.cmd[id] = l.slice(-5);
  }
  return out;
}
const devOnline = id => Date.now() - (liveSeen.get(id) || 0) < 80000;
function remotePlaying() {
  const hit = Object.entries(liveDevs).find(([id, d]) => id !== syncDev && d.playing && Date.now() - (liveSeen.get(id) || 0) < 45000);
  return hit ? { id: hit[0], ...hit[1] } : null;
}
function remotePos(r) {
  const age = (Date.now() - r.at) / 1000, since = age >= 0 && age < 60 ? age : (Date.now() - liveSeen.get(r.id)) / 1000;
  return Math.min(r.d || r.t?.duration || 1e9, r.p + (r.playing ? since * (r.sp || 1) : 0));
}

const playingHere = () => idx >= 0 && !!queue[idx] && wantPlay;
function myLive() {
  const t = idx >= 0 ? queue[idx] : null;
  return { n: devName, k: DEV_KIND, at: Date.now(), playing: playingHere(), title: t?.title || '', t: t ? liveTrack(t) : null,
    q: t ? [...upNext, ...queue.slice(idx + 1)].slice(0, 20).map(liveTrack).filter(Boolean) : [], p: t && !switching ? +(curTime() || 0).toFixed(1) : 0, v: +savedVol().toFixed(2), sp: speed, rc: 1, f: follow?.id || '', d: t ? Math.round(curDur() || t.duration || 0) : 0, ack: liveAck };
}
const liveSignature = () => { const m = myLive(); return JSON.stringify([m.n, m.playing, m.title, m.t?.id, m.q.map(x => x.id), m.v, m.f]); };
const liveSought = () => !!livePos && playingHere() && !ytInAd() && !switching && Math.abs(curTime() - (livePos.p + (livePos.playing ? (Date.now() - livePos.at) / 1000 * speed : 0))) > 2;

// toca aqui a fila recebida, a partir do ponto em que ela estava
function playTaken(q, p, from, since = Date.now()) {
  queue = q; upNext = []; qFrom = from; qStop = false;
  start(0, false);
  const seq = playSeq, t0 = Date.now();
  return new Promise(res => {
    const iv = setInterval(() => {
      if (seq !== playSeq || Date.now() - t0 > 20000) { clearInterval(iv); res(false); }
      else if (!switching && !isPaused() && curDur() > 0) { // enquanto carregava, o outro continuou tocando: soma esse tempo
        clearInterval(iv); const at = p + Math.max(0, Math.min(30, (Date.now() - since) / 1000)); if (at > 3 && p < curDur()) seekTo(Math.min(at, curDur() - 3)); res(true); // perto do fim não volta ao começo; só se aqui a versão for mais curta (prévia)
      }
    }, 300);
  });
}
function liveRun(c, from) {
  if (c.c === 'stop') { if (playingHere()) { toggle(); toast(T('devMoved', from)); } liveAck = c.id; return; }
  if (c.c === 'ctl') { liveCtl(c.a, +c.v); liveAck = c.id; liveDirty = true; return; }
  if (c.c !== 'take') return;
  const q = (Array.isArray(c.q) ? c.q : []).slice(0, 50).map(liveTrack).filter(Boolean);
  if (!q.length) return;
  playTaken(q, +c.p || 0, from, c.at).then(ok => { if (ok) { liveAck = c.id; liveDirty = true; } });
}
// controle remoto: o outro aparelho (pareado) mandou pausar, pular, ir a um ponto ou mudar o volume
function liveCtl(a, v) {
  if (a === 'vol') { if (v >= 0 && v <= 1) setVol(v); return; }
  if (idx < 0 || !queue[idx]) return;
  if (a === 'play') { if (!playingHere() || isPaused()) { wantPlay = true; kickTries = 0; resume(); widgetPush(); } }
  else if (a === 'pause') { dropHold(); wantPlay = false; pausePlayer(); widgetPush(); }
  else if (a === 'next') next();
  else if (a === 'prev') prev();
  else if (a === 'back') start(idx - 1);
  else if (a === 'seek' && v >= 0 && curDur() > 0) seekTo(Math.min(v, curDur() - 1));
}
function devSend(to, cmd) {
  const id = syncDev.slice(0, 6) + '-' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  liveOut.push({ to, cmd: { ...cmd, id, at: Date.now() } }); liveDirty = true;
  return id;
}
function liveRead(doc) {
  const now = Date.now();
  for (const [id, d] of Object.entries(doc.dev)) {
    if (!liveStamp.has(id)) liveSeen.set(id, Math.abs(now - d.at) < 80000 ? Math.min(now, d.at) : 0); // primeira leitura: vale a hora dele
    else if (liveStamp.get(id) !== d.at) liveSeen.set(id, now); // depois: gravou de novo = está aberto (não depende dos relógios)
    liveStamp.set(id, d.at);
  }
  liveDevs = doc.dev;
  for (const c of doc.cmd[syncDev] || []) if (!liveDone.has(c.id)) { liveDone.add(c.id); liveRun(c, String(c.from || '').slice(0, 40)); }
  const pd = livePending;
  if (pd && doc.dev[pd.to]?.ack === pd.id) { // o outro confirmou que está tocando: agora quem tocava pode parar
    livePending = null;
    if (pd.src === syncDev) { if (playingHere()) toggle(); }
    else devSend(pd.src, { c: 'stop', from: pd.name });
    toast(T('devMoved', pd.name));
  }
}
async function liveTick() {
  if (liveBusy || !syncCode || !navigator.onLine) return;
  liveBusy = true; liveAt = Date.now(); liveDirty = false;
  try {
    const { chan, key } = await syncKeys(syncCode, 'ghm-live'), url = SYNC_URL + chan;
    let r = await rawFetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20000) }), ver = 0, raw = null;
    if (r.ok) { const j = await r.json(); ver = j.ver; raw = await openDoc(j.data, key).catch(() => null); } else if (r.status !== 404) throw new Error('servidor ' + r.status);
    for (let tries = 0; tries < 3; tries++) {
      const doc = liveClean(raw);
      liveRead(doc);
      const sig = liveSignature(), me = myLive(), mine = doc.cmd[syncDev] || [];
      const must = sig !== liveSig || liveSought() || Date.now() - liveWroteAt > (me.playing ? 20000 : 45000) || liveOut.length || liveAck !== liveAckSent || mine.some(c => liveDone.has(c.id)) || !doc.dev[syncDev];
      if (!must) break;
      doc.dev[syncDev] = me;
      const sending = liveOut.slice();
      for (const { to, cmd } of sending) (doc.cmd[to] ||= []).push(cmd);
      for (const k of Object.keys(doc.cmd)) { doc.cmd[k] = doc.cmd[k].filter(c => !liveDone.has(c.id)); if (!doc.cmd[k].length) delete doc.cmd[k]; }
      const data = await sealDoc(doc, key);
      r = await rawFetch(url, { method: 'PUT', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: ver, data }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        for (const s of sending) { const i = liveOut.indexOf(s); if (i >= 0) liveOut.splice(i, 1); }
        liveSig = sig; liveWroteAt = Date.now(); liveAckSent = me.ack; livePos = { p: me.p, at: me.at, playing: me.playing };
        break;
      }
      if (r.status !== 409) throw new Error('servidor ' + r.status);
      ver = j.ver || 0; raw = j.data ? await openDoc(j.data, key).catch(() => null) : null; // outro aparelho gravou antes
    }
    liveErr = false;
  } catch (e) { liveErr = true; console.warn('aparelhos', e); } finally { liveBusy = false; devPaint(); }
}
// de quanto em quanto tempo olhar o canal (0 = parado: celular em segundo plano sem tocar)
function liveEvery() {
  const others = Object.keys(liveDevs).some(id => id !== syncDev && devOnline(id));
  // controle remoto: quem acompanha e quem pode ser controlado olham o canal mais vezes
  const watched = Object.entries(liveDevs).some(([id, d]) => id !== syncDev && d.f === syncDev && devOnline(id));
  // celular pausado em segundo plano ainda atende o controle por 10 min depois de tocar (depois, poupa bateria)
  const awake = DEV_KIND === 'pc' || !document.hidden || playingHere() || Date.now() - playedAt < 600000;
  if (others && ((follow && !document.hidden) || (DEV_KIND === 'pc' && idx >= 0) || (watched && awake))) return 1800;
  if (livePending || $('devs').open) return 2500;
  if (!document.hidden) return others ? 4000 : 12000;
  return DEV_KIND === 'pc' || playingHere() ? 10000 : 0;
}

// passa a música para o aparelho escolhido (ou traz para cá a que toca em outro)
function moveTo(to) {
  const r = playingHere() ? null : remotePlaying() || follow, src = r ? r.id : syncDev;
  if (to === src) return $('devs').close();
  let q, p, from;
  if (r) { q = [r.t, ...r.q].filter(Boolean); p = remotePos(r); from = r.n; }
  else {
    if (idx < 0 || !queue[idx]) return toast(T('devPickSong'));
    if (queue[idx].local) return toast(T('devLocal'));
    q = [queue[idx], ...upNext, ...queue.slice(idx + 1)].map(liveTrack).filter(Boolean).slice(0, 50); p = curTime() || 0; from = devName;
  }
  if (!q.length) return toast(T('devLocal'));
  $('devs').close();
  if (to === syncDev) { playTaken(q, p, from, r && !r.playing ? Infinity : Date.now()); devSend(src, { c: 'stop', from: devName }); return; }
  const name = liveDevs[to]?.n || '';
  livePending = { id: devSend(to, { c: 'take', q, p, from }), to, src, name, at: Date.now() };
  toast(T('devConnecting', name));
}

// Com a música tocando em outro aparelho, o player daqui (PC ou celular) acompanha ao vivo (mesma música, mesmo ponto).
// E controla de longe: play/pausa, próxima, anterior, ponto da música e volume. "Tocar aqui" traz a música para cá.
var follow = null, ctlWait = null; // ctlWait: o que mandamos e o outro ainda não confirmou (a tela já mostra)
function followed() {
  if (playingHere() || extHold || livePending) return null;
  const same = follow && devOnline(follow.id) && liveDevs[follow.id];
  let r = remotePlaying() || (same ? { id: follow.id, ...same } : null);
  if (r && ctlWait?.to === r.id) { if (r.ack === ctlWait.id || Date.now() > ctlWait.until) ctlWait = null; else r = { ...r, ...ctlWait.show }; }
  return r?.t ? r : null;
}
const setText = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
function followPaint() {
  const was = follow, r = follow = followed();
  document.documentElement.classList.toggle('following', !!r);
  if (!r) return was && followEnd();
  const t = r.t, d = r.d || t.duration, p = remotePos(r), cv = coverOf(t) || letterArt(t);
  if ($('ntitle').textContent !== t.title) swapAnim($('ntitle'), $('nartist'), $('nptitle'), $('npartist'));
  for (const id of ['ntitle', 'nptitle']) setText(id, t.title);
  for (const id of ['nartist', 'npartist']) setText(id, t.artist);
  if ($('ncover').dataset.f !== cv) { $('ncover').dataset.f = cv; $('ncover').src = $('npcover').src = cv; $('ncover').style.visibility = ''; if (coverOf(t)) setNpBg(coverOf(t)); }
  if ($('nfav')._t?.id !== t.id) { $('nfav')._t = t; favBtn($('nfav'), t); }
  $('nadd').hidden = $('npadd').hidden = false;
  if (document.querySelector('footer').classList.contains('playing') !== r.playing) playingIcons(r.playing);
  if (Date.now() - scrubAt < 3000) return;
  if (r.rc) for (const id of ['vol', 'npvol']) { $(id).value = r.v; paintRange($(id)); }
  for (const [c, n, bar] of [['cur', 'dur', 'seek'], ['npcur', 'npdur', 'npseek']]) {
    setText(c, fmt(p)); setText(n, fmt(d)); $(bar).value = d ? p / d * 100 : 0; paintRange($(bar));
  }
}
function followEnd() { // volta a mostrar a música deste aparelho
  const t = queue[idx];
  ctlWait = null; playingIcons(!!t && !isPaused());
  for (const id of ['vol', 'npvol']) { $(id).value = savedVol(); paintRange($(id)); }
  if (t) { paintNow(); $('nartist').textContent = t.artist; tick(); return; }
  if ($('np').classList.contains('open')) closeNp(); // não há música própria para a tela cheia mostrar
  paintIdle();$('ncover').style.visibility = 'hidden'; delete $('ncover').dataset.f;
  $('nfav').hidden = $('nadd').hidden = $('npadd').hidden = true; $('nfav')._t = null;
  for (const id of ['cur', 'dur', 'npcur', 'npdur']) $(id).textContent = '0:00';
  $('seek').value = $('npseek').value = 0; paintRange($('seek')); paintRange($('npseek'));
}
function remoteCtl(c, v) {
  if (!follow || !['play', 'next', 'prev', 'back', 'seek', 'vol'].includes(c)) return false;
  if (!follow.rc) { toast(T('devOld')); return true; }
  const r = follow, a = c === 'play' && r.playing ? 'pause' : c;
  const show = a === 'play' || a === 'pause' ? { playing: a === 'play', p: remotePos(r), at: Date.now() }
    : a === 'seek' ? { p: v, at: Date.now() } : a === 'vol' ? { v } : {};
  ctlWait = { id: devSend(r.id, { c: 'ctl', a, v }), to: r.id, until: Date.now() + 8000, show };
  followPaint(); liveTick();
  return true;
}
setInterval(() => { if (!document.hidden) followPaint(); }, 500);

let devChipSig = '', devListSig = '';
function devPaint() {
  const here = playingHere(), r = here ? null : remotePlaying() || follow, bt = btList.find(b => b.out);
  const name = here ? bt?.name || devName : r ? r.n : '';
  const icon = r ? r.k : bt ? btKind(bt.name, bt.cod) : DEV_KIND;
  const sig = [name, icon, !!r, set.lang].join('|');
  if (sig !== devChipSig) {
    devChipSig = sig;
    for (const c of [$('onchip'), $('nponchip')]) {
      c.hidden = !name; c.classList.toggle('away', !!r); c.replaceChildren();
      if (name) { const i = el('span'); i.innerHTML = ic(icon); c.append(i, el('b', '', T('onDev', name))); }
    }
    for (const b of [$('devbtn'), $('npdevbtn')]) b.classList.toggle('away', !!r);
  }
  if ($('devs').open) devRender();
  const rv = $('rvol'); if (rv && follow && document.activeElement !== rv) { rv.value = follow.v; paintRange(rv); }
}
function devRender() {
  const here = playingHere(), r = here ? null : remotePlaying() || follow, track = idx >= 0 ? queue[idx] : null;
  const others = Object.entries(liveDevs).filter(([id]) => id !== syncDev && devOnline(id));
  const sig = JSON.stringify([set.lang, devName, here, here && track?.title, r?.id, follow?.id, follow?.rc, btList, others.map(([id, d]) => [id, d.n, d.k, d.playing, d.title]), !!syncCode]);
  if (sig === devListSig) return;
  devListSig = sig;
  const box = $('devbody'), focus = document.activeElement?.dataset?.dev;
  const row = (icon, title, sub, on, fn, key) => {
    const b = el(fn ? 'button' : 'div', 'devrow' + (on ? ' on' : ''));
    if (fn) { b.type = 'button'; b.onclick = fn; b.dataset.dev = key; }
    const i = el('span', 'devic'); i.innerHTML = ic(icon);
    const tx = el('span', 'devtx'); tx.append(el('b', '', title), el('small', '', sub));
    b.append(i, tx);
    if (on) { const m = el('span', 'devon'); m.innerHTML = ic('vol'); b.append(m); }
    return b;
  };
  const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
  const kids = [...(track ? [trackLine(track)] : []), row(DEV_KIND, devName, here && track ? T('devPlaying', track.title) : r ? T('devHere') : T('devThis'), here, r ? () => moveTo(syncDev) : null, syncDev)];
  if (follow) {
    if (follow.rc) {
      const lab = el('label', 'devvol'), rg = el('input');
      lab.innerHTML = ic('vol');
      Object.assign(rg, { type: 'range', id: 'rvol', min: 0, max: 1, step: .01, value: follow.v });
      rg.setAttribute('aria-label', T('devVol', follow.n)); rg.onchange = () => remoteCtl('vol', +rg.value);
      lab.append(rg); paintRange(rg);
      kids.push(el('h3', '', T('devVol', follow.n)), lab);
    }
    kids.push(btn('btn hot', T('devPlayHere'), () => moveTo(syncDev)));
  }
  kids.push(el('h3', '', T('devOthers')));
  if (!syncCode) kids.push(el('p', 'a', T('devNeedSync')), btn('btn hot', T('devSyncOn'), () => { $('devs').close(); openSettingsAt('set-sync'); }));
  else if (!others.length) kids.push(el('p', 'a', T('devOpen')));
  else for (const [id, d] of others) kids.push(row(d.k, d.n, d.playing && d.title ? T('devPlaying', d.title) : T('devReady'), d.playing, () => moveTo(id), id));
  kids.push(el('h3', '', 'Bluetooth'));
  if (!btList.length) kids.push(el('p', 'a', T('devNoBt')));
  else for (const b of btList) { const k = btKind(b.name, b.cod); kids.push(row(k, b.name, `${T('bt_' + k)} · ${T(b.out ? 'devActive' : 'devConnected')}`, b.out, openOutput, 'bt:' + b.name)); }
  if (devNative) kids.push(btn('btn', T('devOutput'), openOutput));
  box.replaceChildren(...kids);
  if (focus) [...box.querySelectorAll('[data-dev]')].find(e => e.dataset.dev === focus)?.focus();
}
function openDevices() { devListSig = ''; devRender(); $('devs').showModal(); devScan(true); liveDirty = true; }
for (const id of ['devbtn', 'npdevbtn', 'onchip', 'nponchip']) $(id).onclick = openDevices;

// no celular, os botões de aparelhos e fila descem para a linha dos controles: sobra espaço para o nome da música
const phoneMq = matchMedia('(max-width:760px)');
function devLayout() {
  const foot = document.querySelector('footer'), btns = foot.querySelector('.btns'), side = foot.querySelector('.side'), d = $('devbtn'), qb = $('qbtn');
  if (phoneMq.matches && document.documentElement.dataset.bar !== 'mini') { btns.prepend(d); btns.append(qb); }
  else { $('lybtn').after(qb); side.insertBefore(d, side.querySelector('.vol')); }
}
// DJ, balão dele e vídeo ficam sempre acima do player, seja qual for a altura dele (formato, tela, área segura)
const footSide = () => getComputedStyle(document.querySelector('footer')).flexDirection === 'column' && innerWidth >= 1180 && document.documentElement.dataset.shell === 'gallery'; // Galeria no PC: o player é um painel à esquerda, não ocupa a parte de baixo
function footRoom() { const f = document.querySelector('footer'); if (footSide()) return document.documentElement.style.setProperty('--foot', '10px'); document.documentElement.style.setProperty('--foot', Math.round(f.offsetHeight + (parseFloat(getComputedStyle(f).bottom) || 0)) + 'px'); }
new ResizeObserver(footRoom).observe(document.querySelector('footer'), { box: 'border-box' });
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--navw', Math.ceil(e.target.offsetWidth) + 'px')).observe(document.querySelector('nav'), { box: 'border-box' }); // na janela larga o player ocupa o que sobra ao lado
addEventListener('resize', footRoom);
phoneMq.addEventListener('change', devLayout);
new MutationObserver(() => { devLayout(); footRoom(); }).observe(document.documentElement, { attributeFilter: ['data-bar', 'data-shell'] });
devLayout();

let devScanAt = 0;
var playedAt = 0;
setInterval(() => {
  if (playingHere()) playedAt = Date.now();
  devPaint();
  if (livePending && Date.now() - livePending.at > 30000) { // não respondeu: cancela o pedido e a música continua onde estava
    liveDone.add(livePending.id);
    for (let i = liveOut.length - 1; i >= 0; i--) if (liveOut[i].cmd.id === livePending.id) liveOut.splice(i, 1);
    toast(T('devFail', livePending.name)); livePending = null; liveDirty = true;
  }
  if (GHN?.devices && playingHere() && Date.now() - devScanAt > 15000) { devScanAt = Date.now(); devScan(); }
  if (!syncCode) { liveDevs = {}; return; }
  const since = Date.now() - liveAt, every = liveEvery();
  if (since < (liveErr ? 15000 : 1500)) return;
  if (liveDirty || liveOut.length || liveSignature() !== liveSig || liveSought() || (every && since >= every)) liveTick();
}, 1000);
document.addEventListener('visibilitychange', () => { liveDirty = true; if (!document.hidden) devScan(); });
navigator.mediaDevices?.addEventListener?.('devicechange', () => setTimeout(devScan, 800));
setTimeout(devScan, 2500);

