/**
 * As cartas do Desafio (07/12/2026, Marcelo: "jogo de cartas para o desafio, usando a lógica do descobrir, [...] as
 * respostas serem selecionadas em cartas"). Cinco atitudes por situação: a pessoa arrasta para a direita o que faria e
 * para a esquerda o que não faria, e vê na hora o que um recrutador faria e por quê. Desde 11/12/2026 (o banco de
 * situações, claude/plano-desafio-banco-pontos-e-ranking.md) as cartas e a carta extra ficam no banco, em
 * privado.desafio_situacoes (cartas, extra); a referência da carta extra só o servidor lê.
 */
export type CartaDoDesafio = {
  /** a atitude, na primeira pessoa ("Chamo o fiscal para conferir o caixa") */
  texto: string;
  /** o que um recrutador faria */
  faria: boolean;
  /** o porquê, numa frase */
  porque: string;
};

/** As cartas como vêm do banco (jsonb), conferidas: null quando não tem ou o formato não bate. */
export function cartasDoBanco(v: unknown): CartaDoDesafio[] | null {
  if (!Array.isArray(v) || v.length < 3) return null;
  const ok = v.every(
    (c) =>
      c &&
      typeof c === "object" &&
      typeof (c as CartaDoDesafio).texto === "string" &&
      typeof (c as CartaDoDesafio).faria === "boolean" &&
      typeof (c as CartaDoDesafio).porque === "string",
  );
  return ok ? (v as CartaDoDesafio[]) : null;
}

/** O gabarito das cartas (true: um recrutador faria), sem os textos: o que o convite e as áreas precisam para a conta. */
export function gabaritoDasCartas(cartas: CartaDoDesafio[] | null | undefined): boolean[] | null {
  return cartas?.map((c) => c.faria) ?? null;
}

/** Onde o aparelho guarda as escolhas da pessoa (a ordem das cartas; true: faria). */
export const chaveDasCartas = (situacaoId: string) => `publike_desafio_cartas:${situacaoId}`;

/** Quantas a pessoa acertou, pelas escolhas guardadas no aparelho (null: ainda não jogou todas). */
export function acertosGuardados(gabarito: boolean[], guardado: string | null): number | null {
  if (!guardado) return null;
  try {
    const v: unknown = JSON.parse(guardado);
    if (!Array.isArray(v) || v.length !== gabarito.length) return null;
    return v.filter((f, i) => f === gabarito[i]).length;
  } catch {
    return null;
  }
}
