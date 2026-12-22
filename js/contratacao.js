// Formulário de contratação PSAI. Diferente do formulário de checagem, de propósito:
// - grava UMA vez, só no "Enviar dados" (nada de resposta parcial no servidor);
// - sem pixel, sem Meta, sem cookies de rastreio, sem UTM;
// - nada de CPF ou dado pessoal em URL, console ou evento. O link pessoal leva só o código curto.
// Enquanto PSAI_CONTRATACAO_CONFIG.previa for true, NADA sai do navegador (rascunho para aprovação).
(function () {
  "use strict";

  var C = window.PSAI_CONTRATACAO_CONFIG || { previa: true };
  var alvo = document.getElementById("formulario");
  var aviso = document.getElementById("aviso");
  var armadilha = document.getElementById("website_url");
  // Link pessoal: /f/contratacao?k7m2xq9p (código curto de 8 caracteres, o mesmo formato do briefing).
  var codigo = ((/^\?([a-hjkmnp-z2-9]{8})(?![a-z0-9_-])/i.exec(location.search) || ["", ""])[1] || "").toLowerCase();
  var CHAVE = "psai_contratacao_" + (codigo || "previa");

  function mostrarAviso(t) { aviso.textContent = t; aviso.hidden = false; alvo.hidden = true; }

  if (!C.previa && !codigo) { mostrarAviso("Este link não é válido ou já venceu. Peça um novo ao sócio da PSAI."); return; }
  if (C.previa) document.getElementById("selo-teste").hidden = false;
  // Link vencido ou trocado: avisa logo ao abrir, antes de a pessoa preencher tudo. Só o código vai junto.
  if (!C.previa) {
    fetch(C.funcao, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ acao: "carregar", codigo: codigo }),
    }).then(function (r) {
      if (r.status === 403) mostrarAviso("Este link não é válido ou já venceu. Peça um novo ao sócio da PSAI.");
    }).catch(function () { /* sem internet agora: o envio confere de novo */ });
  }

  // ---------- validações (o servidor repete todas) ----------
  function so(v) { return String(v == null ? "" : v).replace(/\D/g, ""); }
  function cpfValido(v) {
    var d = so(v);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (var t = 9; t < 11; t++) {
      var s = 0;
      for (var i = 0; i < t; i++) s += +d[i] * (t + 1 - i);
      if (((s * 10) % 11) % 10 !== +d[t]) return false;
    }
    return true;
  }
  function cnpjValido(v) {
    var d = so(v);
    if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
    function dig(n) {
      var s = 0, p = n - 7;
      for (var i = 0; i < n; i++) { s += +d[i] * p--; if (p < 2) p = 9; }
      var r = s % 11;
      return r < 2 ? 0 : 11 - r;
    }
    return dig(12) === +d[12] && dig(13) === +d[13];
  }
  var EMAIL_OK = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;
  function reg(nome, f) { Survey.FunctionFactory.Instance.register(nome, function (p) { return !p[0] || f(p[0]); }); }
  reg("cpfValido", cpfValido);
  reg("cnpjValido", cnpjValido);
  reg("cepValido", function (v) { return so(v).length === 8; });
  reg("cnaeValido", function (v) { return so(v).length === 7; });
  reg("telefoneValido", function (v) { return !!PSAITelefone.normalizarTelefone(v); });
  reg("contatoValido", function (v) { v = String(v).trim(); return EMAIL_OK.test(v) || !!PSAITelefone.normalizarTelefone(v); });

  var survey = new Survey.Model(window.PSAI_CONTRATACAO);
  survey.locale = "pt-br";
  document.title = "Dados para o contrato | PSAI";

  survey.applyTheme({
    cssVariables: {
      "--sjs-general-backcolor": "#ffffff", "--sjs-general-backcolor-dark": "#f1f3f9",
      "--sjs-general-backcolor-dim": "transparent", "--sjs-general-backcolor-dim-light": "#f4f6fb",
      "--sjs-general-backcolor-dim-dark": "#e9edf7", "--sjs-general-forecolor": "#0a0f1e",
      "--sjs-general-forecolor-light": "#5a6175", "--sjs-general-dim-forecolor": "#0a0f1e",
      "--sjs-general-dim-forecolor-light": "#5a6175", "--sjs-primary-backcolor": "#2f5bff",
      "--sjs-primary-backcolor-light": "rgba(47, 91, 255, 0.10)", "--sjs-primary-backcolor-dark": "#1f45dc",
      "--sjs-primary-forecolor": "#ffffff", "--sjs-primary-forecolor-light": "rgba(255, 255, 255, 0.7)",
      "--sjs-border-default": "#c3cada", "--sjs-border-light": "#dde1ec", "--sjs-border-inside": "#dde1ec",
      "--sjs-shadow-small": "0 0 0 1px #dde1ec", "--sjs-shadow-small-reset": "0 0 0 0 #dde1ec",
      "--sjs-shadow-inner": "inset 0 0 0 1.5px #b4bccf", "--sjs-shadow-inner-reset": "inset 0 0 0 0 #b4bccf",
      "--sjs-shadow-medium": "0 8px 24px rgba(18, 32, 92, 0.12)", "--sjs-shadow-large": "0 16px 40px rgba(18, 32, 92, 0.16)",
      "--sjs-special-red": "#c92a3f", "--sjs-special-red-light": "rgba(201, 42, 63, 0.08)",
      "--sjs-special-red-forecolor": "#ffffff",
      "--sjs-font-family": "'Inter Tight', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
      "--sjs-font-editorfont-color": "#0a0f1e", "--sjs-font-editorfont-placeholdercolor": "#6b7388",
      "--sjs-questionpanel-backcolor": "transparent", "--sjs-questionpanel-hovercolor": "#e9edf7",
      "--sjs-corner-radius": "16px",
    },
    isPanelless: true,
  });

  // ---------- progresso "2 de 6" (mesmo desenho do formulário atual) ----------
  survey.showProgressBar = false;
  var progresso = document.createElement("div");
  progresso.className = "psai-progresso";
  progresso.hidden = true;
  progresso.setAttribute("role", "progressbar");
  progresso.setAttribute("aria-valuemin", "0");
  progresso.innerHTML = '<div class="psai-progresso__trilho"><span class="psai-progresso__barra"></span></div>' +
    '<span class="psai-progresso__texto"></span>';
  alvo.parentNode.insertBefore(progresso, alvo);
  // Título da revisão (tela antes de enviar).
  var titulo = document.createElement("div");
  titulo.className = "psai-revisao";
  titulo.hidden = true;
  titulo.innerHTML = "<h2>Confira antes de enviar</h2><p>Toque em Corrigir para mudar algo. Os dados só saem quando você tocar em Enviar dados.</p>";
  alvo.parentNode.insertBefore(titulo, alvo);
  function atualizarProgresso() {
    var total = survey.visiblePages.length;
    var revisando = !!survey.isShowingPreview;
    titulo.hidden = !revisando;
    if ((survey.state !== "running" && !revisando) || total < 2) { progresso.hidden = true; return; }
    var atual = revisando ? total : Math.min(survey.currentPageNo + 1, total);
    document.body.setAttribute("data-tela", revisando ? "revisao" : String(atual));
    progresso.hidden = false;
    progresso.querySelector(".psai-progresso__barra").style.width = (revisando ? 100 : Math.round((atual / total) * 100)) + "%";
    progresso.querySelector(".psai-progresso__texto").textContent = revisando ? "Revisão" : atual + " de " + total;
    progresso.setAttribute("aria-valuemax", String(total));
    progresso.setAttribute("aria-valuenow", String(atual));
    progresso.setAttribute("aria-label", revisando ? "Revisão dos dados" : "Etapa " + atual + " de " + total);
  }
  survey.onCurrentPageChanged.add(function () { atualizarProgresso(); window.scrollTo({ top: 0, behavior: "smooth" }); });
  survey.onStarted.add(atualizarProgresso);
  survey.onShowingPreview.add(function () { setTimeout(function () { atualizarProgresso(); window.scrollTo({ top: 0 }); }, 0); });
  survey.onAfterRenderSurvey.add(atualizarProgresso);

  // ---------- máscara do WhatsApp (igual ao formulário atual) ----------
  function aplicarMascara(campo, evento) {
    var antes = campo.value;
    if (antes.trim().charAt(0) === "+" && antes.replace(/\D/g, "").indexOf("55") !== 0) return;
    var pos = campo.selectionStart;
    var noFim = pos == null || pos >= antes.length;
    var digitosAntes = pos == null ? 0 : antes.slice(0, pos).replace(/\D/g, "").length;
    var valor = antes;
    if (evento && evento.inputType === "deleteContentBackward" && campo.psaiUltimo != null &&
        antes.replace(/\D/g, "") === campo.psaiUltimo.replace(/\D/g, "") && digitosAntes > 0) {
      var d = antes.replace(/\D/g, "");
      valor = d.slice(0, digitosAntes - 1) + d.slice(digitosAntes);
      digitosAntes -= 1;
      noFim = false;
    }
    var novo = PSAITelefone.mascararTelefone(valor);
    campo.psaiUltimo = novo;
    if (novo === antes) return;
    campo.value = novo;
    var alvoPos = novo.length;
    if (!noFim) {
      var vistos = 0;
      alvoPos = novo.charAt(0) === "(" ? 1 : 0;
      for (var i = 0; i < novo.length && vistos < digitosAntes; i++) {
        if (/\d/.test(novo.charAt(i))) { vistos++; alvoPos = i + 1; }
      }
    }
    try { campo.setSelectionRange(alvoPos, alvoPos); } catch (e) { /* sem seleção */ }
  }
  var TELEFONES = { rep_whatsapp: 1, resp_whatsapp: 1 };
  survey.onAfterRenderQuestion.add(function (sender, o) {
    if (!o.htmlElement || !TELEFONES[o.question.name]) return;
    var campo = o.htmlElement.querySelector("input");
    if (!campo) return;
    campo.psaiUltimo = campo.value;
    campo.addEventListener("input", function (ev) { aplicarMascara(campo, ev); });
  });

  // ---------- progresso guardado só nesta aba (some ao fechar e ao enviar) ----------
  try {
    var guardado = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
    if (guardado && guardado.dados) {
      survey.data = guardado.dados;
      if (survey.state === "starting") survey.start();
      if (guardado.pagina > 0 && guardado.pagina < survey.visiblePages.length) survey.currentPageNo = guardado.pagina;
    }
  } catch (e) { /* aba sem armazenamento: segue sem guardar */ }
  function guardar() {
    try { sessionStorage.setItem(CHAVE, JSON.stringify({ dados: survey.data, pagina: survey.currentPageNo })); } catch (e) { /* ok */ }
  }
  survey.onValueChanged.add(guardar);
  survey.onCurrentPageChanged.add(guardar);

  // ---------- envio único ----------
  function dadosFinais() {
    var d = JSON.parse(JSON.stringify(survey.data));
    if (d.resp_mesma_pessoa === "sim") {
      d.resp_nome = d.rep_nome; d.resp_cargo = d.rep_cargo;
      d.resp_email = d.resp_email_extra || d.rep_email_govbr; d.resp_whatsapp = d.rep_whatsapp;
    }
    delete d.resp_email_extra;
    return d;
  }
  function envioId() {
    try { return crypto.randomUUID(); } catch (e) { return String(Date.now()) + Math.random().toString(16).slice(2); }
  }
  var ID = envioId();

  survey.onCompleting.add(function (sender, opcoes) {
    if (C.previa) return; // rascunho: não envia nada
    opcoes.allow = false;
    var botao = alvo.querySelector(".sd-navigation__complete-btn");
    if (botao) botao.disabled = true;
    fetch(C.funcao, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ acao: "enviar", codigo: codigo, envio_id: ID, website_url: armadilha.value || "", dados: dadosFinais() }),
    }).then(function (r) {
      if (r.status === 403) throw new Error("link");
      if (!r.ok) throw new Error("http");
      survey.onCompleting.clear();
      survey.doComplete();
    }).catch(function (e) {
      if (botao) botao.disabled = false;
      alert(e.message === "link"
        ? "Este link não é válido ou já venceu. Peça um novo ao sócio da PSAI."
        : "Não conseguimos enviar agora. Confira a internet e toque em Enviar dados de novo.");
    });
  });
  survey.onComplete.add(function () {
    try { sessionStorage.removeItem(CHAVE); } catch (e) { /* ok */ }
    progresso.hidden = true;
    titulo.hidden = true;
    window.scrollTo({ top: 0 });
  });

  alvo.hidden = false;
  survey.render(alvo);
  window.PSAI_FORM = survey; // só para os testes da prévia
})();
