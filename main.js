const { app, BrowserWindow, shell, ipcMain, net, session, Menu, clipboard } = require('electron');
const path = require('path');

ipcMain.handle('readClipboard', () => clipboard.readText());
// Atualização: baixa o .exe novo do GitHub ao lado do app, abre e fecha o atual (o .exe em uso não pode ser sobrescrito).
const UPDATE_REPO = require('./package.json').updateRepo || '';
ipcMain.handle('update', async (e, url, ver) => {
  const ok = UPDATE_REPO && url.startsWith(`https://github.com/${UPDATE_REPO}/releases/download/`) && /^\d+\.\d+\.\d+$/.test(ver);
  if (!ok) throw new Error('endereço de atualização não permitido');
  const fs = require('fs'), { spawn } = require('child_process');
  const dir = path.dirname(process.env.PORTABLE_EXECUTABLE_FILE || app.getPath('exe'));
  const dest = path.join(dir, `GHMusic-${ver}.exe`), tmp = dest + '.part';
  const r = await net.fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  const total = +r.headers.get('content-length') || 0, out = fs.createWriteStream(tmp), reader = r.body.getReader();
  let got = 0, last = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out.write(Buffer.from(value)); got += value.length;
    const p = total ? Math.floor(got / total * 100) : 0;
    if (p !== last) { last = p; e.sender.send('updProgress', p); }
  }
  await new Promise((res, rej) => out.end(err => err ? rej(err) : res()));
  if (total && got !== total) { fs.rmSync(tmp, { force: true }); throw new Error('download incompleto'); }
  fs.renameSync(tmp, dest);
  // O .exe em uso fica travado: um script espera o app fechar, põe a versão nova no lugar do .exe antigo
  // (atalhos continuam valendo, sem arquivos acumulando) e abre o app de novo.
  const old = process.env.PORTABLE_EXECUTABLE_FILE;
  if (old && fs.existsSync(old)) {
    const q = s => s.replace(/%/g, '%%');
    const cmd = path.join(app.getPath('temp'), 'ghmusic-update.cmd');
    fs.writeFileSync(cmd, ['@echo off', 'chcp 65001 >nul', 'set n=0', ':w', 'timeout /t 1 /nobreak >nul',
      `move /y "${q(dest)}" "${q(old)}" >nul 2>&1 && goto ok`, 'set /a n+=1', 'if %n% lss 60 goto w',
      `start "" "${q(dest)}"`, 'goto end', ':ok', `start "" "${q(old)}"`, ':end', '(goto) 2>nul & del "%~f0"'].join('\r\n'));
    spawn('cmd.exe', ['/c', cmd], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } else spawn(dest, [], { detached: true, stdio: 'ignore' }).unref();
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
      if (prev && [...now].some(id => !prev.has(id)) && !win.isDestroyed()) win.webContents.send('otherMedia');
      prev = now;
    }
  });
  p.on('error', () => {});
  app.on('before-quit', () => p.kill());
}
// Botões de minimizar/maximizar/fechar desenhados sobre o app: fundo transparente, cor do símbolo conforme o tema.
ipcMain.on('titleBar', (e, light) => BrowserWindow.fromWebContents(e.sender)?.setTitleBarOverlay({ color: '#00000000', symbolColor: light ? '#0b0b0b' : '#ffffff', height: 40 }));

// Lê páginas públicas do Spotify sem CORS: embed e links curtos do celular (spotify.link). Só esses, para não virar proxy aberto.
// spclient: lista completa de músicas de uma playlist (o embed só traz 100), com o token anônimo que o próprio embed fornece.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
ipcMain.handle('getText', async (_e, url, token) => {
  const list = /^https:\/\/spclient\.wg\.spotify\.com\/(playlist\/v2\/playlist\/[A-Za-z0-9]{22}(\?from=\d+&length=\d+)?|metadata\/4\/track\/[0-9a-f]{32}\?market=from_token)$/.test(url);
  // music.163.com (NetEase): letras com tempo quando a LRCLIB não tem.
  const lyr = /^https:\/\/music\.163\.com\/api\/(search\/get\?s=[^&\s]{1,300}&type=1&limit=\d{1,2}|song\/lyric\?id=\d{1,20}&lv=1)$/.test(url);
  // Kugou (letras com tempo) e Genius (texto): só busca e página de letra.
  const lyr2 = /^https:\/\/lyrics\.kugou\.com\/(search\?ver=1&man=yes&client=pc&keyword=[^&\s]{1,300}&duration=\d{1,9}&hash=|download\?ver=1&client=pc&id=\d{1,20}&accesskey=[0-9A-Fa-f]{1,64}&fmt=lrc&charset=utf8)$/.test(url)
    || /^https:\/\/genius\.com\/(api\/search\/song\?q=[^&\s]{1,300}&per_page=\d{1,2}|[A-Za-z0-9-]{1,200}-lyrics)$/.test(url)
    // Deezer (DJ): busca, artistas parecidos, rádio e sucessos de um artista, dados de uma música.
    || /^https:\/\/api\.deezer\.com\/(search(\/artist)?\?q=[^&\s]{1,300}&limit=\d{1,2}|artist\/\d{1,15}\/(related|top|radio)\?limit=\d{1,2}|track\/\d{1,15})$/.test(url);
  if (!list && !lyr && !lyr2 && !/^https:\/\/(open\.spotify\.com\/embed\/(playlist|track)\/[A-Za-z0-9]{22}|spotify\.link\/[A-Za-z0-9]+|spotify\.app\.link\/[A-Za-z0-9?=&_-]+)$/.test(url)) throw new Error('URL não permitida');
  if (list && !/^[A-Za-z0-9_-]{20,400}$/.test(token || '')) throw new Error('token inválido');
  const r = await net.fetch(url, list ? { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } } : lyr2 ? { headers: { 'User-Agent': UA } } : {});
  if (!r.ok) throw new Error(String(r.status));
  return r.url + '\n' + await r.text(); // a URL final (depois de redirecionar) também pode ter o ID
});

app.setAppUserModelId('io.github.ghmusic');
app.whenReady().then(() => {
  // Menu (escondido) com Editar: garante Ctrl+C / Ctrl+V / Ctrl+A nos campos.
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'editMenu', label: 'Editar' }]));
  // O player do YouTube recusa páginas sem Referer (file://, erro 153): identifica o app com um endereço próprio.
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube.com/*'] }, (d, cb) => {
    if (!d.requestHeaders.Referer) d.requestHeaders.Referer = 'https://ghmusic.app/';
    cb({ requestHeaders: d.requestHeaders });
  });
  const win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 380, minHeight: 500,
    title: 'GHMusic', icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#0b0b0b', autoHideMenuBar: true,
    // Sem a barra de título branca do Windows: o próprio app vira a barra (arrastável) e os botões ficam por cima.
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: 40 },
    // backgroundThrottling: false mantém a música tocando com a janela minimizada.
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    // "Baixar" abre a janela Salvar como; outros links abrem no navegador.
    if (/^https:\/\/api\.audius\.co\/v1\/tracks\/[^/]+\/download\?/.test(url)) win.webContents.downloadURL(url);
    else if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // O Electron não tem menu de botão direito: sem isso, "Colar" não aparece nos campos.
  win.webContents.on('context-menu', (_e, p) => {
    if (!p.isEditable && !p.selectionText) return;
    Menu.buildFromTemplate([
      { role: 'cut', label: 'Recortar', enabled: p.isEditable && !!p.selectionText },
      { role: 'copy', label: 'Copiar', enabled: !!p.selectionText },
      { role: 'paste', label: 'Colar', enabled: p.isEditable },
      { role: 'selectAll', label: 'Selecionar tudo' },
    ]).popup();
  });
  win.loadFile('index.html');
  watchOtherMedia(win);
});
app.on('window-all-closed', () => app.quit());
