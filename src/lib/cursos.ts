// Os cursos e as áreas para o estágio (02/12/2026; migração 20271120120000; claude/plano-estagio-por-periodo.md). O
// currículo diz o curso do jeito da pessoa ("Bacharelado em Ciências Contábeis", "Técnico em Contabilidade",
// "Tecnólogo em Processos Gerenciais (em andamento)"), e a vaga, do jeito da empresa ("Contabilidade"). Os dois viram a
// mesma chave por este catálogo, e cada chave tem a área (para "ou áreas parecidas").
//
// O banco tem o mesmo catálogo (privado.cursos_do_texto, na migração): a regra é a mesma dos dois lados, e
// scripts/testar-estagio.ts confere que dão a mesma chave. Mudou aqui? Mude lá (e rode o teste).
//
// A regra: o texto sem acento, em minúsculas, só letras e números separados por espaço; o termo casa com a palavra
// inteira ("direito" não casa com "direitos"), e o termo com * no fim casa com o começo da palavra ("contab*": contábeis,
// contabilidade, contábil). `exceto`: com um desses termos no texto, o curso não vale ("medicina veterinária" não é
// medicina).

export type AreaDeCurso =
  | "gestao"
  | "comunicacao"
  | "direito"
  | "saude"
  | "ti"
  | "engenharia"
  | "educacao"
  | "humanas"
  | "servicos"
  | "agrarias";

export type CursoDoCatalogo = { chave: string; nome: string; area: AreaDeCurso; termos: string[]; exceto?: string[] };

export const CATALOGO_DE_CURSOS: CursoDoCatalogo[] = [
  // gestão e negócios
  {
    chave: "administracao",
    nome: "Administração",
    area: "gestao",
    termos: ["administracao", "adm", "gestao empresarial", "processos gerenciais", "gestao comercial", "gestao de negocios"],
  },
  { chave: "contabeis", nome: "Ciências Contábeis", area: "gestao", termos: ["contab*"] },
  { chave: "economia", nome: "Economia", area: "gestao", termos: ["economia", "ciencias economicas"] },
  {
    chave: "rh",
    nome: "Gestão de Recursos Humanos",
    area: "gestao",
    termos: ["recursos humanos", "rh", "gestao de pessoas", "dho"],
  },
  { chave: "logistica", nome: "Logística", area: "gestao", termos: ["logistica"] },
  { chave: "financas", nome: "Gestão Financeira", area: "gestao", termos: ["gestao financeira", "financas"] },
  { chave: "comercio_exterior", nome: "Comércio Exterior", area: "gestao", termos: ["comercio exterior"] },
  { chave: "secretariado", nome: "Secretariado", area: "gestao", termos: ["secretariado"] },
  // comunicação
  { chave: "marketing", nome: "Marketing", area: "comunicacao", termos: ["marketing"] },
  { chave: "jornalismo", nome: "Jornalismo", area: "comunicacao", termos: ["jornalismo"] },
  { chave: "publicidade", nome: "Publicidade e Propaganda", area: "comunicacao", termos: ["publicidade", "propaganda"] },
  { chave: "design", nome: "Design", area: "comunicacao", termos: ["design"] },
  { chave: "relacoes_publicas", nome: "Relações Públicas", area: "comunicacao", termos: ["relacoes publicas"] },
  {
    chave: "audiovisual",
    nome: "Audiovisual",
    area: "comunicacao",
    termos: ["audiovisual", "cinema", "radio e tv", "multimidia"],
  },
  {
    chave: "comunicacao",
    nome: "Comunicação Social",
    area: "comunicacao",
    termos: ["comunicacao social", "comunicacao empresarial", "comunicacao institucional"],
  },
  // direito
  { chave: "direito", nome: "Direito", area: "direito", termos: ["direito", "juridic*"] },
  // saúde
  { chave: "enfermagem", nome: "Enfermagem", area: "saude", termos: ["enfermagem"] },
  { chave: "farmacia", nome: "Farmácia", area: "saude", termos: ["farmacia"] },
  { chave: "fisioterapia", nome: "Fisioterapia", area: "saude", termos: ["fisioterapia"] },
  { chave: "nutricao", nome: "Nutrição", area: "saude", termos: ["nutricao"] },
  { chave: "biomedicina", nome: "Biomedicina", area: "saude", termos: ["biomedicina"] },
  { chave: "odontologia", nome: "Odontologia", area: "saude", termos: ["odontologia", "saude bucal"] },
  { chave: "medicina", nome: "Medicina", area: "saude", termos: ["medicina"], exceto: ["veterinaria"] },
  { chave: "psicologia", nome: "Psicologia", area: "saude", termos: ["psicologia"] },
  { chave: "radiologia", nome: "Radiologia", area: "saude", termos: ["radiologia"] },
  {
    chave: "analises_clinicas",
    nome: "Análises Clínicas",
    area: "saude",
    termos: ["analises clinicas", "patologia clinica"],
  },
  { chave: "estetica", nome: "Estética e Cosmética", area: "saude", termos: ["estetica", "cosmetologia"] },
  {
    chave: "gestao_saude",
    nome: "Gestão em Saúde",
    area: "saude",
    termos: ["gestao em saude", "gestao hospitalar", "saude publica"],
  },
  // tecnologia
  {
    chave: "ads",
    nome: "Análise e Desenvolvimento de Sistemas",
    area: "ti",
    termos: ["analise e desenvolvimento de sistemas", "ads", "desenvolvimento de sistemas"],
  },
  { chave: "sistemas_informacao", nome: "Sistemas de Informação", area: "ti", termos: ["sistemas de informacao"] },
  { chave: "computacao", nome: "Ciência da Computação", area: "ti", termos: ["computacao"] },
  { chave: "engenharia_software", nome: "Engenharia de Software", area: "ti", termos: ["engenharia de software"] },
  { chave: "redes", nome: "Redes de Computadores", area: "ti", termos: ["redes de computadores"] },
  {
    chave: "informatica",
    nome: "Informática",
    area: "ti",
    termos: ["informatica", "tecnologia da informacao", "ti", "gestao da informacao"],
  },
  // engenharias e exatas aplicadas
  { chave: "engenharia_civil", nome: "Engenharia Civil", area: "engenharia", termos: ["engenharia civil", "edificacoes"] },
  {
    chave: "engenharia_eletrica",
    nome: "Engenharia Elétrica",
    area: "engenharia",
    termos: ["engenharia eletrica", "eletrotecnica"],
  },
  {
    chave: "engenharia_mecanica",
    nome: "Engenharia Mecânica",
    area: "engenharia",
    termos: ["engenharia mecanica", "mecanica"],
  },
  { chave: "engenharia_producao", nome: "Engenharia de Produção", area: "engenharia", termos: ["engenharia de producao"] },
  {
    chave: "engenharia_ambiental",
    nome: "Engenharia Ambiental",
    area: "engenharia",
    termos: ["engenharia ambiental", "gestao ambiental", "meio ambiente"],
  },
  { chave: "quimica", nome: "Química", area: "engenharia", termos: ["quimica"] },
  { chave: "mecatronica", nome: "Mecatrônica", area: "engenharia", termos: ["mecatronica", "automacao"] },
  { chave: "seguranca_trabalho", nome: "Segurança do Trabalho", area: "engenharia", termos: ["seguranca do trabalho"] },
  { chave: "arquitetura", nome: "Arquitetura e Urbanismo", area: "engenharia", termos: ["arquitetura"] },
  { chave: "eletronica", nome: "Eletrônica", area: "engenharia", termos: ["eletronica"] },
  // educação e ciências
  { chave: "pedagogia", nome: "Pedagogia", area: "educacao", termos: ["pedagogia"] },
  { chave: "letras", nome: "Letras", area: "educacao", termos: ["letras"] },
  { chave: "historia", nome: "História", area: "educacao", termos: ["historia"] },
  { chave: "geografia", nome: "Geografia", area: "educacao", termos: ["geografia"] },
  { chave: "matematica", nome: "Matemática", area: "educacao", termos: ["matematica"] },
  { chave: "fisica", nome: "Física", area: "educacao", termos: ["fisica"], exceto: ["educacao fisica"] },
  { chave: "biologia", nome: "Ciências Biológicas", area: "educacao", termos: ["biologia", "ciencias biologicas"] },
  { chave: "educacao_fisica", nome: "Educação Física", area: "educacao", termos: ["educacao fisica"] },
  { chave: "filosofia", nome: "Filosofia", area: "educacao", termos: ["filosofia"] },
  // humanas
  { chave: "servico_social", nome: "Serviço Social", area: "humanas", termos: ["servico social"] },
  { chave: "ciencias_sociais", nome: "Ciências Sociais", area: "humanas", termos: ["ciencias sociais", "sociologia"] },
  { chave: "teologia", nome: "Teologia", area: "humanas", termos: ["teologia"] },
  // serviços
  { chave: "gastronomia", nome: "Gastronomia", area: "servicos", termos: ["gastronomia"] },
  { chave: "hotelaria", nome: "Hotelaria", area: "servicos", termos: ["hotelaria"] },
  { chave: "turismo", nome: "Turismo", area: "servicos", termos: ["turismo"] },
  { chave: "eventos", nome: "Eventos", area: "servicos", termos: ["eventos"] },
  { chave: "moda", nome: "Moda", area: "servicos", termos: ["moda"] },
  // agrárias
  { chave: "agronomia", nome: "Agronomia", area: "agrarias", termos: ["agronomia", "engenharia agronomica"] },
  { chave: "zootecnia", nome: "Zootecnia", area: "agrarias", termos: ["zootecnia"] },
  { chave: "veterinaria", nome: "Medicina Veterinária", area: "agrarias", termos: ["veterinaria"] },
  { chave: "agronegocio", nome: "Agronegócio", area: "agrarias", termos: ["agronegocio*"] },
  { chave: "agropecuaria", nome: "Agropecuária", area: "agrarias", termos: ["agropecuari*", "agricola"] },
];

const POR_CHAVE = new Map(CATALOGO_DE_CURSOS.map((c) => [c.chave, c]));

/** Os nomes para sugerir no campo do curso (vaga e currículo). */
export const NOMES_DE_CURSOS = [...new Set(CATALOGO_DE_CURSOS.map((c) => c.nome))].sort((a, b) =>
  a.localeCompare(b, "pt-BR"),
);

/** " ciencias contabeis 3 periodo ": sem acento, minúsculas, só letras e números, com espaço nas pontas. */
export function textoDoCurso(texto: string | null | undefined) {
  const t = (texto ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${t} `;
}

function temTermo(texto: string, termo: string) {
  return termo.endsWith("*") ? texto.includes(` ${termo.slice(0, -1)}`) : texto.includes(` ${termo} `);
}

/**
 * As chaves dos cursos do texto, na ordem do catálogo ("Administração em Turismo": administracao e turismo). Sem curso
 * do catálogo, a chave é o próprio texto ("texto:teologia sistematica"), para o mesmo nome casar com o mesmo nome.
 */
export function cursosDoTexto(texto: string | null | undefined): string[] {
  const t = textoDoCurso(texto);
  if (!t.trim()) return [];
  const achados = CATALOGO_DE_CURSOS.filter(
    (c) => c.termos.some((x) => temTermo(t, x)) && !(c.exceto ?? []).some((x) => temTermo(t, x)),
  ).map((c) => c.chave);
  return achados.length ? achados : [`texto:${t.trim()}`];
}

/** As áreas das chaves (sem repetir; a chave de texto não tem área). */
export function areasDosCursos(chaves: string[]): AreaDeCurso[] {
  return [...new Set(chaves.flatMap((k) => (POR_CHAVE.get(k)?.area ? [POR_CHAVE.get(k)!.area] : [])))];
}

/** O nome do curso no catálogo ("contabeis" → "Ciências Contábeis"), ou null. */
export function nomeDoCurso(chave: string) {
  return POR_CHAVE.get(chave)?.nome ?? null;
}
