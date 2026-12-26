// Integração do jogo Valfenda com o servidor online.
// Como usar dentro do jogo (depois do login no servidor):
//   ValfendaOnline.conectar(token, {
//     aoEntrarJogador: (j) => { /* desenhar outro jogador */ },
//     aoMoverJogador:  (j) => { /* atualizar posição do outro */ },
//     aoSairJogador:   (login) => { /* remover do mapa */ },
//     aoChat:          (de, texto) => { /* mostrar no chat do jogo */ },
//   });
//   ValfendaOnline.enviarPosicao({ x, y, z, name, class, level });
//   ValfendaOnline.enviarChat('Olá!');
//   ValfendaOnline.salvar();
window.ValfendaOnline = (() => {
  let ws = null;
  let callbacks = {};
  function conectar(token, cbs) {
    callbacks = cbs || {};
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`);
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.tipo === 'bem-vindo') (m.jogadores || []).forEach((j) => callbacks.aoEntrarJogador && callbacks.aoEntrarJogador(j));
      if (m.tipo === 'entrou') callbacks.aoEntrarJogador && callbacks.aoEntrarJogador(m.jogador);
      if (m.tipo === 'posicao') callbacks.aoMoverJogador && callbacks.aoMoverJogador(m.jogador);
      if (m.tipo === 'saiu') callbacks.aoSairJogador && callbacks.aoSairJogador(m.login);
      if (m.tipo === 'chat') callbacks.aoChat && callbacks.aoChat(m.de, m.texto, m.role);
    };
    ws.onclose = () => { if (callbacks.aoDesconectar) callbacks.aoDesconectar(); };
    return ws;
  }
  function enviar(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }
  return {
    conectar,
    enviarPosicao: (p) => enviar({ tipo: 'posicao', ...p }),
    enviarChat: (texto) => enviar({ tipo: 'chat', texto }),
    salvar: () => enviar({ tipo: 'salvar' }),
    conectado: () => !!ws && ws.readyState === 1,
  };
})();
