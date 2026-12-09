/* Peças de desenho usadas por todas as abas. Não fazem contas. */
(function () {
  'use strict';
  var F = window.Formato;

  // cria um elemento com classe e texto (texto sempre por textContent)
  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined && texto !== null) e.textContent = texto;
    return e;
  }
  function svg(tag, attrs) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function icone(nome) {
    var i = el('i');
    i.setAttribute('data-icon', nome);
    return i;
  }
  function vazio(texto) { return el('p', 'nota vazio-curto', texto); }

  // lista de barras: [{nome, valor, pct}] (o % já vem calculado)
  function listaDeBarras(itens, nomes, extra) {
    var ul = el('ul', 'barras');
    itens.forEach(function (i) {
      var li = el('li');
      var topo = el('div', 'barras-topo');
      topo.appendChild(el('span', null, (nomes && nomes[i.nome]) || i.nome));
      topo.appendChild(el('span', 'num', F.reais(i.valor) + ' · ' + F.pct(i.pct)));
      li.appendChild(topo);
      var trilho = el('div', 'trilho');
      var cheio = el('div', 'cheio');
      cheio.style.width = Math.max(0, Math.min(100, i.pct || 0)) + '%';
      trilho.appendChild(cheio);
      li.appendChild(trilho);
      if (extra) extra(li, i);
      ul.appendChild(li);
    });
    return ul;
  }

  // linha nome / valor, com observação opcional embaixo do nome
  function linhaValor(nome, valor, obs, classe) {
    var li = el('li', classe || '');
    var esq = el('div');
    esq.appendChild(el('span', 'nome', nome));
    if (obs) esq.appendChild(el('span', 'obs', obs));
    li.appendChild(esq);
    li.appendChild(el('span', 'num valor', valor));
    return li;
  }

  // período coberto por um "periodo" da planilha: "mar–ago de 2026"
  function nomePeriodo(p) {
    return F.mesCurto(p.inicio) + '–' + F.mesCurto(p.fim) + ' de ' + p.fim.slice(0, 4);
  }
  function periodoDoMes(d, id) {
    return (d.periodos || []).find(function (p) { return p.inicio <= id && id <= p.fim; });
  }

  window.UI = {
    el: el, svg: svg, icone: icone, vazio: vazio, listaDeBarras: listaDeBarras,
    linhaValor: linhaValor, nomePeriodo: nomePeriodo, periodoDoMes: periodoDoMes
  };
})();
