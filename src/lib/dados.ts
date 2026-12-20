import "server-only";
import { cacheLife } from "next/cache";
import { after } from "next/server";
import { cache } from "react";
import type { CamposDaVaga } from "./aderencia";
import { lerResposta, type Resposta } from "./resposta";
import { lerReputacao, type Reputacao } from "./reputacao";
import { MODO_DEMO } from "./config";
import { ETAPAS_CANDIDATO, etapaQueVale, VERSAO_TERMOS, type EtapaCandidato } from "./constantes";
import * as demo from "./demo";
import { iaConfigurada } from "./ia/openai";
import { raioDaBusca, type Filtros } from "./filtros";
import { lerRecursos, type RecursosPagos } from "./recursos-pagos";
import { chavesDaRegiao, type Local } from "./regioes";
import { faltaColuna } from "./servidor/comeca-ja";
import { fotosDosAutores } from "./servidor/fotos-autores";
import { criarClientePublico, criarClienteServidor } from "./supabase/servidor";
import { agoraDaRequisicao } from "./tempo";
import type {
  AnuncioCompleto,
  AnuncioDoPerfil,
  AnuncioResumo,
  AvaliacaoPublica,
  AvaliacaoRecebida,
  Curriculo,
  CurriculoDoInteressado,
  Experiencia,
  Interessado,
  ItemModeracao,
  Match,
  MeuAnuncio,
  MeuPerfil,
  MeuServico,
  MinhaAvaliacao,
  MinhaCurtida,
  Perfil,
  Usuario,
  VagaDescobrir,
} from "./tipos";
import { estudandoDoBanco } from "./estagio";
import { estudosDoBanco } from "./estudos";
import { UUID } from "./validacao";
import { perguntasDoBanco, respostasDoBanco, type Pergunta, type Respostas } from "./vaga-extra";
import { situacaoDoBanco, type SituacaoContinua } from "./vaga-continua";
import { selosDoBanco, situacaoDosSelosDoBanco, type Selos, type SituacaoDosSelos } from "./selos";
import { logoNoCartao } from "@/lib/candidatura";
import { comFuncaoDasVagas } from "./servidor/funcoes-pelo-contexto";

// Leituras do banco usadas pelas páginas (sempre no servidor).
// No modo demonstração, devolvem os dados de exemplo de demo.ts.

function falha(onde: string, erro: { message: string }): never {
  throw new Error(`Publike: falha ao ler ${onde}: ${erro.message}`);
}

/** Nome que veio da conta Google, Facebook ou LinkedIn, para sugerir no perfil. */
function nomeDaConta(meta: Record<string, unknown> | undefined): string | null {
  if (!meta) return null;
  const texto = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
  const nome =
    texto(meta.full_name) ||
    texto(meta.name) ||
    [texto(meta.given_name), texto(meta.family_name)].filter(Boolean).join(" ");
  return nome ? nome.slice(0, 80) : null;
}

/**
 * Quem está logado (ou null). Validado pelo Supabase a cada visita. Quem é da equipe de uma agência
 * e escolheu agir por ela tem no token a conta ("conta"): o `id` é o da agência (o banco faz o
 * mesmo, em conta_atual()). O papel vem do banco a cada visita: quem foi tirado da equipe volta na
 * hora para a própria conta, e quem mudou de papel já vê o novo.
 */
export const obterUsuario = cache(async (): Promise<Usuario | null> => {
  if (MODO_DEMO) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  let conta =
    typeof claims.conta === "string" && UUID.test(claims.conta) && claims.conta !== claims.sub ? claims.conta : null;
  let papel: Usuario["papel"] = "dono";
  // a equipe do Publike vendo como o dono (migração 20270919120000): o papel é o do dono, e a conta vale enquanto o
  // banco confirmar (o prazo de 1 hora e a equipe são conferidos lá)
  const olhando = Boolean(conta) && claims.papel === "olhar";
  if (conta && olhando) {
    const { data: atual } = await supabase.rpc("conta_atual");
    if (atual !== conta) conta = null;
  } else if (conta) {
    const { data: doBanco } = await supabase.rpc("papel_na_conta");
    if (doBanco === "admin" || doBanco === "recrutador") papel = doBanco;
    else conta = null;
  }
  return {
    id: conta ?? claims.sub,
    pessoaId: claims.sub,
    papel,
    email: typeof claims.email === "string" && claims.email ? claims.email : null,
    telefone: typeof claims.phone === "string" && claims.phone ? claims.phone : null,
    nome: nomeDaConta(claims.user_metadata as Record<string, unknown> | undefined),
    ...(olhando && conta ? { olhando: true } : {}),
  };
});

export const obterMeuPerfil = cache(async (): Promise<MeuPerfil | null> => {
  const usuario = await obterUsuario();
  if (!usuario) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("perfis")
    .select(
      "id, nome, tipo, foto, cidade, bairro, sobre, servicos, verificado, criado_em, suspenso_ate, cnpj, contatos(whatsapp, email, receber_emails)",
    )
    .eq("id", usuario.id)
    .maybeSingle();
  if (error) falha("perfil", error);
  if (!data) return null;
  const { contatos, ...perfil } = data;
  return {
    ...perfil,
    whatsapp: contatos?.whatsapp ?? null,
    email: contatos?.email ?? null,
    receber_emails: contatos?.receber_emails ?? true,
  };
});

/**
 * Perfil pronto para publicar e curtir (03/11/2026): todo mundo com WhatsApp; quem contrata (comércio, empresa,
 * agência) também com e-mail, por onde chegam os avisos e a nota fiscal. Quem não tem é levado a completar na
 * próxima ação (publicar, curtir, entrar).
 */
export function perfilCompleto(perfil: MeuPerfil | null) {
  if (!perfil?.whatsapp) return false;
  return perfil.tipo === "pessoa" || Boolean(perfil.email);
}

/**
 * Antes de aceitar um candidato (o contato da empresa vai para ele): o WhatsApp e, de quem contrata, o e-mail.
 * null: pode aceitar. Quem é da equipe (recrutador) não mexe no perfil da conta: pede a quem administra. O admin
 * (no computador, pelas telas do admin) não passa por aqui.
 */
export async function faltaContatoParaAceitar(voltar: string): Promise<{ erro: string; ir?: string } | null> {
  const [usuario, perfil] = await Promise.all([obterUsuario(), obterMeuPerfil().catch(() => null)]);
  if (!usuario || perfilCompleto(perfil)) return null;
  const oQue = perfil?.tipo === "pessoa" ? "o WhatsApp" : "o WhatsApp e o e-mail";
  if (usuario.papel === "recrutador")
    return {
      erro: `Para aceitar candidatos, a conta precisa de ${oQue}. Peça a quem administra a conta para completar o perfil.`,
    };
  return {
    erro: `Para aceitar, complete o perfil com ${oQue}: é o contato que o candidato recebe.`,
    ir: `/perfil?completar=1&next=${encodeURIComponent(voltar)}`,
  };
}

/**
 * Logo depois de entrar só se pede o perfil de quem não tem nenhum contato (a conta nova): a conta antiga sem o
 * WhatsApp ou o e-mail completa na próxima ação (perfilCompleto), sem travar a entrada.
 */
export function perfilParaEntrar(perfil: MeuPerfil | null) {
  return Boolean(perfil && (perfil.whatsapp || perfil.email));
}

/**
 * A conta ainda não aceitou as regras e a política de privacidade desta versão
 * (conta criada pela equipe no admin). Sem a função no banco, segue sem pedir.
 */
export async function aceitePendente() {
  if (MODO_DEMO) return false;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("aceite_pendente", { p_versao: VERSAO_TERMOS });
  return !error && data === true;
}

/** Moderador com a sessão em dia: quem ativou a verificação em duas etapas digitou o código (migração 20271126120000). */
export const ehModerador = cache(async () => {
  if (MODO_DEMO) return false;
  const usuario = await obterUsuario();
  if (!usuario) return false;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("eh_moderador");
  return data === true;
});

/**
 * Quem é da equipe no site (moderação ou números) e a verificação em duas etapas dela (migração 20271126120000).
 * `sessaoOk` falso: as telas da equipe pedem o código do app (`ativou`) ou que ative (`exigida`). Quem não é da equipe
 * recebe tudo falso; nulo é "não deu para saber" (o banco sem a migração): quem chama segue como antes.
 */
export type MinhaEquipe = {
  daEquipe: boolean;
  moderador: boolean;
  numeros: boolean;
  ativou: boolean;
  exigida: boolean;
  sessaoOk: boolean;
};

const FORA_DA_EQUIPE: MinhaEquipe = {
  daEquipe: false,
  moderador: false,
  numeros: false,
  ativou: false,
  exigida: false,
  sessaoOk: true,
};

export const minhaEquipe = cache(async (): Promise<MinhaEquipe | null> => {
  if (MODO_DEMO) return FORA_DA_EQUIPE;
  const usuario = await obterUsuario();
  if (!usuario) return FORA_DA_EQUIPE;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("duas_etapas_da_equipe");
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: não deu para ler a verificação da equipe: ${error.message}`);
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return FORA_DA_EQUIPE;
  const d = data as Record<string, unknown>;
  return {
    daEquipe: d.moderador === true || d.numeros === true,
    moderador: d.moderador === true,
    numeros: d.numeros === true,
    ativou: d.ativou === true,
    exigida: d.exigida === true,
    sessaoOk: d.sessao_ok !== false,
  };
});

/** Quem a equipe liberou (e-mail @publike.org, em Admin › Moderadores) vê os números do Painel em /equipe. */
export const possoVerPainelNoSite = cache(async () => {
  if (MODO_DEMO) return false;
  const usuario = await obterUsuario();
  if (!usuario) return false;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("posso_ver_painel_no_site");
  return !error && data === true;
});

/** O copiloto de contratação (teste): só para as contas que o admin liberou. */
export const copilotoLiberado = cache(async () => {
  if (MODO_DEMO) return false;
  const usuario = await obterUsuario();
  if (!usuario) return false;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("copiloto_liberado");
  return !error && data === true;
});

/**
 * A Triagem com IA e o Teste Prático da conta: liberado, até quando e se já experimentou os 15 dias grátis
 * (migração 20261215120000). Sem a migração, null, e as páginas seguem como antes.
 */
export const recursosPagos = cache(async (): Promise<RecursosPagos | null> => {
  if (MODO_DEMO) return null;
  const usuario = await obterUsuario();
  if (!usuario) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("recursos_pagos");
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: falha ao ler os recursos pagos: ${error.message}`);
    return null;
  }
  return lerRecursos(data);
});

/** Botão "Melhorar texto": ligado no admin e com a chave da IA no servidor. */
export const ajudaDaIADisponivel = cache(async () => {
  if (MODO_DEMO || !iaConfigurada()) return false;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("config_publica");
  return Boolean(data?.[0]?.ia_melhorar_texto);
});

/**
 * A mesma conta de `ajudaDaIADisponivel`, sem sessão e guardada por 1 hora: para a
 * home, que não pode ler o banco a cada visita (a faixa "Tem a arte da vaga?").
 */
export async function iaLigadaNoSite(): Promise<boolean> {
  "use cache";
  // a página inteira vale pelo tempo mais curto guardado nela: "minutes" a regravava a cada minuto na Vercel
  cacheLife("hours");
  if (MODO_DEMO || !iaConfigurada()) return false;
  const { data } = await criarClientePublico().rpc("config_publica");
  return Boolean(data?.[0]?.ia_melhorar_texto);
}

/** Busca da página inicial. Com `local`, os anúncios do bairro, da região e da cidade vêm primeiro. */
/** Com o CEP de casa e medindo a partir de casa, a ordem é só pela distância. */
function porDistancia(f: Filtros, local: Local | null) {
  return Boolean(local?.ponto) && f.lat === local!.ponto!.lat && f.lng === local!.ponto!.lng;
}

export async function buscarAnuncios(
  f: Filtros,
  agora: number,
  local: Local | null = null,
  /** com `f.meus`: só os anúncios desta conta */
  autorId: string | null = null,
  /** `tudo`: até o que o banco deixa (200), como o "Só os meus" (o "Combina mais", que filtra depois) */
  { tudo = false }: { tudo?: boolean } = {},
): Promise<AnuncioResumo[]> {
  if (f.meus && !autorId) return [];
  if (MODO_DEMO) {
    const lista = demo.buscarDemo(f, agora, local).filter((a) => !f.quem || a.autor_tipo === f.quem);
    return f.meus ? lista.filter((a) => a.autor_id === autorId) : lista;
  }
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("buscar_anuncios", {
    p_lat: f.lat,
    p_lng: f.lng,
    // "Só os meus": a região toda (o banco limita a 100 km e 200 anúncios), e o filtro vem depois
    p_raio_km: f.meus ? 100 : raioDaBusca(f),
    p_tipo: f.tipo,
    p_categoria: f.categoria,
    p_regime: f.regime,
    p_texto: f.q || null,
    // "combina" ordena depois, pelo % de match (aqui vem do mais perto)
    p_ordem: f.ordem === "recentes" || f.ordem === "relevantes" || f.ordem === "ultimas" ? f.ordem : "perto",
    // com turno ou quem publicou, o filtro vem depois: busca mais para sobrarem bastantes
    p_limite: tudo || f.meus || f.turno || f.quem ? 200 : 120,
    p_cidade: local?.cidade ?? null,
    p_bairro: local?.bairro || null,
    p_bairros_regiao: local?.regiao ? chavesDaRegiao(local.regiao) : null,
    p_regiao: local?.regiao ?? null,
    // com o CEP de casa (e medindo de casa), vale só a distância
    p_por_distancia: porDistancia(f, local),
  });
  if (error) falha("anúncios", error);
  // quem publicou (empresa, comércio, agência ou pessoa): pelo tipo da conta de cada anúncio
  const lista = f.quem ? (data ?? []).filter((a) => a.autor_tipo === f.quem) : (data ?? []);
  return f.meus ? lista.filter((a) => a.autor_id === autorId) : lista;
}

export const obterAnuncio = cache(async (id: string): Promise<AnuncioCompleto | null> => {
  if (MODO_DEMO) return demo.obterAnuncioDemo(id, await agoraDaRequisicao());
  if (!UUID.test(id)) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("obter_anuncio", { p_id: id }).maybeSingle();
  if (error) falha("anúncio", error);
  return data ?? null;
});

// em cache: o menu do painel e a página leem na mesma requisição
export const listarMeusAnuncios = cache(async (): Promise<MeuAnuncio[]> => {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("meus_anuncios");
  if (error) falha("seus anúncios", error);
  return data ?? [];
});

/** Se quem está logado tem anúncio no ar (para mostrar o filtro "Só os meus" só a quem publica). */
export async function temAnuncioNoAr(usuarioId: string): Promise<boolean> {
  const supabase = await criarClienteServidor();
  const { count, error } = await supabase
    .from("anuncios")
    .select("id", { count: "exact", head: true })
    .eq("autor_id", usuarioId)
    .eq("status", "ativo");
  return !error && (count ?? 0) > 0;
}

/** Os serviços de quem está logado, para o cadastro "Meus serviços". */
export async function listarMeusServicos(): Promise<MeuServico[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("meus_servicos");
  if (error) falha("seus serviços", error);
  return data ?? [];
}

/**
 * As marcas das curtidas pendentes, por "anúncio:perfil": `aceita` (quem publicou aceitou e falta o currículo; a regra
 * de antes de 12/12/2026, que não acontece mais) e `interesse` (a vaga pede currículo e a pessoa demonstrou interesse
 * sem ter: ainda não é candidatura; migração 20271212120000). O banco só entrega as minhas e as das minhas vagas. Sem
 * as migrações, nenhuma.
 */
type MarcaDaCurtida = { aceita: string | null; interesse: string | null };
const marcasDasCurtidas = cache(async (): Promise<Map<string, MarcaDaCurtida>> => {
  if (MODO_DEMO) return new Map();
  const supabase = await criarClienteServidor();
  const comInteresse = await supabase
    .from("curtidas")
    .select("anuncio_id, perfil_id, aceita_em, interesse_em")
    .eq("status", "pendente")
    .or("aceita_em.not.is.null,interesse_em.not.is.null");
  let linhas: { anuncio_id: string; perfil_id: string; aceita_em: string | null; interesse_em?: string | null }[];
  if (!comInteresse.error) linhas = comInteresse.data ?? [];
  else {
    // sem a migração do interesse, só os aceites
    const { data, error } = await supabase
      .from("curtidas")
      .select("anuncio_id, perfil_id, aceita_em")
      .eq("status", "pendente")
      .not("aceita_em", "is", null);
    if (error) {
      console.error(`Publike: falha ao ler os aceites que esperam o currículo: ${error.message}`);
      return new Map();
    }
    linhas = data ?? [];
  }
  return new Map(
    linhas.map((l) => [`${l.anuncio_id}:${l.perfil_id}`, { aceita: l.aceita_em, interesse: l.interesse_em ?? null }]),
  );
});

const marcaDe = (marcas: Map<string, MarcaDaCurtida>, chave: string) => ({
  aceita_em: marcas.get(chave)?.aceita ?? null,
  interesse_em: marcas.get(chave)?.interesse ?? null,
});

/** Das vagas da lista, as que pedem currículo (de quem não publicou, só as que estão no ar aparecem). */
export async function vagasQuePedemCurriculo(anuncioIds: string[]): Promise<Set<string>> {
  const ids = anuncioIds.filter((id) => UUID.test(id));
  if (MODO_DEMO || !ids.length) return new Set();
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("anuncios").select("id").in("id", ids).eq("pede_curriculo", true);
  return new Set((data ?? []).map((a) => a.id));
}

/** Quem publicou esta vaga já me aceitou e falta só o meu currículo? */
export async function aceitoEsperandoMeuCurriculo(anuncioId: string): Promise<boolean> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return false;
  const usuario = await obterUsuario();
  if (!usuario) return false;
  return Boolean((await marcasDasCurtidas()).get(`${anuncioId}:${usuario.id}`)?.aceita);
}

/** Demonstrei interesse nesta vaga sem currículo (ainda não é candidatura)? Desde quando. */
export async function meuInteresse(anuncioId: string): Promise<string | null> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return null;
  const usuario = await obterUsuario();
  if (!usuario) return null;
  return (await marcasDasCurtidas()).get(`${anuncioId}:${usuario.id}`)?.interesse ?? null;
}

/**
 * Os candidatos de uma vaga minha. Quem está no banco de reserva (vaga sempre aberta) não entra: ainda não é
 * candidato até a empresa chamar e a pessoa confirmar. `{ reserva: true }` traz só a reserva.
 */
export async function listarInteressados(anuncioId: string, { reserva = false } = {}): Promise<Interessado[]> {
  const supabase = await criarClienteServidor();
  const [{ data, error }, aceitas] = await Promise.all([
    supabase.rpc("interessados", { p_anuncio: anuncioId }),
    marcasDasCurtidas(),
  ]);
  if (error) falha("interessados", error);
  return (data ?? [])
    .filter((l) => (l.status === "reserva") === reserva)
    .map((l) => ({ ...l, ...marcaDe(aceitas, `${anuncioId}:${l.perfil_id}`) }));
}

/** Quando cada pessoa da reserva foi chamada (vaga sempre aberta); sem a migração, ninguém. */
export async function chamadasDaReserva(anuncioId: string): Promise<Map<string, string>> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("curtidas")
    .select("perfil_id, reserva_chamada_em")
    .eq("anuncio_id", anuncioId)
    .eq("status", "reserva")
    .not("reserva_chamada_em", "is", null);
  if (error) return new Map();
  return new Map((data ?? []).map((l) => [l.perfil_id, l.reserva_chamada_em as string]));
}

/** Etapa e anotação de cada interessado de uma vaga minha (só eu vejo). */
export async function listarEtapasDosCandidatos(
  anuncioId: string,
): Promise<Map<string, { etapa: EtapaCandidato; nota: string | null; atualizado_em: string }>> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("etapas_dos_candidatos", { p_anuncio: anuncioId });
  // sem a migração das etapas, a lista dos interessados continua funcionando (todos em "Novo")
  if (error) {
    console.error(`Publike: falha ao ler etapas dos candidatos: ${error.message}`);
    return new Map();
  }
  return new Map(
    (data ?? []).map((l) => [
      l.perfil_id,
      {
        etapa: (l.etapa in ETAPAS_CANDIDATO ? l.etapa : "novo") as EtapaCandidato,
        nota: l.nota,
        atualizado_em: l.atualizado_em,
      },
    ]),
  );
}

/**
 * As respostas dos candidatos às perguntas das vagas, por "anúncio:perfil".
 * O banco só entrega as curtidas das minhas vagas (e as minhas).
 */
export async function listarRespostasDosCandidatos(anuncioIds: string[]): Promise<Map<string, Respostas>> {
  const ids = anuncioIds.filter((id) => UUID.test(id));
  if (MODO_DEMO || !ids.length) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from("curtidas").select("anuncio_id, perfil_id, respostas").in("anuncio_id", ids);
  if (error) {
    console.error(`Publike: falha ao ler as respostas dos candidatos: ${error.message}`);
    return new Map();
  }
  return new Map((data ?? []).map((l) => [`${l.anuncio_id}:${l.perfil_id}`, respostasDoBanco(l.respostas)]));
}

/** A minha entrevista (a mais recente) numa vaga que curti. */
export async function minhaEntrevista(anuncioId: string) {
  if (MODO_DEMO || !UUID.test(anuncioId)) return null;
  const usuario = await obterUsuario();
  if (!usuario) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("entrevistas")
    .select("*")
    .eq("anuncio_id", anuncioId)
    .eq("perfil_id", usuario.id)
    .order("atualizado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

/** As minhas entrevistas que ainda vão acontecer (página Hoje, modo Trabalhar). */
export async function minhasProximasEntrevistas(agora: number) {
  if (MODO_DEMO) return [];
  const usuario = await obterUsuario();
  if (!usuario) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("entrevistas")
    .select("id, anuncio_id, quando, formato, situacao")
    .eq("perfil_id", usuario.id)
    .in("situacao", ["marcada", "confirmada", "remarcar", "escolher"])
    .gte("quando", new Date(agora - 2 * 3600e3).toISOString())
    .order("quando")
    .limit(10);
  if (error) console.error(`Publike: falha ao ler suas entrevistas: ${error.message}`);
  return data ?? [];
}

/** Talentos: quem deixou as empresas acharem o currículo, para uma vaga minha (sem contato). */
/**
 * O resumo para as empresas de cada currículo (migração 20270901120000): o que a pessoa escreveu ou o da leitura do
 * currículo, de quem está em Talentos ou se candidatou a uma vaga da conta. Sem a migração ou com falha, nenhum.
 */
export async function resumosDosCurriculos(ids: string[]): Promise<Map<string, string>> {
  if (MODO_DEMO || !ids.length) return new Map();
  try {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase.rpc("resumos_dos_curriculos", { p_perfis: [...new Set(ids)].slice(0, 500) });
    if (error) return new Map();
    return new Map((data ?? []).map((l) => [l.perfil_id, l.resumo]));
  } catch {
    return new Map();
  }
}

export async function talentosParaVaga(anuncioId: string) {
  if (MODO_DEMO || !UUID.test(anuncioId)) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("talentos_para_vaga", { p_anuncio: anuncioId });
  if (error) falha("talentos", error);
  const resumos = await resumosDosCurriculos((data ?? []).map((t) => t.perfil_id));
  return (data ?? []).map((t) => ({
    ...t,
    experiencias: lerExperiencias(t.experiencias),
    estudos: estudosDoBanco(t.estudos),
    estudando: estudandoDoBanco(t.estudando),
    resumo: resumos.get(t.perfil_id) ?? null,
  }));
}

/** Se eu deixei as empresas acharem meu currículo (Talentos). */
export async function meuCurriculoVisivel(): Promise<boolean> {
  if (MODO_DEMO) return false;
  const usuario = await obterUsuario();
  if (!usuario) return false;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("curriculo_visivel").select("perfil_id").eq("perfil_id", usuario.id).maybeSingle();
  return Boolean(data);
}

/** Se quem está logado aparece na aba Talentos da busca (o resumo, aberto a quem visita). */
export async function meuCurriculoNaVitrine(): Promise<boolean> {
  if (MODO_DEMO) return false;
  const usuario = await obterUsuario();
  if (!usuario) return false;
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("curriculo_na_vitrine")
    .select("perfil_id")
    .eq("perfil_id", usuario.id)
    .maybeSingle();
  return Boolean(data);
}

/** Conta uma visita à vaga (quem publicou e robôs de busca não contam). Roda depois da resposta. */
export async function contarVisita(anuncioId: string, agente: string | null) {
  if (MODO_DEMO || !UUID.test(anuncioId)) return;
  if (!agente || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless/i.test(agente)) return;
  const supabase = await criarClienteServidor();
  after(async () => {
    const { error } = await supabase.rpc("contar_visita", { p_anuncio: anuncioId });
    if (error) console.error(`Publike: falha ao contar a visita: ${error.message}`);
  });
}

/** As perguntas de cada vaga (planilha de todos os candidatos). */
export async function perguntasDasVagas(anuncioIds: string[]): Promise<Map<string, Pergunta[]>> {
  const ids = anuncioIds.filter((id) => UUID.test(id));
  if (MODO_DEMO || !ids.length) return new Map();
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("anuncios").select("id, perguntas").in("id", ids);
  return new Map((data ?? []).map((a) => [a.id, perguntasDoBanco(a.perguntas)]));
}

/**
 * Todos os candidatos das minhas vagas, com a etapa (página "Candidatos" do painel). Uma leitura por requisição: no
 * topo da home, o botão "Responder N candidatos" e a faixa "Suas vagas" usam a mesma.
 */
export const listarMeusCandidatos = cache(async () => {
  const supabase = await criarClienteServidor();
  const [{ data, error }, aceitas] = await Promise.all([supabase.rpc("meus_candidatos"), marcasDasCurtidas()]);
  // sem a migração das etapas a página avisa, em vez de quebrar
  if (error) {
    console.error(`Publike: falha ao ler seus candidatos: ${error.message}`);
    return null;
  }
  // a reserva da vaga sempre aberta não é candidato ainda (não conta em "Responder N candidatos")
  return (data ?? []).filter((l) => l.status !== "reserva").map((l) => ({
    ...l,
    // esperando resposta, etapa adiante de "Em análise" não vale (ver etapaQueVale)
    etapa: etapaQueVale("vaga", l.status, (l.etapa in ETAPAS_CANDIDATO ? l.etapa : "novo") as EtapaCandidato),
    ...marcaDe(aceitas, `${l.anuncio_id}:${l.perfil_id}`),
  }));
});

/** A etapa de cada coisa que eu curti (quem publicou marca; a anotação não vem). */
export async function listarMinhasEtapas(): Promise<Map<string, { etapa: EtapaCandidato; atualizado_em: string }>> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("minhas_etapas");
  if (error) {
    console.error(`Publike: falha ao ler suas etapas: ${error.message}`);
    return new Map();
  }
  return new Map(
    (data ?? [])
      .filter((l) => l.etapa in ETAPAS_CANDIDATO)
      .map((l) => [l.anuncio_id, { etapa: l.etapa as EtapaCandidato, atualizado_em: l.atualizado_em }]),
  );
}

export type MensagemConversa = {
  id: number;
  autor_id: string;
  texto: string;
  criado_em: string;
  lida_em: string | null;
  /** currículo anexado pelo chat (PDF no Storage, pasta de quem mandou) */
  anexo?: string | null;
  anexo_nome?: string | null;
  /** a vaga de onde a mensagem veio (null: mandada direto na conversa) */
  anuncio_id?: string | null;
  /** o Publike mandou em nome de quem publicou (as perguntas do match) */
  automatica?: boolean;
  /** a pergunta do match, com os botões (lerPerguntaDaMensagem) */
  pergunta?: unknown;
  /** a entrevista marcada ou os horários para escolher, com a situação (lerEntrevistaDaMensagem) */
  entrevista?: unknown;
  /**
   * o aviso de golpe (migração 20271124120000): "pagamento" (pediu Pix, taxa, curso...) e/ou "documento" (pediu foto de
   * documento, senha, código ou dados do banco), na mensagem de quem contrata; a conversa mostra a quem recebe
   */
  alerta?: string[] | null;
};

/** As colunas da mensagem que a conversa mostra. */
export const COLUNAS_DA_MENSAGEM =
  "id, autor_id, texto, criado_em, lida_em, anexo, anexo_nome, anuncio_id, automatica, pergunta, entrevista";

/** Experiências vindas do banco (jsonb), já no formato das telas. */
export function lerExperiencias(valor: unknown): Experiencia[] {
  if (!Array.isArray(valor)) return [];
  const t = (v: unknown) => (typeof v === "string" ? v : "");
  return valor.map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const inicio = t(o.inicio);
    const fim = t(o.fim) || null;
    // as antigas não guardam "atual": fim vazio com início é "trabalha aqui"
    const atual = typeof o.atual === "boolean" ? o.atual : Boolean(inicio) && !fim;
    const unidade = t(o.unidade);
    return {
      cargo: t(o.cargo),
      onde: t(o.onde),
      ...(unidade ? { unidade } : {}),
      inicio,
      fim: atual ? null : fim,
      atual,
      descricao: t(o.descricao),
    };
  });
}

/** O currículo de quem está logado (ou null se ainda não preencheu). */
export const obterMeuCurriculo = cache(async (): Promise<Curriculo | null> => {
  if (MODO_DEMO) return null;
  const usuario = await obterUsuario();
  if (!usuario) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("curriculos")
    .select(
      "escolaridade, curso, experiencias, cursos, cnh, disponibilidade, arquivo, atualizado_em, titulo, habilidades, estudos, estudando",
    )
    .eq("perfil_id", usuario.id)
    .maybeSingle();
  if (error) falha("seu currículo", error);
  return data
    ? {
        ...data,
        experiencias: lerExperiencias(data.experiencias),
        estudos: estudosDoBanco(data.estudos),
        // o que estuda agora (o estágio; migração 20271120120000)
        estudando: estudandoDoBanco(data.estudando),
      }
    : null;
});

/** A reputação da conta de quem entrou (claude/plano-reputacao-de-quem-contrata.md). Sem a migração: null. */
export async function minhaReputacao(): Promise<Reputacao | null> {
  if (MODO_DEMO) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("minha_reputacao");
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: falha ao ler a reputação: ${error.message}`);
    return null;
  }
  return data?.[0] ? lerReputacao(data[0]) : null;
}

/** O jeito de responder de cada um (só quem tem 5 curtidas ou mais nos últimos 30 dias). */
export async function respostaDeQuemPublica(autores: (string | null)[]): Promise<Map<string, Resposta>> {
  // a vaga confidencial vem sem o autor_id (migração 20271230120000): sem o quanto responde
  const ids = [...new Set(autores)].filter((id): id is string => id !== null && UUID.test(id)).slice(0, 100);
  if (MODO_DEMO || !ids.length) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("resposta_de_quem_publica", { p_autores: ids });
  if (error) falha("quanto cada um responde", error);
  return new Map(
    (data ?? []).map((r) => [r.autor_id, lerResposta(r)]),
  );
}

/**
 * As vagas que respondem devagar (migração 20271205120000): o prazo do alerta passou com gente esperando o retorno. Na
 * falha (ou sem a migração), nenhuma: o aviso some, a vaga não.
 */
export async function vagasQueRespondemDevagar(ids: string[]): Promise<Set<string>> {
  const lista = [...new Set(ids)].filter((id) => UUID.test(id)).slice(0, 200);
  if (MODO_DEMO || !lista.length) return new Set();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("vagas_que_respondem_devagar", { p_ids: lista });
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: falha ao ler as vagas que respondem devagar: ${error.message}`);
    return new Set();
  }
  return new Set((data ?? []).map((id) => String(id)));
}

/** As buscas com aviso de quem está logado (no máximo 10). */
export async function minhasBuscasSalvas() {
  if (MODO_DEMO) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("buscas_salvas")
    .select("id, texto, categoria, regime, turno, lat, lng, raio_km, rotulo, caminho, criado_em")
    .order("criado_em", { ascending: false });
  if (error) falha("as suas buscas", error);
  return data ?? [];
}

/** O que cada vaga pede e o que mostra no cartão da busca (benefícios, quantas vagas, até quando fica no ar). */
export type DetalhesDaVaga = CamposDaVaga & {
  id: string;
  pede_curriculo: boolean;
  beneficios_lista: string[];
  vagas: number;
  expira_em: string;
  preenchida_em: string | null;
  /** comissão, bônus, gorjeta... (jsonb) */
  ganhos_extras: unknown;
  /** quem curte já vê o WhatsApp de quem publicou (a etiqueta "Contato direto" no cartão) */
  contato_direto?: boolean;
  /** precisa de alguém para começar logo (a etiqueta e o filtro "Começa já"; migração 20261212) */
  comeca_ja?: boolean;
  /** a vaga ainda está aberta? (migração 20271003120000; sem ela, null) */
  continua?: SituacaoContinua | null;
  /** os selos de quem publicou (migração 20271004120000; sem selo ou sem a migração, null) */
  selos?: Selos | null;
};

const COLUNAS_DOS_REQUISITOS =
  "id, titulo, descricao, escolaridade_minima, experiencia, cnh, cidade, bairro, jornada, horario_detalhe, horario, pede_curriculo, beneficios_lista, vagas, expira_em, preenchida_em, ganhos_extras, contato_direto, regime";

/** O que cada vaga pede (escolaridade, experiência, CNH, horário...), para o % de match e o cartão da busca. */
export async function requisitosDasVagas(ids: string[]): Promise<DetalhesDaVaga[]> {
  if (MODO_DEMO || !ids.length) return [];
  const supabase = await criarClienteServidor();
  const ler = (colunas: string) => supabase.from("anuncios").select(colunas).in("id", ids).returns<DetalhesDaVaga[]>();
  const [lidas, continua, selos] = await Promise.all([
    (async () => {
      // o estágio (migração 20271120120000): a nota conta o estudo; sem a coluna, a vaga conta como antes
      let { data, error } = await ler(`${COLUNAS_DOS_REQUISITOS}, comeca_ja, estagio`);
      if (faltaColuna(error, "estagio")) ({ data, error } = await ler(`${COLUNAS_DOS_REQUISITOS}, comeca_ja`));
      // sem a migração 20261212 (a coluna comeca_ja): lê sem ela (nenhuma vaga com "Começa já")
      if (faltaColuna(error, "comeca_ja")) ({ data, error } = await ler(COLUNAS_DOS_REQUISITOS));
      if (error) falha("o que as vagas pedem", error);
      return data ?? [];
    })(),
    confirmacaoDasVagas(ids),
    selosDasVagas(ids),
  ]);
  // a função (CBO) que a IA leu da vaga: o % pelo contexto (claude/plano-match-pelo-contexto.md)
  const vagas = await comFuncaoDasVagas(lidas);
  return vagas.map((v) => ({ ...v, continua: continua.get(v.id) ?? null, selos: selos.get(v.id) ?? null }));
}

/**
 * Os selos de quem publicou cada vaga (migração 20271004120000; src/lib/selos.ts): só as vagas de quem tem algum selo.
 * Sem a migração ou com falha, vazio (o cartão fica como antes).
 */
export async function selosDasVagas(ids: string[]): Promise<Map<string, Selos>> {
  if (MODO_DEMO || !ids.length) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("selos_das_vagas", { p_ids: ids.slice(0, 200) });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler os selos das vagas:", error.message);
    return new Map();
  }
  return new Map((data ?? []).map((r) => [r.anuncio_id, selosDoBanco(r)]));
}

/** Os selos de cada conta (o perfil e a página da vaga), só de quem tem algum. Sem a migração, vazio. */
export async function selosDasContas(ids: string[]): Promise<Map<string, Selos>> {
  const contas = [...new Set(ids)].filter((id) => UUID.test(id)).slice(0, 200);
  if (MODO_DEMO || !contas.length) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("selos_das_contas", { p_contas: contas });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler os selos das contas:", error.message);
    return new Map();
  }
  return new Map((data ?? []).map((r) => [r.conta_id, selosDoBanco(r)]));
}

/**
 * Quem publicou a vaga (migração 20271101120000): o nome curto da Receita ("Marcelo M.") das contas com o CPF
 * conferido, para a vaga mostrar "Publicado por Marcelo M., em nome de Mais RH". Sem a migração, vazio.
 */
export async function responsaveisDasContas(ids: string[]): Promise<Map<string, string>> {
  const contas = [...new Set(ids)].filter((id) => UUID.test(id)).slice(0, 100);
  if (MODO_DEMO || !contas.length) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("responsaveis_das_contas", { p_contas: contas });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler quem publicou as vagas:", error.message);
    return new Map();
  }
  return new Map(
    ((data ?? []) as { conta_id: string; responsavel: string }[])
      .filter((x) => typeof x?.conta_id === "string" && typeof x?.responsavel === "string")
      .map((x) => [x.conta_id, x.responsavel]),
  );
}

/** O painel: a conta dos selos de quem está nele, ao vivo, com o que falta. Sem a migração, null. */
export async function meusSelos(): Promise<SituacaoDosSelos | null> {
  if (MODO_DEMO) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("meus_selos");
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler os seus selos:", error.message);
    return null;
  }
  return situacaoDosSelosDoBanco(data);
}

/**
 * A vaga ainda está aberta? (migração 20271003120000): a situação de cada vaga no ar para quem vê (confirmada,
 * aguardando, sem resposta ou pode perguntar). Sem a migração ou com falha, vazio (o cartão fica como antes).
 */
export async function confirmacaoDasVagas(ids: string[]): Promise<Map<string, SituacaoContinua>> {
  if (MODO_DEMO || !ids.length) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("confirmacao_das_vagas", { p_ids: ids.slice(0, 200) });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler se as vagas continuam abertas:", error.message);
    return new Map();
  }
  return new Map((data ?? []).map((r) => [r.anuncio_id, situacaoDoBanco(r)]));
}

/** Link temporário (1 hora) para abrir o PDF de um currículo. */
const VALIDADE_LINK_PDF = 60 * 60;

/** O PDF do próprio currículo, para conferir o que foi enviado. */
export async function linkDoMeuPdf(arquivo: string | null): Promise<string | null> {
  if (!arquivo || MODO_DEMO) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.storage.from("curriculos").createSignedUrl(arquivo, VALIDADE_LINK_PDF);
  return data?.signedUrl ?? null;
}

/** Currículos de quem curtiu uma vaga minha (o banco confere se a vaga é minha). */
export async function listarCurriculosDosInteressados(anuncioId: string): Promise<Map<string, CurriculoDoInteressado>> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("curriculos_dos_interessados", { p_anuncio: anuncioId });
  if (error) falha("currículos", error);
  const linhas = data ?? [];
  const arquivos = linhas.map((l) => l.arquivo).filter((a): a is string => !!a);
  const links = new Map<string, string>();
  if (arquivos.length) {
    const { data: assinados } = await supabase.storage.from("curriculos").createSignedUrls(arquivos, VALIDADE_LINK_PDF);
    for (const a of assinados ?? []) if (a.path && a.signedUrl) links.set(a.path, a.signedUrl);
  }
  const resumos = await resumosDosCurriculos(linhas.map((l) => l.perfil_id));
  return new Map(
    linhas.map((l) => [
      l.perfil_id,
      {
        ...l,
        experiencias: lerExperiencias(l.experiencias),
        estudos: estudosDoBanco(l.estudos),
        estudando: estudandoDoBanco(l.estudando),
        link_pdf: l.arquivo ? (links.get(l.arquivo) ?? null) : null,
        resumo: resumos.get(l.perfil_id) ?? null,
      },
    ]),
  );
}

/** Match desfeito: quem desfez (eu ou a outra pessoa) e o motivo. */
export type Desfeito = { porMim: boolean; motivo: string | null; em: string | null; futuro: boolean };

/** Para quem publicou: os matches desfeitos de um anúncio, por pessoa que curtiu. */
/** Bloqueios que me envolvem: quem eu bloqueei (`eu`) e quem me bloqueou (`ele`). */
export async function listarMeusBloqueios(): Promise<Map<string, { eu: boolean; ele: boolean }>> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("meus_bloqueios");
  if (error) {
    console.error(`Publike: falha ao ler bloqueios: ${error.message}`);
    return new Map();
  }
  return new Map((data ?? []).map((b) => [b.outro_id, { eu: b.eu_bloqueei, ele: b.me_bloqueou }]));
}

export async function listarDesfeitosDoAnuncio(anuncioId: string): Promise<Map<string, Desfeito>> {
  const usuario = await obterUsuario();
  if (!usuario || !UUID.test(anuncioId)) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("curtidas")
    .select("perfil_id, desfeito_por, desfeito_motivo, desfeito_em, desfeito_futuro")
    .eq("anuncio_id", anuncioId)
    .eq("status", "desfeito");
  if (error) falha("matches desfeitos", error);
  return new Map(
    (data ?? []).map((c) => [
      c.perfil_id,
      {
        porMim: c.desfeito_por === usuario.id,
        motivo: c.desfeito_motivo,
        em: c.desfeito_em,
        futuro: c.desfeito_futuro === true,
      },
    ]),
  );
}

/** Para quem curtiu: as curtidas que viraram match desfeito, por anúncio. */
export async function listarMeusDesfeitos(): Promise<Map<string, Desfeito>> {
  const usuario = await obterUsuario();
  if (!usuario) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("curtidas")
    .select("anuncio_id, desfeito_por, desfeito_motivo, desfeito_em, desfeito_futuro")
    .eq("perfil_id", usuario.id)
    .eq("status", "desfeito");
  if (error) falha("matches desfeitos", error);
  return new Map(
    (data ?? []).map((c) => [
      c.anuncio_id,
      {
        porMim: c.desfeito_por === usuario.id,
        motivo: c.desfeito_motivo,
        em: c.desfeito_em,
        futuro: c.desfeito_futuro === true,
      },
    ]),
  );
}

export async function listarMinhasCurtidas(): Promise<MinhaCurtida[]> {
  const supabase = await criarClienteServidor();
  const [{ data, error }, usuario, aceitas] = await Promise.all([
    supabase.rpc("minhas_curtidas"),
    obterUsuario(),
    marcasDasCurtidas(),
  ]);
  if (error) falha("suas curtidas", error);
  return (data ?? []).map((c) => ({
    ...c,
    ...(usuario ? marcaDe(aceitas, `${c.anuncio_id}:${usuario.id}`) : { aceita_em: null, interesse_em: null }),
  }));
}

export async function listarMatches(): Promise<Match[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("meus_matches");
  if (error) falha("matches", error);
  return data ?? [];
}

/** O perfil público e os anúncios no ar (os 30 mais novos; a página "Vagas de…" pede até 200). */
export const obterPerfilPublico = cache(async (id: string, limite = 30): Promise<{ perfil: Perfil; anuncios: AnuncioDoPerfil[] } | null> => {
  const agora = await agoraDaRequisicao();
  if (MODO_DEMO) {
    const perfil = demo.perfilDemo(id, agora);
    return perfil ? { perfil, anuncios: demo.anunciosDoPerfilDemo(id, agora) } : null;
  }
  if (!UUID.test(id)) return null;
  const supabase = await criarClienteServidor();
  const [{ data: perfil, error }, { data: anuncios }] = await Promise.all([
    supabase
      .from("perfis")
      .select("id, nome, tipo, foto, cidade, bairro, sobre, servicos, verificado, criado_em, suspenso_ate, cnpj")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("anuncios")
      .select(
        "id, tipo, titulo, categoria, regime, pagamento_valor, pagamento_unidade, pagamento_ate, beneficios, cidade, bairro, criado_em, oficio, fotos, atende, contratante, contratante_confidencial",
      )
      .eq("autor_id", id)
      .eq("status", "ativo")
      .gt("expira_em", new Date(agora).toISOString())
      .order("criado_em", { ascending: false })
      .limit(Math.min(Math.max(limite, 1), 200)),
  ]);
  if (error) falha("perfil", error);
  if (!perfil) return null;
  // a vaga confidencial de empresa ou comércio (migração 20271230120000) não aparece no perfil dela, nem para quem
  // publicou (o perfil é o que todo mundo vê); na agência, quem fica escondido é o cliente, e a vaga aparece
  const noAr = (anuncios ?? []).filter((a) => perfil.tipo === "agencia" || !a.contratante_confidencial);
  // a candidatura no site da empresa (migração 20270513120000): o cartão troca o Curtir por "Ver a vaga" (antes da
  // migração, a leitura volta vazia)
  const vagas = noAr.filter((a) => a.tipo === "vaga").map((a) => a.id);
  const { data: doSite } = vagas.length
    ? await supabase.from("anuncios").select("id").in("id", vagas).eq("candidatura", "site")
    : { data: [] };
  const noSite = new Set((doSite ?? []).map((a) => a.id));
  return {
    perfil,
    anuncios: noAr.map((a) => ({
      ...a,
      autor_id: perfil.id,
      autor_nome: perfil.nome,
      autor_tipo: perfil.tipo,
      autor_verificado: perfil.verificado,
      minha_curtida: null,
      distancia_km: null,
      foto: a.fotos[0] ?? null,
      ...(noSite.has(a.id) ? { candidatura: "site" } : {}),
    })),
  };
});

/** Avaliações publicadas de um profissional (perfil e página do serviço). */
export const listarAvaliacoesPublicas = cache(async (profissionalId: string): Promise<AvaliacaoPublica[]> => {
  if (MODO_DEMO) return demo.avaliacoesDemo(profissionalId, await agoraDaRequisicao());
  if (!UUID.test(profissionalId)) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("avaliacoes_publicas", { p_profissional: profissionalId });
  if (error) falha("avaliações", error);
  return data ?? [];
});

/** Média e total das avaliações publicadas de um profissional. */
export const obterNotaDoProfissional = cache(
  async (profissionalId: string): Promise<{ media: number | null; total: number }> => {
    if (MODO_DEMO) return demo.notaDemo(profissionalId);
    if (!UUID.test(profissionalId)) return { media: null, total: 0 };
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase.rpc("nota_do_profissional", { p_profissional: profissionalId }).maybeSingle();
    if (error) falha("nota do profissional", error);
    return { media: data?.media ?? null, total: data?.total ?? 0 };
  },
);

/** As avaliações do processo seletivo de quem contrata (anônimas; migração 20270928120000). */
export const listarAvaliacoesDoProcesso = cache(async (empresaId: string): Promise<AvaliacaoPublica[]> => {
  if (MODO_DEMO || !UUID.test(empresaId)) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("avaliacoes_do_processo", { p_empresa: empresaId });
  if (error) falha("avaliações do processo", error);
  return data ?? [];
});

/** Média e total das avaliações do processo seletivo de quem contrata. */
export const obterNotaDoProcesso = cache(async (empresaId: string): Promise<{ media: number | null; total: number }> => {
  if (MODO_DEMO || !UUID.test(empresaId)) return { media: null, total: 0 };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("nota_do_processo", { p_empresa: empresaId }).maybeSingle();
  if (error) falha("nota do processo", error);
  return { media: data?.media ?? null, total: data?.total ?? 0 };
});

/** Quem se candidatou pode avaliar o processo desta vaga (teve resposta ou espera há 7 dias). */
export async function possoAvaliarProcesso(anuncioId: string): Promise<boolean> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return false;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("posso_avaliar_processo", { p_anuncio: anuncioId });
  if (error) falha("avaliar o processo", error);
  return data === true;
}

/** A avaliação que eu dei a um serviço (ou null). */
export async function obterMinhaAvaliacao(anuncioId: string): Promise<MinhaAvaliacao | null> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("minha_avaliacao", { p_anuncio: anuncioId }).maybeSingle();
  if (error) falha("sua avaliação", error);
  return data ?? null;
}

/** As avaliações que o profissional logado recebeu (para responder). */
export async function listarAvaliacoesRecebidas(): Promise<AvaliacaoRecebida[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("minhas_avaliacoes_recebidas");
  if (error) falha("avaliações recebidas", error);
  return data ?? [];
}

export async function filaModeracao(): Promise<ItemModeracao[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("fila_moderacao");
  if (error) falha("fila de moderação", error);
  return data ?? [];
}

/** Contato de quem publicou, só quando a curtida virou match. */
export async function contatoDoMatch(anuncioId: string) {
  if (MODO_DEMO) return null;
  const curtidas = await listarMinhasCurtidas();
  const c = curtidas.find((x) => x.anuncio_id === anuncioId && x.status === "match");
  return c
    ? {
        whatsapp: c.autor_whatsapp,
        email: c.autor_email,
        autorId: c.autor_id,
        autorNome: c.autor_nome,
        // a vaga só pelo chat do Publike: o banco não manda o contato (migração 20270221120000)
        soChat: Boolean(c.so_chat),
      }
    : null;
}

// ---------------------------------------------------------------- Descobrir

/** Vagas no ar para o Descobrir, com as marcas de quem está logado (salva, passou, curtiu). */
export async function listarVagasParaDescobrir(): Promise<VagaDescobrir[]> {
  if (MODO_DEMO) return demo.vagasDescobrirDemo(await agoraDaRequisicao());
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("vagas_para_descobrir", { p_limite: 300 });
  if (error) falha("vagas do Descobrir", error);
  const vagas = data ?? [];
  if (!vagas.length) return vagas;
  // vaga preenchida não entra no Descobrir (na busca, ela aparece com a marcação)
  const ids = vagas.map((v) => v.id);
  const [{ data: extras }, logos] = await Promise.all([
    supabase.from("anuncios").select("id, preenchida_em, contato_direto").in("id", ids),
    // o logo de quem publicou, no alto do cartão
    fotosDosAutores(vagas.map((v) => v.autor_id)),
  ]);
  const fora = new Set((extras ?? []).filter((e) => e.preenchida_em).map((e) => e.id));
  const diretas = new Set((extras ?? []).filter((e) => e.contato_direto).map((e) => e.id));
  return vagas
    .filter((v) => !fora.has(v.id))
    .map((v) => ({ ...v, autor_foto: logoNoCartao(v, logos), contato_direto: diretas.has(v.id) }));
}

/** "O que você procura?" de quem está logado. */
export async function obterProcuro(): Promise<string | null> {
  if (MODO_DEMO) return null;
  const usuario = await obterUsuario();
  if (!usuario) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("preferencias").select("procuro").eq("perfil_id", usuario.id).maybeSingle();
  return data?.procuro ?? null;
}

/**
 * Quantas vagas no ar a pessoa salvou (as mesmas da aba "Salvas" do Descobrir).
 * null se não deu para contar.
 */
export async function contarMinhasSalvas(): Promise<number | null> {
  if (MODO_DEMO) return 0;
  const usuario = await obterUsuario();
  if (!usuario) return 0;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("salvas")
    .select("anuncio_id")
    .eq("perfil_id", usuario.id)
    .order("criado_em", { ascending: false })
    .limit(150);
  if (error) {
    console.error(`Publike: falha ao contar as vagas salvas: ${error.message}`);
    return null;
  }
  const ids = (data ?? []).map((s) => s.anuncio_id);
  if (ids.length === 0) return 0;
  // só as que ainda estão no ar
  const agora = await agoraDaRequisicao();
  const { count, error: erroNoAr } = await supabase
    .from("anuncios")
    .select("id", { count: "exact", head: true })
    .in("id", ids)
    .eq("tipo", "vaga")
    .eq("status", "ativo")
    .gt("expira_em", new Date(agora).toISOString());
  if (erroNoAr) {
    console.error(`Publike: falha ao contar as vagas salvas: ${erroNoAr.message}`);
    return null;
  }
  return count ?? 0;
}

/** O CEP de casa de quem está logado (ponto arredondado, ~300 m). */
export const obterMinhaCasa = cache(async () => {
  if (MODO_DEMO) return null;
  const usuario = await obterUsuario();
  if (!usuario) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("minha_casa").maybeSingle();
  return data ?? null;
});

/** O último endereço que a pessoa pôs numa vaga, para a próxima já vir preenchida. */
export async function obterMeuUltimoEndereco() {
  if (MODO_DEMO) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("meu_ultimo_endereco").maybeSingle();
  return data ?? null;
}

/** Quais destas vagas quem está logado salvou (para a estrela dos cartões da busca). */
export async function vagasSalvasEntre(ids: string[]): Promise<Set<string>> {
  const validos = ids.filter((id) => UUID.test(id)).slice(0, 200);
  if (MODO_DEMO || !validos.length) return new Set();
  const usuario = await obterUsuario();
  if (!usuario) return new Set();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("salvas")
    .select("anuncio_id")
    .eq("perfil_id", usuario.id)
    .in("anuncio_id", validos);
  if (error) falha("as vagas salvas", error);
  return new Set((data ?? []).map((s) => s.anuncio_id));
}

/** Esta vaga está salva por quem está logado? */
export async function vagaSalva(anuncioId: string): Promise<boolean> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return false;
  const usuario = await obterUsuario();
  if (!usuario) return false;
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("salvas")
    .select("anuncio_id")
    .eq("perfil_id", usuario.id)
    .eq("anuncio_id", anuncioId)
    .maybeSingle();
  return Boolean(data);
}
