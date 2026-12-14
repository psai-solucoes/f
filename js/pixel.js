// Aviso de cookies e pixel da Meta (seção 8.1.4 e 8.2).
// - Sem Pixel ID publicado: nada aparece e nada carrega.
// - Aceitou: carrega o pixel (init + PageView) e depois relê _fbp/_fbc.
// - Recusou: sem pixel; o formulário funciona igual.
// - Lead: mesmo eventID do servidor (a Meta conta uma vez).
// - Correspondência avançada (telefone e primeiro nome) só com a caixa 2 marcada; o pixel faz o hash.
(function () {
  "use strict";

  var C = window.PSAI_CONFIG || {};
  var TEXTO = C.avisoCookies || {};
  var CHAVE = "psai_cookies"; // "aceito" | "recusado"
  var pixelId = null;
  var carregado = false;
  var aoCarregar = null;
  var ultimoMatch = null;

  function ler() {
    try { return localStorage.getItem(CHAVE); } catch (e) { return null; }
  }
  function gravar(v) {
    try { localStorage.setItem(CHAVE, v); } catch (e) { /* sem armazenamento: vale só nesta visita */ }
  }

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

  function fecharAviso(el) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function mostrarAviso() {
    var caixa = document.createElement("div");
    caixa.className = "psai-cookies";
    caixa.setAttribute("role", "dialog");
    caixa.setAttribute("aria-live", "polite");
    caixa.setAttribute("aria-label", TEXTO.titulo || "Cookies");

    var p = document.createElement("p");
    p.textContent = TEXTO.texto || "";
    caixa.appendChild(p);

    if (TEXTO.linkPolitica) {
      var a = document.createElement("a");
      a.href = TEXTO.linkPolitica;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = TEXTO.textoPolitica || "Política de privacidade";
      p.appendChild(document.createTextNode(" "));
      p.appendChild(a);
    }

    var botoes = document.createElement("div");
    botoes.className = "psai-cookies-botoes";
    var recusar = document.createElement("button");
    recusar.type = "button";
    recusar.className = "psai-cookies-recusar";
    recusar.textContent = TEXTO.recusar || "Recusar";
    var aceitar = document.createElement("button");
    aceitar.type = "button";
    aceitar.className = "psai-cookies-aceitar";
    aceitar.textContent = TEXTO.aceitar || "Aceitar";
    botoes.appendChild(recusar);
    botoes.appendChild(aceitar);
    caixa.appendChild(botoes);

    recusar.addEventListener("click", function () { gravar("recusado"); fecharAviso(caixa); });
    aceitar.addEventListener("click", function () { gravar("aceito"); fecharAviso(caixa); carregar(); });
    document.body.appendChild(caixa);
  }

  function primeiroNome(nome) {
    var p = String(nome || "").trim().toLowerCase().split(/\s+/)[0] || "";
    return /^[a-zà-öø-ÿ'’-]{2,40}$/.test(p) && p !== "teste" ? p : null;
  }

  function temCaixa2(dados) {
    var v = dados && dados.consentimento_meta;
    return v === true || v === "sim" || (Array.isArray(v) && v.indexOf("sim") >= 0);
  }

  window.PSAI_PIXEL = {
    /** Chamado quando o formulário abre. `releitura` relê os cookies na sessão. */
    iniciar: function (id, _sessao, releitura) {
      pixelId = id ? String(id).trim() : null;
      aoCarregar = releitura || null;
      if (!pixelId || !/^\d{5,20}$/.test(pixelId)) { pixelId = null; return; }
      var escolha = ler();
      if (escolha === "aceito") carregar();
      else if (escolha !== "recusado") mostrarAviso();
    },

    /** Lead do navegador com o mesmo id do servidor (uma vez por sessão; quem controla é a página). */
    lead: function (eventId) {
      if (!carregado || !eventId || !window.fbq) return;
      window.fbq("track", "Lead", {}, { eventID: String(eventId) });
    },

    /** Correspondência avançada: só com pixel aceito e caixa 2 marcada. */
    telefone: function (e164, dados) {
      if (!carregado || !e164 || !temCaixa2(dados) || !window.fbq) return;
      var ph = String(e164).replace(/\D/g, "");
      var fn = primeiroNome(dados.lead_nome);
      var chave = ph + "|" + (fn || "");
      if (chave === ultimoMatch) return;
      ultimoMatch = chave;
      var u = { ph: ph };
      if (fn) u.fn = fn;
      window.fbq("init", pixelId, u);
    },
  };
})();
