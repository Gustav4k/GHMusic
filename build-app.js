// Junta js/*.js (na ordem do nome) em app.js. Na tela é um script só; os arquivos em js/ existem para editar.
// (Vários <script> separados mudariam a ordem de carregamento: as funções de um arquivo posterior ainda não existiriam.)
const fs = require('fs'), path = require('path');
const build = () => {
  const dir = path.join(__dirname, 'js');
  fs.writeFileSync(path.join(__dirname, 'app.js'), fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join(''));
};
build();
module.exports = build; // o electron-builder chama antes de empacotar (build.beforePack)
