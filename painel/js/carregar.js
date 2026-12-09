/* Janela "Seus dados": abre o arquivo trancado, guarda os números no aparelho e
   mostra de onde vêm os números na tela. Também liga o modo sem internet (sw.js)
   e o botão "Instalar o app", quando o navegador oferece. */
(function () {
  'use strict';
  var F = window.Formato;
  var janela = document.getElementById('janela-dados');
  var form = document.getElementById('form-dados');
  var arquivo = document.getElementById('arquivo-dados');
  var senha = document.getElementById('senha-dados');
  var erro = document.getElementById('dados-erro');
  var botaoAbrir = document.getElementById('botao-abrir-dados');
  var botaoApagar = document.getElementById('botao-apagar-dados');
  var botaoInstalar = document.getElementById('botao-instalar');
  var origem = null;

  // ---- modo sem internet: só funciona servido por http(s), não aberto como arquivo ----
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* sem cache offline; o app segue normal */ });
    });
  }

  // ---- instalar (Android e computador; no iPhone é pelo menu Compartilhar) ----
  var pedidoInstalar = null;
  window.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault();
    pedidoInstalar = ev;
    botaoInstalar.hidden = false;
  });
  botaoInstalar.addEventListener('click', function () {
    if (!pedidoInstalar) return;
    pedidoInstalar.prompt();
    pedidoInstalar.userChoice.then(function () { pedidoInstalar = null; botaoInstalar.hidden = true; });
  });

  // ---- janela ----
  function mostrarErro(t) {
    erro.textContent = t || '';
    erro.hidden = !t;
  }

  function abrir() {
    mostrarErro('');
    if (janela.showModal) janela.showModal(); else janela.setAttribute('open', '');
    arquivo.focus();
  }
  function fechar() {
    if (janela.close) janela.close(); else janela.removeAttribute('open');
    document.getElementById('botao-dados').focus();
  }
  document.getElementById('botao-dados').addEventListener('click', abrir);
  document.getElementById('botao-dados-aviso').addEventListener('click', abrir);
  document.getElementById('fechar-dados').addEventListener('click', fechar);
  janela.addEventListener('click', function (ev) {
    // só fecha no clique fora da caixa (o fundo escuro); o espaço interno da janela também é "a janela"
    if (ev.target !== janela) return;
    var r = janela.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) fechar();
  });

  function lerArquivo(f) {
    return new Promise(function (ok, falha) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = function () { falha(new Error('Não consegui ler o arquivo.')); };
      r.readAsText(f);
    });
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    mostrarErro('');
    if (!arquivo.files.length) { mostrarErro('Escolha o arquivo do painel.'); arquivo.focus(); return; }
    if (!senha.value) { mostrarErro('Digite a senha do arquivo.'); senha.focus(); return; }
    botaoAbrir.disabled = true;
    botaoAbrir.textContent = 'Abrindo…';
    form.setAttribute('aria-busy', 'true');
    lerArquivo(arquivo.files[0]).then(function (texto) {
      return window.Guarda.destrancar(texto, senha.value);
    }).then(function (pacote) {
      senha.value = '';
      return window.Guarda.gravar(pacote);
    }).then(function () {
      location.reload(); // abre de novo já com os números guardados
    }).catch(function (e) {
      mostrarErro(e && e.message ? e.message : 'Não consegui abrir o arquivo.');
      botaoAbrir.disabled = false;
      botaoAbrir.textContent = 'Abrir e guardar neste aparelho';
      form.removeAttribute('aria-busy');
      senha.select();
    });
  });

  botaoApagar.addEventListener('click', function () {
    var anotadas = 0;
    try { anotadas = JSON.parse(localStorage.getItem('painel-anotacoes') || '[]').length; } catch (e) {}
    if (!window.confirm('Apagar os seus números deste aparelho? O app volta a mostrar o exemplo até você abrir o arquivo de novo. O computador não é afetado.' +
      (anotadas ? ' As ' + anotadas + ' anotações do "+" também serão apagadas: exporte antes, se ainda precisar.' : ''))) return;
    window.Guarda.apagar().then(function () {
      try { localStorage.removeItem('painel-anotacoes'); } catch (e) {}
      location.reload();
    }, function () {
      mostrarErro('Não consegui apagar. Tente de novo.');
    });
  });

  // ---- de onde vêm os números na tela ----
  window.Carregar = {
    abrir: abrir,
    // os dados guardados no aparelho não abriram: explica e deixa apagar
    falhou: function () {
      document.getElementById('dados-situacao').textContent =
        'Os números guardados neste aparelho não abriram. Abra o arquivo do mês de novo ou apague os dados deste aparelho.';
      botaoApagar.hidden = false;
    },
    situacao: function (d) {
      origem = d.origem;
      var ultimo = d.indice.meses[d.indice.meses.length - 1];
      var t;
      if (d.origem === 'pasta') {
        t = 'Mostrando os números da pasta dados/ deste computador, até ' + F.mes(ultimo) + '. Aqui não é preciso abrir arquivo: ele serve para levar os números ao celular.';
      } else if (d.origem === 'aparelho') {
        t = 'Mostrando os seus números guardados neste aparelho, até ' + F.mes(ultimo) +
          (d.gerado_em ? ' (arquivo gerado em ' + F.data(d.gerado_em.slice(0, 10)) + ')' : '') +
          '. Para atualizar, abra o arquivo novo do mês.';
      } else {
        t = 'Mostrando o exemplo inventado. Abra o arquivo do painel para ver os seus números.';
      }
      document.getElementById('dados-situacao').textContent = t;
      botaoApagar.hidden = origem !== 'aparelho';
    }
  };
})();
