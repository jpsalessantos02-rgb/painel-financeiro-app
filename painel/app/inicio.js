/* Tela Início do celular: saldo, disponível, gasto acumulado e últimos lançamentos.
   Os números vêm de ferramentas/inicio.py e diario.py; aqui só se desenha. */
(function () {
  'use strict';
  var U = window.UI, el = U.el, svg = U.svg;
  var F = window.Formato;
  var A = window.AppCelular, P = A.pecas;
  var DIAS_PARA_AVISAR = 35;
  var observador = null;

  function velho(d, i, mes) {
    var ref = (i && i.hoje) || mes.dados.atualizado_em;
    if (d.ehExemplo || !ref) return null;
    var dias = Math.floor((Date.now() - new Date(ref + 'T12:00:00').getTime()) / 86400000);
    if (dias <= DIAS_PARA_AVISAR) return null;
    return el('p', 'app-aviso', 'Estes números são de ' + F.data(ref) + ' (' + dias + ' dias atrás). Atualize o mês.');
  }

  // ---------- saldo e disponível ----------
  function comoCheguei(i) {
    var c = el('div', 'app-pilha');
    c.appendChild(P.pares(i.passos.map(function (p) { return [p.nome, F.reais(p.sinal === '−' ? -p.valor : p.valor, true)]; })
      .concat([['Disponível', F.reais(i.pode_gastar), 'total']])));
    c.appendChild(el('h3', null, 'Contas no saldo'));
    c.appendChild(P.pares(i.contas.map(function (x) {
      return [x.conta + (x.entra ? '' : ' (fora)'), F.reais(x.valor), x.entra ? '' : 'fora'];
    })));
    if (i.pagas && i.pagas.length) c.appendChild(el('p', 'app-nota', 'Já pagas neste mês: ' + i.pagas.join(', ') + '.'));
    A.folha.abrir('Como cheguei nesse número', c);
  }

  function saldo(i) {
    var c = P.card(null, 'app-destaque');
    if (!i) {
      c.appendChild(el('p', 'app-nota', 'O mês mais recente não tem a foto dos saldos das contas.'));
      return c;
    }
    c.appendChild(el('h2', 'app-rotulo', 'Saldo nas contas do dia a dia'));
    c.appendChild(el('p', 'app-numero', F.reais(i.passos[0].valor)));
    c.appendChild(el('p', 'app-nota', 'em ' + F.data(i.hoje)));

    var b = el('button', 'app-disponivel');
    b.type = 'button';
    b.setAttribute('aria-haspopup', 'dialog');
    var txt = el('span', 'app-lanc-meio');
    txt.appendChild(el('span', 'app-lanc-nome', 'Disponível até ' + F.data(i.ate).slice(0, 5)));
    txt.appendChild(el('span', 'app-lanc-obs', i.pode_gastar < 0
      ? 'não cobre as contas'
      : i.por_dia ? 'cerca de ' + F.reais(i.por_dia) + ' por dia' : 'até o próximo pagamento'));
    b.appendChild(txt);
    b.appendChild(el('span', 'app-valor ' + (i.pode_gastar < 0 ? 'app-saida' : ''), F.reais(i.pode_gastar)));
    b.appendChild(U.icone('chevron-right'));
    b.addEventListener('click', function () { comoCheguei(i); });
    c.appendChild(b);
    return c;
  }

  // ---------- gasto acumulado ----------
  function desenhar(caixa, a, leitura) {
    var W = Math.round(caixa.clientWidth), H = 150, topo = 8, base = H - 20;
    if (!W) return;
    caixa.innerHTML = '';
    var atual = a.acumulado, antes = a.acumulado_anterior;
    var diasEixo = a.dias_no_mes;
    var maximo = Math.max(atual.total, antes ? antes.total : 0, a.total_anterior || 0) || 1;
    function x(dia) { return 4 + (Math.min(dia, diasEixo) - 1) / (diasEixo - 1) * (W - 8); }
    function y(v) { return base - v / maximo * (base - topo); }
    function caminho(valores) {
      return valores.slice(0, diasEixo).map(function (v, k) { return (k ? 'L' : 'M') + x(k + 1).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
    }

    var s = svg('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, tabindex: '0', role: 'img',
      'aria-label': 'Gasto acumulado dia a dia. Use as setas para ler cada dia.' });
    s.appendChild(svg('line', { x1: 0, x2: W, y1: base, y2: base, class: 'g-eixo' }));
    if (antes) s.appendChild(svg('path', { d: caminho(antes.valores), class: 'g-antes' }));
    else if (a.total_anterior) s.appendChild(svg('line', { x1: 4, x2: W - 4, y1: y(a.total_anterior), y2: y(a.total_anterior), class: 'g-antes' }));
    s.appendChild(svg('path', { d: caminho(atual.valores) + ' L' + x(atual.ate_dia).toFixed(1) + ' ' + base + ' L' + x(1) + ' ' + base + ' Z', class: 'g-area' }));
    s.appendChild(svg('path', { d: caminho(atual.valores), class: 'g-atual' }));
    var guia = svg('line', { y1: topo, y2: base, class: 'g-guia', visibility: 'hidden' });
    s.appendChild(guia);
    var fim = svg('circle', { cx: x(atual.ate_dia), cy: y(atual.total), r: 4.5, class: 'g-ponto' });
    s.appendChild(fim);
    [1, 15, diasEixo].forEach(function (dia, k) {
      var t = svg('text', { x: x(dia), y: H - 4, class: 'g-texto', 'text-anchor': ['start', 'middle', 'end'][k] });
      t.textContent = dia;
      s.appendChild(t);
    });

    var escolhido = atual.ate_dia;
    var ultimo = Math.max(atual.ate_dia, antes ? antes.ate_dia : 0);
    function ler(dia) {
      escolhido = Math.max(1, Math.min(Math.min(ultimo, diasEixo), dia));
      var partes = ['Dia ' + escolhido];
      var v = atual.valores[escolhido - 1];
      if (v !== undefined) partes.push(P.nomeMes(atual.mes) + ' ' + F.reais(v));
      if (antes && antes.valores[escolhido - 1] !== undefined) partes.push(P.nomeMes(antes.mes) + ' ' + F.reais(antes.valores[escolhido - 1]));
      leitura.textContent = partes.join(' · ');
      guia.setAttribute('x1', x(escolhido));
      guia.setAttribute('x2', x(escolhido));
      guia.setAttribute('visibility', 'visible');
      fim.setAttribute('cx', x(Math.min(escolhido, atual.ate_dia)));
      fim.setAttribute('cy', y(atual.valores[Math.min(escolhido, atual.ate_dia) - 1]));
    }
    function doToque(ev) {
      var r = s.getBoundingClientRect();
      ler(Math.round((ev.clientX - r.left - 4) / (W - 8) * (diasEixo - 1)) + 1);
    }
    s.addEventListener('pointerdown', doToque);
    s.addEventListener('pointermove', doToque);
    s.addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault();
      ler(escolhido + (ev.key === 'ArrowLeft' ? -1 : 1));
    });
    caixa.appendChild(s);
  }

  function legenda(a) {
    var ul = el('ul', 'app-legenda');
    function item(classe, texto) {
      var li = el('li');
      li.appendChild(el('span', 'app-traco ' + classe));
      li.appendChild(el('span', null, texto));
      ul.appendChild(li);
    }
    item('', P.maiuscula(P.nomeMes(a.acumulado.mes)));
    if (a.acumulado_anterior) item('antes', P.maiuscula(P.nomeMes(a.mes_anterior)) + (a.acumulado_anterior.ate_dia < a.dias_no_mes ? ' (até dia ' + a.acumulado_anterior.ate_dia + ')' : ''));
    else if (a.total_anterior) item('antes', 'Total de ' + P.nomeMes(a.mes_anterior) + ': ' + F.reais(a.total_anterior));
    return ul;
  }

  function acumulado(a) {
    var c = P.card('Gasto no mês');
    if (!a || !a.acumulado) {
      c.appendChild(el('p', 'app-nota', a && a.fonte === 'extrato'
        ? 'O extrato não mostra as compras do cartão, então não dá para somar o gasto dia a dia.'
        : 'Este mês não tem o gasto dia a dia completo. O gráfico aparece quando os lançamentos tiverem data (Pierre).'));
      return c;
    }
    c.appendChild(el('p', 'app-numero medio', F.reais(a.acumulado.total)));
    var cmp = a.comparacao;
    if (cmp) {
      var texto = cmp.diferenca === 0 ? 'Igual a ' + P.nomeMes(a.mes_anterior)
        : F.reais(Math.abs(cmp.diferenca)) + (cmp.diferenca > 0 ? ' a mais que ' : ' a menos que ') + P.nomeMes(a.mes_anterior);
      c.appendChild(el('p', 'app-nota ' + (cmp.diferenca > 0 ? 'app-saida' : cmp.diferenca < 0 ? 'app-entrada' : ''), texto + ' até o dia ' + cmp.dia));
    } else {
      c.appendChild(el('p', 'app-nota', 'até o dia ' + a.acumulado.ate_dia + (a.acumulado_anterior || a.total_anterior ? '' : ' · sem o mês anterior para comparar')));
    }
    var caixa = el('div', 'app-grafico');
    var leitura = el('p', 'app-nota app-leitura', 'Toque no gráfico para ver um dia.');
    leitura.setAttribute('aria-live', 'polite');
    c.appendChild(caixa);
    c.appendChild(legenda(a));
    c.appendChild(leitura);
    if (window.ResizeObserver) {
      var largura = 0;
      observador = new ResizeObserver(function () {
        if (caixa.clientWidth && caixa.clientWidth !== largura) { largura = caixa.clientWidth; desenhar(caixa, a, leitura); }
      });
      observador.observe(caixa);
    }
    return c;
  }

  // ---------- últimos lançamentos ----------
  function ultimos(a) {
    var c = P.card('Últimos lançamentos');
    if (!a || !a.ultimos.length) {
      c.appendChild(el('p', 'app-nota', 'Nenhum lançamento com data neste mês.'));
      return c;
    }
    var ul = el('ul', 'app-lista');
    a.ultimos.forEach(function (l) {
      ul.appendChild(P.lancamento(l, [F.data(l.data).slice(0, 5), l.categoria].filter(Boolean).join(' · ')));
    });
    c.appendChild(ul);
    if (a.sem_data) c.appendChild(el('p', 'app-nota', 'Há ' + a.sem_data + ' sem data, fora desta lista.'));
    var todos = el('button', 'app-botao', 'Ver todos');
    todos.type = 'button';
    todos.addEventListener('click', function () { A.verTodos(); });
    c.appendChild(todos);
    return c;
  }

  A.telas.inicio = function (caixa, d) {
    if (observador) observador.disconnect();
    var mes = P.ultimoMes(d);
    var i = mes.resumo.inicio, a = mes.resumo.app;
    var aviso = velho(d, i, mes);
    if (aviso) caixa.appendChild(aviso);
    caixa.appendChild(saldo(i));
    var anotados = A.anotacoes.cartao();
    if (anotados) caixa.appendChild(anotados);
    caixa.appendChild(acumulado(a));
    caixa.appendChild(ultimos(a));
  };
})();
