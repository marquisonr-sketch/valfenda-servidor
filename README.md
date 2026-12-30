# ⚔️ Valfenda — Servidor Online (grátis)

Este pacote traz o **jogo Valfenda completo ligado ao servidor online**, com
outros jogadores no mesmo mundo. Ele já traz:

- **Login e senha grátis** — qualquer pessoa cria a conta na tela inicial.
- **Contas salvas** (senha guardada com criptografia, nunca em texto puro).
- **Administrador (dono)** — só quem souber a senha do admin definida na hospedagem.
  Todos os outros entram como **players normais**.
- **Presença e posição** dos jogadores em tempo real (WebSocket).
- **Chat** de todos, com comandos do Administrador:
  `/anuncio mensagem`, `/jogadores`, `/expulsar login` e
  `/restaurar-level login level` (ex.: `/restaurar-level max 34` — só sobe o
  nível de quem voltou para o 1, mantendo armas/asa/armadura do save; se a
  conta se perdeu num reinício, ele cria de novo com o mesmo login, entra, e
  o Administrador repete o comando).
- **Jogo completo** em `public/index.html`: ao abrir o link e entrar com
  login/senha, o Valfenda abre conectado ao servidor.
- **Outros jogadores no mundo**: selo de presença, **personagem 3D completo**
  de quem está perto (classe, sexo, cabelo, pele, capa, barba, arma e faixa
  de level), nome/HP, **aviso quando alguém entra/sai**, **botão 💬 de chat
  na tela** (com contador de mensagens) e chat real em MENU → 🌟 Mundo Vivo.
- **👥 Party com outros players + localizar pelo nome**: ícone **👥 Party**
  visível na lateral do jogo e como primeiro botão do **MENU** aberto.
  Nele dá para **buscar o player pelo nome**, ver **onde ele está**
  (cidade ou área, distância e direção), tocar em **📍 Localizar no mapa**
  (marcador com nome/level no mapa do mundo) e em **👥 Enviar party**
  para convidar — ou dar **2 toques** em cima do player no mundo.
  O convidado recebe o convite na tela com **✅ Aceitar party / Recusar**
  (vale 60 segundos). Party de até **5 players**, com líder, membros
  visíveis na tela (nome, level e HP), sair/expulsar (líder) e chat só
  da party no canal Grupo. **XP compartilhada**: ao matar um mob, quem
  matou ganha o XP normal e cada membro da party **perto** (até 1200)
  ganha **75% do XP base do mob** para subir de level junto; membro
  longe não ganha. O servidor valida convite, party cheia, distância,
  teto e ritmo de XP, e **não tem PvP entre companheiros** da mesma
  party. Sem recrutar companheiros NPC: party é só com players de verdade (save antigo não traz companheiro de volta).
- **🎒 Inventário sempre visível**: botão direto **🎒 Inventário**
  (armas · armadura · asa) como **primeiro botão da lateral direita**
  da tela e **primeiro botão, no topo, do MENU aberto** — no celular
  e no PC, na primeira tela, sem precisar rolar nem procurar. Logo
  depois vêm **👥 Party** e **🐎 Montarias**, também visíveis na
  lateral. Só somem quando o jogador minimiza tudo no **− Info**.
- **PvP online só com alvo selecionado (target)**: toque/clique em cima do
  personagem ou do nome de outro player para selecionar o alvo (moldura
  🎯, painel com nome/level/HP; toque no vazio ou no ✕ para limpar).
  Ataque e poderes só causam dano PvP nesse alvo selecionado e dentro do
  alcance; sem alvo, o ataque é normal contra mobs e não acerta player.
  **Dentro da cidade não tem PvP** (aviso de cidade segura). O servidor
  valida target selecionado, distância, cidade segura, ritmo e teto de
  dano; HP, vitória/derrota e renascimento em Aurora são sincronizados.
  Mobs/chefões continuam locais em cada aparelho.
- **Missões de acordo com o level**: cada missão tem level recomendado e a
  lista abre agrupada — **✅ para o seu level**, **🔜 próximas (até +10)**,
  **🔒 muito acima** (bloqueadas, com quantos levels faltam) e **🏆
  concluídas**. NPC, guia automático e rastreador da tela indicam a missão
  do tamanho do herói; diárias/rápidas e capítulos da história também
  mostram/escalam pelo level. Missão já aceita de save antigo continua
  valendo, para ninguém perder progresso.
- **Fazer missão vai direto, sem travar**: ao tocar em **Fazer missão** o
  herói anda sozinho até o objetivo pelo caminho certo — sai e entra
  pelos **portões**, atravessa **pontes** pelo meio, desvia de casas,
  lojas, árvores e água, e pega o **teletransporte sozinho** quando a
  missão é em outra cidade/área longe, continuando andando até o mob,
  drop, colheita ou NPC (e volta ao aldeão da recompensa ao completar).
  Grade de caminho fina marcada pela colisão real, mira à frente sem
  orbitar ponto/parede (também montado e com FPS baixo) e alvo travado
  sem trocar de mob no meio. Se prender mesmo assim, ele recalcula,
  desvia, usa o portal e, só no último caso, o Guardião deixa o herói
  perto da missão — nunca abandona com "caminho bloqueado". Os **2
  toques** para falar/abrir usam o mesmo caminho.
- **Mobs pacíficos até serem atacados**: mob comum e chefão do mundo não
  perseguem nem atacam por proximidade — só revidam depois que o player
  atacar eles primeiro (grupo/pet/guardas não começam a briga). Cidade
  continua segura e fugir para longe acalma o mob. Exceções claras de
  batalha anunciada: duelo da arena PvP, guerra de guildas,
  invasão/evento, rival do PvP aberto e chefe final da história.
- **1 toque = alvo 🎯, 2 toques = falar/abrir** (sem botão "Falar com..."
  na tela): tocar em cima de NPC, player ou mob pega o alvo;
  tocar de novo no mesmo abre conversa/loja/buffer/teletransporte, **envia
  convite de party para o player online**, ou ataca o mob. Longe, o herói anda
  sozinho até lá e abre ao chegar (joystick cancela). Lojas, portais,
  baús, barcos, casa e pontos de coleta também abrem com 2 toques.
- **Minimizar todas as informações**: o botão **− Info** (ou tecla **H**)
  recolhe retrato, nome, XP, minimapa, missão, MENU/ações, câmera,
  montaria, grupo, alvo, buffs e online/chat — ficam sempre visíveis só
  **HP, Mana e a barra de Poder** (controles de jogar continuam).
  **+ Info** mostra tudo. Minimapa e missão também minimizam sozinhos
  pelos botões **− Mapa** / **− Missão**. A escolha fica salva no aparelho.
- **Formato da tela — Celular / PC / Automático**: em **MENU → 📱💻
  Formato da tela** (ou MENU → ⚙ Qualidade) o player escolhe
  **Automático** (o jogo reconhece o aparelho: toque/tela estreita =
  celular, tela larga com mouse = PC, e reajusta ao girar/redimensionar),
  **📱 Celular** ou **💻 PC** fixo; a escolha fica salva no aparelho.
  Nos dois formatos os botões ficam **só nas bordas/cantos, sem cobrir
  o personagem nem o centro do jogo**. Celular: joystick e ataque
  grandes e afastados nos cantos de baixo, poderes 1–10 em 2 fileiras
  de 5 em pé (1 fileira deitado), MENU/− Info/minimapa na lateral
  direita, montaria e chat 💬 no vão entre os polegares. PC: tela
  larga **sem joystick nem botões de ataque** — **WASD** anda, **Shift**
  corre, arrastar o **mouse** gira a câmera, **roda do mouse** dá zoom,
  **1–0** poderes, **J/K/L** ataque, **E** falar, **H** minimizar, com
  dica de teclas no canto e painéis mais largos. HP/Mana, barra de
  Poder, **− Info** e **1 toque/clique = alvo, 2 = falar/abrir**
  continuam iguais nos dois formatos.
- **Ícone na tela inicial / instalar app**: a arte do convite (elfo x orc
  com o título VALFENDA) virou o ícone do jogo — favicon, ícone do iPhone
  (`apple-touch-icon`) e ícones 192/512 + maskable do manifest PWA
  (`public/manifest.webmanifest`, nome **Valfenda**, abre em tela cheia
  `standalone`). No celular: abra o link, toque nos **três pontinhos** do
  navegador e em **Instalar app** ou **Adicionar à tela inicial** — fica o
  ícone do Valfenda igual a um aplicativo. Se já tinha um atalho antigo sem
  a arte, apague ele e adicione de novo para pegar o ícone novo.
- **Login rápido sem travar (celular)**: a tela de login responde assim
  que aparece, sem esperar o jogo inteiro carregar — abas Entrar/Criar
  conta, mostrar senha e o botão ENTRAR já funcionam, e se entrar antes
  do carregamento terminar, o jogo retoma a sessão e entra direto. A
  arte de carregamento é só visual (nunca come o toque), a tela inicial
  rola normalmente e o teclado não trava o jogo ao abrir. Nenhuma camada
  da interface de luta (barra superior, HUD, controles, barra de
  poderes, selo/chat online) fica por cima do cartão de login: as abas
  **Entrar / Criar conta grátis** e o botão **▶ ENTRAR** são clicáveis
  no celular e no PC, e o login cabe na primeira tela sem precisar
  rolar para achar os botões.
- **Montarias de 10 em 10 levels (30 → 100)**: escada de montarias
  épicas que liberam pelo level e compram na loja da cidade do grau,
  ficando na coleção para escolher em **MENU → 🐎 Montarias** (botão
  direto no topo do MENU; a escada inteira aparece em qualquer level,
  também no Inventário → Montarias e Pets e logo no começo da loja
  da cidade, depois das poções): **Nv 30 Tigre Branco Real** (bem detalhado: pelagem branca
  com listras pretas, juba, olhos azuis e sela azul-real), **Nv 40
  Unicórnio Selado** (sela roxa ornamentada em ouro), **Nv 50 Grifo
  Imperial** dourado (voa), **Nv 60 Pégaso Celeste** (voa), **Nv 70
  Fênix Real** de penas de fogo (voa), **Nv 80 Dragão Esmeralda**,
  **Nv 90 Dragão Celestial** e **Nv 100 Dragão Lendário** voador como
  já estava. Cada degrau é mais rápido, dá mais CP, voa mais alto
  (os voadores) e tem aura e sela próprias no 2D e no 3D. Ao subir
  para 30/40/50/60/70/80/90/100 o jogo avisa a montaria liberada.
- **Cidade Arena · Coliseu de Valfenda**: cidade arena tipo coliseu nas
  Cachoeiras (arquibancada, pilares, bandeiras e tochas) para **PvP só
  com players de verdade — nenhum mob entra no anel** (mob que chegar
  perto acalma e sai; áreas de caça que caíam dentro foram movidas).
  Dentro dela o PvP entre players é liberado com target (1 toque no
  player pega o alvo 🎯, ataque só no alvo; o servidor valida), quem
  cair renasce no portão sul da arena e a vitória conta pontos,
  ranking e a missão do coliseu. Tem **NPC de teletransporte próprio**
  (Glória · Teletransporte) dentro da arena para chegar e sair — o
  destino também aparece no Guardião do Portal de cada cidade, no
  Mapa e em MENU → Aventura → Cidade Arena.
- **Progresso na conta**: o save sobe para o servidor e continua em outro
  aparelho com o mesmo login (sujeito ao limite do plano grátis abaixo).
- `public/cliente-online.js` — conexão, reconexão, presença e sincronização.
- `ferramentas/gerar-jogo-online.py` — regenera o jogo online a partir de uma
  nova exportação do Valfenda.

> ⚠️ **Atualização:** se o servidor antigo já está no Render, basta enviar os
> arquivos atualizados para o GitHub (principalmente `server.js`,
> `public/index.html` e `public/cliente-online.js`) e esperar o Render ficar
> **Live** de novo. Não precisa criar outro serviço nem trocar a senha.

---

## Passo a passo para colocar online e grátis (Render)

Você vai precisar de duas contas grátis: **GitHub** (guarda os arquivos) e
**Render** (roda o servidor). Não precisa de cartão de crédito no plano grátis.
**Nunca mande suas senhas para ninguém** — nem para o Muse.

### Parte 1 — Guardar os arquivos no GitHub
1. Entre em **github.com** e crie sua conta grátis (botão *Sign up*).
2. Toque no **+** no canto superior e escolha **New repository**.
3. Nome do repositório: `valfenda-servidor`. Deixe **Public** e toque em
   **Create repository**.
4. Na página do repositório, toque em **uploading an existing file**
   (ou *Add file → Upload files*).
5. Descompacte o `Valfenda-Servidor.zip` no celular/computador e envie **todos
   os arquivos de dentro da pasta** (`server.js`, `package.json`, `render.yaml`,
   `README.md` e a pasta `public` com os arquivos dela).
   - Não envie a pasta `data` nem nenhum arquivo com senha.
6. Toque em **Commit changes** para salvar.

### Parte 2 — Ligar o servidor no Render
1. Entre em **render.com** e crie sua conta grátis com o botão
   **Get Started** — pode entrar com a conta do GitHub que você acabou de criar.
2. No painel, toque em **New +** → **Web Service**.
3. Escolha o repositório **valfenda-servidor** e toque em **Connect**.
4. Confira os campos:
   - **Name:** `valfenda` (vira o endereço, ex.: `valfenda.onrender.com`)
   - **Runtime/Language:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type / Plan:** **Free**
5. Antes de criar, desça até **Environment Variables** e adicione:
   - `ADMIN_LOGIN` = `admin`
   - `ADMIN_PASSWORD` = **uma senha forte só sua** (é a senha do Administrador;
     guarde bem e não compartilhe)
6. Toque em **Create Web Service** e espere alguns minutos até aparecer
   **Live** (verde).
7. O Render mostra o endereço do jogo, algo como
   `https://valfenda.onrender.com`. **Esse é o link para compartilhar!**

### Parte 3 — Testar
1. Abra o link no seu celular: aparece a tela inicial do **jogo Valfenda**.
2. Entre com login `admin` e a senha que você definiu → você entra como
   **Administrador 👑** e toca em **JOGAR**.
3. Peça para um amigo abrir o mesmo link, tocar em **Criar conta grátis**,
   inventar login/senha e entrar → ele entra como player normal. Vocês se
   veem pelo selo 🌐 Online, pelo marcador no mundo e conversam no chat.
4. Para conferir se o servidor está vivo, abra `SEU-LINK/health`
   (deve mostrar `"ok": true`).

---

## Limites honestos do plano grátis
- **O servidor “dorme”** depois de ~15 minutos sem ninguém jogando. A primeira
  pessoa a abrir o link espera cerca de 1 minuto ele acordar. Depois fica normal.
- **Salvamento permanente (preparado, falta só ligar)**: sem banco externo,
  contas/saves podem se perder quando o Render Free reinicia. O servidor já
  vem pronto para o **Upstash Redis grátis**: crie um banco em **upstash.com**,
  copie a *REST URL* e o *REST TOKEN* e adicione no Render (Environment) as
  variáveis `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`, depois
  faça deploy de novo. Confira em `/health`: deve mostrar
  `"persistencia":"upstash"` (antes mostra `"local-temporaria"`).
  Nunca coloque esses valores no GitHub nem mande para ninguém.
- É um servidor simples para começar e testar com amigos — não aguenta
  milhares de jogadores ao mesmo tempo. Isso a gente melhora depois.

## Testar no computador (opcional)
Precisa do Node.js instalado (nodejs.org). Dentro da pasta:
```
ADMIN_PASSWORD=sua-senha npm start
```
Depois abra `http://localhost:3000`.

## Arquivos
- `server.js` — o servidor (Node puro, sem dependências para instalar).
- `public/index.html` — jogo Valfenda completo ligado ao servidor (~4,7 MB;
  o servidor entrega comprimido em gzip, ~2,4 MB).
- `public/cliente-online.js` — presença, posição, chat, reconexão e save.
- `public/manifest.webmanifest` + `public/icons/` + `public/favicon.ico` —
  ícone do jogo na tela inicial / instalar app (arte do convite recortada).
- `public/sw.js` — service worker mínimo (sem cache do jogo) para o
  navegador oferecer **Instalar app** sem prender versão velha.
- `ferramentas/gerar-jogo-online.py` — atualiza o jogo online a partir do
  HTML exportado mais novo do Valfenda.
- `render.yaml` — configuração pronta para o Render.
- `.env.example` — exemplo das variáveis (sem senhas reais).

## Rodada de performance (rodando liso)
- Servidor entrega o jogo do cache em memória com gzip feito uma vez
  (antes lia e recomprimia ~4,7 MB a cada abertura) + ETag/304.
- Login com hash assíncrono, save com debounce maior e escrita sem
  travar, posição online só para quem está perto, ping que derruba
  conexão morta (sem player fantasma).
- Jogo: resolução 2D/3D e sombras mais leves no celular, qualidade
  automática recuando rápido quando pesa (Avançado só manual), HUD/
  minimapa/autosave menos frequentes, menos vozes de som ao mesmo tempo.

## Natureza viva e voz medieval (som limpo e bonito)
- No estilo do áudio de referência do Marquison, com sons originais
  sintetizados (a gravação dele não foi copiada nem embarcada):
  pássaros cantando em frases de dia (canarinho, sabiá, bem-te-vi,
  passarinho da mata — um responde ao outro, cada um de um lado do
  ouvido), coro ao amanhecer, grilos e coruja à noite, vento suave
  soprando com rajadas conforme bioma e clima (sobe na tempestade,
  recua na batalha), ondas/gaivota na praia e no porto, sino na
  cidade, sapo no pântano, gota na caverna.
- Volumes baixos e teto de vozes mantido: natureza limpa, sem ruído
  contínuo embolando com a música medieval de violino.
- Voz: saiu a mulher falando igual GPS. Agora um narrador medieval
  de voz grave e pausada em português anuncia poderes fortes e o
  Poder Especial (voz masculina do aparelho quando existe; original,
  sem imitar ator/personagem de outro jogo). Liga/desliga e testa em
  MENU → Melhorias → **Voz medieval**.
