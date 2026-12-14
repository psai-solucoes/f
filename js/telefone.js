// Normalização de telefone (seção 10.1 da especificação).
// Cópia em JavaScript de psai-backend/supabase/functions/_shared/telefone.ts.
// Mesmas regras do servidor: se mudar lá, mude aqui.
(function (global) {
  "use strict";

  /** Devolve o telefone em E.164 (+55DD9XXXXXXXX) ou null se não for um número válido. */
  function normalizarTelefone(entrada) {
    if (typeof entrada !== "string" && typeof entrada !== "number") return null;
    var bruto = String(entrada).trim();
    var d = bruto.replace(/\D/g, "");
    if (bruto.charAt(0) === "+" && d.indexOf("55") !== 0) {
      // Outro país: fica como veio.
      return d.length >= 8 && d.length <= 15 ? "+" + d : null;
    }
    // Zero de discagem antes do DDD (0 47 ...).
    if ((d.length === 11 || d.length === 12) && d.charAt(0) === "0") d = d.slice(1);
    if (d.length === 10 || d.length === 11) d = "55" + d;
    if ((d.length !== 12 && d.length !== 13) || d.indexOf("55") !== 0) return null;
    var ddd = d.slice(2, 4);
    var local = d.slice(4);
    if (!/^[1-9][1-9]$/.test(ddd)) return null;
    if (local.length === 8) {
      var p = local.charAt(0);
      if (p >= "6" && p <= "9") local = "9" + local; // celular digitado sem o 9
      else if (!(p >= "2" && p <= "5")) return null;
    } else if (local.length === 9) {
      if (local.charAt(0) !== "9") return null;
    } else {
      return null;
    }
    return "+55" + ddd + local;
  }

  /** Chave para juntar quem digitou com e sem o nono dígito. */
  function telefoneChave(e164) {
    if (!e164) return null;
    if (e164.indexOf("+55") === 0 && e164.length === 14) {
      return "+55" + e164.slice(3, 5) + e164.slice(6);
    }
    return e164;
  }

  /**
   * Máscara enquanto digita: (DD) 9XXXX-XXXX para celular, (DD) XXXX-XXXX para fixo.
   * Aceita número colado com +55, 55 ou 0 na frente. Número de outro país (+ e DDI diferente de 55) fica como veio.
   */
  function mascararTelefone(entrada) {
    var bruto = String(entrada == null ? "" : entrada);
    var t = bruto.trim();
    var d = t.replace(/\D/g, "");
    if (t.charAt(0) === "+") {
      if (d.length < 4 || d.indexOf("55") !== 0) return bruto; // ainda digitando o DDI, ou outro país
      d = d.slice(2);
    } else if (d.length > 11 && d.indexOf("55") === 0) {
      d = d.slice(2);
    }
    if (d.charAt(0) === "0") d = d.slice(1);
    d = d.slice(0, 11);
    if (!d) return "";
    if (d.length <= 2) return "(" + d;
    var ddd = d.slice(0, 2);
    var n = d.slice(2);
    if (n.length <= 4) return "(" + ddd + ") " + n;
    if (n.length <= 8) return "(" + ddd + ") " + n.slice(0, 4) + "-" + n.slice(4);
    return "(" + ddd + ") " + n.slice(0, 5) + "-" + n.slice(5);
  }

  global.PSAITelefone = {
    normalizarTelefone: normalizarTelefone,
    telefoneChave: telefoneChave,
    mascararTelefone: mascararTelefone,
  };
})(typeof window !== "undefined" ? window : globalThis);
