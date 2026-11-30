import { CATEGORIAS } from "./constantes";

// Os números do convite às empresas (migração 20271110120000; 30/11/2026, Marcelo: "esse contato não convida apenas
// para publicar, ele deve mostrar quantas pessoas já curtiram a mesma vaga ou semelhante nos últimos 7 dias, quantas
// pessoas têm match com a vaga e quantas estão prontas para assumir"). O banco conta
// (public.servidor_numeros_do_convite); aqui fica o que entra na mensagem: só os números acima do mínimo (número baixo
// depõe contra, como no site).

/** O que o banco devolve. Os nulos: sem a função da vaga (só a área) ou sem a área. */
export type NumerosDoConvite = {
  cidade: string | null;
  categoria: string | null;
  cbo: string | null;
  /** candidaturas a vagas da mesma função (a família da CBO), na cidade, nos últimos 7 dias */
  curtiram_funcao: number | null;
  /** candidaturas a vagas da mesma área, na cidade, nos últimos 7 dias */
  curtiram_area: number | null;
  /** com o perfil: o currículo lido com a função ou candidatura a vaga dela nos últimos 30 dias */
  combinam: number | null;
  /** o currículo lido diz que a pessoa já tem experiência na função */
  prontos: number | null;
};

/** O mínimo para cada número aparecer. */
export const MINIMO_CANDIDATURAS = 10;
export const MINIMO_PERFIL = 10;
export const MINIMO_EXPERIENCIA = 5;

const inteiro = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.trunc(x) : null);
const texto = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null);

export function lerNumerosDoConvite(dados: unknown): NumerosDoConvite | null {
  const d = (dados ?? null) as Record<string, unknown> | null;
  if (!d || typeof d !== "object") return null;
  return {
    cidade: texto(d.cidade),
    categoria: texto(d.categoria),
    cbo: texto(d.cbo),
    curtiram_funcao: inteiro(d.curtiram_funcao),
    curtiram_area: inteiro(d.curtiram_area),
    combinam: inteiro(d.combinam),
    prontos: inteiro(d.prontos),
  };
}

/** "comércio e vendas" (a área da vaga, para a frase), ou null para "outros" e o que não é área. */
function nomeDaArea(categoria: string | null) {
  const c = CATEGORIAS.find((x) => x.slug === categoria);
  return c && c.slug !== "outros" ? c.nome.charAt(0).toLowerCase() + c.nome.slice(1) : null;
}

/** "a, b e c" */
function juntar(partes: string[]) {
  return partes.length <= 1 ? (partes[0] ?? "") : `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;
}

/**
 * A frase dos números para a mensagem ("No Publike, <frase>."), ou null quando a candidatura da semana fica abaixo do
 * mínimo (aí a mensagem sai sem números). Pela função quando ela dá o mínimo; senão, pela área. O perfil e a
 * experiência só entram com a função e acima do mínimo; o perfil, só se acrescenta (é mais que as candidaturas da
 * semana).
 */
export function fraseDosNumeros(n: NumerosDoConvite | null): string | null {
  if (!n) return null;
  const lugar = n.cidade ? `em ${n.cidade}` : "em Goiânia e região";
  const funcao = n.curtiram_funcao ?? 0;
  const pelaFuncao = funcao >= MINIMO_CANDIDATURAS;
  const area = nomeDaArea(n.categoria);
  const curtiram = pelaFuncao ? funcao : area ? (n.curtiram_area ?? 0) : 0;
  if (curtiram < MINIMO_CANDIDATURAS) return null;
  const quais = pelaFuncao ? "vagas parecidas com a de vocês" : `vagas de ${area}`;
  const partes = [`${curtiram} pessoas se candidataram a ${quais} ${lugar} nos últimos 7 dias`];
  if (pelaFuncao && (n.combinam ?? 0) >= MINIMO_PERFIL && (n.combinam ?? 0) > curtiram)
    partes.push(`${n.combinam} têm o perfil dessa vaga`);
  if (pelaFuncao && (n.prontos ?? 0) >= MINIMO_EXPERIENCIA) partes.push(`${n.prontos} já têm experiência na função`);
  return juntar(partes);
}
