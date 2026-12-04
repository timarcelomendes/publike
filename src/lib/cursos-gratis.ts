// Cursos grátis por função (claude/plano-cursos-gratis.md; 04/12/2026, Marcelo: "fazê-los voltar não necessariamente
// por vagas", "orgânico e sem custos", "dentro de capacidade e emprego"). Uma lista curada, no código: cada curso foi
// aberto no site oficial na data de `conferido`, e o que não abrir mais sai daqui. Só entra curso grátis do começo ao
// fim (o "grátis" que cobra o certificado fica de fora). NR, empilhadeira, vigilante, brigadista e primeiros socorros
// não entram: o curso que a vaga aceita tem parte prática e não é o online grátis.

export type TrilhaId =
  | "atendimento"
  | "escritorio"
  | "producao"
  | "servicos"
  | "cozinha"
  | "primeiro-emprego"
  | "tecnologia";

export type Trilha = {
  id: TrilhaId;
  nome: string;
  /** para quem é ("vendedor, atendente, operador de caixa…") */
  para: string;
};

export type CursoGratis = {
  /** a chave no código (o "pôr no currículo" e a contagem) */
  chave: string;
  nome: string;
  instituicao: string;
  horas: number | null;
  /** o que a pessoa recebe ao concluir */
  certificado: "certificado" | "declaracao";
  online: true;
  url: string;
  /** a data (AAAA-MM-DD) em que o link foi aberto e conferido */
  conferido: string;
  trilhas: TrilhaId[];
  /** uma linha sobre o curso */
  sobre: string;
  /** os cursos que o "O que abre mais vagas" testa (CURSOS_DAS_VAGAS) e este cobre */
  cobre?: string[];
};

export const TRILHAS: Trilha[] = [
  {
    id: "atendimento",
    nome: "Vendas, atendimento e caixa",
    para: "vendedor, atendente, operador de caixa, balconista, recepção de loja",
  },
  {
    id: "escritorio",
    nome: "Escritório e administrativo",
    para: "auxiliar administrativo, assistente, recepcionista, contábil, RH",
  },
  {
    id: "producao",
    nome: "Produção, estoque e logística",
    para: "auxiliar de produção, estoquista, conferente, motorista, obras",
  },
  {
    id: "servicos",
    nome: "Serviços gerais, limpeza e cuidado",
    para: "serviços gerais, diarista, porteiro, cuidador",
  },
  {
    id: "cozinha",
    nome: "Cozinha e alimentação",
    para: "auxiliar de cozinha, cozinheiro, garçom, padaria, lanchonete",
  },
  {
    id: "primeiro-emprego",
    nome: "Primeiro emprego e jovem aprendiz",
    para: "quem está começando ou voltando ao mercado",
  },
  { id: "tecnologia", nome: "Tecnologia", para: "suporte, desenvolvimento, dados e inteligência artificial" },
];

const BRADESCO = "Fundação Bradesco";
const SEBRAE = "Sebrae";
const EVG = "Escola Virtual do Governo";

export const CURSOS: CursoGratis[] = [
  {
    chave: "sebrae-atendimento",
    nome: "Atendimento ao Cliente",
    instituicao: SEBRAE,
    horas: 8,
    certificado: "certificado",
    online: true,
    url: "https://loja.sebrae.com.br/atendimento-ao-cliente-1-372000017766",
    conferido: "2026-12-04",
    trilhas: ["atendimento", "cozinha", "servicos", "primeiro-emprego"],
    sobre: "Como receber, ouvir e resolver o que o cliente precisa.",
  },
  {
    chave: "sebrae-vendas",
    nome: "Comunicação no processo de vendas",
    instituicao: SEBRAE,
    horas: 7,
    certificado: "certificado",
    online: true,
    url: "https://loja.sebrae.com.br/comunicac-o-no-processo-de-vendas-para-pequenos-negocios-1-372000053300",
    conferido: "2026-12-04",
    trilhas: ["atendimento"],
    sobre: "O que falar em cada etapa da venda, do primeiro contato ao fechamento.",
  },
  {
    chave: "bradesco-excel",
    nome: "Excel na Prática",
    instituicao: BRADESCO,
    horas: 16,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/excel-na-pratica",
    conferido: "2026-12-04",
    trilhas: ["escritorio", "producao", "atendimento"],
    sobre: "Planilhas do zero: fórmulas, tabelas e gráficos, no seu ritmo.",
    cobre: ["Excel", "Informática"],
  },
  {
    chave: "bradesco-word",
    nome: "Word na Prática",
    instituicao: BRADESCO,
    horas: 16,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/word-na-pratica",
    conferido: "2026-12-04",
    trilhas: ["escritorio"],
    sobre: "Documentos, cartas e relatórios bem formatados.",
    cobre: ["Informática"],
  },
  {
    chave: "bradesco-powerpoint",
    nome: "PowerPoint na Prática",
    instituicao: BRADESCO,
    horas: 16,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/powerpoint-na-pratica",
    conferido: "2026-12-04",
    trilhas: ["escritorio"],
    sobre: "Apresentações simples e claras.",
  },
  {
    chave: "evg-excel",
    nome: "Introdução ao Excel",
    instituicao: EVG,
    horas: 25,
    certificado: "certificado",
    online: true,
    url: "https://www.escolavirtual.gov.br/cursos/introducao-ao-excel",
    conferido: "2026-12-04",
    trilhas: ["escritorio"],
    sobre: "O Excel do básico, com certificado do governo federal.",
    cobre: ["Excel"],
  },
  {
    chave: "bradesco-comunicacao-escrita",
    nome: "Comunicação Escrita: Ortografia, Gramática e Texto",
    instituicao: BRADESCO,
    horas: 16,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/comunicacao_escrita",
    conferido: "2026-12-04",
    trilhas: ["escritorio", "primeiro-emprego"],
    sobre: "Escrever e-mails e mensagens de trabalho sem erro.",
  },
  {
    chave: "evg-portugues",
    nome: "Português: Interpretação de Texto e Regras Gramaticais",
    instituicao: EVG,
    horas: 40,
    certificado: "certificado",
    online: true,
    url: "https://www.escolavirtual.gov.br/cursos/portugues-interpretacao-de-texto-e-emprego-de-regras-gramaticais",
    conferido: "2026-12-04",
    trilhas: ["primeiro-emprego", "escritorio"],
    sobre: "Ler e escrever melhor, com certificado do governo federal.",
  },
  {
    chave: "evg-organizacao",
    nome: "Planejamento e Organização Pessoal no Trabalho",
    instituicao: EVG,
    horas: 20,
    certificado: "certificado",
    online: true,
    url: "https://www.escolavirtual.gov.br/cursos/planejamento-e-organizacao-pessoal-no-trabalho",
    conferido: "2026-12-04",
    trilhas: ["producao", "servicos", "escritorio"],
    sobre: "Organizar a rotina e dar conta das tarefas do dia.",
  },
  {
    chave: "anvisa-manipulacao",
    nome: "Boas Práticas de Manipulação em Serviços de Alimentação",
    instituicao: "Anvisa (Escola Virtual do Governo)",
    horas: 12,
    certificado: "certificado",
    online: true,
    url: "https://www.escolavirtual.gov.br/cursos/boas-praticas-de-manipulacao-em-servicos-de-alimentacao",
    conferido: "2026-12-04",
    trilhas: ["cozinha"],
    sobre: "Higiene e segurança dos alimentos, do recebimento ao prato.",
    cobre: ["Manipulação de alimentos"],
  },
  {
    chave: "bradesco-novo-emprego",
    nome: "Como Conseguir um Novo Emprego",
    instituicao: BRADESCO,
    horas: 4,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/Como-Conseguir-um-Novo-Emprego",
    conferido: "2026-12-04",
    trilhas: ["primeiro-emprego", "servicos", "producao", "cozinha"],
    sobre: "Currículo, entrevista e onde procurar vaga.",
  },
  {
    chave: "bradesco-ia-emprego",
    nome: "IA para seu novo emprego: do currículo à entrevista",
    instituicao: BRADESCO,
    horas: 2,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/iaempregos",
    conferido: "2026-12-04",
    trilhas: ["primeiro-emprego", "tecnologia"],
    sobre: "Usar a inteligência artificial para preparar o currículo e a entrevista.",
  },
  {
    chave: "bradesco-desenvolvimento",
    nome: "Desenvolvimento Profissional",
    instituicao: BRADESCO,
    horas: 8,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/desenvolvimento-profissional",
    conferido: "2026-12-04",
    trilhas: ["atendimento", "servicos", "producao", "primeiro-emprego"],
    sobre: "Postura, trabalho em equipe e como crescer no emprego.",
  },
  {
    chave: "bradesco-educacao-financeira",
    nome: "Educação Financeira",
    instituicao: BRADESCO,
    horas: 4,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/educacao-financeira",
    conferido: "2026-12-04",
    trilhas: ["primeiro-emprego", "atendimento"],
    sobre: "Organizar o salário, sair das dívidas e guardar um pouco.",
  },
  {
    chave: "evg-financas",
    nome: "Gestão de Finanças Pessoais",
    instituicao: EVG,
    horas: 20,
    certificado: "certificado",
    online: true,
    url: "https://www.escolavirtual.gov.br/cursos/gestao-de-financas-pessoais",
    conferido: "2026-12-04",
    trilhas: ["servicos"],
    sobre: "Orçamento da casa e planejamento do dinheiro.",
  },
  {
    chave: "trabalhador-40",
    nome: "Escola do Trabalhador 4.0: letramento digital, Office, programação e IA",
    instituicao: "Ministério do Trabalho e Microsoft",
    horas: null,
    certificado: "certificado",
    online: true,
    url: "https://gov.br/escoladotrabalhador40",
    conferido: "2026-12-04",
    trilhas: ["tecnologia", "primeiro-emprego", "escritorio"],
    sobre: "Do básico do computador à programação, com certificado do Ministério do Trabalho e da Microsoft.",
    cobre: ["Informática"],
  },
  {
    chave: "bradesco-fluencia-ia",
    nome: "FluêncIA em Inteligência Artificial",
    instituicao: BRADESCO,
    horas: 4,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/fluencia",
    conferido: "2026-12-04",
    trilhas: ["tecnologia"],
    sobre: "O que a IA faz, como usar bem e com cuidado.",
  },
  {
    chave: "bradesco-ai900",
    nome: "AI-900: Fundamentos de IA no Azure",
    instituicao: BRADESCO,
    horas: 16,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/AI900Azure",
    conferido: "2026-12-04",
    trilhas: ["tecnologia"],
    sobre: "Base para a certificação AI-900 da Microsoft.",
  },
  {
    chave: "bradesco-github",
    nome: "Soluções de IA no GitHub",
    instituicao: BRADESCO,
    horas: 15,
    certificado: "certificado",
    online: true,
    url: "https://www.ev.org.br/cursos/github",
    conferido: "2026-12-04",
    trilhas: ["tecnologia"],
    sobre: "GitHub e o Copilot no dia a dia de quem programa.",
  },
];

const TRILHA_POR_ID = new Map(TRILHAS.map((t) => [t.id, t]));
const CURSO_POR_CHAVE = new Map(CURSOS.map((c) => [c.chave, c]));

export function trilha(id: string | null | undefined): Trilha | null {
  return (id && TRILHA_POR_ID.get(id as TrilhaId)) || null;
}

export function cursoGratis(chave: string | null | undefined): CursoGratis | null {
  return (chave && CURSO_POR_CHAVE.get(chave)) || null;
}

/** Os cursos de uma trilha, na ordem da lista. */
export function cursosDaTrilha(id: TrilhaId): CursoGratis[] {
  return CURSOS.filter((c) => c.trilhas.includes(id));
}

/**
 * A trilha pela função (o código da CBO, 6 dígitos), pela família (os 4 primeiros). Sem função, ou fora das famílias
 * daqui, "Primeiro emprego".
 */
const FAMILIAS: [TrilhaId, string[]][] = [
  [
    "escritorio",
    ["4101", "4102", "4110", "4121", "4122", "4131", "4132", "4151", "4152", "4221", "4222", "2522", "2524", "3511"],
  ],
  ["atendimento", ["5201", "5211", "5241", "5242", "5243", "4211", "4223", "3541", "5161", "5191"]],
  ["cozinha", ["5131", "5132", "5134", "5135", "8483", "8484", "8485", "8486"]],
  [
    "producao",
    ["4141", "4142", "7821", "7822", "7823", "7824", "7825", "7826", "7827", "7828", "7832", "7841", "7842"],
  ],
  ["producao", ["7152", "7155", "7156", "7166", "7170", "7241", "7311", "8621"]],
  ["servicos", ["5121", "5141", "5142", "5143", "5162", "5163", "5173", "5174", "5199"]],
  ["tecnologia", ["2121", "2122", "2123", "2124", "3171", "3172", "2142"]],
];
const TRILHA_DA_FAMILIA = new Map(FAMILIAS.flatMap(([id, l]) => l.map((f) => [f, id] as const)));

export function trilhaDaFuncao(cbo: string | null | undefined): TrilhaId {
  const familia = String(cbo ?? "").replace(/\D/g, "").slice(0, 4);
  return TRILHA_DA_FAMILIA.get(familia) ?? "primeiro-emprego";
}

/** O curso grátis para um curso que as vagas citam ("Excel", "Manipulação de alimentos"), o primeiro da lista. */
export function cursoGratisPara(nomeNasVagas: string | null | undefined): CursoGratis | null {
  if (!nomeNasVagas) return null;
  return CURSOS.find((c) => c.cobre?.includes(nomeNasVagas)) ?? null;
}

/** O texto que entra no currículo: "Excel na Prática (Fundação Bradesco, 16h, 2026)", até 80 letras. */
export function textoNoCurriculo(c: CursoGratis, ano: number): string {
  const completo = `${c.nome} (${c.instituicao}${c.horas ? `, ${c.horas}h` : ""}, ${ano})`;
  if (completo.length <= 80) return completo;
  const curto = `${c.nome} (${c.instituicao}, ${ano})`;
  return curto.length <= 80 ? curto : `${c.nome.slice(0, 80 - 8)} (${ano})`;
}

/** O curso já está no currículo (pelo nome, sem acento nem maiúscula). */
export function jaNoCurriculo(c: CursoGratis, cursos: string[] | null | undefined): boolean {
  const simples = (t: string) =>
    t
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  const nome = simples(c.nome.split(":")[0]);
  return (cursos ?? []).some((x) => simples(x).includes(nome));
}

/** "16h · certificado" */
export function detalhesDoCurso(c: CursoGratis): string {
  const papel = c.certificado === "certificado" ? "com certificado" : "com declaração";
  return [c.horas ? `${c.horas}h` : null, "online", papel].filter(Boolean).join(" · ");
}

/** Os cursos de quem ainda não disse a profissão (o WhatsApp e a busca sem nada). */
export const CURSOS_DE_COMECO = ["bradesco-novo-emprego", "sebrae-atendimento", "bradesco-excel"];

/** A trilha pelo que a pessoa escreveu ("curso de cozinha", "auxiliar administrativo", "garçom"), ou null. */
export function trilhaPeloTexto(texto: string): TrilhaId | null {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/cozinh|aliment|culinar|padar|confeit|garcom|lanchonete|restaurante|chapeiro|pizza|churrasq/.test(t))
    return "cozinha";
  if (/inform[a-z]*|computador|excel|word|administra|escritorio|secretar|recepc|contab|\brh\b|recursos humanos/.test(t))
    return "escritorio";
  if (/venda|vendedor|atendi|caixa|comercio|loja|balconista|repositor|telemarketing/.test(t)) return "atendimento";
  if (/programa|tecnologia|\bti\b|dados|inteligencia artificial|\bia\b|desenvolv|suporte tecnico|software/.test(t))
    return "tecnologia";
  if (/estoque|logistic|produc|fabrica|industria|motorista|obra|pedreiro|conferente|empilhadeira|ajudante/.test(t))
    return "producao";
  if (/limpeza|servicos gerais|diarista|portar|porteiro|cuidador|domestic|zelador|faxin|jardineiro/.test(t))
    return "servicos";
  if (/jovem aprendiz|aprendiz|primeiro emprego|estagi|curriculo|entrevista/.test(t)) return "primeiro-emprego";
  return null;
}
