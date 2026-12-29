// npm test — conferências rápidas (sem abrir o app) dos erros que já dariam numa versão publicada quebrada.
const test = require('node:test'), assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const pkg = require('../package.json'), html = read('index.html');
const parts = fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js')).sort();

test('a versão é a mesma no app, no package.json e no Android', () => {
  const app = read('js/14-boot.js').match(/const APP_VERSION = '([\d.]+)'/)[1];
  const gradle = read('android/app/build.gradle'), [maj, min, pat, rev = 0] = app.split('.').map(Number);
  assert.strictEqual(pkg.version.replace('-', '.'), app);
  assert.strictEqual(gradle.match(/versionName "([\d.]+)"/)[1], app);
  assert.strictEqual(+gradle.match(/versionCode (\d+)/)[1], maj * 100000 + min * 1000 + pat * 10 + rev); // o Android só atualiza se o número subir
});

test('cada arquivo de js/ e css/ tem no máximo 800 linhas e o JavaScript junto é válido', () => {
  for (const f of [...parts.map(f => 'js/' + f), ...fs.readdirSync(path.join(root, 'css')).map(f => 'css/' + f)])
    assert(read(f).split('\n').length <= 800, f + ' passou de 800 linhas: divida por assunto');
  for (const f of parts) assert(read('js/' + f).length <= 70000, f + ' passou de 70 KB: divida por assunto'); // linhas longas escondem o tamanho
  new (require('vm').Script)(parts.map(f => read('js/' + f)).join('')); // erro de sintaxe ou nome repetido entre arquivos
});

test('a política de segurança não libera script embutido nem eval', () => {
  const src = html.match(/script-src ([^;"]+)/)[1];
  assert(!/'unsafe-inline'|'unsafe-eval'| https:(?!\/)/.test(src), src);
  assert(!/<script(?![^>]*\bsrc=)/.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'script embutido no index.html');
});

test('tudo que a página carrega entra no pacote do Windows e no do Android', () => {
  const used = [...html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map(m => m[1]);
  const apk = read('build-apk.js');
  assert(used.length >= 3);
  for (const f of used) {
    const top = f.split('/')[0];
    assert(pkg.build.files.some(p => p === f || p === top + '/**'), f + ' fora de build.files');
    assert(apk.includes(`'${f}'`) || apk.includes(`cpSync('${top}'`), f + ' fora do build-apk.js');
  }
});
