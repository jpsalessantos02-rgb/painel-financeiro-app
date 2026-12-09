/* Aba Cartões: ficha de cada cartão, parcelados, projeção e plano de uso.
   Só desenha. Os números vêm de ferramentas/cartoes.py. */
(function () {
  'use strict';
  var F = window.Formato;
  var U = window.UI;
  var el = U.el, vazio = U.vazio;

  var SITUACAO = {
    em_aberto: { texto: 'em aberto', classe: 'selo-atencao' },
    paga: { texto: 'paga', classe: 'selo-ok' },
    sem_fatura: { texto: 'sem fatura', classe: 'selo-neutro' },
    beneficio: { texto: 'benefício', classe: 'selo-neutro' }
  };

  function texto(id, t) { document.getElementById(id).textContent = t || ''; }
  function limpar(id) { var e = document.getElementById(id); e.innerHTML = ''; return e; }
  function diaMes(iso) { return iso ? F.data(iso).slice(0, 5) : null; }

  // ---------- KPIs ----------
  function kpis(c) {
    var t = c.totais, p = c.parcelados;
    texto('c-total', t ? F.reais(t.total) : '—');
    texto('c-aberto', t ? F.reais(t.em_aberto) : '—');
    texto('c-parcelas', p ? F.reais(p.por_mes) : '—');
    texto('c-restante', p && p.restante !== null ? F.reais(p.restante) : '—');
    var nota = [];
    if (t && t.total_anterior !== undefined) {
      nota.push('Faturas de ' + F.mes(t.mes_anterior) + ': ' + F.reais(t.total_anterior) + ' (' +
        (t.variacao <= 0 ? F.reais(-t.variacao) + ' a menos' : F.reais(t.variacao) + ' a mais') + ' neste mês).');
    }
    if (!t) nota.push('Nenhuma fatura registrada neste mês.');
    if (p && p.base) nota.push('Parcelados da lista de ' + F.mes(p.base) + '.');
    texto('c-nota', nota.join(' '));
  }

  // ---------- fichas ----------
  function miniHistorico(hist) {
    var wrap = el('div', 'mini');
    var titulo = el('span', 'obs', 'Últimas faturas');
    wrap.appendChild(titulo);
    var lista = el('ol', 'mini-barras');
    lista.setAttribute('aria-label', 'Últimas faturas');
    hist.forEach(function (h) {
      var li = el('li');
      li.title = F.mes(h.mes) + ': ' + F.reais(h.valor);
      var barra = el('span', 'mini-barra');
      barra.style.height = Math.max(4, h.pct_do_maior) + '%';
      li.appendChild(barra);
      li.appendChild(el('span', 'mini-rotulo', F.mesCurto(h.mes)));
      li.appendChild(el('span', 'so-leitor', ': ' + F.reais(h.valor)));
      lista.appendChild(li);
    });
    wrap.appendChild(lista);
    return wrap;
  }

  function ficha(f) {
    var li = el('li', 'ficha');
    var topo = el('div', 'ficha-topo');
    var nome = el('div');
    nome.appendChild(el('strong', null, f.nome));
    if (f.final) nome.appendChild(el('span', 'obs', '•••• ' + f.final));
    topo.appendChild(nome);
    var s = SITUACAO[f.situacao];
    topo.appendChild(el('span', 'selo ' + s.classe, s.texto));
    li.appendChild(topo);

    if (f.fatura) {
      li.appendChild(el('div', 'ficha-valor num', F.reais(f.fatura.valor)));
      if (f.fatura.pct_limite !== null) {
        var trilho = el('div', 'trilho');
        var cheio = el('div', 'cheio ' + (f.fatura.pct_limite >= 90 ? 'cheio-critico' : f.fatura.pct_limite >= 70 ? 'cheio-atencao' : 'cheio-ok'));
        cheio.style.width = Math.min(100, f.fatura.pct_limite) + '%';
        trilho.appendChild(cheio);
        li.appendChild(trilho);
      }
      var linhas = [];
      if (f.fatura.pct_limite !== null) {
        linhas.push(F.pct(f.fatura.pct_limite) + ' do limite de ' + F.reais(f.limite) +
          (f.fatura.disponivel !== null ? ' · sobram ' + F.reais(f.fatura.disponivel) : ''));
      }
      var datas = [];
      if (f.fatura.fechamento) datas.push('fechou ' + diaMes(f.fatura.fechamento));
      if (f.fatura.vencimento) datas.push('vence ' + diaMes(f.fatura.vencimento));
      if (f.fatura.paga_em) datas.push('paga em ' + diaMes(f.fatura.paga_em));
      if (datas.length) linhas.push(datas.join(' · '));
      if (f.fatura.variacao !== undefined) {
        linhas.push('fatura anterior ' + F.reais(f.fatura.anterior) + ' (' + F.reais(f.fatura.variacao, true) + ')');
      }
      linhas.forEach(function (t) { li.appendChild(el('p', 'obs', t)); });
    } else if (f.limite) {
      li.appendChild(el('p', 'obs', 'limite ' + F.reais(f.limite)));
    }

    var info = [];
    if (f.uso) info.push(f.uso);
    if (f.conta_debito) info.push('débito automático no ' + f.conta_debito);
    else if (f.pagamento) info.push(f.pagamento);
    if (!f.fatura && (f.fecha || f.vence)) info.push('fecha dia ' + f.fecha + ' · vence dia ' + f.vence);
    if (info.length) li.appendChild(el('p', 'ficha-uso', info.join(' · ')));

    if (f.fatura && f.fatura.itens.length) {
      var det = el('details', 'ficha-itens');
      det.appendChild(el('summary', null, 'Ver os ' + f.fatura.itens.length + ' itens da fatura'));
      var ul = el('ul', 'linhas');
      f.fatura.itens.forEach(function (i) { ul.appendChild(U.linhaValor(i.descricao, F.reais(i.valor), i.obs)); });
      det.appendChild(ul);
      li.appendChild(det);
    }
    if (f.historico.length > 1) li.appendChild(miniHistorico(f.historico));
    return li;
  }

  // ---------- parcelados ----------
  function parcelados(c) {
    var corpo = limpar('corpo-parcelados');
    var p = c.parcelados;
    texto('meta-parcelados', '');
    if (!p) {
      corpo.appendChild(vazio('Nenhuma compra parcelada registrada até este mês.'));
      return;
    }
    texto('meta-parcelados', 'lista de ' + F.mes(p.base));
    var rolagem = el('div', 'rolagem');
    rolagem.tabIndex = 0;
    rolagem.setAttribute('role', 'region');
    rolagem.setAttribute('aria-label', 'Tabela de compras parceladas, role para o lado');
    var t = el('table', 'tabela');
    t.appendChild(el('caption', 'so-leitor', 'Compras parceladas'));
    var thead = el('thead');
    var cab = el('tr');
    ['Compra', 'Parcela', 'Última', 'Faltam', 'Restante'].forEach(function (n, i) {
      cab.appendChild(el('th', i ? 'num' : null, n)).setAttribute('scope', 'col');
    });
    thead.appendChild(cab);
    t.appendChild(thead);
    var tbody = el('tbody');
    p.itens.forEach(function (i) {
      var tr = el('tr');
      var th = el('th', null, i.descricao + (i.confere ? '' : ' *'));
      th.setAttribute('scope', 'row');
      tr.appendChild(th);
      tr.appendChild(el('td', 'num', F.reais(i.valor_parcela)));
      tr.appendChild(el('td', 'num', F.mesCurto(i.ultima) + '/' + i.ultima.slice(2, 4)));
      tr.appendChild(el('td', 'num', i.meses_restantes + (i.meses_restantes === 1 ? ' mês' : ' meses')));
      tr.appendChild(el('td', 'num' + (i.confere ? '' : ' acima'), i.restante !== null ? F.reais(i.restante) : '—'));
      tbody.appendChild(tr);
    });
    t.appendChild(tbody);
    var tfoot = el('tfoot');
    var tot = el('tr');
    tot.appendChild(el('th', null, 'Total')).setAttribute('scope', 'row');
    tot.appendChild(el('td', 'num', F.reais(p.por_mes)));
    tot.appendChild(el('td'));
    tot.appendChild(el('td'));
    tot.appendChild(el('td', 'num', p.restante !== null ? F.reais(p.restante) : '—'));
    tfoot.appendChild(tot);
    t.appendChild(tfoot);
    rolagem.appendChild(t);
    corpo.appendChild(rolagem);
    var notas = ['"Faltam" conta a partir de ' + F.mes(p.base) + ', incluindo esse mês.'];
    if (p.nao_conferem) {
      notas.push('* Em ' + p.nao_conferem + (p.nao_conferem === 1 ? ' compra' : ' compras') +
        ', o restante informado pelo Pierre não bate com a data da última parcela. Pela data, o total ainda a pagar seria ' +
        F.reais(p.restante_pela_data) + '. Confira no app do cartão.');
    }
    corpo.appendChild(el('p', 'nota', notas.join(' ')));
  }

  function projecao(c) {
    var corpo = limpar('corpo-projecao');
    var p = c.parcelados;
    if (!p) {
      corpo.appendChild(vazio('Sem parcelas para projetar.'));
      return;
    }
    var ul = el('ul', 'barras');
    p.projecao.forEach(function (m) {
      var li = el('li');
      var topo = el('div', 'barras-topo');
      topo.appendChild(el('span', null, F.mes(m.mes)));
      topo.appendChild(el('span', 'num', F.reais(m.valor)));
      li.appendChild(topo);
      var trilho = el('div', 'trilho');
      var cheio = el('div', 'cheio');
      cheio.style.width = m.pct_do_maior + '%';
      trilho.appendChild(cheio);
      li.appendChild(trilho);
      ul.appendChild(li);
    });
    corpo.appendChild(ul);
    var nota = 'Quanto das parcelas cai em cada fatura, pela data da última parcela de cada compra.';
    if (p.terminam_agora.length) nota += ' Terminam em ' + F.mes(p.base) + ': ' + p.terminam_agora.join(', ') + '.';
    corpo.appendChild(el('p', 'nota', nota));
  }

  // ---------- plano de uso ----------
  function planos(c) {
    var raiz = limpar('planos-cartao');
    c.planos.forEach(function (pl) {
      var card = el('article', 'card');
      var head = el('div', 'card-head');
      var h = el('h2');
      h.appendChild(U.icone('target'));
      h.appendChild(document.createTextNode(pl.cartao + ' só para ' + pl.categoria));
      head.appendChild(h);
      head.appendChild(el('span', 'meta', 'seu plano de uso'));
      card.appendChild(head);
      var caixas = el('div', 'caixas caixas-4');
      [['Limite do cartão', F.reais(pl.limite)],
       ['Média das últimas faturas', F.reais(pl.media_faturas)],
       [pl.categoria + ' por mês (média)', F.reais(pl.media_categoria)],
       ['Teto de ' + pl.categoria, pl.teto_categoria !== null ? F.reais(pl.teto_categoria) : '—']
      ].forEach(function (b) {
        var box = el('div', 'caixa caixa-neutra');
        box.appendChild(el('div', 'kpi-rotulo', b[0]));
        box.appendChild(el('div', 'caixa-valor num', b[1]));
        caixas.appendChild(box);
      });
      card.appendChild(caixas);
      var ul = el('ul', 'conclusoes');
      pl.conclusoes.forEach(function (t) { ul.appendChild(el('li', null, t)); });
      card.appendChild(ul);
      raiz.appendChild(card);
    });
    raiz.hidden = !c.planos.length;
  }

  // ---------- cartão usado por outras pessoas ----------
  function repasses(lista) {
    var vista = document.getElementById('painel-cartoes');
    var raiz = document.getElementById('lista-repasses');
    if (!raiz) {
      raiz = el('div');
      raiz.id = 'lista-repasses';
      vista.appendChild(raiz);
    }
    raiz.textContent = '';
    (lista || []).forEach(function (r) {
      var card = el('section', 'card');
      card.appendChild(el('h2', null, r.nome + ': gasto dos outros × reembolsado'));
      card.appendChild(el('p', null, (r.falta > 0 ? 'Ainda não voltou ' : 'Voltou a mais ') + F.reais(Math.abs(r.falta)) +
        ' desde ' + F.mes(r.desde) + '.'));
      var ul = el('ul', 'conclusoes');
      r.meses.forEach(function (m) {
        ul.appendChild(el('li', null, F.mes(m.mes) + ': você pagou ' + F.reais(m.pago) + ', voltou ' + F.reais(m.reembolsado) + '.'));
      });
      r.pessoas.forEach(function (p) {
        ul.appendChild(el('li', null, p.nome + ': mandou ' + F.reais(p.reembolsou) +
          (p.voce_mandou ? ' (você mandou ' + F.reais(p.voce_mandou) + ', que não foi abatido)' : '') + '.'));
      });
      card.appendChild(ul);
      raiz.appendChild(card);
    });
  }

  window.Cartoes = {
    mostrar: function (d, id) {
      var c = d.meses[id].resumo.cartoes;
      kpis(c);
      texto('meta-fichas', F.mes(id));
      var lista = limpar('lista-fichas');
      c.fichas.forEach(function (f) { lista.appendChild(ficha(f)); });
      parcelados(c);
      projecao(c);
      planos(c);
      repasses(c.repasses);
      window.Painel.desenharIcones(document.getElementById('painel-cartoes'));
    }
  };
})();
