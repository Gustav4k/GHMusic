# GHMusic

[![Versão](https://img.shields.io/github/v/release/Gustav4k/GHMusic?label=vers%C3%A3o)](https://github.com/Gustav4k/GHMusic/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Gustav4k/GHMusic/total?label=downloads)](https://github.com/Gustav4k/GHMusic/releases)
[![Build](https://github.com/Gustav4k/GHMusic/actions/workflows/build.yml/badge.svg)](https://github.com/Gustav4k/GHMusic/actions/workflows/build.yml)
![Plataformas](https://img.shields.io/badge/Windows%20%7C%20Android-333)

Player de música grátis para Windows e Android, com o código público. Sem conta e sem anúncio do app.

### [⬇ Baixar para Windows](https://github.com/Gustav4k/GHMusic/releases/latest/download/GHMusic.exe) · [⬇ Baixar para Android](https://github.com/Gustav4k/GHMusic/releases/latest/download/GHMusic.apk)

![A tela inicial, uma playlist, a letra e o estilo Galeria](docs/img/demo.gif)

| Tocando agora, com a letra | Sua playlist | No celular |
|---|---|---|
| ![Letra sincronizada](docs/img/tocando.png) | ![Playlist](docs/img/playlist.png) | ![Celular](docs/img/celular.png) |

<sub>Músicas, artistas, capas e letras das imagens são inventados, só para demonstração.</sub>

## O que precisa do quê

| Recurso | Grátis | Precisa de chave | Funciona sem internet |
|---|:-:|:-:|:-:|
| Músicas do Audius (completas) | sim | não | se você baixar |
| Arquivos do seu aparelho | sim | não | sim |
| Catálogo comercial: trecho de 30 s | sim | não | não |
| Catálogo comercial: música inteira (player do YouTube) | sim | chave gratuita do YouTube | não |
| Letras sincronizadas | sim | não | as já abertas |
| Sincronizar favoritas e playlists | sim | não | não |
| DJ e tradução com IA | o app é; a IA pode cobrar | chave da IA escolhida | não |

## O que ele faz

- **Buscar:** procura no catálogo aberto do [Audius](https://audius.org), no iTunes, no Deezer e, por link, no Spotify e no SoundCloud.
- **Playlists e fila:** cole o link de uma playlist pública do Spotify ou do SoundCloud para importar; o ＋ de cada disco põe a música na fila.
- **Letras:** acompanhando o tempo ([LRCLIB](https://lrclib.net) e outras bases), com ajuste de atraso e tradução.
- **Offline:** baixe músicas do Audius (quando o artista libera) e toque arquivos MP3, FLAC, M4A, OGG e WAV. Músicas comerciais não podem ser baixadas.
- **Sua cara:** 14 estilos prontos (Vidro, Galeria, Museu, Polaroid…), temas, cores, fontes, tamanho do texto, português, inglês, espanhol e outros idiomas.
- **Extras:** despertador, timer para dormir, reconhecimento de música, widgets no Android e mini player no PC.

## Como criar a chave do YouTube (grátis, uma vez)

O próprio app guia você em **⇄ Sincronizar → ativar música completa**, abre as páginas certas e confere a chave. À mão:

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto.
2. Em *APIs e serviços → Biblioteca*, ative a **YouTube Data API v3**.
3. Em *Credenciais → Criar credenciais → Chave de API*, copie a chave (começa com `AIza`).
4. Cole no app.

A cota grátis permite cerca de 100 músicas novas por dia. Cada música encontrada fica guardada, então tocar de novo não gasta cota.

## Privacidade, armazenamento e permissões

- **Onde ficam seus dados:** no próprio aparelho (IndexedDB e armazenamento local do app). Não há conta, métrica nem rastreador.
- **Chaves (YouTube, IA):** cifradas no Windows (DPAPI) e no Android (Keystore).
- **Sincronização:** o pacote sai do aparelho já cifrado com uma chave que só existe no seu código de pareamento; o servidor não consegue ler. Limite de 2,5 MB por código (milhares de músicas em playlists). Arquivos de música e capas escolhidas por você **não** são enviados.
- **Com quem o app fala:** os catálogos e bases de letra acima, o YouTube, o SoundCloud, o GitHub (atualizações), o servidor de sincronização e, se você ligar, a sua IA.
- **Permissões no Android:** microfone e captura de áudio só quando você usa o reconhecimento de música ou a sincronia da letra; notificações, tocar com a tela apagada e ignorar a economia de bateria para a música não parar; alarmes exatos para o despertador; Bluetooth para mostrar onde está tocando; instalar pacotes para se atualizar.

Onde ficam as chaves, o que o app aceita e como relatar uma falha: [SECURITY.md](SECURITY.md).

## Atualizações

O app avisa quando há versão nova e instala por cima, sem perder nada. O Windows ou o Android podem mostrar um alerta de origem desconhecida: os arquivos não têm certificado pago de assinatura.

## Gerar a partir do código

Precisa de Node 24; para o Android, também JDK 21 e o Android SDK (`JAVA_HOME` e `ANDROID_HOME`).

```
npm ci
npm test        # conferências rápidas e o app de verdade sendo usado
npm start       # abre o app
npm run dist    # dist/GHMusic.exe
npm run tts     # voz do DJ (antes do APK)
npm run apk     # GHMusic.apk
```

O código da tela está em `js/` (um assunto por arquivo, juntados em `app.js`) e `css/`. Veja [CONTRIBUTING.md](CONTRIBUTING.md), [o que mudou em cada versão](CHANGELOG.md) e [como as versões são assinadas](docs/assinatura.md).

## Problemas e ideias

[Abra uma issue](https://github.com/Gustav4k/GHMusic/issues/new/choose).

## Licença

Todos os direitos reservados: o código fica público para consulta. As versões publicadas até a 2.7.1 saíram sob a licença MIT, e quem as recebeu continua com essa permissão. As fontes e bibliotecas incluídas têm licenças próprias (por exemplo, [fonts/LICENSE.txt](fonts/LICENSE.txt)).
