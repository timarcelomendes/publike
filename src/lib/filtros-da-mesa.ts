// Os filtros da tela Candidatos, a Mesa (02/12/2026; canvas "Filtro da tela Candidatos"; Marcelo: "o componente é
// legal mas não é tão claro para usuários com pouca vivência" e, na proposta, "gosto dessa mas ela ocupa muito espaço,
// se tiver como mostrar e ocultar"): cada filtro com o nome dele (Vaga, Currículo, Ordem) num quadro que abre e fecha,
// com a frase do que está na tela sempre à vista. Aqui ficam o cookie (constante fora do arquivo "use client": no
// servidor ela viraria uma referência ao módulo) e a frase.

/**
 * Lembra, neste aparelho, se os filtros ficam abertos ("abertos") ou fechados ("fechados": quem já abriu uma vez ou
 * tocou no "Entendi" da dica). Sem ele, a tela abre com eles fechados e com a dica de que estão ali.
 */
export const COOKIE_FILTROS_DA_MESA = "publike_filtros_mesa";

export function estadoDosFiltros(valor: string | null | undefined) {
  return { abertos: valor === "abertos", conhece: valor === "abertos" || valor === "fechados" };
}

/**
 * A dica do quadro fechado, para quem nunca abriu (02/12/2026; Marcelo: "coloque algo para mostrar aos usuários que
 * os filtros estão ali"): os nomes das linhas que o quadro tem, como estão escritos nele. null: não tem nenhuma.
 */
export function dicaDosFiltros(linhas: { vaga: boolean; curriculo: boolean; ordem: boolean }) {
  const nomes = [linhas.vaga && "Vaga", linhas.curriculo && "Currículo", linhas.ordem && "Ordem"].filter(
    (n): n is string => Boolean(n),
  );
  if (!nomes.length) return null;
  const lista = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
  return {
    titulo: nomes.length === 1 ? `O filtro fica aqui: ${lista}.` : `Os filtros ficam aqui: ${lista}.`,
    texto: "Toque em “Mostrar filtros” para abrir.",
  };
}

/** A lista que abre dentro dos filtros (a ordem; a vaga, com mais de 4 vagas), do mesmo tamanho dos botões. */
export const CLASSE_DA_LISTA_DOS_FILTROS =
  "field-sizing-content min-h-11 max-w-full rounded-pill border border-line-strong bg-surface-200 pl-4 text-body text-ink transition-colors hover:bg-surface-300 disabled:opacity-60";

/** `?curriculo=`: só quem mandou ("com"), só quem ainda não mandou ("sem") ou todos (null). */
export type FiltroDoCurriculo = "com" | "sem" | null;

export function filtroDoCurriculo(valor: string | null | undefined): FiltroDoCurriculo {
  return valor === "com" || valor === "sem" ? valor : null;
}

/** A frase em três partes: os números, no meio, vão em negrito. */
export type FraseDosFiltros = { antes: string; numeros: string; depois: string };

/**
 * O que está na tela: "Mostrando 6 de 21 candidatos: da vaga Assistente contábil, só quem mandou currículo." Sem
 * filtro, "Mostrando todos os 21 candidatos." Na aba Candidatos da vaga, a vaga não entra (`vaga` null).
 */
export function fraseDosFiltros({
  mostrando,
  total,
  vaga,
  curriculo,
}: {
  /** quantos ficam nas etapas, somadas */
  mostrando: number;
  total: number;
  /** o nome da vaga escolhida no filtro */
  vaga: string | null;
  curriculo: FiltroDoCurriculo;
}): FraseDosFiltros {
  const doCurriculo = { com: "só quem mandou currículo", sem: "só quem ainda não mandou currículo" };
  const motivos = [vaga ? `da vaga ${vaga}` : null, curriculo ? doCurriculo[curriculo] : null].filter(
    (m): m is string => Boolean(m),
  );
  if (!motivos.length) {
    if (total === 0) return { antes: "", numeros: "", depois: "Ninguém se candidatou ainda." };
    if (total === 1) return { antes: "Mostrando ", numeros: "1", depois: " candidato." };
    return { antes: "Mostrando ", numeros: `todos os ${total}`, depois: " candidatos." };
  }
  return {
    antes: "Mostrando ",
    numeros: `${mostrando} de ${total}`,
    depois: ` ${total === 1 ? "candidato" : "candidatos"}: ${motivos.join(", ")}.`,
  };
}

export const textoDaFrase = (f: FraseDosFiltros) => `${f.antes}${f.numeros}${f.depois}`;
