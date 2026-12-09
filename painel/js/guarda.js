/* Guarda os seus números no próprio aparelho (celular), para o app abrir sem internet.
   Os números chegam pelo arquivo trancado com senha que ferramentas/celular.py gera.
   Receita do cadeado (igual à do Python): PBKDF2-SHA256 → chave AES-256-GCM.
   A senha só é usada para abrir o arquivo e não fica guardada. */
(function () {
  'use strict';
  var BANCO = 'painel-financeiro', LOJA = 'dados', CHAVE = 'pacote';

  function abrirBanco() {
    return new Promise(function (ok, falha) {
      if (!window.indexedDB) { falha(new Error('este navegador não guarda dados')); return; }
      var r = indexedDB.open(BANCO, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(LOJA); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { falha(r.error); };
    });
  }

  function operar(modo, fazer) {
    return abrirBanco().then(function (db) {
      return new Promise(function (ok, falha) {
        var tx = db.transaction(LOJA, modo);
        var pedido = fazer(tx.objectStore(LOJA));
        tx.oncomplete = function () { db.close(); ok(pedido && pedido.result); };
        tx.onerror = tx.onabort = function () { db.close(); falha(tx.error); };
      });
    });
  }

  function bytes(b64) {
    var s = atob(b64), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  /* texto do arquivo + senha → objeto com indice, fixos, meses (e periodos) */
  function destrancar(texto, senha) {
    var arq;
    try { arq = JSON.parse(texto); } catch (e) { return Promise.reject(new Error('Este arquivo não é do painel financeiro.')); }
    if (!arq || arq.formato !== 'painel-financeiro') return Promise.reject(new Error('Este arquivo não é do painel financeiro.'));
    if (arq.versao !== 1 || arq.kdf !== 'PBKDF2-SHA256' || arq.cifra !== 'AES-256-GCM') {
      return Promise.reject(new Error('Este arquivo é de uma versão mais nova do painel. Atualize o app e tente de novo.'));
    }
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('Este navegador não consegue abrir arquivos trancados.'));
    var sub = crypto.subtle;
    return sub.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return sub.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(arq.sal), iterations: arq.iteracoes },
        base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    }).then(function (chave) {
      return sub.decrypt({ name: 'AES-GCM', iv: bytes(arq.iv) }, chave, bytes(arq.dados)).catch(function () {
        throw new Error('Senha errada, ou o arquivo foi alterado no caminho.');
      });
    }).then(function (claro) {
      var p = JSON.parse(new TextDecoder().decode(claro));
      if (!p.indice || !p.fixos || !p.meses) throw new Error('O arquivo abriu, mas está incompleto. Gere de novo no computador.');
      return p;
    });
  }

  function base64(b) {
    var s = '', u = new Uint8Array(b);
    for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s);
  }

  /* o caminho de volta (anotações do "+"): objeto + senha → texto do arquivo trancado,
     com a mesma receita; ferramentas/importar_anotacoes.py abre no computador */
  function trancar(conteudo, senha, formato) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('Este navegador não consegue trancar arquivos.'));
    var sub = crypto.subtle, iteracoes = 600000;
    var sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return sub.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return sub.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    }).then(function (chave) {
      return sub.encrypt({ name: 'AES-GCM', iv: iv }, chave, new TextEncoder().encode(JSON.stringify(conteudo)));
    }).then(function (cifrado) {
      return JSON.stringify({ formato: formato, versao: 1, kdf: 'PBKDF2-SHA256', iteracoes: iteracoes,
        cifra: 'AES-256-GCM', sal: base64(sal), iv: base64(iv), dados: base64(cifrado) });
    });
  }

  window.Guarda = {
    trancar: trancar,
    destrancar: destrancar,
    ler: function () { return operar('readonly', function (s) { return s.get(CHAVE); }); },
    gravar: function (pacote) { return operar('readwrite', function (s) { s.put(pacote, CHAVE); }); },
    apagar: function () { return operar('readwrite', function (s) { s.delete(CHAVE); }); }
  };
})();
