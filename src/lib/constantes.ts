import {
  BedDouble,
  Calculator,
  Car,
  ClipboardList,
  Dumbbell,
  Ellipsis,
  Factory,
  GraduationCap,
  HandHeart,
  HardHat,
  Laptop,
  Leaf,
  Megaphone,
  PartyPopper,
  PawPrint,
  Scissors,
  Shield,
  Shirt,
  Sparkles,
  Stethoscope,
  Store,
  Tractor,
  Truck,
  UtensilsCrossed,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Regime, StatusAnuncio, TipoAnuncio, TipoConta, Unidade } from "./tipos";

export const CATEGORIAS = [
  { slug: "comercio", nome: "Comércio e vendas", icone: Store },
  { slug: "alimentacao", nome: "Alimentação", icone: UtensilsCrossed },
  { slug: "administrativo", nome: "Escritório e atendimento", icone: ClipboardList },
  { slug: "financeiro", nome: "Finanças e contabilidade", icone: Calculator },
  { slug: "logistica", nome: "Entregas e transporte", icone: Truck },
  { slug: "construcao", nome: "Obras e reformas", icone: HardHat },
  { slug: "eletrica-hidraulica", nome: "Elétrica e hidráulica", icone: Zap },
  { slug: "manutencao", nome: "Manutenção e consertos", icone: Wrench },
  { slug: "limpeza", nome: "Limpeza e diaristas", icone: Sparkles },
  { slug: "cuidados", nome: "Cuidados com pessoas", icone: HandHeart },
  { slug: "saude", nome: "Saúde", icone: Stethoscope },
  { slug: "beleza", nome: "Beleza e estética", icone: Scissors },
  { slug: "moda", nome: "Costura e moda", icone: Shirt },
  { slug: "educacao", nome: "Aulas e educação", icone: GraduationCap },
  { slug: "esporte", nome: "Esporte e academia", icone: Dumbbell },
  { slug: "tecnologia", nome: "Tecnologia", icone: Laptop },
  { slug: "marketing", nome: "Marketing, design e fotografia", icone: Megaphone },
  { slug: "industria", nome: "Indústria e produção", icone: Factory },
  { slug: "agro", nome: "Agro e campo", icone: Tractor },
  { slug: "eventos", nome: "Eventos e festas", icone: PartyPopper },
  { slug: "hotelaria", nome: "Hotelaria e turismo", icone: BedDouble },
  { slug: "jardinagem", nome: "Jardim e piscina", icone: Leaf },
  { slug: "pets", nome: "Pets", icone: PawPrint },
  { slug: "auto", nome: "Carros e motos", icone: Car },
  { slug: "seguranca", nome: "Segurança e portaria", icone: Shield },
  { slug: "outros", nome: "Outros", icone: Ellipsis },
] as const satisfies readonly { slug: string; nome: string; icone: LucideIcon }[];

export type Categoria = (typeof CATEGORIAS)[number]["slug"];
export const SLUGS_CATEGORIAS = CATEGORIAS.map((c) => c.slug) as [Categoria, ...Categoria[]];

export function categoria(slug: string) {
  return CATEGORIAS.find((c) => c.slug === slug) ?? CATEGORIAS[CATEGORIAS.length - 1];
}

export const TIPOS_ANUNCIO: Record<TipoAnuncio, { nome: string; selo: string; publicar: string }> = {
  vaga: { nome: "Vaga", selo: "Vaga", publicar: "Publicar vaga" },
  servico: { nome: "Serviço", selo: "Serviço", publicar: "Oferecer meus serviços" },
};

/**
 * O que um profissional pode oferecer. Cada um cai numa categoria da busca;
 * quem faz algo fora da lista escolhe "Outro serviço" e a categoria.
 */
export const OFICIOS = [
  { slug: "pedreiro", nome: "Pedreiro", categoria: "construcao" },
  { slug: "pintor", nome: "Pintor", categoria: "construcao" },
  { slug: "gesseiro", nome: "Gesseiro", categoria: "construcao" },
  { slug: "azulejista", nome: "Azulejista", categoria: "construcao" },
  { slug: "marceneiro", nome: "Marceneiro", categoria: "construcao" },
  { slug: "serralheiro", nome: "Serralheiro", categoria: "construcao" },
  { slug: "vidraceiro", nome: "Vidraceiro", categoria: "construcao" },
  { slug: "marido-de-aluguel", nome: "Marido de aluguel", categoria: "construcao" },
  { slug: "montador-de-moveis", nome: "Montador de móveis", categoria: "construcao" },
  { slug: "eletricista", nome: "Eletricista", categoria: "eletrica-hidraulica" },
  { slug: "encanador", nome: "Encanador", categoria: "eletrica-hidraulica" },
  { slug: "ar-condicionado", nome: "Ar-condicionado", categoria: "eletrica-hidraulica" },
  { slug: "eletrodomesticos", nome: "Conserto de eletrodomésticos", categoria: "eletrica-hidraulica" },
  { slug: "diarista", nome: "Diarista", categoria: "limpeza" },
  { slug: "passadeira", nome: "Passadeira", categoria: "limpeza" },
  { slug: "limpeza-pos-obra", nome: "Limpeza pós-obra", categoria: "limpeza" },
  { slug: "estofados", nome: "Limpeza de sofá e estofados", categoria: "limpeza" },
  { slug: "dedetizacao", nome: "Dedetização", categoria: "limpeza" },
  { slug: "baba", nome: "Babá", categoria: "cuidados" },
  { slug: "cuidador", nome: "Cuidador de idosos", categoria: "cuidados" },
  { slug: "pets", nome: "Banho e passeio de pets", categoria: "cuidados" },
  { slug: "cabeleireiro", nome: "Cabeleireiro", categoria: "beleza" },
  { slug: "barbeiro", nome: "Barbeiro", categoria: "beleza" },
  { slug: "manicure", nome: "Manicure e pedicure", categoria: "beleza" },
  { slug: "maquiagem", nome: "Maquiagem", categoria: "beleza" },
  { slug: "sobrancelha", nome: "Sobrancelha e depilação", categoria: "beleza" },
  { slug: "aulas", nome: "Aulas particulares", categoria: "educacao" },
  { slug: "aulas-musica", nome: "Aulas de música", categoria: "educacao" },
  { slug: "personal", nome: "Personal trainer", categoria: "educacao" },
  { slug: "informatica", nome: "Técnico de informática", categoria: "tecnologia" },
  { slug: "celular", nome: "Conserto de celular", categoria: "tecnologia" },
  { slug: "sites", nome: "Sites e redes sociais", categoria: "tecnologia" },
  { slug: "frete", nome: "Frete e mudança", categoria: "logistica" },
  { slug: "motorista", nome: "Motorista", categoria: "logistica" },
  { slug: "motoboy", nome: "Motoboy", categoria: "logistica" },
  { slug: "cozinheira", nome: "Cozinheira", categoria: "alimentacao" },
  { slug: "salgados", nome: "Salgados, bolos e doces", categoria: "alimentacao" },
  { slug: "garcom", nome: "Garçom", categoria: "eventos" },
  { slug: "churrasqueiro", nome: "Churrasqueiro", categoria: "eventos" },
  { slug: "dj", nome: "DJ e som", categoria: "eventos" },
  { slug: "fotografo", nome: "Fotógrafo", categoria: "eventos" },
  { slug: "decoracao", nome: "Decoração de festas", categoria: "eventos" },
  { slug: "jardineiro", nome: "Jardineiro", categoria: "jardinagem" },
  { slug: "piscineiro", nome: "Piscineiro", categoria: "jardinagem" },
  { slug: "rocagem", nome: "Roçagem e limpeza de lote", categoria: "jardinagem" },
  { slug: "mecanico", nome: "Mecânico", categoria: "auto" },
  { slug: "lava-jato", nome: "Lavagem de carros", categoria: "auto" },
  { slug: "funilaria", nome: "Funilaria e pintura", categoria: "auto" },
  { slug: "costureira", nome: "Costureira", categoria: "outros" },
  { slug: "chaveiro", nome: "Chaveiro", categoria: "outros" },
] as const satisfies readonly { slug: string; nome: string; categoria: Categoria }[];

export type Oficio = (typeof OFICIOS)[number]["slug"];
export const SLUGS_OFICIOS = OFICIOS.map((o) => o.slug) as [Oficio, ...Oficio[]];

export function oficio(slug: string | null | undefined) {
  return OFICIOS.find((o) => o.slug === slug) ?? null;
}

/** No máximo 8 serviços por pessoa (o banco confere de novo). */
export const MAX_SERVICOS = 8;
/** Fotos de trabalhos por serviço. */
export const MAX_FOTOS = 6;
/** A média das avaliações só aparece a partir deste total (uma nota isolada pesa demais). */
export const MIN_AVALIACOES = 3;

// ---- Desfazer match ------------------------------------------------------

/** Motivos para desfazer um match. `outro` é como a outra pessoa lê o motivo. */
export const MOTIVOS_DESFAZER = [
  { valor: "vaga_preenchida", nome: "A vaga já foi preenchida", outro: "a vaga já foi preenchida", soAutorVaga: true },
  { valor: "nao_combinou", nome: "Não chegamos a um acordo (valor, horário, local)", outro: "vocês não chegaram a um acordo" },
  { valor: "sem_resposta", nome: "A outra pessoa não respondeu", outro: "não teve resposta" },
  { valor: "nao_compareceu", nome: "A outra pessoa não apareceu no combinado", outro: "não compareceu ao combinado" },
  { valor: "desistiu", nome: "Desisti ou não preciso mais", outro: "desistiu ou não precisa mais" },
  {
    valor: "comportamento",
    nome: "Comportamento inadequado ou suspeito",
    outro: "relatou um problema para a equipe do Publike",
  },
  { valor: "outro", nome: "Outro motivo", outro: "outro motivo" },
] as const;
export type MotivoDesfazer = (typeof MOTIVOS_DESFAZER)[number]["valor"];
export const VALORES_MOTIVO_DESFAZER = MOTIVOS_DESFAZER.map((m) => m.valor) as [MotivoDesfazer, ...MotivoDesfazer[]];
/** Como a outra pessoa lê o motivo ("Motivo: não teve resposta"). */
export function motivoParaOutro(valor: string | null | undefined) {
  return MOTIVOS_DESFAZER.find((m) => m.valor === valor)?.outro ?? "outro motivo";
}
/** O motivo como quem desfez escolheu. */
export function nomeMotivoDesfazer(valor: string | null | undefined) {
  return MOTIVOS_DESFAZER.find((m) => m.valor === valor)?.nome ?? "Outro motivo";
}

// ---- Currículo ------------------------------------------------------------

export const ESCOLARIDADES = [
  { valor: "fundamental_incompleto", nome: "Fundamental incompleto" },
  { valor: "fundamental", nome: "Fundamental completo" },
  { valor: "medio_incompleto", nome: "Ensino médio incompleto" },
  { valor: "medio", nome: "Ensino médio completo" },
  { valor: "tecnico", nome: "Técnico" },
  { valor: "superior_incompleto", nome: "Superior incompleto (cursando)" },
  { valor: "superior", nome: "Superior completo" },
  { valor: "pos", nome: "Pós-graduação" },
] as const;
export type Escolaridade = (typeof ESCOLARIDADES)[number]["valor"];
export const VALORES_ESCOLARIDADE = ESCOLARIDADES.map((e) => e.valor) as [Escolaridade, ...Escolaridade[]];
export function nomeEscolaridade(valor: string | null | undefined) {
  return ESCOLARIDADES.find((e) => e.valor === valor)?.nome ?? null;
}
/** Escolaridades em que faz sentido dizer o curso. */
export const ESCOLARIDADES_COM_CURSO: readonly string[] = ["tecnico", "superior_incompleto", "superior", "pos"];

export const CNHS = ["A", "B", "AB", "C", "D", "E"] as const;
export type Cnh = (typeof CNHS)[number];

export const DISPONIBILIDADES = [
  { valor: "manha", nome: "Manhã" },
  { valor: "tarde", nome: "Tarde" },
  { valor: "noite", nome: "Noite" },
  { valor: "fim_de_semana", nome: "Fim de semana" },
  { valor: "escala", nome: "Escala (12x36, 6x1…)" },
] as const;
export type Disponibilidade = (typeof DISPONIBILIDADES)[number]["valor"];
export const VALORES_DISPONIBILIDADE = DISPONIBILIDADES.map((d) => d.valor) as [Disponibilidade, ...Disponibilidade[]];
export function nomeDisponibilidade(valor: string) {
  return DISPONIBILIDADES.find((d) => d.valor === valor)?.nome ?? valor;
}

export const MAX_EXPERIENCIAS = 10;
/** Estudos a mais, além de "Até onde você estudou". */
export const MAX_ESTUDOS = 4;
export const MAX_CURSOS = 12;
/** Tamanho máximo do PDF do currículo (o Storage também barra). */
export const MAX_PDF_MB = 5;
/** Regimes em que a vaga já vem marcada para pedir currículo. */
export const REGIMES_COM_CURRICULO: readonly Regime[] = ["clt", "aprendiz", "estagio", "trainee", "temporario"];

export const REGIMES: Record<Regime, { nome: string; selo: string; ajuda: string }> = {
  clt: { nome: "Com carteira (CLT)", selo: "CLT", ajuda: "Emprego com carteira assinada" },
  aprendiz: { nome: "Jovem Aprendiz", selo: "Aprendiz", ajuda: "Contrato de aprendiz, de 14 a 24 anos, com curso junto" },
  estagio: { nome: "Estágio", selo: "Estágio", ajuda: "Para estudantes" },
  trainee: { nome: "Trainee", selo: "Trainee", ajuda: "Programa para quem se formou há pouco" },
  temporario: { nome: "Temporário", selo: "Temporário", ajuda: "Contrato por um período" },
  intermitente: { nome: "Intermitente", selo: "Intermitente", ajuda: "Com carteira, chamado quando precisa e pago pelas horas trabalhadas" },
  diaria: { nome: "Diária", selo: "Diária", ajuda: "Paga por dia de trabalho" },
  freelance: { nome: "Freelance", selo: "Freelance", ajuda: "Trabalho pontual, por tarefa ou projeto" },
  produtividade: { nome: "Por produtividade / comissão", selo: "Comissão", ajuda: "Ganha por peça, por venda ou pelo que produzir" },
  autonomo: { nome: "Autônomo", selo: "Autônomo", ajuda: "Pessoa física sem CNPJ, paga por recibo (RPA)" },
  pj: { nome: "PJ / MEI", selo: "PJ", ajuda: "Contrato com CNPJ ou MEI" },
  outro: { nome: "Outro", selo: "Outro", ajuda: "Outra forma de contratação" },
};
export const LISTA_REGIMES = Object.keys(REGIMES) as [Regime, ...Regime[]];

// ---- Vaga completa (o banco confere os mesmos valores) ---------------------------

/** Benefícios que dá para marcar; o que não está aqui vai no campo livre. */
export const BENEFICIOS = [
  { valor: "vale_transporte", nome: "Vale-transporte" },
  { valor: "vale_refeicao", nome: "Vale-refeição" },
  { valor: "vale_alimentacao", nome: "Vale-alimentação" },
  { valor: "refeicao_no_local", nome: "Refeição no local" },
  { valor: "plano_saude", nome: "Plano de saúde" },
  { valor: "plano_odontologico", nome: "Plano odontológico" },
  { valor: "cesta_basica", nome: "Cesta básica" },
  { valor: "seguro_vida", nome: "Seguro de vida" },
  { valor: "ajuda_combustivel", nome: "Ajuda de combustível" },
  { valor: "auxilio_creche", nome: "Auxílio-creche" },
  { valor: "gympass", nome: "Academia" },
  { valor: "day_off", nome: "Folga no aniversário" },
] as const;
export type Beneficio = (typeof BENEFICIOS)[number]["valor"];
export const VALORES_BENEFICIO = BENEFICIOS.map((b) => b.valor) as [Beneficio, ...Beneficio[]];
export function nomeBeneficio(valor: string) {
  return BENEFICIOS.find((b) => b.valor === valor)?.nome ?? null;
}

export const EXPERIENCIAS = [
  { valor: "sem", nome: "Aceita sem experiência", curto: "Sem experiência" },
  { valor: "6_meses", nome: "Pelo menos 6 meses", curto: "6 meses" },
  { valor: "1_ano", nome: "Pelo menos 1 ano", curto: "1 ano" },
  { valor: "2_anos", nome: "2 anos ou mais", curto: "2 anos+" },
] as const;
export type Experiencia = (typeof EXPERIENCIAS)[number]["valor"];
export const VALORES_EXPERIENCIA = EXPERIENCIAS.map((e) => e.valor) as [Experiencia, ...Experiencia[]];
export function nomeExperiencia(valor: string | null | undefined) {
  return EXPERIENCIAS.find((e) => e.valor === valor)?.nome ?? null;
}

export const JORNADAS = [
  { valor: "integral", nome: "Período integral" },
  { valor: "meio_periodo", nome: "Meio período" },
  { valor: "escala_6x1", nome: "Escala 6x1" },
  { valor: "escala_12x36", nome: "Escala 12x36" },
  { valor: "noturno", nome: "Noturno" },
  { valor: "fim_de_semana", nome: "Fim de semana" },
  { valor: "flexivel", nome: "Horário flexível" },
] as const;
export type Jornada = (typeof JORNADAS)[number]["valor"];
export const VALORES_JORNADA = JORNADAS.map((j) => j.valor) as [Jornada, ...Jornada[]];
export function nomeJornada(valor: string | null | undefined) {
  return JORNADAS.find((j) => j.valor === valor)?.nome ?? null;
}

export const MODELOS = [
  { valor: "presencial", nome: "Presencial" },
  { valor: "hibrido", nome: "Híbrido" },
  { valor: "remoto", nome: "Remoto" },
] as const;
export type Modelo = (typeof MODELOS)[number]["valor"];
export const VALORES_MODELO = MODELOS.map((m) => m.valor) as [Modelo, ...Modelo[]];
export function nomeModelo(valor: string | null | undefined) {
  return MODELOS.find((m) => m.valor === valor)?.nome ?? null;
}

/** Vaga para pessoas com deficiência (Lei de Cotas): também para PCD ou só para PCD. */
export const PCDS = [
  { valor: "tambem", nome: "Também para PCD", ajuda: "Pessoas com deficiência são bem-vindas" },
  { valor: "exclusiva", nome: "Exclusiva para PCD", ajuda: "Só para pessoas com deficiência" },
] as const;
export type Pcd = (typeof PCDS)[number]["valor"];
export const VALORES_PCD = PCDS.map((p) => p.valor) as [Pcd, ...Pcd[]];
export function nomePcd(valor: string | null | undefined) {
  return PCDS.find((p) => p.valor === valor)?.nome ?? null;
}

export const UNIDADES: Record<Unidade, string> = {
  hora: "por hora",
  dia: "por dia (diária)",
  semana: "por semana",
  mes: "por mês",
  servico: "pelo serviço",
  m2: "por m²",
  visita: "por visita",
};
export const LISTA_UNIDADES = Object.keys(UNIDADES) as [Unidade, ...Unidade[]];
/** Como um profissional cobra. */
export const UNIDADES_SERVICO = ["hora", "dia", "servico", "m2", "visita"] as const satisfies readonly Unidade[];

export const TIPOS_CONTA: Record<TipoConta, { nome: string; minusculo: string; ajuda: string }> = {
  pessoa: { nome: "Pessoa", minusculo: "pessoa", ajuda: "Procuro trabalho ou contrato para casa" },
  comercio: { nome: "Comércio", minusculo: "comércio", ajuda: "Loja, bar, salão, oficina, padaria…" },
  empresa: { nome: "Empresa", minusculo: "empresa", ajuda: "Empresa, indústria, condomínio, ONG…" },
  agencia: { nome: "Agência / RH", minusculo: "agência de emprego", ajuda: "Recruto para outras empresas" },
};
export const LISTA_TIPOS_CONTA = Object.keys(TIPOS_CONTA) as [TipoConta, ...TipoConta[]];

/** Anúncios no ar ao mesmo tempo e publicações por dia (o banco confere). */
export const LIMITES_CONTA = {
  comum: { noAr: 20, porDia: 10 },
  /** recados na linha do tempo, por conta, nas últimas 24 horas */
  recadosPorDia: 5,
  /** agência de emprego / RH com o CNPJ conferido pela equipe: publica mais por dia (o no ar segue o de todos) */
  agenciaVerificada: { porDia: 50 },
  /**
   * Acima das 20 vagas grátis, só com um plano por faixa (decisão de 10/11/2026, migração 20270413130000): o Plano
   * Empresa vai até 50 no ar e o Plano Agência até 200.
   */
  comPlano: { empresa: 50, agencia: 200 },
} as const;

/**
 * Etapas de quem curtiu um anúncio, marcadas por quem publicou. Quem curtiu vê a
 * etapa (com o nome `paraQuemCurtiu`); a anotação fica só com quem publicou.
 * Vagas e serviços têm etapas próprias (ver `etapasDoTipo`).
 */
export const ETAPAS_CANDIDATO = {
  novo: { nome: "Novo", paraQuemCurtiu: "Recebido", vaga: true, servico: true },
  analise: { nome: "Em análise", paraQuemCurtiu: "Em análise", vaga: true, servico: false },
  entrevista: { nome: "Entrevista", paraQuemCurtiu: "Entrevista", vaga: true, servico: false },
  contratado: { nome: "Contratado", paraQuemCurtiu: "Contratado", vaga: true, servico: false },
  orcamento: { nome: "Orçamento enviado", paraQuemCurtiu: "Orçamento enviado", vaga: false, servico: true },
  agendado: { nome: "Agendado", paraQuemCurtiu: "Agendado", vaga: false, servico: true },
  concluido: { nome: "Concluído", paraQuemCurtiu: "Concluído", vaga: false, servico: true },
  nao_seguiu: { nome: "Não seguiu", paraQuemCurtiu: "Encerrado", vaga: true, servico: true },
} as const;
export type EtapaCandidato = keyof typeof ETAPAS_CANDIDATO;

/** As etapas de uma vaga ou de um serviço, na ordem. */
export function etapasDoTipo(tipo: string): EtapaCandidato[] {
  const chave = tipo === "servico" ? "servico" : "vaga";
  return (Object.keys(ETAPAS_CANDIDATO) as EtapaCandidato[]).filter((e) => ETAPAS_CANDIDATO[e][chave]);
}

/**
 * As etapas que quem publicou pode marcar agora, pelo pé em que está a curtida.
 * Entrevista e Contratado (no serviço, Orçamento, Agendado e Concluído) só depois
 * do match, que é o que libera a conversa: antes dele, vaga vai só até "Em análise"
 * e serviço fica em "Novo" (para não seguir, há Dispensar e Recusar). Quem foi
 * dispensado ou desfez o match não muda mais de etapa.
 */
export function etapasPermitidas(tipo: string, status: string): EtapaCandidato[] {
  if (status === "match") return etapasDoTipo(tipo);
  if (status === "pendente") return tipo === "servico" ? ["novo"] : ["novo", "analise"];
  return [];
}

/**
 * A etapa que vale para a curtida. Esperando resposta, uma etapa mais adiante
 * (marcada quando o site ainda deixava) conta como "Novo".
 */
export function etapaQueVale(tipo: string, status: string, etapa: EtapaCandidato): EtapaCandidato {
  return status === "pendente" && !etapasPermitidas(tipo, status).includes(etapa) ? "novo" : etapa;
}

/**
 * A etapa que quem curtiu vê (null: nenhuma). Só enquanto espera resposta ou depois do
 * match; "Novo" não aparece, e quem foi dispensado ou desfez o match não vê etapa.
 */
export function etapaParaQuemCurtiu(
  tipo: string,
  status: string,
  etapa: EtapaCandidato | null | undefined,
): EtapaCandidato | null {
  if (!etapa || (status !== "pendente" && status !== "match")) return null;
  const vale = etapaQueVale(tipo, status, etapa);
  return vale === "novo" ? null : vale;
}

type PeDaCurtida = { status: string; aceita_em?: string | null; interesse_em?: string | null };

/**
 * A etapa de um candidato de vaga nas abas de Candidatos e na faixa da Hoje: Novos, Em análise, Entrevista,
 * Contratados ou Não seguiu (dispensado, match desfeito ou marcado "Não seguiu").
 */
export function abaDaEtapa(c: {
  status: string;
  etapa?: EtapaCandidato | string | null;
}): "novos" | "analise" | "entrevista" | "contratados" | "nao_seguiu" {
  if (c.status !== "pendente" && c.status !== "match") return "nao_seguiu";
  const etapa = etapaQueVale("vaga", c.status, ((c.etapa as EtapaCandidato) ?? "novo") || "novo");
  if (etapa === "analise") return "analise";
  if (etapa === "entrevista") return "entrevista";
  if (etapa === "contratado") return "contratados";
  if (etapa === "nao_seguiu") return "nao_seguiu";
  return "novos";
}

/**
 * Quem publicou aceitou, mas a vaga pede currículo e a pessoa ainda não mandou: o
 * status continua "pendente" e o match sai sozinho quando o currículo chegar.
 */
export const esperaCurriculo = (c: PeDaCurtida) => c.status === "pendente" && Boolean(c.aceita_em);

/**
 * Demonstrou interesse sem currículo numa vaga que pede currículo: ainda não é candidatura, não espera resposta (a
 * empresa chama se quiser) e vira candidatura quando o currículo chega (migração 20271212120000).
 */
export const ehInteresse = (c: PeDaCurtida) => c.status === "pendente" && Boolean(c.interesse_em);

/** Espera a resposta de quem publicou (aceitar ou dispensar); o interesse sem currículo não espera. */
export const esperaResposta = (c: PeDaCurtida) => c.status === "pendente" && !c.aceita_em && !c.interesse_em;

/** O pé em que está a curtida, com "aceita" para quem já foi aceito e falta mandar o currículo. */
export const situacaoDaCurtida = (c: PeDaCurtida) =>
  esperaCurriculo(c) ? "aceita" : ehInteresse(c) ? "interesse" : c.status;

export const STATUS_ANUNCIO: Record<StatusAnuncio, { nome: string; ajuda: string }> = {
  ativo: { nome: "No ar", ajuda: "Aparece nas buscas" },
  pausado: { nome: "Pausado", ajuda: "Escondido até você reativar" },
  encerrado: { nome: "Encerrado", ajuda: "Você encerrou este anúncio" },
  expirado: { nome: "Expirado", ajuda: "Passou do prazo; renove para voltar" },
  em_analise: { nome: "Em análise", ajuda: "Recebeu denúncias; a moderação vai olhar" },
  removido: { nome: "Removido", ajuda: "Removido pela moderação" },
};

export const MOTIVOS_DENUNCIA = [
  { valor: "cobra_taxa", nome: "Cobra para contratar", ajuda: "Pede dinheiro para curso, uniforme, exame ou cadastro." },
  { valor: "golpe", nome: "Parece golpe", ajuda: "Pede Pix adiantado, senha, dados do banco ou documentos sem motivo." },
  { valor: "enganoso", nome: "Informação falsa", ajuda: "A vaga ou o serviço não existe, ou o valor é enganoso." },
  { valor: "discriminacao", nome: "Discriminação", ajuda: "Exclui pessoas por cor, gênero, idade, religião, deficiência…" },
  { valor: "ofensivo", nome: "Conteúdo ofensivo", ajuda: "Palavrões, assédio ou conteúdo impróprio." },
  { valor: "spam", nome: "Spam ou repetido", ajuda: "O mesmo anúncio publicado várias vezes, propaganda." },
  { valor: "outro", nome: "Outro motivo", ajuda: "Conte nos detalhes o que aconteceu." },
] as const;
export type MotivoDenuncia = (typeof MOTIVOS_DENUNCIA)[number]["valor"];

/**
 * O que aconteceu numa conversa (a denúncia pela conversa do site, migração 20271102120000): só situações reais, como a
 * janela da denúncia diz.
 */
export const MOTIVOS_DENUNCIA_CONVERSA = [
  { valor: "cobra_dinheiro", nome: "Pediu dinheiro", ajuda: "Pix, taxa, curso, uniforme ou exame pago para contratar." },
  {
    valor: "pede_dados",
    nome: "Pediu dados ou documentos",
    ajuda: "Senha, código, dados do banco ou foto de documento sem motivo.",
  },
  { valor: "golpe", nome: "Vaga falsa ou golpe", ajuda: "A vaga ou a empresa não existe, ou a proposta engana." },
  {
    valor: "assedio",
    nome: "Assédio, ofensa ou ameaça",
    ajuda: "Mensagens desrespeitosas, de cunho sexual, ofensas ou ameaças.",
  },
  { valor: "outro", nome: "Outra situação grave", ajuda: "Conte nos detalhes o que aconteceu." },
] as const;
export type MotivoDenunciaConversa = (typeof MOTIVOS_DENUNCIA_CONVERSA)[number]["valor"];

/** "a, b e c" */
export function emLista(itens: readonly string[]) {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * As cidades onde o Publike funciona (Goiânia e região, Anápolis e região). Cada praça
 * (`pracas.ts`) diz quais são as suas.
 */
export const CIDADES = [
  "Goiânia",
  "Aparecida de Goiânia",
  "Senador Canedo",
  "Trindade",
  "Goianira",
  "Nerópolis",
  "Hidrolândia",
  "Bela Vista de Goiás",
  "Abadia de Goiás",
  "Aragoiânia",
  "Bonfinópolis",
  "Brazabrantes",
  "Caldazinha",
  "Caturaí",
  "Goianápolis",
  "Guapó",
  "Inhumas",
  "Nova Veneza",
  "Santo Antônio de Goiás",
  "Terezópolis de Goiás",
  // até 100 km de Goiânia (18/12/2026): ainda sem procura, entram para a vaga de lá poder ser publicada
  "Americano do Brasil",
  "Anicuns",
  "Araçu",
  "Avelinópolis",
  "Campestre de Goiás",
  "Cezarina",
  "Cristianópolis",
  "Cromínia",
  "Edealina",
  "Indiara",
  "Itaberaí",
  "Itauçu",
  "Leopoldo de Bulhões",
  "Mairipotaba",
  "Nazário",
  "Palmeiras de Goiás",
  "Palminópolis",
  "Piracanjuba",
  "Pontalina",
  "Professor Jamil",
  "Santa Bárbara de Goiás",
  "Silvânia",
  "São Miguel do Passa Quatro",
  "Turvânia",
  "Varjão",
  "Vianópolis",
  // Anápolis e região (a segunda praça, 31/10/2026)
  "Anápolis",
  "Abadiânia",
  "Campo Limpo de Goiás",
  "Damolândia",
  "Ouro Verde de Goiás",
  "Petrolina de Goiás",
  // até 100 km de Goiânia, ao norte e mais perto de Anápolis (18/12/2026)
  "Corumbá de Goiás",
  "Gameleira de Goiás",
  "Itaguari",
  "Jesúpolis",
  "Pirenópolis",
  "Santa Rosa de Goiás",
  "São Francisco de Goiás",
  "Taquaral de Goiás",
] as const;
export type Cidade = (typeof CIDADES)[number];

/** Regiões de Goiânia (os bairros de cada uma ficam em regioes.ts). */
export const REGIOES = ["Centro", "Norte", "Sul", "Leste", "Oeste", "Noroeste", "Sudoeste"] as const;
export type Regiao = (typeof REGIOES)[number];

/** As cidades divididas em regiões (hoje, só Goiânia); nas outras, a cidade inteira é uma área só. */
export const REGIOES_DAS_CIDADES: Partial<Record<Cidade, readonly Regiao[]>> = { Goiânia: REGIOES };

/** "Goiânia: Sul": a área de uma região da cidade (onde um profissional atende). */
export const areaDaRegiao = (cidade: string, regiao: string) => `${cidade}: ${regiao}`;

/** "Goiânia: Sul" → { cidade: "Goiânia", regiao: "Sul" }; a cidade inteira vem sem região. */
export function partesDaArea(area: string): { cidade: string; regiao: string | null } {
  const i = area.indexOf(": ");
  return i > 0 ? { cidade: area.slice(0, i), regiao: area.slice(i + 2) } : { cidade: area, regiao: null };
}

/**
 * Onde um profissional atende: uma região de uma cidade dividida em regiões ("Goiânia: Sul"),
 * a cidade inteira ("Goiânia") ou outra cidade da praça.
 */
export const AREAS_ATENDIMENTO = CIDADES.flatMap((c) => [
  c,
  ...(REGIOES_DAS_CIDADES[c] ?? []).map((r) => areaDaRegiao(c, r)),
]);

/** A cidade inteira já cobre as regiões dela: ["Goiânia", "Goiânia: Sul"] → ["Goiânia"]. */
export function areasSemRepetir(areas: readonly string[]) {
  return areas.filter((a) => {
    const { cidade, regiao } = partesDaArea(a);
    return !regiao || !areas.includes(cidade);
  });
}

/** "Goiânia: Sul" → "Região Sul"; cidade fica igual. */
export function nomeDaAreaAtendida(area: string) {
  const { regiao } = partesDaArea(area);
  return regiao ? `Região ${regiao}` : area;
}

/** Junta as regiões de cada cidade ("Região Sul e Sudoeste de Goiânia") e lista as cidades. */
export function descreverAtendimento(areas: readonly string[]) {
  const regioes = new Map<string, string[]>();
  const cidades: string[] = [];
  for (const area of areas) {
    const { cidade, regiao } = partesDaArea(area);
    if (regiao) regioes.set(cidade, [...(regioes.get(cidade) ?? []), regiao]);
    else cidades.push(area);
  }
  const partes = [...regioes].map(
    ([cidade, rs]) => `${rs.length === 1 ? "Região" : "Regiões"} ${emLista(rs)} de ${cidade}`,
  );
  return emLista([...partes, ...cidades]);
}

/** De onde quem recomenda conhece o profissional ("Eu recomendo"). */
/**
 * Versão das regras e da política de privacidade (a data da mudança). Quem cria a conta
 * aceita esta versão, e o banco guarda qual foi (privado.aceites). Mudou o texto que vale
 * para todo mundo, mude a data.
 */
export const VERSAO_TERMOS = "2026-10-13";

/** Explica o que é seguir: vai uma vez, embaixo dos botões de seguir. */
export const TEXTO_SEGUIR = "Quem segue recebe um aviso quando sair anúncio novo.";

export const RELACOES_RECOMENDACAO = {
  vizinho: "Vizinho",
  cliente: "Cliente",
  ex_patrao: "Ex-patrão ou ex-patroa",
  colega: "Colega de trabalho",
} as const;
export type RelacaoRecomendacao = keyof typeof RELACOES_RECOMENDACAO;

/** O menor título de vaga, em letras: "Babá" tem 4 (25/12/2026; no banco, migração 20280214120000). */
export const TITULO_DA_VAGA_MINIMO = 3;
