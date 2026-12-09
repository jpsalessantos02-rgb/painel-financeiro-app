/* Formatação de números e datas no padrão brasileiro. Não faz contas. */
(function () {
  'use strict';
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
               'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  var reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var pct = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  window.Formato = {
    // "R$ 1.234,56" e, com sinal, "+R$ 10,00" / "−R$ 10,00"
    reais: function (v, comSinal) {
      if (typeof v !== 'number' || !isFinite(v)) return '—';
      var txt = reais.format(Math.abs(v));
      if (v < 0) return '−' + txt;
      return comSinal && v > 0 ? '+' + txt : txt;
    },
    // "R$ 2.504" (sem centavos, para rótulos curtos)
    inteiro: function (v) {
      return (v < 0 ? '−' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
    },
    pct: function (v) {
      if (typeof v !== 'number' || !isFinite(v)) return '—';
      return (v < 0 ? '−' : '') + pct.format(Math.abs(v)) + '%';
    },
    // "20%", sem casas: é o formato do app de celular
    pctCurto: function (v) {
      if (typeof v !== 'number' || !isFinite(v)) return '—';
      return (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + '%';
    },
    // "2026-11" → "novembro de 2026"
    mes: function (aaaaMm) {
      var p = String(aaaaMm).split('-');
      return MESES[parseInt(p[1], 10) - 1] + ' de ' + p[0];
    },
    // "2026-11" → "nov"  (rótulo curto do gráfico)
    mesCurto: function (aaaaMm) {
      return MESES[parseInt(String(aaaaMm).split('-')[1], 10) - 1].slice(0, 3);
    },
    // eixo do gráfico: 20000 → "20 mil"
    milhar: function (v) {
      if (v === 0) return '0';
      return (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
    },
    // "2026-11-28" → "28/11/2026"
    data: function (iso) {
      var p = String(iso).split('-');
      return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : '—';
    }
  };
})();
