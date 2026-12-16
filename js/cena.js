// Degraus da marca ao lado do formulário: a bolinha sobe conforme a pessoa avança.
// Só enfeite: lê a tela atual do progresso e não toca em respostas, envio ou pixel. Se falhar, o formulário segue igual.
(function () {
  "use strict";
  // Centro da bolinha em cada degrau, em % da imagem.
  var LUGAR = [[31.8, 45.69], [52.34, 28.47], [73.39, 11.26]];
  var calmo = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var cena = document.createElement("div");
  cena.className = "psai-cena";
  cena.setAttribute("aria-hidden", "true");
  var palco = document.createElement("div");
  palco.className = "psai-cena__palco";
  cena.appendChild(palco);
  function imagem(classe, arquivo) {
    var i = document.createElement("img");
    i.className = classe;
    i.alt = "";
    i.decoding = "async";
    i.src = "img/" + arquivo;
    palco.appendChild(i);
    return i;
  }
  var degraus = [1, 2, 3].map(function (n) { return imagem("psai-cena__degrau", "degrau-" + n + ".webp"); });
  var bola = imagem("psai-cena__bola", "bolinha.webp");
  document.body.insertBefore(cena, document.querySelector(".psai-cartao"));

  var onde = -1, telaAntes = "";
  function poe(n) {
    bola.style.left = LUGAR[n][0] + "%";
    bola.style.top = LUGAR[n][1] + "%";
    degraus.forEach(function (d, i) { d.classList.toggle("psai-aceso", i === n); });
  }
  function pula(de, para) {
    if (calmo || !bola.animate || document.body.classList.contains("psai-com-agenda")) return;
    var a = LUGAR[de], b = LUGAR[para], topo = Math.min(a[1], b[1]) - (de === para ? 9 : 10);
    var sobe = "cubic-bezier(.2,.7,.4,1)", desce = "cubic-bezier(.55,0,.8,.4)";
    bola.animate([
      { left: a[0] + "%", top: a[1] + "%", easing: sobe },
      { left: (a[0] + b[0]) / 2 + "%", top: Math.max(topo, 6) + "%", offset: 0.46, easing: desce },
      { left: b[0] + "%", top: b[1] + 3.4 + "%", offset: 0.78, easing: sobe },
      { left: b[0] + "%", top: b[1] + "%" },
    ], { duration: 760 });
  }
  function acompanha() {
    var b = document.querySelector(".psai-progresso");
    var fim = document.querySelector("#formulario .sd-completedpage");
    var tela = 0, total = 1;
    if (b && !b.hidden) { tela = +b.getAttribute("aria-valuenow"); total = +b.getAttribute("aria-valuemax"); }
    // Primeira tela no degrau de baixo, última no do meio; o de cima é de quem termina.
    var n = fim ? 2 : tela > 1 && tela > total / 2 ? 1 : 0;
    var chave = fim ? "fim" : String(tela);
    if (chave === telaAntes) return;
    var primeira = onde < 0, antes = onde;
    telaAntes = chave;
    onde = n;
    poe(n);
    if (!primeira) pula(antes, n);
  }
  acompanha();
  new MutationObserver(acompanha).observe(document.querySelector(".psai-cartao"), {
    childList: true, subtree: true, attributes: true, attributeFilter: ["aria-valuenow", "hidden"],
  });
})();
