// Endereço do Supabase e chave PÚBLICA (publishable). Não é segredo:
// ela só lê a view formularios_publicados e chama a função formulario-resposta.
// Nunca coloque aqui a chave de serviço ou qualquer token.
window.PSAI_CONFIG = {
  supabaseUrl: "https://lqxnyfloljgzoagmytuq.supabase.co",
  chavePublica: "sb_publishable_YsoI0MAcxxvTbKSmn5TZvA_bGzL444Q",
  sessaoHoras: 24,
  esperaTelefoneMs: 800,
  redirecionarEmS: 5,
  // Só aparece quando houver Pixel ID publicado.
  avisoCookies: {
    titulo: "Cookies",
    texto: "Usamos cookies de medição para saber quais anúncios trazem visitas e melhorar o que mostramos. Você pode recusar: o formulário funciona do mesmo jeito.",
    aceitar: "Aceitar",
    recusar: "Recusar",
    linkPolitica: "", // [DECISÃO] link da política de privacidade, quando existir
    textoPolitica: "Política de privacidade",
  },
};
