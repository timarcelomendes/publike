import "server-only";
import { cache } from "react";
import { MODO_DEMO } from "@/lib/config";
import { funcaoDaVaga, type FigurinhaDoAlbum, type SituacaoDaSemana } from "@/lib/desafio";
import { criarClientePublico, criarClienteServidor } from "@/lib/supabase/servidor";

// As leituras do Resolve aí. Sem a migração 20271214120000 (entre a publicação e a migração no banco), `null`: a tela
// mostra que o desafio ainda não começou, sem erro.

/** As situações da semana no ar (aberta a quem não entrou). Null: sem a migração ou sem banco. */
export const situacoesDaSemana = cache(async (): Promise<SituacaoDaSemana[] | null> => {
  if (MODO_DEMO) return null;
  const { data, error } = await criarClientePublico().rpc("desafio_da_semana");
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler o desafio da semana:", error.message);
    return null;
  }
  return (data ?? []) as SituacaoDaSemana[];
});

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
  const [situacoes, album] = await Promise.all([situacoesDaSemana(), meuAlbum()]);
  if (situacoes === null || album === null) return null;
  const feitas = new Set(album.map((a) => a.situacao_id));
  return {
    faltam: situacoes.filter((s) => s.aberto && !feitas.has(s.id)).length,
    figurinhas: album.length,
    douradas: album.filter((a) => a.dourada).length,
    ultimaNota: album[0] ? Number(album[0].nota) : null,
  };
}

/**
 * O convite do Resolve aí na vaga em que a pessoa se candidatou: a situação da semana da mesma função, ainda aberta e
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
