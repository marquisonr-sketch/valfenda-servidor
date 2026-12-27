// Valfenda — service worker mínimo para "Instalar app" / tela inicial.
// Sem cache do jogo de propósito: tudo vem da rede, então uma atualização
// nova no servidor aparece na hora e nunca fica presa numa versão velha.
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Só GET passa por aqui; login/save (POST) e WebSocket nem chegam neste ponto.
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request));
});
