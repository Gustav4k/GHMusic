const { app, BrowserWindow, shell, ipcMain, net, session, Menu, clipboard, safeStorage, webFrameMain } = require('electron');
const path = require('path');

// Só a página do próprio app (o index.html desta instalação, não qualquer um do disco) usa as funções sensíveis.
const APP_PAGE = path.join(__dirname, 'index.html').toLowerCase();
function isAppUrl(u) {
  try { const x = new URL(u); return x.protocol === 'file:' && !x.host && path.resolve(require('url').fileURLToPath(x)).toLowerCase() === APP_PAGE; } catch { return false; }
}
const fromApp = e => isAppUrl(e.senderFrame?.url);
// A página só lê da área de transferência o que ela sabe usar: chave do Google ou link de playlist. O resto fica de fora.
const PASTEABLE = /^AIza[A-Za-z0-9_-]{30,50}$|(spotify(\.com|\.link|\.app\.link)\/|spotify:|soundcloud\.com\/)/i;
ipcMain.handle('readClipboard', async e => {
  const t = fromApp(e) ? (await clipboard.readText()).trim() : '';
  return t.length <= 2000 && PASTEABLE.test(t) ? t : '';
});
// Depois de salvar a chave, tira ela da área de transferência (só se ainda for a mesma)
ipcMain.handle('clearClipboardIf', async (e, v) => { if (fromApp(e) && typeof v === 'string' && v && await clipboard.readText() === v) clipboard.clear(); });

// ---------- Chaves dos usuários (YouTube e Claude) guardadas com a proteção do Windows (DPAPI) ----------
// Ficam criptografadas no disco, presas a este usuário do Windows; a página nunca grava a chave em texto aberto.
const SECRETS = new Set(['ytkey', 'djkey', 'synckey', 'auddkey']);
const secFile = () => path.join(app.getPath('userData'), 'secrets.json');
const secRead = () => { try { return JSON.parse(require('fs').readFileSync(secFile(), 'utf8')); } catch { return {}; } };
ipcMain.handle('secretGet', (e, name) => {
  if (!fromApp(e) || !SECRETS.has(name) || !safeStorage.isEncryptionAvailable()) return null;
  const v = secRead()[name]; if (!v) return '';
  try { return safeStorage.decryptString(Buffer.from(v, 'base64')); } catch { return ''; }
});
ipcMain.handle('secretSet', (e, name, value) => {
  if (!fromApp(e) || !SECRETS.has(name) || typeof value !== 'string' || value.length > 300 || !/^[A-Za-z0-9_-]*$/.test(value)) throw new Error('não permitido');
  if (!safeStorage.isEncryptionAvailable()) throw new Error('sem criptografia');
  const all = secRead(); if (value) all[name] = safeStorage.encryptString(value).toString('base64'); else delete all[name];
  require('fs').writeFileSync(secFile(), JSON.stringify(all));
  return true;
});

// ---------- IA do usuário (DJ e tradução): só estes endereços, sempre com a chave do próprio usuário ----------
const AI_URLS = {
  openai: 'https://api.openai.com/v1/chat/completions', gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions', openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/chat/completions', xai: 'https://api.x.ai/v1/chat/completions', mistral: 'https://api.mistral.ai/v1/chat/completions',
  nvidia: 'https://integrate.api.nvidia.com/v1/chat/completions', together: 'https://api.together.xyz/v1/chat/completions',
  fireworks: 'https://api.fireworks.ai/inference/v1/chat/completions', perplexity: 'https://api.perplexity.ai/chat/completions',
  cerebras: 'https://api.cerebras.ai/v1/chat/completions', cohere: 'https://api.cohere.ai/compatibility/v1/chat/completions',
  huggingface: 'https://router.huggingface.co/v1/chat/completions', qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
  moonshot: 'https://api.moonshot.ai/v1/chat/completions', sambanova: 'https://api.sambanova.ai/v1/chat/completions',
};
// transcrição (a IA ouve o áudio e devolve a letra com os tempos): só estes endereços
const STT_URLS = {
  openai: 'https://api.openai.com/v1/audio/transcriptions', groq: 'https://api.groq.com/openai/v1/audio/transcriptions',
  mistral: 'https://api.mistral.ai/v1/audio/transcriptions', together: 'https://api.together.xyz/v1/audio/transcriptions',
  fireworks: 'https://audio-prod.api.fireworks.ai/v1/audio/transcriptions',
};
const KEY_RE = /^[A-Za-z0-9_.-]{20,400}$/;
ipcMain.handle('aiPost', async (e, prov, key, body) => {
  if (!fromApp(e) || !Object.hasOwn(AI_URLS, prov) || typeof key !== 'string' || !KEY_RE.test(key) || typeof body !== 'string' || body.length > 30e6) throw new Error('não permitido'); // 30 MB: áudio no chat
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 180000);
  try {
    const r = await net.fetch(AI_URLS[prov], { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body });
    return { status: r.status, text: (await r.text()).slice(0, 2000000) };
  } finally { clearTimeout(t); }
});
ipcMain.handle('aiModels', async (e, prov, key) => { // lista de modelos (para trocar um modelo aposentado), nos mesmos endereços
  if (!fromApp(e) || !Object.hasOwn(AI_URLS, prov) || typeof key !== 'string' || !KEY_RE.test(key)) throw new Error('não permitido');
  const r = await net.fetch(AI_URLS[prov].replace(/\/chat\/completions$/, '/models'), { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(20000) });
  return r.ok ? (await r.text()).slice(0, 3000000) : '';
});
ipcMain.handle('aiStt', async (e, prov, key, bytes, name, fields) => {
  if (!fromApp(e) || !Object.hasOwn(STT_URLS, prov) || typeof key !== 'string' || !KEY_RE.test(key) || !(bytes instanceof Uint8Array) || bytes.length > 25e6
    || typeof name !== 'string' || !/^[\w.-]{1,40}$/.test(name) || !fields || typeof fields !== 'object') throw new Error('não permitido');
  const fd = new FormData();
  fd.append('file', new Blob([bytes]), name);
  for (const [k, v] of Object.entries(fields)) if (/^[\w\[\]]{1,40}$/.test(k) && typeof v === 'string' && v.length < 200) fd.append(k, v);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 180000);
  try {
    const r = await net.fetch(STT_URLS[prov], { method: 'POST', signal: ctl.signal, headers: { Authorization: 'Bearer ' + key }, body: fd });
    return { status: r.status, text: (await r.text()).slice(0, 2000000) };
  } finally { clearTimeout(t); }
});

// ---------- Criar a chave do YouTube ----------
// O Google recusa login em janelas embutidas em apps ("esse navegador ou app pode não ser seguro"), então as duas páginas
// fixas abaixo abrem no navegador padrão da pessoa. O app só lê a chave quando ela é copiada (ou colada no campo).
const GOOGLE_PAGES = { enable: 'https://console.cloud.google.com/flows/enableapi?apiid=youtube.googleapis.com', key: 'https://console.cloud.google.com/apis/credentials' };
ipcMain.handle('openGoogle', (e, which) => {
  if (!fromApp(e) || !Object.hasOwn(GOOGLE_PAGES, which)) return false;
  shell.openExternal(GOOGLE_PAGES[which]);
  return true;
});
// Atualização: baixa o .exe novo do GitHub ao lado do app, abre e fecha o atual (o .exe em uso não pode ser sobrescrito).
const UPDATE_REPO = require('./package.json').updateRepo || '';
// O endereço é conferido depois de resolvido: um ".." (mesmo escrito como %2e%2e) sairia deste repositório.
const UPDATE_PATH = new RegExp(`^/${UPDATE_REPO}/releases/download/[\\w.-]+/[\\w.-]+\\.exe$`);
function updateUrl(u) {
  try { const x = new URL(u); return x.origin === 'https://github.com' && !x.username && !x.search && UPDATE_PATH.test(x.pathname) ? x.href : ''; } catch { return ''; }
}
// O GitHub publica a impressão digital (SHA-256) de cada arquivo: o .exe baixado só é usado se bater com ela.
let updating = null; // download em andamento
ipcMain.on('updateCancel', e => { if (fromApp(e)) updating?.abort(); });
ipcMain.handle('update', async (e, url, ver, digest) => {
  const safe = fromApp(e) && UPDATE_REPO && typeof url === 'string' ? updateUrl(url) : '';
  if (!safe || !/^\d+(\.\d+){2,3}$/.test(ver) || !/^sha256:[0-9a-f]{64}$/.test(digest || '')) throw new Error('endereço de atualização não permitido');
  const hash = require('crypto').createHash('sha256');
  const fs = require('fs'), { spawn } = require('child_process');
  // portátil: ao lado do .exe aberto; instalado: numa pasta de downloads que o app limpa depois
  const dir = isInstalled() ? path.join(INSTALL_ROOT, 'updates') : path.dirname(process.env.PORTABLE_EXECUTABLE_FILE || app.getPath('exe'));
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `GHMusic-${ver}.exe`), tmp = dest + '.part';
  const stop = updating = new AbortController(), r = await net.fetch(safe, { signal: stop.signal });
  if (!r.ok) throw new Error(String(r.status));
  const total = +r.headers.get('content-length') || 0, out = fs.createWriteStream(tmp), reader = r.body.getReader();
  let got = 0, last = -1;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      stop.signal.throwIfAborted();
      if (done) break;
      out.write(Buffer.from(value)); hash.update(value); got += value.length;
      const p = total ? Math.floor(got / total * 100) : 0;
      if (p !== last) { last = p; e.sender.send('updProgress', p); }
    }
  } catch (err) { await new Promise(res => out.once('close', res).destroy()); fs.rmSync(tmp, { force: true }); throw err; } // cancelado ou sem rede: não deixa arquivo pela metade
  await new Promise((res, rej) => out.end(err => err ? rej(err) : res()));
  if (total && got !== total) { fs.rmSync(tmp, { force: true }); throw new Error('download incompleto'); }
  if ('sha256:' + hash.digest('hex') !== digest) { fs.rmSync(tmp, { force: true }); throw new Error('arquivo não confere com o publicado'); }
  fs.renameSync(tmp, dest);
  // O .exe em uso fica travado: um script espera o app fechar, põe a versão nova no lugar do .exe antigo
  // (atalhos continuam valendo, sem arquivos acumulando) e abre o app de novo.
  const old = process.env.PORTABLE_EXECUTABLE_FILE;
  if (old && fs.existsSync(old)) {
    const q = s => s.replace(/%/g, '%%');
    const cmd = path.join(app.getPath('temp'), 'ghmusic-update.cmd');
    fs.writeFileSync(cmd, ['@echo off', 'chcp 65001 >nul', 'set n=0', ':w', 'timeout /t 1 /nobreak >nul',
      `move /y "${q(dest)}" "${q(old)}" >nul 2>&1 && goto ok`, 'set /a n+=1', 'if %n% lss 60 goto w',
      `start "" "${q(dest)}"`, 'goto end', ':ok', 'ie4uinit.exe -show >nul 2>&1', `start "" "${q(old)}"`, ':end', '(goto) 2>nul & del "%~f0"'].join('\r\n'));
    spawn('cmd.exe', ['/c', cmd], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } else { app.releaseSingleInstanceLock(); spawn(dest, [], { detached: true, stdio: 'ignore' }).unref(); }
  setTimeout(() => app.quit(), 800);
  return dest;
});

// Outro app começou a tocar (YouTube, TikTok, live no navegador, Spotify…): o Windows lista as sessões de mídia
// de cada app. Um PowerShell leve vigia essa lista e avisa a página, que encerra a música aos poucos.
const MEDIA_WATCH = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
$T = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$t = $asTask.MakeGenericMethod($T).Invoke($null, @($T::RequestAsync())); $t.Wait(-1) | Out-Null; $m = $t.Result
$last = '#'
while ($true) {
  $p = @($m.GetSessions() | ? { "$($_.GetPlaybackInfo().PlaybackStatus)" -eq 'Playing' } | % { $_.SourceAppUserModelId }) | Sort-Object
  $s = $p -join '|'
  if ($s -ne $last) { [Console]::Out.WriteLine($s); [Console]::Out.Flush(); $last = $s }
  Start-Sleep -Milliseconds 700
}`;
const OWN_MEDIA = /ghmusic|electron/i;
function watchOtherMedia(win) {
  if (process.platform !== 'win32') return;
  const { spawn } = require('child_process');
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(MEDIA_WATCH, 'utf16le').toString('base64')], { windowsHide: true });
  let prev = null, buf = '';
  p.stdout.on('data', d => {
    buf += d;
    for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) {
      const now = new Set(buf.slice(0, i).trim().split('|').filter(id => id && !OWN_MEDIA.test(id)));
      const added = prev ? [...now].filter(id => !prev.has(id)) : [];
      prev = now;
      // só avisa se continuar tocando 1,5 s depois: som de notificação ou prévia que passa não pausa a música
      if (added.length) setTimeout(() => { if (added.some(id => prev.has(id)) && !win.isDestroyed()) win.webContents.send('otherMedia'); }, 1500);
    }
  });
  p.on('error', () => {});
  app.on('before-quit', () => p.kill());
}
// Botões de minimizar/maximizar/fechar desenhados sobre o app: fundo transparente, cor do símbolo conforme o tema.
ipcMain.on('titleBar', (e, light) => fromApp(e) && BrowserWindow.fromWebContents(e.sender)?.setTitleBarOverlay({ color: '#00000000', symbolColor: light ? '#0b0b0b' : '#ffffff', height: 40 }));

// Lê páginas públicas do Spotify sem CORS: embed e links curtos do celular (spotify.link). Só esses, para não virar proxy aberto.
// spclient: lista completa de músicas de uma playlist (o embed só traz 100), com o token anônimo que o próprio embed fornece.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
ipcMain.handle('getText', async (_e, url, token) => {
  if (!fromApp(_e) || typeof url !== 'string') throw new Error('não permitido');
  const list = /^https:\/\/spclient\.wg\.spotify\.com\/(playlist\/v2\/playlist\/[A-Za-z0-9]{22}(\?from=\d+&length=\d+)?|metadata\/4\/track\/[0-9a-f]{32}\?market=from_token)$/.test(url);
  // music.163.com (NetEase): letras com tempo quando a LRCLIB não tem.
  const lyr = /^https:\/\/music\.163\.com\/api\/(search\/get\?s=[^&\s]{1,300}&type=1&limit=\d{1,2}|cloudsearch\/pc\?s=[^&\s]{1,300}&type=1006&limit=\d{1,2}|song\/lyric\?id=\d{1,20}&lv=1)$/.test(url);
  // Kugou (letras com tempo) e Genius (texto): só busca e página de letra.
  const lyr2 = /^https:\/\/lyrics\.kugou\.com\/(search\?ver=1&man=yes&client=pc&keyword=[^&\s]{1,300}&duration=\d{1,9}&hash=|download\?ver=1&client=pc&id=\d{1,20}&accesskey=[0-9A-Fa-f]{1,64}&fmt=lrc&charset=utf8)$/.test(url)
    || /^https:\/\/genius\.com\/(api\/search\/song\?q=[^&\s]{1,300}&per_page=\d{1,2}|[A-Za-z0-9-]{1,200}-lyrics)$/.test(url)
    // Deezer (DJ): busca, artistas parecidos, rádio e sucessos de um artista, dados de uma música.
    || /^https:\/\/api\.deezer\.com\/(search(\/artist)?\?q=[^&\s]{1,300}&limit=\d{1,2}|artist\/\d{1,15}\/(related|top|radio)\?limit=\d{1,2}|track\/\d{1,15})$/.test(url)
    // SoundCloud: página pública de música/álbum, link curto do app, arquivos do site (chave pública) e dados de músicas por ID.
    || /^https:\/\/(soundcloud\.com\/[A-Za-z0-9_-]{1,100}\/(sets\/)?[A-Za-z0-9_-]{1,200}|soundcloud\.com\/discover|on\.soundcloud\.com\/[A-Za-z0-9]{1,40}|a-v2\.sndcdn\.com\/assets\/[0-9a-z-]{1,60}\.js|api-v2\.soundcloud\.com\/tracks\?ids=\d{1,15}(,\d{1,15}){0,49}&client_id=[A-Za-z0-9]{16,64})$/.test(url);
  if (!list && !lyr && !lyr2 && !/^https:\/\/(open\.spotify\.com\/embed\/(playlist|track)\/[A-Za-z0-9]{22}|spotify\.link\/[A-Za-z0-9]+|spotify\.app\.link\/[A-Za-z0-9?=&_-]+)$/.test(url)) throw new Error('URL não permitida');
  if (list && !/^[A-Za-z0-9_-]{20,400}$/.test(token || '')) throw new Error('token inválido');
  const opt = list ? { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } } : lyr2 ? { headers: { 'User-Agent': UA } } : {};
  const r = await net.fetch(url, { ...opt, signal: AbortSignal.timeout(20000) }); // rede parada não deixa a tela esperando para sempre
  if (!r.ok) throw new Error(String(r.status));
  return r.url + '\n' + await r.text(); // a URL final (depois de redirecionar) também pode ter o ID
});

// ---------- Voz neural do DJ (Piper, roda no próprio PC) ----------
// O código (WASM) vem dentro do app, na pasta tts/. Só o modelo de voz (dados) é baixado, uma vez,
// do repositório oficial do Piper, e conferido pelo MD5 publicado antes de ser usado.
const TTS_FILES = new Set(['ort.wasm', 'piper_phonemize.wasm', 'piper_phonemize.data']);
ipcMain.handle('ttsAsset', (_e, name) => {
  if (!fromApp(_e) || !TTS_FILES.has(name)) throw new Error('arquivo não permitido');
  return require('fs').promises.readFile(path.join(__dirname, 'tts', name));
});
const VOICES = {
  'pt_BR-faber-medium': ['pt/pt_BR/faber/medium/', 'e0724a2f07965f6523d2a1e96b488a4c', 'a1258e1e113c47d9a1486a9bef1daab4'],
  'en_US-ryan-medium': ['en/en_US/ryan/medium/', '8f06d3aff8ded5a7f13f907e6bec32ac', 'f173a2b5202b3e4128ccc3ed8195306c'],
  'es_MX-ald-medium': ['es/es_MX/ald/medium/', '86374058e59b41ac3b7fe4181e1daad6', '31c5463bf001d6e69bf57fc5916c0908'],
};
const VOICE_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/';
const voiceJobs = new Map();
async function voiceFile(e, key, ext, md5) {
  const fs = require('fs'), crypto = require('crypto');
  const dir = path.join(app.getPath('userData'), 'voices'), file = path.join(dir, key + ext);
  const ok = buf => crypto.createHash('md5').update(buf).digest('hex') === md5;
  try { const b = await fs.promises.readFile(file); if (ok(b)) return b; } catch {}
  const r = await net.fetch(VOICE_BASE + VOICES[key][0] + key + ext);
  if (!r.ok) throw new Error(String(r.status));
  const total = +r.headers.get('content-length') || 0, parts = [], reader = r.body.getReader();
  let got = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    parts.push(value); got += value.length;
    if (total > 1e6 && got - last > 1e6) { last = got; e.sender.send('ttsProgress', Math.round(got / total * 100)); }
  }
  const buf = Buffer.concat(parts);
  if (!ok(buf)) throw new Error('arquivo de voz corrompido'); // não confere com o publicado: descarta
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(file, buf);
  return buf;
}
ipcMain.handle('ttsVoice', async (e, key) => {
  if (!fromApp(e) || !Object.hasOwn(VOICES, key)) throw new Error('voz desconhecida');
  if (!voiceJobs.has(key)) voiceJobs.set(key, (async () => ({
    config: (await voiceFile(e, key, '.onnx.json', VOICES[key][2])).toString('utf8'),
    model: await voiceFile(e, key, '.onnx', VOICES[key][1]),
  }))().finally(() => voiceJobs.delete(key)));
  return voiceJobs.get(key);
});

app.setAppUserModelId('io.github.ghmusic');
app.commandLine?.appendSwitch('js-flags', '--optimize-for-size'); // o motor de JavaScript guarda menos memória (de 50 a 90 MB a menos)
// ---------- Links do GHMusic (ghmusic://open?d=…) ----------
// Um GHMusic só: clicar num link com o app aberto entrega o link para a janela que já existe.
const LINK_RE = /^ghmusic:\/\/open\/?\?d=(z\.)?[A-Za-z0-9_-]{4,20000}$/;
const linkIn = argv => (argv || []).find(a => typeof a === 'string' && LINK_RE.test(a));
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
let mainWin = null, firstLink = linkIn(process.argv);
app.on('second-instance', (_e, argv) => {
  if (!mainWin || mainWin.isDestroyed()) return;
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show(); mainWin.focus();
  const u = linkIn(argv); if (u) mainWin.webContents.send('openLink', u);
});
function registerLinks() { // o Windows passa a abrir links ghmusic:// com este GHMusic (a cópia instalada, se houver)
  if (process.platform !== 'win32' || !app.isPackaged) return;
  try { app.setAsDefaultProtocolClient('ghmusic', launchExe(), []); } catch {}
}
// Acelerada/desacelerada no YouTube: esticar o áudio para manter o tom é o que deixa algumas músicas "borbulhando".
// Com o tom acompanhando a velocidade (como nos arquivos) o som fica limpo; em 1× não muda nada. Texto fixo.
// Mesma ideia no SoundCloud: o player deles não tem velocidade, então o gancho muda o áudio de dentro dele. Só aceita pedido da página do app.
// E mantém a velocidade: o player pode trocar o áudio por dentro (outra faixa, outra qualidade, segundo plano) e voltar a 1×. Anúncio fica em 1×.
const RATE_JS = "(() => { if (window.__ghmRate) return; window.__ghmRate = 1; let rate = 0; const seen = new Set(); const fix = a => { a.preservesPitch = false; if (rate && a.playbackRate !== rate && !document.querySelector('.ad-showing')) a.playbackRate = rate; }; const watch = a => { if (!seen.has(a)) { seen.add(a); for (const n of ['ratechange', 'loadeddata', 'playing', 'timeupdate']) a.addEventListener(n, () => fix(a)); } fix(a); }; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { watch(this); return play.apply(this, arguments); }; const scan = () => document.querySelectorAll('video, audio').forEach(watch); scan(); document.addEventListener('play', e => watch(e.target), true); addEventListener('message', e => { if (e.source !== parent) return; try { const m = JSON.parse(e.data); if (m.ghmRate >= .25 && m.ghmRate <= 4) { rate = +m.ghmRate; scan(); seen.forEach(fix); } } catch {} }); parent.postMessage(JSON.stringify({ ghmHook: 1 }), '*'); })()";
app.whenReady().then(() => {
  if (!gotLock) return;
  // Menu (escondido) com Editar: garante Ctrl+C / Ctrl+V / Ctrl+A nos campos.
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'editMenu', label: 'GHMusic' }]));
  // O player do YouTube recusa páginas sem Referer (file://, erro 153): identifica o app com um endereço próprio.
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube.com/*'] }, (d, cb) => {
    if (!d.requestHeaders.Referer) d.requestHeaders.Referer = 'https://ghmusic.app/';
    cb({ requestHeaders: d.requestHeaders });
  });
  const bg = !!process.env.GHM_BG; // testes automáticos: janela fora da tela, invisível e sem foco, para não atrapalhar quem usa o PC
  const win = new BrowserWindow({
    ...(bg && { x: -5000, y: -5000, opacity: 0, skipTaskbar: true }),
    width: 1280, height: 820, minWidth: 380, minHeight: 500,
    title: 'GHMusic', icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#0b0b0b', autoHideMenuBar: true, show: false, // aparece já desenhada (sem a tela preta)
    // Sem a barra de título branca do Windows: o próprio app vira a barra (arrastável) e os botões ficam por cima.
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: 40 },
    // backgroundThrottling: false mantém a música tocando com a janela minimizada.
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    // "Baixar" abre a janela Salvar como; outros links abrem no navegador.
    if (/^https:\/\/api\.audius\.co\/v1\/tracks\/[^/]+\/download\?/.test(url)) win.webContents.downloadURL(url);
    else if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Sincronia automática da letra: enquanto a música do app toca, ele "ouve" o som que sai do PC para achar quando a voz
  // entra e acertar o tempo da letra. Só a página principal do app pode pedir. A imagem pedida é a da própria janela
  // (descartada na hora), nunca a tela. Nada é gravado nem enviado: a análise é feita na memória, ao vivo.
  // (A captura só da janela silenciaria o som do app nesta versão do Electron; por isso o som de saída, que não silencia nada.)
  win.webContents.session.setDisplayMediaRequestHandler((req, cb) => {
    const main = win.webContents.mainFrame;
    if (req.frame !== main || !req.audioRequested) return cb(null);
    cb({ video: main, audio: 'loopback' });
  });
  win.webContents.on('did-frame-finish-load', (ev, isMain, pid, rid) => {
    const f = !isMain && webFrameMain.fromId(pid, rid);
    if (f && /^https:\/\/(www\.youtube|w\.soundcloud)\.com\//.test(f.url)) f.executeJavaScript(RATE_JS).catch(() => {});
  });
  const reveal = () => bg ? win.showInactive() : win.show();
  win.once('ready-to-show', reveal);
  setTimeout(() => { if (!win.isDestroyed() && !win.isVisible()) reveal(); }, 4000);
  win.webContents.on('will-navigate', (ev, u) => { if (!isAppUrl(u)) { ev.preventDefault(); if (/^https:\/\//.test(u)) shell.openExternal(u); } });
  // Sem isto o Electron libera qualquer permissão. A página do app usa microfone, captura do próprio som, copiar, manter a tela ligada e tela cheia;
  // os quadros do YouTube e do SoundCloud só podem tela cheia.
  const PERMS = new Set(['media', 'display-capture', 'clipboard-sanitized-write', 'screen-wake-lock', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb(wc === win.webContents && (d.isMainFrame ? PERMS.has(perm) : perm === 'fullscreen')));
  mainWin = win;
  win.webContents.once('did-finish-load', () => { if (firstLink) { win.webContents.send('openLink', firstLink); firstLink = null; } });
  win.loadFile('index.html');
  refreshIcon(win);
  selfInstall(win);
  registerLinks();
  if (!bg) watchOtherMedia(win); // o teste não para quando a pessoa ouve música
  if (!bg) setupMini(win); // o mini player fica sempre por cima
});

// ---------- Dispositivos: nome do computador e Bluetooth conectado ----------
// Consulta fixa ao Windows (nada que venha da página entra no comando). Só aparelhos de áudio conectados agora.
const BT_PS = `$ErrorActionPreference='SilentlyContinue'
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$eps=@((Get-PnpDevice -Class AudioEndpoint -PresentOnly).FriendlyName)
$r=@(Get-PnpDevice -Class Bluetooth -PresentOnly | Where-Object { $_.InstanceId -like 'BTHENUM\\DEV_*' -or $_.InstanceId -like 'BTHLE\\DEV_*' } | ForEach-Object {
  if (-not (Get-PnpDeviceProperty -InstanceId $_.InstanceId -KeyName '{83DA6326-97A6-4088-9453-A1923F573B29} 15').Data) { return }
  $n=[string]$_.FriendlyName
  $mac=$_.InstanceId -replace '.*DEV_([0-9A-F]{12}).*','$1'
  $cod=[int](Get-ItemProperty ('HKLM:\\SYSTEM\\CurrentControlSet\\Services\\BTHPORT\\Parameters\\Devices\\'+$mac)).COD
  if ((($cod -shr 8) -band 31) -eq 4 -or ($eps | Where-Object { $_.Contains($n) })) { @{ name=$n; cod=$cod } }
})
ConvertTo-Json -InputObject $r -Compress`;
let btRun = null;
function btQuery() {
  if (process.platform !== 'win32') return Promise.resolve([]);
  return btRun ||= new Promise(res => require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', BT_PS], { windowsHide: true, timeout: 15000 }, (err, out) => {
    let list = [];
    try { list = [].concat(JSON.parse(out.trim() || '[]')); } catch {}
    res(list.filter(b => b && typeof b.name === 'string').slice(0, 8));
  })).finally(() => { btRun = null; });
}
ipcMain.handle('devices', e => fromApp(e) ? btQuery().then(bt => ({ name: require('os').hostname(), bt })) : null);
// menu do botão direito é desenhado pela página; aqui só os quatro comandos de edição
ipcMain.on('edit', (e, a) => { if (fromApp(e) && ['cut', 'copy', 'paste', 'selectAll'].includes(a)) e.sender[a](); });
ipcMain.on('openSound', e => { if (fromApp(e)) shell.openExternal('ms-settings:sound'); });

// ---------- Mini player flutuante ----------
// Janela pequena, sempre por cima, que não rouba o foco. Só aparece depois que uma música tocou nesta abertura do app,
// e (no modo padrão) só quando a janela principal não está na frente. Dá para arrastar; o lugar fica salvo.
function setupMini(win) {
  const { screen } = require('electron'), fs = require('fs');
  const posFile = path.join(app.getPath('userData'), 'mini.json');
  // o que a pessoa escolheu no botão de personalizar (fica salvo junto com o lugar do player)
  const SIZES = { bar: [400, 76], pill: [400, 76], card: [220, 300], compact: [290, 52] };
  const OPTS = { shape: Object.keys(SIZES), bg: ['app', 'dark', 'light', 'accent'], op: [1, .85, .7], prog: [true, false], fav: [true, false] };
  const PANEL = { w: 268, h: 316 };
  const prefs = { shape: 'bar', bg: 'app', op: 1, prog: true, fav: true };
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(posFile, 'utf8')) || {}; } catch {}
  for (const [k, allowed] of Object.entries(OPTS)) if (allowed.includes(saved[k])) prefs[k] = saved[k];
  const size = () => { const [w, h] = SIZES[prefs.shape]; return [w, !prefs.prog && prefs.shape !== 'compact' ? h - 20 : h]; };
  // anchor: canto do player na tela. Com o painel aberto a janela cresce em volta, sem o player sair do lugar.
  let anchor = null, panel = { open: false, above: true, right: false };
  let mini = null, ready = false, st = null, mode = 'bg', armed = false, closed = false, pinned = false, shown = null, time = [0, 0];
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const clean = s => ({ // o estado vem da página: só passa o que o mini usa, com tamanho e formato conferidos
    has: !!s?.has, playing: !!s?.playing, fav: !!s?.fav, canFav: !!s?.canFav, light: !!s?.light,
    title: str(s?.title, 300), artist: str(s?.artist, 300), idle: str(s?.idle, 80), open: str(s?.open, 80),
    hot: /^#[0-9a-f]{6}$/i.test(s?.hot || '') ? s.hot : '#ff5a1f',
    menu: Object.fromEntries(['custom', 'title', 'shape', 'bar', 'pill', 'card', 'compact', 'bg', 'app', 'dark', 'light', 'accent', 'opacity', 'prog', 'fav', 'aPrev', 'aNext', 'aPlay', 'aPause', 'aFav', 'aClose'].map(k => [k, str(s?.menu?.[k], 60)])),
    theme: Object.fromEntries([ // só cores e nomes de fonte (o painel do mini usa as mesmas do app)
      ...['card', 'paper', 'ink', 'dim', 'line', 'hot', 'onhot'].map(k => [k, /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d.,%\s/]+\))$/i.test(s?.theme?.[k] || '') ? s.theme[k] : '']),
      ...['serif', 'sans'].map(k => [k, /^[\w\s'",-]{1,160}$/.test(s?.theme?.[k] || '') ? s.theme[k] : '']),
      ['sharp', !!s?.theme?.sharp],
    ]),
    anim: ['full', 'reduced', 'off'].includes(s?.anim) ? s.anim : 'full',
    art: typeof s?.art === 'string' && s.art.length < 400000 && /^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/.test(s.art) ? s.art : '',
  });
  function startPos() {
    const [w, h] = size();
    try {
      const p = saved;
      const wa = screen.getDisplayMatching({ x: p.x, y: p.y, width: w, height: h }).workArea;
      if (Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= wa.x - w / 2 && p.y >= wa.y && p.x <= wa.x + wa.width - w / 2 && p.y <= wa.y + wa.height - h / 2) return { x: p.x, y: Math.min(p.y, wa.y + wa.height - h) };
    } catch {}
    const wa = screen.getPrimaryDisplay().workArea;
    return { x: wa.x + wa.width - w - 16, y: wa.y + wa.height - h - 16 };
  }
  const areaNow = () => { const [w, h] = size(); return screen.getDisplayMatching({ ...anchor, width: w, height: h }).workArea; };
  function place() {
    const [w, h] = size();
    if (!panel.open) return { x: anchor.x, y: anchor.y, width: w, height: h };
    const wide = Math.max(w, PANEL.w);
    return { x: panel.right ? anchor.x + w - wide : anchor.x, y: panel.above ? anchor.y - PANEL.h : anchor.y, width: wide, height: h + PANEL.h };
  }
  const apply = () => {
    if (!mini || mini.isDestroyed()) return;
    mini.setResizable(true); mini.setBounds(place()); mini.setResizable(false); // janela fixa não cresce no Windows sem liberar
  };
  function setPanel(open) {
    if (!anchor) return;
    if (open) { // abre para o lado em que couber na tela
      const [w] = size(), wa = areaNow();
      panel = { open: true, above: anchor.y - PANEL.h >= wa.y, right: anchor.x + Math.max(w, PANEL.w) > wa.x + wa.width };
    } else if (!panel.open) return;
    else panel = { ...panel, open: false };
    apply(); update();
  }
  function make() {
    anchor = startPos(); panel = { ...panel, open: false };
    mini = new BrowserWindow({
      ...place(), frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false,
      fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, title: 'GHMusic',
      icon: path.join(__dirname, 'icon.png'), backgroundColor: '#00000000',
      webPreferences: { preload: path.join(__dirname, 'mini-preload.js'), partition: 'mini', /* sessão à parte: o tamanho do texto do app não muda o mini */ sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
    });
    mini.setAlwaysOnTop(true, 'floating');
    mini.setOpacity(prefs.op);
    mini.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    mini.webContents.on('will-navigate', e => e.preventDefault());
    mini.on('blur', () => setPanel(false)); // clicou fora: o painel fecha
    mini.on('closed', () => { mini = null; ready = false; });
    mini.webContents.once('did-finish-load', () => { ready = true; update(); });
    mini.loadFile('mini.html');
  }
  // pinned: aberto pelo botão do player do app; fica na tela mesmo com o app na frente, até o × ou o botão de novo
  function update() {
    if (win.isDestroyed()) return;
    const front = win.isVisible() && !win.isMinimized() && win.isFocused();
    const want = armed && st?.has && !closed && (pinned || (mode !== 'off' && (mode === 'always' || !front)));
    if (!want) { if (mini && !mini.isDestroyed() && mini.isVisible()) { if (panel.open) { panel = { ...panel, open: false }; apply(); } mini.hide(); } }
    else if (!mini) make();
    else if (ready) { mini.webContents.send('miniState', { ...st, prefs, panel, size: size() }); mini.webContents.send('miniPos', ...time); if (!mini.isVisible()) mini.showInactive(); }
    const vis = !!(want && mini && ready); // o botão do app acende quando o mini está na tela
    if (vis !== shown) { shown = vis; win.webContents.send('miniVis', vis); }
  }
  ipcMain.on('miniPos', (e, pos, dur) => {
    if (e.sender !== win.webContents) return;
    time = [pos, dur].map(n => Number.isFinite(n) && n > 0 ? n : 0);
    if (ready && mini && !mini.isDestroyed()) mini.webContents.send('miniPos', ...time);
  });
  ipcMain.on('miniToggle', e => {
    if (e.sender !== win.webContents) return;
    if (shown) { closed = true; pinned = false; } else { closed = false; pinned = true; armed = true; }
    update();
  });
  ipcMain.on('mini', (e, s, m) => {
    if (e.sender !== win.webContents) return;
    st = clean(s); mode = ['bg', 'always', 'off'].includes(m) ? m : 'bg';
    if (st.playing) armed = true; // "ativa só depois que você entra no app e toca uma música"
    update();
  });
  const savePos = () => {
    saved = { ...saved, ...anchor, ...prefs };
    fs.promises.writeFile(posFile, JSON.stringify(saved)).catch(() => {});
  };
  function setPref(k, v) {
    const [w0, h0] = size(), wa = areaNow();
    prefs[k] = v;
    const [w, h] = size();
    if (w !== w0 || h !== h0) { // mudou o tamanho: a borda de baixo e o lado mais perto do canto da tela ficam no lugar
      if (anchor.x + w0 / 2 > wa.x + wa.width / 2) anchor.x += w0 - w;
      anchor = { x: Math.max(wa.x, Math.min(anchor.x, wa.x + wa.width - w)), y: Math.max(wa.y, Math.min(anchor.y + h0 - h, wa.y + wa.height - h)) };
      if (panel.open) panel = { open: true, above: anchor.y - PANEL.h >= wa.y, right: anchor.x + Math.max(w, PANEL.w) > wa.x + wa.width };
    }
    if (mini && !mini.isDestroyed()) mini.setOpacity(prefs.op);
    apply(); savePos(); update();
  }
  ipcMain.on('miniPanel', (e, open) => { if (mini && e.sender === mini.webContents) setPanel(!!open); });
  ipcMain.on('miniPref', (e, k, v) => { if (mini && e.sender === mini.webContents && Object.hasOwn(OPTS, k) && OPTS[k].includes(v)) setPref(k, v); });
  ipcMain.on('miniMove', (e, dx, dy) => {
    if (!mini || e.sender !== mini.webContents || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
    anchor = { x: Math.round(anchor.x + Math.max(-4000, Math.min(4000, dx))), y: Math.round(anchor.y + Math.max(-4000, Math.min(4000, dy))) };
    apply();
  });
  ipcMain.on('miniMoved', e => { if (mini && e.sender === mini.webContents) savePos(); });
  ipcMain.on('miniCmd', (e, c) => {
    if (!mini || e.sender !== mini.webContents) return;
    if (c === 'open') { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
    if (c === 'close') { closed = true; pinned = false; update(); return; } // × esconde; volta pelo botão do mini no player do app
    if (['play', 'next', 'prev', 'fav'].includes(c)) win.webContents.send('miniCmd', c);
  });
  for (const ev of ['focus', 'blur', 'minimize', 'restore', 'show', 'hide']) win.on(ev, update);
  win.on('closed', () => { if (mini && !mini.isDestroyed()) mini.destroy(); });
}
app.on('window-all-closed', () => app.quit());

// ---------- Instalação rápida ----------
// O .exe portátil descompacta ~390 MB numa pasta temporária toda vez que abre (uns 7 s) e apaga essa pasta ao fechar,
// e um atalho fixado na barra de tarefas apontava para ela (quebrava). Na primeira abertura de cada versão, o app copia
// essa pasta para %LOCALAPPDATA%\GHMusic\app e aponta os atalhos do GHMusic para lá: daí em diante abre na hora.
// O caminho não leva o número da versão: o ícone fixado na barra de tarefas continua valendo depois de cada atualização.
// As playlists, favoritas e configurações continuam onde sempre ficaram.
const INSTALL_ROOT = path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'GHMusic');
const INSTALL_DIR = path.join(INSTALL_ROOT, 'app');
const isInstalled = () => path.dirname(process.execPath).toLowerCase().startsWith(INSTALL_ROOT.toLowerCase() + path.sep);
// Pasta atual fora da instalação: o que o app abre herda a pasta atual e travaria a troca na próxima atualização.
if (isInstalled()) try { process.chdir(app.getPath('temp')); } catch {}
function launchExe() { // o .exe que os atalhos devem abrir
  if (require('fs').existsSync(path.join(INSTALL_DIR, '.ok'))) return path.join(INSTALL_DIR, 'GHMusic.exe');
  return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
}
function appDetails(win, ico) { // ícone da barra de tarefas e o que o Windows abre ao fixar o app
  if (win.isDestroyed()) return;
  const exe = launchExe();
  win.setAppDetails({ appId: 'io.github.ghmusic', appIconPath: ico || exe, appIconIndex: 0, relaunchCommand: `"${exe}"`, relaunchDisplayName: 'GHMusic' });
}
// Atalho é "do GHMusic" quando abre um GHMusic*.exe (o da pasta temporária, um .exe portátil antigo ou a cópia instalada)
function isOurShortcut(lnk) { try { return /(^|[\\/])GHMusic[^\\/]*\.exe$/i.test(require('electron').shell.readShortcutLink(lnk).target); } catch { return false; } }
function pointShortcuts(exe, first) {
  const { shell } = require('electron'), fs = require('fs'), ad = app.getPath('appData');
  const opts = { target: exe, cwd: path.dirname(exe), icon: exe, iconIndex: 0, appUserModelId: 'io.github.ghmusic', description: 'GHMusic' };
  const fix = (lnk, create) => { try { if (fs.existsSync(lnk)) { if (isOurShortcut(lnk)) shell.writeShortcutLink(lnk, 'replace', opts); } else if (create) shell.writeShortcutLink(lnk, 'create', opts); } catch {} };
  fix(path.join(app.getPath('desktop'), 'GHMusic.lnk'), first); // área de trabalho: cria só na primeira instalação
  fix(path.join(ad, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'GHMusic.lnk'), true); // menu Iniciar
  const pinned = path.join(ad, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar');
  try { for (const f of fs.readdirSync(pinned)) if (/\.lnk$/i.test(f)) fix(path.join(pinned, f), false); } catch {}
}
function cleanOldInstalls() { // versões antigas (a que está aberta nunca) e downloads de atualização já usados
  const fs = require('original-fs'), running = path.dirname(process.execPath).toLowerCase();
  try {
    for (const d of fs.readdirSync(INSTALL_ROOT)) {
      const full = path.join(INSTALL_ROOT, d);
      if ((/^app[-.]/.test(d) && full.toLowerCase() !== running) || d === 'updates') fs.rm(full, { recursive: true, force: true }, () => {});
    }
  } catch {}
}
async function selfInstall(win) {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const fs = require('original-fs'); // sem o "fs" do Electron, que trataria o app.asar como pasta
  if (isInstalled()) { pointShortcuts(process.execPath, false); setTimeout(cleanOldInstalls, 20000); return; }
  if (!process.env.PORTABLE_EXECUTABLE_FILE) return;
  const dest = INSTALL_DIR, tmp = dest + '.part', old = dest + '.old';
  let first = true; try { first = !fs.readdirSync(INSTALL_ROOT).some(d => d === 'app' || /^app-[\d.-]+$/.test(d)); } catch {}
  try {
    let have = ''; try { have = fs.readFileSync(path.join(dest, '.ok'), 'utf8'); } catch {}
    if (have !== app.getVersion()) {
      await fs.promises.rm(tmp, { recursive: true, force: true });
      await fs.promises.cp(path.dirname(process.execPath), tmp, { recursive: true }); // em segundo plano: o app já está aberto
      await fs.promises.writeFile(path.join(tmp, '.ok'), app.getVersion());
      // A versão anterior pode ainda estar fechando. Renomear falha, sem estragar nada, enquanto ela usa a pasta.
      for (let n = 0; ; n++) {
        try {
          if (fs.existsSync(dest)) { await fs.promises.rm(old, { recursive: true, force: true }); await fs.promises.rename(dest, old); }
          await fs.promises.rename(tmp, dest);
          break;
        } catch (e) {
          if (n < 60) { await new Promise(r => setTimeout(r, 1000)); continue; }
          if (!fs.existsSync(dest) && fs.existsSync(old)) await fs.promises.rename(old, dest);
          throw e;
        }
      }
    }
    pointShortcuts(path.join(dest, 'GHMusic.exe'), first);
    registerLinks();
    appDetails(win, path.join(app.getPath('userData'), `icon-${app.getVersion()}.ico`));
    setTimeout(cleanOldInstalls, 20000);
  } catch (e) { console.warn('instalação rápida', e); fs.promises.rm(tmp, { recursive: true, force: true }).catch(() => {}); }
}

// Ícone novo depois de atualizar: a atualização põe o .exe novo no mesmo caminho do antigo, e o Windows continua
// mostrando o ícone guardado em cache. Na primeira abertura de cada versão: a barra de tarefas usa uma cópia do
// ícone com nome novo (sem cache) e o cache de ícones do Windows é atualizado (ie4uinit, do próprio Windows).
function refreshIcon(win) {
  if (process.platform !== 'win32') return;
  const fs = require('fs'), dir = app.getPath('userData'), ver = app.getVersion();
  const ico = path.join(dir, `icon-${ver}.ico`);
  try {
    if (!fs.existsSync(ico)) fs.copyFileSync(path.join(__dirname, 'icon.ico'), ico);
    appDetails(win, ico);
  } catch {}
  const mark = path.join(dir, 'icon-version.txt');
  let last = ''; try { last = fs.readFileSync(mark, 'utf8'); } catch {}
  if (last === ver) return;
  try { fs.writeFileSync(mark, ver); } catch {}
  for (const f of fs.readdirSync(dir).filter(f => /^icon-[\d.]+\.ico$/.test(f) && f !== `icon-${ver}.ico`)) fs.rm(path.join(dir, f), { force: true }, () => {});
  const sys = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'ie4uinit.exe');
  if (fs.existsSync(sys)) require('child_process').spawn(sys, ['-show'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}
