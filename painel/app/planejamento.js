/* Tela Planejamento do celular: sobra prevista, metas e simulador de aporte em cards.
   A base vem de ferramentas/planejamento.py; o simulador usa o mesmo cálculo do computador. */
(function () {
  'use strict';
  var U = window.UI, el = U.el;
  var F = window.Formato;
  var A = window.AppCelular, P = A.pecas;
  var CHAVE_APORTE = 'painel-aporte'; // o mesmo valor guardado pelo painel do computador

  var chaveAtual = CHAVE_APORTE;
  // o padrão é o aporte planejado; a chave leva o valor para um plano novo valer de novo
  function aporteSalvo(padrao) {
    chaveAtual = padrao ? CHAVE_APORTE + ':' + padrao : CHAVE_APORTE;
    try {
      var v = localStorage.getItem(chaveAtual);
      return v !== null && !isNaN(Number(v)) ? Number(v) : padrao || 1000;
    } catch (e) { return padrao || 1000; }
  }

  function sobra(o) {
    var c = P.card(null);
    c.appendChild(el('h2', 'app-rotulo', 'Sobra prevista por mês'));
    c.appendChild(el('p', 'app-numero' + (o.sobra < 0 ? ' app-saida' : ''), F.reais(o.sobra)));
    c.appendChild(P.pares([
      [o.nota ? 'Chega na conta' : 'Salário fixo', F.reais(o.salario)],
      ['Dízimo', o.dizimo ? F.reais(-o.dizimo) : null],
      ['Contas fixas', F.reais(-o.contas_fixas)],
      ['Cartões (média)', o.cartoes ? F.reais(-o.cartoes.media) : null],
      ['Aporte na meta', o.aporte ? F.reais(-o.aporte) : null]
    ]));
    if (o.nota && o.nota.aviso) c.appendChild(el('p', 'app-nota', o.nota.aviso));
    if (o.real) {
      var u = o.real.ultimo;
      var so = o.real.meses.length > 1
        ? ' Só em ' + F.mes(u.mes) + ': ' + (u.saldo < 0 ? 'faltou ' : 'sobrou ') + F.reais(Math.abs(u.saldo)) + '.' : '';
      c.appendChild(el('p', 'app-nota app-a-parte', 'Nos últimos meses ' + (o.real.saldo < 0 ? 'faltou' : 'sobrou') +
        ', em média, ' + F.reais(Math.abs(o.real.saldo)) +
        (o.real.pontuais_fora ? ', sem contar o que foi uma vez só.' : '.') + so));
    }
    return c;
  }

  function meta(m) {
    var c = P.card(null, 'app-cartao');
    var topo = el('div', 'app-cartao-topo');
    topo.appendChild(el('h2', null, m.nome));
    topo.appendChild(el('span', 'app-selo', F.pctCurto(m.pct)));
    c.appendChild(topo);
    var t = el('div', 'app-trilho');
    t.setAttribute('role', 'img');
    t.setAttribute('aria-label', F.pctCurto(m.pct) + ' da meta');
    var cheio = el('div', 'app-cheio');
    cheio.style.width = m.pct + '%';
    t.appendChild(cheio);
    c.appendChild(t);
    c.appendChild(el('p', 'app-nota', F.reais(m.atual) + ' de ' + F.reais(m.alvo) +
      (m.atual_em ? ' · saldo de ' + F.data(m.atual_em).slice(0, 5) : '')));
    c.appendChild(el('p', 'app-nota', 'Faltam ' + F.reais(m.faltam)));
    if (m.meses) c.appendChild(el('p', 'app-nota', 'Guardando ' + F.reais(m.aporte) + ' por mês: ' +
      m.meses + (m.meses === 1 ? ' mês' : ' meses') + ', chega em ' + F.mes(m.chega_em) + '.'));
    return c;
  }

  var PASSO = 50;
  var NOMES = { orcamento: 'orçamento', real: 'ritmo real', parcelas: 'fim das parcelas' };

  function simulador(p, mes, planejado) {
    var c = P.card(null, 'app-cartao');
    var rotulo = el('label', 'app-rotulo', 'Quanto guardar por mês');
    rotulo.htmlFor = 'app-aporte';
    var valor = el('output', 'app-numero medio');
    valor.htmlFor = 'app-aporte';
    valor.setAttribute('aria-live', 'polite');
    var aporte = aporteSalvo(planejado);
    // o controle vai pelo menos até 5.000 e cresce se um atalho pedir mais
    var teto = p.cenarios.reduce(function (m, cen) { return Math.max(m, Math.ceil(cen.valor / PASSO) * PASSO); }, 5000);
    var input = el('input', 'app-slider');
    input.type = 'range';
    input.id = 'app-aporte';
    input.min = '0';
    input.max = String(Math.max(teto, aporte));
    input.step = String(PASSO);

    function passo(sinal, texto, nome) {
      var b = el('button', 'app-botao-icone app-passo', texto);
      b.type = 'button';
      b.setAttribute('aria-label', nome + ' ' + F.reais(PASSO));
      b.addEventListener('click', function () { definir(aporte + sinal * PASSO); });
      return b;
    }
    var linhaValor = el('div', 'app-aporte');
    linhaValor.appendChild(passo(-1, '−', 'Diminuir'));
    linhaValor.appendChild(valor);
    linhaValor.appendChild(passo(1, '+', 'Aumentar'));
    var resultado = el('div');
    resultado.setAttribute('aria-live', 'polite');

    function definir(v) {
      aporte = Math.max(0, Math.min(Number(input.max), v));
      input.value = String(aporte);
      simular();
    }

    function simular() {
      valor.textContent = F.reais(aporte);
      input.setAttribute('aria-valuetext', F.reais(aporte));
      resultado.innerHTML = '';
      var linhas = window.Planejamento.simulacao(p.metas, mes, aporte);
      if (!linhas.length) {
        resultado.appendChild(el('p', 'app-nota', 'Nenhuma meta em aberto.'));
        return;
      }
      var ul = el('ul', 'app-lista');
      linhas.forEach(function (l) {
        var li = el('li');
        var linha = el('div', 'app-lanc');
        var meio = el('span', 'app-lanc-meio');
        meio.appendChild(el('span', null, l.nome));
        meio.appendChild(el('span', 'app-lanc-obs', l.quando));
        linha.appendChild(meio);
        linha.appendChild(el('span', 'app-valor', l.prazo));
        li.appendChild(linha);
        ul.appendChild(li);
      });
      resultado.appendChild(ul);
      try { localStorage.setItem(chaveAtual, String(aporte)); } catch (e) {}
    }
    input.addEventListener('input', function () { definir(Number(input.value)); });

    c.appendChild(rotulo);
    c.appendChild(linhaValor);
    c.appendChild(input);
    var atalhos = el('div', 'app-atalhos');
    p.cenarios.forEach(function (cen) {
      var inteiro = Math.floor(cen.valor); // sem centavos, e para baixo: nunca promete mais do que há
      if (inteiro <= 0) return;
      var b = el('button', 'app-chip');
      b.type = 'button';
      b.appendChild(el('span', null, 'Usar ' + F.inteiro(inteiro)));
      b.appendChild(el('small', null, NOMES[cen.id] || cen.nome));
      b.addEventListener('click', function () { definir(inteiro); });
      atalhos.appendChild(b);
    });
    c.appendChild(atalhos);
    c.appendChild(resultado);
    c.appendChild(el('p', 'app-nota', 'Sem contar rendimento.'));
    definir(aporte);
    return c;
  }

  A.telas.planejamento = function (caixa, d) {
    var mes = P.ultimoMes(d);
    var p = mes.resumo.planejamento;
    if (!p) {
      caixa.appendChild(P.card('Sem dados de planejamento'));
      return;
    }
    caixa.appendChild(sobra(p.orcamento));
    if (p.metas.length) p.metas.forEach(function (m) { caixa.appendChild(meta(m)); });
    else caixa.appendChild(P.card('Nenhuma meta definida'));
    caixa.appendChild(simulador(p, mes.id, d.fixos.aporte_mensal));
  };
})();
