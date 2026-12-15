import { CATEGORIAS } from "./constantes";
import { formatarLugar, formatarMoeda, valorCurto } from "./formato";
import { ONDE_FUNCIONA, PRACAS, pracaDaCidade } from "./pracas";
import { POR_UNIDADE } from "./valor-do-tiquete";

// Admin › Vagas do dia: as vagas novas no ar viram o post do Instagram de cada dia, sem fazer nada à mão.
// O carrossel do feed (1080 × 1350: a capa, uma vaga por imagem e o "como se candidatar"), um story por vaga
// (1080 × 1920, com espaço para o adesivo de link), a legenda pronta e o patrocinado (o anúncio da Meta em 4:5, 1:1 e
// 9:16, com os textos do Gerenciador de Anúncios). Aqui fica o que o navegador e o servidor usam juntos; as imagens
// saem de src/lib/servidor/imagens-do-dia.tsx, em JPG.

/** Uma vaga como entra nas imagens e na legenda. */
export type VagaDoDia = {
  id: string;
  titulo: string;
  /** a área da vaga (o slug de CATEGORIAS), para filtrar */
  categoria: string | null;
  regime: string | null;
  pagamento_valor: number | null;
  pagamento_unidade: string | null;
  pagamento_ate: number | null;
  comissao: boolean;
  cidade: string;
  bairro: string;
  vagas: number;
  beneficios_lista: string[];
  comeca_ja: boolean;
  criado_em: string;
  /** quem contrata: a empresa, o comércio ou "Empresa confidencial"; vaga de pessoa física fica sem nome */
  quem: string | null;
  /** vaga de agência: o nome da agência que faz a seleção */
  agencia: string | null;
  /** a conta que publicou tem o selo de conferida */
  verificada: boolean;
  /** a logo de quem publicou (o story com três vagas); vaga de pessoa física fica sem */
  foto?: string | null;
  /** o nome da conta que publicou, também a pessoa física (só na lista do admin; as imagens usam `quem`) */
  publicou?: string | null;
  /** quantas curtidas a vaga tem (só na lista do admin) */
  curtidas?: number;
};

/** Os períodos, cada um com o título que sugere para o post (dá para trocar). */
export const PERIODOS_DO_DIA = [
  { valor: "24h", nome: "Hoje", horas: 24, titulo: "Vagas do dia" },
  { valor: "3d", nome: "3 dias", horas: 72, titulo: "Vagas novas" },
  { valor: "7d", nome: "Semana", horas: 168, titulo: "Vagas da semana" },
  { valor: "15d", nome: "15 dias", horas: 360, titulo: "Vagas da quinzena" },
] as const;
export type PeriodoDoDia = (typeof PERIODOS_DO_DIA)[number]["valor"];

/**
 * Qualquer período (14/11/2026, Marcelo: "Incluir opções para buscar qualquer período e por título da vaga"):
 * ?periodo=datas&de=2026-11-01&ate=2026-11-10, as datas no horário de Brasília. Sem as datas, os últimos 30 dias.
 */
export const PERIODO_DAS_DATAS = "datas";
/** Os dias que "Escolher datas" mostra antes de escolher (até hoje). */
const DIAS_DAS_DATAS = 30;
const UM_DIA = 24 * 3600 * 1000;
export type DatasDoDia = { de: string; ate: string };

/** O período da página, pronto: de quando a quando ler as vagas e o que vai na capa. */
export type PeriodoEscolhido = {
  /** "24h", "3d", "7d", "15d" ou "datas" */
  valor: string;
  /** o nome do botão ("Semana"); nas datas, o "quando" */
  nome: string;
  /** o título que sugere para o post */
  titulo: string;
  /** "quinta, 5 de novembro" ou "2 a 8 de novembro" */
  quando: string;
  /** o selo dos stories */
  selo: string;
  /** desde quando ler as vagas (ISO) */
  desde: string;
  /** antes de quando (ISO): só nas datas escolhidas; nos outros, até agora */
  antes: string | null;
  /** as datas escolhidas; null nos períodos prontos */
  datas: DatasDoDia | null;
  /** as horas do período pronto; null nas datas */
  horas: number | null;
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;
/** Uma hora de uma data no horário de Brasília (sem horário de verão desde 2019). */
const emBrasilia = (dia: string, hora = "00:00") => Date.parse(`${dia}T${hora}:00-03:00`);
/** A data, se existe de verdade ("2026-02-30" não). */
const dataValida = (d: string | null | undefined) =>
  d && DATA.test(d) && diaEmNumeros(emBrasilia(d, "12:00")) === d ? d : null;

/** As datas do endereço: as que existem, nenhuma depois de hoje, a primeira antes da segunda (trocadas, desviram). */
export function lerDatasDoDia(de: string | null | undefined, ate: string | null | undefined, agora: number): DatasDoDia {
  const hoje = diaEmNumeros(agora);
  const ateHoje = (d: string) => (d > hoje ? hoje : d);
  const fim = ateHoje(dataValida(ate) ?? hoje);
  const inicio = ateHoje(dataValida(de) ?? diaEmNumeros(emBrasilia(fim, "12:00") - (DIAS_DAS_DATAS - 1) * UM_DIA));
  return inicio <= fim ? { de: inicio, ate: fim } : { de: fim, ate: inicio };
}

/** Quando, nas datas escolhidas: um dia só, "terça, 10 de novembro"; mais, "1 a 10 de novembro". */
export function quandoDasDatas(d: DatasDoDia) {
  const [inicio, fim] = [emBrasilia(d.de, "12:00"), emBrasilia(d.ate, "12:00")];
  return d.de === d.ate ? diaPorExtenso(inicio) : intervaloPorExtenso(inicio, fim);
}

/** O período do endereço (?periodo=, e nas datas &de= e &ate=): um dos prontos ou as datas escolhidas. */
export function periodoDoDia(
  sp: { periodo?: string | null; de?: string | null; ate?: string | null },
  agora: number,
): PeriodoEscolhido {
  if (sp.periodo === PERIODO_DAS_DATAS) {
    const datas = lerDatasDoDia(sp.de, sp.ate, agora);
    const soHoje = datas.de === datas.ate && datas.ate === diaEmNumeros(agora);
    const quando = quandoDasDatas(datas);
    return {
      valor: PERIODO_DAS_DATAS,
      nome: quando,
      titulo: soHoje ? "Vagas do dia" : "Vagas novas",
      quando,
      selo: soHoje ? "HOJE" : "VAGAS NOVAS",
      desde: new Date(emBrasilia(datas.de)).toISOString(),
      antes: new Date(emBrasilia(datas.ate) + UM_DIA).toISOString(),
      datas,
      horas: null,
    };
  }
  const p = PERIODOS_DO_DIA.find((x) => x.valor === sp.periodo) ?? PERIODOS_DO_DIA[0];
  return {
    valor: p.valor,
    nome: p.nome,
    titulo: p.titulo,
    quando: quandoDoDia(p.horas, agora),
    selo: p.horas <= 24 ? "HOJE" : "VAGAS NOVAS",
    desde: new Date(agora - p.horas * 3600 * 1000).toISOString(),
    antes: null,
    datas: null,
    horas: p.horas,
  };
}

/** A busca pelo título da vaga tem até 60 letras. */
export const MAX_BUSCA_DO_DIA = 60;
const semAcento = (t: string) => t.normalize("NFD").replace(/\p{Mn}/gu, "").toLowerCase();

/**
 * O título tem todas as palavras da busca, em qualquer ordem e sem olhar acento nem maiúscula: "aux cozinha" acha
 * "Auxiliar de Cozinha".
 */
export function tituloTemABusca(titulo: string, busca: string) {
  const t = semAcento(titulo);
  return semAcento(busca)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .every((p) => t.includes(p));
}

// Os filtros de Admin › Vagas do dia (claude/plano-vagas-do-dia-por-area.md): a área (uma ou mais), a praça, só as
// que dizem o salário e o jeito de contratar. Ficam no endereço (?area=alimentacao,comercio&cidade=anapolis…).

export const CIDADES_DO_DIA = [
  { valor: "todas", nome: "Todas", cidade: null },
  { valor: "goiania", nome: "Goiânia e região", cidade: "Goiânia" },
  { valor: "anapolis", nome: "Anápolis e região", cidade: "Anápolis" },
] as const;
export const CONTRATACOES_DO_DIA = [
  { valor: "todas", nome: "Todas" },
  { valor: "carteira", nome: "Com carteira" },
  { valor: "freela", nome: "Freela e diária" },
] as const;
/** Com carteira: CLT, aprendiz, temporário, intermitente e trainee. */
const DE_CARTEIRA = new Set(["clt", "aprendiz", "temporario", "intermitente", "trainee"]);
/** Freela e diária: por dia, por tarefa, por produção ou autônomo. */
const DE_FREELA = new Set(["diaria", "freelance", "produtividade", "autonomo"]);

export type FiltrosDoDia = {
  areas: string[];
  cidade: (typeof CIDADES_DO_DIA)[number]["valor"];
  comSalario: boolean;
  contratacao: (typeof CONTRATACOES_DO_DIA)[number]["valor"];
  /** a busca pelo título da vaga (?busca=); vazia, todas */
  busca: string;
};

/** Os filtros do endereço: só os valores conhecidos. */
export function lerFiltrosDoDia(sp: {
  area?: string | null;
  cidade?: string | null;
  salario?: string | null;
  contratacao?: string | null;
  busca?: string | null;
}): FiltrosDoDia {
  const areas = [...new Set((sp.area ?? "").split(",").map((a) => a.trim()))].filter((a) =>
    CATEGORIAS.some((c) => c.slug === a),
  );
  const cidade = CIDADES_DO_DIA.find((c) => c.valor === sp.cidade)?.valor ?? "todas";
  const contratacao = CONTRATACOES_DO_DIA.find((c) => c.valor === sp.contratacao)?.valor ?? "todas";
  const busca = (sp.busca ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_BUSCA_DO_DIA);
  return { areas, cidade, comSalario: sp.salario === "1", contratacao, busca };
}

/** As vagas que passam nos filtros (`semArea`: sem olhar a área, para contar quantas há em cada uma). */
export function filtrarVagasDoDia<
  T extends Pick<VagaDoDia, "titulo" | "categoria" | "cidade" | "pagamento_valor" | "regime">,
>(vagas: T[], f: FiltrosDoDia, semArea = false): T[] {
  const praca = CIDADES_DO_DIA.find((c) => c.valor === f.cidade);
  return vagas.filter(
    (v) =>
      (semArea || !f.areas.length || (v.categoria != null && f.areas.includes(v.categoria))) &&
      (!praca?.cidade || pracaDaCidade(v.cidade)?.cidade === praca.cidade) &&
      (!f.comSalario || v.pagamento_valor != null) &&
      (f.contratacao === "todas" ||
        (f.contratacao === "carteira" ? DE_CARTEIRA.has(v.regime ?? "") : DE_FREELA.has(v.regime ?? ""))) &&
      (!f.busca || tituloTemABusca(v.titulo, f.busca)),
  );
}

/** Onde, para a capa e a legenda: "Goiânia e região", "Anápolis e região" ou, com todas, "Goiânia, Anápolis e região". */
export function lugarDoDia(cidade: FiltrosDoDia["cidade"]) {
  const praca = CIDADES_DO_DIA.find((c) => c.valor === cidade);
  return praca?.cidade ? (PRACAS.find((p) => p.cidade === praca.cidade)?.nome ?? praca.nome) : ONDE_FUNCIONA;
}

/** O título do post pode ter até 32 letras (cabe na capa em duas linhas). */
export const MAX_TITULO_DO_DIA = 32;

/**
 * O título escrito à mão, limpo: letras, números e a pontuação comum (emoji e símbolos não existem na fonte das
 * imagens), sem espaço sobrando, até 32 letras (cortado na palavra inteira). null: vazio.
 */
export function limparTituloDoDia(t: string | null | undefined): string | null {
  const limpo = (t ?? "")
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} .,!?:;'"“”‘’()&+%/-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (limpo.length <= MAX_TITULO_DO_DIA) return limpo || null;
  // grande demais: corta na última palavra inteira (sem "para quem es")
  const cortado = limpo.slice(0, MAX_TITULO_DO_DIA);
  const espaco = cortado.lastIndexOf(" ");
  return (espaco > 12 ? cortado.slice(0, espaco) : cortado).replace(/[\s,;:–-]+$/, "");
}

/** O título sugerido para a área marcada: "Vagas de alimentação". */
export function tituloDaArea(area: string) {
  const c = CATEGORIAS.find((x) => x.slug === area);
  return c ? limparTituloDoDia(`Vagas de ${c.nome.charAt(0).toLowerCase()}${c.nome.slice(1)}`) : null;
}

/** "2 a 8 de novembro" ou "28 de outubro a 5 de novembro", no horário de Brasília. */
function intervaloPorExtenso(inicio: number, fim: number) {
  const fuso = { timeZone: "America/Sao_Paulo" } as const;
  const mes = (d: number) => new Intl.DateTimeFormat("pt-BR", { ...fuso, month: "long" }).format(new Date(d));
  const diaDe = (d: number) => new Intl.DateTimeFormat("pt-BR", { ...fuso, day: "numeric" }).format(new Date(d));
  return mes(inicio) === mes(fim)
    ? `${diaDe(inicio)} a ${diaDe(fim)} de ${mes(fim)}`
    : `${diaDe(inicio)} de ${mes(inicio)} a ${diaDe(fim)} de ${mes(fim)}`;
}

/** Quando: hoje, "quinta, 5 de novembro"; nos outros períodos, "2 a 8 de novembro" (ou "28 de outubro a 5 de novembro"). */
export function quandoDoDia(horas: number, agora: number) {
  if (horas <= 24) return diaPorExtenso(agora);
  return intervaloPorExtenso(agora - horas * 3600 * 1000, agora);
}

/** O que vai na capa: o título, onde, quando e o selo dos stories ("HOJE" ou "VAGAS NOVAS"). */
export type TextoDaCapa = { titulo: string; lugar: string; quando: string; selo: string };

/** O texto da capa a partir do que está no endereço (o título vazio fica o do período; nas datas, &de= e &ate=). */
export function textoDaCapa(
  sp: { titulo?: string | null; cidade?: string | null; periodo?: string | null; de?: string | null; ate?: string | null },
  agora: number,
): TextoDaCapa {
  const periodo = periodoDoDia(sp, agora);
  const { cidade } = lerFiltrosDoDia({ cidade: sp.cidade });
  return {
    titulo: limparTituloDoDia(sp.titulo) ?? periodo.titulo,
    lugar: lugarDoDia(cidade),
    quando: periodo.quando,
    selo: periodo.selo,
  };
}

/** Com uma área marcada, a última hashtag vira a da área; em Anápolis, as da cidade. */
const HASHTAG_DA_AREA: Record<string, string> = {
  comercio: "#vagasvendedor",
  alimentacao: "#vagasrestaurante",
  administrativo: "#vagasadministrativo",
  financeiro: "#vagasfinanceiro",
  logistica: "#vagasmotorista",
  construcao: "#vagasconstrucao",
  "eletrica-hidraulica": "#vagaseletricista",
  manutencao: "#vagasmanutencao",
  limpeza: "#vagaslimpeza",
  cuidados: "#vagascuidador",
  saude: "#vagassaude",
  beleza: "#vagasbeleza",
  moda: "#vagascostureira",
  educacao: "#vagasprofessor",
  esporte: "#vagasacademia",
  tecnologia: "#vagasti",
  marketing: "#vagasmarketing",
  industria: "#vagasindustria",
};

export function hashtagsDoDia(f: Pick<FiltrosDoDia, "areas" | "cidade">) {
  const base =
    f.cidade === "anapolis"
      ? ["#vagasanapolis", "#empregoanapolis", "#anapolis", "#vagasdeemprego", "#trabalhoanapolis"]
      : HASHTAGS_DO_DIA.split(" ");
  const daArea = f.areas.map((a) => HASHTAG_DA_AREA[a]).find(Boolean);
  return (daArea ? [...base.slice(0, 4), daArea] : base).join(" ");
}

/** O carrossel do Instagram aceita até 20 imagens: a capa, as vagas e o fechamento. */
export const MAX_VAGAS_DO_DIA = 18;
/** Quantas já vêm marcadas ao abrir: o bastante para o carrossel render sem cansar. */
export const VAGAS_MARCADAS = 10;
/** O limite de hashtags por post do Instagram. */
export const HASHTAGS_DO_DIA = "#vagasgoiania #empregogoiania #goiania #vagasdeemprego #trabalhogoiania";
/** O Instagram corta a legenda em 2.200 letras. */
const MAX_LEGENDA = 2200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** As vagas escolhidas, do endereço (?v=id,id…): só códigos válidos, sem repetir, até o máximo. */
export function lerIdsDoDia(valor: string | null | undefined): string[] {
  if (!valor) return [];
  const ids = valor
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => UUID.test(s));
  return [...new Set(ids)].slice(0, MAX_VAGAS_DO_DIA);
}

/**
 * A ordem da lista de Admin › Vagas do dia (15/12/2026, Marcelo: "ordenar por data e quantidade de curtidas"). A
 * sugerida é a de sempre: as paradas, depois as que dizem quanto pagam e as mais novas.
 */
export const ORDENS_DO_DIA = [
  { valor: "sugerida", nome: "Sugerida" },
  { valor: "novas", nome: "Mais novas" },
  { valor: "curtidas", nome: "Mais curtidas" },
] as const;
export type OrdemDoDia = (typeof ORDENS_DO_DIA)[number]["valor"];

export function lerOrdemDoDia(valor: string | undefined): OrdemDoDia {
  return ORDENS_DO_DIA.find((o) => o.valor === valor)?.valor ?? "sugerida";
}

/** As mais novas primeiro ou as com mais curtidas primeiro (no empate, a mais nova). A sugerida fica como veio. */
export function ordenarPor<T extends Pick<VagaDoDia, "criado_em" | "curtidas">>(vagas: T[], ordem: OrdemDoDia): T[] {
  if (ordem === "sugerida") return vagas;
  const novas = (a: T, b: T) => b.criado_em.localeCompare(a.criado_em);
  return [...vagas].sort(ordem === "curtidas" ? (a, b) => (b.curtidas ?? 0) - (a.curtidas ?? 0) || novas(a, b) : novas);
}

/** A ordem de quando abre: as que dizem quanto pagam primeiro (chamam mais), depois as mais novas. */
export function ordenarVagasDoDia<T extends Pick<VagaDoDia, "pagamento_valor" | "criado_em">>(vagas: T[]): T[] {
  return [...vagas].sort(
    (a, b) =>
      Number(b.pagamento_valor != null) - Number(a.pagamento_valor != null) || b.criado_em.localeCompare(a.criado_em),
  );
}

/** "segunda, 2 de novembro", no horário de Brasília. */
export function diaPorExtenso(agora: number) {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  })
    .format(new Date(agora))
    .replace("-feira", "");
}

/** "2026-11-02", no horário de Brasília: para o nome do .zip. */
export function diaEmNumeros(agora: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(agora));
}

/** "R$ 1.890 por mês", "De R$ 1.800 a R$ 2.200 por mês", "R$ 150 a diária" ou "A combinar". */
export function valorDaVagaDoDia(v: Pick<VagaDoDia, "pagamento_valor" | "pagamento_ate" | "pagamento_unidade">) {
  if (v.pagamento_valor == null || !v.pagamento_unidade) return "A combinar";
  const ate = v.pagamento_ate != null && v.pagamento_ate > v.pagamento_valor ? v.pagamento_ate : null;
  const valor = ate
    ? `De ${formatarMoeda(v.pagamento_valor)} a ${formatarMoeda(ate)}`
    : formatarMoeda(v.pagamento_valor);
  const unidade = POR_UNIDADE[v.pagamento_unidade];
  return unidade ? `${valor} ${unidade}` : valor;
}

/**
 * O valor curto das listas das imagens: "R$ 1.850/mês", com a faixa "R$ 1.600 a 2.400/mês" (antes, só o começo da
 * faixa, que parecia o salário todo) ou "A combinar".
 */
export function valorCurtoDaVaga(v: Pick<VagaDoDia, "pagamento_valor" | "pagamento_ate" | "pagamento_unidade">) {
  const curto = valorCurto(v.pagamento_valor, v.pagamento_unidade);
  if (v.pagamento_valor == null || !v.pagamento_unidade) return curto;
  if (v.pagamento_ate == null || v.pagamento_ate <= v.pagamento_valor) return curto;
  const inicio = formatarMoeda(v.pagamento_valor);
  const sufixo = curto.slice(inicio.length);
  return `${inicio} a ${formatarMoeda(v.pagamento_ate).replace(/^R\$\s?/u, "")}${sufixo}`;
}

/** "Repositor de bebidas: R$ 1.784,19 por mês, Setor Central" */
export function linhaDaVaga(v: VagaDoDia) {
  return `${v.titulo}: ${valorDaVagaDoDia(v)}, ${formatarLugar(v.bairro, v.cidade)}`;
}

/**
 * A legenda do carrossel: o título (o do Publike, "Vagas do dia em Goiânia e região (dia)", ou o da empresa), as vagas
 * na ordem das imagens (o número ajuda quem comenta "quero a 3"), como se candidatar, o pedido para mandar a quem
 * procura e até 5 hashtags. Passou do limite do Instagram, as últimas vagas viram "e mais N".
 */
export function legendaDoDia(vagas: VagaDoDia[], dia: string, titulo?: string, hashtags: string = HASHTAGS_DO_DIA) {
  const montar = (mostradas: number) => {
    const resto = vagas.length - mostradas;
    return [
      titulo ?? `Vagas do dia em Goiânia e região (${dia})`,
      "",
      ...vagas.slice(0, mostradas).map((v, i) => `${i + 1}. ${linhaDaVaga(v)}`),
      ...(resto > 0 ? [`E mais ${resto} ${resto === 1 ? "vaga" : "vagas"} nas imagens.`] : []),
      "",
      "Para se candidatar: toque no link da bio, entre de graça e curta a vaga. Quem contrata recebe na hora.",
      "Conhece alguém procurando trabalho? Mande este post.",
      "",
      "Nunca pague para conseguir trabalho.",
      "",
      hashtags,
    ].join("\n");
  };
  let mostradas = vagas.length;
  let texto = montar(mostradas);
  while (texto.length > MAX_LEGENDA && mostradas > 1) texto = montar(--mostradas);
  return texto;
}

/** O título da vaga no post do canal, sem o que o WhatsApp leria como negrito, itálico ou riscado. */
const semMarcaDoWhatsapp = (texto: string) => texto.replace(/[*_~`]/g, "").trim();

/**
 * O post do canal de vagas no WhatsApp (14/12/2026): o título em negrito, as vagas na ordem do carrossel, cada uma com
 * o valor, o lugar e o link curto dela (publike.org/c/…, a origem whatsapp:canal), como se candidatar e o pedido para
 * encaminhar. O WhatsApp abre os links e mostra o negrito (*…*) e o itálico (_…_).
 */
export function postDoCanal(vagas: VagaDoDia[], titulo: string, linkDaVaga: (id: string) => string) {
  return [
    `*${semMarcaDoWhatsapp(titulo)}*`,
    "",
    ...vagas.flatMap((v, i) => [
      `*${i + 1}. ${semMarcaDoWhatsapp(v.titulo)}*`,
      `${valorDaVagaDoDia(v)} · ${formatarLugar(v.bairro, v.cidade)}`,
      linkDaVaga(v.id),
      "",
    ]),
    "Para se candidatar: toque no link, entre de graça e curta a vaga. Quem contrata recebe na hora.",
    "Conhece alguém procurando trabalho? Encaminhe esta mensagem.",
    "",
    "_Nunca pague para conseguir trabalho._",
  ].join("\n");
}

/** A primeira linha da legenda do Publike: "Vagas da semana em Goiânia e região (2 a 8 de novembro)". */
export function tituloDaLegenda(t: TextoDaCapa) {
  return `${t.titulo} em ${t.lugar} (${t.quando})`;
}

/** O título da legenda da empresa: "Loja Bom Preço está contratando: 4 vagas abertas". */
export function tituloDaEmpresa(nome: string, vagas: number) {
  return `${nome} está contratando: ${vagas} ${vagas === 1 ? "vaga aberta" : "vagas abertas"}`;
}

/**
 * O link com a origem do Instagram: quem cria a conta por ele aparece em Admin › Campanhas como
 * "instagram:bio" ou "instagram:stories".
 */
export function linkDoInstagram(site: string, caminho: string, campanha: "bio" | "stories") {
  const url = new URL(caminho, site);
  url.searchParams.set("utm_source", "instagram");
  url.searchParams.set("utm_campaign", campanha);
  return url.toString();
}

/** O link da bio: as vagas do Publike, com a origem do Instagram. */
export const linkDaBio = (site: string) => linkDoInstagram(site, "/?tipo=vaga", "bio");

/** O link do adesivo de cada story: a página da vaga, onde está o Curtir. */
export const linkDoStory = (site: string, id: string) => linkDoInstagram(site, `/anuncio/${id}`, "stories");
/** O link do último story ("mais vagas"): todas as vagas, contado como dos stories (e não da bio). */
export const linkDoFimDosStories = (site: string) => linkDoInstagram(site, "/?tipo=vaga", "stories");

// O patrocinado (09/12/2026, Marcelo: "que tenha como pegar a imagem e postar no insta na opção de patrocinado, hoje
// ele dá mensagem de que a imagem não é compatível"). A Meta aceita cada lugar do anúncio numa proporção: o feed do
// Instagram, só de 1,91:1 até 4:5 (a imagem 9:16 do story é recusada ali); Stories e Reels, 9:16, com o alto e o pé
// cobertos pelo nome, a legenda e o botão. E story com adesivo de link não pode ser turbinado. Por isso o anúncio tem
// peças próprias: a mesma peça nos três tamanhos, em JPG, sem "link da bio" (o anúncio tem o botão) e, no 9:16, com o
// texto dentro da área segura (14% em cima, 35% embaixo e 6% nos lados).

export const FORMATOS_DO_ANUNCIO = [
  {
    valor: "feed",
    nome: "Feed",
    proporcao: "4:5",
    largura: 1080,
    altura: 1350,
    arquivo: "feed-4x5",
    onde: "Feed do Instagram e do Facebook",
    curto: "Feeds do Instagram e do Facebook",
  },
  {
    valor: "quadrado",
    nome: "Quadrado",
    proporcao: "1:1",
    largura: 1080,
    altura: 1080,
    arquivo: "quadrado-1x1",
    onde: "Carrossel de anúncio, Marketplace, coluna e pesquisa",
    curto: "Carrossel de anúncio e coluna",
  },
  {
    valor: "vertical",
    nome: "Stories e Reels",
    proporcao: "9:16",
    largura: 1080,
    altura: 1920,
    arquivo: "stories-e-reels-9x16",
    onde: "Stories, Reels e Status, nunca no feed",
    curto: "Stories, Reels e Status",
  },
] as const;
export type FormatoDoAnuncio = (typeof FORMATOS_DO_ANUNCIO)[number]["valor"];

/** O formato do endereço (?formato=); sem ele, o do feed. */
export function lerFormatoDoAnuncio(valor: string | null | undefined): FormatoDoAnuncio {
  return FORMATOS_DO_ANUNCIO.find((f) => f.valor === valor)?.valor ?? "feed";
}

/**
 * O link do botão do anúncio (o "Saiba mais"): quem cria a conta por ele aparece em Admin › Campanhas como
 * meta-ads:patrocinado, entre os anúncios pagos.
 */
export function linkDoPatrocinado(site: string, caminho: string) {
  const url = new URL(caminho, site);
  url.searchParams.set("utm_source", "meta-ads");
  url.searchParams.set("utm_campaign", "patrocinado");
  return url.toString();
}
/** O link do anúncio com várias vagas: todas as vagas. */
export const linkDoPatrocinadoDoDia = (site: string) => linkDoPatrocinado(site, "/?tipo=vaga");
/** O link do anúncio de uma vaga: a página dela, onde está o Curtir. */
export const linkDoPatrocinadoDaVaga = (site: string, id: string) => linkDoPatrocinado(site, `/anuncio/${id}`);

/** Os textos que o Gerenciador de Anúncios pede, prontos para copiar. */
export type TextosDoAnuncio = { principal: string; titulo: string; descricao: string; link: string };

// Até onde a Meta mostra cada texto inteiro: 125 letras no texto principal, 40 no título e 30 na descrição.
const MAX_TEXTO_PRINCIPAL = 125;
const MAX_TITULO_DO_ANUNCIO = 40;
const MAX_DESCRICAO_DO_ANUNCIO = 30;
const CONVITE_DO_ANUNCIO = "Candidate-se grátis pelo Publike.";

/** As palavras que não terminam um título cortado ("Vendedora de loja de" vira "Vendedora de loja"). */
const LIGACOES_NO_FIM = /\s+(de|da|do|das|dos|e|em|no|na|nos|nas|com|para|por|a|o|as|os|ao|à|um|uma)$/i;

/**
 * Corta na última palavra inteira e sem palavra de ligação no fim (sem reticências: o anúncio não pode parecer
 * cortado). "Vendedora de loja de calçados no shopping", em 32: "Vendedora de loja de calçados".
 */
function cortarNaPalavra(t: string, max: number) {
  if (t.length <= max) return t;
  const corte = t.slice(0, max + 1);
  const espaco = corte.lastIndexOf(" ");
  let curto = (espaco > max * 0.5 ? corte.slice(0, espaco) : t.slice(0, max)).replace(/[\s,.;:–-]+$/, "");
  while (LIGACOES_NO_FIM.test(curto)) curto = curto.replace(LIGACOES_NO_FIM, "");
  return curto;
}

/** "a, b e c" ou, sobrando, "a, b, c e mais 3". */
function listaDeTitulos(titulos: string[], resto: number) {
  if (resto > 0) return `${titulos.join(", ")} e mais ${resto}`;
  return titulos.length > 1 ? `${titulos.slice(0, -1).join(", ")} e ${titulos.at(-1)}` : (titulos[0] ?? "");
}

/**
 * Os textos do anúncio com as vagas escolhidas: "6 vagas novas em Goiânia e região: Auxiliar de cozinha, Diarista e
 * mais 4. Candidate-se grátis pelo Publike." (com tantas funções quantas couberem), o título da capa com a cidade e o
 * link de todas as vagas.
 */
export function textosDoAnuncioDoDia(
  vagas: Pick<VagaDoDia, "titulo">[],
  capa: Pick<TextoDaCapa, "titulo" | "lugar">,
  link: string,
): TextosDoAnuncio {
  const n = vagas.length;
  const quantas = n === 1 ? "1 vaga nova" : `${n} vagas novas`;
  let principal = `${quantas} em ${capa.lugar}. ${CONVITE_DO_ANUNCIO}`;
  for (let k = Math.min(3, n); k >= 1; k--) {
    // as funções compridas, cortadas ("Vendedora de loja" no lugar da frase inteira da vaga), para caber mais de uma
    const texto = `${quantas} em ${capa.lugar}: ${listaDeTitulos(
      vagas.slice(0, k).map((v) => cortarNaPalavra(v.titulo, 24)),
      n - k,
    )}. ${CONVITE_DO_ANUNCIO}`;
    if (texto.length <= MAX_TEXTO_PRINCIPAL) {
      principal = texto;
      break;
    }
  }
  // "Goiânia e região" → "Goiânia"; "Goiânia, Anápolis e região" → "Goiânia e Anápolis"
  const cidade = capa.lugar.replace(/ e região$/, "").replace(/, ([^,]+)$/, " e $1");
  const comCidade = `${capa.titulo} em ${cidade}`;
  return {
    principal,
    titulo: comCidade.length <= MAX_TITULO_DO_ANUNCIO ? comCidade : cortarNaPalavra(capa.titulo, MAX_TITULO_DO_ANUNCIO),
    descricao: "Candidate-se grátis",
    link,
  };
}

/**
 * Os textos do anúncio de uma vaga: "Vaga de Auxiliar de cozinha · Setor Bueno, Goiânia · R$ 1.850 por mês.
 * Candidate-se grátis pelo Publike.", o título com a função, o valor na descrição e o link da vaga.
 */
export function textosDoAnuncioDaVaga(
  v: Pick<VagaDoDia, "titulo" | "bairro" | "cidade" | "pagamento_valor" | "pagamento_ate" | "pagamento_unidade">,
  link: string,
): TextosDoAnuncio {
  const valor = v.pagamento_valor != null && v.pagamento_unidade ? valorDaVagaDoDia(v) : null;
  const lugar = formatarLugar(v.bairro, v.cidade);
  const montar = (titulo: string) =>
    `Vaga de ${[titulo, lugar, valor].filter(Boolean).join(" · ")}. ${CONVITE_DO_ANUNCIO}`;
  let principal = montar(v.titulo);
  if (principal.length > MAX_TEXTO_PRINCIPAL) {
    const sobra = MAX_TEXTO_PRINCIPAL - (principal.length - v.titulo.length);
    principal = sobra >= 12 ? montar(cortarNaPalavra(v.titulo, sobra)) : `Vaga de ${cortarNaPalavra(v.titulo, 80)}. ${CONVITE_DO_ANUNCIO}`;
  }
  const titulo = `Vaga de ${v.titulo}`;
  return {
    principal,
    titulo: titulo.length <= MAX_TITULO_DO_ANUNCIO ? titulo : cortarNaPalavra(v.titulo, MAX_TITULO_DO_ANUNCIO),
    descricao: valor && valor.length <= MAX_DESCRICAO_DO_ANUNCIO ? valor : "Candidate-se grátis",
    link,
  };
}

/** Os textos do anúncio num arquivo (vai no .zip, com o que é cada imagem). */
export function textoDoArquivoDoAnuncio(t: TextosDoAnuncio, nome: string, arquivos: Record<FormatoDoAnuncio, string>) {
  return [
    `Patrocinado: ${nome}`,
    "",
    "Texto principal (também serve de legenda do post):",
    t.principal,
    "",
    "Título:",
    t.titulo,
    "",
    "Descrição:",
    t.descricao,
    "",
    "Link do botão (destino Site, botão Saiba mais):",
    t.link,
    "",
    "Imagens:",
    ...FORMATOS_DO_ANUNCIO.map((f) => `${arquivos[f.valor]}: ${f.onde} (${f.proporcao})`),
    "",
    "Turbinar no Instagram: poste a de feed (4:5) como imagem única e toque em Turbinar. A de Stories e Reels (9:16),",
    "poste no story sem adesivo de link e turbine: story com adesivo de link, enquete ou música não pode ser turbinado.",
    "No Gerenciador de Anúncios: a de feed nos feeds e a 9:16 em Stories, Status e Reels. Nunca a 9:16 no feed: o feed",
    "do Instagram só aceita de 1,91:1 até 4:5. Se a Meta perguntar, marque a categoria especial Emprego.",
    "",
  ].join("\n");
}

/** O texto com o link de cada story, na ordem dos arquivos, e o da bio (vai no .zip). */
export function textoDosLinks(
  vagas: VagaDoDia[],
  linkDaVaga: (id: string) => string,
  bio: string,
  /** o link do último story (sem ele, o da bio) */
  fim: string = bio,
) {
  return [
    "Links para o adesivo de cada story (na ordem dos arquivos da pasta stories):",
    "",
    "00. Capa: sem link",
    "",
    ...vagas.flatMap((v, i) => [`${String(i + 1).padStart(2, "0")}. ${v.titulo}`, linkDaVaga(v.id), ""]),
    `${String(vagas.length + 1).padStart(2, "0")}. Mais vagas:`,
    fim,
    "",
    "Link da bio:",
    bio,
    "",
  ].join("\n");
}

/** As vagas de três em três, na ordem do carrossel (o story com três vagas; a última pode ter uma ou duas). */
export function emTrios<T>(vagas: T[]): T[][] {
  const trios: T[][] = [];
  for (let i = 0; i < vagas.length; i += 3) trios.push(vagas.slice(i, i + 3));
  return trios;
}

/** O texto dos links quando os stories têm três vagas: todos levam a todas as vagas. */
export function textoDosLinksDosTrios(trios: VagaDoDia[][], todas: string, bio: string) {
  return [
    "Links para o adesivo de cada story (na ordem dos arquivos da pasta stories):",
    "",
    "00. Capa: sem link",
    "",
    ...trios.flatMap((t, i) => [
      `${String(i + 1).padStart(2, "0")}. ${t.map((v) => v.titulo).join(", ")}`,
      todas,
      "",
    ]),
    `${String(trios.length + 1).padStart(2, "0")}. Mais vagas:`,
    todas,
    "",
    "Link da bio:",
    bio,
    "",
  ].join("\n");
}
