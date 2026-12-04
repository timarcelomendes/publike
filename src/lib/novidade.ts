/**
 * O selo "Novo" vale por 21 dias depois do lançamento (04/12/2026, claude/plano-redesenho-para-o-publico.md: com o
 * selo em 75 lugares, alguns de meses atrás, ele não chamava mais atenção para nada). `desde`: a data do lançamento,
 * "AAAA-MM-DD".
 */
export const DIAS_DE_NOVIDADE = 21;

// a hora do build (next.config.ts), não a da requisição: ler o relógio ao renderizar uma página estática (/como-funciona)
// derruba o build com os Cache Components. Com uma publicação a cada poucos dias, o selo sai no máximo uns dias depois.
const HORA_DO_BUILD = Number(process.env.NEXT_PUBLIC_HORA_DO_BUILD) || Date.parse("2026-12-04T12:00:00-03:00");

export function ehNovidade(desde: string | null | undefined, agora: Date = new Date(HORA_DO_BUILD)): boolean {
  if (!desde) return false;
  const inicio = Date.parse(`${desde}T00:00:00-03:00`);
  if (Number.isNaN(inicio)) return false;
  return agora.getTime() - inicio < DIAS_DE_NOVIDADE * 86_400_000;
}
