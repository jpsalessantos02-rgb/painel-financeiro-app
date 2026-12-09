/* Tela Início: quanto ainda dá para gastar, o que vence, o ponto mais importante e as metas.
   Todos os números vêm de ferramentas/inicio.py e planejamento.py; aqui só se desenha. */
(function () {
  'use strict';
  var F = window.Formato;
  var U = window.UI;
  var el = U.el, vazio = U.vazio;
  var SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  function limpar(id) { var e = document.getElementById(id); e.innerHTML = ''; return e; }
  function texto(id, t) { document.getElementById(id).textContent = t || ''; }
  function diaCurto(iso) {
    var d = new Date(iso + 'T12:00:00');
    return SEMANA[d.getDay()] + ', ' + F.data(iso).slice(0, 5);
  }

  // ---------- quanto ainda dá para gastar ----------
  function gastar(i) {
    var corpo = limpar('corpo-gastar');
    if (!i) {
      texto('meta-gastar', '');
      corpo.appendChild(vazio('Este mês não tem a foto dos saldos das contas. Escolha o mês mais recente no topo.'));
      return;
    }
    texto('meta-gastar', 'com os saldos de ' + F.data(i.hoje));
    var topo = el('div', 'gastar-topo');
    var valor = el('p', 'gastar-valor num ' + (i.pode_gastar < 0 ? 'negativo' : ''), F.reais(i.pode_gastar));
    topo.appendChild(valor);
    var linha = i.pode_gastar < 0
      ? 'Faltam ' + F.reais(-i.pode_gastar) + ' para cobrir as contas até ' + F.data(i.ate) + '.'
      : 'até ' + F.data(i.ate) + ', o próximo pagamento' + (i.por_dia ? ' · cerca de ' + F.reais(i.por_dia) + ' por dia (' + i.dias + ' dias)' : '') +
        '. Em dinheiro: o que passar no cartão agora vira fatura paga com o pagamento seguinte.';
    topo.appendChild(el('p', 'gastar-sub', linha));
    corpo.appendChild(topo);

    var ul = el('ul', 'linhas passos-gastar');
    i.passos.forEach(function (p) {
      var obs = p.data ? 'previsto para ' + F.data(p.data) : '';
      ul.appendChild(U.linhaValor(p.nome, p.sinal + ' ' + F.reais(p.valor), obs));
    });
    ul.appendChild(U.linhaValor('Ainda dá para gastar', F.reais(i.pode_gastar), '', 'total'));
    corpo.appendChild(ul);

    var det = el('details', 'mais');
    det.appendChild(el('summary', null, 'Quais contas entraram no saldo'));
    var lista = el('ul', 'linhas');
    i.contas.filter(function (c) { return c.valor !== 0; }).forEach(function (c) {
      lista.appendChild(U.linhaValor(c.conta, F.reais(c.valor), c.entra ? 'entra na conta' : 'fica de fora (reserva, poupança ou garantia do cartão)', c.entra ? '' : 'fora'));
    });
    det.appendChild(lista);
    corpo.appendChild(det);

    var sup = i.suposicao === 'informado'
      ? (i.pagamento_pendente ? 'Você informou que o pagamento deste mês ainda não caiu, então ele entra na conta.'
        : 'Você informou que o pagamento deste mês já caiu: ele já está no saldo.')
      : (i.pagamento_pendente ? 'Considerei que o pagamento de ' + F.data(i.pagamento_deste_mes) + ' ainda não caiu (a foto dos saldos é de antes dele). Se já caiu, me avise para não contar duas vezes.'
        : 'Considerei que o pagamento deste mês já caiu e está no saldo.');
    corpo.appendChild(el('p', 'nota', sup));
    if (i.pagas && i.pagas.length) {
      corpo.appendChild(el('p', 'nota', 'Já pagas neste mês, fora da conta: ' + i.pagas.join(', ') + '.'));
    }
  }

  // ---------- vence nos próximos 7 dias ----------
  function vence(i) {
    var corpo = limpar('corpo-vence');
    texto('meta-vence', '');
    if (!i) { corpo.appendChild(vazio('Sem a foto dos saldos, não há data de referência.')); return; }
    if (!i.proximos_dias.length) { corpo.appendChild(vazio('Nada vence nos próximos 7 dias.')); return; }
    var ul = el('ul', 'linhas');
    i.proximos_dias.forEach(function (v) {
      var obs = diaCurto(v.data) + (v.empresa ? ' · sai da conta da empresa' : '') + (v.estimada ? ' · valor estimado' : '');
      ul.appendChild(U.linhaValor(v.nome, F.reais(v.valor), obs, v.empresa ? 'fora' : ''));
    });
    corpo.appendChild(ul);
    texto('meta-vence', F.reais(i.total_proximos_dias) + ' da conta pessoal');
  }

  // ---------- o ponto mais importante ----------
  function principal(d, id) {
    var corpo = limpar('corpo-principal');
    var o = d.meses[id].resumo.planejamento && d.meses[id].resumo.planejamento.orcamento;
    if (o && o.real && o.diferenca_para_o_real > 0) {
      var p = el('p', 'principal-texto');
      p.appendChild(el('b', null, 'Somem ' + F.reais(o.diferenca_para_o_real) + ' por mês entre o plano e a realidade.'));
      corpo.appendChild(p);
      var ul = el('ul', 'linhas');
      ul.appendChild(U.linhaValor('O plano diz que sobra', F.reais(o.sobra), 'por mês'));
      ul.appendChild(U.linhaValor('O que de fato sobrou', F.reais(o.real.saldo, true), 'média de ' + o.real.meses.map(F.mesCurto).join(', ')));
      if (o.pix_e_boletos) ul.appendChild(U.linhaValor('PIX e boletos avulsos', F.reais(o.pix_e_boletos.media), 'por mês, em média'));
      corpo.appendChild(ul);
      corpo.appendChild(el('p', 'nota', 'O próximo passo é descobrir para quem foram os maiores PIX: com o extrato, o app mostra os destinos.'));
      return;
    }
    var alertas = d.meses[id].resumo.alertas || [];
    if (alertas.length) {
      var a = alertas[0];
      corpo.appendChild(el('p', 'principal-texto', a.titulo || a.texto));
      if (a.titulo && a.texto) corpo.appendChild(el('p', 'nota', a.texto));
    } else {
      corpo.appendChild(vazio('Nada fora do lugar neste mês.'));
    }
  }

  // ---------- metas ----------
  function metas(d, id) {
    var corpo = limpar('corpo-metas-inicio');
    var lista = (d.meses[id].resumo.planejamento || {}).metas || [];
    if (!lista.length) { corpo.appendChild(vazio('Nenhuma meta definida.')); return; }
    var ul = el('ul', 'tetos metas-inicio');
    lista.forEach(function (m) {
      var li = el('li');
      var topo = el('div', 'barras-topo');
      topo.appendChild(el('span', null, m.nome));
      topo.appendChild(el('span', 'num', F.pct(m.pct)));
      li.appendChild(topo);
      var trilho = el('div', 'trilho');
      var cheio = el('div', 'cheio cheio-meta');
      cheio.style.width = m.pct + '%';
      trilho.appendChild(cheio);
      li.appendChild(trilho);
      li.appendChild(el('span', 'obs-barra', F.reais(m.atual) + ' de ' + F.reais(m.alvo) + ' · faltam ' + F.reais(m.faltam)));
      ul.appendChild(li);
    });
    corpo.appendChild(ul);
  }

  window.Inicio = {
    mostrar: function (d, id) {
      var i = d.meses[id].resumo.inicio;
      gastar(i);
      vence(i);
      principal(d, id);
      metas(d, id);
      window.Painel.desenharIcones(document.getElementById('painel-inicio'));
    }
  };
})();
