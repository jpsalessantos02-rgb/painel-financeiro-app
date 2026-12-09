/* Tela Cartões do celular: um card por cartão com fatura, limite e vencimento.
   Os números vêm de ferramentas/cartoes.py. */
(function () {
  'use strict';
  var U = window.UI, el = U.el;
  var F = window.Formato;
  var A = window.AppCelular, P = A.pecas;
  var SITUACAO = { paga: 'Paga', em_aberto: 'Em aberto', sem_fatura: 'Sem fatura', beneficio: 'Benefício' };

  function barra(pct, classe, rotulo) {
    var t = el('div', 'app-trilho');
    t.setAttribute('role', 'img');
    t.setAttribute('aria-label', rotulo);
    var c = el('div', 'app-cheio ' + (classe || ''));
    c.style.width = Math.max(0, Math.min(100, pct || 0)) + '%';
    t.appendChild(c);
    return t;
  }

  function detalhes(ficha, parcelados, mesAtual) {
    var c = el('div', 'app-pilha');
    var f = ficha.fatura;
    c.appendChild(P.pares([
      ['Final', ficha.final],
      ['Uso', ficha.uso],
      ['Pagamento', ficha.pagamento],
      ['Fecha', ficha.fecha ? 'dia ' + ficha.fecha : null],
      ['Vencimento', f && f.vencimento ? F.data(f.vencimento) : null],
      ['Paga em', f && f.paga_em ? F.data(f.paga_em) : null],
      ['Fatura anterior', f && f.anterior !== undefined ? F.reais(f.anterior) : null]
    ]));
    var antigas = ficha.historico.filter(function (h) { return h.mes !== mesAtual; });
    if (f && f.variacao !== undefined && antigas.length) {
      var quando = P.nomeMes(antigas[antigas.length - 1].mes);
      c.appendChild(el('p', 'app-comparacao ' + (f.variacao > 0 ? 'app-saida' : f.variacao < 0 ? 'app-entrada' : ''),
        f.variacao === 0 ? 'Igual a ' + quando
          : F.reais(Math.abs(f.variacao)) + (f.variacao > 0 ? ' a mais que ' : ' a menos que ') + quando));
    }
    function secao(titulo, linhas) {
      if (!linhas.length) return;
      c.appendChild(el('h3', null, titulo));
      c.appendChild(P.pares(linhas));
    }
    if (f) secao('Itens da fatura', f.itens.map(function (i) { return [i.descricao, F.reais(i.valor)]; }));
    secao('Parcelas em andamento', parcelados.map(function (p) {
      return [p.descricao + ' (até ' + F.mesCurto(p.ultima) + '/' + p.ultima.slice(2, 4) + ')', F.reais(p.valor_parcela)];
    }));
    secao('Faturas anteriores', antigas.slice().reverse().map(function (h) {
      return [P.maiuscula(F.mes(h.mes)), F.reais(h.valor)];
    }));
    A.folha.abrir(ficha.nome, c);
  }

  // "vence em 1 dia" / "venceu há 2 dias", contando de hoje (a data do aparelho)
  function prazo(iso) {
    var h = new Date();
    var dias = Math.round((new Date(iso + 'T12:00:00') - new Date(h.getFullYear(), h.getMonth(), h.getDate(), 12)) / 86400000);
    if (dias === 0) return 'vence hoje';
    var n = Math.abs(dias) + (Math.abs(dias) === 1 ? ' dia' : ' dias');
    return dias > 0 ? 'vence em ' + n : 'venceu há ' + n;
  }

  function dupla(rotulo, texto, classe) {
    var d = el('div');
    d.appendChild(el('dt', null, rotulo));
    d.appendChild(el('dd', classe || null, texto));
    return d;
  }

  function cartao(ficha, parcelados, mesAtual) {
    var f = ficha.fatura;
    var c = P.card(null, 'app-cartao app-tocavel');
    var topo = el('div', 'app-cartao-topo');
    var titulo = el('h2');
    var abrir = el('button', 'app-cartao-abrir', ficha.nome);
    abrir.type = 'button';
    abrir.setAttribute('aria-haspopup', 'dialog');
    abrir.appendChild(U.icone('chevron-right'));
    abrir.addEventListener('click', function () { detalhes(ficha, parcelados, mesAtual); });
    titulo.appendChild(abrir);
    topo.appendChild(titulo);
    topo.appendChild(el('span', 'app-selo ' + ficha.situacao, SITUACAO[ficha.situacao]));
    c.appendChild(topo);

    if (f) {
      var numero = el('p', 'app-numero medio', F.reais(f.valor));
      numero.setAttribute('aria-label', 'Fatura de ' + F.reais(f.valor));
      c.appendChild(numero);
      if (f.pct_limite !== null) {
        var usado = F.pctCurto(f.pct_limite) + ' do limite';
        c.appendChild(barra(f.pct_limite, f.pct_limite >= 90 ? 'alto' : '', usado));
        c.appendChild(el('p', 'app-nota', (f.paga ? 'Usou ' : 'Usa ') + usado +
          (f.disponivel !== null ? ' · ' + F.reais(f.disponivel) + ' livres' : '')));
      }
    } else {
      c.appendChild(el('p', 'app-nota', ficha.situacao === 'beneficio'
        ? 'Cartão de benefício: não gera fatura.' : 'Nenhuma fatura neste mês.'));
    }

    var dl = el('dl', 'app-duplas');
    if (f && f.vencimento) {
      // fatura paga não "venceu há": mostra só o dia
      var texto = f.paga ? F.data(f.vencimento).slice(0, 5) : prazo(f.vencimento);
      dl.appendChild(dupla('Vencimento', texto, !f.paga && texto.indexOf('venceu') === 0 ? 'atrasada' : null));
    } else if (ficha.vence) {
      dl.appendChild(dupla('Vencimento', 'dia ' + ficha.vence));
    }
    if (ficha.limite) dl.appendChild(dupla('Limite', F.reais(ficha.limite)));
    c.appendChild(dl);
    return c;
  }

  // cartão que outras pessoas usam: quanto você pagou por elas e quanto já voltou
  function repasse(r) {
    var c = P.card(r.nome + ': gasto dos outros × reembolsado');
    c.appendChild(el('p', 'app-numero medio' + (r.falta > 0 ? ' app-saida' : ' app-entrada'), F.reais(Math.abs(r.falta))));
    c.appendChild(el('p', 'app-nota', (r.falta > 0 ? 'ainda não voltou' : 'voltou a mais') + ' desde ' + F.mes(r.desde)));
    c.appendChild(P.pares([['Você pagou', F.reais(r.pago)], ['Te reembolsaram', F.reais(r.reembolsado)]]));
    c.appendChild(el('h3', 'app-rotulo', 'Quem mandou'));
    c.appendChild(P.pares(r.pessoas.map(function (p) { return [p.nome, F.reais(p.reembolsou)]; })));
    if (r.voce_mandou) {
      c.appendChild(el('p', 'app-nota', 'Você também mandou ' + F.reais(r.voce_mandou) +
        ' para essas pessoas. Isso continua no seu gasto e não foi abatido aqui.'));
    }
    return c;
  }

  A.telas.cartoes = function (caixa, d) {
    var mes = P.ultimoMes(d);
    var r = mes.resumo.cartoes;
    if (!r || !r.fichas.length) {
      caixa.appendChild(P.card('Nenhum cartão cadastrado'));
      return;
    }
    if (r.totais) {
      var t = P.card(null);
      t.appendChild(el('h2', 'app-rotulo', 'Faturas em aberto · ' + F.mes(mes.id)));
      t.appendChild(el('p', 'app-numero', F.reais(r.totais.em_aberto)));
      if (r.totais.total !== r.totais.em_aberto) {
        t.appendChild(el('p', 'app-nota', 'Total das faturas do mês: ' + F.reais(r.totais.total)));
      }
      caixa.appendChild(t);
    }
    var itens = (r.parcelados && r.parcelados.itens) || [];
    r.fichas.forEach(function (ficha) {
      caixa.appendChild(cartao(ficha, itens.filter(function (p) { return p.cartao === ficha.nome; }), mes.id));
    });
    (r.repasses || []).forEach(function (x) { caixa.appendChild(repasse(x)); });
  };
})();
