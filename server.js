// Servidor online do Valfenda — Node.js puro, sem dependências.
// Login/senha grátis, contas salvas, Administrador (dono), presença/posição e chat.
// Rode: npm start   (porta pela variável PORT, padrão 3000)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = process.env.PORT || 3000;
const ADMIN_LOGIN = (process.env.ADMIN_LOGIN || 'admin').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ''; // defina na hospedagem, nunca no código
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
// Opcional: persistência externa gratuita (Upstash Redis REST) para as contas
// não se perderem quando a hospedagem gratuita reiniciar o servidor.
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';

// ---------- Contas ----------
let accounts = {}; // login -> {salt, hash, role, createdAt, player:{name,class,level,x,y,z}}
const sessions = new Map(); // tokenHash -> {login, expiresAt}

async function loadAccounts() {
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    try {
      const r = await fetch(`${UPSTASH_URL}/get/valfenda:accounts`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      });
      const j = await r.json();
      if (j && j.result) { accounts = JSON.parse(j.result); console.log('Contas carregadas do Upstash.'); return; }
    } catch (e) { console.error('Upstash (leitura):', e.message); }
  }
  try { accounts = JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8')); }
  catch { accounts = {}; }
}
let saveTimer = null, saveEmAndamento = false, savePendente = false;
function saveAccounts() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (saveEmAndamento) { savePendente = true; return; }
    saveEmAndamento = true;
    try { await gravarContas(); } finally {
      saveEmAndamento = false;
      if (savePendente) { savePendente = false; saveAccounts(); }
    }
  }, 2000);
}
async function gravarContas() {
  {
    if (UPSTASH_URL && UPSTASH_TOKEN) {
      try {
        await fetch(`${UPSTASH_URL}/set/valfenda:accounts`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${UPSTASH_TOKEN}`, 'Content-Type': 'text/plain' },
          body: JSON.stringify(accounts),
        });
        return;
      } catch (e) { console.error('Upstash (escrita):', e.message); }
    }
    try {
      await fs.promises.mkdir(DATA_DIR, { recursive: true });
      await fs.promises.writeFile(ACCOUNTS_FILE, JSON.stringify(accounts));
    } catch (e) { console.error('Salvar contas:', e.message); }
  }
}
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}
function hashPasswordAsync(password, salt) {
  return new Promise((resolve, reject) =>
    crypto.scrypt(password, salt, 64, (e, k) => e ? reject(e) : resolve(k.toString('hex'))));
}
async function checkPasswordAsync(login, password) {
  const a = accounts[login];
  if (!a) return false;
  const h = Buffer.from(await hashPasswordAsync(password, a.salt), 'hex');
  const stored = Buffer.from(a.hash, 'hex');
  return h.length === stored.length && crypto.timingSafeEqual(h, stored);
}
function createAccount(login, password, role) {
  const salt = crypto.randomBytes(16).toString('hex');
  accounts[login] = {
    salt, hash: hashPassword(password, salt), role: role || 'player',
    createdAt: new Date().toISOString(),
    player: { name: login, class: 'Guerreiro', hero: 'warrior', level: 1, x: 480, y: 490, z: 0, dirx: 0, diry: 1, hp: 100, maxHp: 100, sex: 'male', hairStyle: 0, hairColor: '', skin: '', cape: '', beard: '', weapon: 'sword', pvpKills: 0, pvpDeaths: 0 },
    save: null, saveUpdatedAt: 0,
  };
  saveAccounts();
}
function checkPassword(login, password) {
  const a = accounts[login];
  if (!a) return false;
  const h = Buffer.from(hashPassword(password, a.salt), 'hex');
  const stored = Buffer.from(a.hash, 'hex');
  return h.length === stored.length && crypto.timingSafeEqual(h, stored);
}

// Restauração de level pelo Administrador (ex.: Max voltou do 34 para o 1):
// só SOBE o level, nunca baixa, e não toca em armas/asa/armadura/itens do save.
function xpNextLevel(level) { return Math.round(240 + level * 80 + level * level * 1.65); }
function aplicarRestauracaoLevel(conta, alvo) {
  const atual = Math.max(Number(conta.save && conta.save.level) || 0, Number(conta.player && conta.player.level) || 1);
  const destino = Math.max(atual, Math.min(100, Math.round(Number(alvo) || 0)));
  if (destino <= atual) { delete conta.restoreLevel; return { atual, destino: atual, mudou: false }; }
  conta.restoreLevel = destino; // pendente até o save do aparelho subir já restaurado
  conta.player = conta.player || {};
  conta.player.level = destino;
  if (conta.save && typeof conta.save === 'object') {
    const diff = destino - (Number(conta.save.level) || 1);
    conta.save.level = destino;
    conta.save.xp = Math.min(Number(conta.save.xp) || 0, xpNextLevel(destino) - 1);
    if (diff > 0 && Number(conta.save.maxHp)) {
      conta.save.maxHp = Math.min(600, Number(conta.save.maxHp) + diff * 4);
      conta.save.hp = Math.min(conta.save.maxHp, (Number(conta.save.hp) || conta.save.maxHp) + diff * 4);
    }
    conta.saveUpdatedAt = Date.now();
  }
  saveAccounts();
  return { atual, destino, mudou: true };
}

function newSession(login) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(crypto.createHash('sha256').update(token).digest('hex'),
    { login, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  return token;
}
function loginFromToken(token) {
  if (!token) return null;
  const key = crypto.createHash('sha256').update(token).digest('hex');
  const sess = sessions.get(key);
  if (!sess) return null;
  if (sess.expiresAt < Date.now()) { sessions.delete(key); return null; }
  return sess.login;
}
function authLogin(req) {
  const h = String(req.headers.authorization || '');
  return loginFromToken(h.startsWith('Bearer ') ? h.slice(7) : '');
}
const validLogin = (s) => /^[a-z0-9_.-]{3,24}$/.test(s);

// ---------- HTTP ----------
function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(body);
}
function readBody(req, limit) {
  return new Promise((resolve) => {
    const partes = []; let total = 0, estourou = false;
    req.on('data', (c) => {
      total += c.length;
      if (total > (limit || 16384)) { estourou = true; req.destroy(); return; }
      partes.push(c);
    });
    req.on('end', () => {
      if (estourou) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(partes).toString('utf8') || '{}')); }
      catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json; charset=utf-8', '.ico': 'image/x-icon', '.webp': 'image/webp' };

const cacheEstatico = new Map(); // caminho -> {mtimeMs, size, data, gz, etag}
async function arquivoEstatico(full) {
  let st;
  try { st = await fs.promises.stat(full); } catch { return null; }
  if (!st.isFile()) return null;
  const atual = cacheEstatico.get(full);
  if (atual && atual.mtimeMs === st.mtimeMs && atual.size === st.size) return atual;
  const data = await fs.promises.readFile(full);
  const gz = data.length > 1024
    ? await new Promise((resolve) => zlib.gzip(data, { level: 9 },
        (e, out) => resolve(e ? null : out)))
    : null;
  const entrada = { mtimeMs: st.mtimeMs, size: st.size, data, gz,
    etag: '"' + st.size.toString(36) + '-' + Math.round(st.mtimeMs).toString(36) + '"' };
  cacheEstatico.set(full, entrada);
  return entrada;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' });
    return res.end();
  }
  if (url.pathname === '/health') {
    return sendJson(res, 200, { ok: true, jogo: 'Valfenda', online: clients.size, contas: Object.keys(accounts).length, persistencia: (UPSTASH_URL && UPSTASH_TOKEN) ? 'upstash' : 'local-temporaria' });
  }
  if (url.pathname === '/api/register' && req.method === 'POST') {
    const { login, password } = await readBody(req);
    const l = String(login || '').trim().toLowerCase();
    if (!validLogin(l)) return sendJson(res, 400, { erro: 'Login inválido: use 3 a 24 letras/números, sem espaços.' });
    if (l === ADMIN_LOGIN) return sendJson(res, 403, { erro: 'Esse login é do Administrador.' });
    if (!password || String(password).length < 4) return sendJson(res, 400, { erro: 'Senha muito curta: mínimo 4 caracteres.' });
    if (accounts[l]) return sendJson(res, 409, { erro: 'Esse login já existe. Entre com sua senha.' });
    createAccount(l, String(password), 'player');
    return sendJson(res, 201, { ok: true, token: newSession(l), login: l, role: 'player', player: accounts[l].player, save: accounts[l].save || null, saveUpdatedAt: accounts[l].saveUpdatedAt || 0, restoreLevel: accounts[l].restoreLevel || 0 });
  }
  if (url.pathname === '/api/login' && req.method === 'POST') {
    const { login, password } = await readBody(req);
    const l = String(login || '').trim().toLowerCase();
    if (!accounts[l] || !(await checkPasswordAsync(l, String(password || '')))) {
      return sendJson(res, 401, { erro: 'Login ou senha errados.' });
    }
    return sendJson(res, 200, { ok: true, token: newSession(l), login: l, role: accounts[l].role, player: accounts[l].player, save: accounts[l].save || null, saveUpdatedAt: accounts[l].saveUpdatedAt || 0, restoreLevel: accounts[l].restoreLevel || 0 });
  }
  if (url.pathname === '/api/save' && (req.method === 'GET' || req.method === 'POST')) {
    const login = authLogin(req);
    if (!login || !accounts[login]) return sendJson(res, 401, { erro: 'Entre de novo para salvar.' });
    if (req.method === 'GET') {
      return sendJson(res, 200, { ok: true, save: accounts[login].save || null, saveUpdatedAt: accounts[login].saveUpdatedAt || 0, restoreLevel: accounts[login].restoreLevel || 0 });
    }
    const body = await readBody(req, 512 * 1024);
    if (!body.save || typeof body.save !== 'object' || Array.isArray(body.save)) {
      return sendJson(res, 400, { erro: 'Save inválido.' });
    }
    const updatedAt = Math.min(Date.now(), Math.max(0, Number(body.updatedAt) || Date.now()));
    // Restauração pendente (ADM): sobe só level/xp/maxHp do save que chega;
    // armas, asa, armadura e itens que ele estava usando ficam intactos.
    const restaurarPara = Number(accounts[login].restoreLevel) || 0;
    if (restaurarPara > (Number(body.save.level) || 0)) {
      const diffR = restaurarPara - (Number(body.save.level) || 1);
      body.save.level = restaurarPara;
      body.save.xp = Math.min(Number(body.save.xp) || 0, xpNextLevel(restaurarPara) - 1);
      if (diffR > 0 && Number(body.save.maxHp)) {
        body.save.maxHp = Math.min(600, Number(body.save.maxHp) + diffR * 4);
        body.save.hp = Math.min(body.save.maxHp, (Number(body.save.hp) || body.save.maxHp) + diffR * 4);
      }
    } else if (restaurarPara && (Number(body.save.level) || 0) >= restaurarPara) {
      delete accounts[login].restoreLevel;
    }
    // Level salvo sempre: save com level menor nunca apaga o maior da conta,
    // nem depois de vencer o chefe final / reiniciar num aparelho.
    const levelSalvo = Number(accounts[login].save && accounts[login].save.level) || 0;
    const levelNovo = Number(body.save.level) || 0;
    if (levelNovo < levelSalvo) {
      return sendJson(res, 200, { ok: true, preservado: true, level: levelSalvo, saveUpdatedAt: accounts[login].saveUpdatedAt || 0 });
    }
    if (updatedAt >= (accounts[login].saveUpdatedAt || 0)) {
      accounts[login].save = body.save;
      accounts[login].saveUpdatedAt = updatedAt;
      if (body.player && typeof body.player === 'object') {
        accounts[login].player = { ...accounts[login].player, ...body.player };
      }
      saveAccounts();
    }
    return sendJson(res, 200, { ok: true, saveUpdatedAt: accounts[login].saveUpdatedAt });
  }
  // Arquivos estáticos da pasta public/ (o jogo Valfenda completo).
  // Cache em memória com gzip feito UMA vez: antes cada abertura lia e
  // recomprimia ~4,7 MB no servidor grátis, travando todo mundo junto.
  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  const full = path.normalize(path.join(__dirname, 'public', file));
  if (!full.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end('Proibido'); }
  const entrada = await arquivoEstatico(full);
  if (!entrada) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
  const headers = {
    'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
    // Jogo/manifest/sw sempre conferem versão nova; ícones podem ficar 1 dia.
    'Cache-Control': (file === '/index.html' || file === '/manifest.webmanifest' || file === '/sw.js')
      ? 'no-cache'
      : (file.startsWith('/icons/') || file === '/favicon.ico') ? 'public, max-age=86400' : 'public, max-age=3600',
    ETag: entrada.etag,
    Vary: 'Accept-Encoding',
  };
  if (req.headers['if-none-match'] === entrada.etag) {
    res.writeHead(304, headers); return res.end();
  }
  if (entrada.gz && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) {
    headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = entrada.gz.length;
    res.writeHead(200, headers); return res.end(entrada.gz);
  }
  headers['Content-Length'] = entrada.data.length;
  res.writeHead(200, headers);
  res.end(entrada.data);
});

// ---------- WebSocket (implementação mínima, só texto) ----------
const clients = new Map(); // socket -> {login, role, player, lastChat}
function wsAcceptKey(key) {
  return crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
}
function wsSend(socket, obj) {
  const payload = Buffer.from(JSON.stringify(obj));
  let header;
  if (payload.length < 126) { header = Buffer.from([0x81, payload.length]); }
  else if (payload.length < 65536) { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 126; header.writeUInt16BE(payload.length, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(payload.length), 2); }
  try { socket.write(Buffer.concat([header, payload])); } catch { /* socket fechado */ }
}
function broadcast(obj, except) {
  for (const [socket] of clients) if (socket !== except) wsSend(socket, obj);
}
function publicPlayer(c) {
  const q=c.player; return { login: c.login, role: c.role, name: q.name, class: q.class, hero: q.hero, level: q.level, x: q.x, y: q.y, z: q.z, dirx: q.dirx, diry: q.diry, hp: q.hp, maxHp: q.maxHp, sex: q.sex||'', hairStyle: q.hairStyle||0, hairColor: q.hairColor||'', skin: q.skin||'', cape: q.cape||'', beard: q.beard||'', weapon: q.weapon||'sword', pvpKills: q.pvpKills||0, pvpDeaths: q.pvpDeaths||0, partyId: c.partyId || null };
}
function playerList() { return [...clients.values()].map(publicPlayer); }

// ---------- Party real com outros players ----------
// Até 5 players. Convite com aceitar/recusar, membros sincronizados e
// XP compartilhada: quem matou o mob avisa o servidor, que valida a
// party, a distância de quem está perto e o teto de XP antes de mandar
// a parte de cada membro próximo (75% do XP base do mob).
const PARTY_MAX = 5;
const PARTY_XP_DIST = 1200; // quem está perto de quem matou ganha XP
const parties = new Map(); // id -> {id, leader, members:Set<login>}
let partySeq = 0;
function clientByLogin(login) {
  for (const [socket, c] of clients) if (c.login === login) return { socket, client: c };
  return null;
}
function partyOf(client) { return client && client.partyId ? parties.get(client.partyId) || null : null; }
function partyPayload(party) {
  if (!party) return null;
  const membros = [];
  for (const login of party.members) {
    const achado = clientByLogin(login);
    if (achado) membros.push(publicPlayer(achado.client));
  }
  return { id: party.id, leader: party.leader, max: PARTY_MAX, membros };
}
function sendPartyUpdate(party, extra) {
  if (!party) return;
  const payload = partyPayload(party);
  for (const login of party.members) {
    const achado = clientByLogin(login);
    if (achado) wsSend(achado.socket, { tipo: 'party-atualizada', party: payload, ...(extra || {}) });
  }
}
function dissolveParty(party, motivo) {
  if (!party) return;
  for (const login of [...party.members]) {
    const achado = clientByLogin(login);
    if (achado) {
      achado.client.partyId = null;
      wsSend(achado.socket, { tipo: 'party-atualizada', party: null, motivo: motivo || 'party-desfeita' });
    }
  }
  parties.delete(party.id);
}
function removeFromParty(client, motivo) {
  const party = partyOf(client);
  if (!party) { client.partyId = null; return; }
  party.members.delete(client.login);
  client.partyId = null;
  if (party.members.size <= 1) {
    // Sobrou 1 (ou ninguém): party acaba e o restante fica solo.
    dissolveParty(party, motivo || 'party-desfeita');
    return;
  }
  if (party.leader === client.login) party.leader = [...party.members][0];
  sendPartyUpdate(party, { motivo: motivo || 'membro-saiu', quem: client.login, nome: client.player.name });
}
function partyError(socket, motivo, texto) {
  wsSend(socket, { tipo: 'party-recusada', motivo, texto: texto || '' });
}

server.on('upgrade', (req, socket) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/ws') { socket.destroy(); return; }
  const login = loginFromToken(url.searchParams.get('token'));
  if (!login || !accounts[login]) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${wsAcceptKey(req.headers['sec-websocket-key'])}\r\n\r\n`
  );
  for (const [oldSocket, oldClient] of clients) {
    if (oldClient.login === login) { wsSend(oldSocket, { tipo: 'chat', de: 'Valfenda', texto: 'Sua conta entrou em outro aparelho.' }); oldSocket.end(); }
  }
  try { socket.setNoDelay(true); } catch { /* ok */ }
  const client = { login, role: accounts[login].role, lastSeen: Date.now(), player: { ...accounts[login].player }, lastChat: 0, lastPos: 0, lastAttack: 0, targetLogin: null, partyId: null, partyInvite: null, lastPartyInvite: 0, partyXpTimes: [] };
  clients.set(socket, client);
  wsSend(socket, { tipo: 'bem-vindo', voce: publicPlayer(client), jogadores: playerList(), party: null, restoreLevel: accounts[login].restoreLevel || 0 });
  broadcast({ tipo: 'entrou', jogador: publicPlayer(client) }, socket);
  broadcast({ tipo: 'chat', de: 'Valfenda', texto: `${client.player.name} entrou no jogo.` }, socket);

  let buffer = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    client.lastSeen = Date.now();
    if (buffer.length + chunk.length > 131072) { socket.destroy(); return; }
    buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk;
    for (;;) {
      if (buffer.length < 2) return;
      const opcode = buffer[0] & 0x0f;
      const masked = (buffer[1] & 0x80) !== 0;
      let len = buffer[1] & 0x7f;
      let offset = 2;
      if (len === 126) { if (buffer.length < 4) return; len = buffer.readUInt16BE(2); offset = 4; }
      else if (len === 127) { if (buffer.length < 10) return; len = Number(buffer.readBigUInt64BE(2)); offset = 10; }
      if (len > 65536) { socket.destroy(); return; }
      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + len) return;
      let payload = buffer.subarray(offset + maskLen, offset + maskLen + len);
      if (masked) {
        const mask = buffer.subarray(offset, offset + 4);
        const aberto = Buffer.allocUnsafe(payload.length);
        for (let i = 0; i < payload.length; i++) aberto[i] = payload[i] ^ mask[i & 3];
        payload = aberto;
      }
      buffer = buffer.subarray(offset + maskLen + len);
      if (opcode === 0x8) { socket.end(); return; }        // fechar
      if (opcode === 0x9) { try { socket.write(Buffer.from([0x8a, 0])); } catch {} continue; } // ping->pong
      if (opcode !== 0x1) continue;                          // só texto
      let msg; try { msg = JSON.parse(payload.toString('utf8')); } catch { continue; }
      handleMessage(socket, client, msg);
    }
  });
  const leave = () => {
    if (!clients.has(socket)) return;
    accounts[login].player = { ...client.player };
    saveAccounts();
    // Se a mesma conta já entrou em outro aparelho, a party passa para a
    // conexão nova em vez de desmontar o grupo à toa.
    const substituto = [...clients.values()].find((c2) => c2 !== client && c2.login === login);
    if (substituto && client.partyId && !substituto.partyId) {
      substituto.partyId = client.partyId;
      client.partyId = null;
      const party = partyOf(substituto);
      if (party) sendPartyUpdate(party, { motivo: 'reconectou', quem: login });
    } else {
      removeFromParty(client, 'saiu-do-jogo');
    }
    clients.delete(socket);
    for (const c2 of clients.values()) if (c2.targetLogin === login) c2.targetLogin = null;
    broadcast({ tipo: 'saiu', login, nome: client.player.name });
    broadcast({ tipo: 'chat', de: 'Valfenda', texto: `${client.player.name} saiu do jogo.` });
  };
  socket.on('close', leave);
  socket.on('error', leave);
});

function handleMessage(socket, client, msg) {
  if (msg.tipo === 'posicao') {
    const nowPos = Date.now();
    if (nowPos - client.lastPos < 80) return;
    client.lastPos = nowPos;
    const num = (v, max) => Math.max(-max, Math.min(max, Number(v) || 0));
    client.player.x = num(msg.x, 100000);
    client.player.y = num(msg.y, 100000);
    client.player.z = num(msg.z, 10000);
    if (msg.name) client.player.name = String(msg.name).slice(0, 24);
    if (msg.class) client.player.class = String(msg.class).slice(0, 24);
    if (msg.level) client.player.level = Math.max(1, Math.min(100, Number(msg.level) || 1));
    if (msg.hero) client.player.hero = String(msg.hero).slice(0, 24);
    client.player.dirx = num(msg.dirx, 1); client.player.diry = num(msg.diry, 1);
    if (msg.maxHp) client.player.maxHp = Math.max(1, Math.min(100000, Number(msg.maxHp) || 100));
    if (msg.hp != null) client.player.hp = Math.max(0, Math.min(client.player.maxHp || 100, Number(msg.hp) || 0));
    const hex = (v) => /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : '';
    if (msg.sex === 'male' || msg.sex === 'female') client.player.sex = msg.sex;
    if (msg.hairStyle != null) client.player.hairStyle = Math.max(0, Math.min(12, Number(msg.hairStyle) || 0));
    if (msg.hairColor !== undefined) client.player.hairColor = hex(msg.hairColor);
    if (msg.skin !== undefined) client.player.skin = hex(msg.skin);
    if (msg.cape !== undefined) client.player.cape = msg.cape === 'none' ? 'none' : hex(msg.cape);
    if (msg.beard !== undefined) client.player.beard = String(msg.beard || '').slice(0, 20);
    if (msg.weapon) client.player.weapon = String(msg.weapon).slice(0, 20);
    const pacotePos = { tipo: 'posicao', jogador: publicPlayer(client) };
    for (const [s2, c2] of clients) {
      if (s2 === socket) continue;
      const perto = Math.abs(c2.player.x - client.player.x) < 2600 &&
                    Math.abs(c2.player.y - client.player.y) < 2600;
      const mesmaParty = client.partyId && c2.partyId === client.partyId;
      if (perto || mesmaParty || c2.targetLogin === client.login || client.targetLogin === c2.login) {
        wsSend(s2, pacotePos);
      }
    }
  } else if (msg.tipo === 'localizar-jogadores') {
    // Lista pelo nome com onde cada player está (posição atual), para o
    // painel de party e para os marcadores no mapa do mundo.
    wsSend(socket, { tipo: 'jogadores-localizacao', jogadores: playerList() });
  } else if (msg.tipo === 'party-convidar') {
    const nowInvite = Date.now();
    if (nowInvite - client.lastPartyInvite < 1500) return partyError(socket, 'aguarde', 'Aguarde um pouquinho para convidar de novo.');
    client.lastPartyInvite = nowInvite;
    const alvoLogin = String(msg.alvo || '').toLowerCase();
    const achado = clientByLogin(alvoLogin);
    if (!achado || achado.client === client) return partyError(socket, 'alvo-invalido', 'Esse player não está online agora.');
    const alvo = achado.client;
    if (client.partyId && alvo.partyId === client.partyId) return partyError(socket, 'ja-na-party', `${alvo.player.name} já está na sua party.`);
    if (alvo.partyId) return partyError(socket, 'ja-em-party', `${alvo.player.name} já está em outra party.`);
    if (alvo.partyInvite && alvo.partyInvite.expiresAt > nowInvite) return partyError(socket, 'ja-convidado', `${alvo.player.name} já tem um convite de party pendente.`);
    const party = partyOf(client);
    if (party && party.members.size >= PARTY_MAX) return partyError(socket, 'party-cheia', `Party cheia (máximo ${PARTY_MAX} players).`);
    // A party só nasce quando o convidado aceita: convite recusado ou
    // expirado não deixa ninguém sozinho numa party de 1.
    alvo.partyInvite = { from: client.login, partyId: party ? party.id : null, expiresAt: nowInvite + 60000 };
    wsSend(achado.socket, { tipo: 'party-convite', de: client.login, nome: client.player.name,
      level: client.player.level || 1,
      party: party ? partyPayload(party)
        : { id: null, leader: client.login, max: PARTY_MAX, membros: [publicPlayer(client)] },
      expiraEm: alvo.partyInvite.expiresAt });
    wsSend(socket, { tipo: 'party-convite-enviado', alvo: alvo.login, nome: alvo.player.name });
  } else if (msg.tipo === 'party-responder') {
    const convite = client.partyInvite;
    client.partyInvite = null;
    if (!convite || convite.expiresAt < Date.now()) return partyError(socket, 'convite-expirado', 'Esse convite de party expirou. Peça outro convite.');
    const party = parties.get(convite.partyId);
    const quemConvidou = clientByLogin(convite.from);
    if (!msg.aceitar) {
      if (quemConvidou) wsSend(quemConvidou.socket, { tipo: 'party-convite-recusado', de: client.login, nome: client.player.name });
      return wsSend(socket, { tipo: 'party-recusada', motivo: 'voce-recusou', texto: 'Você recusou o convite de party.' });
    }
    if (client.partyId) return partyError(socket, 'ja-em-party', 'Você já está em uma party. Saia dela para entrar em outra.');
    let partyFinal = party;
    if (!partyFinal) {
      // Convite de quem estava solo: a party nasce agora, com os dois.
      if (!quemConvidou) return partyError(socket, 'party-acabou', 'Quem te convidou saiu do jogo.');
      partyFinal = partyOf(quemConvidou.client);
      if (!partyFinal) {
        partyFinal = { id: 'party-' + (++partySeq) + '-' + Date.now().toString(36),
          leader: quemConvidou.client.login, members: new Set([quemConvidou.client.login]) };
        parties.set(partyFinal.id, partyFinal);
        quemConvidou.client.partyId = partyFinal.id;
      }
    }
    if (partyFinal.members.size >= PARTY_MAX) return partyError(socket, 'party-cheia', `Party cheia (máximo ${PARTY_MAX} players).`);
    partyFinal.members.add(client.login);
    client.partyId = partyFinal.id;
    if (client.targetLogin && partyFinal.members.has(client.targetLogin)) client.targetLogin = null;
    sendPartyUpdate(partyFinal, { motivo: 'membro-entrou', quem: client.login, nome: client.player.name });
    broadcast({ tipo: 'posicao', jogador: publicPlayer(client) }, socket);
  } else if (msg.tipo === 'party-sair') {
    if (!client.partyId) return partyError(socket, 'sem-party', 'Você não está em uma party.');
    const nome = client.player.name;
    removeFromParty(client, 'membro-saiu');
    wsSend(socket, { tipo: 'party-atualizada', party: null, motivo: 'voce-saiu', nome });
  } else if (msg.tipo === 'party-expulsar') {
    const party = partyOf(client);
    if (!party) return partyError(socket, 'sem-party', 'Você não está em uma party.');
    if (party.leader !== client.login) return partyError(socket, 'so-lider', 'Só o líder da party pode expulsar.');
    const alvoLogin = String(msg.alvo || '').toLowerCase();
    if (alvoLogin === client.login || !party.members.has(alvoLogin)) return partyError(socket, 'alvo-invalido', 'Esse player não está na sua party.');
    const achado = clientByLogin(alvoLogin);
    if (achado) {
      removeFromParty(achado.client, 'expulso');
      wsSend(achado.socket, { tipo: 'party-atualizada', party: null, motivo: 'voce-foi-expulso', nome: client.player.name });
    } else {
      party.members.delete(alvoLogin);
      if (party.members.size <= 1) dissolveParty(party, 'party-desfeita'); else sendPartyUpdate(party, { motivo: 'expulso', quem: alvoLogin });
    }
  } else if (msg.tipo === 'party-xp') {
    // XP compartilhada ao matar mob: o servidor confere party, distância
    // de quem está perto, posição do mob e teto/ritmo antes de distribuir.
    const party = partyOf(client);
    if (!party || party.members.size < 2) return;
    const agoraXp = Date.now();
    client.partyXpTimes = (client.partyXpTimes || []).filter((t) => agoraXp - t < 2000);
    if (client.partyXpTimes.length >= 10) return; // anti-spam de XP falsa
    const mobLevel = Math.max(1, Math.min(100, Number(msg.mobLevel) || client.player.level || 1));
    const tetoXp = 120 + mobLevel * 55; // cobre chefão do level sem abrir farm infinito
    const xpBase = Math.max(0, Math.min(tetoXp, Math.round(Number(msg.xp) || 0)));
    if (!xpBase) return;
    const mobX = Number(msg.x), mobY = Number(msg.y);
    if (isFinite(mobX) && isFinite(mobY) &&
        Math.hypot(client.player.x - mobX, client.player.y - mobY) > 1100) return;
    client.partyXpTimes.push(agoraXp);
    const xpParte = Math.max(1, Math.round(xpBase * 0.75));
    const mobNome = String(msg.mob || 'mob').slice(0, 40);
    for (const login of party.members) {
      if (login === client.login) continue;
      const achado = clientByLogin(login);
      if (!achado) continue;
      const dist = Math.hypot(achado.client.player.x - client.player.x,
                              achado.client.player.y - client.player.y);
      if (dist > PARTY_XP_DIST) continue; // longe: não ganha (tem que caçar junto)
      wsSend(achado.socket, { tipo: 'party-xp', xp: xpParte, xpBase, de: client.login,
        nome: client.player.name, mob: mobNome, mobLevel });
    }
  } else if (msg.tipo === 'selecionar-alvo') {
    // Target de PvP: só vale o player tocado/selecionado pelo atacante.
    const alvoLogin = String(msg.alvo || '').toLowerCase();
    if (!alvoLogin) {
      client.targetLogin = null;
      return wsSend(socket, { tipo: 'alvo-limpo' });
    }
    let alvo = null;
    for (const c2 of clients.values()) if (c2.login === alvoLogin) alvo = c2;
    if (!alvo || alvo === client) {
      client.targetLogin = null;
      return wsSend(socket, { tipo: 'pvp-recusado', motivo: 'alvo-invalido' });
    }
    client.targetLogin = alvo.login;
    return wsSend(socket, { tipo: 'alvo-selecionado', alvo: alvo.login, nome: alvo.player.name,
      level: alvo.player.level || 1, hp: alvo.player.hp, maxHp: alvo.player.maxHp });
  } else if (msg.tipo === 'ataque') {
    // PvP validado no servidor: target selecionado, distância, cidade
    // segura, ritmo e teto de dano. Sem target, o golpe é só visual/mobs.
    const nowAtk = Date.now();
    if (nowAtk - client.lastAttack < 380) return;
    client.lastAttack = nowAtk;
    const alvoLogin = String(msg.alvo || '').toLowerCase();
    let alvoSocket = null, alvo = null;
    for (const [s2, c2] of clients) if (c2.login === alvoLogin) { alvoSocket = s2; alvo = c2; }
    const poder = ['light','heavy','special'].includes(msg.poder) ? msg.poder : 'light';
    broadcast({ tipo: 'ataque-visual', de: client.login, nome: client.player.name, poder }, socket);
    if (!alvoLogin) return; // ataque normal sem alvo: não acerta player
    if (!client.targetLogin) return wsSend(socket, { tipo: 'pvp-recusado', motivo: 'sem-alvo' });
    if (alvoLogin !== client.targetLogin) return wsSend(socket, { tipo: 'pvp-recusado', motivo: 'alvo-nao-selecionado' });
    if (!alvo || alvo === client) {
      client.targetLogin = null;
      return wsSend(socket, { tipo: 'pvp-recusado', motivo: 'alvo-invalido' });
    }
    if (client.partyId && alvo.partyId === client.partyId) {
      client.targetLogin = null;
      return wsSend(socket, { tipo: 'pvp-recusado', motivo: 'mesma-party' });
    }
    const dist = Math.hypot(client.player.x - alvo.player.x, client.player.y - alvo.player.y);
    const armaDistancia = ['bow','staff','scepter'].includes(client.player.weapon);
    const alcance = poder === 'special' || armaDistancia ? 820 : 460;
    const cidades = [[480,380],[480,1280],[3000,1280],[4120,380],[5520,380],[5520,1280]];
    const naCidade = (q) => cidades.some(([cx,cy]) => Math.abs(q.x-cx) < 350 && Math.abs(q.y-cy) < 305);
    // Cidade Arena (coliseu nas Cachoeiras): PvP só com players, liberado
    // dentro do anel — não é cidade segura e nenhum mob entra lá.
    const ARENA = { x: 4200, y: 2200, r: 310 };
    const naArena = (q) => Math.hypot(q.x - ARENA.x, q.y - ARENA.y) < ARENA.r;
    const arenaDuelo = naArena(client.player) && naArena(alvo.player);
    if (dist > alcance || (!arenaDuelo && (naCidade(client.player) || naCidade(alvo.player)))) {
      return wsSend(socket, { tipo: 'pvp-recusado', motivo: dist > alcance ? 'longe' : 'cidade-segura' });
    }
    const teto = 12 + (client.player.level || 1) * 4 + (poder === 'heavy' ? 30 : poder === 'special' ? 55 : 0);
    const dano = Math.max(1, Math.min(teto, Math.round(Number(msg.dano) || teto * 0.6)));
    alvo.player.hp = Math.max(0, (alvo.player.hp || alvo.player.maxHp || 100) - dano);
    const morreu = alvo.player.hp <= 0;
    if (morreu) {
      client.player.pvpKills = (client.player.pvpKills || 0) + 1;
      alvo.player.pvpDeaths = (alvo.player.pvpDeaths || 0) + 1;
      alvo.player.hp = alvo.player.maxHp || 100;
      if (naArena(alvo.player)) {
        alvo.player.x = 4200; alvo.player.y = 2478; // caiu na arena: renasce no portão sul dela
      } else {
        alvo.player.x = 480; alvo.player.y = 490; // renasce em Aurora
      }
      accounts[client.login].player = { ...client.player };
      accounts[alvo.login].player = { ...alvo.player };
      saveAccounts();
      client.targetLogin = null;
      alvo.targetLogin = null;
      broadcast({ tipo: 'chat', de: '⚔️ PvP', texto: `${client.player.name} venceu ${alvo.player.name} no PvP!` });
    }
    wsSend(alvoSocket, { tipo: 'dano-pvp', de: client.login, nome: client.player.name, dano, poder, hp: alvo.player.hp, maxHp: alvo.player.maxHp, morreu, x: alvo.player.x, y: alvo.player.y });
    wsSend(socket, { tipo: 'acerto-pvp', alvo: alvo.login, nome: alvo.player.name, dano, hp: alvo.player.hp, maxHp: alvo.player.maxHp, morreu });
    broadcast({ tipo: 'posicao', jogador: publicPlayer(alvo) }, alvoSocket);
  } else if (msg.tipo === 'salvar') {
    accounts[client.login].player = { ...client.player };
    saveAccounts();
    wsSend(socket, { tipo: 'salvo' });
  } else if (msg.tipo === 'chat') {
    const now = Date.now();
    if (now - client.lastChat < 700) return; // anti-spam simples
    client.lastChat = now;
    const texto = String(msg.texto || '').slice(0, 240).trim();
    if (!texto) return;
    if (texto.startsWith('/') && client.role === 'admin') {
      const [cmd, ...rest] = texto.slice(1).split(' ');
      if (cmd === 'anuncio') return broadcast({ tipo: 'chat', de: '📣 Administrador', login: client.login, role: 'admin', texto: rest.join(' ') });
      if (cmd === 'jogadores') return wsSend(socket, { tipo: 'chat', de: 'Valfenda', texto: 'Online: ' + playerList().map((p) => p.name).join(', ') });
      if (cmd === 'restaurar-level' || cmd === 'level') {
        const alvoLogin = (rest[0] || '').toLowerCase();
        const alvoLevel = Math.min(100, Math.max(1, Math.round(Number(rest[1]) || 0)));
        if (!alvoLogin || !alvoLevel) return wsSend(socket, { tipo: 'chat', de: 'Valfenda', texto: 'Uso: /restaurar-level login level (ex.: /restaurar-level max 34)' });
        const conta = accounts[alvoLogin];
        if (!conta) return wsSend(socket, { tipo: 'chat', de: 'Valfenda', texto: `Conta "${alvoLogin}" não existe neste servidor (pode ter se perdido num reinício). Peça para ele criar a conta de novo com o MESMO login e a senha dele, entrar no jogo, e aí repita /restaurar-level ${alvoLogin} ${alvoLevel}.` });
        const r = aplicarRestauracaoLevel(conta, alvoLevel);
        const achado = clientByLogin(alvoLogin);
        if (achado) {
          achado.client.player.level = Math.max(achado.client.player.level || 1, r.destino);
          wsSend(achado.socket, { tipo: 'restaurar-level', level: r.destino });
          broadcast({ tipo: 'posicao', jogador: publicPlayer(achado.client) }, achado.socket);
        }
        return wsSend(socket, { tipo: 'chat', de: 'Valfenda', texto: r.mudou
          ? `✅ ${alvoLogin} restaurado: nível ${r.atual} → ${r.destino}, com as mesmas armas/asa/armadura do save. ${achado ? 'Ele já recebeu na tela.' : 'Vale quando ele entrar de novo.'}`
          : `${alvoLogin} já está no nível ${r.atual} (nada foi baixado).` });
      }
      if (cmd === 'expulsar') {
        const alvo = (rest[0] || '').toLowerCase();
        for (const [s, c] of clients) if (c.login === alvo && c.role !== 'admin') { wsSend(s, { tipo: 'chat', de: 'Valfenda', texto: 'Você foi expulso pelo Administrador.' }); s.end(); }
        return wsSend(socket, { tipo: 'chat', de: 'Valfenda', texto: `Expulsando ${alvo}...` });
      }
    }
    if (msg.canal === 'party') {
      const party = partyOf(client);
      if (!party) return wsSend(socket, { tipo: 'chat', de: '👥 Party', texto: 'Você ainda não está em uma party com players. Toque em 👥 Party e envie um convite!' });
      for (const login of party.members) {
        const achado = clientByLogin(login);
        if (achado) wsSend(achado.socket, { tipo: 'chat', de: client.player.name, login: client.login, role: client.role, texto, canal: 'party' });
      }
      return;
    }
    broadcast({ tipo: 'chat', de: client.player.name, login: client.login, role: client.role, texto });
  }
}

// Ping periódico: derruba conexão morta (celular que sumiu da rede)
// para não ficar player fantasma online nem socket vazando.
setInterval(() => {
  const agora = Date.now();
  for (const [socket, client] of clients) {
    if (agora - (client.lastSeen || 0) > 90000) { try { socket.destroy(); } catch { /* ok */ } continue; }
    try { socket.write(Buffer.from([0x89, 0])); } catch { /* fecha no erro */ }
  }
}, 30000).unref?.();

// ---------- Início ----------
loadAccounts().then(() => {
  if (ADMIN_PASSWORD) {
    if (!accounts[ADMIN_LOGIN]) createAccount(ADMIN_LOGIN, ADMIN_PASSWORD, 'admin');
    else if (!checkPassword(ADMIN_LOGIN, ADMIN_PASSWORD)) {
      // Senha do dono mudou na hospedagem: atualiza a conta do Administrador.
      const salt = crypto.randomBytes(16).toString('hex');
      accounts[ADMIN_LOGIN].salt = salt;
      accounts[ADMIN_LOGIN].hash = hashPassword(ADMIN_PASSWORD, salt);
      accounts[ADMIN_LOGIN].role = 'admin';
      saveAccounts();
    }
    console.log(`Administrador pronto: login "${ADMIN_LOGIN}" (senha definida na hospedagem).`);
  } else {
    console.log('AVISO: ADMIN_PASSWORD não definida — nenhuma conta de Administrador ainda.');
  }
  server.listen(PORT, '0.0.0.0', () => console.log(`Valfenda online na porta ${PORT}`));
});
