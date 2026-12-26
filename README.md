# ⚔️ Valfenda — Servidor Online (grátis)

Este pacote é o **passo 1** para o Valfenda ficar online de verdade, com outros
jogadores no mesmo mundo. Ele já traz:

- **Login e senha grátis** — qualquer pessoa cria a conta na tela inicial.
- **Contas salvas** (senha guardada com criptografia, nunca em texto puro).
- **Administrador (dono)** — só quem souber a senha do admin definida na hospedagem.
  Todos os outros entram como **players normais**.
- **Presença e posição** dos jogadores em tempo real (WebSocket).
- **Chat** de todos, com comandos do Administrador:
  `/anuncio mensagem`, `/jogadores`, `/expulsar login`.
- Página de teste em `public/index.html` (login, mapa de presença e chat).
- `public/cliente-online.js` — arquivo para ligar o jogo Valfenda neste servidor.

> ⚠️ **Ainda NÃO está online.** Este pacote precisa ser colocado numa hospedagem
> (passo a passo abaixo). Só depois disso o link funciona para outros players.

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
1. Abra o link no seu celular: aparece a tela **Valfenda Online**.
2. Entre com login `admin` e a senha que você definiu → você entra como
   **Administrador 👑**.
3. Peça para um amigo abrir o mesmo link, tocar em **Criar conta grátis**,
   inventar login/senha e entrar → ele entra como player normal, aparece no
   mapa de presença e vocês conversam no chat.
4. Para conferir se o servidor está vivo, abra `SEU-LINK/health`
   (deve mostrar `"ok": true`).

---

## Limites honestos do plano grátis
- **O servidor “dorme”** depois de ~15 minutos sem ninguém jogando. A primeira
  pessoa a abrir o link espera cerca de 1 minuto ele acordar. Depois fica normal.
- **Contas podem se perder** quando o servidor gratuito reinicia/dorme, porque
  os arquivos locais são apagados. Para as contas ficarem permanentes sem pagar:
  crie um banco grátis em **upstash.com** (Redis), copie a *REST URL* e o
  *REST TOKEN* e adicione no Render as variáveis `UPSTASH_REDIS_REST_URL` e
  `UPSTASH_REDIS_REST_TOKEN`. O servidor passa a guardar as contas lá.
  (Me peça ajuda nessa parte quando chegar lá.)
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
- `public/index.html` — página de teste: login, presença/posição e chat.
- `public/cliente-online.js` — integração para o jogo Valfenda usar este servidor.
- `render.yaml` — configuração pronta para o Render.
- `.env.example` — exemplo das variáveis (sem senhas reais).
