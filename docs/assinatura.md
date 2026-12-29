# Como as versões são assinadas

## Android

O `GHMusic.apk` publicado é o build `debug` do Gradle com o modo de depuração **desligado** (`debuggable false`),
assinado com a chave `~/.android/debug.keystore` do computador do autor. É a mesma chave desde a primeira versão.

- O Android só atualiza por cima se a chave for a mesma. Trocar de chave obrigaria todo mundo a desinstalar e perder a biblioteca.
- **Guarde uma cópia de `debug.keystore` fora do computador.** Sem ela não há como publicar atualização para quem já instalou. Nunca envie o arquivo para o repositório.
- APKs gerados em outro computador (inclusive pelo GitHub Actions) têm outra chave: servem para testar, não para atualizar o oficial.
- Para depurar pelo computador, gere com a variável `GHM_DEBUG=1`.

## Windows

O `.exe` não tem certificado de assinatura. O app só instala uma atualização se ela vier do endereço das releases deste
repositório e o SHA-256 bater com o publicado pelo GitHub.

## Publicar uma versão

1. Subir o número em `js/14-boot.js` (`APP_VERSION`), `package.json` e `android/app/build.gradle` (`npm test` confere os três).
2. `npm test`, `npm run dist`, `npm run apk`.
3. Criar a release `vX.Y.Z` no GitHub com `GHMusic.exe` e `GHMusic.apk`.
4. `node latest-json.js`, e enviar `docs/latest.json`.
