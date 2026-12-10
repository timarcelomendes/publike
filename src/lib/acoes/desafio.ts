"use server";

import { refresh } from "next/cache";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { ehFuncaoDoDesafio, type ResultadoDoVoto } from "@/lib/desafio";
import { mensagemDeErro } from "@/lib/erros";
import { moderarDica, sugerirSituacoes, type SituacaoSugerida } from "@/lib/servidor/desafio";
import { clienteAdminOuNulo, type ClienteBanco } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";
import { UUID } from "@/lib/validacao";

// Desafio Publike (claude/plano-desafio-resolve-ai.md): o "Quem você contrataria?", o deixar as empresas lerem a resposta e
// o Admin › Desafio Publike.

async function logado() {
  if (MODO_DEMO) return { erro: { ok: false as const, erro: MENSAGEM_DEMO } };
  if (!(await obterUsuario())) return { erro: { ok: false as const, erro: "Entre na sua conta para continuar." } };
  return { supabase: await criarClienteServidor() };
}

export type RespostaDoDuelo = { id: string; texto: string; falada: boolean; segundos: number | null };

/** Duas respostas de outras pessoas para a mesma situação (sem nome). Vazio: acabaram os duelos ou os votos. */
export async function buscarDuelo(
  situacaoId: string,
): Promise<{ ok: true; respostas: RespostaDoDuelo[]; feitos: number } | { ok: false; erro: string }> {
  if (!UUID.test(situacaoId)) return { ok: false, erro: "Situação não encontrada." };
  const r = await logado();
  if (!r.supabase) return r.erro;
  const { data, error } = await r.supabase.rpc("desafio_duelo", { p_situacao: situacaoId });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  const linhas = (data ?? []) as { resposta_id: string; texto: string; falada: boolean; segundos: number | null; votos_feitos: number }[];
  const feitos = linhas[0]?.votos_feitos ?? 0;
  if (linhas.length < 2) {
    const { data: meus } = await r.supabase.rpc("desafio_meus_votos");
    return { ok: true, respostas: [], feitos: Number(meus ?? feitos) };
  }
  return {
    ok: true,
    feitos,
    respostas: linhas.map((l) => ({ id: l.resposta_id, texto: l.texto, falada: l.falada, segundos: l.segundos })),
  };
}

/** O voto: devolve a escolha da IA e o porquê. */
export async function votarNoDuelo(
  a: string,
  b: string,
  escolhida: string,
): Promise<{ ok: true; resultado: ResultadoDoVoto } | { ok: false; erro: string }> {
  if (![a, b, escolhida].every((x) => UUID.test(x))) return { ok: false, erro: "Duelo inválido." };
  const r = await logado();
  if (!r.supabase) return r.erro;
  const { data, error } = await r.supabase.rpc("desafio_votar", { p_a: a, p_b: b, p_escolhida: escolhida });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  return { ok: true, resultado: data as ResultadoDoVoto };
}

/** Deixar (ou não) as empresas lerem a resposta, na ficha do candidato. */
export async function deixarEmpresasLerem(respostaId: string, pode: boolean): Promise<Resultado> {
  if (!UUID.test(respostaId)) return { ok: false, erro: "Resposta não encontrada." };
  const r = await logado();
  if (!r.supabase) return r.erro;
  const { error } = await r.supabase.rpc("desafio_empresas_podem_ver", { p_resposta: respostaId, p_pode: pode });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  return {
    ok: true,
    mensagem: pode ? "Pronto: as empresas podem ler esta resposta." : "Pronto: só a nota aparece para as empresas.",
  };
}

/** Deixar (ou não) usar a resposta, sem o nome, no post das redes do Publike (a pessoa diz que tem 18 anos ou mais). */
export async function deixarUsarNasRedes(respostaId: string, pode: boolean): Promise<Resultado> {
  if (!UUID.test(respostaId)) return { ok: false, erro: "Resposta não encontrada." };
  const r = await logado();
  if (!r.supabase) return r.erro;
  const { error } = await r.supabase.rpc("desafio_pode_nas_redes", { p_resposta: respostaId, p_pode: pode });
  if (error) {
    if (error.code === "PGRST202") return { ok: false, erro: "Isso ainda não está disponível. Tente mais tarde." };
    return { ok: false, erro: mensagemDeErro(error) };
  }
  return {
    ok: true,
    mensagem: pode ? "Pronto: a resposta pode aparecer nas redes do Publike, sem o seu nome." : "Pronto: a resposta não vai para as redes.",
  };
}

/** A dica de uma Referência numa resposta do duelo (a IA revisa antes de aparecer para a pessoa). */
export async function deixarDica(respostaId: string, texto: string): Promise<Resultado> {
  if (!UUID.test(respostaId)) return { ok: false, erro: "Resposta não encontrada." };
  const r = await logado();
  if (!r.supabase) return r.erro;
  const { data, error } = await r.supabase.rpc("desafio_dar_dica", { p_resposta: respostaId, p_texto: texto.slice(0, 400) });
  if (error) {
    if (error.code === "PGRST202") return { ok: false, erro: "Isso ainda não está disponível. Tente mais tarde." };
    if (error.code === "23505") return { ok: false, erro: "Você já deixou uma dica nesta resposta." };
    return { ok: false, erro: mensagemDeErro(error) };
  }
  const estado = await moderarDica(String(data));
  return {
    ok: true,
    mensagem:
      estado === "publicada"
        ? "Dica enviada. A pessoa vê junto da nota dela, sem o seu nome."
        : "Dica enviada. A equipe confere antes de ela aparecer.",
  };
}

/** Sugerir uma área (a função que falta) e, se quiser, uma situação do dia a dia dela. Só a equipe lê. */
export async function sugerirAoDesafio(area: string, situacao: string): Promise<Resultado> {
  const r = await logado();
  if (!r.supabase) return r.erro;
  const { error } = await r.supabase.rpc("desafio_sugerir", {
    p_area: area.slice(0, 80),
    p_situacao: situacao.slice(0, 500),
  });
  if (error) {
    if (error.code === "PGRST202") return { ok: false, erro: "Isso ainda não está disponível. Tente mais tarde." };
    return { ok: false, erro: mensagemDeErro(error) };
  }
  return { ok: true, mensagem: "Sugestão enviada. Obrigado! A equipe lê todas antes de escolher as próximas situações." };
}

// ------------------------------------------------------------------ Admin › Desafio Publike

// só no computador do dono (as funções do banco pedem o admin)
async function bancoDoAdmin(): Promise<ClienteBanco | null> {
  return clienteAdminOuNulo();
}

const FALTA_MIGRACAO = "Falta rodar a migração 20271214120000 no banco.";

export type SituacaoNoAdmin = {
  id: string | null;
  funcao: string;
  numero: number;
  titulo: string;
  cartaz: string;
  texto: string;
  referencia: string;
  semana: string | null;
  estado: "sugerida" | "aprovada" | "arquivada";
};

export async function salvarSituacao(s: SituacaoNoAdmin): Promise<Resultado & { id?: string }> {
  const c = await bancoDoAdmin();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  if (!ehFuncaoDoDesafio(s.funcao)) return { ok: false, erro: "Escolha a função." };
  if (s.semana && !/^\d{4}-\d{2}-\d{2}$/.test(s.semana)) return { ok: false, erro: "Data da semana inválida." };
  if (s.semana && new Date(`${s.semana}T12:00:00Z`).getUTCDay() !== 1) {
    return { ok: false, erro: "A semana começa na segunda: escolha uma segunda-feira." };
  }
  const { data, error } = await c.rpc("admin_desafio_salvar", {
    p_id: s.id ?? null,
    p_funcao: s.funcao,
    p_numero: Math.round(Number(s.numero)),
    p_titulo: s.titulo,
    p_cartaz: s.cartaz,
    p_texto: s.texto,
    p_referencia: s.referencia,
    p_semana: s.semana || null,
    p_estado: s.estado,
  });
  if (error) {
    if (error.code === "PGRST202") return { ok: false, erro: FALTA_MIGRACAO };
    if (error.code === "23505") {
      return {
        ok: false,
        erro: /uma_por_semana/.test(error.message)
          ? "Já tem uma situação aprovada desta função nesta semana."
          : "Já existe uma figurinha com este número nesta função.",
      };
    }
    if (error.code === "23514") return { ok: false, erro: "Confira os tamanhos: título até 40 letras, cartaz até 80, situação de 20 a 600." };
    return { ok: false, erro: error.message || "Não deu para salvar agora." };
  }
  refresh();
  return { ok: true, mensagem: "Situação salva.", id: String(data) };
}

export async function ligarAvisosDoDesafio(ligados: boolean): Promise<Resultado> {
  const c = await bancoDoAdmin();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  const { error } = await c.rpc("admin_desafio_avisos", { p_ligados: ligados });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? FALTA_MIGRACAO : error.message };
  refresh();
  return {
    ok: true,
    mensagem: ligados
      ? "Avisos ligados: a semana sai na segunda às 12h e o resultado no domingo às 18h."
      : "Avisos desligados.",
  };
}

export async function sugerirSituacoesComIA(
  funcao: string,
  evitar: string[],
  quantas = 3,
): Promise<{ ok: true; situacoes: SituacaoSugerida[] } | { ok: false; erro: string }> {
  if (!(await bancoDoAdmin())) return { ok: false, erro: "Só a equipe do Publike." };
  if (!ehFuncaoDoDesafio(funcao)) return { ok: false, erro: "Escolha a função." };
  try {
    const situacoes = await sugerirSituacoes(
      funcao,
      evitar.slice(0, 60).map((t) => String(t).slice(0, 40)),
      Math.min(3, Math.max(1, Math.trunc(Number(quantas)) || 3)),
    );
    if (!situacoes.length) return { ok: false, erro: "A IA não sugeriu nada agora. Tente de novo." };
    return { ok: true, situacoes };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "A IA não respondeu agora." };
  }
}

export type RespostaParaPost = { resposta_id: string; texto: string; nota: number; falada: boolean; cidade: string | null };

/** As respostas que podem ir para as redes, de uma situação (para o post #QuemVocêContrataria). */
export async function respostasParaPost(
  situacaoId: string,
): Promise<{ ok: true; respostas: RespostaParaPost[] } | { ok: false; erro: string }> {
  const c = await bancoDoAdmin();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  if (!UUID.test(situacaoId)) return { ok: false, erro: "Escolha a situação." };
  const { data, error } = await c.rpc("admin_desafio_post", { p_situacao: situacaoId });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? "Falta rodar a migração 20271215120000 no banco." : error.message };
  return { ok: true, respostas: (data ?? []).map((r) => ({ ...r, nota: Number(r.nota) })) };
}

/** Tirar da lista as sugestões já lidas. */
export async function marcarSugestoesLidas(ids: string[]): Promise<Resultado> {
  const c = await bancoDoAdmin();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  const validos = ids.filter((i) => UUID.test(i)).slice(0, 300);
  if (!validos.length) return { ok: false, erro: "Nada para marcar." };
  const { error } = await c.rpc("admin_desafio_sugestoes_lidas", { p_ids: validos });
  if (error) return { ok: false, erro: error.message };
  refresh();
  return { ok: true, mensagem: "Marcadas como lidas." };
}

/** Publicar ou deixar de fora uma dica que a IA reteve (ou não revisou). */
export async function decidirDica(dicaId: string, publicar: boolean): Promise<Resultado> {
  const c = await bancoDoAdmin();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  if (!UUID.test(dicaId)) return { ok: false, erro: "Dica não encontrada." };
  const { error } = await c.rpc("admin_desafio_decidir_dica", { p_dica: dicaId, p_publicar: publicar });
  if (error) return { ok: false, erro: error.message };
  refresh();
  return { ok: true, mensagem: publicar ? "Dica publicada." : "Dica deixada de fora." };
}
