import "server-only";
import {
  CNHS,
  DISPONIBILIDADES,
  ESCOLARIDADES,
  ESCOLARIDADES_COM_CURSO,
  MAX_CURSOS,
  MAX_ESTUDOS,
  MAX_EXPERIENCIAS,
} from "@/lib/constantes";
import { lerEstudando, NIVEIS_ESTAGIO, TURNOS_DO_ESTUDO, type Estudando } from "@/lib/estagio";
import { MAX_HABILIDADES } from "@/lib/talentos";
import { temContato, temContatoNoTexto } from "@/lib/validacao";
import { chamarIA, ErroIA, lerJson } from "./openai";
import { ONDE_FUNCIONA } from "@/lib/pracas";

// Lê o currículo que a pessoa já tem (PDF ou fotos da folha), ou o que ela contou falando, e devolve
// os campos do currículo do Publike, para ela conferir antes de salvar. Só o que está escrito (ou foi
// dito), sem contato nenhum.

/** Os campos do formulário, já limpos. Vazio ("" ou lista vazia) é o que o arquivo não diz. */
export type CurriculoLido = {
  titulo: string;
  habilidades: string[];
  escolaridade: string;
  curso: string;
  /** outros estudos (técnico, faculdade, pós), além do mais alto */
  estudos: { nivel: string; curso: string }[];
  experiencias: { cargo: string; onde: string; inicio: string; fim: string; atual: boolean; descricao: string }[];
  cursos: string[];
  cnh: string;
  disponibilidade: string[];
  /**
   * o que estuda agora, para as vagas de estágio (migração 20271120120000): só quando o currículo (ou a fala) diz;
   * fica de fora nos currículos lidos antes
   */
  estudando?: Estudando | null;
};

/** Como a IA responde o "estudando" (o esquema pede tudo: o que não diz vem vazio, e o período 0). */
type EstudandoDaIA = {
  situacao: string;
  nivel: string;
  curso: string;
  periodo: number;
  unidade: string;
  turno: string;
};

export type RespostaDoCurriculo = Omit<CurriculoLido, "estudos" | "estudando"> & {
  e_curriculo: boolean;
  outros_estudos: CurriculoLido["estudos"];
  estudando?: EstudandoDaIA | Estudando | null;
};

const comVazio = (l: readonly string[]) => [...l, ""];
const texto = { type: "string" } as const;
const listaDeTexto = { type: "array", items: texto } as const;

export const ESQUEMA_DO_CURRICULO = {
  type: "object",
  additionalProperties: false,
  required: [
    "e_curriculo",
    "titulo",
    "habilidades",
    "escolaridade",
    "curso",
    "outros_estudos",
    "experiencias",
    "cursos",
    "cnh",
    "disponibilidade",
    "estudando",
  ],
  properties: {
    e_curriculo: { type: "boolean" },
    titulo: texto,
    habilidades: listaDeTexto,
    escolaridade: { type: "string", enum: comVazio(ESCOLARIDADES.map((e) => e.valor)) },
    curso: texto,
    outros_estudos: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["nivel", "curso"],
        properties: { nivel: { type: "string", enum: [...ESCOLARIDADES_COM_CURSO] }, curso: texto },
      },
    },
    experiencias: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["cargo", "onde", "inicio", "fim", "atual", "descricao"],
        properties: {
          cargo: texto,
          onde: texto,
          inicio: texto,
          fim: texto,
          atual: { type: "boolean" },
          descricao: texto,
        },
      },
    },
    cursos: listaDeTexto,
    cnh: { type: "string", enum: comVazio(CNHS) },
    disponibilidade: { type: "array", items: { type: "string", enum: DISPONIBILIDADES.map((d) => d.valor) } },
    estudando: {
      type: "object",
      additionalProperties: false,
      required: ["situacao", "nivel", "curso", "periodo", "unidade", "turno"],
      properties: {
        situacao: { type: "string", enum: ["sim", "nao", ""] },
        nivel: { type: "string", enum: comVazio(NIVEIS_ESTAGIO.map((n) => n.valor)) },
        curso: texto,
        periodo: { type: "integer" },
        unidade: { type: "string", enum: ["periodo", "ano"] },
        turno: { type: "string", enum: comVazio(TURNOS_DO_ESTUDO.map((t) => t.valor)) },
      },
    },
  },
} as const;

/**
 * A regra do "estudando" (02/12/2026; claude/plano-estagio-por-periodo.md): o que a pessoa estuda agora, para as vagas
 * de estágio, que pedem o curso e o período. Só o período escrito (ou dito): calcular pela data de início erra com
 * quem trancou ou atrasou, e sem o período a vaga pergunta.
 */
export function regraDoEstudando(fonte: "escrito" | "dito") {
  const diz = fonte === "escrito" ? "o currículo diz" : "a pessoa disse";
  const exemplos =
    fonte === "escrito"
      ? '"cursando", "em andamento", "3º período", previsão de conclusão depois de hoje'
      : '"faço Direito, tô no 5º período", "estou no 2º ano", "faço técnico em enfermagem à noite"';
  return `- "estudando": o que a pessoa estuda AGORA, só se ${diz} que ainda estuda (${exemplos}): "situacao" "sim"; "nivel": "superior" (faculdade ou tecnólogo), "tecnico" (curso técnico) ou "medio" (ensino médio); "curso": o nome do curso ("" no ensino médio); "periodo": o número do período, do semestre ou do ano em que está, só se ${diz} (não calcule pela data de início), senão 0; "unidade": "ano" quando conta em ano ("3º ano", ensino médio), senão "periodo"; "turno": "manha", "tarde", "noite", "integral" ou "ead", só se ${diz}, senão "". Curso trancado ou parado: "situacao" "nao" e o resto vazio. Sem nada disso (inclusive quem já se formou): "situacao" "", "nivel" "", "curso" "", "periodo" 0, "unidade" "periodo", "turno" "".`;
}

/**
 * O do arquivo (PDF ou foto) diz também o que o arquivo é, quando não é currículo (25/11/2026: a Arlete mandou um PDF
 * duas vezes e ouviu "não consigo abrir", sem ninguém saber o que era). Vai para o registro da leitura e para a
 * resposta ("parece ser um certificado de curso").
 */
const ESQUEMA_DO_ARQUIVO = {
  ...ESQUEMA_DO_CURRICULO,
  required: [...ESQUEMA_DO_CURRICULO.required, "o_que_e"],
  properties: { ...ESQUEMA_DO_CURRICULO.properties, o_que_e: texto },
};

/** O currículo de outra pessoa (o que a empresa encaminhou): o mesmo, mais o nome de quem é. */
const ESQUEMA_COM_NOME = {
  ...ESQUEMA_DO_ARQUIVO,
  required: [...ESQUEMA_DO_ARQUIVO.required, "nome_da_pessoa"],
  properties: { ...ESQUEMA_DO_ARQUIVO.properties, nome_da_pessoa: { type: "string" } },
};
const REGRA_DO_NOME =
  '- "nome_da_pessoa": o nome completo de quem é o currículo, como está escrito no alto da folha (até 80 letras), só o nome, sem número. Sem nome, "". Este é o único nome que pode sair; o de referências e empresas, nunca.';

function instrucoes(hoje: string) {
  const escolaridades = ESCOLARIDADES.map((e) => `"${e.valor}" (${e.nome})`).join(", ");
  return `Você lê o currículo de uma pessoa que procura trabalho (um PDF ou fotos da folha) e preenche o currículo dela no Publike, um site gratuito de vagas de ${ONDE_FUNCIONA}. A pessoa confere tudo antes de salvar.

Regras:
- Use só o que está escrito. Não invente cargo, empresa, data, curso nem habilidade. O que o currículo não diz fica vazio ("" ou lista vazia).
- "e_curriculo": false se não for um currículo (outro documento, foto de outra coisa, folha ilegível); aí deixe o resto vazio. Currículo escaneado, fotografado, feito no Canva ou à mão também é currículo: leia o que der.
- "o_que_e": quando não for currículo, só o nome do que o arquivo é, com o artigo, em até 5 palavras, sem descrever o conteúdo e sem nome nem número de ninguém: "uma carteira de trabalho digital", "um certificado de curso", "uma foto de documento", "um anúncio de vaga", "uma folha ilegível", "uma página em branco". Quando for currículo, "".
- Nunca ponha telefone, e-mail, endereço, link, CPF, RG, data de nascimento, idade, estado civil, foto nem o nome de outras pessoas (referências) em campo nenhum.
- "titulo": a profissão ou o trabalho que a pessoa procura, curto (até 60 letras), como "Auxiliar de cozinha" ou "Motorista". Use o objetivo do currículo; sem objetivo, o cargo mais recente.
- "habilidades": até ${MAX_HABILIDADES}, curtas (até 40 letras cada), o que a pessoa sabe fazer: "Atendimento ao cliente", "Pacote Office", "Empilhadeira". Não repita os cursos.
- "escolaridade": a mais alta, desta lista: ${escolaridades}. Ensino médio cursando é "medio_incompleto"; faculdade cursando ou trancada é "superior_incompleto".
- "curso": o nome do curso técnico, da faculdade ou da pós-graduação (até 80 letras), só para técnico, superior ou pós.
- "outros_estudos": até ${MAX_ESTUDOS} outros cursos técnicos, faculdades ou pós-graduações, além do mais alto (que já vai em "escolaridade" e "curso"): o nível ("tecnico", "superior_incompleto", "superior" ou "pos") e o nome do curso.
- "experiencias": até ${MAX_EXPERIENCIAS}, da mais recente para a mais antiga. "cargo" (até 80 letras), "onde" (a empresa ou o lugar, até 80 letras), "inicio" e "fim" no formato AAAA-MM. Se só tiver o ano, use AAAA-01 no início e AAAA-12 no fim. "atual": true se a pessoa ainda trabalha lá ("atual", "até o momento", "emprego atual"), com "fim" "". Sem data, "". "descricao": o que a pessoa fazia, em uma ou duas frases simples (até 300 letras).
- "cursos": até ${MAX_CURSOS} cursos livres, técnicos, NR, informática ou idiomas (até 80 letras cada), com a carga horária se tiver: "Excel básico (20 h)".
- "cnh": a categoria da carteira de motorista, só se o currículo disser.
- "disponibilidade": só se o currículo disser quando a pessoa pode trabalhar.
${regraDoEstudando("escrito")}
- Hoje é ${hoje} (AAAA-MM).`;
}

/**
 * Só o nome do que o arquivo é, para a frase "ele parece ser …" (25/11/2026: a IA escreveu "uma Carteira de Trabalho
 * Digital com dados pessoais e contra…"): sem a descrição, até 7 palavras e sem terminar em "de" ou "com".
 */
export function resumoDoQueE(texto: string) {
  let t = texto.replace(/\s+/g, " ").trim();
  t = t.split(/\s(?:com|contendo|que|onde|mostrando|incluindo|listando|sobre)\s|[(:;,.!?]/)[0].trim();
  const palavras = t.split(" ").filter(Boolean);
  if (palavras.length > 7) t = palavras.slice(0, 7).join(" ");
  for (let i = 0; i < 3; i++) t = t.replace(/\s(?:de|da|do|das|dos|e|em|com|para|a|o|no|na)$/i, "");
  return t.length >= 3 ? t.slice(0, 60).trim() : "";
}

/** O mesmo currículo, mas do que a pessoa contou falando (a transcrição da fala). */
function instrucoesDaFala(hoje: string) {
  const escolaridades = ESCOLARIDADES.map((e) => `"${e.valor}" (${e.nome})`).join(", ");
  return `Você ouve o que uma pessoa que procura trabalho contou sobre ela, em voz alta (recebe a transcrição da fala), e preenche o currículo dela no Publike, um site gratuito de vagas de ${ONDE_FUNCIONA}. A pessoa confere tudo antes de salvar.

Regras:
- Use só o que a pessoa disse. Não invente cargo, empresa, data, curso nem habilidade. O que ela não disse fica vazio ("" ou lista vazia).
- A transcrição pode ter erro de escuta, repetição e frase solta: arrume a escrita (maiúsculas, acentos, nome de empresa e de cargo) sem mudar o sentido.
- "e_curriculo": false se a pessoa não falou de trabalho, estudo, curso nem do que sabe fazer (fala vazia ou sobre outro assunto); aí deixe o resto vazio.
- Nunca ponha telefone, e-mail, endereço, link, CPF, RG, data de nascimento, idade, estado civil nem o nome de outras pessoas em campo nenhum, mesmo que a pessoa fale.
- "titulo": o trabalho que a pessoa procura, curto (até 60 letras), como "Auxiliar de cozinha" ou "Motorista". Se ela não disser, o trabalho mais recente.
- "habilidades": até ${MAX_HABILIDADES}, curtas (até 40 letras cada), o que ela disse que sabe fazer: "Atendimento ao cliente", "Caixa", "Empilhadeira". Não repita os cursos.
- "escolaridade": a mais alta, desta lista: ${escolaridades}. "Parei no primeiro ano" ou "estou fazendo o ensino médio" é "medio_incompleto"; "terminei o ensino médio" é "medio"; faculdade que ela ainda faz ou trancou é "superior_incompleto".
- "curso": o nome do curso técnico, da faculdade ou da pós-graduação (até 80 letras), só para técnico, superior ou pós.
- "outros_estudos": até ${MAX_ESTUDOS} outros cursos técnicos, faculdades ou pós-graduações, além do mais alto: o nível ("tecnico", "superior_incompleto", "superior" ou "pos") e o nome do curso.
- "experiencias": até ${MAX_EXPERIENCIAS}, da mais recente para a mais antiga. "cargo" (até 80 letras) e "onde": o nome da empresa ou do lugar (até 80 letras); sem nome, o tipo de lugar ("Padaria", "Casa de família"). "inicio" e "fim" no formato AAAA-MM: conte a partir de hoje o que a pessoa disser solto ("faz dois anos", "saí no ano passado", "desde março"); só o ano: AAAA-01 no início e AAAA-12 no fim; sem como saber, "". "atual": true se ela ainda trabalha lá, com "fim" "". "descricao": o que ela fazia, em uma ou duas frases simples, sem "eu" (até 300 letras), como "Preparo de saladas e limpeza da cozinha.".
- "cursos": até ${MAX_CURSOS} cursos livres, técnicos, NR, informática ou idiomas (até 80 letras cada), com a carga horária se ela disser.
- "cnh": a categoria da carteira de motorista, só se ela disser ("carteira B"; "A e B" é "AB").
- "disponibilidade": só se ela disser quando pode trabalhar.
${regraDoEstudando("dito")}
- Hoje é ${hoje} (AAAA-MM).`;
}

// ---- limpeza: o que volta para o formulário segue as mesmas regras do salvar ----

const MES = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/;

/** Palavras que não fecham um texto cortado ("Controle de entrada de pessoas e"). */
const SOLTAS = /\s+(de|da|do|das|dos|e|ou|em|no|na|nos|nas|a|o|as|os|com|por|para|pra|ao|aos|à|às|um|uma)$/i;

/**
 * O texto no tamanho do campo, cortado numa palavra inteira (27/11/2026: "Controle de entrada de pessoas e visitan"
 * saía na prévia do Carlos). Sem uma palavra inteira que caiba, o corte seco.
 */
export function curto(v: unknown, max: number) {
  if (typeof v !== "string") return "";
  const t = v.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  let r = t.slice(0, max + 1).replace(/\s+\S*$/, "");
  for (let antes = ""; antes !== r; ) {
    antes = r;
    r = r.replace(/[\s,;:.(–-]+$/, "").replace(SOLTAS, "");
  }
  return r.length >= Math.min(8, max / 2) ? r : t.slice(0, max).trim();
}

/** Sem repetir (maiúscula e minúscula contam igual), sem contato e no tamanho certo. */
function lista(v: unknown, min: number, max: number, quantos: number, contato: (t: string) => boolean) {
  const vistos = new Set<string>();
  const saida: string[] = [];
  for (const item of Array.isArray(v) ? v : []) {
    const t = curto(item, max);
    const chave = t.toLowerCase();
    if (t.length < min || contato(t) || vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push(t);
    if (saida.length >= quantos) break;
  }
  return saida;
}

/** AAAA-MM válido e que já aconteceu; depois de hoje, vira hoje. */
function mes(v: unknown, hoje: string) {
  const t = curto(v, 7);
  if (!MES.test(t)) return "";
  return t > hoje ? hoje : t;
}

/**
 * O que a pessoa estuda agora, como a IA leu (ou como ficou guardado no currículo preparado): pelas regras do
 * formulário (lerEstudando); a faculdade ou o técnico sem o nome do curso não serve, e o período fora da lista sai.
 */
function estudandoLido(v: unknown): Estudando | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (o.situacao === "nao") return { situacao: "nao" };
  if (o.situacao !== "sim") return null;
  const curso = curto(o.curso, 80);
  const base = { ...o, curso: temContato(curso) ? "" : curso, periodo: o.periodo || null };
  for (const tentativa of [base, { ...base, periodo: null }]) {
    const lido = lerEstudando(JSON.stringify(tentativa));
    if (lido.ok) return lido.estudando;
  }
  return null;
}

export function limparCurriculoLido(r: Partial<RespostaDoCurriculo>, hoje: string): CurriculoLido {
  const escolaridade = ESCOLARIDADES.some((e) => e.valor === r.escolaridade) ? (r.escolaridade as string) : "";
  const titulo = curto(r.titulo, 60);
  const curso = ESCOLARIDADES_COM_CURSO.includes(escolaridade) ? curto(r.curso, 80) : "";
  // os outros estudos: com nível de curso, sem contato e sem repetir o principal nem entre si
  const estudos: CurriculoLido["estudos"] = [];
  for (const e of Array.isArray(r.outros_estudos) ? r.outros_estudos : []) {
    const nivel = typeof e?.nivel === "string" && ESCOLARIDADES_COM_CURSO.includes(e.nivel) ? e.nivel : "";
    const nome = curto(e?.curso, 80);
    const igual = (n: string, c: string) => n === nivel && c.toLowerCase() === nome.toLowerCase();
    if (!nivel || nome.length < 2 || temContato(nome) || igual(escolaridade, curso)) continue;
    if (estudos.some((x) => igual(x.nivel, x.curso))) continue;
    estudos.push({ nivel, curso: nome });
    if (estudos.length >= MAX_ESTUDOS) break;
  }
  const experiencias: CurriculoLido["experiencias"] = [];
  for (const x of Array.isArray(r.experiencias) ? r.experiencias : []) {
    const cargo = curto(x?.cargo, 80);
    if (cargo.length < 2 || temContato(cargo)) continue;
    const onde = curto(x?.onde, 80);
    const inicio = mes(x?.inicio, hoje);
    const atual = x?.atual === true;
    let fim = atual ? "" : mes(x?.fim, hoje);
    if (fim && inicio && fim < inicio) fim = "";
    const descricao = curto(x?.descricao, 300);
    experiencias.push({
      cargo,
      onde: temContato(onde) ? "" : onde,
      inicio,
      fim,
      atual,
      descricao: temContatoNoTexto(descricao) ? "" : descricao,
    });
    if (experiencias.length >= MAX_EXPERIENCIAS) break;
  }
  return {
    titulo: titulo.length >= 2 && !temContato(titulo) ? titulo : "",
    habilidades: lista(r.habilidades, 2, 40, MAX_HABILIDADES, temContato),
    escolaridade,
    curso: curso.length >= 2 && !temContato(curso) ? curso : "",
    estudos,
    experiencias,
    cursos: lista(r.cursos, 2, 80, MAX_CURSOS, temContatoNoTexto),
    cnh: (CNHS as readonly string[]).includes(r.cnh ?? "") ? (r.cnh as string) : "",
    disponibilidade: DISPONIBILIDADES.map((d) => d.valor).filter((d) => (r.disponibilidade ?? []).includes(d)),
    estudando: estudandoLido(r.estudando),
  };
}

/** Quanto do currículo veio preenchido (para dizer se deu para ler). */
export function camposLidos(c: CurriculoLido) {
  return (
    Number(Boolean(c.titulo)) +
    c.habilidades.length +
    Number(Boolean(c.escolaridade)) +
    c.estudos.length +
    c.experiencias.length +
    c.cursos.length +
    Number(Boolean(c.cnh)) +
    Number(c.estudando?.situacao === "sim")
  );
}

/**
 * Lê o currículo: um PDF (data: URL) ou até 3 fotos (data: URL). Devolve null quando o arquivo
 * não é um currículo. Erros da IA saem como ErroIA.
 */
export async function lerCurriculoDoArquivo(
  entrada: { pdf: { nome: string; dados: string } | null; fotos: string[] },
  modelo: string,
  hoje: string,
): Promise<CurriculoLido | null> {
  return (await lerCurriculoDoArquivoComMotivo(entrada, modelo, hoje)).lido;
}

/**
 * O mesmo, com o que a IA achou que o arquivo é quando não é currículo (`oQueE`, até 60 letras, sem contato): o
 * WhatsApp conta isso à pessoa e guarda no registro da leitura.
 */
export async function lerCurriculoDoArquivoComMotivo(
  entrada: { pdf: { nome: string; dados: string } | null; fotos: string[] },
  modelo: string,
  hoje: string,
  /**
   * o currículo de outra pessoa, que a empresa encaminhou pelo WhatsApp (migração 20271018120000): traz também o nome
   * de quem é o currículo (o convite precisa dele)
   */
  { comNome = false } = {},
): Promise<{ lido: CurriculoLido | null; oQueE: string; nome: string }> {
  const { texto: resposta, parada } = await chamarIA({
    uso: "curriculo_arquivo",
    modelo,
    sistema: comNome ? `${instrucoes(hoje)}\n${REGRA_DO_NOME}` : instrucoes(hoje),
    mensagem: entrada.pdf
      ? "O currículo está no PDF."
      : `O currículo está ${entrada.fotos.length > 1 ? `nestas ${entrada.fotos.length} fotos, na ordem das páginas` : "nesta foto"}.`,
    arquivos: entrada.pdf ? [entrada.pdf] : undefined,
    imagens: entrada.fotos.length ? entrada.fotos : undefined,
    // a letra de uma folha fotografada é miúda
    detalhe: "high",
    maxTokens: 3000,
    esquema: { nome: "curriculo_do_arquivo", schema: comNome ? ESQUEMA_COM_NOME : ESQUEMA_DO_ARQUIVO },
    tempoLimite: 90_000,
  });
  if (parada === "recusa") throw new ErroIA("A IA não quis ler este arquivo.");
  if (parada === "limite") throw new ErroIA("A resposta da IA ficou incompleta.");
  const r = lerJson<Partial<RespostaDoCurriculo> & { o_que_e?: unknown; nome_da_pessoa?: unknown }>(resposta);
  const oQueE = resumoDoQueE(curto(r.o_que_e, 120));
  const nome = comNome ? curto(r.nome_da_pessoa, 80) : "";
  return {
    lido: r.e_curriculo ? limparCurriculoLido(r, hoje) : null,
    // o nome sem número nem contato (o telefone a pessoa põe quando entrar)
    nome: nome && !temContatoNoTexto(nome) && !/\d/.test(nome) ? nome : "",
    oQueE: oQueE && !temContatoNoTexto(oQueE) && !/\d{3}/.test(oQueE) ? oQueE : "",
  };
}

/**
 * Lê o currículo do que a pessoa contou falando (a transcrição; o áudio não chega aqui). Devolve null
 * quando a fala não diz nada de trabalho nem de estudo. Erros da IA saem como ErroIA.
 */
export async function lerCurriculoDaFala(fala: string, modelo: string, hoje: string): Promise<CurriculoLido | null> {
  const { texto: resposta, parada } = await chamarIA({
    uso: "curriculo_fala",
    modelo,
    sistema: instrucoesDaFala(hoje),
    mensagem: `O que a pessoa contou:\n\n${fala.slice(0, 8000)}`,
    maxTokens: 3000,
    esquema: { nome: "curriculo_da_fala", schema: ESQUEMA_DO_CURRICULO },
    tempoLimite: 60_000,
  });
  if (parada === "recusa") throw new ErroIA("A IA não quis ler esta fala.");
  if (parada === "limite") throw new ErroIA("A resposta da IA ficou incompleta.");
  const r = lerJson<Partial<RespostaDoCurriculo>>(resposta);
  if (!r.e_curriculo) return null;
  return limparCurriculoLido(r, hoje);
}
