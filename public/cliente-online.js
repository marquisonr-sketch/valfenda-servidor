// Integração do jogo Valfenda completo com o servidor online.
// Login/senha são validados no servidor; admin = Administrador, outros = players.
// Presença/posição/chat chegam por WebSocket e o progresso da conta é
// sincronizado com /api/save (sem guardar a senha no navegador).
window.ValfendaOnline = (() => {
  'use strict';
  let ws = null, callbacks = {}, token = '', loginAtual = '', roleAtual = 'player';
  let reconectarTimer = null, tentativas = 0, fecharDeProposito = false;
  let jogadores = {}, ultimoSaveHash = '', saveTimer = null, naoLidas = 0, chatAberto = false;
  let alvoAtual = null; // login do player selecionado (target de PvP)
  let seloChave = '', alvoChave = '', ultimoSaveRaw = '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  // Selo pequeno de presença (minimizável, não cobre joystick/poderes).
  function selo() {
    let el = document.getElementById('valfendaOnlineSelo');
    if (el) return el;
    el = document.createElement('button');
    el.id = 'valfendaOnlineSelo';
    el.type = 'button';
    el.setAttribute('aria-label', 'Jogadores online');
    el.style.cssText = [
      'position:fixed', 'left:8px', 'top:calc(env(safe-area-inset-top,0px) + 8px)',
      'z-index:9999', 'border:1.5px solid rgba(255,217,119,.85)', 'border-radius:999px',
      'background:rgba(10,16,30,.88)', 'color:#ffe9a8', 'font:800 13px system-ui,sans-serif',
      'padding:7px 11px', 'box-shadow:0 6px 18px rgba(0,0,0,.45)', 'cursor:pointer',
      'max-width:min(78vw,340px)', 'text-align:left', 'line-height:1.25',
    ].join(';');
    el.addEventListener('click', () => {
      el.dataset.aberto = el.dataset.aberto === '1' ? '' : '1';
      desenharSelo();
    });
    document.body.appendChild(el);
    return el;
  }
  function desenharSelo() {
    if (!document.body) return;
    const chaveSelo = (ws && ws.readyState === 1 ? '1' : '0') + ':' +
      Object.keys(jogadores).length + ':' + (document.getElementById('valfendaOnlineSelo') || {}).dataset?.aberto +
      (document.getElementById('valfendaOnlineSelo')?.dataset.aberto === '1'
        ? ':' + Object.values(jogadores).map((j) => j.login + j.level).join(',') : '');
    if (chaveSelo === seloChave) return;
    seloChave = chaveSelo;
    const el = selo();
    const lista = Object.values(jogadores);
    const conectado = !!(ws && ws.readyState === 1);
    if (el.dataset.aberto === '1') {
      el.innerHTML = (conectado ? '🌐 <b>Online (' + lista.length + ')</b>' : '🌐 <b>Reconectando…</b>') +
        (lista.length
          ? '<br>' + lista.map((j) => esc(j.name || j.login) + ' · Nv ' + (j.level || 1) +
              (j.role === 'admin' ? ' 👑' : '')).join('<br>')
          : '<br>Ninguém mais online agora.') +
        '<br><small>toque para minimizar</small>';
    } else {
      el.textContent = conectado ? '🌐 Online: ' + lista.length : '🌐 Reconectando…';
    }
  }


  function aviso(texto, cor) {
    if (!document.body) return;
    let box = document.getElementById('valfendaAvisos');
    if (!box) {
      box = document.createElement('div'); box.id = 'valfendaAvisos';
      box.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 52px);transform:translateX(-50%);z-index:9998;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none;width:min(92vw,460px)';
      document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.textContent = texto;
    el.style.cssText = 'background:rgba(10,16,30,.92);color:' + (cor || '#ffe9a8') + ';border:1.5px solid rgba(255,217,119,.8);border-radius:999px;padding:7px 14px;font:800 13px system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.45);text-align:center;max-width:100%';
    box.appendChild(el);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; setTimeout(() => el.remove(), 450); }, 3400);
  }
  function botaoChat() {
    if (!document.body) return null;
    let b = document.getElementById('valfendaChatBtn');
    if (b) return b;
    b = document.createElement('button'); b.id = 'valfendaChatBtn'; b.type = 'button';
    b.setAttribute('aria-label', 'Abrir chat online');
    b.style.cssText = 'position:fixed;right:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 118px);z-index:9999;width:54px;height:54px;border-radius:50%;border:2px solid rgba(255,217,119,.9);background:rgba(10,16,30,.92);color:#ffe9a8;font-size:24px;box-shadow:0 8px 20px rgba(0,0,0,.5);cursor:pointer';
    b.innerHTML = '💬';
    b.addEventListener('click', () => {
      naoLidas = 0; desenharBotaoChat();
      if (callbacks.aoAbrirChat) callbacks.aoAbrirChat(); else aviso('Entre no jogo para usar o chat.');
    });
    document.body.appendChild(b); return b;
  }
  function desenharBotaoChat() {
    const b = botaoChat(); if (!b) return;
    b.innerHTML = '💬' + (naoLidas ? '<span style="position:absolute;top:-4px;right:-4px;background:#dc2626;color:#fff;border-radius:999px;min-width:20px;height:20px;font:800 12px system-ui;display:inline-flex;align-items:center;justify-content:center;padding:0 4px">' + Math.min(99, naoLidas) + '</span>' : '');
    b.style.position = 'fixed';
  }
  // Painel do alvo selecionado: nome, level e HP; ✕ limpa o target.
  function painelAlvo() {
    if (!document.body) return null;
    let el = document.getElementById('valfendaAlvo');
    if (el) return el;
    el = document.createElement('div'); el.id = 'valfendaAlvo';
    el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 8px);transform:translateX(-50%);z-index:9999;display:none;align-items:center;gap:8px;border:2px solid rgba(248,113,113,.95);border-radius:14px;background:rgba(30,10,14,.92);color:#fff1f2;font:800 13px system-ui,sans-serif;padding:7px 8px 7px 12px;box-shadow:0 8px 22px rgba(0,0,0,.5);max-width:min(86vw,360px)';
    el.innerHTML = '<span id="valfendaAlvoInfo"></span>' +
      '<span style="display:block;width:104px;height:8px;border-radius:999px;background:rgba(255,255,255,.22);overflow:hidden"><span id="valfendaAlvoHp" style="display:block;height:100%;background:#4ade80"></span></span>' +
      '<button id="valfendaAlvoLimpar" type="button" aria-label="Limpar alvo" style="border:0;border-radius:999px;width:28px;height:28px;background:rgba(255,255,255,.16);color:#fff;font:900 15px system-ui;cursor:pointer">✕</button>';
    document.body.appendChild(el);
    el.querySelector('#valfendaAlvoLimpar').addEventListener('click', () => limparAlvo(true));
    return el;
  }
  function desenharAlvo() {
    const el = painelAlvo(); if (!el) return;
    const j = alvoAtual ? jogadores[alvoAtual] : null;
    if (!j) { el.style.display = 'none'; return; }
    const chaveAlvo = j.login + ':' + Math.round(j.hp || 0) + '/' + Math.round(j.maxHp || 0) + ':' + (j.level || 1);
    if (chaveAlvo === alvoChave && el.style.display === 'flex') return;
    alvoChave = chaveAlvo;
    const pct = j.maxHp ? Math.max(0, Math.min(100, (j.hp || 0) / j.maxHp * 100)) : 100;
    el.querySelector('#valfendaAlvoInfo').textContent = '🎯 ' + (j.name || j.login) + ' · Nv ' + (j.level || 1) +
      (j.maxHp ? ' · HP ' + Math.max(0, Math.round(j.hp || 0)) + '/' + Math.round(j.maxHp) : '');
    const barra = el.querySelector('#valfendaAlvoHp');
    barra.style.width = pct + '%';
    barra.style.background = pct > 35 ? '#4ade80' : '#f87171';
    el.style.display = 'flex';
  }
  function selecionarAlvo(login) {
    if (!login || login === loginAtual || !jogadores[login]) return false;
    alvoAtual = login;
    desenharAlvo();
    enviar({ tipo: 'selecionar-alvo', alvo: login });
    if (callbacks.aoSelecionarAlvo) callbacks.aoSelecionarAlvo(jogadores[login]);
    return true;
  }
  function limparAlvo(avisarServidor) {
    const tinha = !!alvoAtual;
    alvoAtual = null; alvoChave = '';
    desenharAlvo();
    if (tinha && avisarServidor !== false) enviar({ tipo: 'selecionar-alvo', alvo: '' });
    if (tinha && callbacks.aoSelecionarAlvo) callbacks.aoSelecionarAlvo(null);
  }
  function conectar(novoToken, cbs, info) {
    token = novoToken || token;
    callbacks = cbs || callbacks;
    if (info) { loginAtual = info.login || loginAtual; roleAtual = info.role || roleAtual; }
    fecharDeProposito = false;
    clearTimeout(reconectarTimer);
    if (ws && ws.readyState <= 1) { try { ws.close(); } catch (e) { /* já fechado */ } }
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(proto + '://' + location.host + '/ws?token=' + encodeURIComponent(token));
    desenharSelo(); desenharBotaoChat();
    ws.onopen = () => {
      tentativas = 0;
      desenharSelo();
      if (callbacks.aoConectar) callbacks.aoConectar();
      sincronizarSave(true);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.tipo === 'bem-vindo') {
        jogadores = {};
        (m.jogadores || []).forEach((j) => {
          jogadores[j.login] = j;
          if (callbacks.aoEntrarJogador) callbacks.aoEntrarJogador(j);
        });
      }
      if (m.tipo === 'entrou' && m.jogador) {
        jogadores[m.jogador.login] = m.jogador;
        if (m.jogador.login !== loginAtual) aviso('🌐 ' + (m.jogador.name || m.jogador.login) + ' entrou no mundo · Nv ' + (m.jogador.level || 1));
        if (callbacks.aoEntrarJogador) callbacks.aoEntrarJogador(m.jogador);
      }
      if (m.tipo === 'posicao' && m.jogador) {
        jogadores[m.jogador.login] = m.jogador;
        if (m.jogador.login === alvoAtual) desenharAlvo();
        if (callbacks.aoMoverJogador) callbacks.aoMoverJogador(m.jogador);
      }
      if (m.tipo === 'saiu') {
        const quem = jogadores[m.login];
        delete jogadores[m.login];
        if (m.login === alvoAtual) limparAlvo(false);
        if (m.login !== loginAtual) aviso('🌐 ' + (m.nome || (quem && quem.name) || m.login) + ' saiu do mundo', '#bae6fd');
        if (callbacks.aoSairJogador) callbacks.aoSairJogador(m.login);
      }
      if (m.tipo === 'alvo-selecionado' && m.alvo) {
        alvoAtual = m.alvo;
        if (jogadores[m.alvo]) Object.assign(jogadores[m.alvo], { name: m.nome, level: m.level, hp: m.hp, maxHp: m.maxHp });
        desenharAlvo();
      }
      if (m.tipo === 'alvo-limpo') { alvoAtual = null; desenharAlvo(); }
      if (m.tipo === 'acerto-pvp' && m.morreu) limparAlvo(false);
      if (m.tipo === 'dano-pvp' && m.morreu) limparAlvo(false);
      if (m.tipo === 'pvp-recusado' && (m.motivo === 'alvo-invalido')) limparAlvo(false);
      if ((m.tipo === 'ataque-visual' || m.tipo === 'dano-pvp' || m.tipo === 'acerto-pvp' || m.tipo === 'pvp-recusado' || m.tipo === 'alvo-selecionado') && callbacks.aoPvP) callbacks.aoPvP(m);
      if (m.tipo === 'chat') { if (m.login && m.login !== loginAtual) { naoLidas += 1; desenharBotaoChat(); } if (callbacks.aoChat) callbacks.aoChat(m.de, m.texto, m.role, m.login); }
      desenharSelo();
    };
    ws.onclose = () => {
      desenharSelo();
      if (callbacks.aoDesconectar) callbacks.aoDesconectar();
      if (!fecharDeProposito && token) {
        tentativas += 1;
        const espera = Math.min(15000, 1000 * Math.pow(1.7, Math.min(tentativas, 6)));
        reconectarTimer = setTimeout(() => conectar(token, callbacks), espera + Math.random() * 600);
      }
    };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* reconecta no onclose */ } };
    return ws;
  }

  function enviar(obj) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  }

  // O jogo salva localmente em elfoOrcContasV1; aqui esse save sobe para a
  // conta do servidor, para continuar em outro aparelho com o mesmo login.
  function saveLocal() {
    try {
      const raw = localStorage.getItem('elfoOrcContasV1') || '{}';
      if (raw === ultimoSaveRaw) return null; // nada mudou: sem parse nem hash
      ultimoSaveRaw = raw;
      const store = JSON.parse(raw);
      if (roleAtual === 'admin') {
        return store.adminSave ? { save: store.adminSave, updatedAt: Date.now() } : null;
      }
      const rec = store.accounts && store.accounts[loginAtual];
      return rec && rec.save ? { save: rec.save, updatedAt: rec.updatedAt || Date.now() } : null;
    } catch (e) { return null; }
  }
  async function sincronizarSave(forcar) {
    if (!token || !loginAtual) return;
    const local = saveLocal();
    if (!local) return;
    const texto = JSON.stringify(local.save);
    let hash = 0;
    for (let i = 0; i < texto.length; i++) hash = (hash * 31 + texto.charCodeAt(i)) | 0;
    const chave = loginAtual + ':' + hash + ':' + texto.length;
    if (!forcar && chave === ultimoSaveHash) return;
    try {
      const r = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ save: local.save, updatedAt: local.updatedAt }),
      });
      if (r.ok) ultimoSaveHash = chave; else ultimoSaveRaw = '';
    } catch (e) { ultimoSaveRaw = ''; /* sem rede: tenta de novo no próximo ciclo */ }
  }
  saveTimer = setInterval(() => sincronizarSave(false), 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') sincronizarSave(true);
  });

  return {
    conectar,
    desconectar() {
      fecharDeProposito = true;
      clearTimeout(reconectarTimer);
      token = ''; jogadores = {}; alvoAtual = null; desenharAlvo();
      if (ws) { try { ws.close(); } catch (e) { /* já fechado */ } }
      desenharSelo();
    },
    enviarPosicao(p) { enviar(Object.assign({ tipo: 'posicao' }, p || {})); },
    enviarChat(texto) { enviar({ tipo: 'chat', texto }); },
    selecionarAlvo,
    limparAlvo() { limparAlvo(true); },
    alvo: () => alvoAtual,
    // Só manda dano PvP para o target selecionado; sem target vai alvo vazio
    // (ataque normal/visual, sem acertar nenhum player).
    enviarAtaque(alvo, dano, poder) {
      enviar({ tipo: 'ataque', alvo: alvo && alvo === alvoAtual ? alvo : '', dano, poder });
    },
    aviso,
    salvar() { enviar({ tipo: 'salvar' }); sincronizarSave(true); },
    conectado: () => !!(ws && ws.readyState === 1),
    jogadores: () => Object.values(jogadores),
    login: () => loginAtual,
    role: () => roleAtual,
  };
})();
