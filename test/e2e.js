// npm run e2e — sobe o app de verdade (perfil temporário, mudo) e confere os fluxos que não podem quebrar.
// Sem dependência nova: fala com o app pelo protocolo de depuração do próprio Chromium.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
require('../build-app.js');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ghm-test-')), port = 9200 + Math.floor(Math.random() * 700);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const app = spawn(require('electron'), ['.', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--mute-audio', '--disable-features=CalculateNativeWinOcclusion,HardwareMediaKeyHandling,MediaSessionService', // sem sessão de mídia: o teste não pausa a música de quem usa o PC
  '--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
  { cwd: path.join(__dirname, '..'), stdio: 'ignore', env: { ...process.env, GHM_BG: '1' } });
const gone = new Promise(r => app.on('exit', r));

let ws, seq = 0;
const waiting = new Map(), errors = [];
const send = (method, params = {}) => new Promise((res, rej) => { waiting.set(++seq, { res, rej }); ws.send(JSON.stringify({ id: seq, method, params })); });
async function ev(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function until(expression, what, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await ev(expression).catch(() => false)) return;
  throw new Error('tempo esgotado: ' + what);
}
async function connect() {
  for (let i = 0; i < 150; i++, await sleep(200)) {
    const list = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).catch(() => []);
    const page = list.find(t => t.type === 'page' && /index\.html/.test(t.url));
    if (!page) continue;
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); return m.error ? w?.rej(new Error(m.error.message)) : w?.res(m.result); }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      // console.assert são os autotestes do próprio app; erros da política de segurança (CSP) também contam
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'assert') errors.push('assert: ' + m.params.args.map(a => a.value).join(' '));
      if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params.entry.text)) errors.push(m.params.entry.text);
    };
    return;
  }
  throw new Error('o app não abriu');
}
const reload = async () => { await ev('window.__old = 1'); await send('Page.reload'); await until('!window.__old && document.readyState === "complete" && typeof mergeDoc === "function"', 'recarregar'); await sleep(600); };

// dois tons curtos em WAV, criados dentro da página (nada de música de terceiros no teste)
const WAV = `const wav = sec => { const rate = 8000, n = rate * sec, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / 3) * 3000, true); return b; };`;
const STUB = `window.fetch = async url => new Response(JSON.stringify(String(url).includes('entity=song')
  ? { results: [{ trackId: 1, trackName: 'Faixa de teste', artistName: 'Ninguém', trackTimeMillis: 30000, previewUrl: 'https://example.invalid/a.m4a', artworkUrl100: '' }] }
  : { results: [], data: [] }))`;
const playing = '!audio.paused && audio.currentTime > 0.2';

(async () => {
  await connect();
  for (const d of ['Runtime', 'Page', 'Log']) await send(d + '.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // a janela de teste nunca recebe o foco de verdade
  await until('typeof mergeDoc === "function"', 'abrir o app');
  const ok = name => console.log('  ok', name);
  await until(`$('intro').open`, 'apresentação na primeira abertura');
  await ev(`$('introskip').click(); set.aiLive = set.lySync = false; saveSet()`); await reload(); await sleep(1500); // sem baixar o ouvido de letras (~80 MB) a cada rodada
  assert.strictEqual(await ev(`$('intro').open`), false); ok('apresentação aparece só na primeira vez');

  assert(await ev(`document.querySelector('nav [data-view=home]').textContent.trim().length > 0`)); ok('abre com o menu');

  await ev(`(async () => { ${WAV} await importFiles([new File([wav(20)], 'Teste Um.wav', { type: 'audio/wav' }), new File([wav(21)], 'Teste Dois.wav', { type: 'audio/wav' })]); })()`);
  assert.strictEqual(await ev('localPlaylist().tracks.length'), 2); ok('importa arquivos do aparelho');

  await ev('playFrom(localPlaylist().tracks, 0)'); await until(playing, 'tocar'); ok('toca');
  await ev('toggle()'); await until('audio.paused', 'pausar'); ok('pausa');
  await ev('toggle()'); await until(playing, 'voltar a tocar'); ok('volta a tocar');
  await ev('next()'); await until(`queue[idx].title === 'Teste Dois' && ${playing}`, 'próxima da fila'); ok('passa para a próxima');

  await ev(`${STUB}; show('trend'); search('teste')`);
  await until(`$('list').textContent.includes('Faixa de teste')`, 'resultado da busca'); ok('busca e mostra o resultado');
  await ev(`$('list').querySelector('.fav').click()`);
  assert.strictEqual(await ev('favs.length'), 1); ok('favorita');

  assert.strictEqual(await ev(`spotifyId('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x', 'playlist')`), '37i9dQZF1DXcBWIGoYBM5M'); ok('lê link de playlist do Spotify');
  assert(await ev(`mergeDoc(syncDoc(), { fav: { z: { at: Date.now() + 1, on: true, t: { id: 'z' } } } }).fav.z.on === true`)); ok('sincronização mescla favoritas');

  await reload();
  assert.deepStrictEqual(await ev('[favs.length, localPlaylist().tracks.length]'), [1, 2]); ok('continua depois de reabrir');

  assert.deepStrictEqual(await ev(`['en', 'es'].flatMap(l => Object.keys(I18N.pt).filter(k => !(k in I18N[l])).map(k => l + ':' + k))`), []); ok('textos completos em pt, en e es');
  await ev(`renderSettings(); $('settings').showModal(); document.querySelector('#settabs [data-cat=lang]').click(); document.querySelector('.langbig [lang=en]').click()`);
  assert.deepStrictEqual(await ev(`[set.lang, set.langAuto, document.documentElement.lang, document.querySelector('.langbig [aria-pressed=true]').lang, $('sett').textContent]`), ['en', false, 'en-US', 'en', 'Settings']);
  assert.strictEqual(await ev(`relText('## O que mudou\\n- Oi\\n\\n## English\\n\\n- Hi')`), '- Hi');
  await ev(`document.querySelector('.langbig [lang=pt]').click()`);
  assert.deepStrictEqual(await ev(`[set.lang, $('sett').textContent, relText('- Oi\\n\\n## English\\n\\n- Hi'), relText('- Só isto')]`), ['pt', 'Configurações', '- Oi', '- Só isto']); ok('aba Idioma troca o app inteiro na hora');
  // selo honesto: "COMPLETA" só com a música achada; não achada = prévia, e procura de novo depois de uma semana
  assert.deepStrictEqual(await ev(`(async () => {
    const t = { id: 'dz_1', title: 'Fighter', artist: 'Kuyuri', duration: 228, preview: true, src: 'x' }, old = ytKey, f = window.fetch, out = []; let buscas = 0, sec = 109;
    ytKey = 'teste'; out.push(badge(t));
    window.fetch = async u => { u = String(u); if (u.includes('/search?')) buscas++; return new Response(JSON.stringify({ items: u.includes('/search?') ? [{ id: { videoId: 'v1' } }] : [{ id: 'v1', snippet: { title: 'Fighter', channelTitle: 'Gravadora', description: 'Vocal: Kuyuri' }, contentDetails: { duration: 'PT' + sec + 'S' } }] })); };
    await ytIds(t); out.push(badge(t)); const n = buscas; await ytIds(t); out.push(buscas === n);
    ytNone.dz_1 -= 8 * 864e5; sec = 229; await ytIds(t); out.push(badge(t));
    out.push(ytScore({ snippet: { title: 'Fighter', channelTitle: 'Outro', description: '' }, contentDetails: { duration: 'PT229S' } }, t) === Infinity);
    out.push(ytScore({ snippet: { title: '【#038】 Fighter', channelTitle: 'Outro', description: 'Copyright (C) 2018 Trial & Error/Souichi Sakagami' }, contentDetails: { duration: 'PT3M48S' } }, { ...t, album: 'Trial & Error / Souichi Sakagami Vocal Collection 2024 vol.1' }) < Infinity);
    out.push(badge({ id: 'sc_1', preview: true, src: '' }), badge({ id: 'sc_1', preview: true, src: '', duration: 100, snip: true }));
    ytKey = ''; out.push(badge(t)); ytKey = old; window.fetch = f; return out; })()`), ['3:48', 'PRÉVIA 30s', true, 'COMPLETA', true, true, 'COMPLETA', '1:40', 'PRÉVIA 30s']); ok('selo de música completa só quando ela toca inteira');
  // trocar o áudio de uma música pelo seu arquivo, e voltar ao original
  await ev(`(async () => { ${WAV}
    window.tr = { id: 'dz_9', title: 'Outra', artist: 'Alguém', duration: 200, preview: true, src: 'https://example.invalid/a.m4a' };
    openEdit(tr); const dt = new DataTransfer(); dt.items.add(new File([wav(7)], 'minha versao.wav', { type: 'audio/wav' }));
    $('edaudiofile').files = dt.files; $('edaudiofile').onchange(); })()`);
  await until(`!$('edsave').disabled && $('edaudionow').textContent.includes('minha versao.wav')`, 'ler o arquivo escolhido');
  await ev(`$('edsave').click()`); await until(`edits.dz_9?.f === 'minha versao.wav'`, 'salvar o áudio novo');
  await ev('playFrom([tr], 0)'); await until(`audio.src.startsWith('blob:') && Math.round(audio.duration) === 7 && ${playing}`, 'tocar o arquivo escolhido');
  assert.deepStrictEqual(await ev('[isOff(tr), edits.dz_9.d]'), [true, 7]); ok('troca o áudio da música');
  await ev(`openEdit(tr); $('edreset').click(); $('edsave').click()`); await until(`!edits.dz_9 && audio.src === tr.src`, 'voltar ao áudio original');
  assert.strictEqual(await ev(`(async () => !!(await idb.kvGet('ea:dz_9')))()`), false); ok('volta ao áudio original');
  // janela de atualização: pergunta, baixa com barra, cancela e volta a perguntar se der erro
  await ev(`(() => { window.__f = window.fetch; window.fetch = async u => new Response(JSON.stringify({ tag_name: 'v99.0.0', body: '## O que mudou\\n\\n- **Tela** <b>nova</b>\\n\\n## English\\n\\n## New\\n\\n- Screen', assets: ['GHMusic.exe', 'GHMusic.apk'].map(name => ({ name, browser_download_url: 'https://example.invalid/' + name })) })); return checkUpdate(true); })()`);
  assert.deepStrictEqual(await ev(`[$('upd').open, $('updgo').hidden, $('updstop').hidden, $('updbar').hidden, $('updnotes').innerText.includes('<b>nova</b>')]`), [true, false, true, true, true]);
  await ev(`updRun = ++updSeq; updState('load', T('updGet', '99.0.0')); updSay(43, 'updInstalling')`);
  assert.deepStrictEqual(await ev(`[$('updbar').value, $('updbar').hidden, $('updgo').hidden, $('updstop').hidden]`), [43, false, true, false]);
  await ev(`checkUpdate(true)`); assert.strictEqual(await ev(`$('updbar').value`), 43, 'procurar de novo reiniciou o download');
  await ev(`$('updstop').click(); updSay(60, 'updInstalling')`);
  assert.deepStrictEqual(await ev(`[$('upd').open, updRun, $('updbar').value, localStorage.getItem('ghm-upd-skip')]`), [false, 0, 43, '99.0.0']);
  await ev(`checkUpdate(true)`); await ev(`installUpdate()`); // endereço inválido: o main.js recusa
  assert.deepStrictEqual(await ev(`[$('updmsg').textContent === T('updErr'), $('updgo').hidden, updRun]`), [true, false, 0]);
  await ev(`$('updlater').click(); window.fetch = __f; localStorage.removeItem('ghm-upd-skip')`); ok('janela de atualização: baixar, cancelar e erro');
  // menus e efeitos: menu do perfil (teclado), voltar ao topo, prateleiras, botão magnético e cartão que inclina
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }) });
  const mid = async (sel, fx = .5, fy = .5) => JSON.parse(await ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return JSON.stringify([r.left + r.width * ${fx}, r.top + r.height * ${fy}]); })()`));
  await ev(`document.querySelectorAll('dialog[open]').forEach(d => d.close()); closeNp(); show('playlists'); $('mebtn').click()`);
  assert.deepStrictEqual(await ev(`[$('memenu').hidden, document.activeElement.textContent, $('memenu').querySelectorAll('button').length >= 7]`), [false, 'Conta', true]);
  await ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  assert.deepStrictEqual(await ev(`[$('memenu').hidden, document.activeElement.id]`), [true, 'mebtn']); ok('menu do perfil abre, anda e fecha pelo teclado');
  assert.strictEqual(await ev(`document.querySelectorAll('.gtiles button').length`), 12);
  await ev(`document.body.style.minHeight = '4000px'; scrollTo({ top: 1500, behavior: 'instant' })`); await until(`!$('totop').hidden && document.documentElement.classList.contains('scrolled')`, 'botão de voltar ao topo');
  for (let k = 0, done = false; !done; k++) { // o mouse de verdade passando pela janela pode interromper o arraste: até 3 tentativas
    await ev(`scrollTo({ top: 1500, behavior: 'instant' })`); await sleep(200);
    const [x, y] = await mid('#sbar i'); await mouse('mousePressed', x, y); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: y + 80, button: 'left', buttons: 1 });
    done = await until('scrollY > 1600', 'arrastar a barra de rolagem', 2000).then(() => true, e => { if (k === 2) throw e; }); await mouse('mouseReleased', x, y + 80);
  }
  ok('barra de rolagem arrasta');
  await ev(`$('totop').click()`); await until('scrollY === 0', 'voltar ao topo'); await until(`$('totop').hidden && !document.documentElement.classList.contains('scrolled')`, 'esconder o botão no topo');
  await ev(`document.body.style.minHeight = ''`); ok('voltar ao topo');
  await until(`![...document.querySelectorAll('.rv')].some(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight * .9 && r.bottom > 0; })`, 'nada escondido dentro da tela'); ok('nada fica escondido na tela');
  if (await ev('fxOn()')) {
    await ev(`closeNp(); show('playlists')`); await sleep(1100);
    const [bx, by] = await mid('#plgo', .9, .5); await mouse('mouseMoved', bx, by); await until(`parseFloat(document.querySelector('#plgo').style.translate) > 1`, 'botão magnético');
    await ev(`document.querySelector('.gtiles button').scrollIntoView({ block: 'center', behavior: 'instant' })`); await sleep(700);
    const [cx, cy] = await mid('.gtiles button', .9, .5); await mouse('mouseMoved', cx, cy); await until(`/rotateY\\([1-9]/.test(document.querySelector('.gtiles button').style.transform) && !document.querySelector('#plgo').style.translate`, 'cartão que inclina');
    await mouse('mouseMoved', 3, 300); await until(`!document.querySelector('.tilting')`, 'cartão volta ao lugar'); ok('botão magnético e cartão que inclina');
  }
  // estilos prontos: em todos, o menu, o play e a busca continuam clicáveis (nada por cima)
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await ev(`closeNp(); show('home'); scrollTo({ top: 0, behavior: 'instant' })`); await sleep(700);
  for (const p of await ev('Object.keys(PRESETS)')) {
    await ev(`Object.assign(set, LOOK_DEF, PRESETS.${p}); saveSet()`); await sleep(120);
    assert.deepStrictEqual(await ev(`['nav [data-view=playlists]', 'footer [data-ctl=play]', '#srchbtn', '#mebtn', '#djorb'].filter(q => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return !e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })`), [], 'coberto no estilo ' + p);
  }
  // área de arrastar a janela: nela o Windows engole o clique, e o clique de teste (feito por dentro do app) não percebe. Vale a última área que cobre o ponto
  const DRAG = `(() => { const R = [...document.querySelectorAll('*')].map(e => [e, getComputedStyle(e).getPropertyValue('-webkit-app-region')]).filter(([e, v]) => /drag/.test(v) && e.getClientRects().length).map(([e, v]) => [e.getBoundingClientRect(), v]);
    return [R.length, [...document.querySelectorAll('button, a, input')].filter(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return r.width && e.contains(document.elementFromPoint(x, y)) && R.filter(([q]) => x >= q.left && x < q.right && y >= q.top && y < q.bottom).at(-1)?.[1] === 'drag'; }).map(e => e.id || e.textContent.trim().slice(0, 20))]; })()`, stuck = [];
  for (const [w, h] of [[1440, 900], [1280, 800], [900, 700]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    for (const p of await ev('Object.keys(PRESETS)')) for (const go of [`show('home')`, `$('mebtn').click()`, `tryOpenNp()`]) {
      await ev(`meOpen(false); if ($('np').classList.contains('open')) closeNp(); Object.assign(set, LOOK_DEF, PRESETS.${p}, { anim: 'off' }); saveSet(); ${go}`); await sleep(go === 'tryOpenNp()' ? 200 : 60);
      const [n, bad] = await ev(DRAG); assert(n > 2, 'sem área de arrastar'); if (bad.length) stuck.push(`${w} ${p} ${go}: ${bad}`);
    }
  }
  await ev(`meOpen(false); closeNp()`); assert.deepStrictEqual(stuck, []); ok('nenhum botão preso na área de arrastar a janela');
  await ev(`Object.assign(set, LOOK_DEF); saveSet()`); await send('Emulation.clearDeviceMetricsOverride'); ok('todos os estilos deixam o menu e o player à mão');
  // nada por cima de nada: telas x tamanhos de janela x estilos x tamanho do texto x idioma
  const OVER = require('./overlap.js'), over = [];
  await ev(`set.anim = 'off'; document.querySelectorAll('dialog[open]').forEach(d => d.close()); show('home')`);
  await ev(`window.__x = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;left:0;top:0' })); $('mebtn').style.translate = '-30px 0'`); await sleep(400);
  assert((await ev(OVER)).length, 'o verificador precisa acusar dois botões sobrepostos'); await ev(`__x.remove(); $('mebtn').style.translate = ''`);
  for (const [w, h] of [[1440, 900], [1280, 800], [900, 700], [380, 640], [844, 390]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    for (const [p, size, lang] of [['prGlass', 'xl', 'es'], ['prGallery', 'm', 'pt'], ['prPolaroid', 'l', 'en'], ['prRail', 'm', 'pt'], ['prRail', 'xl', 'es'], ['prImmersive', 'm', 'pt'], ['prImmersive', 'l', 'en']]) {
      await ev(`Object.assign(set, LOOK_DEF, PRESETS.${p}, { size: '${size}', lang: '${lang}', anim: 'off' }); saveSet()`); await sleep(150);
      for (const go of [`show('home')`, `show('home'); document.body.style.minHeight = '3000px'; scrollTo({ top: 900, behavior: 'instant' })`, `show('playlists'); $('djorb').click()`, `show('search'); $('mebtn').click()`, `$('setbtn').click()`, `tryOpenNp()`]) {
        await ev(`meOpen(false); $('djp').hidden = true; document.body.style.minHeight = ''; document.querySelectorAll('dialog[open]').forEach(d => d.close()); if ($('np').classList.contains('open')) closeNp()`);
        await ev(go); await sleep(go === 'tryOpenNp()' ? 400 : 120);
        for (const x of await ev(OVER)) over.push(`${w}x${h} ${p} ${size} ${lang} ${go}: ${x}`);
      }
    }
  }
  assert.deepStrictEqual(over, []); ok('nada fica por cima de nada (210 telas)');
  await ev(`closeNp(); Object.assign(set, LOOK_DEF, { size: 'm', lang: 'pt', anim: 'full' }); saveSet(); show('home')`); await send('Emulation.clearDeviceMetricsOverride');
  await ev(`favs = [tr, { ...tr, id: 'dz_10', title: 'B' }, { ...tr, id: 'dz_11', title: 'C' }]; openMade('favs')`); assert.strictEqual(await ev(`document.querySelectorAll('#list .row').length`), 3); ok('listas prontas abrem');
  // fila: arrastar pela alça e pelas setas muda a ordem de verdade
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await ev(`Object.assign(set, LOOK_DEF, PRESETS.prRail); saveSet(); queue = ['a','b','c','d','e'].map(x => ({ id: 'q' + x, title: x, artist: 'z', duration: 60, src: '' })); upNext = []; idx = 0; setShuffle(true); qpOpen(true)`); await sleep(600);
  const order = () => ev(`queue.map(t => t.title).join('')`), drag = async (a, b, fy) => {
    const [x0, y0] = await mid(`.qplist .qprow:nth-child(${a}) .qpgrip`, .5, .5), [x1, y1] = await mid(`.qplist .qprow:nth-child(${b}) .qpgrip`, .5, fy);
    await mouse('mouseMoved', x0, y0); await mouse('mousePressed', x0, y0); for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6); await sleep(30); } await mouse('mouseReleased', x1, y1); await sleep(300);
  };
  await drag(1, 3, .7); assert.strictEqual(await order(), 'acdbe'); await drag(4, 1, .3); assert.strictEqual(await order(), 'aecdb');
  assert.deepStrictEqual(await ev(`[shuffle, [...document.querySelectorAll('.qplist b')].map(b => b.textContent).join('')]`), [false, 'ecdb']);
  await ev(`document.querySelector('.qplist .qprow .qpgrip').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))`); assert.strictEqual(await order(), 'acedb');
  await ev(`queue = Array.from({ length: 61 }, (_, i) => ({ id: 'n' + i, title: 't' + i, artist: '', src: '' })); idx = 0; upNext = [queue[9], queue[8]]; qpPaint()`); await sleep(500);
  assert.deepStrictEqual(await ev(`[...document.querySelectorAll('.qplist')].map(l => l.children.length)`), [2, 60]); await drag(1, 2, .7);
  assert.deepStrictEqual(await ev(`[upNext.map(t => t.title).join(), queue.length]`), ['t8,t9', 61]); await ev('upNext = []; qpOpen(false)'); ok('reorganiza a fila arrastando e pelo teclado');
  // letra do quadro "Tocando agora": anda com a tela da música fechada e leva a música até a linha tocada
  await ev('playFrom(localPlaylist().tracks, 0)'); await until(playing, 'tocar para a letra').catch(async e => { throw new Error(e.message + ' ' + await ev(`JSON.stringify([queue[idx]?.title, mode, audio.src.slice(0, 20), audio.paused, audio.currentTime, wantPlay, !!follow, localPlaylist().tracks.length, offline.size, $('nartist').textContent])`)); }); await ev('closeNp()'); await sleep(500);
  await ev(`lyFor = queue[idx].id; lyOff = 0; audio.currentTime = 0; lyLines = ['um','dois','três','quatro'].map((text, i) => { const p = el('p', null, text), l = { t: i * 1.5, text, el: p }; p.onclick = () => seekTo(l.t); return l; })`);
  for (const w of ['um', 'dois', 'três']) await until(`!$('np').classList.contains('open') && document.querySelector('#nbly .on')?.textContent === '${w}'`, 'letra do quadro em "' + w + '"', 6000);
  { const [x, y] = await mid('#nbly button', .1, .5), t = await ev(`document.querySelector('#nbly button').textContent`); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await until(`audio.currentTime < 2.5 && document.querySelector('#nbly .on')?.textContent === '${t}'`, 'tocar na linha da letra'); }
  for (const h of [700, 820, 900, 1080]) { // nada cortado nem coberto pelo aviso do aparelho
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(150);
    assert.deepStrictEqual(await ev(`(() => { $('onchip').hidden = false; $('onchip').textContent = 'Tocando em GHComputer'; nowPaint(); const q = e => e.getBoundingClientRect(), n = q($('nowbox')); return [q($('onchip')).top >= n.bottom, [...$('nowbox').children].every(e => q(e).bottom <= n.bottom + 1), q($('nbly')).height > 40]; })()`), [true, true, true], 'quadro com ' + h + ' de altura');
  }
  await ev(`toggle()`); await send('Emulation.clearDeviceMetricsOverride'); ok('letra do quadro acompanha a música e é clicável');
  // velocidade: se o player voltar a 1× por conta própria, o app corrige; e ela vale na música seguinte
  await ev(`speedSet(1.25); playFrom(localPlaylist().tracks, 0)`); await until(playing, 'tocar acelerada');
  await ev(`audio.defaultPlaybackRate = audio.playbackRate = 1`); await until(`audio.playbackRate === 1.25`, 'manter a velocidade', 4000);
  await ev('next()'); await until(`queue[idx].title === 'Teste Dois' && ${playing} && audio.playbackRate === 1.25`, 'velocidade na próxima música');
  await ev(`speedSet(1); toggle(); closeNp()`); await sleep(500); assert.strictEqual(await ev('audio.playbackRate'), 1); ok('a velocidade escolhida se mantém');
  // trocar de aba: nada da tela antiga fica por cima, e o player e o menu não saem do lugar
  await ev(`set.anim = 'full'; saveSet(); window.__vt = 0; const o = document.startViewTransition; if (o) document.startViewTransition = function (...a) { __vt++; return o.apply(document, a); }; 1`);
  for (const v of ['trend', 'playlists', 'offline', 'local', 'favs', 'home']) assert.deepStrictEqual(await ev(`(() => { const q = s => JSON.stringify(document.querySelector(s).getBoundingClientRect().toJSON()), a = q('footer') + q('nav'); document.querySelector('nav [data-view=${v}]').click(); return [__vt, a.split('"y"')[1] === (q('footer') + q('nav')).split('"y"')[1]]; })()`), [0, true], 'aba ' + v);
  ok('troca de aba sem a tela antiga por cima');
  // capa toda branca: todo texto sobre ela continua legível (mede o que está atrás de cada um)
  const seen = [];
  await ev(`window.__w = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path fill="#fff" d="M0 0h9v9H0z"/></svg>'); queue = [0, 1, 2, 3, 4, 5].map(i => ({ id: 'w' + i, title: 'Música ' + i, artist: 'Alguém', duration: 60, src: '', cover: __w })); idx = 0; recent = [...queue]; favs = [...queue]; hist = queue.map(t => ({ id: t.id, at: Date.now() })); 1`);
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const p of ['prGlass', 'prRail', 'prImmersive', 'prNight', 'prClassic']) for (const scr of ['home', 'letra', 'sem letra']) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await ev(`if ($('np').classList.contains('open')) closeNp(); Object.assign(set, LOOK_DEF, PRESETS.${p}, { anim: 'off', lyrics: ${scr !== 'sem letra'} }); saveSet(); applyLyOn(); show('home'); paintNow(); coverLook()`); await sleep(300); if (scr !== 'home') { await ev('tryOpenNp()'); await sleep(600); }
    if (scr === 'letra') await ev(`$('ly').classList.remove('plain'); $('lyin').style.transform = 'none'; $('lyin').replaceChildren(...[0, 1, 2, 3, 4, 5].map(i => el('div', 'lyl on', 'linha da letra ' + i))); 1`);
    await ev(`(() => { const q = ${scr === 'home'} ? '#nbtitle, #nbartist, main h1, .hbig, .posters .t, .posters .a, .hsec h3' : '#nptitle, #npartist, #npcur, #npdur, .npctl .ib .ic, .npctl .playbtn .ic, .npbar .ib .ic, .lyl.on';
      window.__t = [...document.querySelectorAll(q)].filter(e => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.width && r.top >= 0 && r.bottom <= innerHeight - ${scr === 'home'} * 190 && r.right <= innerWidth; }).map(e => { let op = 1; for (let p = e; p; p = p.parentElement) op *= +getComputedStyle(p).opacity; const c = getComputedStyle(e).color.match(/[\\d.]+/g).map(Number); return { e, r: e.getBoundingClientRect(), c, a: (c[3] ?? 1) * op, n: e.id || e.className.baseVal || e.className || e.tagName }; }).filter(t => t.a > .1); // as legendas da parede só aparecem com o mouse em cima
     
      __t.forEach(t => t.e.style.visibility = 'hidden'); document.querySelectorAll('#toast, .harr').forEach(e => e.style.visibility = 'hidden'); document.querySelectorAll('.posters .mini').forEach(e => e.style.transition = 'none'); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))); })()`); // só fotografa depois de redesenhar sem o texto
    const png = (await send('Page.captureScreenshot')).data;
    const bad = await ev(`(async () => { const im = new Image(); im.src = 'data:image/png;base64,${png}'; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const lum = p => { const [r, g, b] = p.map(v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
      const out = __t.map(t => { const d = x.getImageData(t.r.left, t.r.top, Math.max(1, t.r.width), Math.max(1, t.r.height)).data; let min = 99; for (let i = 0; i < d.length; i += 4 * 37) { const b = [d[i], d[i + 1], d[i + 2]], f = b.map((v, k) => t.c[k] * t.a + v * (1 - t.a)), A = lum(f), B = lum(b); min = Math.min(min, (Math.max(A, B) + .05) / (Math.min(A, B) + .05)); } return [t.n, min]; }).filter(([, m]) => m < 3).map(([n, m]) => n + ' ' + m.toFixed(1)); __t.forEach(t => t.e.style.visibility = ''); return [__t.length, [...new Set(out)]]; })()`);
    assert(bad[0] > (scr === 'home' ? 0 : 2), 'nada medido em ' + [w, p, scr]); if (scr === 'home') assert.strictEqual(await ev('scrollY'), 0, 'a Home abriu rolada em ' + [w, p]); if (bad[1].length) seen.push([w, p, scr].join(' ') + ': ' + bad[1].join(', '));
    if (process.env.FOTOS) { await ev('1'); fs.writeFileSync(path.join(process.env.FOTOS, [w, p, scr].join('-').replace(' ', '') + '.png'), Buffer.from((await send('Page.captureScreenshot')).data, 'base64')); }
  }
  await ev(`closeNp(); set.lyrics = true; applyLyOn()`); await send('Emulation.clearDeviceMetricsOverride'); assert.deepStrictEqual(seen, []); ok('texto legível sobre capa branca (30 telas)');
  // todo menu, painel e janela anima ao abrir e ao fechar, é quase opaco e não fica cortado
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await ev(`Object.assign(set, LOOK_DEF, PRESETS.prRail, { anim: 'full' }); saveSet(); show('home'); window.__n = e => { getComputedStyle(e).opacity; return document.getAnimations().filter(a => a.effect.target === e).length; }; 1`); await sleep(700);
  const still = [], pop = async (sel, open, close) => {
    const a = await ev(`(() => { const e = () => document.querySelector('${sel}'); ${open}; return e() ? __n(e()) : -1; })()`); await sleep(450);
    const [alpha, cut] = await ev(`(() => { const e = document.querySelector('${sel}'), c = getComputedStyle(e).backgroundColor, m = c.match(/(?:\\/\\s*|rgba\\([^)]*,\\s*)([\\d.]+)\\)/); const r = e.querySelector('.sprow'); return [m ? +m[1] : 1, e.matches('.trmenu') && (e.scrollHeight > e.clientHeight + 1 || (!!r && e.getBoundingClientRect().bottom - [...r.children].at(-1).getBoundingClientRect().bottom < 8))]; })()`);
    const b = await ev(`(() => { const e = document.querySelector('${sel}'); ${close}; return __n(e); })()`); await sleep(350);
    if (a < 1 || b < 1 || alpha < .95 || cut) still.push(`${sel}: abrir ${a}, fechar ${b}, opacidade ${alpha}${cut ? ', cortado' : ''}`);
  };
  await pop('#memenu', `meOpen(true)`, `meOpen(false)`); await pop('#notep', `$('bellbtn').click()`, `closeNotes()`); await pop('#djp', `$('djorb').click()`, `$('djp').hidden = true`); await pop('#qp', `qpOpen(true)`, `qpOpen(false)`);
  await pop('#ctxmenu', `show('search'); $('q').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 300, clientY: 200 }))`, `e.hidePopover()`);
  for (const [id, open] of Object.entries({ settings: `$('setbtn').click()`, addto: `openAddTo(queue[0])`, devs: `$('devbtn').click()`, editdlg: `openEdit(queue[0])`, alarmdlg: `openAlarm()`, ftdlg: `openFt()`, fcdlg: `openFocus()`, sndlg: `openNight()`, quizdlg: `openQuiz()`, badges: `openBadges()`, sync: `openSync()`, ytwiz: `openWiz()`, recdlg: `openRec()` })) await pop('#' + id, open, `e.close()`);
  await ev('tryOpenNp()'); await sleep(700); await ev(`$('trmenu').replaceChildren(el('small', null, 'Letra'), el('button', null, 'Traduzir')); $('trbtn').hidden = false; 1`);
  await pop('#slmenu', `slMenu(true)`, `slMenu(false)`); await pop('#spmenu', `spMenu(true)`, `spMenu(false)`); await pop('#trmenu', `$('trmenu').hidden = false`, `$('trmenu').hidden = true`); await ev('closeNp()'); await sleep(500);
  await ev(`$('setbtn').click(); setCatShow('help', true)`); await sleep(400);
  const det = await ev(`(async () => { const d = document.querySelector('#setbody details'), h0 = d.offsetHeight; d.open = true; await new Promise(r => setTimeout(r, 90)); const h1 = d.offsetHeight; await new Promise(r => setTimeout(r, 400)); const h2 = d.offsetHeight; $('settings').close(); return h0 < h1 && h1 < h2; })()`);
  await send('Emulation.clearDeviceMetricsOverride'); assert.deepStrictEqual(still, []); assert(det, 'as perguntas de Como usar abrem de uma vez'); ok('todo menu anima ao abrir e fechar');
  // quem vem da 2.7: aparência de fábrica abre no Imersivo; quem escolheu tema, cor ou fonte fica com a escolha
  for (const [o, want] of [[{}, ['immersive', '#ffffff', 'dark', 'inter']], [{ theme: 'light' }, ['glass', '#ff5a1f', 'light', 'inter']], [{ accent: '#3d8bff' }, ['glass', '#3d8bff', 'dark', 'inter']], [{ font: 'syne' }, ['glass', '#ff5a1f', 'dark', 'syne']]]) {
    await ev(`localStorage.setItem('ghm-set', JSON.stringify(${JSON.stringify({ theme: 'dark', accent: '#ff5a1f', font: 'serif', body: 'system', bg: 'plain', animV: 2, lang: 'pt', langAuto: false, ...o })}))`);
    await reload(); assert.deepStrictEqual(await ev('[set.shell, set.accent, set.theme, set.font]'), want);
  }
  ok('a aparência escolhida sobrevive à atualização');
  assert.deepStrictEqual(errors, []); ok('nenhum erro na página');
})().then(() => console.log('e2e: tudo certo'), e => { console.error('e2e FALHOU:', e.message, errors.length ? '\n' + errors.join('\n') : ''); process.exitCode = 1; })
  .finally(async () => {
    ev('window.close()').catch(() => {}); // fecha como a pessoa fecharia (assim o app encerra os próprios ajudantes)
    if (await Promise.race([gone.then(() => false), sleep(8000).then(() => true)])) app.kill();
    ws?.close();
    await sleep(500); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  });
