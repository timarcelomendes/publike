"use server";

import { refresh } from "next/cache";
import { mensagemDeErro } from "@/lib/erros";
import { clienteAdminOuNulo } from "@/lib/supabase/admin";
import type { Resultado } from "@/lib/tipos";
import { UUID } from "@/lib/validacao";

// Admin › Selos (migração 20271123120000), só no computador do dono: recusar o pedido do selo, tirar o selo de quem
// deixou candidatos sem resposta de novo (com o motivo, que a conta recebe) ou manter, e pedir o CPF ou o e-mail da
// empresa a quem tem o selo sem a base (o selo continua).

const FORA = "Só no admin do computador do dono.";
const SEM_MIGRACAO = "Falta rodar a migração 20271123120000 no banco.";

function motivoValido(motivo: string) {
  const m = String(motivo ?? "").replace(/\s+/g, " ").trim();
  return m.length >= 5 && m.length <= 300 ? m : null;
}

export async function recusarSelo(usuarioId: string, motivo: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Pedido inválido." };
  const m = motivoValido(motivo);
  if (!m) return { ok: false, erro: "Escreva o motivo, de 5 a 300 letras: a conta recebe." };
  const { error } = await c.rpc("admin_recusar_selo", { p_usuario: usuarioId, p_motivo: m });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? SEM_MIGRACAO : mensagemDeErro(error) };
  refresh();
  return { ok: true, mensagem: "Pedido recusado. A conta recebeu o motivo no sino e por e-mail." };
}

export async function tirarSelo(usuarioId: string, motivo: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Pedido inválido." };
  const m = motivoValido(motivo);
  if (!m) return { ok: false, erro: "Escreva o motivo, de 5 a 300 letras: a conta recebe." };
  const { error } = await c.rpc("admin_tirar_selo", { p_usuario: usuarioId, p_motivo: m });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? SEM_MIGRACAO : mensagemDeErro(error) };
  refresh();
  return { ok: true, mensagem: "Selo tirado. A conta recebeu o motivo no sino e por e-mail." };
}

export async function manterSelo(usuarioId: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Pedido inválido." };
  const { error } = await c.rpc("admin_manter_selo", { p_usuario: usuarioId });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? SEM_MIGRACAO : mensagemDeErro(error) };
  refresh();
  return { ok: true, mensagem: "Selo mantido. A conta volta para a lista se outra vaga for suspensa." };
}

export async function avisarSelosSemBase(): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  const { data, error } = await c.rpc("admin_avisar_selos_sem_base");
  if (error) return { ok: false, erro: error.code === "PGRST202" ? SEM_MIGRACAO : mensagemDeErro(error) };
  refresh();
  const n = Number((data as { avisadas?: number } | null)?.avisadas) || 0;
  return {
    ok: true,
    mensagem: n
      ? `${n} ${n === 1 ? "conta recebeu" : "contas receberam"} o pedido no sino e por e-mail. O selo continua.`
      : "Ninguém para avisar agora: quem já recebeu o pedido nos últimos 30 dias fica de fora.",
  };
}
