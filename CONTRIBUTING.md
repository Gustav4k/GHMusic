# Como contribuir

1. `npm ci`, depois `npm start` para abrir o app.
2. Edite em `js/` e `css/`, nunca em `app.js` (ele é gerado).
3. `npm test` precisa passar. Se você criar um fluxo novo, acrescente a ele um passo em `test/e2e.js`.
4. Abra o pull request dizendo o que mudou para quem usa o app.

## Onde fica cada coisa

| Arquivo | Assunto |
|---|---|
| `js/00-icons.js`, `00-text-*.js` | ícones; textos da tela (um arquivo por idioma) |
| `js/01-base.js` | configurações, perfil, buscas no Audius e iTunes |
| `js/02-catalog.js` | Spotify, SoundCloud, banco local, capas |
| `js/03-library.js` | playlists, edição, offline, arquivos do aparelho |
| `js/04-screens.js` | desenho das listas, fila, telas |
| `js/05-player.js` | tocar, controles do sistema, widgets |
| `js/06-lyrics.js`, `07`, `08` | letras, reconhecimento, tradução, sincronia |
| `js/09-extras.js` | timer, menus, despertador, gestos |
| `js/10-dj.js` | DJ, IA, chaves |
| `js/11-home.js`, `12` | início, artistas, compartilhar, extras |
| `js/13-settings-sync.js` | configurações, sincronização, aparelhos |
| `js/14-boot.js` | primeira abertura, atualizações, partida |
| `main.js`, `preload.js` | parte nativa do Windows |
| `android/` | parte nativa do Android |

Os arquivos de `js/` viram um script só, na ordem do nome: eles compartilham as mesmas variáveis.

## Regras

- Nenhum arquivo de `js/` ou `css/` passa de 800 linhas, nem de 70 KB nos de `js/`.
- Pedido novo da página ao `main.js` precisa de teste de recusa em `test/ipc.test.js` (veja [SECURITY.md](SECURITY.md)).
- Texto novo entra em português, inglês e espanhol.
- Nada de baixar música comercial nem de fontes sem permissão.
- Nada de métrica ou rastreamento.
