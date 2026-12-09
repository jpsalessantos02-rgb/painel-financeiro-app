/* Faz o app abrir sem internet.
   Guarda uma cópia das telas (HTML, CSS, JS, ícones) e do mês de exemplo. Abre sempre da
   cópia, que é rápida, e busca a versão nova em segundo plano: uma atualização do app
   aparece na próxima vez que você abrir.
   Os seus números NÃO passam por aqui: no celular eles ficam no próprio aparelho
   (js/guarda.js), e a pasta dados/ do computador nunca é copiada para este cache. */
'use strict';

// montar_site.py troca este nome a cada publicação: a versão nova chega inteira, nunca misturada
var CACHE = 'painel-20261208215254';
var TELAS = [
  './', 'index.html', 'estilo.css', 'manifest.webmanifest',
  'js/icones.js', 'js/formato.js', 'js/guarda.js', 'js/dados.js', 'js/comum.js', 'js/geral.js',
  'js/gastos.js', 'js/cartoes.js', 'js/planejamento.js', 'js/inicio.js', 'js/carregar.js', 'js/app.js',
  'app/shell.css', 'app/folha.js', 'app/barra.js', 'app/pecas.js', 'app/inicio.js', 'app/gastos.js', 'app/cartoes.js', 'app/planejamento.js', 'app/mais.js', 'app/shell.js',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/apple-touch-icon.png'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(TELAS.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () {
    return self.skipWaiting();
  }));
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.filter(function (n) { return n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

function podeGuardar(url) {
  return url.origin === self.location.origin && url.pathname.indexOf('/dados/') < 0;
}

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (!podeGuardar(url)) return; // dados reais do computador e outros sites: direto da rede

  ev.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (copia) {
      var daRede = fetch(req).then(function (resp) {
        if (resp && resp.ok) cache.put(req, resp.clone());
        return resp;
      });
      if (copia) {
        ev.waitUntil(daRede.catch(function () {})); // atualiza a cópia sem segurar a tela
        return copia;
      }
      return daRede;
    });
  }));
});
