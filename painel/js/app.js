/* Base do painel: ícones, tema claro/escuro, abas, seletor de mês.
   Cada aba tem seu arquivo (geral.js, ...) que só desenha os números já calculados. */
(function () {
  'use strict';

  function guardar(chave, valor) { try { localStorage.setItem(chave, valor); } catch (e) {} }
  function ler(chave) { try { return localStorage.getItem(chave); } catch (e) { return null; } }

  // ---- ícones ----
  function desenharIcones(raiz) {
    (raiz || document).querySelectorAll('i[data-icon]').forEach(function (el) {
      var corpo = window.ICONES[el.getAttribute('data-icon')] || '';
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      // mantém as classes originais do <i> (ex.: icone-sol) e soma "icon"
      svg.setAttribute('class', ('icon ' + (el.dataset.iconClass || '') + ' ' + (el.getAttribute('class') || '')).trim());
      if (el.getAttribute('style')) svg.setAttribute('style', el.getAttribute('style'));
      svg.innerHTML = corpo;
      el.replaceWith(svg);
    });
  }
  desenharIcones();

  // ---- tema claro/escuro ----
  // Sem escolha salva, segue o sistema. O botão grava a escolha.
  var CHAVE_TEMA = 'painel-tema';
  var botaoTema = document.getElementById('botao-tema');
  var escuroDoSistema = window.matchMedia('(prefers-color-scheme: dark)');

  function temaAtual() {
    var salvo = document.documentElement.dataset.theme;
    if (salvo === 'light' || salvo === 'dark') return salvo;
    return escuroDoSistema.matches ? 'dark' : 'light';
  }
  function atualizarBotaoTema() {
    var escuro = temaAtual() === 'dark';
    botaoTema.setAttribute('aria-pressed', String(escuro));
    botaoTema.querySelector('.rotulo').textContent = escuro ? 'Modo claro' : 'Modo escuro';
    // ícones são SVG: a propriedade .hidden não existe neles, então usa o atributo
    botaoTema.querySelector('.icone-sol').toggleAttribute('hidden', !escuro);
    botaoTema.querySelector('.icone-lua').toggleAttribute('hidden', escuro);
  }
  var temaSalvo = ler(CHAVE_TEMA);
  if (temaSalvo === 'light' || temaSalvo === 'dark') document.documentElement.dataset.theme = temaSalvo;
  botaoTema.addEventListener('click', function () {
    var novo = temaAtual() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = novo;
    guardar(CHAVE_TEMA, novo);
    atualizarBotaoTema();
  });
  escuroDoSistema.addEventListener('change', atualizarBotaoTema);
  atualizarBotaoTema();

  // ---- abas (padrão WAI-ARIA: setas, Home e End trocam de aba) ----
  var CHAVE_ABA = 'painel-aba';
  var abas = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  var paineis = Array.prototype.slice.call(document.querySelectorAll('[role="tabpanel"]'));

  function selecionar(id, darFoco) {
    abas.forEach(function (aba) {
      var ativa = aba.dataset.tab === id;
      aba.setAttribute('aria-selected', String(ativa));
      aba.tabIndex = ativa ? 0 : -1;
      if (ativa && darFoco) aba.focus();
    });
    paineis.forEach(function (p) { p.hidden = p.dataset.tab !== id; });
    guardar(CHAVE_ABA, id);
  }

  abas.forEach(function (aba, i) {
    aba.addEventListener('click', function () { selecionar(aba.dataset.tab); });
    aba.addEventListener('keydown', function (ev) {
      var alvo = null;
      if (ev.key === 'ArrowRight') alvo = abas[(i + 1) % abas.length];
      else if (ev.key === 'ArrowLeft') alvo = abas[(i - 1 + abas.length) % abas.length];
      else if (ev.key === 'Home') alvo = abas[0];
      else if (ev.key === 'End') alvo = abas[abas.length - 1];
      if (alvo) { ev.preventDefault(); selecionar(alvo.dataset.tab, true); }
    });
  });

  var inicial = ler(CHAVE_ABA);
  if (!abas.some(function (a) { return a.dataset.tab === inicial; })) inicial = abas[0].dataset.tab;
  selecionar(inicial);

  // ---- dados e seletor de mês ----
  var CHAVE_MES = 'painel-mes';
  var F = window.Formato;
  var seletor = document.getElementById('seletor-mes');
  var periodo = document.getElementById('periodo');
  var DADOS = null;

  function mostrarMes(id) {
    var mes = DADOS.meses[id];
    var caixa = mes.resumo.caixa || {};
    periodo.textContent = DADOS.fixos.titular + ' · ' + F.mes(id) +
      (mes.atualizado_em ? ' · atualizado em ' + F.data(mes.atualizado_em) : '');

    // Visão geral: números principais do caixa (todos já calculados pelo Python)
    document.querySelectorAll('[data-kpi]').forEach(function (el) {
      var chave = el.dataset.kpi;
      var v = caixa[chave];
      el.classList.remove('positivo', 'negativo');
      if (chave === 'taxa_de_poupanca') {
        el.textContent = F.pct(v);
      } else if (chave === 'saldo') {
        el.textContent = F.reais(v, true);
        if (v > 0) el.classList.add('positivo');
        if (v < 0) el.classList.add('negativo');
      } else {
        el.textContent = F.reais(v);
      }
    });
    document.getElementById('kpis-geral').hidden = false;

    // De onde vêm os números (ou por que ainda não há números)
    var nota = document.getElementById('nota-kpis');
    var NOMES = { pierre: 'Pierre', 'pierre web': 'Pierre na web', planilha: 'planilha', 'lançamentos': 'lançamentos informados' };
    if (mes.resumo.caixa) {
      var c = mes.resumo.caixa;
      nota.textContent = 'Dinheiro que entrou e saiu das contas. Fonte: ' + (NOMES[c.fonte] || c.fonte) +
        (c.data ? ', relatório de ' + F.data(c.data) : '') +
        (c.parcial_ate ? ' (parcial, até ' + F.data(c.parcial_ate) + ')' : '') + '.';
    } else {
      nota.textContent = 'Ainda não há totais de entradas e saídas para este mês. Eles chegam com o próximo relatório.';
    }
    nota.hidden = false;
    window.Geral.mostrar(DADOS, id, function (outro) {
      seletor.value = outro;
      mostrarMes(outro);
    });
    window.Gastos.mostrar(DADOS, id);
    window.Cartoes.mostrar(DADOS, id);
    window.Planejamento.mostrar(DADOS, id);
    window.Inicio.mostrar(DADOS, id);
    avisoDadosVelhos(id);
    guardar(CHAVE_MES, id);
    // o app de celular (app/shell.js) lê daqui o que está na tela
    window.Painel.atual = { dados: DADOS, id: id };
    document.dispatchEvent(new CustomEvent('painel:mes'));
  }

  // ---- aviso de dados velhos: o último mês tem mais de 35 dias ----
  var DIAS_PARA_AVISAR = 35;
  function avisoDadosVelhos(id) {
    var aviso = document.getElementById('aviso-velho');
    var meses = DADOS.indice.meses;
    var ultimo = DADOS.meses[meses[meses.length - 1]];
    var ref = (ultimo.resumo.inicio && ultimo.resumo.inicio.hoje) || ultimo.atualizado_em;
    if (DADOS.ehExemplo || !ref) { aviso.hidden = true; return; }
    var dias = Math.floor((Date.now() - new Date(ref + 'T12:00:00').getTime()) / 86400000);
    aviso.hidden = dias <= DIAS_PARA_AVISAR;
    aviso.textContent = 'Seus números são de ' + F.data(ref) + ' (' + dias + ' dias atrás). Atualize o mês para as contas acima valerem.';
  }

  // ---- aba Gastos: Categorias ou Cartões ----
  var CHAVE_VISTA = 'painel-vista-gastos';
  var botoesVista = Array.prototype.slice.call(document.querySelectorAll('.alternar-botao'));
  function mostrarVista(v) {
    botoesVista.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.vista === v)); });
    document.querySelectorAll('.vista').forEach(function (s) { s.hidden = s.dataset.vista !== v; });
    guardar(CHAVE_VISTA, v);
  }
  botoesVista.forEach(function (b) { b.addEventListener('click', function () { mostrarVista(b.dataset.vista); }); });
  mostrarVista(ler(CHAVE_VISTA) === 'cartoes' ? 'cartoes' : 'categorias');

  // o gráfico é desenhado na largura real; redesenha quando ela muda (janela, aba que aparece)
  var larguraGrafico = 0;
  if (window.ResizeObserver) {
    new ResizeObserver(function (entradas) {
      var w = Math.round(entradas[0].contentRect.width);
      if (w && w !== larguraGrafico) {
        larguraGrafico = w;
        window.Geral.redesenharGrafico();
      }
    }).observe(document.getElementById('grafico-fluxo'));
  }

  window.carregarDadosDoPainel().then(function (d) {
    DADOS = d;
    var meses = d.indice.meses;
    seletor.innerHTML = '';
    meses.slice().reverse().forEach(function (m) {
      var op = document.createElement('option');
      op.value = m;
      op.textContent = F.mes(m);
      seletor.appendChild(op);
    });
    var escolhido = ler(CHAVE_MES);
    if (meses.indexOf(escolhido) < 0) escolhido = meses[meses.length - 1];
    seletor.value = escolhido;
    seletor.addEventListener('change', function () { mostrarMes(seletor.value); });
    document.getElementById('caixa-seletor').hidden = false;
    document.getElementById('aviso-exemplo').hidden = !d.ehExemplo;
    window.Carregar.situacao(d);
    mostrarMes(escolhido);
  }).catch(function (erro) {
    periodo.textContent = 'Nenhum mês carregado';
    var doAparelho = DADOS && DADOS.origem === 'aparelho';
    if (doAparelho) window.Carregar.falhou();
    document.getElementById('aviso-erro-texto').textContent = (doAparelho
      ? 'Os números guardados neste aparelho estão incompletos ou são de outra versão. Toque em "Seus dados" e abra o arquivo do mês de novo. '
      : 'Confira se a pasta dados/ (ou exemplo/) está ao lado da pasta painel/. ') + 'Detalhe: ' + erro.message;
    document.getElementById('aviso-erro').hidden = false;
    window.Painel.erro = 'Não consegui abrir os dados. ' + document.getElementById('aviso-erro-texto').textContent;
    document.dispatchEvent(new CustomEvent('painel:mes'));
  });

  window.Painel = { desenharIcones: desenharIcones };
})();

/* Notas recolhidas no celular (ver estilo.css): um toque abre ou fecha a nota inteira. */
document.addEventListener('click', function (ev) {
  var nota = ev.target.closest && ev.target.closest('.card .nota');
  if (nota && !nota.classList.contains('vazio-curto') && window.matchMedia('(max-width: 640px)').matches) {
    nota.classList.toggle('aberta');
  }
});
