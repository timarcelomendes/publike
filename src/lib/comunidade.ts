import type { Categoria } from "@/lib/constantes";
import { ehFuncaoDoDesafio, FUNCOES_DESAFIO, funcaoDoDesafio, funcaoNaFrase, type FuncaoDesafio } from "@/lib/desafio";
import { caminhoDaFuncao, funcaoDaListaPeloCbo } from "@/lib/funcoes-das-paginas";
import { caminhoDaAreaContabil, caminhoDaBusca } from "@/lib/paginas-busca";

// A comunidade do Publike (claude/plano-comunidade.md; migração 20280114120000): uma comunidade só, com as 16 áreas do
// Desafio como filtro e a "geral" (o que vale para todas: golpe, direitos, escala, primeiro emprego). Perguntas de
// trabalho respondidas pelas Referências da área (2 anos ou mais nela, pelo currículo) e pela equipe. Quem pergunta
// não aparece.

export type AreaDaComunidade = FuncaoDesafio | "geral";

export const AREA_GERAL = "geral";

export function ehAreaDaComunidade(a: unknown): a is AreaDaComunidade {
  return a === AREA_GERAL || FUNCOES_DESAFIO.some((f) => f.id === a);
}

/** "Cozinha", "DP e fiscal"; a geral é "Todas as áreas". */
export function nomeDaArea(a: string) {
  return a === AREA_GERAL ? "Todas as áreas" : funcaoDoDesafio(a).curto;
}

/** O assunto da pergunta (a etiqueta no cartão da pergunta geral). */
export const TEMAS = {
  golpe: "Golpe",
  direitos: "Direitos",
  curriculo: "Currículo",
  entrevista: "Entrevista",
  primeiro_emprego: "Primeiro emprego",
  horario: "Horário e escala",
} as const;

export type TemaDaComunidade = keyof typeof TEMAS;

export function ehTema(t: unknown): t is TemaDaComunidade {
  return typeof t === "string" && t in TEMAS;
}

// O assunto pelas palavras da pergunta (a equipe corrige em Admin › Comunidade): o golpe antes de tudo, porque "pediram
// R$ 89 pelo curso do Jovem Aprendiz" é golpe antes de ser primeiro emprego.
const PALAVRAS_DOS_TEMAS: [TemaDaComunidade, RegExp[]][] = [
  [
    "golpe",
    [
      /\b(golpe|golpista|pediram (dinheiro|pix|r\$))/i,
      /\bcobr\w* (pra|para|pelo|pela|por|o|a)( o| a| os| as)? ?(curso|vaga|uniforme|exame|entrevista|crach[aá])/i,
      /\bpag\w* (pra|para|pelo|pela|por|o)( o| a)? ?(curso|uniforme|exame|crach[aá])|\bpag\w* (pela|pra|para a) vaga/i,
    ],
  ],
  [
    "direitos",
    [
      /\b(direitos?|demiss|demitid|rescis|fgts|seguro[- ]desemprego|f[eé]rias|d[eé]cimo|13º|aviso pr[eé]vio)/i,
      /\b(hora extra|insalubridade|carteira assinada|carteira de trabalho|registr\w* na carteira|clt)\b/i,
      /\bassin\w* (a )?(minha )?carteira\b/i,
    ],
  ],
  ["horario", [/\b(escala|12x36|6x1|5x2|hor[aá]rios?|folgas?|turnos?|plant[aã]o|jornada)\b/i]],
  ["entrevista", [/\bentrevistas?\b/i]],
  ["curriculo", [/\bcurr[ií]culos?\b/i]],
  ["primeiro_emprego", [/\b(primeiro emprego|jovem aprendiz|aprendiz|sem experi[eê]ncia|est[aá]gios?)\b/i]],
];

/** O assunto da pergunta pelas palavras dela, ou null. */
export function temaDoTexto(texto: string): TemaDaComunidade | null {
  return PALAVRAS_DOS_TEMAS.find(([, lista]) => lista.some((r) => r.test(texto)))?.[0] ?? null;
}

/** A etiqueta do cartão: a área; na geral, o assunto (ou "Todas as áreas"). */
export function etiquetaDaPergunta(p: { area: string; tema: string | null }) {
  if (p.area !== AREA_GERAL) return nomeDaArea(p.area);
  return ehTema(p.tema) ? TEMAS[p.tema] : nomeDaArea(AREA_GERAL);
}

export const PERGUNTA_MINIMA = 10;
export const PERGUNTA_MAXIMA = 300;
export const RESPOSTA_MINIMA = 10;
export const RESPOSTA_MAXIMA = 1200;

/** Uma pergunta respondida, na lista (quem respondeu primeiro; a equipe, se só ela respondeu). */
export type PerguntaRespondida = {
  id: string;
  area: string;
  tema: string | null;
  texto: string;
  respondida_em: string;
  respostas: number;
  quem: string;
  da_equipe: boolean;
  /** a área em que quem respondeu é Referência (null: a equipe) */
  funcao: string | null;
};

export type RespostaDaComunidade = {
  id: string;
  texto: string;
  da_equipe: boolean;
  quem: string;
  funcao: string | null;
  meses: number | null;
  ajudou: number;
  eu_ajudei: boolean;
  minha: boolean;
  /** publicada; a de quem olha também pendente ou retida */
  estado: string;
  criada_em: string;
};

export type PerguntaDaComunidade = {
  id: string;
  area: string;
  tema: string | null;
  texto: string;
  /** pendente (a IA revisa), no_ar, retida (a equipe olha), sugerida (só a equipe vê) */
  estado: string;
  criada_em: string;
  respondida_em: string | null;
  minha: boolean;
  posso_responder: boolean;
  respostas: RespostaDaComunidade[];
};

export type MinhaPergunta = {
  id: string;
  area: string;
  texto: string;
  estado: string;
  criada_em: string;
  respostas: number;
};

export type PerguntaParaResponder = {
  id: string;
  area: string;
  tema: string | null;
  texto: string;
  criada_em: string;
  respostas: number;
};

/** "Respondida por Carla D., Referência em atendimento" / "Respondida pela equipe Publike". */
export function quemRespondeu(p: { quem: string; da_equipe: boolean; funcao: string | null }) {
  if (p.da_equipe) return { antes: "Respondida pela", nome: "equipe Publike", depois: "" };
  return {
    antes: "Respondida por",
    nome: p.quem,
    depois: p.funcao ? `, Referência em ${funcaoNaFrase(p.funcao)}` : "",
  };
}

// ------------------------------------------------------------------ os atalhos da área

/**
 * Os caminhos de cada área para os atalhos da comunidade ("Vagas perto", "Quanto paga" e "Cursos grátis") e da página
 * da vaga: a categoria da busca (ou a página da área contábil), a função de referência pela CBO (a página da função tem
 * o salário da região pelo Novo Caged) e a trilha dos cursos grátis. Sem função ou trilha, o atalho não aparece.
 */
const ATALHOS: Record<FuncaoDesafio, { categoria: Categoria | "contabil"; cbo?: string; trilha?: string }> = {
  atendimento: { categoria: "comercio", cbo: "421125", trilha: "atendimento" },
  cozinha: { categoria: "alimentacao", cbo: "513505", trilha: "cozinha" },
  dp: { categoria: "contabil", trilha: "escritorio" },
  vendas: { categoria: "comercio", cbo: "521110", trilha: "atendimento" },
  saude: { categoria: "saude", cbo: "322205" },
  tecnologia: { categoria: "tecnologia", trilha: "tecnologia" },
  logistica: { categoria: "logistica", cbo: "414140", trilha: "producao" },
  producao: { categoria: "industria", cbo: "784205", trilha: "producao" },
  financas: { categoria: "contabil", trilha: "escritorio" },
  administrativo: { categoria: "administrativo", cbo: "411005", trilha: "escritorio" },
  limpeza: { categoria: "limpeza", cbo: "514320", trilha: "servicos" },
  beleza: { categoria: "beleza", cbo: "516110" },
  manutencao: { categoria: "manutencao", cbo: "514310", trilha: "producao" },
  portaria: { categoria: "seguranca", cbo: "517410", trilha: "servicos" },
  marketing: { categoria: "marketing" },
  rh: { categoria: "administrativo", trilha: "escritorio" },
};

export type AtalhoDaArea = { id: "vagas" | "salario" | "cursos"; nome: string; href: string };

/** Os atalhos da área (na geral, as vagas da cidade e os cursos grátis). */
export function atalhosDaArea(area: string, cidade: string): AtalhoDaArea[] {
  if (!ehFuncaoDoDesafio(area)) {
    return [
      { id: "vagas", nome: "Vagas perto", href: caminhoDaBusca("vaga", cidade) },
      { id: "cursos", nome: "Cursos grátis", href: "/cursos" },
    ];
  }
  const a = ATALHOS[area];
  const funcao = funcaoDaListaPeloCbo(a.cbo);
  const lista: AtalhoDaArea[] = [
    {
      id: "vagas",
      nome: "Vagas perto",
      href: a.categoria === "contabil" ? caminhoDaAreaContabil(cidade) : caminhoDaBusca("vaga", cidade, a.categoria),
    },
  ];
  if (funcao) lista.push({ id: "salario", nome: "Quanto paga", href: caminhoDaFuncao(cidade, funcao.slug) });
  lista.push({ id: "cursos", nome: "Cursos grátis", href: a.trilha ? `/cursos?trilha=${a.trilha}` : "/cursos" });
  return lista;
}
