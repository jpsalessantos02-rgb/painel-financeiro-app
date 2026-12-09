/* Aba Gastos: categorias, tetos, tabela mês a mês, cortes, contas fixas e assinaturas.
   Só desenha. Médias, %, metas e economia vêm calculadas de ferramentas/gastos.py. */
(function () {
  'use strict';
  var F = window.Formato;
  var U = window.UI;
  var el = U.el, vazio = U.vazio, linhaValor = U.linhaValor;

  var SITUACAO = {
    passou: { classe: 'critico', texto: 'passou do teto' },
    perto: { classe: 'atencao', texto: 'perto do teto' },
    ok: { classe: 'ok', texto: 'dentro do teto' }
  };

  function limpar(id) {
    var e = document.getElementById(id);
    e.innerHTML = '';
    return e;
  }
  function texto(id, t) { document.getElementById(id).textContent = t || ''; }

  function comparacao(c) {
    if (c.media === null || c.media === undefined) return null;
    if (!c.media) return 'não apareceu nos meses anteriores';
    var dif = c.diferenca > 0 ? F.reais(c.diferenca) + ' acima' : c.diferenca < 0 ? F.reais(-c.diferenca) + ' abaixo' : 'igual';
    return 'média ' + F.reais(c.media) + ' · ' + dif + (c.variacao_pct !== null ? ' (' + F.pct(c.variacao_pct) + ')' : '');
  }

  // ---------- KPIs ----------
  function kpis(mes, g) {
    var co = mes.resumo.consumo;
    texto('g-total', co ? F.reais(co.total) : '—');
    texto('g-maior', g.categorias.length ? g.categorias[0].nome : '—');
    texto('g-fixas', F.reais(g.contas_fixas.total));
    texto('g-economia', g.cortes ? F.reais(g.cortes.economia_mes) : '—');
    var nota;
    if (co) {
      nota = 'Gasto = débito + compras no cartão (pagar a fatura não entra, para não contar duas vezes). Fonte: ' +
        ({ pierre: 'Pierre', 'pierre web': 'Pierre na web' }[co.fonte] || co.fonte) + (co.data ? ', dados de ' + F.data(co.data) : '') +
        (co.parcial_ate ? ' (parcial, até ' + F.data(co.parcial_ate) + ')' : '') + '.';
    } else {
      nota = 'Este mês ainda não tem o total de gastos por categoria. Os cortes e as contas fixas abaixo usam os meses anteriores.';
    }
    texto('g-nota', nota);
  }

  // ---------- categorias ----------
  function categorias(d, id, g) {
    var corpo = limpar('corpo-categorias');
    texto('meta-categorias', '');
    if (g.categorias.length) {
      texto('meta-categorias', F.mes(id));
      corpo.appendChild(U.listaDeBarras(g.categorias, null, function (li, c) {
        var t = comparacao(c);
        if (t) li.appendChild(el('span', 'obs-barra' + (c.variacao_pct >= 50 ? ' acima' : ''), t));
      }));
      corpo.appendChild(el('p', 'nota', 'A média compara com até 3 meses anteriores que têm categorias.'));
      return;
    }
    var p = U.periodoDoMes(d, id);
    if (p && p.resumo && p.resumo.saidas_por_categoria.length) {
      texto('meta-categorias', U.nomePeriodo(p));
      corpo.appendChild(U.listaDeBarras(p.resumo.saidas_por_categoria));
      corpo.appendChild(el('p', 'nota', 'A planilha separa as categorias só no período todo, não mês a mês, e usa nomes ' +
        'diferentes dos do Pierre. Total do período: ' + F.reais(p.resumo.saidas_total) + '.'));
      return;
    }
    corpo.appendChild(vazio('Ainda não há gastos por categoria para ' + F.mes(id) + '. Eles chegam com o próximo relatório do Pierre.'));
  }

  // ---------- tetos e revisar ----------
  function tetos(g) {
    var corpo = limpar('corpo-tetos');
    if (!g.tetos.length) {
      corpo.appendChild(vazio('Nenhum teto definido.'));
      return;
    }
    var ul = el('ul', 'tetos');
    g.tetos.forEach(function (t) {
      var li = el('li');
      var topo = el('div', 'barras-topo');
      topo.appendChild(el('span', null, t.categoria));
      topo.appendChild(el('span', 'num', 'teto ' + F.reais(t.teto)));
      li.appendChild(topo);
      if (t.situacao === 'sem_dados') {
        li.appendChild(el('span', 'obs-barra', 'sem gastos por categoria neste mês'));
      } else if (t.situacao === 'sem_categoria') {
        li.appendChild(el('span', 'obs-barra', 'o relatório do Pierre não tem uma categoria com esse nome'));
      } else {
        var s = SITUACAO[t.situacao];
        var trilho = el('div', 'trilho');
        var cheio = el('div', 'cheio cheio-' + s.classe);
        cheio.style.width = Math.min(100, t.pct_usado) + '%';
        trilho.appendChild(cheio);
        li.appendChild(trilho);
        li.appendChild(el('span', 'obs-barra ' + s.classe, F.reais(t.gasto) + ' · ' + F.pct(t.pct_usado) +
          ' do teto · ' + s.texto + (t.restante >= 0 ? ' (sobram ' + F.reais(t.restante) + ')' : '')));
      }
      ul.appendChild(li);
    });
    corpo.appendChild(ul);
  }

  function revisar(g) {
    var card = document.getElementById('card-revisar');
    var corpo = limpar('corpo-revisar');
    card.hidden = !g.para_revisar.length;
    g.para_revisar.forEach(function (r) {
      corpo.appendChild(el('p', null, '"' + r.nome + '" é ' + F.pct(r.pct) + ' do mês (' + F.reais(r.valor) +
        ') e não diz para onde o dinheiro foi. Abra o extrato e veja os maiores lançamentos.'));
    });
  }

  // ---------- tabela mês a mês ----------
  function historico(g) {
    var corpo = limpar('corpo-historico');
    texto('meta-historico', '');
    var h = g.historico;
    if (!h) {
      corpo.appendChild(vazio('Ainda não há meses com gastos por categoria.'));
      return;
    }
    texto('meta-historico', F.mesCurto(h.meses[0]) + '–' + F.mesCurto(h.meses[h.meses.length - 1]));
    var rolagem = el('div', 'rolagem');
    rolagem.tabIndex = 0;
    rolagem.setAttribute('role', 'region');
    rolagem.setAttribute('aria-label', 'Tabela de categorias por mês, role para o lado');
    var tabela = el('table', 'tabela');
    tabela.appendChild(el('caption', 'so-leitor', 'Gasto de cada categoria por mês'));
    var cab = el('tr');
    cab.appendChild(el('th', null, 'Categoria')).setAttribute('scope', 'col');
    h.meses.forEach(function (m, i) {
      cab.appendChild(el('th', 'num', F.mesCurto(m) + (h.parciais[i] ? '*' : ''))).setAttribute('scope', 'col');
    });
    cab.appendChild(el('th', 'num', 'Média')).setAttribute('scope', 'col');
    var thead = el('thead');
    thead.appendChild(cab);
    tabela.appendChild(thead);
    var tbody = el('tbody');
    h.linhas.forEach(function (l) {
      var tr = el('tr');
      tr.appendChild(el('th', null, l.nome)).setAttribute('scope', 'row');
      l.valores.forEach(function (v, i) {
        var td = el('td', 'num' + (l.acima[i] ? ' acima' : '') + (v === 0 ? ' zero' : ''), v === 0 ? '—' : F.reais(v));
        if (l.acima[i]) td.title = 'Bem acima da média desta categoria';
        tr.appendChild(td);
      });
      tr.appendChild(el('td', 'num media', F.reais(l.media)));
      tbody.appendChild(tr);
    });
    tabela.appendChild(tbody);
    var tfoot = el('tfoot');
    var tot = el('tr');
    tot.appendChild(el('th', null, 'Soma das categorias')).setAttribute('scope', 'row');
    h.totais.forEach(function (v) { tot.appendChild(el('td', 'num', F.reais(v))); });
    tot.appendChild(el('td'));
    tfoot.appendChild(tot);
    tabela.appendChild(tfoot);
    rolagem.appendChild(tabela);
    corpo.appendChild(rolagem);
    corpo.appendChild(el('p', 'nota', 'Em destaque: mês pelo menos 50% acima da média da categoria.' +
      (h.parciais.some(Boolean) ? ' * mês parcial.' : '')));
  }

  // ---------- cortes ----------
  function cortes(g) {
    var corpo = limpar('corpo-cortes');
    texto('meta-cortes', '');
    var c = g.cortes;
    if (!c) {
      corpo.appendChild(vazio('Ainda não há meses fechados com categorias para calcular os cortes.'));
      return;
    }
    texto('meta-cortes', 'base: média de ' + c.base.map(F.mesCurto).join(', '));
    var resumo = el('div', 'caixas');
    [['Economia por mês', F.reais(c.economia_mes)],
     ['Em 12 meses', F.reais(c.economia_12_meses)],
     ['Equivale a', String(c.meses_de_contas_fixas).replace('.', ',') + ' meses de contas fixas']
    ].forEach(function (b) {
      var box = el('div', 'caixa');
      box.appendChild(el('div', 'kpi-rotulo', b[0]));
      box.appendChild(el('div', 'caixa-valor num', b[1]));
      resumo.appendChild(box);
    });
    corpo.appendChild(resumo);

    var lista = el('ul', 'cortes');
    c.itens.forEach(function (i) {
      var li = el('li', 'corte');
      var topo = el('div', 'corte-topo');
      topo.appendChild(el('strong', null, i.categoria));
      topo.appendChild(el('span', 'selo num', '−' + F.reais(i.economia) + '/mês'));
      li.appendChild(topo);
      li.appendChild(el('p', 'num', 'Média ' + F.reais(i.media) + ' → meta ' + F.reais(i.meta)));
      li.appendChild(el('p', 'obs', i.como));
      if (i.dica) li.appendChild(el('p', 'dica', i.dica));
      lista.appendChild(li);
    });
    corpo.appendChild(lista);
    corpo.appendChild(el('p', 'nota', 'As metas de corte ficam em dados/fixos.js ("cortes"). O programa refaz a média, ' +
      'a meta e a economia a cada mês novo.'));
  }

  // ---------- contas fixas ----------
  function fixas(g) {
    var corpo = limpar('corpo-fixas');
    var cf = g.contas_fixas;
    texto('meta-fixas', 'valor atual por mês');
    var ul = el('ul', 'linhas');
    cf.itens.forEach(function (i) {
      var obs = [];
      if (cf.periodo && i.media_paga !== null && i.media_paga !== i.valor) {
        obs.push('média paga em ' + U.nomePeriodo(cf.periodo) + ': ' + F.reais(i.media_paga));
      }
      if (i.obs) obs.push(i.obs);
      ul.appendChild(linhaValor(i.nome, F.reais(i.valor), obs.join(' · ')));
    });
    ul.appendChild(linhaValor('Total por mês', F.reais(cf.total), null, 'total'));
    corpo.appendChild(ul);
    if (cf.periodo) {
      corpo.appendChild(el('p', 'nota', 'Em ' + U.nomePeriodo(cf.periodo) + ' a média paga foi ' +
        F.reais(cf.periodo.total_media) + ' por mês (planilha).'));
    }
  }

  // ---------- assinaturas ----------
  function assinaturas(d, id) {
    var corpo = limpar('corpo-assinaturas');
    var meses = d.indice.meses.filter(function (m) { return m <= id && (d.meses[m].assinaturas || []).length; });
    texto('meta-assinaturas', '');
    if (!meses.length) {
      corpo.appendChild(vazio('Nenhuma assinatura registrada até ' + F.mes(id) + '.'));
      return;
    }
    var mes = d.meses[meses[meses.length - 1]];
    texto('meta-assinaturas', 'lista de ' + F.mes(mes.mes));
    var ul = el('ul', 'linhas');
    mes.assinaturas.forEach(function (a) {
      ul.appendChild(linhaValor(a.nome, F.reais(a.valor), a.proxima ? 'próxima cobrança ' + F.data(a.proxima) : null));
    });
    ul.appendChild(linhaValor('Total por mês', F.reais(mes.resumo.assinaturas_por_mes), null, 'total'));
    corpo.appendChild(ul);
  }

  window.Gastos = {
    mostrar: function (d, id) {
      var mes = d.meses[id];
      var g = mes.resumo.gastos;
      kpis(mes, g);
      categorias(d, id, g);
      tetos(g);
      revisar(g);
      historico(g);
      cortes(g);
      fixas(g);
      assinaturas(d, id);
      window.Painel.desenharIcones(document.getElementById('painel-gastos'));
    }
  };
})();
