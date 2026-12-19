// Endereço do Supabase e chave PÚBLICA (publishable). Não é segredo:
// ela só lê a view formularios_publicados e chama a função formulario-resposta.
// Nunca coloque aqui a chave de serviço ou qualquer token.
window.PSAI_CONFIG = {
  supabaseUrl: "https://lqxnyfloljgzoagmytuq.supabase.co",
  chavePublica: "sb_publishable_YsoI0MAcxxvTbKSmn5TZvA_bGzL444Q",
  sessaoHoras: 24,
  esperaTelefoneMs: 800,
  redirecionarEmS: 5,
  // O WhatsApp do fim é o do sócio que ficou com o lead (banco, tabela sdrs). Este é só a reserva, se o servidor
  // não responder: o WhatsApp da PSAI, o mesmo do site.
  whatsappReserva: "554788233753",
  // Agenda (Cal.com): tempo máximo para os horários abrirem.
  esperaAgendaMs: 20000,
};
