// Rodar DEPOIS de publicar cada versão: grava docs/latest.json (cópia da última release) e depois commit + push.
// É o plano B da verificação de atualização: a API do GitHub aceita só 60 consultas por hora por internet.
const { execFileSync } = require('child_process'), fs = require('fs');
const gh = process.env.GH || 'C:/Users/guhha/Tools/gh/bin/gh.exe';
const r = JSON.parse(execFileSync(gh, ['api', 'repos/Gustav4k/GHMusic/releases/latest'], { encoding: 'utf8' }));
const out = { tag_name: r.tag_name, body: r.body, assets: r.assets.map(a => ({ name: a.name, browser_download_url: a.browser_download_url, size: a.size, digest: a.digest })) };
if (out.assets.length < 2 || out.assets.some(a => !/^sha256:[0-9a-f]{64}$/.test(a.digest || ''))) throw new Error('release incompleta');
fs.writeFileSync('docs/latest.json', JSON.stringify(out, null, 1) + '\n');
console.log('docs/latest.json ->', out.tag_name);
