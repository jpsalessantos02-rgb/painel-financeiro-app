/* Peças usadas pelas telas do celular. Não fazem contas de dinheiro. */
(function () {
  'use strict';
  var el = window.UI.el;
  var F = window.Formato;
  var SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

  // A cor segue a categoria (nunca a posição na lista). Sempre acompanha o nome escrito.
  var CORES = [
    [/mercado|aliment/, 1], [/transporte|uber|combust/, 2], [/morad|casa|aluguel|contas fixas/, 3],
    [/restaurante|lazer|delivery/, 4], [/assinatura|digita|compra/, 5], [/saude|farmacia|educa/, 6]
  ];
  function classeCategoria(nome) {
    var s = String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    var achada = CORES.find(function (c) { return c[0].test(s); });
    return 'cat-' + (achada ? achada[1] : 0);
  }
  function ponto(categoria) {
    var p = el('span', 'app-ponto ' + classeCategoria(categoria));
    p.setAttribute('aria-hidden', 'true');
    return p;
  }

  // "2026-11-28" → "sábado, 28/11"
  function dia(iso) {
    return SEMANA[new Date(iso + 'T12:00:00').getDay()] + ', ' + F.data(iso).slice(0, 5);
  }
  function maiuscula(s) { return String(s).replace(/^./, function (c) { return c.toUpperCase(); }); }
  function nomeMes(id) { return F.mes(id).split(' de ')[0]; }

  function card(titulo, classe) {
    var c = el('section', 'app-card' + (classe ? ' ' + classe : ''));
    if (titulo) c.appendChild(el('h2', 'app-card-titulo', titulo));
    return c;
  }

  // valor de um lançamento com o sinal: +entrada, −saída, e sem sinal o que só mudou de lugar
  function valorDe(l) {
    return F.reais(l.tipo === 'saida' ? -l.valor : l.valor, l.tipo === 'entrada');
  }

  function simples(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(); }

  // um lançamento: ponto da categoria, nome, detalhe e valor (verde entra, vermelho suave sai)
  function lancamento(l, detalhe, aoTocar) {
    var li = el('li');
    var linha = el(aoTocar ? 'button' : 'div', 'app-lanc');
    if (aoTocar) {
      linha.type = 'button';
      linha.setAttribute('aria-haspopup', 'dialog');
      linha.addEventListener('click', function () { aoTocar(l); });
    }
    linha.appendChild(ponto(l.categoria));
    var meio = el('span', 'app-lanc-meio');
    meio.appendChild(el('span', 'app-lanc-nome', l.descricao));
    // "Assinaturas / Assinaturas": o detalhe não repete o nome
    var obs = String(detalhe || '').split(' · ').filter(function (p) { return p && simples(p) !== simples(l.descricao); }).join(' · ');
    if (obs) meio.appendChild(el('span', 'app-lanc-obs', obs));
    linha.appendChild(meio);
    linha.appendChild(el('span', 'app-valor app-' + l.tipo, valorDe(l)));
    li.appendChild(linha);
    return li;
  }

  // pares "nome — valor" (usados nas folhas e nos cards)
  function pares(lista) {
    var dl = el('dl', 'app-pares');
    lista.forEach(function (p) {
      if (p[1] === null || p[1] === undefined || p[1] === '') return;
      var linha = el('div', p[2] || '');
      linha.appendChild(el('dt', null, p[0]));
      linha.appendChild(el('dd', null, p[1]));
      dl.appendChild(linha);
    });
    return dl;
  }

  // o app sempre abre o mês mais recente (o seletor de mês é do painel do computador)
  function ultimoMes(d) {
    var id = d.indice.meses[d.indice.meses.length - 1];
    return { id: id, dados: d.meses[id], resumo: d.meses[id].resumo };
  }

  window.AppCelular = window.AppCelular || {};
  window.AppCelular.telas = {};
  window.AppCelular.pecas = {
    classeCategoria: classeCategoria, ponto: ponto, dia: dia, maiuscula: maiuscula, nomeMes: nomeMes,
    card: card, lancamento: lancamento, valorDe: valorDe, pares: pares, ultimoMes: ultimoMes
  };
})();
