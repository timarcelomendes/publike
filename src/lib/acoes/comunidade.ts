"use server";

import { refresh } from "next/cache";
import {
  ehAreaDaComunidade,
  ehTema,
  PERGUNTA_MAXIMA,
  PERGUNTA_MINIMA,
  RESPOSTA_MAXIMA,
  RESPOSTA_MINIMA,
  temaDoTexto,
} from "@/lib/comunidade";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { mensagemDeErro } from "@/lib/erros";
import { moderarNaComunidade } from "@/lib/servidor/comunidade";
import { clienteAdminOuNulo } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";
import { UUID } from "@/lib/validacao";

// A comunidade (claude/plano-comunidade.md; migração 20280114120000): perguntar, responder (as Referências e a equipe),
// o "Ajudou" e o Admin › Comunidade.

const AINDA_NAO = "Isso ainda não está disponível. Tente mais tarde.";

async function logado(aqui: string) {
  if (MODO_DEMO) return { erro: { ok: false as const, erro: MENSAGEM_DEMO } };
  if (!(await obterUsuario())) {
    const ir = `/entrar?next=${encodeURIComponent(aqui)}`;
    return { erro: { ok: false as const, erro: "Entre na sua conta para continuar.", ir } };
  }
  return { supabase: await criarClienteServidor() };
}

function tamanho(texto: string, min: number, max: number, o_que: string): string | null {
  const t = texto.replace(/\s+/g, " ").trim();
  if (t.length < min) return `${o_que} precisa de pelo menos ${min} letras.`;
  if (t.length > max) return `${o_que} vai até ${max} letras.`;
  return null;
}

/** Fazer uma pergunta: a IA revisa e, se passar, as Referências da área já veem. Devolve o id para abrir a pergunta. */
export async function fazerPergunta(
  area: string,
  texto: string,
  tema: string | null,
): Promise<Resultado & { id?: string }> {
  if (!ehAreaDaComunidade(area)) return { ok: false, erro: "Escolha a área da pergunta." };
  const errado = tamanho(texto, PERGUNTA_MINIMA, PERGUNTA_MAXIMA, "A pergunta");
  if (errado) return { ok: false, erro: errado };
  const r = await logado("/comunidade/perguntar");
  if (!r.supabase) return r.erro;
  const { data, error } = await r.supabase.rpc("comunidade_fazer_pergunta", {
    p_area: area,
    p_texto: texto.slice(0, PERGUNTA_MAXIMA + 50),
    // o assunto escolhido ou, sem ele, pelas palavras da pergunta (a etiqueta do cartão; a equipe corrige)
    p_tema: ehTema(tema) ? tema : temaDoTexto(texto),
  });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? AINDA_NAO : mensagemDeErro(error) };
  const id = String(data);
  const estado = await moderarNaComunidade("pergunta", id);
  return {
    ok: true,
    id,
    mensagem:
      estado === "publicada"
        ? "Pergunta enviada. Você recebe um aviso quando alguém responder."
        : "Pergunta enviada. A equipe confere antes de ela ir para quem responde.",
  };
}

/** Responder (as Referências da área e a equipe): a IA revisa antes de aparecer. */
export async function responderPergunta(perguntaId: string, texto: string): Promise<Resultado> {
  if (!UUID.test(perguntaId)) return { ok: false, erro: "Pergunta não encontrada." };
  const errado = tamanho(texto, RESPOSTA_MINIMA, RESPOSTA_MAXIMA, "A resposta");
  if (errado) return { ok: false, erro: errado };
  const r = await logado(`/comunidade/${perguntaId}`);
  if (!r.supabase) return r.erro;
  const { data, error } = await r.supabase.rpc("comunidade_responder", {
    p_pergunta: perguntaId,
    p_texto: texto.slice(0, RESPOSTA_MAXIMA + 50),
  });
  if (error) {
    if (error.code === "PGRST202") return { ok: false, erro: AINDA_NAO };
    if (error.code === "23505") return { ok: false, erro: "Você já respondeu esta pergunta." };
    return { ok: false, erro: mensagemDeErro(error) };
  }
  const estado = await moderarNaComunidade("resposta", String(data));
  refresh();
  return {
    ok: true,
    mensagem:
      estado === "publicada"
        ? "Resposta publicada. Obrigado por ajudar!"
        : "Resposta enviada. A equipe confere antes de ela aparecer.",
  };
}

/** "Ajudou": marca ou desmarca. */
export async function marcarAjudou(
  respostaId: string,
  perguntaId: string,
): Promise<{ ok: true; ajudou: boolean; total: number } | { ok: false; erro: string; ir?: string }> {
  if (!UUID.test(respostaId) || !UUID.test(perguntaId)) return { ok: false, erro: "Resposta não encontrada." };
  const r = await logado(`/comunidade/${perguntaId}`);
  if (!r.supabase) return r.erro;
  const { data, error } = await r.supabase.rpc("comunidade_ajudou", { p_resposta: respostaId });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? AINDA_NAO : mensagemDeErro(error) };
  const d = (data ?? {}) as { ajudou?: boolean; total?: number };
  return { ok: true, ajudou: Boolean(d.ajudou), total: Number(d.total ?? 0) };
}

// ------------------------------------------------------------------ Admin › Comunidade

const SO_EQUIPE = "Só a equipe do Publike.";

function erroDoAdmin(error: { code?: string; message: string }) {
  return error.code === "PGRST202"
    ? "Falta rodar a migração 20280114120000 no banco."
    : mensagemDeErro(error, error.message);
}

/** Pôr no ar (a sugerida vai com a resposta da equipe), reter ou tirar uma pergunta; e corrigir o texto e a área. */
export async function decidirPergunta(
  id: string,
  estado: "no_ar" | "retida" | "removida",
  correcao: { texto?: string; area?: string } = {},
): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: SO_EQUIPE };
  if (!UUID.test(id)) return { ok: false, erro: "Pergunta não encontrada." };
  if (correcao.area && !ehAreaDaComunidade(correcao.area)) return { ok: false, erro: "Área inválida." };
  const { error } = await c.rpc("admin_comunidade_pergunta", {
    p_id: id,
    p_estado: estado,
    p_texto: correcao.texto?.trim() || null,
    p_area: correcao.area || null,
  });
  if (error) return { ok: false, erro: erroDoAdmin(error) };
  refresh();
  return {
    ok: true,
    mensagem: estado === "no_ar" ? "No ar." : estado === "retida" ? "Retida." : "Tirada da comunidade.",
  };
}

/** A resposta da equipe: vai ao ar na hora (e quem perguntou recebe o aviso). */
export async function responderComoEquipe(perguntaId: string, texto: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: SO_EQUIPE };
  if (!UUID.test(perguntaId)) return { ok: false, erro: "Pergunta não encontrada." };
  const errado = tamanho(texto, RESPOSTA_MINIMA, RESPOSTA_MAXIMA, "A resposta");
  if (errado) return { ok: false, erro: errado };
  const { error } = await c.rpc("admin_comunidade_responder", { p_pergunta: perguntaId, p_texto: texto });
  if (error) return { ok: false, erro: erroDoAdmin(error) };
  refresh();
  return { ok: true, mensagem: "Resposta publicada." };
}

/** Publicar, reter ou tirar uma resposta. */
export async function decidirResposta(id: string, estado: "publicada" | "retida" | "removida"): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: SO_EQUIPE };
  if (!UUID.test(id)) return { ok: false, erro: "Resposta não encontrada." };
  const { error } = await c.rpc("admin_comunidade_resposta", { p_id: id, p_estado: estado });
  if (error) return { ok: false, erro: erroDoAdmin(error) };
  refresh();
  return {
    ok: true,
    mensagem: estado === "publicada" ? "Publicada." : estado === "retida" ? "Retida." : "Tirada da comunidade.",
  };
}

/** Põe no ar, de uma vez, as perguntas sugeridas pela equipe (cada uma com a resposta da equipe). */
export async function aprovarSugeridas(ids: string[]): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: SO_EQUIPE };
  const validos = [...new Set(ids.filter((i) => UUID.test(i)))].slice(0, 100);
  if (!validos.length) return { ok: false, erro: "Nenhuma pergunta para aprovar." };
  let feitas = 0;
  for (const id of validos) {
    const { error } = await c.rpc("admin_comunidade_pergunta", { p_id: id, p_estado: "no_ar" });
    if (error) return { ok: false, erro: `${feitas ? `${feitas} no ar; ` : ""}${erroDoAdmin(error)}` };
    feitas++;
  }
  refresh();
  return { ok: true, mensagem: feitas === 1 ? "1 pergunta no ar." : `${feitas} perguntas no ar.` };
}
