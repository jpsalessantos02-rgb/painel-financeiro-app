/* App de celular (abaixo de 768px): monta as telas, a barra de abas e as transições.
   O painel do computador continua no HTML, só escondido: ao alargar a janela ele volta.
   Os dados são os mesmos; app.js carrega e avisa pelo evento "painel:mes". */
(function () {
  'use strict';
  var el = window.UI.el;
  var F = window.Formato;
  var LARGURA = window.matchMedia('(max-width: 767.98px)'); // o mesmo valor está no <head> do index.html
  var CHAVE_TELA = 'painel-app-tela';

  var TELAS = [
    { id: 'inicio', nome: 'Início', icone: 'home' },
    { id: 'gastos', nome: 'Gastos', icone: 'list' },
    { id: 'cartoes', nome: 'Cartões', icone: 'card' },
    { id: 'planejamento', nome: 'Planejamento', rotulo: 'Planos', icone: 'target' }
  ];

  var raiz = null, barra = null, secoes = {}, conteudos = {}, subtitulo, avisoExemplo, avisoErro;

  var desenhados = null;

  function ler() { try { return localStorage.getItem(CHAVE_TELA); } catch (e) { return null; } }
  function guardar(v) { try { localStorage.setItem(CHAVE_TELA, v); } catch (e) {} }

  function montarTela(t) {
    var s = el('section', 'app-tela');
    s.id = 'app-' + t.id;
    s.setAttribute('aria-labelledby', 'app-titulo-' + t.id);
    s.tabIndex = -1;

    var topo = el('header', 'app-topo');
    var titulo = el('h1', null, t.nome);
    titulo.id = 'app-titulo-' + t.id;
    topo.appendChild(titulo);

    if (t.id === 'inicio') {
      var dados = el('button', 'app-botao-icone');
      dados.type = 'button';
      dados.setAttribute('aria-label', 'Seus dados');
      dados.setAttribute('aria-haspopup', 'dialog');
      dados.appendChild(window.UI.icone('lock'));
      dados.addEventListener('click', window.Carregar.abrir);
      topo.appendChild(dados);
    }
    s.appendChild(topo);

    if (t.id === 'inicio') {
      subtitulo = el('p', 'app-sub', 'Carregando os dados…');
      subtitulo.setAttribute('aria-live', 'polite');
      s.appendChild(subtitulo);

      avisoErro = el('p', 'app-aviso app-aviso-erro');
      avisoErro.setAttribute('role', 'alert');
      avisoErro.hidden = true;
      s.appendChild(avisoErro);

      avisoExemplo = el('button', 'app-aviso');
      avisoExemplo.type = 'button';
      avisoExemplo.hidden = true;
      avisoExemplo.appendChild(el('b', null, 'Estes números são inventados.'));
      avisoExemplo.appendChild(el('span', null, 'Toque para carregar os seus.'));
      avisoExemplo.addEventListener('click', window.Carregar.abrir);
      s.appendChild(avisoExemplo);
    }

    var conteudo = el('div', 'app-pilha');
    conteudos[t.id] = conteudo;
    s.appendChild(conteudo);
    return s;
  }

  // as telas antes da atual ficam à esquerda e as depois à direita: é o que faz deslizar
  function mostrar(id) {
    var atual = TELAS.map(function (t) { return t.id; }).indexOf(id);
    if (atual < 0) { atual = 0; id = TELAS[0].id; }
    TELAS.forEach(function (t, i) {
      secoes[t.id].dataset.lado = i < atual ? 'antes' : i > atual ? 'depois' : 'aqui';
    });
    barra.marcar(id);
    guardar(id);
  }

  function trocar(id) {
    // tocar de novo na aba atual volta ao topo, como nos apps
    if (secoes[id].dataset.lado === 'aqui') secoes[id].scrollTo({ top: 0, behavior: 'smooth' });
    else mostrar(id);
  }

  function lancamentoRapido() {
    window.AppCelular.anotacoes.abrir();
  }

  function atualizar() {
    if (!raiz) return;
    var P = window.Painel;
    if (P.erro) {
      subtitulo.textContent = 'Nenhum mês carregado';
      avisoErro.textContent = P.erro;
      avisoErro.hidden = false;
      return;
    }
    if (!P.atual) return;
    var d = P.atual.dados;
    var mes = window.AppCelular.pecas.ultimoMes(d);
    subtitulo.textContent = window.AppCelular.pecas.maiuscula(F.mes(mes.id));
    avisoExemplo.hidden = !d.ehExemplo;
    // trocar de mês no computador não muda o app: só redesenha quando os dados mudam
    if (desenhados !== d) {
      desenhados = d;
      desenhar();
    }
  }

  function desenhar() {
    if (!desenhados) return;
    window.AppCelular.anotacoes.usar(desenhados);
    TELAS.forEach(function (t) {
      conteudos[t.id].innerHTML = '';
      window.AppCelular.telas[t.id](conteudos[t.id], desenhados);
      window.Painel.desenharIcones(conteudos[t.id]);
    });
  }

  function montar() {
    raiz = el('div', 'app-celular');
    var palco = el('main', 'app-palco');
    TELAS.forEach(function (t) {
      secoes[t.id] = montarTela(t);
      palco.appendChild(secoes[t.id]);
    });
    barra = window.AppCelular.barra(TELAS, trocar, lancamentoRapido);
    raiz.appendChild(palco);
    raiz.appendChild(barra.elemento);
    mostrar(ler());
    document.body.insertBefore(raiz, document.body.firstChild);
    window.Painel.desenharIcones(raiz);
    atualizar();
  }

  function ajustar() {
    var celular = LARGURA.matches;
    document.documentElement.classList.toggle('modo-app', celular);
    if (celular && !raiz) montar();
    if (!celular) window.AppCelular.folha.fechar();
  }

  window.AppCelular.ir = mostrar;
  window.AppCelular.redesenhar = desenhar; // depois de anotar pelo "+"
  document.addEventListener('painel:mes', atualizar);
  LARGURA.addEventListener('change', ajustar);
  ajustar();
})();
