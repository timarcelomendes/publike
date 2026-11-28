// As dicas de novidade (claude/plano-comentarios-e-indicar-por-email.md, parte 3): o balão "Novo" junto do botão ou
// do campo novo. Cada pessoa vê cada dica uma vez (com conta, guardado na conta: vale no celular e no computador;
// sem conta, no aparelho). Quem já tinha conta vê no primeiro acesso depois da melhoria; quem cria conta depois vê
// também, sem prazo. Uma dica por página: vale a primeira desta lista que estiver na tela e ainda não foi vista.
// Para aposentar uma dica, `ligada: false`.

export type Dica = {
  chave: string;
  /** o texto do balão, depois do selo "Novo" */
  texto: string;
  ligada: boolean;
};

export const DICAS = [
  {
    chave: "comentarios",
    texto: "Comente na vaga: tire uma dúvida aqui, e quem publicou responde para todo mundo ver.",
    ligada: true,
  },
  {
    // 28/11/2026 (migração 20271025120000): o currículo encaminhado pelo WhatsApp, no Hoje de quem contrata
    chave: "encaminhar-curriculo",
    texto: "Recebeu currículo no WhatsApp? Encaminhe para o Publike, (62) 98477-1907: ele vira convite para a sua vaga.",
    ligada: true,
  },
  {
    chave: "comentarios-empresa",
    texto: "Candidatos podem comentar nas suas vagas. Responder rápido traz mais candidatos.",
    ligada: true,
  },
  {
    chave: "posts-empresa",
    texto: "Poste “Estamos contratando” ou os bastidores da sua empresa. Quem vê pode curtir a vaga ali mesmo.",
    ligada: true,
  },
  {
    chave: "indicar-email",
    texto: "Mande esta vaga para o e-mail de um amigo. Se ele não tiver conta, cria em um toque.",
    ligada: true,
  },
] as const satisfies readonly Dica[];

export type ChaveDica = (typeof DICAS)[number]["chave"];

export const CHAVE_DICA = /^[a-z0-9_-]{2,60}$/;

/** A ordem das dicas (a primeira da lista ganha quando duas estão na mesma página). */
export function ordemDaDica(chave: string) {
  const i = DICAS.findIndex((d) => d.chave === chave);
  return i < 0 ? DICAS.length : i;
}

export function dicaLigada(chave: string) {
  return DICAS.some((d) => d.chave === chave && d.ligada);
}
