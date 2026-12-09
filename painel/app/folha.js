/* Folha de baixo (bottom sheet): um <dialog> que sobe do rodapé.
   Uso: AppCelular.folha.abrir('Título', elementoDoConteudo). */
(function () {
  'use strict';
  var el = window.UI.el;
  var DURACAO = 220;
  var semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

  var dialogo = el('dialog', 'folha');
  dialogo.setAttribute('aria-labelledby', 'folha-titulo');
  var caixa = el('div', 'folha-caixa');
  var topo = el('div', 'folha-topo');
  var titulo = el('h2');
  titulo.id = 'folha-titulo';
  var botaoFechar = el('button', 'app-botao-icone');
  botaoFechar.type = 'button';
  botaoFechar.setAttribute('aria-label', 'Fechar');
  botaoFechar.appendChild(window.UI.icone('x'));
  var corpo = el('div', 'folha-corpo');
  var alca = el('span', 'folha-alca');
  alca.setAttribute('aria-hidden', 'true');
  topo.appendChild(alca);
  topo.appendChild(titulo);
  topo.appendChild(botaoFechar);
  caixa.appendChild(topo);
  caixa.appendChild(corpo);
  dialogo.appendChild(caixa);
  document.body.appendChild(dialogo);
  window.Painel.desenharIcones(dialogo);

  var saindo = null;

  function terminar() {
    clearTimeout(saindo);
    saindo = null;
    dialogo.classList.remove('saindo');
    dialogo.style.transform = '';
    if (dialogo.open) dialogo.close();
  }

  function fechar() {
    if (!dialogo.open || saindo) return;
    if (semMovimento.matches) { terminar(); return; }
    dialogo.classList.add('saindo');
    saindo = setTimeout(terminar, DURACAO);
  }

  function abrir(nome, conteudo) {
    if (saindo) terminar();
    titulo.textContent = nome;
    corpo.innerHTML = '';
    corpo.appendChild(conteudo);
    window.Painel.desenharIcones(corpo);
    if (!dialogo.open) dialogo.showModal();
    caixa.scrollTop = 0;
  }

  // arrastar o topo para baixo fecha (o botão e o Esc continuam valendo)
  var LIMITE = 80;
  var inicioY = null, puxado = 0;
  topo.addEventListener('pointerdown', function (ev) {
    if (saindo || ev.target.closest('button')) return;
    inicioY = ev.clientY;
    puxado = 0;
    topo.setPointerCapture(ev.pointerId);
  });
  topo.addEventListener('pointermove', function (ev) {
    if (inicioY === null) return;
    puxado = Math.max(0, ev.clientY - inicioY);
    dialogo.style.transform = 'translateY(' + puxado + 'px)';
  });
  function soltar(ev) {
    if (inicioY === null) return;
    inicioY = null;
    if (ev.type === 'pointerup' && puxado > LIMITE) fechar();
    else dialogo.style.transform = '';
  }
  topo.addEventListener('pointerup', soltar);
  topo.addEventListener('pointercancel', soltar);

  botaoFechar.addEventListener('click', fechar);
  // Esc e o "voltar" do Android: fecha com a mesma animação
  dialogo.addEventListener('cancel', function (ev) { ev.preventDefault(); fechar(); });
  // toque no fundo escuro (fora da caixa)
  dialogo.addEventListener('click', function (ev) { if (ev.target === dialogo) fechar(); });

  window.AppCelular = window.AppCelular || {};
  window.AppCelular.folha = { abrir: abrir, fechar: terminar };
})();
