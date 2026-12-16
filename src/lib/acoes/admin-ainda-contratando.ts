"use server";

import { mensagemDeErro } from "@/lib/erros";
import { plural } from "@/lib/formato";
import { acessoDaEquipe } from "@/lib/supabase/admin";
import { UUID } from "@/lib/validacao";

// Admin › Ainda contratando? (migração 20280120120000): o admin do computador do dono ou, no site no ar, a equipe
// publike.org (Admin › Quem vê cada tela).

const TELA = "/admin/ainda-contratando";
const FORA = "Só a equipe do Publike usa esta tela.";

/** Abriu o WhatsApp (ou copiou a mensagem) para a conta: guarda a hora, para a lista mostrar "chamada há…". */
export async function marcarChamadaAindaContratando(
  contaId: string,
): Promise<{ ok: true; chamadoEm: string } | { ok: false; erro: string }> {
  if (!UUID.test(contaId)) return { ok: false, erro: "Pedido inválido." };
  const acesso = await acessoDaEquipe(TELA);
  if (!acesso) return { ok: false, erro: FORA };
  const { data, error } = await acesso.cliente.rpc("equipe_ainda_contratando_chamei", { p_conta: contaId });
  if (error || !data) return { ok: false, erro: mensagemDeErro(error, "Não deu para guardar que você chamou.") };
  return { ok: true, chamadoEm: data };
}

/** O "Mandar": o sino e o e-mail para as contas da lista que ainda não receberam (uma vez por conta). */
export async function avisarAindaContratando(): Promise<{ ok: true; mensagem: string } | { ok: false; erro: string }> {
  const acesso = await acessoDaEquipe(TELA);
  if (!acesso) return { ok: false, erro: FORA };
  const { data, error } = await acesso.cliente.rpc("equipe_ainda_contratando_avisar");
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não deu para mandar o aviso.") };
  const n = data ?? 0;
  return {
    ok: true,
    mensagem: n
      ? `Pronto: ${plural(n, "conta recebeu", "contas receberam")} o aviso no sino e o e-mail.`
      : "Nenhuma conta da lista faltava receber.",
  };
}
