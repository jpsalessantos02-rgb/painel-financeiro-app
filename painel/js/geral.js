/* Aba Visão geral: gráfico mês a mês, alertas, origem das entradas e saldos.
   Só desenha. Todo número (totais, %, alertas) já vem calculado do Python. */
(function () {
  'use strict';
  var F = window.Formato;
  var U = window.UI;
  var el = U.el, svg = U.svg, icone = U.icone, vazio = U.vazio;
  var listaDeBarras = U.listaDeBarras, linhaValor = U.linhaValor, periodoDoMes = U.periodoDoMes;

  var ORIGENS = { salario: 'Salário', beneficio: 'Benefícios', extra: 'Extras', repasse: 'Repasses', outro: 'Outros' };
  var TIPOS = { corrente: 'Conta corrente', poupanca: 'Poupança', reserva: 'Reserva', empresa: 'Empresa' };
  var FONTES = { pierre: 'Pierre', manual: 'print', extrato: 'extrato do banco' };
  var NIVEIS = {
    critico: { icone: 'alert', rotulo: 'Precisa de ação' },
    atencao: { icone: 'alert', rotulo: 'Atenção' },
    info: { icone: 'check', rotulo: 'Para saber' }
  };

  // ---------- gráfico ----------
  var ULTIMO = null; // guarda o último desenho para redesenhar quando a largura muda

  function mesesComCaixa(d) {
    return d.indice.meses.filter(function (m) {
      var c = d.meses[m].resumo.caixa;
      return c && typeof c.entradas === 'number' && typeof c.saidas === 'number';
    }).slice(-12);
  }

  function escala(maximo) {
    // passo "redondo" para as linhas de grade: 1, 2 ou 5 × 10^n
    var bruto = maximo / 4;
    var pot = Math.pow(10, Math.floor(Math.log10(bruto)));
    var passo = [1, 2, 5, 10].map(function (k) { return k * pot; }).find(function (p) { return p >= bruto; });
    return { passo: passo, topo: Math.ceil(maximo / passo) * passo };
  }

  function desenharGrafico(d, idAtual, aoEscolher) {
    var caixa = document.getElementById('grafico-fluxo');
    var meses = mesesComCaixa(d);
    caixa.innerHTML = '';
    var corpo = document.querySelector('#tabela-fluxo tbody');
    corpo.innerHTML = '';
    if (!meses.length) {
      caixa.appendChild(vazio('Nenhum mês com totais de entradas e saídas ainda.'));
      return;
    }

    var largura = Math.max(caixa.clientWidth, 280);
    var altura = 240;
    var m = { topo: 12, dir: 8, base: 28, esq: 52 };
    var area = { l: largura - m.esq - m.dir, a: altura - m.topo - m.base };
    var maximo = Math.max.apply(null, meses.map(function (id) {
      var c = d.meses[id].resumo.caixa;
      return Math.max(c.entradas, c.saidas);
    }));
    var e = escala(maximo || 1);
    var y = function (v) { return m.topo + area.a - (v / e.topo) * area.a; };

    var s = svg('svg', { width: largura, height: altura, viewBox: '0 0 ' + largura + ' ' + altura,
                         role: 'img', 'aria-label': 'Gráfico de barras: entradas e saídas dos últimos ' +
                         meses.length + ' meses. Os números estão na tabela logo abaixo.' });

    for (var v = 0; v <= e.topo + 0.5; v += e.passo) {
      s.appendChild(svg('line', { x1: m.esq, x2: largura - m.dir, y1: y(v), y2: y(v), class: v === 0 ? 'eixo' : 'grade' }));
      var t = svg('text', { x: m.esq - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'rotulo-eixo' });
      t.textContent = F.milhar(v);
      s.appendChild(t);
    }

    var faixa = area.l / meses.length;
    var barra = Math.min(22, faixa * 0.32);
    meses.forEach(function (id, i) {
      var c = d.meses[id].resumo.caixa;
      var centro = m.esq + faixa * i + faixa / 2;
      var g = svg('g', { class: 'mes' + (id === idAtual ? ' atual' : '') + (c.parcial_ate ? ' parcial' : '') });
      var titulo = svg('title');
      titulo.textContent = F.mes(id) + (c.parcial_ate ? ' (parcial)' : '') + ': entradas ' + F.reais(c.entradas) +
        ', saídas ' + F.reais(c.saidas) + ', saldo ' + F.reais(c.saldo, true);
      g.appendChild(titulo);
      g.appendChild(svg('rect', { x: m.esq + faixa * i, y: m.topo, width: faixa, height: area.a, class: 'alvo' }));
      g.appendChild(svg('rect', { x: centro - barra - 1, y: y(c.entradas), width: barra,
                                  height: Math.max(0, y(0) - y(c.entradas)), rx: 3, class: 'barra-entrada' }));
      g.appendChild(svg('rect', { x: centro + 1, y: y(c.saidas), width: barra,
                                  height: Math.max(0, y(0) - y(c.saidas)), rx: 3, class: 'barra-saida' }));
      var r = svg('text', { x: centro, y: altura - 8, 'text-anchor': 'middle', class: 'rotulo-mes' });
      r.textContent = F.mesCurto(id);
      g.appendChild(r);
      g.addEventListener('click', function () { aoEscolher(id); });
      s.appendChild(g);

      var linha = el('tr');
      linha.appendChild(el('th', null, F.mes(id) + (c.parcial_ate ? ' (parcial)' : ''))).setAttribute('scope', 'row');
      linha.appendChild(el('td', null, F.reais(c.entradas)));
      linha.appendChild(el('td', null, F.reais(c.saidas)));
      linha.appendChild(el('td', null, F.reais(c.saldo, true)));
      corpo.appendChild(linha);
    });
    caixa.appendChild(s);

    var vermelhos = meses.filter(function (id) { return d.meses[id].resumo.caixa.saldo < 0; }).length;
    document.getElementById('nota-fluxo').textContent =
      'Clique num mês para abri-lo.' +
      (vermelhos ? ' Em ' + vermelhos + ' de ' + meses.length + ' meses saiu mais do que entrou (barra vermelha mais alta).' : '') +
      (d.meses[idAtual].resumo.caixa ? '' : ' ' + F.mes(idAtual) + ' ainda não tem totais, por isso não aparece.');
  }

  // ---------- alertas ----------
  function desenharAlertas(mes) {
    var lista = document.getElementById('lista-alertas');
    lista.innerHTML = '';
    var alertas = mes.resumo.alertas || [];
    if (!alertas.length) {
      var li = el('li', 'alerta alerta-ok');
      li.appendChild(icone('check'));
      var t = el('div');
      t.appendChild(el('strong', null, 'Nada fora do lugar'));
      t.appendChild(el('p', null, 'Nenhuma regra de alerta disparou neste mês.'));
      li.appendChild(t);
      lista.appendChild(li);
      return;
    }
    alertas.forEach(function (a) {
      var n = NIVEIS[a.nivel] || NIVEIS.info;
      var li = el('li', 'alerta alerta-' + a.nivel);
      li.appendChild(icone(n.icone));
      var t = el('div');
      t.appendChild(el('span', 'so-leitor', n.rotulo + ': '));
      t.appendChild(el('strong', null, a.titulo));
      t.appendChild(el('p', null, a.texto));
      li.appendChild(t);
      lista.appendChild(li);
    });
  }

  // ---------- origem das entradas ----------
  function desenharEntradas(d, id) {
    var corpo = document.getElementById('corpo-entradas');
    var meta = document.getElementById('meta-entradas');
    corpo.innerHTML = '';
    meta.textContent = '';
    var r = d.meses[id].resumo;
    if (r.entradas_por_origem && r.entradas_por_origem.length) {
      meta.textContent = F.mes(id);
      corpo.appendChild(listaDeBarras(r.entradas_por_origem, ORIGENS));
      var nota = 'Soma das entradas lançadas uma a uma: ' + F.reais(r.entradas_lancadas) + '.';
      if (r.caixa && r.caixa.base === 'relatorio' && r.caixa.entradas !== r.entradas_lancadas) {
        nota += ' O total do relatório (' + F.reais(r.caixa.entradas) + ') conta também transferências entre as suas contas.';
      }
      corpo.appendChild(el('p', 'nota', nota));
      return;
    }
    var p = periodoDoMes(d, id);
    if (p && p.resumo && p.resumo.entradas_por_origem.length) {
      meta.textContent = U.nomePeriodo(p);
      corpo.appendChild(listaDeBarras(p.resumo.entradas_por_origem));
      corpo.appendChild(el('p', 'nota', 'A planilha separa a origem só no período todo, não mês a mês. Total do período: ' +
        F.reais(p.resumo.entradas_total) + '. Fonte: ' + p.fonte + '.'));
      return;
    }
    corpo.appendChild(vazio('Este mês só tem o total de entradas do relatório. A origem de cada entrada ' +
      '(salário, extras, repasses) chega quando a planilha do mês for lida.'));
  }

  // ---------- saldos ----------
  function fotoDeSaldos(d, id) {
    // a foto mais recente até o mês escolhido
    var meses = d.indice.meses.filter(function (m) { return m <= id && (d.meses[m].saldos || []).length; });
    return meses.length ? meses[meses.length - 1] : null;
  }

  function desenharSaldos(d, id) {
    var corpo = document.getElementById('corpo-saldos');
    var meta = document.getElementById('meta-saldos');
    corpo.innerHTML = '';
    var idFoto = fotoDeSaldos(d, id);
    if (!idFoto) {
      meta.textContent = '';
      corpo.appendChild(vazio('Ainda não há saldos registrados até ' + F.mes(id) + '.'));
      return;
    }
    var mes = d.meses[idFoto];
    var r = mes.resumo;
    var datas = mes.saldos.map(function (s) { return s.data; }).filter(Boolean).sort();
    meta.textContent = 'foto de ' + (datas.length ? F.data(datas[datas.length - 1]) : F.mes(idFoto));

    var grupos = [
      { titulo: 'Pessoa física', itens: mes.saldos.filter(function (s) { return s.tipo !== 'empresa'; }), total: r.saldo_pessoal },
      { titulo: 'Empresa', itens: mes.saldos.filter(function (s) { return s.tipo === 'empresa'; }), total: r.saldo_empresa }
    ];
    grupos.forEach(function (g) {
      if (!g.itens.length) return;
      corpo.appendChild(el('h3', 'grupo-titulo', g.titulo));
      var ul = el('ul', 'linhas');
      g.itens.forEach(function (s) {
        var extra = [TIPOS[s.tipo], FONTES[s.fonte] ? 'via ' + FONTES[s.fonte] : null, s.obs].filter(Boolean).join(' · ');
        ul.appendChild(linhaValor(s.conta, F.reais(s.valor), extra));
      });
      ul.appendChild(linhaValor('Total', F.reais(g.total), null, 'total'));
      corpo.appendChild(ul);
    });

    if (r.investimentos !== null || r.dividas !== null) {
      corpo.appendChild(el('h3', 'grupo-titulo', 'Patrimônio da pessoa física'));
      var ul = el('ul', 'linhas');
      ul.appendChild(linhaValor('Contas', F.reais(r.saldo_pessoal)));
      if (r.investimentos !== null) ul.appendChild(linhaValor('Investimentos', '+ ' + F.reais(r.investimentos)));
      if (r.dividas !== null) ul.appendChild(linhaValor('Dívidas', '− ' + F.reais(r.dividas)));
      ul.appendChild(linhaValor('Patrimônio', F.reais(r.patrimonio_pessoal), 'a empresa fica de fora', 'total'));
      corpo.appendChild(ul);
    }
    if (idFoto !== id) {
      corpo.appendChild(el('p', 'nota', 'Mostrando a última foto disponível até ' + F.mes(id) + ', que é de ' + F.mes(idFoto) + '.'));
    }
  }

  window.Geral = {
    mostrar: function (d, id, aoEscolher) {
      ULTIMO = [d, id, aoEscolher];
      desenharGrafico(d, id, aoEscolher);
      desenharAlertas(d.meses[id]);
      desenharEntradas(d, id);
      desenharSaldos(d, id);
      window.Painel.desenharIcones(document.getElementById('painel-inicio'));
    },
    redesenharGrafico: function () {
      if (ULTIMO) desenharGrafico.apply(null, ULTIMO);
    }
  };
})();
