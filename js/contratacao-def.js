// Perguntas do formulário de contratação (SurveyJS). Não é segredo: só textos e regras.
// Máscaras: CNPJ, CPF, CEP e CNAE pelo próprio SurveyJS; WhatsApp pela mesma máscara do formulário atual.
// Validação de CPF e CNPJ pelos dígitos (funções cpfValido e cnpjValido em contratacao.js); o servidor confere de novo.
(function () {
  "use strict";
  var PRIVACIDADE = "https://psai-solucoes.github.io/privacidade.html";
  var UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI",
    "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
  var DIAS = [];
  for (var d = 1; d <= 28; d++) DIAS.push({ value: d, text: "Dia " + d });

  function texto(name, title, extra) {
    var q = { type: "text", name: name, title: title, isRequired: true, maxLength: 120 };
    for (var k in extra) q[k] = extra[k];
    return q;
  }
  function mascara(name, title, padrao, regra, erro, extra) {
    var q = texto(name, title, {
      maskType: "pattern", maskSettings: { pattern: padrao, saveMaskedValue: true },
      inputType: "text", maxLength: 0,
      validators: [{ type: "expression", expression: regra + "({" + name + "})", text: erro }],
    });
    for (var k in extra) q[k] = extra[k];
    return q;
  }
  function email(name, title, extra) {
    return texto(name, title, Object.assign({
      inputType: "email", autocomplete: "email", placeholder: "nome@empresa.com.br",
      validators: [{ type: "email", text: "Confira o e-mail." }],
    }, extra || {}));
  }
  function whatsapp(name, title, extra) {
    return texto(name, title, Object.assign({
      inputType: "tel", maxLength: 25, autocomplete: "tel", placeholder: "(81) 99999-0000",
      description: "Com DDD.",
      validators: [{ type: "expression", expression: "telefoneValido({" + name + "})", text: "Confira o número, com DDD." }],
    }, extra || {}));
  }

  window.PSAI_CONTRATACAO = {
    title: "Dados para o contrato",
    locale: "pt-br",
    width: "640px",
    widthMode: "static",
    showTitle: false,
    showQuestionNumbers: "off",
    questionErrorLocation: "bottom",
    checkErrorsMode: "onValueChanged",
    textUpdateMode: "onTyping",
    firstPageIsStartPage: true,
    startSurveyText: "Começar",
    pageNextText: "Continuar",
    pagePrevText: "Voltar",
    previewText: "Revisar",
    editText: "Corrigir",
    completeText: "Enviar dados",
    showPreviewBeforeComplete: true,
    previewMode: "answeredQuestions",
    clearInvisibleValues: "onHidden",
    pages: [
      {
        name: "capa",
        elements: [{
          type: "html", name: "capa_texto",
          html: "<div class='psai-capa'><h1>Dados para o seu contrato</h1>" +
            "<p>Com estas respostas montamos o contrato de prestação de serviços. Ele chega depois para você assinar pelo gov.br.</p>" +
            "<p><strong>Tenha em mãos:</strong> CNPJ e endereço da empresa, CPF de quem assina e o e-mail da conta gov.br dessa pessoa.</p>" +
            "<p class='psai-capa-nota'>Seus dados ficam só com os sócios da PSAI, para o contrato e o atendimento.</p></div>",
        }],
      },
      {
        name: "empresa", title: "A empresa",
        elements: [
          texto("razao_social", "Razão social", { autocomplete: "organization", maxLength: 160, description: "Como está no cartão CNPJ." }),
          texto("nome_fantasia", "Nome fantasia", { maxLength: 120 }),
          mascara("cnpj", "CNPJ", "99.999.999/9999-99", "cnpjValido", "Confira o CNPJ.", { placeholder: "00.000.000/0000-00" }),
          texto("inscricao_municipal", "Inscrição municipal", { isRequired: false, maxLength: 30, description: "Opcional.", startWithNewLine: true }),
          mascara("cnae", "CNAE principal", "9999-9/99", "cnaeValido", "Confira o CNAE: 7 números.", {
            isRequired: false, description: "Opcional. Está no cartão CNPJ.", placeholder: "0000-0/00",
          }),
          texto("site_instagram", "Site ou Instagram da empresa", { maxLength: 160, placeholder: "empresa.com.br ou @empresa" }),
        ],
      },
      {
        name: "endereco", title: "Endereço da empresa",
        description: "O endereço que está no cartão CNPJ.",
        elements: [
          mascara("cep", "CEP", "99999-999", "cepValido", "Confira o CEP.", { placeholder: "00000-000", autocomplete: "postal-code" }),
          texto("rua", "Rua ou avenida", { maxLength: 160, autocomplete: "address-line1" }),
          texto("numero", "Número", { maxLength: 12 }),
          texto("complemento", "Complemento", { isRequired: false, maxLength: 80, description: "Opcional. Sala, andar, bloco.", startWithNewLine: false }),
          texto("bairro", "Bairro", { maxLength: 80 }),
          texto("cidade", "Cidade", { maxLength: 80, autocomplete: "address-level2" }),
          { type: "dropdown", name: "uf", title: "UF", isRequired: true, choices: UFS, placeholder: "Escolha", startWithNewLine: false, searchEnabled: true },
        ],
      },
      {
        name: "representante", title: "Quem assina o contrato",
        description: "O representante legal da empresa.",
        elements: [
          texto("rep_nome", "Nome completo", { autocomplete: "name", maxLength: 120 }),
          mascara("rep_cpf", "CPF", "999.999.999-99", "cpfValido", "Confira o CPF.", { placeholder: "000.000.000-00" }),
          texto("rep_cargo", "Cargo", { maxLength: 80, placeholder: "Ex.: sócio administrador", startWithNewLine: false }),
          texto("rep_nacionalidade", "Nacionalidade", { maxLength: 40, defaultValue: "Brasileira" }),
          {
            type: "dropdown", name: "rep_estado_civil", title: "Estado civil", description: "Opcional.", startWithNewLine: false,
            choices: ["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Separado(a)", "Viúvo(a)", "Prefiro não informar"],
            placeholder: "Escolha",
          },
          email("rep_email_govbr", "E-mail da conta gov.br que vai assinar", {
            description: "O contrato chega para assinatura neste e-mail.",
          }),
          whatsapp("rep_whatsapp", "WhatsApp"),
          {
            type: "radiogroup", name: "rep_consta_contrato_social", isRequired: true,
            title: "Esta pessoa consta no contrato social como quem pode assinar pela empresa?",
            choices: [{ value: "sim", text: "Sim" }, { value: "nao", text: "Não" }],
            colCount: 2,
          },
          texto("rep_quem_consta", "Nome de quem consta no contrato social", {
            visibleIf: "{rep_consta_contrato_social} = 'nao'", maxLength: 160,
            description: "Vamos combinar com você como fica a assinatura.",
          }),
        ],
      },
      {
        name: "responsavel", title: "Quem cuida do projeto",
        description: "A pessoa que aprova as entregas e fala com a PSAI no dia a dia.",
        elements: [
          {
            type: "radiogroup", name: "resp_mesma_pessoa", isRequired: true, title: "É a mesma pessoa que assina?",
            choices: [{ value: "sim", text: "Sim, é a mesma pessoa" }, { value: "nao", text: "Não, é outra pessoa" }],
          },
          texto("resp_nome", "Nome", { visibleIf: "{resp_mesma_pessoa} = 'nao'", maxLength: 120 }),
          texto("resp_cargo", "Cargo", { visibleIf: "{resp_mesma_pessoa} = 'nao'", maxLength: 80, startWithNewLine: false }),
          email("resp_email", "E-mail", { visibleIf: "{resp_mesma_pessoa} = 'nao'" }),
          whatsapp("resp_whatsapp", "WhatsApp", { visibleIf: "{resp_mesma_pessoa} = 'nao'" }),
          email("resp_email_extra", "E-mail para falar do projeto", {
            visibleIf: "{resp_mesma_pessoa} = 'sim'", isRequired: false,
            description: "Opcional. Só se for diferente do e-mail do gov.br.",
          }),
        ],
      },
      {
        name: "faturamento", title: "Nota fiscal e pagamento",
        elements: [
          email("nf_email", "E-mail para receber a nota fiscal"),
          texto("nf_nome_recibo", "Nome ou razão social no recibo", {
            isRequired: false, maxLength: 160, description: "Opcional. Só se for diferente da razão social.",
          }),
          {
            type: "radiogroup", name: "pagamento_forma", isRequired: true, title: "Forma de pagamento preferida",
            choices: [
              { value: "entrada_4x", text: "Entrada combinada e saldo em até 4x no cartão" },
              { value: "outra", text: "Outra forma" },
            ],
          },
          texto("pagamento_outra", "Qual forma você prefere?", {
            visibleIf: "{pagamento_forma} = 'outra'", maxLength: 120,
            description: "A PSAI confirma com você.",
          }),
          {
            type: "dropdown", name: "vencimento_dia", title: "Dia preferido para o vencimento da mensalidade",
            description: "Opcional.", choices: DIAS, placeholder: "Escolha",
          },
        ],
      },
      {
        name: "operacao", title: "Como a empresa trabalha hoje",
        description: "Para começarmos o projeto já sabendo onde mexer.",
        elements: [
          {
            type: "checkbox", name: "op_canais", isRequired: true, title: "Canais que vocês usam com clientes",
            choices: ["WhatsApp", "E-mail", "Instagram", "Facebook", "LinkedIn", "Telefone", "Chat do site"],
            showOtherItem: true, otherText: "Outro", otherPlaceholder: "Qual?", colCount: 2,
          },
          {
            type: "comment", name: "op_sistemas", isRequired: true, maxLength: 600, rows: 3, autoGrow: true,
            title: "Planilhas e sistemas em uso",
            placeholder: "Ex.: planilha de clientes no Google, sistema de gestão, CRM",
          },
          texto("op_acessos_nome", "Quem vai enviar os acessos e dados", {
            maxLength: 120, description: "O contrato prevê o envio em até 5 dias úteis.",
          }),
          texto("op_acessos_contato", "Contato dessa pessoa", {
            maxLength: 120, placeholder: "WhatsApp ou e-mail", startWithNewLine: false,
            validators: [{ type: "expression", expression: "contatoValido({op_acessos_contato})", text: "Escreva um WhatsApp com DDD ou um e-mail." }],
          }),
          {
            type: "comment", name: "op_custos_terceiros", isRequired: true, maxLength: 600, rows: 2, autoGrow: true,
            title: "Ferramentas de terceiros que a empresa já paga",
            description: "Se não paga nenhuma, escreva \"nenhuma\".",
            placeholder: "Ex.: WhatsApp Business API, sistema de e-mail",
          },
          {
            type: "comment", name: "op_observacoes", maxLength: 1000, rows: 3, autoGrow: true,
            title: "Observações", description: "Opcional. Algo que devemos saber antes do contrato.",
          },
        ],
      },
      {
        name: "aceites", title: "Para terminar",
        elements: [
          {
            type: "checkbox", name: "aceite_dados", isRequired: true, titleLocation: "hidden", title: "Dados verdadeiros",
            requiredErrorText: "Marque para enviar.",
            choices: [{ value: "sim", text: "Confirmo que os dados são verdadeiros e autorizo a PSAI a usá-los para elaborar o contrato e o atendimento." }],
          },
          {
            type: "html", name: "aceite_dados_link",
            html: "<p class='psai-aviso-dados'>Veja como cuidamos dos seus dados na <a href='" + PRIVACIDADE + "' target='_blank' rel='noopener'>política de privacidade</a>.</p>",
          },
          {
            type: "checkbox", name: "aceite_govbr", isRequired: true, titleLocation: "hidden", title: "Assinatura pelo gov.br",
            requiredErrorText: "Marque para enviar.",
            choices: [{ value: "sim", text: "Sei que o contrato será assinado eletronicamente pelo gov.br e que a conta de quem assina precisa ser prata ou ouro." }],
          },
        ],
      },
    ],
    completedHtml: "<div class='psai-fim'><h3>Recebemos seus dados.</h3><p>Em breve você receberá o contrato para assinar pelo gov.br.</p></div>",
  };
})();
