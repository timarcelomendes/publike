import "server-only";
import { cacheLife } from "next/cache";
import { cache } from "react";
import { MODO_DEMO } from "@/lib/config";
import {
  areasDoCurriculo,
  FUNCOES_DESAFIO,
  funcaoDaVaga,
  type CidadeDaLiga,
  type FuncaoDesafio,
  type DicaDaReferencia,
  type FigurinhaDoAlbum,
  type SituacaoDaSemana,
  type SituacaoDoBanco,
} from "@/lib/desafio";
import { cartasDoBanco } from "@/lib/desafio-cartas";
import { minhaEquipe, obterMeuCurriculo } from "@/lib/dados";
import { PRACA_PADRAO, pracaDaCidade } from "@/lib/pracas";
import { agoraDaRequisicao } from "@/lib/tempo";
import { anunciosNoAr } from "./paginas-busca";
import { ehAdminLocal } from "@/lib/supabase/admin";
import { criarClientePublico, criarClienteServidor } from "@/lib/supabase/servidor";

// As leituras do Desafio Publike. Sem a migração 20271214120000 (entre a publicação e a migração no banco), `null`: a tela
// mostra que o desafio ainda não começou, sem erro.

/** As situações da semana no ar (aberta a quem não entrou). Null: sem a migração ou sem banco. */
export const situacoesDaSemana = cache(async (): Promise<SituacaoDaSemana[] | null> => {
  if (MODO_DEMO) return null;
  const { data, error } = await criarClientePublico().rpc("desafio_da_semana");
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler o desafio da semana:", error.message);
    return null;
  }
  return (data ?? []).map((s) => ({ ...s, cartas: cartasDoBanco(s.cartas), extra: s.extra || null })) as SituacaoDaSemana[];
});

/**
 * O banco de situações (migração 20280106120000): todas as que dá para jogar agora, a da semana de cada área primeiro.
 * Aberto a quem não entrou. Null: sem a migração ou sem banco.
 */
export const situacoesDoBanco = cache(async (): Promise<SituacaoDoBanco[] | null> => {
  if (MODO_DEMO) return null;
  const { data, error } = await criarClientePublico().rpc("desafio_do_banco");
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler o banco do desafio:", error.message);
    return null;
  }
  return (data ?? []).map((s) => ({ ...s, cartas: cartasDoBanco(s.cartas), extra: s.extra || null })) as SituacaoDoBanco[];
});

/**
 * A semana do desafio no ar agora, com as respostas abertas (o aviso do Desafio no menu: o ponto quando sai um desafio
 * depois da última visita). Igual para todo mundo; guardada por 15 minutos. Está no menu de todas as páginas: só pode
 * ser pedida depois da conta (cabecalho.tsx), senão o prazo dela vira o do site inteiro.
 */
export async function semanaDoDesafioNoAr(): Promise<string | null> {
  "use cache";
  cacheLife("default");
  if (MODO_DEMO) return null;
  const { data, error } = await criarClientePublico().rpc("desafio_da_semana");
  if (error || !data) return null;
  return (data as SituacaoDaSemana[]).find((s) => s.aberto)?.semana ?? null;
}

/**
 * Quando sai o próximo desafio (a próxima semana com situação aprovada, migração 20271220120000) e as áreas dele. Null:
 * nenhuma situação aprovada à frente, ou sem a migração.
 */
export async function proximoDesafio(): Promise<{ abreEm: string; areas: FuncaoDesafio[] } | null> {
  "use cache";
  cacheLife("default");
  if (MODO_DEMO) return null;
  const { data, error } = await criarClientePublico().rpc("desafio_proximo");
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler o próximo desafio:", error.message);
    return null;
  }
  const p = data?.[0];
  return p ? { abreEm: p.abre_em, areas: p.areas as FuncaoDesafio[] } : null;
}

/** O álbum de quem entrou (as respostas, da mais nova para a mais antiga). Null: sem a migração ou sem conta. */
export const meuAlbum = cache(async (): Promise<FigurinhaDoAlbum[] | null> => {
  if (MODO_DEMO) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("desafio_meu_album");
  if (error) {
    if (error.code !== "PGRST202" && error.code !== "42501") {
      console.error("Publike: falha ao ler o álbum do desafio:", error.message);
    }
    return null;
  }
  return (data ?? []) as FigurinhaDoAlbum[];
});

export type DestaqueDoDesafio = { funcao: string; semana: string; resolvidas: number };

export type CartasJogadas = {
  situacao_id: string;
  funcao: string;
  numero: number;
  titulo: string;
  /** a semana em que a situação foi a da semana (null: só treino) */
  semana: string | null;
  acertos: number;
  total: number;
  escolhas: boolean[];
};

/** As cartas que a pessoa jogou (migração 20271222120000): viram figurinha no álbum, com os acertos. Null: sem a migração. */
export const minhasCartas = cache(async (): Promise<CartasJogadas[] | null> => {
  if (MODO_DEMO) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("desafio_minhas_cartas");
  if (error) {
    if (error.code !== "PGRST202" && error.code !== "42501") {
      console.error("Publike: falha ao ler as cartas do desafio:", error.message);
    }
    return null;
  }
  return (data ?? []) as CartasJogadas[];
});

/** As douradas dos últimos 6 meses de cada pessoa (o selo nas listas e no currículo). Sem a migração, vazio. */
export async function destaquesDoDesafio(perfis: string[]): Promise<Map<string, DestaqueDoDesafio[]>> {
  const mapa = new Map<string, DestaqueDoDesafio[]>();
  const ids = [...new Set(perfis)].slice(0, 200);
  if (MODO_DEMO || !ids.length) return mapa;
  const { data, error } = await criarClientePublico().rpc("desafio_destaques", { p_perfis: ids });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler os destaques do desafio:", error.message);
    return mapa;
  }
  for (const d of (data ?? []) as { perfil_id: string; funcao: string; semana: string; resolvidas: number }[]) {
    const lista = mapa.get(d.perfil_id) ?? [];
    lista.push({ funcao: d.funcao, semana: d.semana, resolvidas: d.resolvidas });
    mapa.set(d.perfil_id, lista);
  }
  return mapa;
}

export type RespostaParaEmpresa = {
  titulo: string;
  nome_da_funcao: string;
  semana: string;
  nota: number;
  dourada: boolean;
  texto: string;
  /** a situação (para mostrar a carta extra respondida); sem a migração 20271222120000, não vem */
  situacao_id?: string;
  /** a carta extra que a pessoa respondeu (migração 20280106120000) */
  extra?: string | null;
};

/** As respostas que a pessoa deixou as empresas lerem (só para conta de empresa). Sem a migração, vazio. */
export async function respostasDoCandidato(perfilId: string): Promise<RespostaParaEmpresa[]> {
  if (MODO_DEMO) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("desafio_respostas_do_candidato", { p_perfil: perfilId });
  if (error) return [];
  return (data ?? []) as RespostaParaEmpresa[];
}

export type ResumoDoDesafio = { faltam: number; figurinhas: number; douradas: number; ultimaNota: number | null };

/** O bloco do Painel: quantas da semana faltam, as figurinhas, as douradas e a última nota. Null: sem a migração. */
export async function resumoDoDesafio(): Promise<ResumoDoDesafio | null> {
  const [situacoes, album, cartas] = await Promise.all([situacoesDaSemana(), meuAlbum(), minhasCartas()]);
  if (situacoes === null || album === null) return null;
  // as cartas jogadas também contam (a figurinha com os acertos)
  const feitas = new Set([...album.map((a) => a.situacao_id), ...(cartas ?? []).map((c) => c.situacao_id)]);
  return {
    faltam: situacoes.filter((s) => s.aberto && !feitas.has(s.id)).length,
    figurinhas: feitas.size,
    douradas: album.filter((a) => a.dourada).length,
    ultimaNota: album[0] ? Number(album[0].nota) : null,
  };
}

/**
 * O convite do Desafio Publike na vaga em que a pessoa se candidatou: a situação da semana da mesma função, ainda aberta e
 * sem resposta. Null quando a vaga não é das quatro funções ou não tem desafio.
 */
export async function desafioDaVaga(titulo: string): Promise<{ id: string; funcao: string; titulo: string } | null> {
  const funcao = funcaoDaVaga(titulo);
  if (!funcao) return null;
  try {
    const s = (await situacoesDaSemana())?.find((x) => x.funcao === funcao && x.aberto);
    if (!s) return null;
    if ((await meuAlbum())?.some((a) => a.situacao_id === s.id)) return null;
    return { id: s.id, funcao: s.funcao, titulo: s.titulo };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ fase 2 (migração 20271215120000)

/** As funções em que quem entrou é Referência. Sem a migração, vazio. */
export const minhasReferencias = cache(async (): Promise<{ funcao: string; meses: number }[]> => {
  if (MODO_DEMO) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("desafio_minhas_referencias");
  if (error) return [];
  return (data ?? []) as { funcao: string; meses: number }[];
});

/** As dicas das Referências nas respostas de quem entrou. Sem a migração, vazio. */
export const minhasDicas = cache(async (): Promise<DicaDaReferencia[]> => {
  if (MODO_DEMO) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("desafio_minhas_dicas");
  if (error) return [];
  return (data ?? []) as DicaDaReferencia[];
});

/** A liga das cidades (a semana no ar e a última fechada). Sem a migração, vazio. */
export async function ligaDasCidades(): Promise<CidadeDaLiga[]> {
  if (MODO_DEMO) return [];
  const { data, error } = await criarClientePublico().rpc("desafio_liga");
  if (error) return [];
  return ((data ?? []) as CidadeDaLiga[]).map((c) => ({ ...c, media: Number(c.media) }));
}

// ------------------------------------------------------------------ os pontos e o ranking (migração 20280108120000)

export type LinhaDoRanking = {
  posicao: number;
  /** o primeiro nome e a inicial do sobrenome, só de quem deixou; sem isso, "Participante" */
  nome: string;
  cidade: string | null;
  pontos: number;
  /** é quem está olhando */
  eu: boolean;
  /** quantas pessoas têm pontos no período */
  total: number;
};

export type PeriodoDoRanking = "semana" | "mes";

/** O ranking: os 10 primeiros e quem olha. A semana é por área; o mês junta tudo. Sem a migração, vazio. */
export async function rankingDoDesafio(
  periodo: PeriodoDoRanking,
  funcao: string | null,
  cidade: string | null,
): Promise<LinhaDoRanking[]> {
  if (MODO_DEMO) return [];
  const { data, error } = await (await criarClienteServidor()).rpc("desafio_ranking", {
    p_periodo: periodo,
    p_funcao: funcao,
    p_cidade: cidade,
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler o ranking do desafio:", error.message);
    return [];
  }
  return (data ?? []) as LinhaDoRanking[];
}

/** As cidades com 5 pessoas ou mais no ranking (o filtro por cidade só aparece com gente o bastante). */
export async function cidadesDoRanking(periodo: PeriodoDoRanking, funcao: string | null): Promise<string[]> {
  if (MODO_DEMO) return [];
  const { data, error } = await criarClientePublico().rpc("desafio_ranking_cidades", {
    p_periodo: periodo,
    p_funcao: funcao,
  });
  if (error) return [];
  return ((data ?? []) as { cidade: string }[]).map((c) => c.cidade);
}

export type MeusPontos = {
  semana: number;
  mes: number;
  total: number;
  posicao_mes: number | null;
  /** os pontos de cada situação jogada (a figurinha) */
  por_situacao: Record<string, number>;
  nome_no_ranking: boolean;
};

/** Os pontos de quem entrou. Null: sem conta ou sem a migração. */
export const meusPontos = cache(async (): Promise<MeusPontos | null> => {
  if (MODO_DEMO) return null;
  const { data, error } = await (await criarClienteServidor()).rpc("desafio_meus_pontos");
  if (error || !data) return null;
  const d = data as Partial<MeusPontos>;
  return {
    semana: Number(d.semana ?? 0),
    mes: Number(d.mes ?? 0),
    total: Number(d.total ?? 0),
    posicao_mes: d.posicao_mes ?? null,
    por_situacao: d.por_situacao ?? {},
    nome_no_ranking: Boolean(d.nome_no_ranking),
  };
});

/** As Referências de cada pessoa (o selo nas listas e no currículo). Sem a migração, vazio. */
export async function referenciasDoDesafio(perfis: string[]): Promise<Map<string, { funcao: string; meses: number }[]>> {
  const mapa = new Map<string, { funcao: string; meses: number }[]>();
  const ids = [...new Set(perfis)].slice(0, 200);
  if (MODO_DEMO || !ids.length) return mapa;
  const { data, error } = await criarClientePublico().rpc("desafio_referencias", { p_perfis: ids });
  if (error) return mapa;
  for (const r of (data ?? []) as { perfil_id: string; funcao: string; meses: number }[]) {
    mapa.set(r.perfil_id, [...(mapa.get(r.perfil_id) ?? []), { funcao: r.funcao, meses: r.meses }]);
  }
  return mapa;
}

export type SituacaoDaPrevia = Omit<SituacaoDaSemana, "aberto" | "fim" | "respostas" | "semana"> & {
  semana: string | null;
  estado: string;
};

/**
 * A prévia da equipe (migração 20271216120000): a próxima situação de cada função, para quem é da equipe simular o
 * desafio com a semana vazia. Para os outros (ou sem a migração), vazio.
 */
export const situacoesDaPrevia = cache(async (): Promise<SituacaoDaPrevia[]> => {
  if (MODO_DEMO) return [];
  const { data, error } = await (await criarClienteServidor()).rpc("desafio_previa");
  if (error) return [];
  const ordem: string[] = FUNCOES_DESAFIO.map((f) => f.id);
  return ((data ?? []).map((s) => ({ ...s, cartas: cartasDoBanco(s.cartas), extra: s.extra || null })) as SituacaoDaPrevia[]).sort(
    (a, b) => ordem.indexOf(a.funcao) - ordem.indexOf(b.funcao),
  );
});

/** Quem é da equipe (moderador ou números) ou o admin deste computador: vê e simula a prévia do desafio. */
export async function daEquipe(): Promise<boolean> {
  if (MODO_DEMO) return false;
  if (await ehAdminLocal()) return true;
  const equipe = await minhaEquipe().catch(() => null);
  return Boolean(equipe?.daEquipe);
}

/** As áreas do desafio de quem entrou, pelo currículo (a do título primeiro, depois as das experiências). */
export const minhasAreas = cache(async (): Promise<FuncaoDesafio[]> => {
  if (MODO_DEMO) return [];
  const [curriculo, agora] = await Promise.all([obterMeuCurriculo().catch(() => null), agoraDaRequisicao()]);
  if (!curriculo) return [];
  const mes = new Date(agora).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
  return areasDoCurriculo(curriculo, mes);
});

/** A área do desafio de quem entrou, pelo currículo (o título ou a função com mais meses). Null: sem currículo ou nenhuma. */
export const minhaArea = cache(async (): Promise<FuncaoDesafio | null> => (await minhasAreas())[0] ?? null);

/**
 * As vagas no ar da praça de quem olha, por área do desafio (pelo título da vaga, como no convite depois da
 * candidatura): o "20 vagas de atendimento e caixa abertas" no alto do /desafio. Sem praça, a principal. `total`: todas
 * as vagas no ar da praça (a lista vem com até 200; `total` 200 quer dizer "200 ou mais").
 */
export async function vagasPorArea(
  cidade?: string | null,
): Promise<{ praca: string; cidade: string; porArea: Record<string, number>; total: number }> {
  const praca = pracaDaCidade(cidade) ?? PRACA_PADRAO;
  const vagas = await anunciosNoAr("vaga", praca.cidade).catch(() => []);
  const porArea: Record<string, number> = {};
  for (const v of vagas) {
    const f = funcaoDaVaga(v.titulo);
    if (f) porArea[f] = (porArea[f] ?? 0) + 1;
  }
  return { praca: praca.nome, cidade: praca.cidade, porArea, total: vagas.length };
}
