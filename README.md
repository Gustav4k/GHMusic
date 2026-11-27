# GHMusic

Player de música open source e grátis para Windows e Android. Sem conta e sem anúncio.

- **Em alta / Buscar:** busca ao mesmo tempo no catálogo aberto do [Audius](https://audius.org) (músicas completas, publicadas de graça pelos próprios artistas) e no catálogo comercial do iTunes.
- **Músicas completas no app:** as faixas comerciais tocam inteiras pelo player oficial do YouTube, dentro do GHMusic. Para isso, cole uma chave gratuita da YouTube Data API em ⇄ Sincronizar → 3. Sem a chave, elas tocam uma prévia de 30s.
- **Playlists:** cole o link de uma playlist pública do Spotify para importá-la.
- **Fila:** o ＋ de cada disco coloca a música para tocar em seguida.
- **Baixar:** aparece nas faixas do Audius cujo artista liberou o download.
- **No aparelho:** toca MP3, FLAC, M4A, OGG e WAV do seu PC ou celular. Nada é enviado para a internet.
- **Favoritas e Sincronizar:** um código leva favoritas, playlists e a chave do YouTube de um aparelho para o outro.

- **Letras:** ao tocar uma música abre a tela "Tocando agora" com a letra acompanhando o tempo (base aberta [LRCLIB](https://lrclib.net)). Os botões − / + ajustam se a letra estiver adiantada ou atrasada.
- **Offline:** músicas do Audius e arquivos do aparelho podem ser baixados e tocam sem internet (aba Baixadas). Músicas comerciais não podem ser baixadas.
- **Configurações** (engrenagem): tema claro/escuro, cor de destaque, fonte, tamanho do texto, animações, idioma (português, inglês, espanhol), volume e mais.

## Como criar a chave do YouTube (grátis, uma vez)

1. Abra o [Google Cloud Console](https://console.cloud.google.com/) e crie um projeto.
2. Em *APIs e serviços → Biblioteca*, ative a **YouTube Data API v3**.
3. Em *Credenciais → Criar credenciais → Chave de API*, copie a chave (começa com `AIza`).
4. No GHMusic, abra ⇄ Sincronizar, cole a chave no passo 3 e clique em Salvar.

A cota grátis permite cerca de 100 músicas novas por dia. Cada música fica guardada no app, então tocar de novo não gasta cota.

## Como usar

- **Windows:** dê dois cliques em `dist/GHMusic.exe` (portátil, não precisa instalar).
- **Android:** instale `GHMusic.apk` (permita "instalar apps desconhecidos" quando o Android pedir).

## Como gerar de novo

```
npm install
npm run dist   # gera dist/GHMusic.exe
npm run apk    # gera GHMusic.apk (precisa do JDK 21 e do Android SDK; veja JAVA_HOME/ANDROID_HOME)
```

## Licença

MIT, veja [LICENSE](LICENSE).
