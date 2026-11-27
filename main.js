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
  spawn(dest, [], { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => app.quit(), 800);
  return dest;
});
// Botões de minimizar/maximizar/fechar desenhados sobre o app: fundo transparente, cor do símbolo conforme o tema.
ipcMain.on('titleBar', (e, light) => BrowserWindow.fromWebContents(e.sender)?.setTitleBarOverlay({ color: '#00000000', symbolColor: light ? '#0b0b0b' : '#ffffff', height: 40 }));

// Lê páginas públicas do Spotify sem CORS: embed e links curtos do celular (spotify.link). Só esses, para não virar proxy aberto.
// spclient: lista completa de músicas de uma playlist (o embed só traz 100), com o token anônimo que o próprio embed fornece.
ipcMain.handle('getText', async (_e, url, token) => {
  const list = /^https:\/\/spclient\.wg\.spotify\.com\/(playlist\/v2\/playlist\/[A-Za-z0-9]{22}(\?from=\d+&length=\d+)?|metadata\/4\/track\/[0-9a-f]{32}\?market=from_token)$/.test(url);
  // music.163.com (NetEase): letras com tempo quando a LRCLIB não tem.
  const lyr = /^https:\/\/music\.163\.com\/api\/(search\/get\?s=[^&\s]{1,300}&type=1&limit=\d{1,2}|song\/lyric\?id=\d{1,20}&lv=1)$/.test(url);
  if (!list && !lyr && !/^https:\/\/(open\.spotify\.com\/embed\/(playlist|track)\/[A-Za-z0-9]{22}|spotify\.link\/[A-Za-z0-9]+|spotify\.app\.link\/[A-Za-z0-9?=&_-]+)$/.test(url)) throw new Error('URL não permitida');
  if (list && !/^[A-Za-z0-9_-]{20,400}$/.test(token || '')) throw new Error('token inválido');
  const r = await net.fetch(url, list ? { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } } : {});
  if (!r.ok) throw new Error(String(r.status));
  return r.url + '\n' + await r.text(); // a URL final (depois de redirecionar) também pode ter o ID
});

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
});
app.on('window-all-closed', () => app.quit());
