/* Barra de abas fixa embaixo: quatro telas e o "+" no meio. */
(function () {
  'use strict';
  var el = window.UI.el;

  function botao(classe, icone, rotulo) {
    var b = el('button', classe);
    b.type = 'button';
    b.appendChild(window.UI.icone(icone));
    if (rotulo) b.appendChild(el('span', null, rotulo));
    return b;
  }

  // telas: [{id, nome, icone}] · aoTrocar(id) · aoLancar()
  function criar(telas, aoTrocar, aoLancar) {
    var nav = el('nav', 'app-barra');
    nav.setAttribute('aria-label', 'Telas do app');
    var botoes = {};

    telas.forEach(function (t, i) {
      if (i === telas.length / 2) {
        var mais = botao('app-mais', 'plus');
        mais.setAttribute('aria-label', 'Lançamento rápido');
        mais.setAttribute('aria-haspopup', 'dialog');
        mais.addEventListener('click', aoLancar);
        nav.appendChild(mais);
      }
      var b = botao('app-aba', t.icone, t.rotulo || t.nome);
      b.addEventListener('click', function () { aoTrocar(t.id); });
      botoes[t.id] = b;
      nav.appendChild(b);
    });

    return {
      elemento: nav,
      marcar: function (id) {
        Object.keys(botoes).forEach(function (k) {
          if (k === id) botoes[k].setAttribute('aria-current', 'page');
          else botoes[k].removeAttribute('aria-current');
        });
      }
    };
  }

  window.AppCelular = window.AppCelular || {};
  window.AppCelular.barra = criar;
})();
