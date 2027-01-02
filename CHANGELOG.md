# O que mudou em cada versão

## 3.0.2 (2027-01-02)

- A velocidade escolhida não volta mais ao normal ao sair do app, apagar a tela ou trocar de música, também no YouTube e no SoundCloud.
- Trocar de aba não mostra mais a tela antiga por cima da nova, nem esconde o player.
- Android: a atualização tenta de novo sozinha e continua de onde parou se a internet cair; se o aparelho barrar a instalação silenciosa, pede a confirmação normal; e continua sozinha depois que você dá a permissão.
- A janela de atualização mostra uma imagem própria de cada versão, com o que há de novo nela.
- Corrigido: o menu de velocidade ficava encostado na borda de baixo.

## 3.0.1 (2027-01-02)

- A fila pode ser reorganizada: arraste pela alça à esquerda de cada música, ou use as setas do teclado nela. Se o aleatório estiver ligado, ele é desligado para valer a sua ordem.
- No quadro "Tocando agora" a letra acompanha a música com a tela dela fechada, e tocar numa linha leva até lá.
- Texto legível com qualquer capa, até toda branca.
- Janelas e menus quase opacos em todos os estilos, e todos com animação ao abrir e fechar.
- Corrigido: no Imersivo, a Home podia abrir já rolada, escondendo o destaque.
- Corrigido: o aviso do aparelho cobria o quadro do Trilho, e o menu de velocidade aparecia cortado.
- Corrigido no PC: no estilo Imersivo, os botões do menu do topo (Home, Em alta, Playlists…) não respondiam ao clique.

## 3.0.0 (2027-01-02)

- Visual todo novo, aberto no estilo Imersivo; o estilo Vidro traz os menus embaixo, ao lado do player.
- Home, Playlists, Favoritas, Buscar e as outras telas ganharam listas feitas com o que você ouve, seus artistas, sua semana em gráfico, gêneros para explorar e músicas liberadas para baixar.
- O DJ mostra o que está tocando, o que vem a seguir e rádios dos seus artistas.
- Configurações em duas colunas no PC, com todos os idiomas à vista e as novidades da versão.
- Seis estilos novos da família Galeria, com o player ao lado e as capas numa parede: Galeria, Galeria noturna, Museu, Polaroid, Cor viva e Jornal. Ficam em Configurações → Aparência, com miniaturas.
- Estilo Trilho: menu fino na lateral e o que toca num painel, com letra e próximas da fila.
- Estilo Imersivo (padrão): a capa toma a tela e o que toca vira o destaque da Home.
- A tela da música mostra a capa gigante, sumindo no fundo.
- Menos memória no PC: cerca de 60 MB a menos logo ao abrir.
- Menu do perfil no topo, botão de voltar ao topo e setas nas fileiras de capas.
- No celular, a barra do player ficou só com o essencial; os outros controles estão na tela da música, a um toque.
- Nada fica por cima de nada: o DJ e o botão de voltar ao topo foram para o cabeçalho, os botões da janela têm lugar reservado e o tamanho do texto reorganiza a tela inteira.
- Janela de atualização com barra de progresso, e agora dá para cancelar o download.
- Quem nunca mexeu na aparência passa para o visual novo; quem escolheu tema, cor, fonte ou fundo fica com a escolha, no estilo Vidro. O estilo "Clássico" traz de volta a fonte e o fundo antigos.
- Corrigido: trocar de tela enquanto "Em alta" carregava podia misturar as listas.

## 2.7.4 (2027-01-01)

- Dá para trocar o áudio de uma música pelo arquivo que você preferir: no menu da música, **Editar música → Trocar o áudio**. O nome, a capa e o lugar nas playlists continuam os mesmos.
- A letra é procurada de novo para a duração da versão nova.
- **Voltar ao original** desfaz a troca.

## 2.7.3 (2026-12-31)

- O selo COMPLETA só aparece quando o app já achou a música inteira. Quando só existe a prévia, ele diz PRÉVIA 30s; música ainda não procurada mostra a duração.
- Mais músicas tocam inteiras: o app reconhece vídeos publicados pela gravadora ou pelo compositor quando a duração bate e o artista ou o álbum está nos créditos, e a busca não esconde mais músicas com palavrão.
- Música não encontrada é procurada de novo depois de uma semana; antes ficava na prévia para sempre.
- Músicas do SoundCloud que só liberam 30 segundos usam a versão inteira do YouTube, quando existe.
- A tela da música avisa quando está tocando só a prévia.

## 2.7.2 (2026-12-30)

- O app agora tem uma aba Idioma nas configurações: inglês, português ou espanhol com um toque, e a lista completa logo abaixo.
- Em inglês, tudo fica em inglês: também o mini player do PC e, no Android 13 ou mais novo, os avisos, o widget e o atalho do sistema.
- As novidades de cada versão passam a sair em português e em inglês.
- Corrigido: escolher um idioma logo na primeira abertura podia ser desfeito pela detecção automática do país.

## 2.7.1 (2026-12-29)

- Segurança no Windows: só a página do app usa as funções sensíveis, a atualização só aceita arquivos deste repositório, a janela não abre outros arquivos, as permissões ficaram só as que o app usa e da área de transferência só sai chave do Google ou link de playlist.
- Corrigido: a chave do YouTube copiada agora é mesmo apagada da área de transferência depois de salva.
- Novo documento de segurança (SECURITY.md).
- Código reorganizado, sem mudança na tela.

## 2.7.0 (2026-12-28)

- Apresentação curta na primeira abertura (a janela da chave do YouTube não abre mais sozinha).
- Quando uma música não toca, o app agora avisa em vez de ficar parado.
- Redes lentas: buscas e sincronização desistem depois de um tempo, com mensagem.
- Mais segurança: só o código do app roda na tela; o APK não permite mais depuração pelo cabo.
- Instalador do Windows menor (120 → 113 MB) e APK menor (5,6 → 4,6 MB).

## 2.6.8 (2026-12-22)

### 2.6.8

- **Agora dá para editar o nome, o artista e a capa de uma música.** Abra o menu da música (os três pontos, ou o ＋ no disco) e toque em **Editar música**. A capa pode vir da galeria no celular ou das pastas do Windows no PC.
- **Voltar ao original** desfaz tudo quando você quiser.
- Renomear não muda qual música toca: a busca do áudio e da letra continua usando o nome de origem.
- A edição fica guardada no aparelho onde foi feita. O nome novo acompanha as playlists sincronizadas; a capa escolhida não.

## 2.6.7 (2026-12-11)

### 2.6.7

- **A música não para mais quando o celular fecha o app em segundo plano.** Alguns celulares (Xiaomi/POCO e outros) encerram o app ou a página dele para economizar memória. Agora:
  - se o sistema encerrar só a página, o app a recria e a música volta a tocar sozinha do mesmo ponto;
  - se fechar o app inteiro e você abrir de novo logo depois, ele continua a música de onde estava.
- **A velocidade escolhida fica salva.** Acelerada ou desacelerada, ela não volta mais para a normal ao reabrir o app.
- Na primeira música, o app pede uma vez, pelo aviso do próprio Android, para não ser restringido pela economia de bateria. Aceite: é o que impede o celular de fechar o app.

## 2.6.6 (2026-12-09)

### 2.6.6

- **Importar músicas do aparelho ficou mais resistente.** Cada arquivo agora é lido por inteiro antes de ser guardado, e o app reabre o armazenamento se a conexão tiver caído.
- **O aviso agora diz o motivo real.** "Sem espaço" só aparece quando falta espaço mesmo. Se não der para ler o arquivo ou para guardar, o aviso explica qual foi o caso e fica mais tempo na tela.
- **Textos sobrepostos:** os acentos dos títulos grandes não invadem mais a linha de cima (como em "Músicas baixadas"), e o número em destaque na Home não encosta mais na palavra ao lado.
- A playlist "Músicas baixadas" e as playlists vazias não mostram mais a frase "Nenhuma música desta playlist pode ser baixada".

## 2.6.5 (2026-12-08)

### 2.6.5

- **PC: o ícone fixado na barra de tarefas continua funcionando depois das atualizações.** O app se instalava numa pasta diferente a cada versão; agora usa sempre a mesma. Não é preciso fixar de novo: esta atualização ajusta o ícone que você já fixou. Se mesmo assim o Windows mostrar "Problema no Atalho", desafixe e fixe uma única vez.
- No celular não muda nada.

## 2.6.4.1 (2026-12-07)

### 2.6.4.1

- **Barrinha do cursor dentro da letra, resolvido.** Em algumas fontes (Bebas Neue, Space Grotesk, Syne, Caveat, JetBrains Mono e a Segoe UI), o campo de busca inclinava as letras e o cursor caía em cima da última. Agora o campo de busca usa letras retas nessas fontes. Georgia e Fraunces, que têm itálico de verdade, continuam como antes.
- O aviso de atualização agora entende versões de quatro números, como esta.

## 2.6.4 (2026-12-07)

### Música errada
- Corrigido o caso de clicar numa música e tocar outra. Havia três causas: (1) um arquivo seu com título parecido ou de outro artista podia tocar no lugar; agora o artista tem que bater e o título tem que ser praticamente o nome todo; (2) clicar numa música da fila que já tinha mudado de lugar tocava a última da fila; (3) clicar numa lista que mudou enquanto você olhava podia pegar a posição errada. Agora o app toca exatamente a música em que você tocou.
- Não consegui ver no seu vídeo qual música você tocou antes de a errada começar. Se ainda acontecer, me diga qual música foi.

### Perfil (aba Conta)
- Foto de perfil (da galeria do celular, incluindo Google Fotos, ou de uma pasta do Windows), nome e @usuário. A foto é recortada em quadrado e fica leve.
- Resumo do que você já ouviu (horas, músicas, artistas, dias seguidos e medalhas) com toque para abrir as conquistas.
- A saudação da tela inicial passa a usar seu primeiro nome.
- O perfil vai junto na sincronização entre aparelhos.

### Volume
- A tela da música (celular e PC) agora tem controle de volume com botão para silenciar. Ele muda o mesmo volume do player de baixo.

## 2.6.3 (2026-12-06)

### Aparência
- Nas Configurações, os textos dos seletores (Tema, Fonte dos títulos, Fonte do texto…) não saem mais da caixa: a curva gigante dos cantos cortava o texto quando os botões quebravam em várias linhas.
- Os contornos brancos de seleção ficaram menores e mais certinhos (botão escolhido e cor de destaque).
- Testado com as fontes Impacto e Geométrica, em várias larguras de tela, no PC e no Android.

## 2.6.2 (2026-12-06)

### SoundCloud
- Músicas do SoundCloud agora podem ser aceleradas e desaceleradas (0,5× a 2×), no PC e no celular. A letra acompanha a velocidade e a escolha vale para as próximas músicas.

### Letras
- A letra ao vivo (a IA ouvindo o som do próprio app, sem microfone) agora recomeça quando você volta para a velocidade normal, em vez de ficar parada até trocar de música.
- O reconhecimento de voz não escreve mais "Music", "Música", "Aplausos" e similares como se fossem versos.

## 2.6.1 (2026-12-05)

### Conquistas
- Completou todas? Chega um nível novo, mais difícil: uma medalha por tipo valendo o dobro (200 dias seguidos, 1000 horas, 2000 músicas…). Completando esse, vem o próximo.
- O app avisa no sino quando um nível novo aparece.
- Medalha ganha agora fica ganha, mesmo que o número diminua depois (por exemplo, ao apagar uma playlist).

## 2.6.0 (2026-12-05)

### Playlists
- Ao reordenar, a música levantada acompanha o dedo (ou o mouse), as outras deslizam para abrir espaço e ela encaixa ao soltar. As setas do teclado também animam.

### Despertar com música
- Novo botão **Despertar** na tela inicial. Quando o alarme está ligado, o botão mostra a hora.

### Correções
- Android: o app podia fechar sozinho quando a reprodução mudava com ele fora da tela.
- PC: na janela bem estreita, a engrenagem não cai mais para a linha de baixo.

## 2.5.2 (2026-12-05)

### Letras: coerência sem perder a gíria
- Ao escrever, revisar e traduzir com IA, gírias, expressões regionais, palavrões e contrações da música agora são mantidos (nada de trocar por linguagem formal).
- Letras que a IA já tinha escrito são refeitas uma vez, e as traduções são geradas de novo.

## 2.5.1 (2026-12-05)

### Reconhecer música sem abrir o app (celular)
- O nome da música chega num aviso por cima do app que você está usando.
- Com token da AudD: funciona direto, mesmo com o GHMusic fora da memória.
- Sem token: o GHMusic precisa estar aberto em segundo plano; se tiver sido fechado, toque no aviso para ver o resultado.

### Letras mais coerentes
- Tradução: frases que continuam na linha seguinte agora são traduzidas juntas.
- Tradução e letra escrita por IA: o pedido à IA exige concordância, acentos e ortografia.
- Frases inventadas em trechos sem voz (“legendas por…”, “obrigado por assistir”) são descartadas.

### Velocidade
- Novas velocidades, de 0,5× a 2×, e a letra acompanha.
- No YouTube o tom agora acompanha a velocidade, com som mais limpo.

### Controles
- No PC: ícones separados para timer, velocidade, modo descanso e despertador.
- No celular: o ícone de lua virou um ícone de controles.

## 2.5.0 (2026-12-05)

### Novidades da 2.5.0

**Modo sono** (atalho "Sono" na Home)
- Música calma, tela escura e o som sumindo no último minuto.
- Escolha o tempo: 15, 30, 45 ou 60 minutos, os minutos que quiser (até 12 h) ou uma hora do relógio.
- Com a chave do YouTube: C418 (Minecraft), piano e ambiente calmos, e sucessos tranquilos.
- Sem chave: faixas calmas do Audius. Suas playlists e favoritas aparecem nos dois casos.

**Fila com hora de acabar** (atalho "Hora"): diga quanto tempo você tem e a fila para por volta dessa hora.

**Modo foco** (atalho "Foco"): blocos de concentração e pausas, com a música parando e voltando sozinha.

**Caça às repetidas** (aba Playlists): encontra músicas repetidas e tira só as que você marcar, com desfazer.

**Acelerada e desacelerada:** a velocidade fica no menu da lua, no "Tocando agora".

**Rádio desta música:** no botão ⋯ de qualquer música, monta uma fila parecida com ela.

**Visual:** os atalhos da Home viraram uma linha compacta de cinco ícones, e o menu da lua rola com o celular deitado.

Tudo explicado também na aba "Como usar".

## 2.4.0 (2026-12-05)

### Novidades da 2.4.0

**Jogo "Qual música é essa?"** (botão na Home)
- Toca um trecho de 10 segundos e você escolhe entre quatro músicas. São 10 perguntas.
- Só entram músicas das suas playlists e favoritas, e outras parecidas com elas (em geral 7 e 3).
- Quanto mais rápido você acerta, mais pontos. O app guarda o seu recorde.
- Com o DJ ligado e uma chave de IA, a IA escolhe as músicas e as alternativas de acordo com o seu gosto. Sem chave o jogo funciona igual.
- O jogo não mexe na fila, no histórico nem no tempo ouvido, e a sua música volta quando você fecha.
- Explicado também na aba "Como usar".

## 2.3.1 (2026-12-05)

### Novidades da 2.3.1

**Menus com a cara do app** (no lugar dos do Android e do Windows)
- Escolha de playlist do despertador, IA do DJ e idioma.
- Relógio do despertador: mesmo mostrador do celular, com as cores do app; dá para digitar o horário.
- Seletor da cor de destaque.
- Menu do botão direito no PC (recortar, copiar, colar, selecionar tudo).

**Despertador: escolha quando toca**
- Uma vez, todos os dias, de segunda a sexta, só no fim de semana ou os dias que você marcar.
- O app mostra o próximo dia em que vai tocar.
- Despertadores já ligados continuam funcionando.

## 2.3.0 (2026-12-04)

### Novidades da 2.3.0

**Reconhecer música (tipo Shazam)**
- Botão na Home e na Busca. No PC o app ouve o som do computador; no celular, o microfone ou o som de outro app (Android 10+).
- Atalho nos controles rápidos e widget na tela inicial, para reconhecer sem sair do TikTok.
- De graça, funciona com trechos cantados. Alguns apps não deixam capturar o som: aí use o microfone, sem fone.
- Opcional: token da AudD (serviço pago) para reconhecer pelo próprio som.

**Achar pela letra:** escreva um trecho que você lembra.

**Playlists:** fixar no topo, pastas, procurar dentro da playlist e reordenar arrastando.

**Nunca mais tocar:** bloqueie uma música ou um artista; a fila e o DJ pulam.

**Despertador com música:** volume subindo, soneca e repetição diária.

**Modo descanso:** capa grande, relógio e letra quando ninguém está mexendo.

**Conquistas:** medalhas por dias seguidos, artistas, horas ouvidas e mais.

**Como usar:** a aba explica todas as novidades.

**Correções:** o app não congela mais enquanto transcreve no aparelho, e a transcrição detecta o idioma em vez de presumir inglês.

## 2.2.3 (2026-12-04)

### Correção da 2.2.3

**A música não pausa mais sozinha com o aviso de “outro app”**
- Celular: o app contava o próprio player antigo como outro aplicativo ao trocar de música (acontecia sempre ao ir para uma faixa do SoundCloud). Agora ele reconhece os próprios players e nunca pausa sozinho com o GHMusic na tela.
- Outro app que começa a tocar com o GHMusic em segundo plano continua pausando a música, e ela volta quando ele para.
- PC: sons passageiros de outros programas (menos de 1,5 s) não pausam mais, e pausar pela tecla ou pelo fone não mostra mais esse aviso.

## 2.2.2 (2026-12-04)

### Novidades da 2.2.2

**SoundCloud**
- Músicas do SoundCloud agora tocam a própria faixa, no player oficial do SoundCloud. Antes eram puladas e o app trocava de música.
- O botão de vídeo mostra o player do SoundCloud.

**O app não troca mais a música que você escolheu**
- Se a música escolhida não puder tocar, o app avisa e espera, sem pular.
- Se você escolher outra enquanto o DJ pensa, a sua continua; o set do DJ entra na fila.
- Apertar "próxima" duas vezes no fim da fila não faz o DJ avançar duas vezes.

**Outras correções do DJ**
- O próximo bloco preparado não é mais reaproveitado numa fila diferente.
- Com nomes de artista desconhecidos, o DJ volta ao seu gosto em vez de puxar um artista nada a ver.
- A música não volta ao volume cheio no meio de uma fala do DJ.

## 2.2.1 (2026-12-04)

**GHMusic 2.2.1**

- **Agora o PC também controla o celular:** com a música tocando no celular, o player do PC acompanha ao vivo. Pausar, tocar (também com a barra de espaço), pular, voltar, arrastar a barra e o volume do player agem no celular. “Tocar aqui” traz a música para o PC.
- O celular continua atendendo o controle em segundo plano, inclusive por alguns minutos depois de pausado.
- O menu “Como usar” explica o controle nos dois sentidos.

Atualize o PC e o celular.

## 2.2.0 (2026-12-04)

**GHMusic 2.2.0**

- **Controle o PC pelo celular:** pausar, tocar, pular, voltar, arrastar a barra e mudar o volume do PC sem trazer a música para o celular. “Tocar aqui” agora é um botão separado, na janela de aparelhos.
- **Timer para dormir:** na tela da música, toque na lua: 15, 30 ou 60 minutos, ou ao fim da música. O volume diminui antes de pausar.
- **Gestos no player:** deslize para os lados para trocar de música, para cima para abrir a tela da música, e dê dois toques na capa para favoritar.
- **Novo menu “Como usar”** em Configurações, explicando as principais funções do app.
- Correção: acompanhando o PC, o celular sem música própria agora abre a tela da música.

Para o controle remoto funcionar, atualize o PC e o celular.

## 2.1.4 (2026-12-04)

- Celular: quando a música toca no PC, o player do celular mostra a mesma música e o mesmo ponto, ao vivo.
- Play, próxima ou anterior no celular trazem a música para ele e param no PC.
- Atualize os dois aparelhos.

## 2.1.3 (2026-12-04)

- Sincronização do tempo ouvido: o PC e o celular agora mostram o mesmo total (antes, cada um ficava preso numa cópia antiga do outro).
- Atualize os dois aparelhos para o total ficar igual.

## 2.1.2 (2026-12-04)

- Celular: a música volta em cerca de 1 segundo depois que você sai do TikTok, YouTube ou outro app (antes, de 5 a 10 segundos).

## 2.1.1 (2026-12-04)

- Capas das músicas e playlists aparecem mesmo sem internet (precisam ter carregado uma vez com internet).
- Capas do Audius que não carregavam agora vêm do servidor oficial.
- Atualizar a página: deslize o dedo para baixo no celular ou aperte F5 no PC.
- Celular: depois que você sai de um app de música ou vídeo, a música volta com uma abertura suave.
- Novas animações na saída de avisos, janelas, painéis e ícones.
- Textos que ficavam sobrepostos com o teclado aberto foram corrigidos.

## 2.1.0 (2026-12-03)

### GHMusic 2.1.0

- **Tocando em…** o player mostra em qual aparelho a música está tocando (computador, celular, caixa de som, carro, fone ou headset).
- **Conectar a um dispositivo:** novo botão no player para passar a música entre o PC e o celular. Os dois precisam estar com o GHMusic aberto e com a sincronização ligada.
- **Bluetooth:** os aparelhos de áudio conectados aparecem na lista, com um ícone para cada tipo.
- **Mini player (PC):** botão de personalização com formato (barra, pílula, cartão, compacto), fundo, opacidade, tempo e favorito.
- **DJ:** o ícone não fica mais atrás do player.

## 2.0.4 (2026-12-03)

### Novidades
- **Retrospectiva maior:** a música que ficou no repeat, um calendário do seu ano (melhor dia, maior sequência), seu perfil de ouvinte e a comparação com o ano anterior.
- **Mini player (PC):** agora mostra o tempo atual, a posição e a duração da música.

### Correções
- O botão Voltar do celular volta para a tela anterior em vez de fechar o app.
- O ícone de "traduzindo" não vira mais uma bola.
- Os avisos aparecem por cima da letra, da Retrospectiva e das janelas.
- Link de playlist do GHMusic funciona no campo de importar.
- Compartilhar a Retrospectiva no Android e salvar como playlist sem duplicar.
- "Transferir por código" deixou de ter o mesmo nome da sincronização automática.

## 2.0.3 (2026-12-03)

### Consertos
- **Compartilhar playlist:** playlists grandes agora geram um link curto. Antes o link era cortado no celular e não abria no PC. Ao copiar, o aviso aparece em cima do botão.
- **Abas "refrescando":** a sincronização só redesenha a tela quando algo mudou de verdade.

Para abrir um link curto, o outro aparelho precisa estar na 2.0.3 ou mais nova. A playlist enviada fica guardada cifrada no servidor de sincronização; só quem tem o link consegue ler.

## 2.0.2 (2026-12-03)

### GHMusic 2.0.2

**Corrigido: "Não deu para baixar. Tente de novo." ao procurar atualização**
- O app perguntava ao GitHub por uma porta que aceita só 60 consultas por hora por internet. PC e celular no mesmo Wi-Fi dividem esse limite; quando acabava, os dois mostravam o erro.
- Agora, se essa porta recusar, o app lê os dados da última versão de um arquivo do próprio repositório, que não tem esse limite. O arquivo baixado continua sendo conferido pela impressão digital (SHA-256) antes de instalar.

**Importante para quem está na 2.0.1 ou anterior:** a correção só vale depois de instalar a 2.0.2. Se o erro aparecer agora, espere até 1 hora e tente de novo, ou baixe o arquivo nesta página.

## 2.0.1 (2026-12-03)

### GHMusic 2.0.1

**Sincronização muito mais rápida entre celular e PC**
- Antes, uma mudança podia levar até 2 minutos para aparecer no outro aparelho. Agora aparece em poucos segundos (no máximo ~8 s com os dois apps abertos).
- O app envia a mudança 1 segundo depois que você a faz (antes eram 6 s) e procura mudanças do outro aparelho a cada 8 s (antes era a cada 2 min). Ao abrir o app, ele também sincroniza na hora.
- Corrigido: depois de parear um aparelho com o app já aberto, a busca automática só começava ao reiniciar o app. Agora começa no momento do pareamento.
- Corrigido: uma mudança feita enquanto outra ainda estava sendo enviada podia ficar parada até a próxima busca; agora vai logo em seguida.

## 2.0.0 (2026-12-03)

### GHMusic 2.0.0

**Celular e PC sincronizados**
- Ative em Configurações › Conta › Sincronizar aparelhos e, no outro aparelho, toque em "Entrar com código". O que você faz num aparece no outro: playlists (criar, editar, apagar), favoritas, aparência (tema, cores, fontes…), tempo ouvido (as horas somam os dois aparelhos), histórico do DJ, gosto musical e ajustes de tempo das letras.
- Criptografado de ponta a ponta: o servidor só guarda um pacote que nem ele consegue ler. A chave nasce do seu código de pareamento, que fica só nos seus aparelhos.
- As mudanças chegam quando você abre o outro aparelho (ou em até 2 minutos, se ele já estiver aberto). Se os dois mudarem ao mesmo tempo, o app junta as duas mudanças: nada se perde.
- Por segurança, as chaves do YouTube e da IA não são sincronizadas.

**Home: lançamentos dos seus artistas**
- Nova seção com os álbuns, EPs e singles que os artistas que você mais ouve lançaram nos últimos 45 dias, com o selo "Novo" e "há X dias". Sem novidade, a Home fica como sempre. Dá para desligar em Configurações › Aparência.

**Busca de artistas com foto**
- A bolinha do artista na busca (e na Home) mostra a foto dele, não a inicial. A página do artista também abre com a foto.

**Adicionar a uma playlist pelo player**
- Novo botão ⊕ ao lado do título, na barra do player e na tela da música.
- O menu mostra em quais playlists a música já está ("✓ Já está em: …"), mesmo se ela foi adicionada vinda de outra fonte (Spotify, Deezer, iTunes). Tocar numa playlist marcada tira a música dela.

**Mais animações**
- Ao trocar de aba, a tela antiga sai enquanto a nova entra.
- Ao trocar de música, a capa entra com movimento, e o play dá um pulinho ao tocar/pausar.
- Ao pôr uma música na fila, o ícone da fila pula com um "+1" e a música entra deslizando no painel; ao tirar, ela sai deslizando.
- Ao adicionar a uma playlist, o ⊕ pula com um ✓.

## 1.9.5 (2026-11-30)

### GHMusic 1.9.5

**Letras por IA muito mais certas (ex.: Rap do Obanai)**
- As letras transcritas por IA saíam com palavras ouvidas errado ("Portelo chuvoso"), porque cada trecho de 20 s ia sem contexto. Agora a IA recebe o nome da música, do artista e o fim do trecho anterior (acerta nomes como Obanai, Kuina, Roronoa Zoro), e o idioma fica travado no da música.
- No fim, a IA de texto relê a letra inteira e corrige as palavras ouvidas errado pelo sentido, pela rima e pelos nomes do anime, sem mudar o tempo das linhas.
- As letras transcritas pelas versões antigas são refeitas sozinhas com o método novo.

**Letra mesmo quando a IA não ouve áudio**
- Com IA que só lê texto (Claude, NVIDIA, DeepSeek, Grok…) ou sem nenhuma chave, o próprio aparelho ouve a música: o Whisper roda no PC ou no celular, de graça e sem internet depois de baixado.
- No PC usa o modelo mais preciso (~250 MB); no celular, um mais leve (~80 MB, só pelo Wi-Fi). É baixado uma vez, e cada arquivo é conferido pela impressão digital publicada.
- Com chave de qualquer IA, ela ainda revisa as palavras.
- O Whisper às vezes "trava" repetindo uma frase (ex.: "E aí" várias vezes). O app detecta e refaz esse trecho.

**Voz do DJ no celular: masculina e natural**
- O celular agora usa a mesma voz neural masculina do PC (Piper, voz "faber" em português), gerada no próprio aparelho, no lugar da voz robótica do sistema.
- É baixada uma vez pelo Wi-Fi (~100 MB) e conferida. Até terminar, o DJ usa a voz do sistema.

**Outros**
- Os downloads grandes tentam de novo sozinhos se a rede cair no meio.

## 1.9.4 (2026-11-30)

### GHMusic 1.9.4

**Importar do SoundCloud por link**
- Cole no mesmo campo do Spotify (aba Playlists, ou dentro de uma playlist):
  - link de uma música;
  - link de álbum/playlist ("sets");
  - link curto do app de celular (on.soundcloud.com).
- Álbum ou playlist vira uma playlist no app, com nome, capa e todas as músicas na ordem. Importar de novo atualiza em vez de duplicar.
- O app separa "Artista - Música" (comum nos títulos do SoundCloud) para achar a versão inteira no YouTube e a letra certa.
- As músicas do SoundCloud também vão junto no compartilhar e na sincronização entre aparelhos.

**Sem introdução do YouTube atrapalhando a letra**
- O app consulta o SponsorBlock, uma base pública e colaborativa que marca introduções, falas, "se inscreva" e créditos nos vídeos, e pula esses trechos sozinho. Se o vídeo tiver introdução, ele já abre direto na música, e no final falado passa para a próxima.
- Só pula o que o vídeo tem a mais que a música oficial. Se a "introdução" faz parte da própria música (o vídeo tem o mesmo tamanho), ela toca normalmente.
- A barra de tempo, a letra, a sincronia automática e a letra por IA contam só a música, então a letra fica no tempo certo.
- A consulta é anônima: o SponsorBlock não fica sabendo qual música você ouve.
- Ao repetir uma música, ela recomeça do início (antes o YouTube podia retomar do meio).

## 1.9.3 (2026-11-30)

### GHMusic 1.9.3

**Detecção do país (idioma automático) muito mais precisa**
- Alguns bancos de dados de IP colocam IPs de operadoras brasileiras como se fossem dos EUA, e o app guardava esse erro por 7 dias. Por isso aparecia "EUA" mesmo no Brasil e sem VPN.
- Agora o app usa primeiro o fuso horário do aparelho, que o sistema ajusta pelo lugar onde você está (ex.: America/Sao_Paulo = Brasil). Ele não erra com IP de operadora nem com VPN.
- Se o fuso não for reconhecido, o app consulta 3 serviços de IP ao mesmo tempo e vale a maioria.
- O país fica guardado por 1 dia (antes 7) e é refeito se o fuso mudar.
- O "EUA" errado guardado é descartado na atualização.
- Escolher "Automático" de novo nas Configurações também refaz a detecção na hora.
- Continua guardando só o código do país, nunca o IP.

## 1.9.2 (2026-11-30)

### GHMusic 1.9.2

**Sempre a música de verdade, nunca karaokê**
- Antes o app escolhia o vídeo do YouTube só pela duração, e um karaokê tem a mesma duração da música. Por isso algumas músicas (principalmente raps de anime) tocavam a versão karaokê ou instrumental.
- Agora cada vídeo é conferido pelo título e pelo canal antes de tocar. São recusados: karaokê, instrumental, playback, cover, remix, versões aceleradas ou lentas, nightcore, 8D, reação, tutorial, YTP, edições, ao vivo, ensaio, remake e versões de 1 hora (a não ser que a própria música tenha isso no nome).
- O vídeo precisa ter o nome da música e ser do artista: o canal dele, inclusive VEVO e "Artista - Topic", ou o nome dele no título. A duração também precisa bater.
- O canal oficial vem primeiro. Ex.: "Rap do Zoro" → canal 7 Minutoz; "Rap do Obanai" → Snow Beats - Topic.
- Se não existir a versão certa no YouTube, o app toca a prévia de 30 s em vez de uma versão errada.
- As músicas que já tinham um vídeo guardado são conferidas de novo sozinhas. Se o guardado era karaokê, o app busca outro.

**Tirar músicas da fila**
- Cada música da fila tem um X para tirar (no PC aparece ao passar o mouse; no celular fica sempre visível).
- "Limpar" esvazia a seção inteira. A música que está tocando continua.
- Com a fila limpa, quando a música acabar o player para, ou o DJ automático continua com músicas novas se estiver ligado. Ele não volta para as músicas que já tocaram.
- O DJ automático não repete mais a mesma música vinda de outra fonte.

## 1.9.1 (2026-11-30)

### GHMusic 1.9.1

**Playlists no modo "Lista" com layout novo**
- Antes, as playlists usavam o mesmo molde das músicas, com colunas estreitas para coração e adicionar. Por isso o status de download ficava espremido, uma palavra por linha.
- Agora cada playlist é uma linha limpa: capa, nome e quantidade de músicas à esquerda. O status de download ("✓ Baixada" ou "↓ 22 de 40 tocam sem internet") aparece como uma etiqueta numa linha só, à direita.
- No celular a etiqueta fica embaixo da quantidade de músicas, e nomes longos terminam em "…".
- Clicar em qualquer parte da linha (ou do cartão, nos outros modos) abre a playlist.
- Conferido no PC e no celular, nos modos Grade, Compacta e Lista, sem nada sobreposto.

## 1.9.0 (2026-11-30)

### GHMusic 1.9.0

**Fila no estilo do Spotify**
- A aba "Fila" saiu do menu. No lugar entrou um ícone de fila na barra do player e na tela da música, ao lado do repetir.
- O ícone abre um painel com duas abas, "Fila" e "Tocado recentemente":
  - **Tocando agora**, com a música atual destacada.
  - **Próximas na fila**: as que você adicionou.
  - **Próximas de: …**, com o nome da playlist, do álbum, do artista ou da busca.
- Toque numa música para pular para ela. No "…" você adiciona a uma playlist.
- No PC o painel fica ao lado, e a página e a letra se ajustam para não ficar nada por baixo. No celular a fila abre em tela cheia.

**Busca na lupa**
- A aba "Buscar" virou um ícone de lupa no topo, ao lado das notificações.

**Configurações organizadas por tema**
- Abas: Conta, Aparência, Animações, Letras, Reprodução, DJ e IA, Geral e Atualizações.
- O título, o X para fechar e as abas ficam presos no topo, mesmo rolando a lista.

**Celular**
- O botão Voltar do Android agora fecha a camada de cima, uma de cada vez: janela, fila, painéis, Retrospectiva e tela da música. Antes ele saía do app mesmo com a tela da música aberta.

**Testes**
- Animações só com movimento e transparência: 140+ fps no PC, sem nenhum quadro acima de 16 ms.
- Sobreposição de textos conferida em português, inglês, espanhol e alemão, no PC e no celular. Botões com textos longos agora quebram a linha.

## 1.8.16 (2026-11-30)

### GHMusic 1.8.16

**Login do Google para criar a chave do YouTube (PC)**
- O Google bloqueava o login na janela dentro do app ("Não foi possível fazer o login: esse navegador ou app pode não ser seguro"). Essa é uma regra do Google para todos os apps.
- Agora os botões "Abrir o Google Cloud" e "Abrir a página de chaves" abrem no seu navegador padrão, onde o login funciona normalmente.
- Depois é só copiar a chave: o GHMusic percebe sozinho, testa com o YouTube e guarda criptografada. Também dá para colar no campo.
- No celular nada muda: lá já abria na aba do Chrome, que o Google aceita.

## 1.8.15 (2026-11-29)

### GHMusic 1.8.15

**A IA escreve letras também no celular (músicas do YouTube)**
- Quando nenhuma fonte acha a letra, a IA ouve a música enquanto toca e escreve a letra no tempo certo (linhas a cada 20 s). Antes isso só funcionava no PC.
- No celular, na primeira vez em cada abertura do app, o Android pede autorização para "gravar ou transmitir". O GHMusic ouve só o som dele mesmo; nada é guardado além da letra. A música volta a tocar sozinha depois do aviso.
- No PC conferi que o som capturado chega certo à IA.
- Funciona com chaves de ChatGPT, Groq, Mistral, Together AI, Fireworks, Gemini e OpenRouter. Pode desligar em Configurações › "Letra ao vivo por IA".

**Letras sem tempo agora rolam com a música**
- Letras que vêm sem marcação de tempo (Genius, lyrics.ovh) ficavam paradas. Agora as linhas são distribuídas pela música e a letra rola sozinha.
- O tempo é aproximado: toque na linha que está sendo cantada para acertar o resto.

**Bugs corrigidos**
- No celular, o aviso de autorização da sincronia automática da letra pausava a música. Agora ela continua.
- Varredura completa no PC e no celular (abas, busca, player, letra, tradução, playlists, temas, idiomas, DJ, retrospectiva): nenhum erro do app encontrado.

## 1.8.14 (2026-11-29)

### GHMusic 1.8.14

**Tradução com IA reconhece o idioma de cada linha**
- Antes de traduzir, a IA identifica sozinha o idioma de cada linha (francês, árabe, inglês, espanhol, árabe escrito com letras latinas…) e traduz a partir dele.
- O app parou de mandar à IA um "idioma da música" que podia estar errado (ex.: chamar de árabe uma música quase toda em francês).
- Traduções com IA guardadas pelas versões anteriores são refeitas sozinhas quando você abre a música.

## 1.8.13 (2026-11-29)

### GHMusic 1.8.13

**Traduções das letras corrigidas em todas as músicas (celular e PC)**
- Causa: na 1.8.11 o app dizia ao tradutor um idioma só para a letra inteira. Quando a música misturava idiomas, ou o idioma era reconhecido errado, o tradutor lia o texto como se fosse de outra língua e inventava frases ("Diz uma bela xícara"). Agora o idioma é reconhecido em cada linha, como antes.
- Linhas curtas ("Vi", "Sí") eram adivinhadas como outra língua. Agora usam o idioma da música e saem certas ("Vi" → "Eu vi").
- O tradutor reserva também passou a reconhecer o idioma de cada linha.
- Todas as traduções guardadas pelas versões anteriores são refeitas sozinhas. Basta abrir a música de novo.

Dica: gírias (ex.: "no cap", "I ghost") só saem naturais na opção "✦ Traduzir com IA". O tradutor grátis traduz ao pé da letra.

## 1.8.12 (2026-11-29)

### GHMusic 1.8.12

**Traduções certas de novo (celular e PC)**
- A 1.8.11 mandava a letra inteira ao tradutor com um idioma só. Em músicas que misturam idiomas (ex.: francês com versos em árabe) as linhas do outro idioma saíam sem sentido. Voltou a detectar o idioma de cada linha, como antes. As traduções erradas guardadas são refeitas sozinhas.
- O idioma da música só muda para "árabe" (ou outra escrita) quando é a maior parte da letra.

**Tradução com IA muito melhor**
- Usa um modelo mais forte só para traduzir (no Groq: GPT-OSS 120B; se sair do ar, volta ao modelo normal sozinho).
- Instruções novas: traduz pelo sentido, gírias viram gírias brasileiras de verdade, nunca deixa palavras em inglês no meio ("You donut" → "Seu bobão", "I ghost" → "eu sumo"), traduz cada linha no idioma em que ela está e mantém exatamente o mesmo número de linhas.
- Respostas mais precisas (menos "criatividade" da IA).

## 1.8.11 (2026-11-29)

### GHMusic 1.8.11

**Letras por IA no PC, também nas músicas do YouTube**
- Quando nenhuma fonte acha a letra, a IA ouve a música enquanto toca e escreve a letra no tempo certo (linhas aparecem a cada 20 s). Quando a música está quase toda coberta, a letra fica guardada e abre direto da próxima vez, até sem internet. Dá para desligar em Configurações › "Letra ao vivo por IA".
- Conserto: uma música marcada como "sem letra" não tentava de novo a IA depois de você colocar a chave.

**Muito mais IAs aceitas**
- Novas: NVIDIA, Together AI, Fireworks, Perplexity, Cerebras, Cohere, Hugging Face, Qwen (Alibaba), Kimi (Moonshot) e SambaNova, além de Claude, ChatGPT, Gemini, Groq, OpenRouter, DeepSeek, Grok e Mistral.
- A chave é reconhecida sozinha (nvapi-, hf_, csk-, pplx-, fw_, tgp_…), e a tela diz se aquela IA também consegue ouvir a música para escrever letras.
- Escrevem letras ouvindo a música: ChatGPT, Groq, Mistral, Together AI, Fireworks, Gemini e OpenRouter. As outras traduzem e comandam o DJ.
- Se a IA aposentar o modelo padrão, o app escolhe outro modelo dela sozinho.

**Traduções com sentido (celular e PC)**
- A tradução grátis agora vai com a letra inteira como contexto e com o idioma da música informado. Antes cada linha era traduzida sozinha e o tradutor às vezes achava que gírias eram de outro idioma (ex.: "no cap" virava italiano). Traduções antigas são refeitas.

**Segurança**
- As chaves continuam criptografadas no aparelho. No PC, os pedidos às IAs só saem para os endereços oficiais de cada uma.

## 1.8.10 (2026-11-29)

### Novidades da 1.8.10

- **Letra feita por IA:** quando nenhuma fonte acha a letra, uma chave do ChatGPT ou da Groq transcreve o que é cantado, em qualquer língua (inclusive árabe), já com os tempos para acompanhar a música.
  - A letra fica guardada e depois abre sem internet.
  - Funciona com músicas baixadas, do aparelho e do Audius. As do YouTube não entregam o áudio ao app.
- **Tradução por IA:** o menu de tradução da tela da música tem a opção "✦ com IA". Ela traduz gírias e expressões pelo sentido, sem tradução literal.
- Inclui tudo da 1.8.9: links de compartilhar, chave de qualquer IA, idiomas mais rápidos, abas sem sobrepor os ícones e barra da música nova.

## 1.8.9 (2026-11-29)

### Novidades da 1.8.9

- **Compartilhar com link do GHMusic:** músicas (menu "…"), playlists, álbuns e artistas ganharam o botão Compartilhar.
  - No celular abre o menu de compartilhar do Android; no PC, o link é copiado.
  - O link abre uma página que leva direto para o GHMusic.
- **Qualquer IA:** a chave pode ser de Claude, ChatGPT, Gemini, Groq, OpenRouter, DeepSeek, Grok ou Mistral, para o DJ e para traduzir letras. O app reconhece de qual IA é a chave e mostra a lista das IAs aceitas.
- **Letra feita por IA:** quando nenhuma fonte acha a letra, uma chave do ChatGPT ou da Groq transcreve o que é cantado, em qualquer língua (inclusive árabe), já com os tempos. A letra fica guardada e depois abre sem internet. Funciona com músicas baixadas, do aparelho e do Audius.
- **Tradução por IA:** o menu de tradução tem a opção "✦ com IA", que traduz gírias e expressões pelo sentido, sem tradução literal.
- **Idiomas mais rápidos:** trocar para outro idioma leva uns 2 a 3 segundos, e não mais 15.
- **PC:** as abas não passam mais por cima do sino e da engrenagem em nenhuma língua.
- **Barra da música** mais fina e arredondada.

## 1.8.8 (2026-11-29)

### Novidades da 1.8.8

- **Muito mais animações, no PC e no celular:**
  - O título de cada aba entra subindo e saindo do desfoque.
  - O sublinhado desliza para a aba nova.
  - Os blocos da Home aparecem um depois do outro.
  - Botões e cartões reagem ao toque, e o coração pula ao favoritar.
  - Configurações, DJ e notificações abrem com movimento.
  - Ao trocar de música, nome, artista e capa entram de novo.
- **Playlists animadas:**
  - As capas giram em 3D ao passar o mouse.
  - Ao abrir, a capa chega girando e o botão de tocar dá um pulso.
  - As músicas deslizam, e a que está tocando ganha uma barrinha.
- **Mini player do PC** também animado.
- As animações extras vêm ligadas. Para mudar: Configurações → Animações (Completas, Reduzidas ou Desligadas).

## 1.8.7 (2026-11-29)

### Correções da 1.8.7

- **A música não para mais ao sair do app ou bloquear a tela (Android):** as músicas inteiras tocam pelo player do YouTube, e o Android pausava esse player quando o app saía da tela. Agora, enquanto a música toca, ela continua com o app no fundo e com a tela desligada. Pausar e dar play pela notificação também funciona.
- **Celulares Xiaomi e outros:** em Configurações → Reprodução, o botão **"Tocar sem interrupções"** pede ao Android para não restringir o GHMusic pela economia de bateria. Essa economia pode parar a música e deixar o app lento para abrir.
- **Busca maior:** mais resultados da Apple e o catálogo do Deezer, sem músicas repetidas. Com a chave do YouTube, todas tocam inteiras.

## 1.8.6 (2026-11-28)

### Novidades da 1.8.6

- **Para quando outro app toca (Android):** ao abrir o TikTok, um vídeo ou outro player, a música do GHMusic para aos poucos e não volta sozinha.
- **Artistas e álbuns:** a busca mostra o artista e os álbuns do que você digitou. O artista abre como uma playlist, com as mais tocadas no topo e os álbuns e singles embaixo. Cada álbum abre como playlist e pode ser salvo na sua biblioteca.
- **Álbuns dos seus artistas na Home**, a partir do que o DJ sabe do seu gosto.
- **Usuário novo:** em vez de sugerir artistas prontos, o app pede uma pesquisa para conhecer seu gosto.
- **DJ mais esperto:** suas pesquisas e os artistas que você abre ensinam seu gosto ao DJ. Quando uma letra não é achada pelo nome do vídeo, ele procura pelo nome oficial da música.
- **Mais animações (60 fps):** entrada das telas, animação da letra, capa tocando e barras de som, em Configurações → Animações.
- **Músicas inteiras mais fácil:** um assistente cria sua chave grátis do YouTube em 3 passos, sem sair do app. O login é feito no site do Google; o GHMusic não vê seu e-mail nem sua senha.
- **Segurança:**
  - As chaves (YouTube e Claude) ficam criptografadas no aparelho e aparecem escondidas.
  - O código de sincronização só leva a chave se você marcar.
  - As atualizações são conferidas pela impressão digital publicada no GitHub antes de instalar.

## 1.8.5 (2026-11-28)

### Correção da 1.8.5

- **Menu de tradução no celular:** a caixa "Traduzir para…" agora tem o tamanho do texto, como no PC, em vez de ocupar a largura toda. Ela abre logo abaixo do botão "Traduzir" e nunca sai da tela.

## 1.8.4 (2026-11-28)

### Correções da 1.8.4

- **Menu de tradução no celular:** o menu "Traduzir para…" saía pela borda esquerda da tela. Agora ele abre logo abaixo da barra, inteiro.
- **Músicas em russo na fonte que você escolheu:** nomes de músicas e artistas em russo apareciam na fonte do sistema. Agora usam a fonte escolhida, quando ela tem letras russas. Quando não tem (Artística, Geométrica, Elegante, Impacto e Alta legibilidade), as letras russas usam uma fonte parecida: a Artística, por exemplo, usa a Unbounded, também larga e pesada.

## 1.8.3 (2026-11-28)

### Correção da 1.8.3

- **Títulos sem palavra cortada:** a saudação da Home ("Boa madrugada.") e outros títulos grandes quebravam no meio da palavra e chegavam a ocupar 3 linhas, principalmente com a fonte Artística. Agora cada título fica em no máximo 2 linhas, sem cortar palavras, e a fonte diminui sozinha o quanto precisar para caber na tela.

## 1.8.2 (2026-11-28)

### Correção da 1.8.2

- **Botões do tempo da letra sempre visíveis no celular:** na tela da letra, os botões − e + (adiantar ou atrasar a letra) ficavam cortados quando apareciam "Traduzir" e "Trocar letra". Agora, em telas estreitas, "Traduzir" fica só com o ícone (mostra o idioma quando está traduzindo), o texto "Tocando agora" some e, se ainda faltar espaço, o ajuste de tempo passa para uma segunda linha.

## 1.8.1 (2026-11-28)

### Correções da 1.8.1

- **O app do PC abre rápido:** o .exe portátil descompactava cerca de 390 MB toda vez que abria (uns 7 segundos). Agora, na primeira vez que cada versão abre, o GHMusic se instala sozinho em `%LOCALAPPDATA%\GHMusic` e os atalhos passam a abrir essa cópia, em cerca de 1 segundo.
- **Fim do aviso "Problema no Atalho":** o atalho fixado na barra de tarefas apontava para a pasta temporária do .exe portátil, que some quando o app fecha. Os atalhos da área de trabalho, do menu Iniciar e da barra de tarefas são corrigidos sozinhos.
- **Sem tela preta:** a janela só aparece quando já está desenhada.

## 1.8.0 (2026-11-28)

### Novidades da 1.8.0

- **App no idioma do seu país:** numa instalação nova, o GHMusic vê pelo IP de que país você é e usa a língua de lá. Por exemplo, Rússia → russo, Japão → japonês, França → francês. Só o código do país fica guardado, nunca o IP.
- **Mais de 40 idiomas:** em Configurações → Idioma dá para escolher "Automático (pelo seu país)" ou qualquer idioma da lista. Português, inglês e espanhol têm textos próprios; os outros são traduzidos automaticamente na primeira vez (uns 10 segundos) e ficam guardados no aparelho.
- **Letras no seu idioma:** a tradução das letras oferece o idioma do app, qualquer que seja, e o inglês.
- **Mini player no player do app (PC):** um botão novo ao lado do volume mostra ou esconde o mini player a qualquer momento, inclusive depois de fechar no ×.
- **Correção:** ao trocar de música, a anterior às vezes voltava a tocar junto com a nova. Não acontece mais.

## 1.7.2 (2026-11-28)

### Correções da 1.7.2

- **Tradução das letras voltou a funcionar:** o tradutor grátis antigo (MyMemory) só aceita cerca de 5 mil letras por dia, umas 3 ou 4 músicas, e depois disso a tradução falhava. Agora o tradutor grátis principal é o Google Tradutor, sem esse limite, e a MyMemory fica de reserva. Nenhum pedido fica preso em "Traduzindo…".
- **Mini player do PC:** os botões (tocar/pausar, anterior, próxima, favoritar) e o × voltaram a responder. Para mudar de lugar, segure qualquer parte fora dos botões e arraste; o lugar fica salvo. O × esconde o mini até você abrir o app de novo (para desligar de vez: Configurações → Widget).

## 1.7.1 (2026-11-28)

### Correções da 1.7.1

- **Ícone novo no PC:** depois de atualizar, o Windows continuava mostrando o ícone antigo guardado em cache. Agora o app troca o ícone da barra de tarefas e atualiza o cache de ícones do Windows na primeira abertura.
- **Palavras sobrepostas:** títulos com as fontes Artística, Moderna, Geométrica, Elegante e Máquina tinham letras e linhas encostadas, por exemplo "Retrospectiva 2026" quebrando em duas linhas no celular. Ajustei a entrelinha e o espaçamento.
- **Android:** o ícone "GHm" e as novidades da 1.7.0 (widget, seção Letras, tema preto e branco) chegam ao instalar esta atualização.

## 1.7.0 (2026-11-28)

### Novidades da 1.7.0

- **Widget no Android:** capa, música, artista e os botões anterior / tocar / próxima na tela inicial. Para colocar: Configurações → Widget → "Adicionar à tela inicial" (ou segure a tela inicial → Widgets → GHMusic).
- **Mini player no PC:** uma barrinha flutuante com capa, música, favoritar e os controles. Aparece depois que você abre o app e toca uma música, quando o app está em segundo plano. Dá para arrastar, esconder no × ou mudar em Configurações → Widget (Fora do app / Sempre / Desligado).
- **Tempo das letras mais fácil de achar:** nova seção "Letras" no topo das configurações, com "Padronizar o tempo das letras" (corrige sozinho o adiantamento ou atraso em todas as músicas). No celular, tocar no tempo da letra leva direto a essa opção.
- **Tema preto e branco:** "Preto e branco" e "Branco e preto" em Tema, sem nenhuma cor (capas em tons de cinza), e o estilo pronto "Preto e branco".
- **Ícone novo:** "GHm" minimalista em Syne ExtraBold, prateado sobre preto, no PC e no Android.

## 1.6.0 (2026-11-27)

### GHMusic 1.6.0

**Sincronia automática da letra no celular**
- Nova opção em Configurações → Reprodução → "Sincronia automática da letra". Ligada, ela acerta o tempo da letra de todas as músicas ouvindo só o som do próprio GHMusic enquanto toca.
- O Android pede autorização (a janela de gravar/transmitir a tela) uma vez cada vez que o app abre, e mostra um aviso enquanto mede. O microfone não é usado; nada é gravado nem enviado.
- Com a tela bloqueada a medição para; ela volta na próxima vez que você abrir o app.
- Nas Configurações aparece se está medindo e quantas músicas já têm o tempo acertado.

**Correções**
- No Android, os avisos do sistema para o app (progresso da atualização, fim da fala do DJ) não se perdem mais quando o app abre do zero.

## 1.5.0 (2026-11-27)

### GHMusic 1.5.0

**Letra no tempo certo, sozinha (PC)**
- Enquanto a música toca, o app ouve o som que sai do computador, acha quando há voz e compara com a letra. Depois de uns 30 a 60 segundos ele acerta o adiantamento ou o atraso da letra; a música não muda em nada.
- O ajuste fica guardado por música e o app para de ouvir quando tem certeza. Nada é gravado nem enviado.
- O valor aparece como "Auto" na tela da música. Os botões − e + continuam funcionando; tocar no valor volta ao automático.
- Pode ser desligado em Configurações → Reprodução → "Sincronia automática da letra".
- No celular: os tempos aprendidos no PC vão junto no código de sincronização (Configurações → Sincronizar aparelhos).

**Rolagem da letra com limite**
- Ao rolar com o dedo ou o mouse, a letra para no primeiro e no último verso; não some mais da tela.

**Letras erradas**
- Regras mais rígidas: o título precisa bater (ou ser só uma versão, como "Ao Vivo" ou "Remastered"), o artista também, e versões com duração muito diferente são descartadas.
- Quando duas fontes concordam e a primeira discorda delas, vale a das duas.
- Novo botão "Letra errada? Trocar" na tela da música: usa a letra de outra fonte e lembra a escolha.
- Letras guardadas antes desta versão são buscadas de novo com as regras novas.

## 1.4.0 (2026-11-27)

### GHMusic 1.4.0

**Tradução da letra**
- Na tela da música, o botão "Traduzir" reconhece o idioma da letra. Em inglês oferece português; em português oferece inglês; em outro idioma, os dois.
- A tradução aparece embaixo de cada verso e acompanha a música.
- O app lembra sua escolha e traduz sozinho as próximas músicas no mesmo caso.
- Sem chave, usa um tradutor gratuito (poucas letras por dia). Com a chave do Claude em Configurações → DJ com IA, não há limite.
- Cada tradução fica guardada no aparelho.

**Letras desligadas**
- Novo botão na tela da música, e "Mostrar letras" em Configurações → Reprodução.
- Sem a letra, a capa e os controles ficam no centro da tela.

**Voz do DJ mais humana**
- No PC: voz neural que roda no próprio computador. Ela é baixada na primeira vez (cerca de 60 MB) e depois funciona sem internet.
- No Android: a melhor voz do Google instalada no celular.
- O DJ fala "DJ" como se fala hoje ("di-djêi" em português, "diyéi" em espanhol).
- A música abaixa devagar enquanto ele fala e volta depois. Botão "Testar voz" em Configurações.

**Atualizações no PC**
- O app de PC procura versão nova quando você volta para a janela e a cada 15 minutos, não só ao abrir.

**Correções**
- No Android, o motor de voz do aparelho agora é encontrado no Android 11 ou mais novo.

## 1.3.0 (2026-11-27)

### GHMusic 1.3.0

**Nova aba Home**
- Contador do tempo que você já ouviu no app. Até 999 minutos mostra minutos; depois arredonda para horas, dias e anos.
- Quanto ouviu hoje e no ano, e quantos dias seguidos você está ouvindo.
- Ouvidas recentemente, seus artistas (toque para uma rádio do artista) e o que está em alta.

**Retrospectiva 2026**
- Resumo animado do seu ano: minutos ouvidos, artista do ano, top 5 artistas, músicas do ano, seu horário e seu mês, e quantos sets o DJ montou.
- Abre na Home e no sino. Vai contando até 31 de dezembro; a de 2027 chega em novembro do ano que vem, e as antigas ficam guardadas.
- Salve suas músicas do ano como playlist ou compartilhe o resumo.

**Notificações (sino)**
- Avisos de versão nova, de atualização instalada, da Retrospectiva e de conquistas (minutos ouvidos, dias seguidos).

**Aparência**
- 6 estilos prontos: Clássico, Vinil, Neon, Brutal, Mínimo e Floresta.
- 8 temas: Escuro, Claro, Preto total, Meia-noite, Floresta, Sépia, Rosé e Automático.
- Cor de destaque: 12 cores, qualquer cor que você escolher, ou a cor da capa que está tocando.
- 8 fontes para títulos e 5 para o texto, incluindo uma de alta legibilidade. Funcionam sem internet.
- Layout: músicas em grade, grade compacta ou lista; barra do player flutuante, fixa ou mini; capas quadradas ou em disco; cantos arredondados ou retos.
- Fundo liso, com a cor da capa, aurora ou granulado; títulos cheios, em contorno ou degradê; tamanho do texto e da letra.

**Correções**
- No Android, o botão Voltar fecha a tela da letra e a Retrospectiva em vez de sair do app.

## 1.2.1 (2026-11-27)

### Novidades da versão 1.2.1

- No celular, as próximas atualizações instalam sozinhas, sem pedir confirmação (Android 12 ou mais novo). A primeira pode pedir uma vez.

### Novidades da versão 1.2

**DJ com IA**
- Um símbolo ✦ pequeno no canto da tela abre o seu DJ pessoal.
- Ele aprende com o que você ouve: músicas que você termina, as que pula, favoritas, playlists e o horário.
- "Tocar meu mix", "Descobrir" (artistas parecidos com os seus) e "Só as que eu amo".
- DJ contínuo: quando a fila acaba, ele segue tocando no mesmo clima.
- Mostra o seu "DNA musical": artistas que você mais ouve, horário preferido e o que costuma pular.
- Opcional: com uma chave da Anthropic, o Claude Haiku 5.5 escolhe o set, aceita pedidos ("algo animado pra treinar") e apresenta como um locutor de rádio. No PC, o DJ também pode falar.
- Liga e desliga em Configurações → DJ com IA.

**Correções**
- A música para quando outro app começa a tocar (TikTok, YouTube, lives, vídeos) e não volta sozinha por cima. No PC, ela abaixa aos poucos antes de pausar.

**Melhorias**
- Muito mais letras: além da LRCLIB, o app procura no NetEase e no Kugou (com tempo) e no Genius e lyrics.ovh (texto), todas ao mesmo tempo. Músicas sem letra antes são procuradas de novo.
- Atualização de dentro do app: no PC, a versão nova entra no lugar da antiga e o app reabre; no celular, o app baixa e instala, sem passar pelo GitHub nem desinstalar. Na primeira vez, o Android pede para permitir "Instalar apps" para o GHMusic.
- O app procura versões novas ao abrir, a cada hora e quando você volta para ele. Opção "Atualizar sozinho" em Configurações → Sobre.

**Instalar**
- Windows: baixe o GHMusic-1.2.1.exe.
- Android: baixe o GHMusic.apk e toque para instalar por cima da versão anterior.

## 1.2.0 (2026-11-27)

### Novidades da versão 1.2.0

**DJ com IA**
- Um símbolo ✦ pequeno no canto da tela abre o seu DJ pessoal.
- Ele aprende com o que você ouve: músicas que você termina, as que pula, favoritas, playlists e o horário.
- "Tocar meu mix", "Descobrir" (artistas parecidos com os seus) e "Só as que eu amo".
- DJ contínuo: quando a fila acaba, ele segue tocando no mesmo clima.
- Mostra o seu "DNA musical": artistas que você mais ouve, horário preferido e o que costuma pular.
- Opcional: com uma chave da Anthropic, o Claude Haiku 5.5 escolhe o set, aceita pedidos ("algo animado pra treinar") e apresenta como um locutor de rádio. No PC, o DJ também pode falar.
- Liga e desliga em Configurações → DJ com IA.

**Correções**
- A música para quando outro app começa a tocar (TikTok, YouTube, lives, vídeos). No PC, ela abaixa aos poucos antes de pausar.

**Melhorias**
- Muito mais letras: além da LRCLIB, o app procura no NetEase e no Kugou (com tempo) e no Genius e lyrics.ovh (texto), todas ao mesmo tempo. Músicas sem letra antes são procuradas de novo.
- Atualização de dentro do app: no PC, a versão nova entra no lugar da antiga e o app reabre; no celular, o app baixa e instala sozinho, sem passar pelo GitHub nem desinstalar. Na primeira vez, o Android pede para permitir "Instalar apps" para o GHMusic.
- O app procura versões novas ao abrir, a cada hora e quando você volta para ele. Opção "Atualizar sozinho" em Configurações → Sobre.

**Instalar**
- Windows: baixe o GHMusic-1.2.0.exe.
- Android: baixe o GHMusic.apk e toque para instalar por cima da versão anterior.

## 1.1.0 (2026-11-27)

### Novidades da versão 1.1.0

**Correções**
- A música continua tocando com a tela desligada ou fora do app (celular).
- A próxima música da fila começa sozinha, sem ficar pausada.
- Apertar o botão do fone com o app parado não fecha mais o app.

**Melhorias**
- Barra do player translúcida (efeito de vidro).
- Controles na tela de bloqueio, na notificação e no widget de música do celular.
- Comandos de fones Bluetooth e com fio: tocar/pausar, próxima e anterior.
- Mais letras: novas buscas e fontes (LRCLIB, NetEase e lyrics.ovh).
- Músicas do aparelho podem entrar em qualquer playlist (botão "Adicionar à playlist").
- Aviso de atualização: o app avisa quando houver versão nova e baixa para você.

**Instalar**
- Windows: baixe o GHMusic-1.1.0.exe.
- Android: baixe o GHMusic.apk e toque para instalar por cima da versão anterior.
