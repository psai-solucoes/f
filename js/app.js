// Página genérica de formulário PSAI (seção 8 da especificação).
// Lê o formulário publicado, desenha com o SurveyJS e grava aos poucos na função formulario-resposta.
// O pixel fica em js/pixel.js (PSAI_PIXEL); sem Pixel ID publicado, nada carrega.
(function () {
  "use strict";

  var C = window.PSAI_CONFIG;
  var FUNCAO = C.supabaseUrl + "/functions/v1/formulario-resposta";
  var VIEW = C.supabaseUrl + "/rest/v1/formularios_publicados";
  var carregouEm = Date.now();
  var params = new URLSearchParams(location.search);
  // Formulário: pela página curta (/f/checagem lê <meta name="psai-formulario">) ou pelo ?f= antigo.
  var metaForm = document.querySelector('meta[name="psai-formulario"]');
  var slug = ((metaForm && metaForm.content) || params.get("f") || "").trim().toLowerCase();
  // Link pessoal (formulário de onboarding): código curto, /f/briefing?k7m2xq9p, ou o antigo
  // ?l=<lead>.<validade>.<assinatura>. Sobra colada no fim (ponto, chave, parêntese) é ignorada. Quem confere é o servidor.
  var link = (params.get("l") || "").trim().toLowerCase();
  if (!link && /^briefing/.test(slug)) {
    link = (/^\?([a-hjkmnp-z2-9]{8})(?![a-z0-9_-])/i.exec(location.search) || ["", ""])[1].toLowerCase();
  }
  link = link.replace(/^([0-9]+[.][0-9]+[.][0-9a-f]{32})[^0-9a-z].*$/, "$1");
  var pessoal = !!link;
  // Reserva do atendente do fim, só para quando o servidor não diz quem ficou com o lead: ?wpp=1, 2, 3...
  // (números na config whatsapp_atendentes do banco). Sem wpp, ou com valor inválido, vale o 1.
  var wpp = (params.get("wpp") || "").trim();
  if (!/^[1-9][0-9]?$/.test(wpp)) wpp = "1";
  var alvo = document.getElementById("formulario");
  var aviso = document.getElementById("aviso");
  var armadilha = document.getElementById("website_url");
  var pixel = window.PSAI_PIXEL || null;

  function mostrarAviso(texto) {
    aviso.textContent = texto;
    aviso.hidden = false;
    alvo.hidden = true;
  }

  // ---------- armazenamento local (com reserva em memória) ----------
  var memoria = {};
  var guardar = {
    ler: function (k) {
      try { return localStorage.getItem(k); } catch (e) { return memoria[k] || null; }
    },
    gravar: function (k, v) {
      try { localStorage.setItem(k, v); } catch (e) { memoria[k] = v; }
    },
  };

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    var h = Array.prototype.map.call(b, function (x) { return (x + 0x100).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  function cookie(nome) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + nome + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }

  // ---------- rastreio (8.1.3), capturado uma vez por sessão ----------
  var CAMPOS_URL = ["o", "campaign_id", "adset_id", "ad_id", "placement", "fbclid", "gclid"];
  var UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id"];

  function capturarRastreio() {
    var r = { url_chegada: location.href, referrer: document.referrer || null, utms: {} };
    UTMS.forEach(function (k) { var v = params.get(k); if (v) r.utms[k] = v; });
    CAMPOS_URL.forEach(function (k) { var v = params.get(k); if (v) r[k] = v; });
    r.fbc = cookie("_fbc");
    r.fbp = cookie("_fbp");
    r.user_agent = navigator.userAgent;
    r.idioma = navigator.language || null;
    r.chegou_em_ms = Date.now();
    return r;
  }

  /** Relê _fbp/_fbc (o pixel pode tê-los criado depois). Se mudaram, o rastreio vai de novo. */
  function atualizarCookies(s) {
    var fbc = cookie("_fbc"), fbp = cookie("_fbp");
    if ((fbc && fbc !== s.rastreio.fbc) || (fbp && fbp !== s.rastreio.fbp)) {
      if (fbc) s.rastreio.fbc = fbc;
      if (fbp) s.rastreio.fbp = fbp;
      s.rastreioEnviado = false;
    }
  }

  // ---------- sessão (8.1.2) ----------
  var CHAVE = "psai_f_" + slug + (pessoal ? "_" + link.slice(-12) : "");
  function lerSessao() {
    try {
      var s = JSON.parse(guardar.ler(CHAVE));
      if (s && s.id && !s.concluido && Date.now() - s.criadoEm < C.sessaoHoras * 3600e3) return s;
    } catch (e) { /* sessão corrompida: começa outra */ }
    return null;
  }
  function novaSessao() {
    return {
      id: uuid(), criadoEm: Date.now(), dados: {}, pagina: 0, rastreio: capturarRastreio(),
      rastreioEnviado: false, eventoLead: null, concluido: false, ultimoEnvio: null,
    };
  }
  function salvar(s) { guardar.gravar(CHAVE, JSON.stringify(s)); }
  // Resposta final ainda sem confirmação do servidor: se a página fechar antes, a próxima abertura reenvia.
  var PENDENTE = CHAVE + "_envio";

  // ---------- início ----------
  var LINK_INVALIDO = "Este link não é válido ou já venceu. Peça um novo ao sócio da PSAI.";
  if (params.get("previa")) {
    mostrarAviso("Este link ainda não está disponível.");
    return;
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    mostrarAviso("Não encontramos este formulário.");
    return;
  }
  if (pessoal && !/^(?:[a-hjkmnp-z2-9]{8}|[0-9]{1,18}[.][0-9]{9,11}[.][0-9a-f]{32})$/.test(link)) {
    mostrarAviso(LINK_INVALIDO);
    return;
  }

  Survey.FunctionFactory.Instance.register("telefoneValido", function (p) {
    return !!PSAITelefone.normalizarTelefone(p[0]);
  });

  if (pessoal) {
    // Formulário pessoal: sem pixel e sem evento de anúncio; a definição só vem com link válido.
    fetch(FUNCAO, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ acao: "carregar", slug: slug, link: link }),
    })
      .then(function (r) {
        if (r.status === 403) return { negado: true };
        if (!r.ok) throw new Error("http " + r.status);
        return r.json();
      })
      .then(function (j) {
        if (j.negado || !j.definicao) { mostrarAviso(LINK_INVALIDO); return; }
        iniciar({ definicao: j.definicao, versao_id: null, teste: j.teste === true, meta_pixel_id: null });
      })
      .catch(function () {
        mostrarAviso("Não foi possível abrir o formulário agora. Tente de novo em alguns minutos.");
      });
  } else {
    var url = VIEW + "?select=*&slug=eq." + encodeURIComponent(slug);
    fetch(url, { headers: { apikey: C.chavePublica, Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (linhas) {
        if (!linhas || !linhas.length || !linhas[0].definicao) {
          mostrarAviso("Não encontramos este formulário. Ele pode ter sido encerrado.");
          return;
        }
        iniciar(linhas[0]);
      })
      .catch(function () {
        mostrarAviso("Não foi possível abrir o formulário agora. Tente de novo em alguns minutos.");
      });
  }

  function iniciar(pub) {
    var def = JSON.parse(JSON.stringify(pub.definicao));
    var psai = def.psai || {};
    delete def.psai;
    if (def.title) document.title = def.title + " | PSAI";
    if (pub.teste) document.getElementById("selo-teste").hidden = false;

    var s = lerSessao() || novaSessao();
    atualizarCookies(s);
    salvar(s);
    if (!pessoal && pixel && pixel.iniciar) {
      pixel.iniciar(pub.meta_pixel_id, s, function () { atualizarCookies(s); salvar(s); });
    }

    var survey = new Survey.Model(def);
    // Palavra-chave em destaque: no texto da definição, ==assim== vira <span class="psai-destaque">assim</span>.
    // Só mexe em texto que tem a marca; o resto continua texto puro, com HTML escapado.
    survey.onTextMarkdown.add(function (sender, o) {
      var t = String(o.text || "");
      if (t.indexOf("==") < 0) return;
      var esc = t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      o.html = esc.replace(/==([^=]+)==/g, '<span class="psai-destaque">$1</span>');
    });
    survey.locale = "pt-br";

    // Campo tel não atualiza enquanto digita (no SurveyJS o "onTyping" só vale para texto comum):
    // sem isto, o WhatsApp só entra nos dados quando a pessoa sai do campo, e quem fecha a página
    // logo depois de digitar se perde. Enquanto digita, entra só número completo (celular com o 9,
    // ou fixo): "(83) 99812-345" já seria válido pela regra do celular sem 9, mas é outro número.
    // Número incompleto não entra, e assim não aparece aviso de erro no meio da digitação.
    var campoTelefone = null;
    function telefoneCompleto(v) {
      if (!PSAITelefone.normalizarTelefone(v)) return false;
      var bruto = String(v).trim();
      var d = bruto.replace(/\D/g, "");
      if (bruto.charAt(0) === "+") {
        if (d.indexOf("55") !== 0) return false; // outro país: entra ao sair do campo
        d = d.slice(2);
      } else if (d.length >= 12 && d.indexOf("55") === 0) {
        d = d.slice(2);
      }
      if (d.charAt(0) === "0") d = d.slice(1);
      var local = d.slice(2);
      return local.length === 9 || (local.length === 8 && "2345".indexOf(local.charAt(0)) >= 0);
    }
    // Máscara do WhatsApp: formata enquanto digita e mantém o cursor no lugar.
    // Apagar só a pontuação ("-", ")") apaga o dígito antes dela, senão a máscara a devolveria.
    function aplicarMascara(campo, evento) {
      var antes = campo.value;
      if (antes.trim().charAt(0) === "+" && antes.replace(/\D/g, "").indexOf("55") !== 0) return; // outro país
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
      try { campo.setSelectionRange(alvoPos, alvoPos); } catch (e) { /* campo sem seleção */ }
    }

    // E-mail: o SurveyJS também só grava ao sair do campo; enquanto digita, entra o e-mail que já parece completo.
    var EMAIL_OK = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;
    var campoEmail = null;

    survey.onAfterRenderQuestion.add(function (sender, o) {
      if (!o.htmlElement) return;
      var campo = o.htmlElement.querySelector("input");
      if (!campo) return;
      // Nome de campo padrão: o preenchimento automático do celular e do navegador do Instagram/Facebook
      // reconhece nome, telefone e e-mail por ele e pelo autocomplete da definição.
      var PADRAO = { lead_nome: "name", lead_whatsapp: "tel", lead_email: "email" };
      if (PADRAO[o.question.name]) {
        campo.name = PADRAO[o.question.name];
        if (!campo.getAttribute("autocomplete")) campo.setAttribute("autocomplete", PADRAO[o.question.name]);
      }
      if (o.question.name === "lead_whatsapp") {
        campoTelefone = campo;
        campo.psaiUltimo = campo.value;
        campo.addEventListener("input", function (ev) {
          aplicarMascara(campo, ev);
          if (telefoneCompleto(campo.value) && campo.value !== o.question.value) o.question.value = campo.value;
        });
      } else if (o.question.name === "lead_email") {
        campoEmail = campo;
        campo.addEventListener("input", function () {
          var v = campo.value.trim();
          if (EMAIL_OK.test(v) && v !== o.question.value) o.question.value = v;
        });
      }
    });
    // Tema claro com as cores do site PSAI; o acabamento fino fica em css/psai.css.
    survey.applyTheme({
      cssVariables: {
        "--sjs-general-backcolor": "#ffffff",
        "--sjs-general-backcolor-dark": "#f1f3f9",
        "--sjs-general-backcolor-dim": "transparent",
        "--sjs-general-backcolor-dim-light": "#f4f6fb",
        "--sjs-general-backcolor-dim-dark": "#e9edf7",
        "--sjs-general-forecolor": "#0a0f1e",
        "--sjs-general-forecolor-light": "#5a6175",
        "--sjs-general-dim-forecolor": "#0a0f1e",
        "--sjs-general-dim-forecolor-light": "#5a6175",
        "--sjs-primary-backcolor": "#2f5bff",
        "--sjs-primary-backcolor-light": "rgba(47, 91, 255, 0.10)",
        "--sjs-primary-backcolor-dark": "#1f45dc",
        "--sjs-primary-forecolor": "#ffffff",
        "--sjs-primary-forecolor-light": "rgba(255, 255, 255, 0.7)",
        "--sjs-border-default": "#c3cada",
        "--sjs-border-light": "#dde1ec",
        "--sjs-border-inside": "#dde1ec",
        "--sjs-shadow-small": "0 0 0 1px #dde1ec",
        "--sjs-shadow-small-reset": "0 0 0 0 #dde1ec",
        "--sjs-shadow-inner": "inset 0 0 0 1.5px #b4bccf",
        "--sjs-shadow-inner-reset": "inset 0 0 0 0 #b4bccf",
        "--sjs-shadow-medium": "0 8px 24px rgba(18, 32, 92, 0.12)",
        "--sjs-shadow-large": "0 16px 40px rgba(18, 32, 92, 0.16)",
        "--sjs-special-red": "#c92a3f",
        "--sjs-special-red-light": "rgba(201, 42, 63, 0.08)",
        "--sjs-special-red-forecolor": "#ffffff",
        "--sjs-font-family": "'Inter Tight', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
        "--sjs-font-editorfont-color": "#0a0f1e",
        "--sjs-font-editorfont-placeholdercolor": "#6b7388",
        "--sjs-questionpanel-backcolor": "transparent",
        "--sjs-questionpanel-hovercolor": "#e9edf7",
        "--sjs-corner-radius": "16px",
      },
      isPanelless: true,
    });

    // Progresso próprio no topo do cartão ("2 de 5"); o do SurveyJS fica desligado.
    survey.showProgressBar = false;
    var progresso = document.createElement("div");
    progresso.className = "psai-progresso";
    progresso.hidden = true;
    progresso.setAttribute("role", "progressbar");
    progresso.setAttribute("aria-valuemin", "0");
    progresso.innerHTML = '<div class="psai-progresso__trilho"><span class="psai-progresso__barra"></span></div>' +
      '<span class="psai-progresso__texto"></span>';
    alvo.parentNode.insertBefore(progresso, alvo);
    function atualizarProgresso() {
      var total = survey.visiblePages.length;
      if (survey.state !== "running" || total < 2) { progresso.hidden = true; return; }
      var atual = Math.min(survey.currentPageNo + 1, total);
      document.body.setAttribute("data-tela", String(atual));
      progresso.hidden = false;
      progresso.querySelector(".psai-progresso__barra").style.width = Math.round((atual / total) * 100) + "%";
      progresso.querySelector(".psai-progresso__texto").textContent = atual + " de " + total;
      progresso.setAttribute("aria-valuemax", String(total));
      progresso.setAttribute("aria-valuenow", String(atual));
      progresso.setAttribute("aria-label", "Etapa " + atual + " de " + total);
    }

    if (s.dados && Object.keys(s.dados).length) {
      survey.data = s.dados;
      // Com capa (firstPageIsStartPage), quem já passou dela volta direto às perguntas.
      if (survey.state === "starting") survey.start();
      if (s.pagina > 0 && s.pagina < survey.visiblePages.length) survey.currentPageNo = s.pagina;
    }
    // Vai junto das respostas (pergunta oculta "wpp"): registra para qual atendente a pessoa foi mandada.
    survey.setValue("wpp", wpp);

    // ---------- envio (8.2) ----------
    var fila = Promise.resolve();
    var esperaTel = null;
    var ultimoTel = null;
    var esperaContato = null;
    var CONTATO = {
      lead_nome: "digitando", lead_empresa: "digitando", lead_email: "digitando",
      consentimento_contato: "ja",
    };

    function corpo(concluido) {
      atualizarCookies(s);
      var c = {
        slug: slug, sessao_id: s.id, versao_id: pub.versao_id,
        // Tela alcançada: 0 = capa (antes de "Começar"); 1 em diante = telas de perguntas.
        pagina: survey.state === "starting" ? 0 : survey.currentPageNo + 1, dados: survey.data, concluido: !!concluido,
        website_url: armadilha.value || "", ms_desde_inicio: Date.now() - carregouEm,
        previa: null, onboarding: null,
      };
      if (pessoal) c.link = link;
      if (!s.rastreioEnviado) c.rastreio = s.rastreio;
      return c;
    }
    function assinatura(c) { return JSON.stringify([c.pagina, c.dados, c.concluido]); }

    function postar(c, tentativas) {
      return fetch(FUNCAO, {
        method: "POST", keepalive: true,
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(c),
      }).then(function (r) {
        if (r.status >= 500 && tentativas > 1) throw new Error("http " + r.status);
        return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; });
      }).catch(function (e) {
        if (tentativas <= 1) throw e;
        return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return postar(c, tentativas - 1); });
      });
    }

    function recebida(r) { return !!r && (r.ok || r._status === 429 || r._status === 400); }

    function reenviarPendente() {
      var c = null;
      try { c = JSON.parse(guardar.ler(PENDENTE)); } catch (e) { c = null; }
      if (!c || c.sessao_id === s.id) return;
      postar(c, 2).then(function (r) { if (recebida(r)) guardar.gravar(PENDENTE, ""); }, function () { /* fica para a próxima */ });
    }

    function enviar(concluido) {
      var c = corpo(concluido);
      var a = assinatura(c);
      if (!concluido && a === s.ultimoEnvio && !c.rastreio) return fila;
      var p = fila.then(function () { return postar(c, concluido ? 4 : 2); }).then(function (r) {
        if (r && r.ok) {
          s.ultimoEnvio = a;
          if (c.rastreio) s.rastreioEnviado = true;
          if (r.evento_lead && !s.eventoLead) {
            s.eventoLead = r.evento_lead;
            if (pixel && pixel.lead) pixel.lead(r.evento_lead); // uma vez por sessão
          }
          // Eventos de campanha, com o mesmo id do servidor (a Meta conta uma vez): parcial + completo e só completo.
          if (r.evento_parcial_completo && !s.eventoParcialCompleto) {
            s.eventoParcialCompleto = r.evento_parcial_completo;
            if (pixel && pixel.evento) pixel.evento("PartialAndComplete", r.evento_parcial_completo);
          }
          if (r.evento_completo && !s.eventoCompleto) {
            s.eventoCompleto = r.evento_completo;
            if (pixel && pixel.evento) pixel.evento("Complete", r.evento_completo);
          }
          salvar(s);
        }
        return r;
      });
      fila = p.catch(function () { return null; });
      return p;
    }

    survey.onValueChanged.add(function (sender, o) {
      s.dados = sender.data;
      salvar(s);
      if (o.name === "lead_whatsapp") {
        clearTimeout(esperaTel);
        var e164 = PSAITelefone.normalizarTelefone(o.value);
        if (e164 && e164 !== ultimoTel) {
          esperaTel = setTimeout(function () {
            ultimoTel = e164;
            if (pixel && pixel.telefone) pixel.telefone(e164, sender.data);
            enviar(false);
          }, C.esperaTelefoneMs);
        }
      }
      // O nome pode vir depois do telefone: refaz a correspondência avançada.
      if (o.name === "lead_nome") {
        var tel = PSAITelefone.normalizarTelefone(sender.data.lead_whatsapp);
        if (tel && pixel && pixel.telefone) pixel.telefone(tel, sender.data);
      }
      // Contato vai ao banco assim que muda, não só ao avançar: quem fecha na tela de contato não se perde.
      // Autorização vai na hora; texto espera a pessoa parar de digitar.
      if (CONTATO[o.name]) {
        clearTimeout(esperaContato);
        esperaContato = setTimeout(function () { enviar(false); }, CONTATO[o.name] === "ja" ? 0 : C.esperaTelefoneMs);
      }
    });

    survey.onCurrentPageChanged.add(function (sender) {
      atualizarProgresso();
      s.pagina = sender.currentPageNo;
      s.dados = sender.data;
      salvar(s);
      enviar(false);
    });

    // "Começar" na capa não dispara onCurrentPageChanged: registra a chegada à primeira tela aqui.
    survey.onStarted.add(function (sender) {
      atualizarProgresso();
      s.pagina = sender.currentPageNo;
      s.dados = sender.data;
      salvar(s);
      enviar(false);
    });

    survey.onComplete.add(function (sender) {
      atualizarProgresso();
      clearTimeout(esperaTel);
      s.dados = sender.data;
      // Terminou: recarregar a página começa um formulário novo, mesmo se o envio ainda não voltou.
      s.concluido = true;
      salvar(s);
      guardar.gravar(PENDENTE, JSON.stringify(corpo(true)));
      enviar(true).then(function (r) {
        if (recebida(r)) guardar.gravar(PENDENTE, "");
        fim(r || {});
      }, function () { fim({}); });
    });

    // Ao sair da página (8.2): manda o que ainda não foi. Escuta pagehide também, porque navegadores
    // dentro de apps (Instagram, Facebook) e o Safari nem sempre avisam pelo visibilitychange.
    // Se o sendBeacon recusar, tenta fetch com keepalive, que também sobrevive ao fechamento.
    var ultimaSaida = null;
    function enviarAoSair() {
      if (s.concluido || survey.state === "completed") return;
      // Saindo, o que está digitado é final: número válido entra mesmo sem a pessoa ter saído do campo.
      var tel = alvo.querySelector('[data-name="lead_whatsapp"] input') || campoTelefone;
      if (tel && PSAITelefone.normalizarTelefone(tel.value) && tel.value !== survey.getValue("lead_whatsapp")) {
        survey.setValue("lead_whatsapp", tel.value);
      }
      var email = alvo.querySelector('[data-name="lead_email"] input') || campoEmail;
      var emailDigitado = email ? email.value.trim() : "";
      if (EMAIL_OK.test(emailDigitado) && emailDigitado !== survey.getValue("lead_email")) {
        survey.setValue("lead_email", emailDigitado);
      }
      var c = corpo(false);
      var a = assinatura(c);
      if (a === s.ultimoEnvio || a === ultimaSaida) return;
      ultimaSaida = a;
      var texto = JSON.stringify(c);
      var foi = false;
      try {
        foi = !!navigator.sendBeacon &&
          navigator.sendBeacon(FUNCAO, new Blob([texto], { type: "text/plain;charset=UTF-8" }));
      } catch (e) { foi = false; }
      if (!foi) {
        try {
          fetch(FUNCAO, { method: "POST", keepalive: true, headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: texto })
            .catch(function () { /* sem envio */ });
        } catch (e) { /* sem envio */ }
      }
    }
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") enviarAoSair();
      else ultimaSaida = null; // voltou para a aba: a próxima saída manda de novo o que mudou
    });
    window.addEventListener("pagehide", enviarAoSair);

    // ---------- fim (8.3) ----------
    // Fim com WhatsApp: o número e o nome são os do sócio que ficou com o lead (r.atendente, do servidor).
    // Sem resposta do servidor, vale o número do ?wpp= ou o 1 (config whatsapp_atendentes) e, por último, o do config.js;
    // nesse caso a mensagem sai sem nome de sócio, para não chamar a pessoa errada.
    function soNumero(v) {
      var n = String(v == null ? "" : v).replace(/\D/g, "");
      return n.length >= 10 && n.length <= 15 ? n : null;
    }
    function atendente(r) {
      var a = (r && r.atendente) || {}, numero = soNumero(a.whatsapp);
      if (numero) return { numero: numero, nome: String(a.nome || "").trim() };
      var mapa = pub.whatsapp_atendentes && typeof pub.whatsapp_atendentes === "object" ? pub.whatsapp_atendentes : {};
      return { numero: soNumero(mapa[wpp]) || soNumero(mapa["1"]) || soNumero(C.whatsappReserva), nome: "" };
    }
    /** Mensagem pronta, na voz do lead. O que faltar (sócio, nome, empresa, horário) some sem deixar buraco. */
    function linkWhatsApp(r, marcou, quando) {
      var a = atendente(r);
      if (!a.numero) return null;
      var limpo = function (campo) { return String(survey.getValue(campo) || "").replace(/\s+/g, " ").trim().slice(0, 80); };
      var nome = limpo("lead_nome"), empresa = limpo("lead_empresa");
      var eu = nome ? " Sou " + nome + (empresa ? ", da " + empresa : "") + "." : empresa ? " Sou da " + empresa + "." : "";
      var texto = "Oi" + (a.nome ? ", " + a.nome : "") + "!" + eu + (marcou
        ? " Acabei de agendar o diagnóstico " + (a.nome ? "com você " : "") + "pelo formulário da PSAI" + (quando ? " (" + quando + ")" : "") +
          ". Passando para confirmar e já deixar meu contato por aqui."
        : " Acabei de responder o formulário da PSAI e quero marcar o diagnóstico. Quais horários você tem?");
      return "https://wa.me/" + a.numero + "?text=" + encodeURIComponent(texto);
    }

    function botao(texto, href) {
      var a = document.createElement("a");
      a.href = href;
      a.rel = "noopener";
      a.className = "psai-botao";
      a.textContent = texto;
      return a;
    }

    /** Conta alguns segundos e abre o destino. O aviso diz o que vai acontecer. */
    function abrirEm(destino, lugar, aviso) {
      var p = document.createElement("p");
      p.className = "psai-contagem";
      p.setAttribute("role", "status");
      lugar.appendChild(p);
      var falta = C.redirecionarEmS;
      (function contar() {
        if (falta <= 0) { p.textContent = aviso + "…"; location.href = destino; return; }
        p.textContent = aviso + " em " + falta + " s…";
        falta -= 1;
        setTimeout(contar, 1000);
      })();
    }

    // ---------- marcar o diagnóstico (Cal.com, dentro da página) ----------
    // O link vem do banco (config agenda_link, na view). Sem link, o fim é só o WhatsApp.
    // Para o Cal.com vão nome e e-mail (já preenchidos) e o id da sessão, que liga a reserva ao lead no servidor.
    // Quem vai atender pode ter agenda própria (horários a mais): nesse caso o servidor devolve o link dela em r.agenda_link.
    function linkAgendaValido(v) { return /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/i.test(v || "") ? v : null; }
    var agendaLink = linkAgendaValido(pub.agenda_link);

    function quandoPorExtenso(iso) {
      var d = new Date(iso || "");
      if (isNaN(d.getTime())) return "";
      var f = function (o) { o.timeZone = "America/Sao_Paulo"; return new Intl.DateTimeFormat("pt-BR", o).format(d); };
      return f({ weekday: "long" }) + ", " + f({ day: "2-digit", month: "2-digit" }) + ", às " +
        f({ hour: "2-digit", minute: "2-digit" });
    }

    /** "segunda, 21/12 às 9h", para a mensagem do WhatsApp. */
    function quandoCurto(iso) {
      var m = /^([^,]+), ([^,]+), às 0?(\d+):(\d+)$/.exec(quandoPorExtenso(iso));
      return m ? m[1].replace("-feira", "") + ", " + m[2] + " às " + m[3] + "h" + (m[4] === "00" ? "" : m[4]) : "";
    }

    function marcado(r, inicio) {
      var quando = quandoPorExtenso(inicio);
      var destino = linkWhatsApp(r, true, quandoCurto(inicio));
      var caixa = alvo.querySelector(".psai-fim");
      if (!caixa) { if (destino) location.href = destino; return; }
      document.body.classList.remove("psai-com-agenda");
      caixa.textContent = "";
      var h = document.createElement("h3");
      h.textContent = "Reunião marcada!";
      var p = document.createElement("p");
      p.textContent = "Sua reunião de diagnóstico" + (quando ? " ficou para " + quando + " (horário de Brasília)," : " será") +
        " por vídeo, no Google Meet. O link da reunião vai para o seu e-mail.";
      caixa.appendChild(h);
      caixa.appendChild(p);
      window.scrollTo(0, 0);
      if (!destino) return;
      abrirEm(destino, caixa, "Redirecionando para o WhatsApp");
    }

    // Pergunta opcional, acima do calendário: mede quantos diagnósticos cada formato de vídeo traz.
    // Só para quem não veio de anúncio nem de link marcado por vídeo (desses a origem já se sabe). Nunca trava a agenda.
    // Os códigos são os do banco (catalogos, tipo o_que_trouxe).
    var TROUXE = [["tela-dividida", "Vídeo com a tela dividida"], ["react", "Vídeo reagindo a outro vídeo"],
      ["novelinha", "Vídeo com uma cena encenada"], ["comparativo", "Vídeo comparando agente e pessoa"],
      ["narrado", "Vídeo narrado, com cenas da rotina"], ["trend", "Vídeo curto com texto na tela"],
      ["conversa", "Vídeo de conversa, com perguntas"], ["lista", "Vídeo de lista (top 3, top 5)"],
      ["video", "Um vídeo, não lembro qual"], ["indicacao", "Indicação de alguém"], ["linkedin", "LinkedIn"], ["outro", "Outro"]];
    function perguntaTrouxe() {
      var o = s.rastreio || {}, u = o.utms || {};
      if (o.campaign_id || o.adset_id || o.ad_id || /^ig-video-/.test(o.o || "") || /paid|cpc|ads/i.test(u.utm_medium || "")) return null;
      var rotulo = document.createElement("label");
      rotulo.className = "psai-trouxe";
      rotulo.textContent = "O que te trouxe aqui? (opcional)";
      var lista = document.createElement("select");
      [["", "Escolha uma opção"]].concat(TROUXE).forEach(function (x) {
        var op = document.createElement("option");
        op.value = x[0];
        op.textContent = x[1];
        lista.appendChild(op);
      });
      lista.addEventListener("change", function () {
        if (!lista.value) return;
        postar({ acao: "trouxe", slug: slug, sessao_id: s.id, codigo: lista.value }, 2).catch(function () { /* opcional */ });
      });
      rotulo.appendChild(lista);
      return rotulo;
    }

    function abrirAgenda(r, lugar, destino) {
      var caixa = document.createElement("div");
      caixa.className = "psai-agenda";
      var espera = document.createElement("p");
      espera.className = "psai-contagem";
      espera.setAttribute("role", "status");
      espera.textContent = "Abrindo os horários…";
      var quadro = document.createElement("div");
      quadro.id = "psai-agenda-quadro";
      var trouxe = perguntaTrouxe();
      if (trouxe) caixa.appendChild(trouxe);
      caixa.appendChild(espera);
      caixa.appendChild(quadro);
      lugar.appendChild(caixa);
      document.body.classList.add("psai-com-agenda");
      var acabou = false;
      function falhou() {
        if (acabou) return;
        acabou = true;
        // Sem calendário, o WhatsApp é a única saída: só aqui o botão aparece.
        document.body.classList.remove("psai-com-agenda");
        caixa.remove();
        var h = alvo.querySelector(".psai-fim > h3");
        var p = alvo.querySelector(".psai-fim > p");
        if (h) h.textContent = "Recebemos suas respostas";
        if (p) p.textContent = "Os horários não abriram agora. Chame no WhatsApp que um sócio da PSAI marca a reunião com você.";
        if (destino) lugar.appendChild(botao("Marcar pelo WhatsApp", destino));
      }
      var limite = setTimeout(falhou, C.esperaAgendaMs);
      window.PSAI_AGENDA.abrir({
        link: linkAgendaValido(r.agenda_link) || agendaLink,
        onde: quadro,
        nome: String(survey.getValue("lead_nome") || "").trim(),
        email: String(survey.getValue("lead_email") || "").trim(),
        sessao: s.id,
        pronta: function () { clearTimeout(limite); if (!acabou) espera.remove(); },
        falhou: function () { clearTimeout(limite); falhou(); },
        marcou: function (inicio) {
          clearTimeout(limite);
          if (acabou) return;
          acabou = true;
          marcado(r, inicio);
        },
      });
    }

    function fim(r) {
      var destino = null;
      if (psai.fim === "whatsapp_socio") destino = linkWhatsApp(r, false);
      else if (r.fim_url && /^https:\/\//.test(r.fim_url)) destino = r.fim_url;
      var comAgenda = psai.fim === "whatsapp_socio" && agendaLink && window.PSAI_AGENDA;
      var tentativas = 0;
      (function procurar() {
        var lugar = alvo.querySelector("#psai-wa");
        if (!lugar) {
          if (++tentativas < 20) setTimeout(procurar, 100);
          return; // fim sem botão (por exemplo, fora do perfil): não redireciona
        }
        if (comAgenda) {
          // Direto para o calendário: marcar a reunião é o único passo que falta.
          abrirAgenda(r, lugar, destino);
          return;
        }
        if (!destino) return;
        lugar.appendChild(botao(/^https:\/\/wa\.me\//.test(destino) ? "Falar com a PSAI no WhatsApp" : "Continuar", destino));
        abrirEm(destino, lugar, "Abrindo");
      })();
    }

    alvo.hidden = false;
    survey.render(alvo);
    atualizarProgresso();
    // Registra a visita já na abertura (capa ou tela retomada), para medir onde cada visita para.
    reenviarPendente();
    enviar(false);
  }
})();
