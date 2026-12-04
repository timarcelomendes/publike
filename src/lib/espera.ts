// Quem espera a conta (migração 20271211120000; lib/servidor/quem-espera.ts lê): o que o navegador também usa.

/** Por que a pessoa espera: a decisão da candidatura (aceitar ou dispensar) ou, já aceita, o retorno. */
export type MotivoDaEspera = "resposta" | "retorno";

/** Uma pessoa que espera a conta numa vaga, e desde quando (a candidatura). */
export type QuemEspera = { anuncio_id: string; perfil_id: string; motivo: MotivoDaEspera; desde: string };

/**
 * A lista "Esperam você" de Candidatos, na vaga ou em todas: tocar no número de quem espera (o menu, a saudação, o
 * "Para fazer", "Suas vagas", os avisos) mostra exatamente essas pessoas.
 */
export const listaDeQuemEspera = (vaga?: string | null) => `/painel/caixa?aba=espera${vaga ? `&vaga=${vaga}` : ""}`;
