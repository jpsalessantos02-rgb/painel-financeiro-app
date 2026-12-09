/* Carrega os dados do painel.
   1. Tenta a pasta dados/ (seus números reais, fora do Git).
   2. Se ela não existir (no celular, por exemplo), usa os números guardados no aparelho
      pelo arquivo trancado (js/guarda.js).
   3. Sem nenhum dos dois, usa exemplo/ (dados inventados) e avisa na tela.
   Os arquivos são <script> (e não fetch de .json) para funcionar com o painel
   aberto direto do computador. */
(function () {
  'use strict';

  function carregarScript(src) {
    return new Promise(function (ok, falha) {
      var s = document.createElement('script');
      s.src = src;
      s.charset = 'utf-8';
      s.onload = function () { ok(); };
      s.onerror = function () { s.remove(); falha(new Error('não abriu ' + src)); };
      document.head.appendChild(s);
    });
  }

  function carregarPasta(pasta) {
    window.PAINEL_DADOS = { meses: {} };
    return carregarScript(pasta + 'indice.js').then(function () {
      var indice = window.PAINEL_DADOS.indice;
      if (!indice || !indice.meses || !indice.meses.length) throw new Error('índice vazio em ' + pasta);
      var arquivos = ['fixos'].concat(indice.meses, indice.periodos ? ['periodos'] : []);
      return Promise.all(arquivos.map(function (nome) { return carregarScript(pasta + nome + '.js'); }));
    }).then(function () {
      var d = window.PAINEL_DADOS;
      var faltando = d.indice.meses.filter(function (m) { return !d.meses[m]; });
      if (!d.fixos || faltando.length) throw new Error('arquivos faltando em ' + pasta + ': ' + (faltando.join(', ') || 'fixos'));
      return d;
    });
  }

  // dados guardados neste aparelho pelo arquivo trancado (celular); sem eles, null
  function doAparelho() {
    if (!window.Guarda) return Promise.resolve(null);
    return window.Guarda.ler().then(function (p) {
      if (!p || !p.indice || !p.indice.meses || !p.indice.meses.length) return null;
      p.origem = 'aparelho';
      return p;
    }, function () { return null; });
  }

  window.carregarDadosDoPainel = function () {
    return carregarPasta('../dados/').then(function (d) {
      d.ehExemplo = false;
      d.origem = 'pasta';
      return d;
    }, function () {
      return doAparelho().then(function (p) {
        if (p) { p.ehExemplo = false; return p; }
        return carregarPasta('../exemplo/').then(function (d) {
          d.ehExemplo = true;
          d.origem = 'exemplo';
          return d;
        });
      });
    });
  };
})();
