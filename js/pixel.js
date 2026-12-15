// Pixel da Meta (seção 8.2).
// - Sem Pixel ID publicado: nada carrega.
// - Com Pixel ID: carrega sempre ao abrir a página (init + PageView), sem aviso de cookies
//   (decisão do Anderson em 15/12), e depois relê _fbp/_fbc.
// - Lead: mesmo eventID do servidor (a Meta conta uma vez).
// - Correspondência avançada (telefone e primeiro nome) sempre que o pixel está carregado; o pixel faz o hash.
(function () {
  "use strict";

  var pixelId = null;
  var carregado = false;
  var aoCarregar = null;
  var ultimoMatch = null;

  // Código-base oficial do pixel, sem script embutido na página (a CSP não permite).
  function carregar() {
    if (carregado || !pixelId) return;
    carregado = true;
    if (!window.fbq) {
      var n = (window.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      });
      if (!window._fbq) window._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = "2.0";
      n.queue = [];
      var t = document.createElement("script");
      t.async = true;
      t.src = "https://connect.facebook.net/en_US/fbevents.js";
      t.onload = function () {
        // _fbp/_fbc são criados pelo pixel: relê depois que ele roda.
        setTimeout(function () { if (aoCarregar) aoCarregar(); }, 500);
      };
      document.head.appendChild(t);
    }
    window.fbq("init", pixelId);
    window.fbq("track", "PageView");
  }

  function primeiroNome(nome) {
    var p = String(nome || "").trim().toLowerCase().split(/\s+/)[0] || "";
    return /^[a-zà-öø-ÿ'’-]{2,40}$/.test(p) && p !== "teste" ? p : null;
  }

  window.PSAI_PIXEL = {
    /** Chamado quando o formulário abre. `releitura` relê os cookies na sessão. */
    iniciar: function (id, _sessao, releitura) {
      pixelId = id ? String(id).trim() : null;
      aoCarregar = releitura || null;
      if (!pixelId || !/^\d{5,20}$/.test(pixelId)) { pixelId = null; return; }
      carregar();
    },

    /** Lead do navegador com o mesmo id do servidor (uma vez por sessão; quem controla é a página). */
    lead: function (eventId) {
      if (!carregado || !eventId || !window.fbq) return;
      window.fbq("track", "Lead", {}, { eventID: String(eventId) });
    },

    /** Evento personalizado (PartialAndComplete, Complete) com o mesmo id do servidor. */
    evento: function (nome, eventId) {
      if (!carregado || !nome || !eventId || !window.fbq) return;
      window.fbq("trackCustom", nome, {}, { eventID: String(eventId) });
    },

    /** Correspondência avançada: telefone e primeiro nome, com o pixel carregado. */
    telefone: function (e164, dados) {
      if (!carregado || !e164 || !window.fbq) return;
      var ph = String(e164).replace(/\D/g, "");
      var fn = primeiroNome(dados && dados.lead_nome);
      var chave = ph + "|" + (fn || "");
      if (chave === ultimoMatch) return;
      ultimoMatch = chave;
      var u = { ph: ph };
      if (fn) u.fn = fn;
      window.fbq("init", pixelId, u);
    },
  };
})();
