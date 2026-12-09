/* O "+": anotação rápida que fica só neste aparelho, com exportação trancada por senha.
   No computador, ferramentas/importar_anotacoes.py abre o arquivo e a atualização do mês
   confere cada anotação com o banco. Anotações não entram em nenhum total. */
(function () {
  'use strict';
  var U = window.UI, el = U.el;
  var F = window.Formato;
  var A = window.AppCelular, P = A.pecas;
  var CHAVE = 'painel-anotacoes'; // o mesmo nome está em js/carregar.js (apagar os dados)
  var FORMATO = 'painel-anotacoes';
  var SENHA_MINIMA = 8;
  var CATEGORIAS = ['Alimentação', 'Mercado', 'Transporte', 'Compras', 'Saúde', 'Lazer'];

  var dados = null;

  function ler() {
    try {
      var v = JSON.parse(localStorage.getItem(CHAVE));
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function gravar(lista) { localStorage.setItem(CHAVE, JSON.stringify(lista)); }

  // anotações que já voltaram no arquivo do mês (o computador importou)
  function importadas() {
    var ids = {};
    if (dados) {
      dados.indice.meses.forEach(function (m) {
        (dados.meses[m].anotacoes || []).forEach(function (a) { ids[a.id] = true; });
      });
    }
    return ids;
  }

  function hoje() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  // "1.234,56", "12,5", "12.50" → número com centavos; texto que não é valor → null
  function valorDe(texto) {
    var s = String(texto).replace(/R\$|\s/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return null;
    var v = Number(s);
    return v > 0 ? v : null;
  }

  function categorias() {
    var vistas = {};
    CATEGORIAS.forEach(function (c) { vistas[c] = true; });
    if (dados) {
      dados.indice.meses.forEach(function (m) {
        var consumo = dados.meses[m].resumo.consumo;
        ((consumo && consumo.por_categoria) || []).forEach(function (c) { vistas[c.nome] = true; });
      });
    }
    return Object.keys(vistas).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }).concat(['Outros'])
      .filter(function (c, i, l) { return l.indexOf(c) === i; });
  }

  // ---------- campos ----------
  function campo(id, rotulo, controle) {
    var c = el('div', 'app-campo');
    var l = el('label', null, rotulo);
    l.htmlFor = id;
    controle.id = id;
    c.appendChild(l);
    c.appendChild(controle);
    return c;
  }
  function entrada(tipo, extra) {
    var i = el('input');
    i.type = tipo;
    Object.keys(extra || {}).forEach(function (k) { i.setAttribute(k, extra[k]); });
    return i;
  }
  function escolha(opcoes) {
    var s = el('select');
    opcoes.forEach(function (o) {
      var op = el('option', null, o[1]);
      op.value = o[0];
      s.appendChild(op);
    });
    return s;
  }
  // escolha única em botões: rádios de verdade, para teclado e leitor de tela
  function opcoes(nome, rotulo, lista, marcado, comCor) {
    var f = el('fieldset', 'app-campo');
    f.appendChild(el('legend', null, rotulo));
    var g = el('div', 'app-opcoes');
    lista.forEach(function (o) {
      var l = el('label', 'app-opcao');
      var r = entrada('radio', { name: nome, value: o[0] });
      r.checked = o[0] === marcado;
      l.appendChild(r);
      var s = el('span');
      if (comCor) s.appendChild(P.ponto(o[0]));
      s.appendChild(document.createTextNode(o[1]));
      l.appendChild(s);
      g.appendChild(l);
    });
    f.appendChild(g);
    f.valor = function () {
      var m = f.querySelector('input:checked');
      return m ? m.value : '';
    };
    return f;
  }

  function botao(texto, classe, aoTocar) {
    var b = el('button', 'app-botao' + (classe ? ' ' + classe : ''), texto);
    b.type = aoTocar ? 'button' : 'submit';
    if (aoTocar) b.addEventListener('click', aoTocar);
    return b;
  }
  function mensagem() {
    var p = el('p', 'app-aviso app-aviso-erro');
    p.setAttribute('role', 'alert');
    p.hidden = true;
    return p;
  }
  function mostrar(p, texto) { p.textContent = texto || ''; p.hidden = !texto; }

  // ---------- anotar ----------
  function formulario(aoSalvar) {
    var f = el('form', 'app-pilha');
    f.noValidate = true;
    var tipo = opcoes('anot-tipo', 'Tipo', [['saida', 'Saída'], ['entrada', 'Entrada']], 'saida');
    var valor = entrada('text', { inputmode: 'decimal', autocomplete: 'off', placeholder: '0,00' });
    var descricao = entrada('text', { autocomplete: 'off', maxlength: '80' });
    var categoria = opcoes('anot-categoria', 'Categoria', categorias().map(function (c) { return [c, c]; }), '', true);
    var meios = [['', 'Conta, PIX ou dinheiro']].concat(((dados && dados.fixos.cartoes) || []).filter(function (c) { return !c.encerrado; }).map(function (c) { return [c.id, c.nome]; }));
    var meio = escolha(meios);
    var data = entrada('date', { max: hoje() });
    data.value = hoje();
    var erro = mensagem();
    var campoMeio = campo('anot-meio', 'Pago com', meio);
    tipo.addEventListener('change', function () {
      categoria.hidden = campoMeio.hidden = tipo.valor() === 'entrada';
    });

    f.appendChild(campo('anot-valor', 'Valor (R$)', valor));
    f.appendChild(tipo);
    f.appendChild(categoria);
    f.appendChild(campo('anot-descricao', 'Descrição (opcional)', descricao));
    f.appendChild(campoMeio);
    f.appendChild(campo('anot-data', 'Data', data));
    f.appendChild(erro);
    f.appendChild(botao('Guardar neste aparelho', 'primario'));

    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = valorDe(valor.value);
      var saida = tipo.valor() === 'saida';
      if (v === null) { mostrar(erro, 'Digite o valor, por exemplo 23,90.'); valor.focus(); return; }
      if (saida && !categoria.valor()) { mostrar(erro, 'Escolha a categoria.'); categoria.querySelector('input').focus(); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.value)) { mostrar(erro, 'Escolha a data.'); data.focus(); return; }
      var item = {
        id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
        data: data.value, tipo: tipo.valor(), valor: v,
        descricao: descricao.value.trim() || (saida ? categoria.valor() : 'Entrada')
      };
      if (saida) item.categoria = categoria.valor();
      if (saida && meio.value) item.cartao = meio.value;
      try { gravar(ler().concat([item])); } catch (e) { mostrar(erro, 'Este navegador não deixou guardar a anotação.'); return; }
      aoSalvar();
    });
    return f;
  }

  // ---------- lista ----------
  function lista(itens, aoMudar) {
    var ul = el('ul', 'app-lista');
    var jaForam = importadas();
    itens.slice().sort(function (a, b) { return b.data.localeCompare(a.data); }).forEach(function (a) {
      var obs = [F.data(a.data).slice(0, 5), a.categoria, jaForam[a.id] ? 'já importada' : a.exportada ? 'exportada' : null]
        .filter(Boolean).join(' · ');
      var li = P.lancamento(a, obs);
      if (aoMudar) {
        var apagar = el('button', 'app-botao-icone');
        apagar.type = 'button';
        apagar.setAttribute('aria-label', 'Apagar ' + a.descricao + ', ' + F.reais(a.valor));
        apagar.appendChild(U.icone('x'));
        apagar.addEventListener('click', function () {
          if (!window.confirm('Apagar esta anotação de ' + F.reais(a.valor) + '?')) return;
          gravar(ler().filter(function (x) { return x.id !== a.id; }));
          aoMudar();
        });
        li.firstChild.appendChild(apagar);
      }
      ul.appendChild(li);
    });
    return ul;
  }

  // ---------- exportar ----------
  function entregar(arquivo, caixa) {
    caixa.innerHTML = '';
    caixa.appendChild(el('p', 'app-nota', 'Arquivo pronto e trancado. Leve para o computador.'));
    if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      caixa.appendChild(botao('Compartilhar arquivo', 'primario', function () {
        navigator.share({ files: [arquivo] }).catch(function () { /* fechou a janela de compartilhar */ });
      }));
    }
    var link = el('a', 'app-botao app-link', 'Baixar arquivo');
    link.href = URL.createObjectURL(arquivo);
    link.download = arquivo.name;
    caixa.appendChild(link);
  }

  function exportacao() {
    var f = el('form', 'app-pilha');
    f.noValidate = true;
    var senha = entrada('password', { autocomplete: 'new-password' });
    var repete = entrada('password', { autocomplete: 'new-password' });
    var erro = mensagem();
    var pronto = el('div', 'app-pilha');
    pronto.setAttribute('aria-live', 'polite');
    var enviar = botao('Gerar arquivo trancado');
    f.appendChild(el('p', 'app-nota', 'Use a mesma senha do arquivo do painel. Ela não fica guardada.'));
    f.appendChild(campo('anot-senha', 'Senha (mínimo ' + SENHA_MINIMA + ' caracteres)', senha));
    f.appendChild(campo('anot-senha2', 'Repita a senha', repete));
    f.appendChild(erro);
    f.appendChild(enviar);
    f.appendChild(pronto);
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      pronto.innerHTML = '';
      if (senha.value.length < SENHA_MINIMA) { mostrar(erro, 'A senha precisa ter pelo menos ' + SENHA_MINIMA + ' caracteres.'); senha.focus(); return; }
      if (senha.value !== repete.value) { mostrar(erro, 'As duas senhas não são iguais.'); repete.focus(); return; }
      mostrar(erro, '');
      enviar.disabled = true;
      enviar.textContent = 'Trancando…';
      var itens = ler();
      var limpos = itens.map(function (a) {
        var c = Object.assign({}, a);
        delete c.exportada;
        return c;
      });
      window.Guarda.trancar({ anotacoes: limpos }, senha.value, FORMATO).then(function (texto) {
        senha.value = repete.value = '';
        gravar(itens.map(function (a) { return Object.assign(a, { exportada: true }); }));
        entregar(new File([texto], 'painel-anotacoes-' + hoje() + '.json', { type: 'application/json' }), pronto);
      }).catch(function (e) {
        mostrar(erro, e && e.message ? e.message : 'Não consegui gerar o arquivo.');
      }).then(function () {
        enviar.disabled = false;
        enviar.textContent = 'Gerar arquivo trancado';
      });
    });
    return f;
  }

  // ---------- folha ----------
  function corpo(aviso) {
    var c = el('div', 'app-pilha');
    var recarregar = function (texto) {
      A.redesenhar();
      A.folha.abrir('Lançamento rápido', corpo(texto));
    };
    if (aviso) {
      var ok = el('p', 'app-ok', aviso);
      ok.setAttribute('role', 'status');
      c.appendChild(ok);
    }
    c.appendChild(formulario(function () { recarregar('Anotado. Fica só neste aparelho.'); }));

    var itens = ler();
    if (itens.length) {
      c.appendChild(el('h3', null, 'Anotados neste aparelho (' + itens.length + ')'));
      c.appendChild(lista(itens, function () { recarregar('Anotação apagada.'); }));
      var jaForam = importadas();
      if (itens.some(function (a) { return jaForam[a.id]; })) {
        c.appendChild(botao('Limpar as já importadas', '', function () {
          gravar(ler().filter(function (a) { return !jaForam[a.id]; }));
          recarregar('Limpei as anotações que já estão no painel.');
        }));
      }
      var det = el('details', 'app-exportar');
      det.appendChild(el('summary', null, 'Exportar para o computador'));
      det.appendChild(exportacao());
      c.appendChild(det);
    }
    return c;
  }

  A.anotacoes = {
    usar: function (d) { dados = d; },
    abrir: function () { A.folha.abrir('Lançamento rápido', corpo()); },
    // card das anotações que ainda não voltaram do computador (Início e Gastos); sem nenhuma, null
    cartao: function () {
      var jaForam = importadas();
      var pendentes = ler().filter(function (a) { return !jaForam[a.id]; });
      if (!pendentes.length) return null;
      var c = P.card('Anotados no celular');
      c.appendChild(el('p', 'app-nota', 'Fora dos totais. A atualização do mês confere com o banco.'));
      c.appendChild(lista(pendentes.slice(-5)));
      c.appendChild(botao(pendentes.length > 5 ? 'Ver os ' + pendentes.length : 'Ver e exportar', '', A.anotacoes.abrir));
      return c;
    }
  };
})();
