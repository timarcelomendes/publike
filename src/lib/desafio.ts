import type { CartaDoDesafio } from "./desafio-cartas";
// Desafio Publike (claude/plano-desafio-resolve-ai.md, 06/12/2026): uma situação de trabalho por semana em cada função, a
// nota da IA na hora e a figurinha dourada no domingo. Só o que as telas e o servidor dividem (sem nada do servidor).

export const FUNCOES_DESAFIO = [
  { id: "atendimento", nome: "Atendimento e caixa", curto: "Atendimento", destaque: "Destaque em atendimento" },
  { id: "cozinha", nome: "Cozinha", curto: "Cozinha", destaque: "Destaque na cozinha" },
  { id: "dp", nome: "DP e fiscal", curto: "DP e fiscal", destaque: "Destaque em DP e fiscal" },
  { id: "vendas", nome: "Vendas", curto: "Vendas", destaque: "Destaque em vendas" },
  // 07/12/2026 (migração 20271221120000): Marcelo, "adicione cartas de saúde e tecnologia"
  { id: "saude", nome: "Saúde", curto: "Saúde", destaque: "Destaque em saúde" },
  { id: "tecnologia", nome: "Tecnologia", curto: "Tecnologia", destaque: "Destaque em tecnologia" },
  // 07/12/2026 (migração 20271224120000): Marcelo, "já adiciona sobre logística, produção, finanças [...] escolha outro
  // que tenha mais vagas" (o administrativo)
  { id: "logistica", nome: "Logística", curto: "Logística", destaque: "Destaque em logística" },
  { id: "producao", nome: "Produção", curto: "Produção", destaque: "Destaque na produção" },
  { id: "financas", nome: "Finanças", curto: "Finanças", destaque: "Destaque em finanças" },
  { id: "administrativo", nome: "Administrativo", curto: "Administrativo", destaque: "Destaque no administrativo" },
  // 11/12/2026 (migração 20280109120000): Marcelo, "podemos adicionar mais áreas", com as vagas sem área dos últimos 90
  // dias (83 de 236): limpeza, beleza, manutenção e obras, portaria, marketing e o RH, que saiu do DP
  { id: "limpeza", nome: "Limpeza e conservação", curto: "Limpeza", destaque: "Destaque em limpeza" },
  { id: "beleza", nome: "Beleza e estética", curto: "Beleza", destaque: "Destaque em beleza" },
  { id: "manutencao", nome: "Manutenção e obras", curto: "Manutenção", destaque: "Destaque em manutenção" },
  { id: "portaria", nome: "Portaria e segurança", curto: "Portaria", destaque: "Destaque em portaria" },
  { id: "marketing", nome: "Marketing e redes sociais", curto: "Marketing", destaque: "Destaque em marketing" },
  { id: "rh", nome: "RH e recrutamento", curto: "RH", destaque: "Destaque em RH" },
] as const;

export type FuncaoDesafio = (typeof FUNCOES_DESAFIO)[number]["id"];

/**
 * Os setores, para achar a área quando forem muitas (07/12/2026, Marcelo: "se tiver 50, como fica?"): a escolha mostra
 * 6 áreas e, em "Ver as áreas", a busca e as áreas por setor. Área nova sem setor cai em "Outras áreas".
 */
export const SETORES_DESAFIO: { nome: string; areas: readonly string[] }[] = [
  { nome: "Comércio e atendimento", areas: ["atendimento", "vendas"] },
  { nome: "Alimentação", areas: ["cozinha"] },
  { nome: "Escritório e finanças", areas: ["administrativo", "dp", "rh", "financas"] },
  { nome: "Indústria e logística", areas: ["logistica", "producao"] },
  { nome: "Saúde e beleza", areas: ["saude", "beleza"] },
  { nome: "Tecnologia e marketing", areas: ["tecnologia", "marketing"] },
  { nome: "Serviços e manutenção", areas: ["limpeza", "manutencao", "portaria"] },
];

/** Palavras que levam à área na busca (o cargo que a pessoa digita: "estoquista" leva à logística). */
export const PALAVRAS_DAS_AREAS: Record<string, readonly string[]> = {
  atendimento: ["atendente", "caixa", "recepcionista", "balconista", "garçom", "garçonete", "frentista", "repositor"],
  cozinha: ["cozinheiro", "auxiliar de cozinha", "chapeiro", "pizzaiolo", "confeiteiro", "padeiro", "salgadeiro", "copeiro"],
  dp: ["departamento pessoal", "fiscal", "folha de pagamento", "contábil", "contabilidade"],
  vendas: ["vendedor", "vendedora", "consultor de vendas", "representante comercial", "promotor", "comercial"],
  saude: ["enfermagem", "técnico de enfermagem", "cuidador", "cuidadora", "farmácia", "dentista", "fisioterapeuta"],
  tecnologia: ["ti", "informática", "suporte técnico", "help desk", "programador", "desenvolvedor", "sistemas", "dados"],
  logistica: ["estoque", "estoquista", "expedição", "conferente", "almoxarifado", "depósito", "motorista", "entregador", "empilhadeira"],
  producao: ["indústria", "operador de máquina", "auxiliar de produção", "montador", "torneiro", "soldador", "costureira", "fábrica"],
  financas: ["financeiro", "contas a pagar", "contas a receber", "cobrança", "faturamento", "tesouraria", "boleto"],
  administrativo: ["auxiliar administrativo", "assistente administrativo", "escritório", "secretária", "secretário", "arquivo"],
  limpeza: ["serviços gerais", "limpeza", "faxineira", "diarista", "doméstica", "camareira", "zeladoria"],
  beleza: ["manicure", "cabeleireira", "cabeleireiro", "esteticista", "maquiadora", "barbeiro", "depiladora", "salão"],
  manutencao: ["eletricista", "pedreiro", "servente", "encanador", "pintor", "manutenção", "mecânico", "obra"],
  portaria: ["porteiro", "portaria", "controlador de acesso", "vigia", "vigilante", "zelador", "segurança"],
  marketing: ["marketing", "social media", "redes sociais", "designer gráfico", "tráfego pago", "publicidade"],
  rh: ["rh", "recursos humanos", "recrutador", "recrutadora", "recrutamento", "seleção"],
};

export function funcaoDoDesafio(id: string) {
  return FUNCOES_DESAFIO.find((f) => f.id === id) ?? FUNCOES_DESAFIO[0];
}

/** O nome no meio da frase: "atendimento e caixa", "DP e fiscal". */
export function funcaoNaFrase(id: string) {
  const f = funcaoDoDesafio(id);
  return f.id === "dp" || f.id === "rh" ? f.nome : f.nome.toLowerCase();
}

/**
 * As vagas abertas para a frase do "Muita gente quer a vaga": "20 vagas de atendimento e caixa" (com 3 ou mais na área
 * da pessoa) ou as da praça toda ("154 vagas", "mais de 200 vagas"). Null: sem número que valha dizer.
 */
export function vagasNaFrase(v: { porArea: Record<string, number>; total: number } | null, funcao?: string | null) {
  if (!v) return null;
  const naArea = funcao ? (v.porArea[funcao] ?? 0) : 0;
  if (funcao && naArea >= 3) return `${naArea} vagas de ${funcaoNaFrase(funcao)}`;
  if (v.total >= 200) return "mais de 200 vagas";
  return v.total >= 2 ? `${v.total} vagas` : null;
}

export function ehFuncaoDoDesafio(id: unknown): id is FuncaoDesafio {
  return FUNCOES_DESAFIO.some((f) => f.id === id);
}

/** As figurinhas de cada álbum (uma por semana; o padrão do plano). */
export const FIGURINHAS_POR_ALBUM = 12;
/** Os duelos do "Quem você contrataria?" por semana. */
export const VOTOS_POR_SEMANA = 5;
/** A fala: até 2 minutos (a gravação para sozinha). */
export const FALA_MAXIMA_SEGUNDOS = 120;
/** A resposta escrita: de 40 a 1.500 letras. */
export const ESCRITA_MINIMA = 40;
export const ESCRITA_MAXIMA = 1500;

/**
 * A função do desafio de uma vaga, pelo título (a categoria junta funções demais: "Estoquista" é de comércio), para o convite depois do "Quero esta vaga". Null
 * quando a vaga não é de nenhuma das áreas. A mesma regra de privado.desafio_funcao_do_cargo (migração 20271221120000):
 * saúde e tecnologia antes de vendas e atendimento ("atendente de farmácia" continua atendimento).
 */
export function funcaoDaVaga(titulo: string): FuncaoDesafio | null {
  const t = ` ${(titulo ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()} `;
  // "Fiscal de caixa" e "Fiscal de loja" são do atendimento, não do DP (08/12/2026)
  if (
    /\b(departamento pessoal|dp|fiscal(?! de (caixa|loja|piso|salao|prevencao|perdas))|folha de pagamento|auxiliar contabil|assistente contabil|contab)/.test(
      t,
    )
  )
    return "dp";
  if (/\b(recursos humanos|rh|recrutador|recrutadora|recrutamento|treinamento e desenvolvimento|gente e gestao)\b/.test(t)) return "rh";
  if (
    /\b(cozinh|chapeir|pizzai|confeit|padeir|padaria|panificac|acougu|salgadeir|churrasqu|sushi|auxiliar de cozinha|copeir|merendeir)/.test(t)
  )
    return "cozinha";
  if (
    /\b(enfermag|enfermeir|cuidador|cuidadora|socorrista|maqueiro|fisioterapeut|dentista|saude bucal|radiolog|farmaceutic|agente comunitario de saude|instrumentador)/.test(
      t,
    )
  )
    return "saude";
  if (
    /\b(manicure|pedicure|cabeleireir|cabelereir|esteticista|estetica facial|estetica corporal|clinica de estetica|maquiador|depilador|barbeir|sobrancelha|escovista|massagista)/.test(
      t,
    )
  )
    return "beleza";
  if (
    /(tecnologia da informacao| ti |suporte tecnico|help ?desk|desenvolvedor|desenvolvedora|programador|programadora|analista de sistemas|analista de suporte|tecnico de informatica|tecnico em informatica|analista de dados|infraestrutura de ti|product manager|product owner|product designer|scrum master|devops|software|implantacao de sistemas|cientista de dados|engenheiro de dados|engenheira de dados|\bdata\b|\bqa\b|\bux\b|analista de testes|analista de redes)/.test(
      t,
    )
  )
    return "tecnologia";
  if (
    /\b(marketing|social media|midias sociais|redes sociais|designer grafico|design grafico|copywriter|trafego pago|gestor de trafego|publicidade|publicitari\w*|comunicacao)\b/.test(
      t,
    )
  )
    return "marketing";
  if (/\b(financeir|financas|contas a pagar|contas a receber|cobranca|faturamento|faturista|tesourar)/.test(t)) return "financas";
  if (
    /\b(logistic|estoquist|estoque|almoxarif|expedicao|conferente|separador de|movimentador|empilhad|carga e descarga|deposito|motorista|entregador)/.test(
      t,
    )
  )
    return "logistica";
  if (/\b(servicos gerais|limpeza|faxin|diarista|domestic|camareir|higienizac|lavanderia|passadeir)/.test(t)) return "limpeza";
  if (
    /\b(eletricista|pedreiro|servente|encanador|bombeiro hidraulico|pintor|manutencao|eletromecanic|mecanic|instalador|instaladora|marceneir|serralheir|carpinteir|obras?\b|azulejista|gesseiro|refrigeracao|ar condicionado|mestre de obra)/.test(
      t,
    )
  )
    return "manutencao";
  if (
    /\b(producao|operador de maquina|operadora de maquina|montador|montadora|torneiro|soldador|metalurg|industri|costureir|linha de montagem)/.test(
      t,
    )
  )
    return "producao";
  if (/\b(porteir|portaria|controlador de acesso|controladora de acesso|vigia\b|vigilante|seguranca patrimonial|agente de seguranca|zelador)/.test(t))
    return "portaria";
  if (/\b(administrativ|auxiliar de escritorio|assistente de escritorio|secretari)/.test(t)) return "administrativo";
  if (/\b(vendedor|vendedora|vendas|consultor de vendas|consultora de vendas|representante comercial|promotor)/.test(t))
    return "vendas";
  if (
    /\b(atendente|caixa|operador de caixa|operadora de caixa|recepcion|balconist|garcom|garconete|frentista|repositor|fiscal de loja|fiscal de piso|fiscal de salao)/.test(
      t,
    )
  )
    return "atendimento";
  return null;
}

/** As linhas do cartaz ("O troco|veio|errado.|E agora?"). */
export function linhasDoCartaz(cartaz: string) {
  return cartaz
    .split("|")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** A nota com vírgula ("8,5"). */
export function notaComVirgula(n: number | string | null | undefined) {
  const v = Number(n);
  return Number.isFinite(v) ? v.toFixed(1).replace(".", ",") : "–";
}

/** Os critérios da nota (cada um vale até 2,5). */
export const CRITERIOS_DESAFIO = [
  { id: "resolve", nome: "Resolve o problema" },
  { id: "cuida", nome: "Cuida das pessoas" },
  { id: "regras", nome: "Segue as regras" },
  { id: "clareza", nome: "Explica com clareza" },
] as const;

export type SituacaoDaSemana = {
  id: string;
  funcao: FuncaoDesafio;
  numero: number;
  titulo: string;
  cartaz: string;
  texto: string;
  semana: string;
  aberto: boolean;
  fim: string;
  respostas: number;
  /** as cartas (do banco, conferidas) e a carta extra; sem cartas, a situação segue só com a resposta falada */
  cartas: CartaDoDesafio[] | null;
  extra: string | null;
};

/** Uma situação do banco (11/12/2026): dá para jogar a qualquer hora; a da semana vale a dourada. */
export type SituacaoDoBanco = Omit<SituacaoDaSemana, "semana" | "aberto" | "fim"> & {
  semana: string | null;
  /** é a da semana no ar */
  da_semana: boolean;
  /** vale a dourada agora (a da semana, com as respostas abertas) */
  valendo: boolean;
  /** quantas pessoas jogaram as cartas */
  jogadas: number;
};

export type FigurinhaDoAlbum = {
  resposta_id: string;
  situacao_id: string;
  funcao: FuncaoDesafio;
  numero: number;
  titulo: string;
  /** a semana em que a situação foi a da semana (null: só treino) */
  semana: string | null;
  nota: number;
  criterios: Record<string, number>;
  bem: string[];
  faltou: string;
  texto: string;
  falada: boolean;
  empresas_podem_ver: boolean;
  /** deixou usar a resposta, sem o nome, no post das redes (fase 2; sem a migração 20271215120000, vem vazio) */
  pode_nas_redes?: boolean;
  nota_final: number | null;
  posicao: number | null;
  total: number | null;
  dourada: boolean;
  fechada: boolean;
  criada_em: string;
  /** a da semana no ar: a resposta disputa a dourada (migração 20280106120000) */
  valendo?: boolean;
};

/** A resposta da rota /api/desafio/resposta. */
export type RespostaDoDesafio =
  | {
      ok: true;
      respostaId: string;
      nota: number;
      criterios: Record<string, number>;
      bem: string[];
      faltou: string;
      texto: string;
    }
  | { ok: false; erro: string; ja?: boolean };

/** O que volta do voto (o que a IA escolheu e por quê). */
export type ResultadoDoVoto = {
  ia: string | null;
  nota_a: number;
  nota_b: number;
  porque: string;
  faltou: string;
  votos_feitos: number;
  /** quem votou é Referência na função: o voto valeu o dobro e dá para deixar uma dica (fase 2) */
  referencia?: boolean;
};

/** Referência na função: 2 anos ou mais nela, pelo currículo (o voto vale o dobro e dá para deixar dicas). */
export const MESES_DA_REFERENCIA = 24;

/** "Referência em cozinha" */
export function nomeDaReferencia(funcao: string) {
  const f = funcaoDoDesafio(funcao);
  return `Referência em ${funcaoNaFrase(f.id)}`;
}

/** "3 anos na função" / "2 anos e meio" */
export function tempoNaFuncao(meses: number | null | undefined) {
  const m = Number(meses) || 0;
  const anos = Math.floor(m / 12);
  if (anos < 1) return `${m} meses na área`;
  return `${anos} ${anos === 1 ? "ano" : "anos"}${m % 12 >= 6 ? " e meio" : ""} na área`;
}

/** A dica de uma Referência, como a pessoa vê. */
export type DicaDaReferencia = { resposta_id: string; texto: string; funcao: string; meses: number | null; criada_em: string };

/** Uma cidade na liga (só com 3 respostas ou mais). */
export type CidadeDaLiga = {
  semana: string;
  fechada: boolean;
  cidade: string;
  respostas: number;
  media: number;
  douradas: number;
};

/** A nota que já dá para postar no status (abaixo disso, só a própria pessoa vê). */
export const NOTA_PARA_O_STATUS = 7;

type CurriculoDaArea = {
  titulo?: string | null;
  experiencias?: { cargo: string; inicio: string; fim: string | null; atual?: boolean }[];
};

/**
 * A área do desafio de quem procura trabalho, pelo currículo: o que a pessoa diz que faz (o título, "Auxiliar de
 * cozinha") e, sem ele, a função em que trabalhou mais meses. Null: nenhuma das áreas.
 * `mesAtual`: "AAAA-MM" de hoje (o trabalho atual conta até ele).
 */
export function areaDoCurriculo(c: CurriculoDaArea, mesAtual: string): FuncaoDesafio | null {
  return areasDoCurriculo(c, mesAtual)[0] ?? null;
}

/** Todas as áreas do currículo, a do título primeiro e depois as das experiências, das com mais meses para as com menos. */
export function areasDoCurriculo(c: CurriculoDaArea, mesAtual: string): FuncaoDesafio[] {
  const doTitulo = c.titulo ? funcaoDaVaga(c.titulo) : null;
  const mes = (s: string | null | undefined) => (s && /^\d{4}-\d{2}$/.test(s) ? Number(s.slice(0, 4)) * 12 + Number(s.slice(5)) : null);
  const meses = new Map<FuncaoDesafio, number>();
  for (const e of c.experiencias ?? []) {
    const f = funcaoDaVaga(e.cargo);
    const inicio = mes(e.inicio);
    const fim = mes(e.fim) ?? (e.atual !== false ? mes(mesAtual) : null);
    if (!f) continue;
    meses.set(f, (meses.get(f) ?? 0) + (inicio && fim ? Math.max(1, fim - inicio + 1) : 1));
  }
  const porMeses = [...meses].sort((a, b) => b[1] - a[1]).map(([f]) => f);
  return [...new Set([...(doTitulo ? [doTitulo] : []), ...porMeses])];
}

/** O estado da situação na prévia da equipe: "aprovada para a semana de 14/12" ou "sugerida, ainda falta aprovar". */
export function estadoNaPrevia(s: { estado: string; semana: string | null }) {
  return s.estado === "aprovada" && s.semana
    ? `aprovada para a semana de ${s.semana.split("-").reverse().slice(0, 2).join("/")}`
    : "sugerida, ainda falta aprovar no Admin";
}

/** O dia em que o próximo desafio abre, por extenso: "segunda-feira, 14/12" (no horário de Brasília). */
export function diaDaAbertura(abreEm: string) {
  const d = new Date(abreEm);
  const dia = d.toLocaleDateString("pt-BR", { weekday: "long", timeZone: "America/Sao_Paulo" });
  const data = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  return `${dia}, ${data}`;
}
