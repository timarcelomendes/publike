// As exigências que a lei não deixa pôr numa vaga (CLT, art. 373-A; Lei 9.029/1995) e a vaga afirmativa (02/12/2026,
// Marcelo: "o anunciante quando citar algo discriminatório, seja barrado, e homem ou mulher, masculino ou feminino,
// exigir que coloque vaga afirmativa, seria um aceite da empresa para qualquer alegação jurídica").
//
// Dois tipos de achado:
// - barrado: idade máxima ou faixa de idade (fora do Jovem Aprendiz, de 14 a 24 anos), aparência, estado civil, filhos
//   ou gravidez, religião, cor da pele, orientação sexual e "não aceitamos" um grupo. Não publica: tira o trecho.
// - grupo: a vaga é só para um sexo ou um grupo (mulheres, homens, pessoas negras, 50+, LGBTQIA+, pessoas trans).
//   Publica se a empresa tirar o trecho, declarar a vaga afirmativa (com o aceite) ou disser que a natureza da atividade
//   exige (com a justificativa e o aceite; a equipe confere antes de ir ao ar). Só homens não é vaga afirmativa.
// O título no feminino ou no masculino ("Vendedora") não barra: a tela sugere o neutro ("Vendedor(a)").
// PcD fica de fora: a vaga exclusiva para PCD é a Lei de Cotas e tem o campo dela.
//
// Sem servidor: vale no formulário e no servidor. Antes de barrar, o servidor confirma com a IA o que as regras acharam
// (src/lib/servidor/exigencias.ts): "moda feminina" e "corte masculino" falam do produto e do serviço, não de quem
// vai trabalhar.

export const GRUPOS_AFIRMATIVOS = [
  { valor: "mulheres", nome: "Mulheres", texto: "mulheres" },
  { valor: "pessoas_negras", nome: "Pessoas negras", texto: "pessoas negras" },
  { valor: "pessoas_50_mais", nome: "Pessoas com 50 anos ou mais", texto: "pessoas com 50 anos ou mais" },
  { valor: "lgbtqia", nome: "Pessoas LGBTQIA+", texto: "pessoas LGBTQIA+" },
  { valor: "pessoas_trans", nome: "Pessoas trans e travestis", texto: "pessoas trans e travestis" },
] as const;

export type GrupoAfirmativo = (typeof GRUPOS_AFIRMATIVOS)[number]["valor"];
export const VALORES_AFIRMATIVA = GRUPOS_AFIRMATIVOS.map((g) => g.valor) as [GrupoAfirmativo, ...GrupoAfirmativo[]];

export function grupoAfirmativo(valor: string | null | undefined) {
  return GRUPOS_AFIRMATIVOS.find((g) => g.valor === valor) ?? null;
}

/** A justificativa da natureza da atividade: o mínimo e o máximo de letras (o banco confere o mesmo). */
export const NATUREZA_MIN = 20;
export const NATUREZA_MAX = 400;

/**
 * O que a empresa aceita ao declarar (a versão vai junto no banco, em privado.aceites_da_vaga, com o texto inteiro: a
 * migração 20271121120000 tem o mesmo texto, e scripts/testar-exigencias.ts confere que os dois são iguais).
 */
export const VERSAO_DO_ACEITE = "v1";

export function textoDoAceite(tipo: "afirmativa" | "natureza", grupo?: string | null) {
  if (tipo === "afirmativa")
    return (
      `Declaro que esta é uma vaga afirmativa para ${grupoAfirmativo(grupo)?.texto ?? "um grupo"}, criada para ampliar o ` +
      "acesso desse grupo ao trabalho. Assumo toda a responsabilidade por ela, inclusive por qualquer reclamação ou " +
      "processo, e o Publike só publica o anúncio."
    );
  return (
    "Declaro que a natureza da atividade exige o que está no anúncio, pelo motivo que escrevi. Assumo toda a " +
    "responsabilidade por essa exigência, inclusive por qualquer reclamação ou processo, e o Publike só publica o " +
    "anúncio, depois de a equipe conferir."
  );
}

export type TipoDeExigencia =
  | "sexo"
  | "grupo"
  | "idade"
  | "aparencia"
  | "familia"
  | "religiao"
  | "cor"
  | "orientacao"
  | "exclusao";

export type CampoDaVaga = "titulo" | "descricao" | "beneficios" | "horario";

export type Exigencia = {
  tipo: TipoDeExigencia;
  campo: CampoDaVaga;
  /** o trecho como está escrito (com os parênteses em volta, quando ele está entre parênteses) */
  trecho: string;
  /** de quem a vaga fala, no "grupo" e no "sexo": o grupo da vaga afirmativa ("homens" não pode ser) */
  grupo?: GrupoAfirmativo | "homens";
  /** true: não publica de jeito nenhum; false: pede a escolha (tirar, vaga afirmativa ou natureza da atividade) */
  barrada: boolean;
};

/** O nome de cada tipo, para a pessoa entender por que o trecho foi marcado ("por idade"). */
const NOMES_DAS_EXIGENCIAS: Record<TipoDeExigencia, string> = {
  sexo: "sexo",
  grupo: "grupo",
  idade: "idade",
  aparencia: "aparência",
  familia: "estado civil, filhos ou gravidez",
  religiao: "religião",
  cor: "cor",
  orientacao: "orientação sexual",
  exclusao: "grupo",
};

const NOMES_DOS_GRUPOS: Record<GrupoAfirmativo | "homens", string> = {
  mulheres: "sexo",
  homens: "sexo",
  pessoas_negras: "cor",
  pessoas_50_mais: "idade",
  lgbtqia: "orientação sexual",
  pessoas_trans: "identidade de gênero",
};

/** Por que o trecho foi marcado, em uma ou duas palavras ("sexo", "idade", "cor"), para "escolher quem trabalha por…". */
export function nomeDaExigencia(e: Pick<Exigencia, "tipo" | "grupo" | "trecho">): string {
  if (e.grupo) return NOMES_DOS_GRUPOS[e.grupo];
  if (e.tipo !== "exclusao") return NOMES_DAS_EXIGENCIAS[e.tipo];
  const t = semAcentoMesmoTamanho(e.trecho);
  if (/mulher|homen/.test(t)) return "sexo";
  if (/idos/.test(t)) return "idade";
  if (/deficien|pcd/.test(t)) return "deficiência";
  if (/gay|lesbic|homossex|lgbt/.test(t)) return "orientação sexual";
  if (/trans|travest/.test(t)) return "identidade de gênero";
  if (/negr/.test(t)) return "cor";
  if (/tatuad/.test(t)) return "aparência";
  return "grupo de pessoas";
}

/**
 * O texto sem acento e em minúsculas, do mesmo tamanho (cada posição continua a mesma): assim o trecho achado sai do
 * texto original como a pessoa escreveu.
 */
export function semAcentoMesmoTamanho(texto: string) {
  let saida = "";
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const base = c.normalize("NFD").replace(/[̀-ͯ]/g, "");
    const minuscula = base.length === 1 ? base.toLowerCase() : c.toLowerCase();
    saida += minuscula.length === 1 ? minuscula : c;
  }
  return saida;
}

// quem: "para", "só", "somente", "exclusiva para", "preferencialmente"...
const QUEM = String.raw`(?:para|so|somente|apenas|exclusivamente|exclusiv[ao]s?(?:\s+para)?|preferencialmente|de\s+preferencia|preferencia\s+(?:por|para|a)|vagas?\s+(?:para|de|exclusiva\s+para))`;
const MULHERES = String.raw`(?:mulher|mulheres|mocas?|senhoras?|meninas?)`;
const HOMENS = String.raw`(?:homem|homens|rapaz|rapazes|senhores|meninos?)`;
// "Idade até 30 anos", "Ter no máximo 35 anos", "com até 30 anos": a palavra de antes faz parte do trecho
const ANTES_DA_IDADE = String.raw`(?:(?:idade|ter|tenha|com)\s*:?\s*(?:de\s+)?)?`;
// "de experiência", "de casa", "de empresa": não é idade
const NAO_E_IDADE = String.raw`(?!\s+(?:de\s+|na\s+|no\s+)?(?:experiencia|atuacao|casa|empresa|mercado|trabalho|carteira|servico|funcao|area|registro|contrato|garantia))`;

type Regra = {
  tipo: TipoDeExigencia;
  padrao: RegExp;
  /** o que fazer com o achado: null descarta (é permitido no contexto) */
  ler: (m: RegExpExecArray, contexto: ContextoDaVaga) => Pick<Exigencia, "barrada" | "grupo"> | null;
};

export type ContextoDaVaga = {
  /** o tipo de contratação: no Jovem Aprendiz, a idade de 14 a 24 anos é a da lei */
  regime?: string | null;
};

const aprendiz = (c: ContextoDaVaga) => c.regime === "aprendiz";
const dentroDoAprendiz = (...idades: number[]) => idades.every((n) => n >= 14 && n <= 24);
const grupoDoSexo = (palavra: string): "mulheres" | "homens" =>
  new RegExp(`^${MULHERES}$`).test(palavra) || /^femin/.test(palavra) || /^fem\.?$/.test(palavra) ? "mulheres" : "homens";
// 18 e 21 são idades da lei (maioridade, CNH D e E, trabalho noturno); 14 e 16, as do aprendiz e do trabalho
const IDADES_DA_LEI = new Set([14, 16, 18, 21]);

const REGRAS: Regra[] = [
  // ---- sexo (pede a escolha) ----
  {
    tipo: "sexo",
    padrao: new RegExp(
      String.raw`\b${QUEM}\s+(?:o\s+|a\s+|os\s+|as\s+)?(?:publico\s+|sexo\s+)?(${MULHERES}|${HOMENS})\b(?!\s*(?:e|ou|\/|,)\s*(?:${MULHERES}|${HOMENS})\b)`,
      "g",
    ),
    ler: (m) => ({ barrada: false, grupo: grupoDoSexo(m[1]) }),
  },
  {
    tipo: "sexo",
    padrao: /\b(?:do\s+)?sexo\s*:?\s*(masculino|feminino)\b/g,
    ler: (m) => ({ barrada: false, grupo: grupoDoSexo(m[1]) }),
  },
  {
    tipo: "sexo",
    padrao: /\b(?:vagas?|funcao|cargo|oportunidade|perfil)\s+(?:exclusivamente\s+|somente\s+|apenas\s+)?(masculin[ao]|feminin[ao])\b/g,
    ler: (m) => ({ barrada: false, grupo: grupoDoSexo(m[1]) }),
  },
  {
    tipo: "sexo",
    padrao: /\(\s*(?:so\s+|somente\s+|apenas\s+|para\s+)?(masc(?:ulino)?|fem(?:inino)?|homens?|mulher(?:es)?)\.?\s*\)/g,
    ler: (m) => ({ barrada: false, grupo: grupoDoSexo(m[1]) }),
  },
  // ---- grupos da vaga afirmativa (pede a escolha) ----
  {
    tipo: "grupo",
    padrao: new RegExp(
      String.raw`\b${QUEM}\s+(?:pessoas\s+)?(?:negr[ao]s|pret[ao]s|negr[ao]s\s+e\s+pard[ao]s|pret[ao]s\s+e\s+pard[ao]s)\b`,
      "g",
    ),
    ler: () => ({ barrada: false, grupo: "pessoas_negras" }),
  },
  {
    tipo: "grupo",
    padrao: new RegExp(
      String.raw`\b${QUEM}\s+(?:pessoas\s+)?(?:com\s+|maiores\s+de\s+|acima\s+de\s+|a\s+partir\s+de\s+)?[56]\d\s*(?:\+|anos)`,
      "g",
    ),
    ler: () => ({ barrada: false, grupo: "pessoas_50_mais" }),
  },
  {
    tipo: "grupo",
    padrao: /\b(?:vagas?\s+|profissionais\s+|pessoas\s+)?[56]0\s*\+/g,
    ler: () => ({ barrada: false, grupo: "pessoas_50_mais" }),
  },
  {
    tipo: "grupo",
    padrao: new RegExp(String.raw`\b${QUEM}\s+(?:pessoas\s+|a\s+comunidade\s+)?lgbt\w*\+?`, "g"),
    ler: () => ({ barrada: false, grupo: "lgbtqia" }),
  },
  {
    tipo: "grupo",
    padrao: new RegExp(
      String.raw`\b${QUEM}\s+(?:pessoas\s+)?(?:trans(?:exua(?:l|is))?|transgener[ao]s?|travestis?)\b`,
      "g",
    ),
    ler: () => ({ barrada: false, grupo: "pessoas_trans" }),
  },
  // ---- idade (barra) ----
  // o "Idade", "Ter" ou "com" de antes vai junto no trecho: o "Tirar" não deixa a palavra solta
  {
    tipo: "idade",
    padrao: new RegExp(
      String.raw`\b${ANTES_DA_IDADE}(?:ate|no\s+maximo|maximo\s+de|max\.?|menores?\s+de)\s+(\d{2})\s+anos\b${NAO_E_IDADE}`,
      "g",
    ),
    ler: (m, c) => (aprendiz(c) && dentroDoAprendiz(Number(m[1])) ? null : { barrada: true }),
  },
  {
    tipo: "idade",
    padrao: new RegExp(
      String.raw`\b(?:(?:ter|tenha|com)\s+)?(?:(?:entre|de|dos|das)\s+|idade\s*:?\s*(?:de\s+|entre\s+)?)(\d{2})\s+(?:a|e|ate|aos|as)\s+(\d{2})\s+anos\b${NAO_E_IDADE}`,
      "g",
    ),
    ler: (m, c) => (aprendiz(c) && dentroDoAprendiz(Number(m[1]), Number(m[2])) ? null : { barrada: true }),
  },
  {
    tipo: "idade",
    padrao: /\b(?:idade\s+(?:maxima|limite)|faixa\s+etaria|limite\s+de\s+idade)\b/g,
    ler: (_m, c) => (aprendiz(c) ? null : { barrada: true }),
  },
  {
    tipo: "idade",
    padrao: new RegExp(
      String.raw`\b${ANTES_DA_IDADE}(?:acima|maior(?:es)?|a\s+partir|mais\s+velh[ao]s?|idade\s+minima)\s+(?:de\s+)?(\d{2})\s+anos\b${NAO_E_IDADE}`,
      "g",
    ),
    ler: (m) => {
      const n = Number(m[1]);
      if (IDADES_DA_LEI.has(n)) return null;
      // 50 anos ou mais: a vaga afirmativa 50+ (pede a escolha)
      if (n >= 50) return { barrada: false, grupo: "pessoas_50_mais" };
      return { barrada: true };
    },
  },
  // ---- aparência (barra) ----
  {
    tipo: "aparencia",
    padrao: /\b(?:boa\s+aparencia|aparencia\s+(?:agradavel|fisica|atraente))\b/g,
    ler: () => ({ barrada: true }),
  },
  {
    tipo: "aparencia",
    padrao: /\b(?:sem|nao\s+(?:pode\s+ter|aceitamos|tenha|ter))\s+(?:tatuage(?:m|ns)|piercings?|alargadores?)\b/g,
    ler: () => ({ barrada: true }),
  },
  {
    tipo: "aparencia",
    padrao: /\b(?:ser|precisa\s+ser|tem\s+que\s+ser|seja)\s+(?:bonit[ao]|magr[ao]|atraente|loir[ao])s?\b/g,
    ler: () => ({ barrada: true }),
  },
  // ---- estado civil, filhos e gravidez (barra) ----
  {
    tipo: "familia",
    padrao: new RegExp(
      String.raw`\b(?:ser|seja|preferencialmente|preferencia\s+(?:por|para)|so|somente|apenas|para)\s+(?:solteir[ao]s?|casad[ao]s?)\b`,
      "g",
    ),
    ler: () => ({ barrada: true }),
  },
  {
    tipo: "familia",
    padrao: /\b(?:estado\s+civil|sem\s+filhos|(?:nao|nem)\s+(?:ter|tenha|possuir|possua)\s+filhos|teste\s+de\s+gravidez)\b/g,
    ler: () => ({ barrada: true }),
  },
  {
    tipo: "familia",
    padrao:
      /\b(?:nao|nem)\s+(?:aceitamos|contratamos|aceita|contrata|pode(?:m)?\s+(?:estar|ser)|esteja|estar)\s+(?:gravidas?|gestantes?)\b/g,
    ler: () => ({ barrada: true }),
  },
  // ---- religião (barra) ----
  {
    tipo: "religiao",
    padrao: new RegExp(
      String.raw`\b(?:ser|seja|preferencialmente|preferencia\s+(?:por|para)|so|somente|apenas|para)\s+(?:evangelic|catolic|crist[ao]|crente|espirita|adventista)\w*`,
      "g",
    ),
    ler: () => ({ barrada: true }),
  },
  {
    tipo: "religiao",
    padrao: /\b(?:religiao\s*:|(?:frequentar|frequente|membro\s+(?:de|da))\s+(?:alguma\s+)?(?:igreja|congregacao))/g,
    ler: () => ({ barrada: true }),
  },
  // ---- cor (barra) ----
  {
    tipo: "cor",
    padrao: /\b(?:(?:pele|cor\s+da\s+pele)\s+(?:branca|clara|negra|morena|parda)|(?:ser|seja|so|somente|apenas|para)\s+(?:branc[ao]s|morenas?)|raca\s*:)/g,
    ler: () => ({ barrada: true }),
  },
  // ---- orientação sexual e exclusão de grupos (barra) ----
  {
    tipo: "orientacao",
    padrao: /\b(?:heterossexua(?:l|is)|hetero\b)/g,
    ler: () => ({ barrada: true }),
  },
  {
    tipo: "exclusao",
    padrao:
      /\b(?:nao|nem)\s+(?:aceitamos|contratamos|aceita|contrata)\s+(?:mulheres|homens|idos[ao]s|pessoas\s+(?:com\s+deficiencia|idosas|negras|trans)|pcds?|deficientes?|gays?|lesbicas?|homossexua\w*|lgbt\w*|travestis?|tatuad[ao]s)\b/g,
    ler: () => ({ barrada: true }),
  },
];

/** Os campos de texto da vaga que as regras leem. */
export type TextosDaVaga = Partial<Record<CampoDaVaga, string | null | undefined>>;

/** O trecho achado, com os parênteses em volta quando ele está entre parênteses ("(Para homens)"). */
function trechoComParenteses(texto: string, inicio: number, fim: number) {
  let a = inicio;
  let b = fim;
  while (a > 0 && texto[a - 1] === " ") a--;
  while (b < texto.length && texto[b] === " ") b++;
  if (texto[a - 1] === "(" && texto[b] === ")") return { inicio: a - 1, fim: b + 1 };
  return { inicio, fim };
}

/**
 * As exigências que as regras acham nos textos da vaga, na ordem dos campos e do texto. A IA ainda confirma antes de
 * barrar (no servidor); no formulário, o achado vira o aviso.
 */
export function acharExigencias(textos: TextosDaVaga, contexto: ContextoDaVaga = {}): Exigencia[] {
  const achados: Exigencia[] = [];
  for (const campo of ["titulo", "descricao", "beneficios", "horario"] as const) {
    const original = textos[campo] ?? "";
    if (!original.trim()) continue;
    const t = semAcentoMesmoTamanho(original);
    const doCampo: { inicio: number; fim: number; e: Exigencia }[] = [];
    for (const regra of REGRAS) {
      regra.padrao.lastIndex = 0;
      for (let m = regra.padrao.exec(t); m; m = regra.padrao.exec(t)) {
        const lido = regra.ler(m, contexto);
        if (!lido) continue;
        const { inicio, fim } = trechoComParenteses(original, m.index, m.index + m[0].length);
        // o mesmo trecho achado por duas regras (ou um dentro do outro) conta uma vez: fica o maior
        const junto = doCampo.find((d) => inicio < d.fim && fim > d.inicio);
        const e: Exigencia = { tipo: regra.tipo, campo, trecho: original.slice(inicio, fim).trim(), ...lido };
        if (junto) {
          if (fim - inicio > junto.fim - junto.inicio) Object.assign(junto, { inicio, fim, e });
          continue;
        }
        doCampo.push({ inicio, fim, e });
      }
    }
    achados.push(...doCampo.sort((a, b) => a.inicio - b.inicio).map((d) => d.e));
  }
  return achados;
}

/**
 * Os achados que pedem a escolha estão resolvidos pela vaga afirmativa declarada (o mesmo grupo) ou pela natureza da
 * atividade? "homens" só passa pela natureza da atividade.
 */
export function grupoResolvido(e: Exigencia, afirmativa: string | null | undefined, natureza: boolean) {
  if (e.barrada) return false;
  if (natureza) return true;
  return Boolean(afirmativa) && e.grupo !== "homens" && e.grupo === afirmativa;
}

/** O grupo para a vaga afirmativa que os achados sugerem (o primeiro que pode ser), para a tela já vir marcada. */
export function grupoSugerido(achados: Exigencia[]): GrupoAfirmativo | null {
  for (const e of achados) if (!e.barrada && e.grupo && e.grupo !== "homens") return e.grupo;
  return null;
}

/**
 * Tira o trecho do texto, e o que sobrar dele (o "e" solto, a pontuação dobrada, o item vazio da lista): o "Tirar" com
 * um toque. "Idade até 30 anos e boa aparência." sem os dois trechos some inteira.
 */
export function semOTrecho(texto: string, trecho: string) {
  const i = texto.indexOf(trecho);
  if (i < 0) return texto;
  // só a emenda é arrumada: o resto do texto fica como a pessoa escreveu ("CNH E." não perde o E)
  let antes = texto.slice(0, i);
  let depois = texto.slice(i + trecho.length);
  if (/\([ \t]*$/.test(antes) && /^[ \t]*\)/.test(depois)) {
    antes = antes.replace(/\([ \t]*$/, "");
    depois = depois.replace(/^[ \t]*\)/, "");
  }
  // o "e", "ou" ou "com" que ficaria solto: "… e." e, no começo da frase, "e boa aparência"
  if (/^[ \t]*(?:[.,;:!?)]|\r?\n|$)/.test(depois)) antes = antes.replace(/[ \t]+(?:e|ou|com)[ \t]*$/, "");
  if (/(?:^|[.!?:;,(]|\n)[ \t]*$/.test(antes)) depois = depois.replace(/^[ \t]*(?:e|ou)[ \t]+/, "");
  antes = antes.replace(/[ \t]+$/, "");
  depois = depois.replace(/^[ \t]+/, "");
  // a pontuação dobrada na emenda: "Requisitos:" + ", ensino" e "caixa." + "."
  if (/[.,;:!?(]$/.test(antes) && /^[.,;]/.test(depois)) depois = depois.slice(1).replace(/^[ \t]+/, "");
  const espaco = antes && depois && !/[\n(]$/.test(antes) && !/^[\n.,;:!?)]/.test(depois) ? " " : "";
  return (
    (antes + espaco + depois)
      // o item da lista que ficou vazio sai inteiro
      .replace(/^[ \t]*[-•*][ \t]*[.,;]?[ \t]*(?:\r?\n|$)/gm, "")
      .replace(/^[\s,;:.-]+|[\s,;:-]+$/g, "")
      .trim()
  );
}

// ------------------------------------------------------------------ título neutro

// as palavras que terminam como profissão mas não são ("Setor de...", "Maior...", "Primeiro emprego")
const NAO_E_PROFISSAO = new Set([
  "agora",
  "senhora",
  "embora",
  "outrora",
  "demora",
  "maior",
  "menor",
  "melhor",
  "pior",
  "interior",
  "exterior",
  "superior",
  "anterior",
  "posterior",
  "valor",
  "favor",
  "amor",
  "calor",
  "setor",
  "motor",
  "sabor",
  "humor",
  "vapor",
  "senior",
  "junior",
  "primeiro",
  "primeira",
  "terceiro",
  "terceira",
  "inteiro",
  "inteira",
  "verdadeiro",
  "dinheiro",
  "financeiro",
  "financeira",
  "estrangeiro",
  "estrangeira",
  "brasileiro",
  "brasileira",
  "solteiro",
  "solteira",
]);

// as profissões que terminam em -o/-a e mudam no feminino (as outras em -a, como "caixa" e "diarista", não mudam)
const EM_O_OU_A = new Set([
  "tecnico",
  "tecnica",
  "mecanico",
  "mecanica",
  "medico",
  "medica",
  "farmaceutico",
  "farmaceutica",
  "quimico",
  "quimica",
  "empregado",
  "empregada",
  "encarregado",
  "encarregada",
  "advogado",
  "advogada",
  "psicologo",
  "psicologa",
  "veterinario",
  "veterinaria",
  "funcionario",
  "funcionaria",
  "pizzaiolo",
  "pizzaiola",
  "contrarregra",
  "biologo",
  "biologa",
  "fonoaudiologo",
  "fonoaudiologa",
  "domestico",
  "domestica",
  "operario",
  "operaria",
  "estagiario",
  "estagiaria",
  "bibliotecario",
  "bibliotecaria",
  "secretario",
  "secretaria",
  "zootecnico",
]);

// as que não seguem a regra
const ESPECIAIS: Record<string, string> = {
  garcom: "Garçom/Garçonete",
  garconete: "Garçom/Garçonete",
  passadeira: "Passador(a)",
  lavadeira: "Lavador(a)",
  arrumadeira: "Arrumador(a)",
};

// a palavra depois da profissão que concorda com ela ("Vendedora externa")
const ADJETIVOS: Record<string, string> = {
  externa: "externo(a)",
  externo: "externo(a)",
  interna: "interno(a)",
  interno: "interno(a)",
  autonoma: "autônomo(a)",
  autonomo: "autônomo(a)",
  plena: "pleno(a)",
  pleno: "pleno(a)",
  domestica: "doméstico(a)",
  domestico: "doméstico(a)",
  folguista: "folguista",
};

const comMaiuscula = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);

/** A forma neutra de uma profissão ("Vendedora" e "Vendedor" → "Vendedor(a)"); null quando ela já é neutra. */
function profissaoNeutra(palavra: string): string | null {
  const p = semAcentoMesmoTamanho(palavra);
  if (!/^[a-z]+$/.test(p) || NAO_E_PROFISSAO.has(p)) return null;
  if (p in ESPECIAIS) return ESPECIAIS[p];
  if (p === "secretaria" && !/á/i.test(palavra)) return null; // "Secretaria" é o lugar; "Secretária", a profissão
  if (/^[a-z]{3,}ora$/.test(p)) return comMaiuscula(palavra.slice(0, -1) + "(a)");
  if (/^[a-z]{2,}or$/.test(p)) return comMaiuscula(palavra + "(a)");
  if (/^[a-z]{2,}eir[ao]$/.test(p)) return comMaiuscula(palavra.slice(0, -1) + "o(a)");
  if (EM_O_OU_A.has(p)) return comMaiuscula(palavra.slice(0, -1) + "o(a)");
  return null;
}

/**
 * O título com a profissão no neutro ("Vendedora externa" → "Vendedor(a) externo(a)"), para a tela sugerir. Null
 * quando ele já é neutro, já tem "(a)" ou a primeira palavra não é uma profissão conhecida.
 */
export function tituloNeutro(titulo: string): string | null {
  const t = titulo.trim();
  if (!t || /\((?:a|o|as|os)\)|\/(?:a|o)\b|@/i.test(t)) return null;
  const partes = t.split(/(\s+)/);
  const neutra = profissaoNeutra(partes[0]);
  if (!neutra) return null;
  partes[0] = neutra;
  const segunda = partes[2] ? semAcentoMesmoTamanho(partes[2]) : "";
  if (segunda in ADJETIVOS) partes[2] = ADJETIVOS[segunda];
  const novo = partes.join("");
  return novo === t ? null : novo;
}
