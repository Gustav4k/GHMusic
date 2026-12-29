# Segurança do GHMusic

## Achou uma falha?

**Não conte os detalhes numa issue pública.** Na aba [Security](https://github.com/Gustav4k/GHMusic/security) do repositório, use **Report a vulnerability** (só o dono vê). Se o botão não aparecer, abra uma issue dizendo apenas que tem um problema de segurança para relatar, sem detalhes, e combinamos um canal privado.

É um projeto de uma pessoa só: a resposta costuma vir em até 7 dias. Só a versão mais recente recebe correções.

**Nunca cole em issues** chaves de API, códigos de sincronização ou de transferência, cookies, arquivos `secrets.json` ou dados pessoais. Confira também as capturas de tela antes de anexar.

## Onde ficam os dados

| O quê | Onde | Proteção |
|---|---|---|
| Chaves do YouTube, da IA e do AudD; código de sincronização | Windows: `secrets.json` na pasta de dados do app. Android: armazenamento do app | Criptografadas pelo sistema (DPAPI no Windows, Keystore no Android) |
| Playlists, favoritas, histórico, ajustes, músicas baixadas | Armazenamento do app no aparelho | Sem criptografia própria |
| Cookies | O app não lê nem envia cookies. Os players do YouTube e do SoundCloud guardam os deles, como num navegador | Do player |

A página do app recebe as chaves para chamar os serviços. Por isso só o código do próprio app pode rodar nela (CSP sem `unsafe-inline` e `unsafe-eval` para scripts no Windows).

A sincronização é criptografada de ponta a ponta (AES-GCM; o código tem 100 bits aleatórios). Quem tiver o código lê e altera a sua biblioteca: trate como senha. O código de transferência só leva a chave do YouTube se você marcar essa opção.

## O que a página pode pedir ao Windows

O processo principal (`main.js`) trata todo pedido como não confiável. Só o `index.html` desta instalação é atendido; o mini player só tem os comandos dele. Cada recusa abaixo tem teste em `test/ipc.test.js`.

| Pedido | O que é aceito |
|---|---|
| `secretGet`, `secretSet` | Quatro nomes fixos; valor só com letras, números, `_` e `-` |
| `update` | Só `.exe` das releases deste repositório, e só roda se o SHA-256 bater com o publicado |
| `getText` | Lista fixa de endereços (Spotify, SoundCloud, Deezer e sites de letra) |
| `aiPost`, `aiModels`, `aiStt` | Provedores de IA de uma lista fixa, com a sua própria chave |
| `readClipboard`, `clearClipboardIf` | A página só recebe chave do Google ou link de playlist |
| `ttsAsset`, `ttsVoice` | Arquivos e vozes por nome, conferidos pela impressão digital |
| `openGoogle` | Duas páginas fixas do Google, no navegador |
| `devices`, `edit`, `openSound`, `titleBar` | Nome do computador e áudio Bluetooth; copiar/colar; ajustes de som; cor dos botões da janela |
| `mini*` | Estado e posição do mini player, com formato e tamanho conferidos |

A janela não navega para fora do app, e as permissões do navegador são só microfone, captura do próprio som, copiar, manter a tela ligada e tela cheia.

No Android, a parte nativa segue a mesma ideia: nomes fixos para as chaves, atualização só das releases deste repositório com SHA-256 conferido, e da área de transferência só sai chave do Google.

## Para onde vão dados

Buscas vão para Apple, Audius, Deezer e YouTube; título e artista vão para os serviços de letra e tradução; o que você usar com IA ou AudD vai para o provedor da sua chave (texto ou um trecho de áudio); o país é estimado pelo IP para escolher o idioma; o servidor de sincronização recebe só o pacote criptografado; o GitHub é consultado para atualizações. Não há métrica nem rastreamento do app.

## Limites conhecidos

- **Os instaladores não têm assinatura de um certificado pago.** O Windows mostra um aviso na primeira vez. Baixe só pela [página de releases](https://github.com/Gustav4k/GHMusic/releases) e, se quiser, compare o SHA-256 que o GitHub mostra em cada arquivo.
- O APK é assinado sempre com a mesma chave de desenvolvimento, para atualizar por cima sem perder a biblioteca. Detalhes em [docs/assinatura.md](docs/assinatura.md).
- A conferência do SHA-256 usa o valor publicado no próprio GitHub: ela não protege se a conta do GitHub for invadida.
- No Android, a CSP permite script embutido (`unsafe-inline`) por causa de WebViews antigos.
- Imagens, áudio e conexões aceitam qualquer endereço `https`, porque o Audius usa dezenas de servidores independentes.
