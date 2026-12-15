import { caminhoConversa } from "@/lib/conversas";

/** O que o aviso precisa ter para saber aonde levar. */
export type AvisoComDestino = {
  tipo: string;
  anuncio_id: string | null;
  ator_id: string | null;
  recado_id: string | null;
  /** o link do comunicado da equipe (só caminho do site); os outros avisos não têm */
  link?: string | null;
};

/**
 * Para onde o aviso leva: no sino (o link de cada linha) e na notificação no celular (o toque
 * abre esta página). `usuarioId` é a conta que recebeu o aviso.
 */
export function destinoDoAviso(n: AvisoComDestino, usuarioId: string) {
  // a pergunta da moderação sobre um anúncio: a conversa, na página dele (migração 20270405120000); o aviso com link
  // (o pedido do CPF, o selo de verificado: migração 20271123120000) leva ao link, só caminho do site
  if (n.tipo === "mensagem_equipe") {
    if (n.anuncio_id) return `/anuncio/${n.anuncio_id}#moderacao`;
    return n.link?.startsWith("/") && !n.link.startsWith("//") ? n.link : "/painel/mensagens-da-equipe";
  }
  if (n.tipo === "comunicado") return n.link ?? "/";
  // pagamentos: a fatura, a assinatura (o link vem do banco, só caminho do site)
  if (n.tipo === "pagamento") return n.link?.startsWith("/painel/") ? n.link : "/painel/faturas";
  if (n.tipo === "noticias_do_dia") return "/noticias";
  // a funcionalidade liberada: a página dela (o link vem do banco, só caminho do site)
  // o candidato que combina: a ficha dele em Talentos
  if (n.tipo === "talento_combina") return n.ator_id ? `/talentos/${n.ator_id}` : "/talentos";
  // o pedido de vaga do cliente da agência: a página dos pedidos (o link vem do banco, só caminho do site)
  // a busca salva de Talentos: a busca já aberta (o link vem do banco, só caminho do site)
  if (n.tipo === "busca_talentos") return n.link?.startsWith("/talentos") ? n.link : "/talentos?ver=todos";
  if (n.tipo === "pedido_cliente") return n.link?.startsWith("/painel/") ? n.link : "/painel/pedidos";
  if (n.tipo === "liberacao") return n.link?.startsWith("/painel/") ? n.link : "/painel";
  // a vaga indicada por e-mail (com o código de quem indicou) e os comentários da vaga
  if (n.tipo === "indicacao" && n.anuncio_id)
    return n.link?.startsWith(`/anuncio/${n.anuncio_id}`) ? n.link : `/anuncio/${n.anuncio_id}`;
  if ((n.tipo === "comentario" || n.tipo === "comentario_resposta") && n.anuncio_id)
    return n.link?.startsWith("/") && !n.link.startsWith("//") ? n.link : `/anuncio/${n.anuncio_id}#comentarios`;
  // as conquistas: a pergunta no alto do feed, a confirmação no painel da vaga, os parabéns nos posts
  if (n.tipo === "conquista_pergunta") return "/#conquista";
  if (n.tipo === "conquista_confirmar" && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}#conquistas`;
  if (n.tipo === "conquista_parabens") return "/?tipo=recado";
  // "A empresa te respondeu?" no alto do feed; o "ainda espera" na ficha do candidato no quadro da vaga
  if (n.tipo === "te_respondeu") return "/#te-respondeu";
  // Quem contrata perto (antes, a Rota do currículo): abriram uma cópia (migração 20270605120000)
  if (n.tipo === "copia_aberta" || n.tipo === "rota_pergunta") return n.link ?? "/quem-contrata-perto";
  // "Quero trabalhar aqui": o currículo de quem demonstrou interesse (migração 20270615120000)
  if (n.tipo === "interesse_local") return n.ator_id ? `/talentos/${n.ator_id}` : (n.link ?? "/talentos");
  // procuraram e não acharam vaga: publicar de novo a vaga de antes, ou publicar (migração 20270822120000)
  // o currículo na semana (migração 20270904120000): Meu currículo
  if (n.tipo === "curriculo_semana") return n.link ?? "/perfil/curriculo";
  // o Desafio Publike (migração 20271214120000): o desafio da semana e o resultado do domingo
  if (n.tipo === "desafio_semana") return n.link ?? "/desafio";
  if (n.tipo === "desafio_resultado") return n.link ?? "/desafio/resultado";
  // responderam a pergunta na comunidade (migração 20280114120000): a pergunta (o link vem do banco)
  if (n.tipo === "comunidade_resposta") return n.link?.startsWith("/comunidade/") ? n.link : "/comunidade";
  // a vaga que combina com o currículo de quem está pronto (migração 20271104120000)
  if (n.tipo === "vaga_combina") return n.link ?? (n.anuncio_id ? `/anuncio/${n.anuncio_id}` : "/?tipo=vaga");
  // o mês no Publike (migração 20271019120000): as vagas, para marcar quem foi contratado
  if (n.tipo === "mes_no_publike") return n.link ?? "/painel/anuncios";
  // quem atende a vaga e ainda não curtiu (migração 20270908120000): o "Para a sua vaga" de Talentos
  if (n.tipo === "atendem_a_vaga") return n.link ?? (n.anuncio_id ? `/talentos?vaga=${n.anuncio_id}` : "/talentos");
  if (n.tipo === "procura_na_regiao") return n.link ?? (n.anuncio_id ? `/publicar?copiar=${n.anuncio_id}` : "/publicar");
  // "Quem você contratou?" (migração 20271006120000): a página do link, com os nomes (o link vem do banco)
  if (n.tipo === "quem_contratou")
    return n.link?.startsWith("/quem-contratou/") ? n.link : n.anuncio_id ? `/painel/anuncio/${n.anuncio_id}/quadro` : "/painel";
  // a resposta no prazo (migrações 20271008120000 e 20271009120000): quem publicou dá o retorno no quadro da vaga;
  // quem esperava, as parecidas
  if ((n.tipo === "demora_alerta" || n.tipo === "demora_suspensa") && n.anuncio_id)
    return `/painel/anuncio/${n.anuncio_id}/quadro`;
  if (n.tipo === "demora_religada" && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}/quadro`;
  if ((n.tipo === "vaga_suspensa" || n.tipo === "vaga_encerrada") && n.anuncio_id) return `/anuncio/${n.anuncio_id}/parecidas`;
  // a vaga ainda está aberta? (migração 20271003120000): quem publicou responde; quem perguntou abre a vaga
  if (n.tipo === "vaga_continua" && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}/continua`;
  if (n.tipo === "vaga_continua_sim" && n.anuncio_id) return `/anuncio/${n.anuncio_id}`;
  // o vencimento da vaga: renovar em um toque ou "Já preenchi"
  // o vencimento com um toque (migração 20271010120000): o link sem entrar; os avisos de antes, a renovação
  if ((n.tipo === "vaga_vence" || n.tipo === "vaga_venceu") && n.link?.startsWith("/vaga-vence/")) return n.link;
  if ((n.tipo === "vaga_vence" || n.tipo === "vaga_venceu") && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}/renovar`;
  // o link de um toque (migração 20271109120000): abre o WhatsApp do outro lado da candidatura com a mensagem pronta (o
  // "ainda espera" de quem publicou; o lembrete para quem deu match e não chamou)
  if ((n.tipo === "ainda_espera" || n.tipo === "chamar_empresa") && /^\/ir\/[0-9a-f]{24}$/.test(n.link ?? ""))
    return n.link!;
  if (n.tipo === "chamar_empresa") return n.anuncio_id ? `/anuncio/${n.anuncio_id}` : "/painel/curtidas";
  if (n.tipo === "ainda_espera" && n.anuncio_id)
    return n.ator_id ? `/painel/anuncio/${n.anuncio_id}/quadro?candidato=${n.ator_id}` : `/painel/anuncio/${n.anuncio_id}/quadro`;
  // os testes Publike: quem curtiu abre os seus testes; quem publicou, os testes da vaga
  if (n.tipo === "teste_pedido") return "/testes";
  if (n.tipo === "teste_feito" && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}/testes`;
  // as vagas e os talentos da semana: a lista pelo % de match e a aba Talentos
  if (n.tipo === "vagas_semana") return "/?tipo=vaga&ordem=combina";
  // o resumo da segunda sem talento novo leva a vaga: abre o quadro dela
  if (n.tipo === "talentos_semana") return n.anuncio_id ? `/painel/anuncio/${n.anuncio_id}/quadro` : "/talentos";
  // "Volte a contratar": publicar de novo a vaga de antes (já preenchido)
  if (n.tipo === "talentos_reativar") return n.anuncio_id ? `/publicar?copiar=${n.anuncio_id}` : "/publicar";
  // deu match (ou respondeu às perguntas do match): a ficha da pessoa no quadro da vaga; os sem contato, a lista
  if (n.tipo === "match_empresa" || n.tipo === "respostas_match")
    return n.anuncio_id && n.ator_id
      ? `/painel/anuncio/${n.anuncio_id}/quadro?candidato=${n.ator_id}`
      : "/painel/matches";
  if (n.tipo === "matches_sem_contato") return "/painel/matches";
  // o lembrete do currículo (claude/plano-mais-curriculos.md) volta para a vaga curtida depois de salvar
  if (n.tipo === "convite_curriculo") return n.link?.startsWith("/perfil/curriculo") ? n.link : "/perfil/curriculo";
  if (n.tipo === "curriculo_publico") return "/perfil/curriculo#quem-acha";
  if (n.tipo === "visitas_novidade") return "/painel/visitas#opcoes";
  if (n.tipo === "visita" || n.tipo === "visitas_do_dia") return "/painel/visitas";
  if (n.tipo === "convite_empresa" || n.tipo === "convite_agencia") return "/painel";
  if (n.tipo === "convite_servicos") return `/perfil/${usuarioId}`;
  if (n.tipo === "convite_vitrine") return "/painel/servicos";
  // a curtida abre a ficha de quem curtiu na Caixa de entrada, com o Aceitar e o Dispensar (a do serviço
  // volta para o anúncio, na própria Caixa)
  if (n.tipo === "curtida" && n.anuncio_id)
    return n.ator_id ? `/painel/caixa?c=${n.anuncio_id}:${n.ator_id}` : `/painel/anuncio/${n.anuncio_id}`;
  if (n.tipo === "lembrete_curtida" && n.anuncio_id) return `/painel/caixa?aba=novos&vaga=${n.anuncio_id}`;
  // 5 dias sem resposta: as vagas parecidas (a mesma área, pela vaga)
  if (n.tipo === "sem_resposta" && n.anuncio_id) return `/anuncio/${n.anuncio_id}/parecidas`;
  // o retorno de quem não seguiu: as vagas parecidas (migração 20261230120000)
  if (n.tipo === "dispensada" && n.anuncio_id) return `/anuncio/${n.anuncio_id}/parecidas`;
  if (n.tipo === "match") return "/painel/matches";
  if (n.tipo === "match_desfeito" && n.anuncio_id) return `/anuncio/${n.anuncio_id}`;
  if (n.tipo === "avaliacao") return "/painel/avaliacoes";
  if (n.tipo === "avaliacao_retida" || n.tipo === "avaliacao_removida") return "/regras";
  if (n.tipo === "avaliacao_liberada" && n.anuncio_id) return `/anuncio/${n.anuncio_id}`;
  // moderação do anúncio: Meus anúncios mostra se está em análise, no ar ou como pôr de volta
  // em análise ou removido: a página do anúncio, onde dá para explicar para a moderação (migração 20270405120000)
  if ((n.tipo === "em_analise" || n.tipo === "removido") && n.anuncio_id) return `/anuncio/${n.anuncio_id}#moderacao`;
  if (n.tipo === "em_analise" || n.tipo === "liberado") return "/painel/anuncios";
  if (n.tipo === "etapa") return "/painel/curtidas";
  if (n.tipo === "entrevista" && n.anuncio_id) return `/anuncio/${n.anuncio_id}`;
  if (n.tipo === "entrevista_resposta" && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}/quadro`;
  // a entrevista em vídeo: o candidato vai gravar; a empresa, ao candidato no quadro
  if (n.tipo === "video_pedido" && n.anuncio_id) return `/entrevista-video/${n.anuncio_id}`;
  // o pedido cancelado (migração 20270414120000): para as candidaturas
  if (n.tipo === "video_cancelado") return "/painel/curtidas";
  if (n.tipo === "video_enviado" && n.anuncio_id)
    return `/painel/anuncio/${n.anuncio_id}/quadro${n.ator_id ? `?candidato=${n.ator_id}` : ""}`;
  // o recado automático de que a candidatura chegou: as candidaturas da pessoa (migração 20270111120000)
  if (n.tipo === "candidatura_recebida") return "/painel/curtidas";
  // a proposta: o candidato vai à proposta; a empresa, ao candidato no quadro (migração 20270110120000)
  if (n.tipo === "proposta" && n.anuncio_id) return `/proposta/${n.anuncio_id}`;
  // faltam documentos da admissão (migração 20270312120000): a lista na página da proposta
  if (n.tipo === "documentos_admissao" && n.anuncio_id) return `/proposta/${n.anuncio_id}#documentos`;
  if (n.tipo === "proposta_resposta" && n.anuncio_id)
    return `/painel/anuncio/${n.anuncio_id}/quadro${n.ator_id ? `?candidato=${n.ator_id}` : ""}`;
  // a automação "Lembrar dos parados": o quadro da vaga (migração 20270109120000)
  // o aviso de uma regra das Automações personalizadas leva à ficha da pessoa (migração 20270115120000)
  if (n.tipo === "parados" && n.link?.startsWith("/painel/")) return n.link;
  // a vaga parada (migração 20271227120000): o painel da vaga, com a Saúde da vaga e os botões de divulgar
  if (n.tipo === "vaga_parada") return n.anuncio_id ? `/painel/anuncio/${n.anuncio_id}` : "/painel/anuncios";
  if (n.tipo === "parados" && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}/quadro`;
  // o lembrete da véspera: o candidato vai à vaga; quem marcou, ao quadro
  if (n.tipo === "entrevista_lembrete" && n.anuncio_id)
    return n.link?.startsWith("/") ? n.link : `/anuncio/${n.anuncio_id}`;
  if (n.tipo === "finalistas" && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}/finalistas`;
  if (n.tipo === "convite_candidato" && n.anuncio_id) return `/painel/anuncio/${n.anuncio_id}/convidar`;
  if (n.tipo === "equipe") return "/painel/equipe";
  // recados: a página do recado (o "não publicado" leva aos recados do perfil, onde aparece o motivo)
  if ((n.tipo === "recado_no_ar" || n.tipo === "recado_forca") && n.recado_id) return `/post/${n.recado_id}`;
  if (n.tipo === "recado_retido") return `/perfil/${usuarioId}#posts`;
  if (n.tipo === "conexao") return n.ator_id ? `/painel/conexoes/${n.ator_id}` : "/painel/conexoes";
  // aceito numa vaga que pede currículo: direto para o currículo, que volta para a vaga
  if (n.tipo === "aceite_curriculo" && n.anuncio_id)
    return `/perfil/curriculo?next=${encodeURIComponent(`/anuncio/${n.anuncio_id}`)}`;
  if (n.tipo === "curriculo_recebido" && n.anuncio_id)
    return `/painel/anuncio/${n.anuncio_id}${n.ator_id ? `#candidato-${n.ator_id}` : ""}`;
  if ((n.tipo === "seguindo" || n.tipo === "busca" || n.tipo === "convite") && n.anuncio_id)
    return `/anuncio/${n.anuncio_id}`;
  if (n.tipo === "vaga_preenchida") return "/?tipo=vaga";
  if (n.tipo === "recomendacao") return `/perfil/${usuarioId}#recomendacoes`;
  if (n.tipo === "contratacao" && n.anuncio_id) return `/painel/contratacao/${n.anuncio_id}`;
  // a conversa é uma por pessoa (as vagas em comum e a conexão juntas)
  if (n.tipo === "mensagem") return n.ator_id ? caminhoConversa(n.ator_id) : "/painel/conversas";
  return "/painel";
}
