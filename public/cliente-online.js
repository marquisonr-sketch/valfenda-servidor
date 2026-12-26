// Integração do jogo Valfenda completo com o servidor online.
// Login/senha são validados no servidor; admin = Administrador, outros = players.
// Presença/posição/chat chegam por WebSocket e o progresso da conta é
// sincronizado com /api/save (sem guardar a senha no navegador).
window.ValfendaOnline = (() => {
  'use strict';
  let ws = null, callbacks = {}, token = '', loginAtual = '', roleAtual = 'player';
  let reconectarTimer = null, tentativas = 0, fecharDeProposito = false;
  let jogadores = {}, ultimoSaveHash = '', saveTimer = null;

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

  function conectar(novoToken, cbs, info) {
    token = novoToken || token;
    callbacks = cbs || callbacks;
    if (info) { loginAtual = info.login || loginAtual; roleAtual = info.role || roleAtual; }
    fecharDeProposito = false;
    clearTimeout(reconectarTimer);
    if (ws && ws.readyState <= 1) { try { ws.close(); } catch (e) { /* já fechado */ } }
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(proto + '://' + location.host + '/ws?token=' + encodeURIComponent(token));
    desenharSelo();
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
        if (callbacks.aoEntrarJogador) callbacks.aoEntrarJogador(m.jogador);
      }
      if (m.tipo === 'posicao' && m.jogador) {
        jogadores[m.jogador.login] = m.jogador;
        if (callbacks.aoMoverJogador) callbacks.aoMoverJogador(m.jogador);
      }
      if (m.tipo === 'saiu') {
        delete jogadores[m.login];
        if (callbacks.aoSairJogador) callbacks.aoSairJogador(m.login);
      }
      if (m.tipo === 'chat' && callbacks.aoChat) callbacks.aoChat(m.de, m.texto, m.role, m.login);
      desenharSelo();
    };
    ws.onclose = () => {
      desenharSelo();
      if (callbacks.aoDesconectar) callbacks.aoDesconectar();
      if (!fecharDeProposito && token) {
        tentativas += 1;
        const espera = Math.min(15000, 1000 * Math.pow(1.7, Math.min(tentativas, 6)));
        reconectarTimer = setTimeout(() => conectar(token, callbacks), espera);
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
      const store = JSON.parse(localStorage.getItem('elfoOrcContasV1') || '{}');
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
      if (r.ok) ultimoSaveHash = chave;
    } catch (e) { /* sem rede: tenta de novo no próximo ciclo */ }
  }
  saveTimer = setInterval(() => sincronizarSave(false), 8000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') sincronizarSave(true);
  });

  return {
    conectar,
    desconectar() {
      fecharDeProposito = true;
      clearTimeout(reconectarTimer);
      token = ''; jogadores = {};
      if (ws) { try { ws.close(); } catch (e) { /* já fechado */ } }
      desenharSelo();
    },
    enviarPosicao(p) { enviar(Object.assign({ tipo: 'posicao' }, p || {})); },
    enviarChat(texto) { enviar({ tipo: 'chat', texto }); },
    salvar() { enviar({ tipo: 'salvar' }); sincronizarSave(true); },
    conectado: () => !!(ws && ws.readyState === 1),
    jogadores: () => Object.values(jogadores),
    login: () => loginAtual,
    role: () => roleAtual,
  };
})();
