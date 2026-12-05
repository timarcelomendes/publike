// O estágio pelo estudo (02/12/2026; migração 20271120120000; claude/plano-estagio-por-periodo.md; Marcelo: "quando
// selecionar estágio, se ele tem que ser uma pessoa cursando a partir de algum ano, ou entre períodos [...] tem cursos
// que são considerados anos, outros são semestres"). Dois lados:
//   * a vaga de estágio diz quem pode se candidatar (`RequisitoEstagio`, em anuncios.estagio): estudante de ensino
//     médio, técnico ou faculdade, de quais cursos (ou áreas parecidas) e de que período ou ano;
//   * o currículo diz o que a pessoa estuda agora (`Estudando`, em curriculos.estudando): o nível, o curso, o período
//     ou o ano (e quando disse) e o turno das aulas. Sem isso, o que o currículo mostra pela metade ("Superior
//     incompleto (cursando)", "Técnico", "Ensino médio incompleto") conta como "talvez estude", sem o período.
// Por dentro, tudo vira semestre: o período é o semestre, e o ano N são os semestres 2N−1 e 2N. O período avança
// sozinho a cada semestre (1º de fevereiro e 1º de agosto), e o ano a cada 1º de fevereiro.
//
// O banco faz a mesma conta (privado.semestres_do_estudo e privado.estudos_para_estagio): mudou aqui, mude lá (e rode
// scripts/testar-estagio.ts).

import { areasDosCursos, cursosDoTexto, nomeDoCurso } from "./cursos";

export const NIVEIS_ESTAGIO = [
  { valor: "medio", nome: "Ensino médio", curto: "ensino médio" },
  { valor: "tecnico", nome: "Curso técnico", curto: "curso técnico" },
  { valor: "superior", nome: "Faculdade", curto: "faculdade" },
] as const;
export type NivelEstagio = (typeof NIVEIS_ESTAGIO)[number]["valor"];
const VALORES_NIVEL = NIVEIS_ESTAGIO.map((n) => n.valor) as string[];

export const UNIDADES_ESTAGIO = [
  { valor: "periodo", nome: "Período (semestre)", curto: "período" },
  { valor: "ano", nome: "Ano", curto: "ano" },
] as const;
export type UnidadeEstagio = (typeof UNIDADES_ESTAGIO)[number]["valor"];

export const TURNOS_DO_ESTUDO = [
  { valor: "manha", nome: "Manhã", aulas: "aulas de manhã" },
  { valor: "tarde", nome: "Tarde", aulas: "aulas à tarde" },
  { valor: "noite", nome: "Noite", aulas: "aulas à noite" },
  { valor: "integral", nome: "Integral", aulas: "aulas em tempo integral" },
  { valor: "ead", nome: "A distância (EAD)", aulas: "a distância (EAD)" },
] as const;
export type TurnoDoEstudo = (typeof TURNOS_DO_ESTUDO)[number]["valor"];

/** O maior período (semestre) e o maior ano que dá para escolher. */
export const MAX_PERIODO = 12;
export const MAX_ANO = 6;
export const MAX_CURSOS_ESTAGIO = 8;

/** Quem pode se candidatar à vaga de estágio. Sem nível, qualquer um; sem curso, qualquer um; sem de/até, qualquer período. */
export type RequisitoEstagio = {
  niveis: NivelEstagio[];
  cursos: string[];
  /** aceita áreas parecidas com as dos cursos */
  parecidos: boolean;
  unidade: UnidadeEstagio;
  de: number | null;
  ate: number | null;
};

/** O que a pessoa estuda agora (o currículo). */
export type Estudando =
  | { situacao: "nao" }
  | {
      situacao: "sim";
      nivel: NivelEstagio;
      /** vazio no ensino médio */
      curso: string;
      periodo: number | null;
      unidade: UnidadeEstagio;
      /** quando disse o período (AAAA-MM-DD): o período avança sozinho a partir daqui */
      em: string | null;
      turno: TurnoDoEstudo | null;
    };

const inteiro = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : typeof v === "string" && /^\d{1,2}$/.test(v) ? Number(v) : null);
const limite = (u: UnidadeEstagio) => (u === "ano" ? MAX_ANO : MAX_PERIODO);
const limparCurso = (t: string) => t.replace(/\s+/g, " ").trim();
const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** O requisito que veio do banco (ou do formulário), só com o que tem forma; null fora do estágio. */
export function estagioDoBanco(valor: unknown): RequisitoEstagio | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  const o = valor as Record<string, unknown>;
  const unidade: UnidadeEstagio = o.unidade === "ano" ? "ano" : "periodo";
  const niveis = Array.isArray(o.niveis)
    ? ([...new Set(o.niveis.filter((n): n is NivelEstagio => typeof n === "string" && VALORES_NIVEL.includes(n)))] as NivelEstagio[])
    : [];
  const cursos = Array.isArray(o.cursos)
    ? [...new Set(o.cursos.filter((c): c is string => typeof c === "string").map(limparCurso).filter((c) => c.length >= 2))]
        .slice(0, MAX_CURSOS_ESTAGIO)
    : [];
  const max = limite(unidade);
  const de = inteiro(o.de);
  const ate = inteiro(o.ate);
  return {
    niveis,
    cursos,
    parecidos: o.parecidos === true,
    unidade,
    de: de && de >= 1 && de <= max ? de : null,
    ate: ate && ate >= 1 && ate <= max ? ate : null,
  };
}

/** O requisito do formulário (JSON): o erro diz o que acertar. */
export function lerEstagio(texto: string | null): { ok: true; estagio: RequisitoEstagio } | { ok: false; erro: string } {
  let bruto: unknown = null;
  try {
    bruto = texto ? JSON.parse(texto) : null;
  } catch {
    return { ok: false, erro: "Algo deu errado com o estágio. Recarregue a página." };
  }
  const o = (bruto ?? {}) as Record<string, unknown>;
  const r = estagioDoBanco(bruto) ?? { niveis: [], cursos: [], parecidos: false, unidade: "periodo", de: null, ate: null };
  const max = limite(r.unidade);
  const quem = r.unidade === "ano" ? "o ano" : "o período";
  for (const k of ["de", "ate"] as const) {
    const v = o[k];
    if (v !== null && v !== undefined && v !== "" && (inteiro(v) === null || inteiro(v)! < 1 || inteiro(v)! > max))
      return { ok: false, erro: `Escolha ${quem} entre 1 e ${max}.` };
  }
  if (r.de && r.ate && r.de > r.ate) return { ok: false, erro: `O começo precisa ser antes do fim: confira ${quem}.` };
  if (Array.isArray(o.cursos) && o.cursos.some((c) => typeof c === "string" && limparCurso(c).length > 60))
    return { ok: false, erro: "Use no máximo 60 letras em cada curso." };
  if (Array.isArray(o.cursos) && o.cursos.length > MAX_CURSOS_ESTAGIO)
    return { ok: false, erro: `No máximo ${MAX_CURSOS_ESTAGIO} cursos.` };
  return { ok: true, estagio: r };
}

/** A faixa da vaga em semestres: o período é o semestre; o ano N vai do semestre 2N−1 ao 2N. */
export function faixaDaVaga(r: Pick<RequisitoEstagio, "unidade" | "de" | "ate">): [number, number] {
  if (r.unidade === "ano") return [r.de ? 2 * r.de - 1 : 1, r.ate ? 2 * r.ate : 99];
  return [r.de ?? 1, r.ate ?? 99];
}

const ordinal = (n: number) => `${n}º`;

/** "do 1º ao 5º período", "a partir do 2º ano", "até o 6º período" ou null (qualquer um). */
export function textoDoPeriodo(r: Pick<RequisitoEstagio, "unidade" | "de" | "ate">) {
  const u = r.unidade === "ano" ? "ano" : "período";
  if (r.de && r.ate) return r.de === r.ate ? `no ${ordinal(r.de)} ${u}` : `do ${ordinal(r.de)} ao ${ordinal(r.ate)} ${u}`;
  if (r.de) return `a partir do ${ordinal(r.de)} ${u}`;
  if (r.ate) return `até o ${ordinal(r.ate)} ${u}`;
  return null;
}

function juntar(itens: string[], e = "ou") {
  return itens.length > 1 ? `${itens.slice(0, -1).join(", ")} ${e} ${itens[itens.length - 1]}` : (itens[0] ?? "");
}

/**
 * O critério da Triagem para a vaga de estágio: "Estudante de Ciências Contábeis, do 1º ao 5º período", "Cursando
 * ensino médio".
 */
export function criterioDoEstagio(r: RequisitoEstagio) {
  return (textoDoEstagio(r) ?? "Para estudantes")
    .replace(/^Para estudantes/, "Estudante")
    .replace(/^Para quem está cursando/, "Cursando");
}

/** "Para estudantes de Ciências Contábeis, do 1º ao 5º período", para a página e o cartão da vaga. */
export function textoDoEstagio(r: RequisitoEstagio | null | undefined): string | null {
  if (!r) return null;
  const niveis = r.niveis.length ? r.niveis : [];
  const cursos = r.cursos.length ? `${juntar(r.cursos)}${r.parecidos ? " (ou áreas parecidas)" : ""}` : null;
  const nivel = niveis.length ? juntar(niveis.map((n) => NIVEIS_ESTAGIO.find((x) => x.valor === n)!.curto)) : null;
  const quem =
    cursos && nivel && !(niveis.length === 1 && niveis[0] === "superior")
      ? `estudantes de ${cursos} (${nivel})`
      : cursos
        ? `estudantes de ${cursos}`
        : nivel
          ? `quem está cursando ${nivel}`
          : "estudantes";
  const periodo = textoDoPeriodo(r);
  return `Para ${quem}${periodo ? `, ${periodo}` : ""}`;
}

const NIVEL_DA_ESCOLARIDADE_MINIMA: Record<string, NivelEstagio> = {
  medio_incompleto: "medio",
  medio: "medio",
  tecnico: "tecnico",
  superior_incompleto: "superior",
  superior: "superior",
};

/**
 * O requisito da vaga de estágio (fora do estágio, null). A vaga sem o requisito (a de antes, ou a que veio sem) fica
 * com o nível pela escolaridade mínima, como privado.requisito_do_estagio.
 */
export function requisitoDaVaga(v: {
  regime?: string | null;
  estagio?: unknown;
  escolaridade_minima?: string | null;
}): RequisitoEstagio | null {
  if (v.regime !== "estagio") return null;
  const r = estagioDoBanco(v.estagio);
  if (r) return r;
  const nivel = v.escolaridade_minima ? NIVEL_DA_ESCOLARIDADE_MINIMA[v.escolaridade_minima] : undefined;
  return { niveis: nivel ? [nivel] : [], cursos: [], parecidos: false, unidade: "periodo", de: null, ate: null };
}

/** A vaga pede alguma coisa além de "ser estudante"? (sem nada, o bloco não aparece na vaga) */
export function estagioTemRequisito(r: RequisitoEstagio | null | undefined) {
  return Boolean(r && (r.niveis.length || r.cursos.length || r.de || r.ate));
}

// ---------------------------------------------------------------- o que a pessoa estuda

/** O que a pessoa disse que estuda agora, do banco; null sem resposta. */
export function estudandoDoBanco(valor: unknown): Estudando | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  const o = valor as Record<string, unknown>;
  if (o.situacao === "nao") return { situacao: "nao" };
  if (o.situacao !== "sim" || typeof o.nivel !== "string" || !VALORES_NIVEL.includes(o.nivel)) return null;
  const unidade: UnidadeEstagio = o.unidade === "ano" ? "ano" : "periodo";
  const periodo = inteiro(o.periodo);
  return {
    situacao: "sim",
    nivel: o.nivel as NivelEstagio,
    curso: typeof o.curso === "string" ? limparCurso(o.curso).slice(0, 80) : "",
    periodo: periodo && periodo >= 1 && periodo <= limite(unidade) ? periodo : null,
    unidade,
    em: typeof o.em === "string" && DATA.test(o.em) ? o.em : null,
    turno: TURNOS_DO_ESTUDO.some((t) => t.valor === o.turno) ? (o.turno as TurnoDoEstudo) : null,
  };
}

/**
 * O que a pessoa estuda agora, do formulário do currículo (JSON). Vazio: não respondeu (null). O `em` é do banco: ele
 * marca hoje quando o período muda (privado.curriculo_estudando).
 */
export function lerEstudando(texto: string | null): { ok: true; estudando: Estudando | null } | { ok: false; erro: string } {
  if (!texto || !texto.trim()) return { ok: true, estudando: null };
  let bruto: unknown = null;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { ok: false, erro: "Algo deu errado com o que você estuda. Recarregue a página." };
  }
  if (!bruto || typeof bruto !== "object") return { ok: true, estudando: null };
  const o = bruto as Record<string, unknown>;
  if (o.situacao !== "sim" && o.situacao !== "nao") return { ok: true, estudando: null };
  if (o.situacao === "nao") return { ok: true, estudando: { situacao: "nao" } };
  if (typeof o.nivel !== "string" || !VALORES_NIVEL.includes(o.nivel))
    return { ok: false, erro: "Diga o que você estuda: ensino médio, curso técnico ou faculdade." };
  const curso = typeof o.curso === "string" ? limparCurso(o.curso) : "";
  if (o.nivel !== "medio" && curso.length < 2) return { ok: false, erro: "Diga qual curso você faz." };
  if (curso.length > 80) return { ok: false, erro: "Use no máximo 80 letras no curso." };
  const unidade: UnidadeEstagio = o.unidade === "ano" ? "ano" : "periodo";
  const periodo = o.periodo === null || o.periodo === undefined || o.periodo === "" ? null : inteiro(o.periodo);
  if (periodo !== null && (periodo < 1 || periodo > limite(unidade)))
    return { ok: false, erro: `Escolha ${unidade === "ano" ? "o ano" : "o período"} entre 1 e ${limite(unidade)}.` };
  if (o.periodo !== null && o.periodo !== undefined && o.periodo !== "" && periodo === null)
    return { ok: false, erro: "Escolha o período (ou o ano) da lista." };
  return {
    ok: true,
    estudando: {
      situacao: "sim",
      nivel: o.nivel as NivelEstagio,
      curso: o.nivel === "medio" ? "" : curso,
      periodo,
      unidade,
      em: null,
      turno: TURNOS_DO_ESTUDO.some((x) => x.valor === o.turno) ? (o.turno as TurnoDoEstudo) : null,
    },
  };
}

/** O período (ou o ano) de hoje do que a pessoa disse, para o formulário mostrar já avançado. */
export function periodoDeHoje(e: Extract<Estudando, { situacao: "sim" }>, hoje: string): number | null {
  const s = semestresDoEstudo(e, hoje);
  if (!s) return null;
  return e.unidade === "ano" ? Math.min(Math.ceil(s[1] / 2), MAX_ANO) : Math.min(s[0], MAX_PERIODO);
}

/** Quantas viradas (1º de fevereiro e, no semestre, 1º de agosto) houve depois de `em` até `hoje` (inclusive). */
function viradas(em: string, hoje: string, meses: number[]) {
  const [a0] = em.split("-").map(Number);
  const [a1] = hoje.split("-").map(Number);
  let n = 0;
  for (let a = a0; a <= a1; a++)
    for (const m of meses) {
      const d = `${a}-${String(m).padStart(2, "0")}-01`;
      if (d > em && d <= hoje) n++;
    }
  return n;
}

/**
 * Em que semestres a pessoa está hoje: o período dito mais os semestres que passaram desde que disse (no ano, o ano dito
 * mais os anos). null sem o período.
 */
export function semestresDoEstudo(
  e: { periodo: number | null; unidade: UnidadeEstagio; em: string | null },
  hoje: string,
): [number, number] | null {
  if (!e.periodo) return null;
  const em = e.em && DATA.test(e.em) ? e.em : hoje;
  if (e.unidade === "ano") {
    const ano = Math.min(e.periodo + viradas(em, hoje, [2]), 20);
    return [2 * ano - 1, 2 * ano];
  }
  const s = Math.min(e.periodo + viradas(em, hoje, [2, 8]), 40);
  return [s, s];
}

/** "3º período", "2º ano" (o de hoje). */
export function textoDoSemestre(s: [number, number], unidade: UnidadeEstagio) {
  return unidade === "ano" ? `${ordinal(Math.ceil(s[1] / 2))} ano` : `${ordinal(s[0])} período`;
}

/** Um estudo que pode valer para o estágio: o que a pessoa disse ou o que o currículo mostra pela metade. */
export type EstudoParaEstagio = {
  nivel: NivelEstagio;
  curso: string;
  chaves: string[];
  /** "sim": a pessoa disse que estuda; "talvez": o currículo mostra pela metade */
  cursando: "sim" | "talvez";
  semestres: [number, number] | null;
  unidade: UnidadeEstagio;
  /** a pessoa disse o período há mais de um ano: vale conferir (o plano: "pede para conferir uma vez por ano") */
  antigo?: boolean;
};

type CurriculoDoEstudo = {
  escolaridade: string | null;
  curso?: string | null;
  estudos?: { nivel: string; curso: string }[] | null;
  estudando?: Estudando | null;
};

const NIVEL_DA_ESCOLARIDADE: Record<string, NivelEstagio> = {
  medio_incompleto: "medio",
  tecnico: "tecnico",
  superior_incompleto: "superior",
};

/** Os estudos do currículo que podem valer para o estágio (o que a pessoa disse vem primeiro). */
export function estudosParaEstagio(cv: CurriculoDoEstudo, hoje: string): EstudoParaEstagio[] {
  const lista: EstudoParaEstagio[] = [];
  const e = cv.estudando;
  if (e?.situacao === "sim")
    lista.push({
      nivel: e.nivel,
      curso: e.curso,
      chaves: e.nivel === "medio" ? [] : cursosDoTexto(e.curso),
      cursando: "sim",
      semestres: semestresDoEstudo(e, hoje),
      unidade: e.unidade,
      ...(e.periodo && e.em && e.em <= `${Number(hoje.slice(0, 4)) - 1}${hoje.slice(4)}` ? { antigo: true } : {}),
    });
  // quem disse que não estuda agora: o que está pela metade no currículo não conta
  if (e?.situacao !== "nao") {
    const dito = lista[0];
    const todos = [{ nivel: cv.escolaridade ?? "", curso: cv.curso ?? "" }, ...(cv.estudos ?? [])];
    for (const x of todos) {
      const nivel = NIVEL_DA_ESCOLARIDADE[x.nivel];
      if (!nivel || /trancad/i.test(x.curso ?? "")) continue;
      const chaves = nivel === "medio" ? [] : cursosDoTexto(x.curso);
      // o mesmo estudo que a pessoa já disse (o mesmo nível e o mesmo curso) não conta de novo pela metade
      if (
        dito &&
        dito.nivel === nivel &&
        (!dito.curso || !chaves.length || dito.chaves.some((k) => chaves.includes(k)))
      )
        continue;
      lista.push({ nivel, curso: x.curso ?? "", chaves, cursando: "talvez", semestres: null, unidade: "periodo" });
    }
  }
  return lista;
}

/** Já terminou o nível que a vaga pede (faculdade completa ou pós; ensino médio completo), sem estudar agora? */
function formadoNoNivel(cv: CurriculoDoEstudo, niveis: NivelEstagio[]) {
  const todos = [cv.escolaridade ?? "", ...(cv.estudos ?? []).map((x) => x.nivel)];
  const pede = niveis.length ? niveis : (["superior"] as NivelEstagio[]);
  if (pede.includes("superior") && todos.some((n) => n === "superior" || n === "pos")) return "a faculdade";
  if (pede.length === 1 && pede[0] === "medio" && todos.some((n) => ["medio", "tecnico", "superior_incompleto", "superior", "pos"].includes(n)))
    return "o ensino médio";
  return null;
}

/** Como o currículo fica com a vaga de estágio: a resposta da conta e o texto do porquê. */
export type ComparacaoDoEstagio = {
  /** "sim": estuda o que a vaga pede, no período; "talvez": estuda, mas falta o período (ou só o currículo diz);
   *  "parecido": área parecida; "nao": não estuda o que a vaga pede, está fora do período ou já se formou */
  resultado: "sim" | "talvez" | "parecido" | "nao";
  /** de 0 a 1, para a nota */
  parte: number;
  detalhe: string;
  /** o estudo que valeu (para o cartão: "Estuda Ciências Contábeis · 3º período") */
  estudo: EstudoParaEstagio | null;
  /** falta o período no currículo (a pessoa pode dizer) */
  semPeriodo: boolean;
  /** por que não combina ("nao"): já se formou, estuda outra coisa, não estuda ou está fora do período */
  motivo: "formado" | "outro_estudo" | "sem_estudo" | "fora_do_periodo" | null;
  /** o que já terminou, quando o motivo é "formado" ("a faculdade", "o ensino médio") */
  formado?: string;
};

function nomeDoEstudo(e: EstudoParaEstagio) {
  if (e.nivel === "medio") return "ensino médio";
  const doCatalogo = e.chaves.map(nomeDoCurso).find(Boolean);
  return e.curso || doCatalogo || NIVEIS_ESTAGIO.find((n) => n.valor === e.nivel)!.curto;
}

/** "Estuda Ciências Contábeis · 3º período" (ou "· período não informado"). */
export function textoDoEstudo(e: EstudoParaEstagio) {
  const periodo = e.semestres ? textoDoSemestre(e.semestres, e.unidade) : null;
  return `${e.cursando === "sim" ? "Estuda" : "Cursando"} ${nomeDoEstudo(e)}${periodo ? ` · ${periodo}` : ""}`;
}

/**
 * O que a pessoa disse que estuda agora, numa linha, com o período de hoje: "Ciências Contábeis · 3º período · aulas à
 * noite"; "não" (disse que não estuda); null sem resposta. Para a IA da Triagem e a prévia do WhatsApp.
 */
export function textoDoEstudando(e: Estudando | null | undefined, hoje: string): string | null {
  if (!e) return null;
  if (e.situacao === "nao") return "não";
  const [estudo] = estudosParaEstagio({ escolaridade: null, estudando: e }, hoje);
  const turno = TURNOS_DO_ESTUDO.find((t) => t.valor === e.turno)?.aulas;
  return [textoDoEstudo(estudo).replace(/^Estuda /, ""), turno].filter(Boolean).join(" · ");
}

/** O currículo com a vaga de estágio: estuda o curso pedido, no período pedido? */
export function compararComEstagio(r: RequisitoEstagio, cv: CurriculoDoEstudo, hoje: string): ComparacaoDoEstagio {
  const estudos = estudosParaEstagio(cv, hoje).filter((e) => !r.niveis.length || r.niveis.includes(e.nivel));
  const pedidas = r.cursos.flatMap((c) => cursosDoTexto(c));
  const areas = r.parecidos ? areasDosCursos(pedidas) : [];
  const [vmin, vmax] = faixaDaVaga(r);
  const comPeriodo = Boolean(r.de || r.ate);
  const avaliar = (e: EstudoParaEstagio) => {
    const mesmo = !pedidas.length || e.chaves.some((k) => pedidas.includes(k));
    const parecido = !mesmo && areas.length > 0 && areasDosCursos(e.chaves).some((a) => areas.includes(a));
    const noPeriodo = !comPeriodo ? true : e.semestres ? e.semestres[1] >= vmin && e.semestres[0] <= vmax : null;
    return { e, mesmo, parecido, noPeriodo };
  };
  // o melhor estudo: o mesmo curso antes do parecido; no período antes de sem período; o que a pessoa disse antes
  const avaliados = estudos
    .map(avaliar)
    .filter((x) => x.mesmo || x.parecido)
    .sort(
      (a, b) =>
        Number(b.mesmo) - Number(a.mesmo) ||
        (b.noPeriodo === true ? 2 : b.noPeriodo === null ? 1 : 0) - (a.noPeriodo === true ? 2 : a.noPeriodo === null ? 1 : 0) ||
        Number(b.e.cursando === "sim") - Number(a.e.cursando === "sim"),
    );
  const melhor = avaliados[0];
  const pede = textoDoPeriodo(r);
  if (!melhor) {
    const formado = formadoNoNivel(cv, r.niveis);
    const outro = estudosParaEstagio(cv, hoje)[0];
    return {
      resultado: "nao",
      parte: 0,
      detalhe: formado
        ? `Já terminou ${formado}: estágio é só para quem está estudando`
        : outro
          ? `${textoDoEstudo(outro)}: a vaga pede ${r.cursos.length ? juntar(r.cursos) : (r.niveis.map((n) => NIVEIS_ESTAGIO.find((x) => x.valor === n)!.curto).join(" ou ") || "outro estudo")}`
          : "O currículo não diz que estuda agora",
      estudo: outro ?? null,
      semPeriodo: false,
      motivo: formado ? "formado" : outro ? "outro_estudo" : "sem_estudo",
      ...(formado ? { formado } : {}),
    };
  }
  const { e, mesmo, noPeriodo } = melhor;
  const base = textoDoEstudo(e);
  if (noPeriodo === false)
    return {
      resultado: "nao",
      parte: 0,
      detalhe: `${base}: a vaga pede ${pede}`,
      estudo: e,
      semPeriodo: false,
      motivo: "fora_do_periodo",
    };
  const semPeriodo = comPeriodo && noPeriodo === null;
  const certo = e.cursando === "sim";
  if (!mesmo)
    return {
      resultado: "parecido",
      parte: semPeriodo ? 0.6 : 0.75,
      detalhe: `${base}: área parecida com a da vaga${semPeriodo ? "; não disse o período" : ""}`,
      estudo: e,
      semPeriodo,
      motivo: null,
    };
  if (semPeriodo || !certo)
    return {
      resultado: "talvez",
      parte: semPeriodo ? 0.8 : 0.9,
      detalhe: semPeriodo
        ? `${base}; não disse o período (a vaga pede ${pede})`
        : `${base}; o currículo não diz se ainda estuda`,
      estudo: e,
      semPeriodo,
      motivo: null,
    };
  return {
    resultado: "sim",
    parte: 1,
    detalhe: base + (pede ? ` (a vaga pede ${pede})` : ""),
    estudo: e,
    semPeriodo: false,
    motivo: null,
  };
}

/** "estuda Ciências Contábeis, no 8º período", "está cursando Direito" (para uma frase). */
export function fraseDoEstudo(e: EstudoParaEstagio) {
  const periodo = e.semestres ? textoDoSemestre(e.semestres, e.unidade) : null;
  return `${e.cursando === "sim" ? "estuda" : "está cursando"} ${nomeDoEstudo(e)}${periodo ? `, no ${periodo}` : ""}`;
}

/**
 * O que a página da vaga de estágio diz a quem tem currículo (02/12/2026; claude/plano-estagio-por-periodo.md): a
 * pergunta, quando falta o período ou o currículo só mostra o estudo pela metade; o aviso, quando a pessoa não combina
 * (dá para seguir: o dado pode estar velho, e a empresa decide). Combinando, nada.
 */
export function avisoDoEstagio(
  c: ComparacaoDoEstagio,
  r: RequisitoEstagio,
): { modo: "pergunta" | "aviso"; titulo: string; texto: string; botao: string } | null {
  const pede = (textoDoEstagio(r) ?? "Para estudantes").replace(/^Para /, "para ");
  const seguir = "Você ainda pode se candidatar: a empresa decide.";
  const antes = "quem combina aparece antes para a empresa";
  if (c.resultado === "sim") {
    // disse o período há mais de um ano: o período avançou sozinho, mas pode ter trancado ou atrasado
    if (!c.estudo?.antigo) return null;
    return {
      modo: "pergunta",
      titulo: "Confira o seu período",
      texto: `Faz mais de um ano que o seu currículo diz o período, e hoje ele diz que você ${fraseDoEstudo(c.estudo)}. Ainda é isso? A vaga é ${pede}.`,
      botao: "Conferir o período",
    };
  }
  if (c.resultado !== "nao") {
    const e = c.estudo;
    if (e?.cursando === "talvez")
      return {
        modo: "pergunta",
        titulo: "Você ainda está estudando?",
        texto: `A vaga é ${pede}, e o seu currículo diz que você ${fraseDoEstudo(e)}. Diga o que você estuda agora: ${antes}.`,
        botao: "Dizer o que estudo",
      };
    if (c.semPeriodo)
      return {
        modo: "pergunta",
        titulo: "Em que período você está?",
        texto: `A vaga é ${pede}. Diga em que período (ou ano) do curso você está: ${antes}.`,
        botao: "Dizer o período",
      };
    return null;
  }
  if (c.motivo === "formado")
    return {
      modo: "aviso",
      titulo: "Esta vaga é só para quem está estudando",
      texto: `Seu currículo diz que você já terminou ${c.formado ?? "o estudo"}. Pela Lei do Estágio, só quem está estudando pode ser estagiário. Se você voltou a estudar, diga aqui para poder se candidatar.`,
      botao: "Voltei a estudar",
    };
  if (c.motivo === "fora_do_periodo" && c.estudo)
    return {
      modo: "aviso",
      titulo: "Fora do período que a vaga pede",
      texto: `A vaga é ${pede}, e o seu currículo diz que você ${fraseDoEstudo(c.estudo)}. Se mudou, atualize aqui. ${seguir}`,
      botao: "Atualizar o período",
    };
  if (c.motivo === "outro_estudo" && c.estudo)
    return {
      modo: "aviso",
      titulo: "A vaga pede outro estudo",
      texto: `A vaga é ${pede}, e o seu currículo diz que você ${fraseDoEstudo(c.estudo)}. Se mudou, atualize aqui. ${seguir}`,
      botao: "Atualizar o que estudo",
    };
  return {
    modo: "aviso",
    titulo: "Esta vaga é só para quem está estudando",
    texto: `A vaga é ${pede}, e o seu currículo não diz que você estuda agora. Pela Lei do Estágio, só quem está estudando pode ser estagiário. Se você estuda, diga aqui para poder se candidatar.`,
    botao: "Estou estudando",
  };
}

/** Hoje em Brasília (AAAA-MM-DD), para o período que avança sozinho. */
export function hojeEmBrasilia(agora: number) {
  return new Date(agora - 3 * 3600_000).toISOString().slice(0, 10);
}
