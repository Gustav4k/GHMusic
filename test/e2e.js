// npm run e2e — sobe o app de verdade (perfil temporário, mudo) e confere os fluxos que não podem quebrar.
// Sem dependência nova: fala com o app pelo protocolo de depuração do próprio Chromium.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
require('../build-app.js');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ghm-test-')), port = 9200 + Math.floor(Math.random() * 700);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const app = spawn(require('electron'), ['.', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--mute-audio',
  '--autoplay-policy=no-user-gesture-required', '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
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
  await ev(`$('introskip').click()`); await reload(); await sleep(1500);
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
