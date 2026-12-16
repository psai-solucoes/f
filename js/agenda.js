// Agenda do fim do formulário (Cal.com), aberta dentro da página. Só carrega quando a pessoa termina de responder.
// O trecho de carga é o oficial do Cal.com (https://cal.com/help/embedding), sem mudança de comportamento.
(function () {
  "use strict";
  var ORIGEM = "https://app.cal.com";
  var falhaDeCarga = null;

  function carregarCal() {
    if (window.Cal) return;
    var Cal = window.Cal = function () {
      var cal = window.Cal, ar = arguments;
      if (!cal.loaded) {
        cal.ns = {};
        cal.q = cal.q || [];
        var sc = document.createElement("script");
        sc.src = ORIGEM + "/embed/embed.js";
        sc.onerror = function () { if (falhaDeCarga) falhaDeCarga(); };
        document.head.appendChild(sc);
        cal.loaded = true;
      }
      if (ar[0] === "init") {
        var api = function () { api.q.push(arguments); };
        var ns = ar[1];
        api.q = api.q || [];
        if (typeof ns === "string") {
          cal.ns[ns] = cal.ns[ns] || api;
          cal.ns[ns].q.push(ar);
          cal.q.push(["initNamespace", ns]);
        } else cal.q.push(ar);
        return;
      }
      cal.q.push(ar);
    };
    return Cal;
  }

  window.PSAI_AGENDA = {
    /** o: {link, onde, nome, email, sessao, pronta, falhou, marcou(inicioISO)} */
    abrir: function (o) {
      falhaDeCarga = o.falhou;
      carregarCal();
      window.Cal("init", "diagnostico", { origin: ORIGEM });
      var cal = window.Cal.ns.diagnostico;
      var config = { theme: "light", layout: "month_view", "metadata[sessao]": o.sessao };
      if (o.nome) config.name = o.nome;
      if (o.email) config.email = o.email;
      cal("inline", { elementOrSelector: o.onde, calLink: o.link, config: config });
      cal("ui", {
        theme: "light", layout: "month_view", hideEventTypeDetails: true,
        cssVarsPerTheme: { dark: { "cal-brand": "#5fd3ff" }, light: { "cal-brand": "#2f5bff" } },
      });
      cal("on", { action: "linkReady", callback: function () { o.pronta(); } });
      cal("on", { action: "linkFailed", callback: function () { o.falhou(); } });
      cal("on", {
        action: "bookingSuccessfulV2",
        callback: function (e) { o.marcou(e && e.detail && e.detail.data ? e.detail.data.startTime : null); },
      });
    },
  };
})();
