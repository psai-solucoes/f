// Endereço do Supabase e chave PÚBLICA (publishable). Não é segredo:
// ela só lê a view formularios_publicados e chama a função formulario-resposta.
// Nunca coloque aqui a chave de serviço ou qualquer token.
window.PSAI_CONFIG = {
  supabaseUrl: "https://lqxnyfloljgzoagmytuq.supabase.co",
  chavePublica: "sb_publishable_YsoI0MAcxxvTbKSmn5TZvA_bGzL444Q",
  sessaoHoras: 24,
  esperaTelefoneMs: 800,
  redirecionarEmS: 5,
  // Os números de cada ?wpp= ficam no banco (config whatsapp_atendentes). Este é só a reserva, se o banco
  // não tiver número nenhum: o WhatsApp da PSAI, o mesmo do site.
  whatsappReserva: "554788233753",
  // Agenda (Cal.com): tempo máximo para os horários abrirem, e a mensagem de quem acabou de marcar.
  esperaAgendaMs: 20000,
  textoWhatsappAgendado: "Olá! Marquei minha reunião de diagnóstico gratuito, por vídeo, com a PSAI{quando}",
  textoWhatsappReserva: "Olá! Acabei de responder a checagem da PSAI.",
  textoWhatsappReservaComNome: "Olá! Sou {nome} e acabei de responder a checagem da PSAI.",
};
