/* Aba Planejamento: orçamento × real, metas e simulador de aporte.
   Os números de base vêm de ferramentas/planejamento.py. A única conta feita aqui é a do
   simulador (meses até a meta = quanto falta ÷ aporte), porque ela muda enquanto você arrasta. */
(function () {
  'use strict';
  var F = window.Formato;
  var U = window.UI;
  var el = U.el, vazio = U.vazio;
  var CHAVE_APORTE = 'painel-aporte';
  var ATUAL = null; // {metas, mes} usados pelo simulador

  function texto(id, t) { document.getElementById(id).textContent = t || ''; }
  function limpar(id) { var e = document.getElementById(id); e.innerHTML = ''; return e; }
  function meses(lista) { return lista.map(F.mesCurto).join(', '); }

  // ---------- KPIs ----------
  function kpis(o) {
    texto('p-salario', F.reais(o.salario));
    texto('p-salario-rotulo', o.nota ? 'Chega na sua conta' : 'Salário fixo');
    texto('p-sobra', F.reais(o.sobra));
    var real = document.getElementById('p-real');
    real.classList.remove('positivo', 'negativo');
    if (o.real) {
      real.textContent = F.reais(o.real.saldo, true);
      real.classList.add(o.real.saldo < 0 ? 'negativo' : 'positivo');
    } else {
      real.textContent = '—';
    }
    texto('p-diferenca', o.diferenca_para_o_real !== undefined ? F.reais(o.diferenca_para_o_real) : '—');
    texto('p-nota', (o.beneficio ? 'Mais ' + F.reais(o.beneficio) + ' por mês no cartão benefício, só para alimentação (fica fora da conta, porque não passa pelo banco). ' : '') +
      (o.real ? '"Sobra real" e "saiu fora do plano" usam a média de ' + meses(o.real.meses) + '.' : ''));
  }

  // ---------- orçamento × real ----------
  function caixa(rotulo, valor, classe, op) {
    var b = el('div', 'passo ' + (classe || ''));
    if (op) b.appendChild(el('span', 'passo-op', op));
    b.appendChild(el('span', 'kpi-rotulo', rotulo));
    b.appendChild(el('span', 'passo-valor num', valor));
    return b;
  }

  function orcamento(o) {
    var corpo = limpar('corpo-orcamento');
    texto('meta-orcamento', o.cartoes ? 'cartões: média de ' + meses(o.cartoes.meses) : '');

    if (o.nota) {
      corpo.appendChild(el('h3', 'grupo-titulo', 'Da nota fiscal até a sua conta'));
      var nota = el('div', 'cascata');
      nota.appendChild(caixa('Nota fiscal (bruto)', F.reais(o.nota.nota_fiscal), 'base'));
      nota.appendChild(caixa(o.nota.inss ? 'Imposto, INSS e contador' : 'Imposto e contador', F.reais(o.nota.descontos), 'sai', '−'));
      nota.appendChild(caixa('Chega na sua conta', F.reais(o.salario), 'resultado', '='));
      corpo.appendChild(nota);
      if (o.nota.aviso) corpo.appendChild(el('p', 'nota', o.nota.aviso));
    }
    corpo.appendChild(el('h3', 'grupo-titulo', 'O plano: só o que é fixo'));
    var plano = el('div', 'cascata');
    plano.appendChild(caixa(o.nota ? 'Chega na sua conta' : 'Salário fixo', F.reais(o.salario), 'base'));
    if (o.dizimo) plano.appendChild(caixa('Dízimo', F.reais(o.dizimo), 'sai', '−'));
    plano.appendChild(caixa('Contas fixas', F.reais(o.contas_fixas), 'sai', '−'));
    plano.appendChild(caixa('Faturas dos cartões', o.cartoes ? F.reais(o.cartoes.media) : '—', 'sai', '−'));
    if (o.aporte) plano.appendChild(caixa('Aporte na meta', F.reais(o.aporte), 'sai', '−'));
    plano.appendChild(caixa('Sobraria por mês', F.reais(o.sobra) + ' (' + F.pct(o.sobra_pct) + ')', 'resultado', '='));
    corpo.appendChild(plano);

    if (!o.real) {
      corpo.appendChild(el('p', 'nota', 'Ainda não há meses completos de entradas e saídas para comparar com o plano.'));
      return;
    }
    corpo.appendChild(el('h3', 'grupo-titulo', 'O que aconteceu: média de ' + meses(o.real.meses) +
      (o.real.pontuais_fora ? ', sem o que foi uma vez só' : '')));
    var real = el('div', 'cascata');
    real.appendChild(caixa('Entrou nas contas', F.reais(o.real.entradas), 'base'));
    real.appendChild(caixa('Saiu das contas', F.reais(o.real.saidas), 'sai', '−'));
    real.appendChild(caixa('Sobrou por mês', F.reais(o.real.saldo, true), o.real.saldo < 0 ? 'resultado ruim' : 'resultado', '='));
    if (o.real.meses.length > 1) {
      var u = o.real.ultimo;
      corpo.appendChild(el('p', null, 'Só em ' + F.mes(u.mes) + ': entrou ' + F.reais(u.entradas) + ', saiu ' +
        F.reais(u.saidas) + ', saldo de ' + F.reais(u.saldo, true) + '.'));
    }
    corpo.appendChild(real);

    var conclusao = el('div', 'aviso aviso-plano');
    var p = el('p');
    p.appendChild(el('b', null, 'Entre o plano e a realidade somem ' + F.reais(o.diferenca_para_o_real) + ' por mês. '));
    if (o.pix_e_boletos) {
      p.appendChild(document.createTextNode('A maior parte está nos PIX e boletos avulsos: ' +
        F.reais(o.pix_e_boletos.media) + ' por mês em média (' + o.pix_e_boletos.valores.map(function (v) { return F.reais(v); }).join(', ') +
        '). Uma parte deles são as próprias contas fixas pagas por PIX ou boleto, mas o resto não tem destino conhecido. ' +
        'Antes de definir quanto guardar, vale abrir o extrato e listar para quem foram os maiores PIX.'));
    }
    conclusao.appendChild(p);
    corpo.appendChild(conclusao);
    corpo.appendChild(el('p', 'nota', 'As entradas reais incluem extras e transferências entre as suas contas, e as saídas incluem o pagamento das faturas. ' +
      'Por isso o plano usa o que chega do salário e as faturas, e não esses totais.'));
    if (o.contas && o.contas.length) {
      var det = el('details', 'mais');
      det.appendChild(el('summary', null, 'Quais contas fixas entram no plano'));
      var ul = el('ul', 'linhas');
      o.contas.forEach(function (c) {
        ul.appendChild(U.linhaValor(c.nome, F.reais(c.valor), c.origem + (c.dia ? ' · dia ' + c.dia : '')));
      });
      det.appendChild(ul);
      corpo.appendChild(det);
    }
  }

  // ---------- metas ----------
  function metas(lista) {
    var corpo = limpar('corpo-metas');
    if (!lista.length) {
      corpo.appendChild(vazio('Nenhuma meta definida.'));
      return;
    }
    var ul = el('ul', 'tetos');
    lista.forEach(function (m) {
      var li = el('li');
      var topo = el('div', 'barras-topo');
      topo.appendChild(el('span', null, m.nome));
      topo.appendChild(el('span', 'num', F.reais(m.atual) + ' de ' + F.reais(m.alvo)));
      li.appendChild(topo);
      var trilho = el('div', 'trilho');
      var cheio = el('div', 'cheio cheio-meta');
      cheio.style.width = m.pct + '%';
      trilho.appendChild(cheio);
      li.appendChild(trilho);
      li.appendChild(el('span', 'obs-barra', F.pct(m.pct) + ' · faltam ' + F.reais(m.faltam) +
        (m.atual_em ? ' · saldo de ' + F.data(m.atual_em) : '')));
      if (m.meses) li.appendChild(el('span', 'obs-barra', 'Guardando ' + F.reais(m.aporte) + ' por mês: ' +
        m.meses + (m.meses === 1 ? ' mês' : ' meses') + ', chega em ' + F.mes(m.chega_em) + '.'));
      ul.appendChild(li);
    });
    corpo.appendChild(ul);
    corpo.appendChild(el('p', 'nota', 'Meta ligada a uma conta acompanha o saldo dela; as outras, o valor que você informar. Sem contar rendimento.'));
  }

  // ---------- simulador ----------
  function maisMeses(aaaaMm, n) {
    var a = parseInt(aaaaMm.slice(0, 4), 10), m = parseInt(aaaaMm.slice(5), 10) - 1 + n;
    return (a + Math.floor(m / 12)) + '-' + ('0' + (m % 12 + 1)).slice(-2);
  }

  // uma linha por meta aberta (e uma para todas): meses até chegar com esse aporte.
  // Usada aqui e pelo app de celular (app/planejamento.js).
  function simulacao(listaMetas, mes, aporte) {
    var abertas = listaMetas.filter(function (m) { return m.faltam > 0; });
    var linhas = abertas.map(function (m) { return { nome: m.nome, faltam: m.faltam }; });
    if (abertas.length > 1) {
      linhas.push({ nome: 'Todas as metas, uma depois da outra', total: true,
        faltam: abertas.reduce(function (s, m) { return s + m.faltam; }, 0) });
    }
    linhas.forEach(function (l) {
      if (aporte <= 0) {
        l.prazo = 'nunca';
        l.quando = 'sem aporte, a meta não anda';
        return;
      }
      var n = Math.ceil(l.faltam / aporte);
      l.prazo = n + (n === 1 ? ' mês' : ' meses');
      l.quando = 'chega em ' + F.mes(maisMeses(mes, n)) + (n >= 24 ? ' (' + (n / 12).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' anos)' : '');
    });
    return linhas;
  }

  function simular() {
    if (!ATUAL) return;
    var input = document.getElementById('sim-aporte');
    var aporte = Number(input.value);
    texto('sim-valor', F.reais(aporte));
    var ul = limpar('sim-resultado');
    simulacao(ATUAL.metas, ATUAL.mes, aporte).forEach(function (l) {
      ul.appendChild(U.linhaValor(l.nome, l.prazo, 'faltam ' + F.reais(l.faltam) + ' · ' + l.quando, l.total ? 'total' : ''));
    });
    try { localStorage.setItem(CHAVE_APORTE, String(aporte)); } catch (e) {}
  }

  function atalhos(cenarios) {
    var caixaAtalhos = limpar('sim-atalhos');
    var input = document.getElementById('sim-aporte');
    var explicacoes = [];
    cenarios.forEach(function (c) {
      explicacoes.push(c.nome + ': ' + c.texto + (c.a_partir_de ? ' A partir de ' + F.mes(c.a_partir_de) + '.' : ''));
      if (c.valor <= 0) return; // um atalho para R$ 0 não ajuda a simular
      var b = el('button', 'botao botao-pequeno', c.nome + ': ' + F.reais(c.valor));
      b.type = 'button';
      b.addEventListener('click', function () {
        input.value = String(Math.min(Number(input.max), Math.round(c.valor / 50) * 50));
        simular();
      });
      caixaAtalhos.appendChild(b);
    });
    texto('sim-nota', explicacoes.join(' ') + ' Sem rendimento: o dinheiro guardado num CDB chega um pouco antes.');
  }

  var ligado = false;
  window.Planejamento = {
    simulacao: simulacao,
    mostrar: function (d, id) {
      var p = d.meses[id].resumo.planejamento;
      kpis(p.orcamento);
      orcamento(p.orcamento);
      metas(p.metas);
      ATUAL = { metas: p.metas, mes: id };
      atalhos(p.cenarios);
      var input = document.getElementById('sim-aporte');
      if (!ligado) {
        var padrao = d.fixos.aporte_mensal;
        if (padrao) { CHAVE_APORTE += ':' + padrao; input.value = padrao; } // aporte novo, padrão novo
        var salvo = null;
        try { salvo = localStorage.getItem(CHAVE_APORTE); } catch (e) {}
        if (salvo !== null && !isNaN(Number(salvo))) input.value = salvo;
        input.addEventListener('input', simular);
        ligado = true;
      }
      simular();
      window.Painel.desenharIcones(document.getElementById('painel-planejamento'));
    }
  };
})();
