/* Tela Gastos do celular: um mês por vez, filtros em chips, lista por dia e detalhe na folha.
   Os totais de cada filtro e de cada dia vêm de ferramentas/diario.py. */
(function () {
  'use strict';
  var U = window.UI, el = U.el;
  var F = window.Formato;
  var A = window.AppCelular, P = A.pecas;
  var TIPOS = { entrada: 'Entrada', saida: 'Saída', movimento: 'Fatura, aplicação, repasse ou entre contas suas (não é gasto)' };
  var FONTES = { pierre: 'Pierre', extrato: 'Extrato do banco', 'lançamentos': 'Informado por você' };
  var ORIGENS = { salario: 'Salário', extra: 'Trabalho extra', repasse: 'Repasse', beneficio: 'Benefício', outro: 'Outro' };

  var dados, caixa, mesAtual, filtro = 'tudo';

  function detalhe(l, fonte) {
    var cartao = (dados.fixos.cartoes || []).find(function (c) { return c.id === l.cartao; });
    var c = el('div', 'app-pilha');
    var topo = el('div');
    topo.appendChild(el('p', 'app-numero medio app-' + l.tipo, P.valorDe(l)));
    topo.appendChild(el('p', null, l.descricao));
    c.appendChild(topo);
    c.appendChild(P.pares([
      ['Data', l.data ? F.data(l.data) : 'sem data'],
      // saída e entrada o valor já diz (cor e sinal); só o que não é gasto precisa de explicação
      ['Tipo', l.tipo === 'movimento' ? TIPOS.movimento : null],
      ['Categoria', l.categoria],
      ['Origem', ORIGENS[l.origem]],
      ['Pago com', cartao ? cartao.nome : l.meio === 'conta' ? 'Conta' : null],
      ['Conta', l.conta],
      ['De onde veio', FONTES[fonte]]
    ]));
    A.folha.abrir('Lançamento', c);
  }

  function botaoMes(icone, rotulo, alvo) {
    var b = el('button', 'app-botao-icone');
    b.type = 'button';
    b.setAttribute('aria-label', rotulo);
    b.appendChild(U.icone(icone));
    b.disabled = !alvo;
    b.addEventListener('click', function () {
      mesAtual = alvo;
      filtro = 'tudo';
      desenhar(rotulo);
    });
    return b;
  }

  function seletor() {
    var meses = dados.indice.meses;
    var k = meses.indexOf(mesAtual);
    var s = el('div', 'app-mes');
    s.appendChild(botaoMes('chevron-left', 'Mês anterior', meses[k - 1]));
    var nome = el('p', null, P.maiuscula(F.mes(mesAtual)));
    nome.setAttribute('aria-live', 'polite');
    s.appendChild(nome);
    s.appendChild(botaoMes('chevron-right', 'Próximo mês', meses[k + 1]));
    return s;
  }

  function chips(lista) {
    var g = el('div', 'app-chips');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', 'Filtrar a lista');
    lista.forEach(function (f) {
      var b = el('button', 'app-chip');
      b.type = 'button';
      b.dataset.filtro = f.id;
      b.setAttribute('aria-pressed', String(f.id === filtro));
      if (f.id.indexOf('cat:') === 0) b.appendChild(P.ponto(f.nome));
      b.appendChild(el('span', null, f.nome));
      b.addEventListener('click', function () {
        var rolagem = g.scrollLeft;
        filtro = f.id === filtro ? 'tudo' : f.id;
        desenhar();
        var novo = caixa.querySelector('.app-chips');
        novo.scrollLeft = rolagem;
        var alvo = novo.querySelector('[data-filtro="' + CSS.escape(f.id) + '"]');
        if (alvo) alvo.focus({ preventScroll: true });
      });
      g.appendChild(b);
    });
    var caixaChips = el('div', 'app-chips-caixa');
    caixaChips.appendChild(g);
    function sombra() { caixaChips.classList.toggle('tem-mais', g.scrollLeft + g.clientWidth < g.scrollWidth - 2); }
    g.addEventListener('scroll', sombra, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(sombra).observe(g);
    return caixaChips;
  }

  function resumo(f) {
    var c = P.card(null);
    c.appendChild(el('h2', 'app-rotulo', f.id === 'tudo' ? 'Gasto nos lançamentos' : f.nome));
    // faturas, aplicações e transferências misturam o que entra com o que sai (e o banco repete
    // o pagamento da fatura): somar não diz nada, então fica só a lista
    if (f.id !== 'movimento') c.appendChild(el('p', 'app-numero medio', F.reais(f.total)));
    c.appendChild(el('p', 'app-nota', f.quantos + (f.quantos === 1 ? ' lançamento' : ' lançamentos')));
    return c;
  }

  // mês sem lançamento nenhum: mostra o que se sabe, que são os totais por categoria
  function soTotais(r) {
    var consumo = r.consumo;
    var c = P.card('Só os totais deste mês');
    if (!consumo) {
      c.appendChild(el('p', 'app-nota', 'Não há lançamentos nem total de gastos neste mês.'));
      return c;
    }
    c.appendChild(el('p', 'app-numero medio', F.reais(consumo.total)));
    c.appendChild(el('p', 'app-nota', 'Gasto do mês, sem o detalhe por dia.'));
    var ul = el('ul', 'app-lista');
    (consumo.por_categoria || []).forEach(function (cat) {
      var li = el('li');
      var linha = el('div', 'app-lanc');
      linha.appendChild(P.ponto(cat.nome));
      var meio = el('span', 'app-lanc-meio');
      meio.appendChild(el('span', 'app-lanc-nome', cat.nome));
      meio.appendChild(el('span', 'app-lanc-obs', F.pctCurto(cat.pct) + ' do mês'));
      linha.appendChild(meio);
      linha.appendChild(el('span', 'app-valor', F.reais(cat.valor)));
      li.appendChild(linha);
      ul.appendChild(li);
    });
    c.appendChild(ul);
    return c;
  }

  function desenhar(focar) {
    var r = dados.meses[mesAtual].resumo;
    var lista = r.app && r.app.lista;
    caixa.innerHTML = '';
    caixa.appendChild(seletor());
    var anotados = A.anotacoes.cartao();
    if (anotados && mesAtual === P.ultimoMes(dados).id) caixa.appendChild(anotados);
    if (!lista || !lista.dias.length) {
      caixa.appendChild(soTotais(r));
    } else {
      var atual = lista.filtros.find(function (f) { return f.id === filtro; }) || lista.filtros[0];
      filtro = atual.id;
      caixa.appendChild(chips(lista.filtros));
      caixa.appendChild(resumo(atual));
      lista.dias.forEach(function (d) {
        var itens = d.itens.filter(function (l) { return filtro === 'tudo' || l.filtros.indexOf(filtro) >= 0; });
        if (!itens.length) return;
        var s = el('section', 'app-dia');
        var topo = el('div', 'app-dia-topo');
        topo.appendChild(el('h2', null, d.data ? P.maiuscula(P.dia(d.data)) : 'Sem data'));
        if (filtro !== 'movimento' && d.totais[filtro] !== undefined) {
          topo.appendChild(el('span', null, (filtro === 'tudo' ? 'gasto ' : '') + F.reais(d.totais[filtro])));
        }
        s.appendChild(topo);
        var ul = el('ul', 'app-lista app-card app-card-lista');
        itens.forEach(function (l) {
          var obs = l.categoria || ORIGENS[l.origem] || TIPOS[l.tipo];
          ul.appendChild(P.lancamento(l, obs, function () { detalhe(l, lista.fonte); }));
        });
        s.appendChild(ul);
        caixa.appendChild(s);
      });
    }
    window.Painel.desenharIcones(caixa);
    if (focar) {
      var b = caixa.querySelector('[aria-label="' + focar + '"]');
      if (b && !b.disabled) b.focus({ preventScroll: true });
    }
  }

  // "Ver todos" do Início: o mês mais recente, sem filtro, do começo
  A.verTodos = function () {
    mesAtual = P.ultimoMes(dados).id;
    filtro = 'tudo';
    desenhar();
    A.ir('gastos');
    var tela = caixa.closest('.app-tela');
    tela.scrollTop = 0;
    tela.focus({ preventScroll: true });
  };

  A.telas.gastos = function (alvo, d) {
    caixa = alvo;
    if (d !== dados) { // redesenhar depois de anotar mantém o mês e o filtro escolhidos
      dados = d;
      mesAtual = P.ultimoMes(d).id;
      filtro = 'tudo';
    }
    desenhar();
  };
})();
