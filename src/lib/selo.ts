// O selo de verificado com base (migração 20271123120000; 02/12/2026, Marcelo: "Deixar claro para os novos usuarios,
// que a validacao de cnpj nao garante quem está por trás do cadastro com aquele CNPJ" e "Para os novos, aceita sem
// verificado, se quiser verificado, preenche..."). O CNPJ mostra que a empresa existe; o selo novo pede também quem
// cuida da conta (o CPF conferido na Receita ou o e-mail da empresa), e a equipe aprova no Admin. Quem já tinha o selo
// continua com ele. A conta que deixa candidatos sem resposta mais de uma vez pode perder o selo (a equipe decide).

/** O aviso junto do CNPJ da conta sem o selo (na vaga e no perfil). */
export const CNPJ_NAO_GARANTE =
  "O CNPJ mostra que a empresa existe, mas não garante quem está por trás desta conta. Na dúvida, confirme com a " +
  "empresa pelo telefone ou site oficial dela.";

/** O que mantém o selo (o cartão do selo e os avisos). */
export const REGRA_DO_SELO =
  "Para manter o selo, responda quem se candidata: a conta que deixa candidatos sem resposta mais de uma vez pode " +
  "perder o selo.";

/** Quantos dias contam as vagas suspensas por falta de resposta (a segunda põe a conta na lista do Admin). */
export const DIAS_DAS_SUSPENSAS = 90;

export type PedidoDeSelo = {
  estado: "pendente" | "aprovado" | "recusado";
  pedido_em: string;
  decidido_em: string | null;
  motivo: string | null;
};

/** meu_selo(): o selo da conta, a base, o pedido e as vagas suspensas por falta de resposta nos últimos 90 dias. */
export type MeuSelo = {
  verificado: boolean;
  tipo: string;
  tem_cnpj: boolean;
  cpf: boolean;
  /** o domínio do e-mail de entrada da empresa (da conta ou de alguém da equipe); só o domínio */
  dominio: string | null;
  /** tinha o selo antes de 02/12/2026 */
  antigo: boolean;
  pedido: PedidoDeSelo | null;
  suspensas: { titulo: string; quando: string }[];
  /** dono ou quem administra a conta */
  pode_pedir: boolean;
};
