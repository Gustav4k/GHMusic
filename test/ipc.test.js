// Carrega o main.js de verdade com um Electron de mentira e tenta, canal por canal, o que ele deve recusar.
// Canal novo sem teste de recusa aqui faz a suíte falhar.
const test = require('node:test'), assert = require('node:assert'), Module = require('module');
const fs = require('fs'), path = require('path'), os = require('os'), { pathToFileURL } = require('url');
const root = path.join(__dirname, '..');
const APP = pathToFileURL(path.join(root, 'index.html')).href;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ghm-ipc-'));

const handlers = {}, windows = [], fetched = [], opened = [], spawned = [], edits = [], titleBars = [];
let clip = '', permission, reply = () => ({ ok: false, status: 404, url: '', text: async () => '', headers: new Map() });

class Contents {
  constructor() { this.events = {}; this.sent = []; this.mainFrame = {}; this.session = { setDisplayMediaRequestHandler: () => {} }; }
  on(ev, fn) { this.events[ev] = fn; }
  once() {}
  send(...a) { this.sent.push(a); }
  setWindowOpenHandler(fn) { this.openHandler = fn; }
  getURL() { return APP; }
  paste() { edits.push('paste'); }
  quit() { edits.push('quit'); }
}
class Win {
  constructor() { this.webContents = new Contents(); windows.push(this); }
  static fromWebContents() { return { setTitleBarOverlay: o => titleBars.push(o) }; }
  isDestroyed() { return false; }
  isVisible() { return true; }
  isMinimized() { return false; }
  isFocused() { return false; }
}
for (const m of ['on', 'once', 'loadFile', 'show', 'focus', 'hide', 'restore', 'showInactive', 'setAlwaysOnTop', 'setOpacity', 'setResizable', 'setBounds', 'setAppDetails', 'destroy']) Win.prototype[m] = () => {};

const area = { workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
const electron = {
  app: {
    getPath: () => tmp, getVersion: () => '0.0.0', isPackaged: false, on: () => {}, quit: () => {}, setAppUserModelId: () => {},
    requestSingleInstanceLock: () => true, releaseSingleInstanceLock: () => {}, setAsDefaultProtocolClient: () => {}, whenReady: () => Promise.resolve(),
  },
  BrowserWindow: Win,
  shell: { openExternal: u => opened.push(u), readShortcutLink: () => ({}), writeShortcutLink: () => {} },
  ipcMain: { handle: (n, fn) => handlers[n] = fn, on: (n, fn) => handlers[n] = fn },
  net: { fetch: async (url, opt) => { fetched.push(String(url)); return reply(url, opt); } },
  session: { defaultSession: { webRequest: { onBeforeSendHeaders: () => {} }, setPermissionRequestHandler: fn => permission = fn } },
  Menu: { buildFromTemplate: () => ({}), setApplicationMenu: () => {} },
  clipboard: { readText: async () => clip, clear: () => clip = '' }, // como no Electron: readText é uma promessa
  safeStorage: { isEncryptionAvailable: () => true, encryptString: v => Buffer.from('cofre:' + v), decryptString: b => b.toString().slice(6) },
  webFrameMain: { fromId: () => null },
  screen: { getDisplayMatching: () => area, getPrimaryDisplay: () => area },
};
const child = { spawn: (...a) => { spawned.push(a[0]); return { stdout: { on: () => {} }, on: () => {}, kill: () => {}, unref: () => {} }; }, execFile: (_c, _a, _o, cb) => cb(null, '[]') };
const load = Module._load;
Module._load = function (request, ...rest) { return request === 'electron' ? electron : request === 'child_process' ? child : load.call(this, request, ...rest); };
require('../main.js');

let main, fromPage, strangers;
test.before(async () => {
  await new Promise(r => setImmediate(r));
  main = windows[0].webContents;
  fromPage = { senderFrame: { url: APP }, sender: main };
  // quem NÃO pode usar as funções: outro index.html no disco, um site, a janela do mini player e um quadro sem endereço
  strangers = [pathToFileURL(path.join(tmp, 'index.html')).href, 'https://example.com/index.html', APP.replace('index.html', 'mini.html'), '']
    .map(url => ({ senderFrame: { url }, sender: new Contents() }));
});
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const tested = new Set();
const call = (name, e, ...a) => { tested.add(name); return handlers[name](e, ...a); };
// recusar = lançar erro ou devolver o valor vazio, e nunca sair para a rede nem abrir nada
async function refused(name, e, args, empty) {
  const before = [fetched.length, opened.length, spawned.length];
  let out, threw = false;
  try { out = await call(name, e, ...args); } catch { threw = true; }
  if (!threw) assert.deepStrictEqual(out, empty, `${name} aceitou ${JSON.stringify(args).slice(0, 200)} de ${e.senderFrame?.url}`);
  assert.deepStrictEqual([fetched.length, opened.length, spawned.length], before, `${name} fez algo antes de recusar: ${JSON.stringify(args).slice(0, 200)}`);
}

test('só o index.html do app usa as funções sensíveis', async () => {
  clip = 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M';
  const key = 'k'.repeat(40);
  const calls = [
    ['readClipboard', [], ''], ['clearClipboardIf', [clip], undefined], ['secretGet', ['ytkey'], null], ['secretSet', ['ytkey', 'abc']],
    ['aiPost', ['openai', key, '{}']], ['aiModels', ['openai', key]], ['aiStt', ['openai', key, new Uint8Array(4), 'a.wav', {}]],
    ['openGoogle', ['key'], false], ['update', ['https://github.com/Gustav4k/GHMusic/releases/download/v9.9.9/GHMusic.exe', '9.9.9', 'sha256:' + '0'.repeat(64)]],
    ['getText', ['https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC']], ['ttsAsset', ['ort.wasm']], ['ttsVoice', ['pt_BR-faber-medium']], ['devices', [], null],
  ];
  for (const e of strangers) for (const [name, args, empty] of calls) await refused(name, e, args, empty);
  assert.strictEqual(clip.startsWith('https://open.spotify.com'), true, 'a área de transferência foi apagada por um estranho');
  for (const e of strangers) { call('edit', e, 'paste'); call('openSound', e); call('titleBar', e, true); }
  assert.deepStrictEqual([edits, opened, titleBars], [[], [], []]);
});

test('área de transferência: a página só recebe chave do Google ou link de playlist', async () => {
  for (const secret of ['senha do banco 123', 'sk-proj-' + 'a'.repeat(40), 'ghp_' + 'b'.repeat(36), 'https://example.com/?token=1', 'x'.repeat(5000) + ' soundcloud.com/a']) {
    clip = secret; assert.strictEqual(await call('readClipboard', fromPage), '', 'vazou: ' + secret.slice(0, 30));
  }
  for (const ok of ['AIza' + 'c'.repeat(35), 'https://open.spotify.com/intl-pt/playlist/37i9dQZF1DXcBWIGoYBM5M?si=1', 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M',
    'https://spotify.link/abc123', 'Ouça https://on.soundcloud.com/AbC123', 'https://soundcloud.com/forss/sets/soulhack']) {
    clip = ok; assert.strictEqual(await call('readClipboard', fromPage), ok);
  }
});

test('área de transferência: a chave copiada é apagada depois de salva, e só ela', async () => {
  clip = 'outra coisa'; await call('clearClipboardIf', fromPage, 'AIza-salva'); assert.strictEqual(clip, 'outra coisa');
  clip = 'AIza-salva'; await call('clearClipboardIf', fromPage, 'AIza-salva'); assert.strictEqual(clip, '');
});

test('segredos: nomes e formatos fora da lista são recusados', async () => {
  for (const args of [['senha', 'abc'], ['__proto__', 'abc'], ['ytkey', 'a b'], ['ytkey', 'a'.repeat(301)], ['ytkey', 123]]) await refused('secretSet', fromPage, args);
  assert.strictEqual(fs.existsSync(path.join(tmp, 'secrets.json')), false);
  await refused('secretGet', fromPage, ['../secrets.json'], null);
  await call('secretSet', fromPage, 'ytkey', 'abc123');
  assert.strictEqual(await call('secretGet', fromPage, 'ytkey'), 'abc123');
  assert(!fs.readFileSync(path.join(tmp, 'secrets.json'), 'utf8').includes('abc123'), 'gravou em texto aberto');
});

test('IA: só os provedores da lista, com chave bem formada', async () => {
  const key = 'k'.repeat(40);
  for (const prov of ['evil', '__proto__', 'constructor', 'https://example.com']) {
    await refused('aiPost', fromPage, [prov, key, '{}']); await refused('aiModels', fromPage, [prov, key]); await refused('aiStt', fromPage, [prov, key, new Uint8Array(4), 'a.wav', {}]);
  }
  for (const bad of ['curta', key + '\r\nX-Outro: 1', 'a b'.repeat(20), 42]) { await refused('aiPost', fromPage, ['openai', bad, '{}']); await refused('aiModels', fromPage, ['openai', bad]); }
  await refused('aiPost', fromPage, ['openai', key, { a: 1 }]);
  await refused('aiStt', fromPage, ['openai', key, 'C:/Windows/win.ini', 'a.wav', {}]);
  await refused('aiStt', fromPage, ['openai', key, new Uint8Array(4), '../../a.wav', {}]);
  await refused('aiStt', fromPage, ['gemini', key, new Uint8Array(4), 'a.wav', {}]); // provedor sem transcrição
  await call('aiModels', fromPage, 'openai', key);
  assert.strictEqual(fetched.at(-1), 'https://api.openai.com/v1/models');
});

test('atualização: só o .exe das releases deste repositório', async () => {
  const good = 'https://github.com/Gustav4k/GHMusic/releases/download/v2.7.1/GHMusic.exe', sum = 'sha256:' + 'a'.repeat(64);
  const base = 'https://github.com/Gustav4k/GHMusic/releases/download/';
  for (const url of [base + '../../../../outro/repo/releases/download/v1/x.exe', base + '%2e%2e/%2e%2e/%2E%2E/%2e%2e/outro/repo/x.exe', base + 'v1/..%2F..%2Fx.exe',
    base + '..\\..\\..\\..\\outro\\repo\\x.exe', base + 'v1/x.bat', base + 'v1/x.exe?u=1', 'https://github.com/outro/GHMusic/releases/download/v1/GHMusic.exe',
    'https://github.com.evil.example/Gustav4k/GHMusic/releases/download/v1/GHMusic.exe', 'https://x@github.com/Gustav4k/GHMusic/releases/download/v1/GHMusic.exe',
    good.replace('https:', 'http:'), 'file:///C:/Windows/System32/cmd.exe', 'não é endereço', null]) await refused('update', fromPage, [url, '2.7.1', sum]);
  for (const ver of ['2.7', '../2.7.1', '2.7.1 & calc', '']) await refused('update', fromPage, [good, ver, sum]);
  for (const digest of ['', 'sha256:123', 'md5:' + 'a'.repeat(32), undefined]) await refused('update', fromPage, [good, '2.7.1', digest]);
  for (const ver of ['2.7.1', '2.6.4.1']) { // válidos: passam da conferência e chegam ao download (aqui ele responde 404)
    const n = fetched.length; await assert.rejects(async () => call('update', fromPage, good, ver, sum), /404/); assert.strictEqual(fetched.length, n + 1);
  }
});

test('atualização: cancelar para o download, apaga o arquivo e estranho não cancela', async () => {
  const url = 'https://github.com/Gustav4k/GHMusic/releases/download/v9.9.9/GHMusic.exe', part = path.join(path.dirname(tmp), 'GHMusic-9.9.9.exe.part'), old = reply;
  let signal;
  reply = (_u, opt) => { signal = opt.signal; let n = 0; return { ok: true, status: 200, headers: new Map([['content-length', '100']]), body: { getReader: () => ({
    read: () => n++ ? new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason))) : Promise.resolve({ done: false, value: new Uint8Array(40) }) }) } }; };
  try {
    const before = spawned.length, going = call('update', fromPage, url, '9.9.9', 'sha256:' + 'a'.repeat(64)); going.catch(() => {});
    for (let i = 0; i < 400 && !fs.existsSync(part); i++) await new Promise(r => setTimeout(r, 5));
    assert(fs.existsSync(part), 'o download não começou');
    for (const e of strangers) call('updateCancel', e);
    assert.strictEqual(signal.aborted, false, 'um estranho cancelou a atualização');
    call('updateCancel', fromPage);
    await assert.rejects(going); assert.strictEqual(fs.existsSync(part), false, 'sobrou arquivo pela metade'); assert.strictEqual(spawned.length, before);
  } finally { reply = old; }
});

test('getText: só as páginas da lista, sem travessia', async () => {
  for (const url of ['https://example.com/', 'http://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC', 'file:///C:/Windows/win.ini', 'https://localhost/',
    'https://soundcloud.com/../x/y', 'https://genius.com/../../etc-lyrics', 'https://open.spotify.com.evil.example/embed/track/4uLU6hMCjMI75M1A2tKUQC',
    ['https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC']]) await refused('getText', fromPage, [url]);
  const list = 'https://spclient.wg.spotify.com/playlist/v2/playlist/37i9dQZF1DXcBWIGoYBM5M';
  for (const token of [undefined, 'curto', 'x'.repeat(30) + '\r\nCookie: a']) await refused('getText', fromPage, [list, token]);
});

test('arquivos de voz: só os nomes fixos', async () => {
  for (const name of ['../main.js', '..\\package.json', 'C:/Windows/win.ini', 'x.wasm']) await refused('ttsAsset', fromPage, [name]);
  for (const key of ['../x', '__proto__', 'constructor']) await refused('ttsVoice', fromPage, [key]);
});

test('Google e edição: só os destinos e comandos fixos', async () => {
  for (const which of ['https://example.com', '__proto__', '']) await refused('openGoogle', fromPage, [which], false);
  call('edit', fromPage, 'quit'); assert.deepStrictEqual(edits, []);
  call('edit', fromPage, 'paste'); assert.deepStrictEqual(edits, ['paste']);
});

test('mini player: cada janela só manda o que é dela', () => {
  const other = { sender: new Contents() };
  call('mini', other, { has: true, playing: true }, 'always'); call('miniToggle', other); call('miniPos', other, 1, 2);
  assert.strictEqual(windows.length, 1, 'um estranho abriu o mini player');
  call('mini', fromPage, { has: true, playing: true, art: 'file:///C:/x.png', hot: 'red;}' }, 'always');
  const mini = windows[1].webContents, fromMini = { sender: mini };
  for (const e of [fromPage, other]) { call('miniCmd', e, 'play'); call('miniPanel', e, true); call('miniPref', e, 'op', .7); call('miniMove', e, 9, 9); call('miniMoved', e); }
  call('miniCmd', fromMini, 'quit'); call('miniPref', fromMini, '__proto__', 1); call('miniPref', fromMini, 'shape', 'gigante'); call('miniMove', fromMini, NaN, 1);
  assert.deepStrictEqual(main.sent.filter(m => m[0] === 'miniCmd'), []);
  call('miniCmd', fromMini, 'play');
  assert.deepStrictEqual(main.sent.filter(m => m[0] === 'miniCmd'), [['miniCmd', 'play']]);
  assert.strictEqual(fs.existsSync(path.join(tmp, 'mini.json')), false);
});

test('navegação: a janela não sai do próprio app', () => {
  const go = url => { let blocked = false; main.events['will-navigate']({ preventDefault: () => blocked = true }, url); return blocked; };
  for (const url of [pathToFileURL(path.join(tmp, 'index.html')).href, 'file:///C:/Users/x/Music/a.mp3', 'file://servidor/pasta/index.html', 'ms-settings:sound']) assert(go(url), 'deixou navegar para ' + url);
  assert(!go(APP + '?x=1#y'), 'bloqueou o próprio app');
  const n = opened.length; assert(go('https://example.com/')); assert.strictEqual(opened[n], 'https://example.com/');
  assert.deepStrictEqual(main.openHandler({ url: 'file:///C:/Windows/System32/calc.exe' }), { action: 'deny' });
  assert.strictEqual(opened.length, n + 1);
});

test('permissões: só o que o app usa, e só para a página dele', () => {
  assert(permission, 'sem controle de permissões: o Electron libera tudo');
  const ask = (perm, wc = main, isMainFrame = true) => { let out; permission(wc, perm, v => out = v, { isMainFrame, requestingUrl: APP }); return out; };
  for (const perm of ['media', 'display-capture', 'clipboard-sanitized-write', 'screen-wake-lock', 'fullscreen']) assert.strictEqual(ask(perm), true, perm);
  for (const perm of ['geolocation', 'notifications', 'midiSysex', 'openExternal', 'hid', 'serial', 'clipboard-read']) assert.strictEqual(ask(perm), false, perm);
  for (const perm of ['media', 'geolocation', 'openExternal']) { assert.strictEqual(ask(perm, main, false), false, 'quadro: ' + perm); assert.strictEqual(ask(perm, new Contents()), false, 'outra janela: ' + perm); }
  assert.strictEqual(ask('fullscreen', main, false), true);
});

test('todo canal do preload existe e tem teste de recusa', () => {
  const asked = f => [...fs.readFileSync(path.join(root, f), 'utf8').matchAll(/ipcRenderer\.(?:invoke|send)\('(\w+)'/g)].map(m => m[1]);
  const channels = Object.keys(handlers).sort();
  assert.deepStrictEqual([...new Set([...asked('preload.js'), ...asked('mini-preload.js')])].sort(), channels);
  assert.deepStrictEqual(channels.filter(c => !tested.has(c)), []);
});
