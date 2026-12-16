"use server";

import { refresh } from "next/cache";
import { mensagemDeErro } from "@/lib/erros";
import { acessoDaEquipe } from "@/lib/supabase/admin";

// Admin › Achar a empresa (migração 20280121120000): o admin do computador do dono ou, no site no ar, a equipe
// publike.org (Admin › Quem vê cada tela).

const TELA = "/admin/achar-empresa";
const FORA = "Só a equipe do Publike usa esta tela.";
const CNPJ = /^[0-9A-Z]{12}[0-9]{2}$/;

/** Abriu o WhatsApp (ou copiou a mensagem) para a empresa: guarda a hora e a vaga, para a busca mostrar "chamada". */
export async function marcarChamadaAcharEmpresa(
  cnpj: string,
  vaga: string,
): Promise<{ ok: true; chamadoEm: string } | { ok: false; erro: string }> {
  if (!CNPJ.test(cnpj)) return { ok: false, erro: "Pedido inválido." };
  const acesso = await acessoDaEquipe(TELA);
  if (!acesso) return { ok: false, erro: FORA };
  const { data, error } = await acesso.cliente.rpc("equipe_achar_empresa_chamei", {
    p_cnpj: cnpj,
    p_vaga: vaga.trim().slice(0, 80) || null,
  });
  if (error || !data) return { ok: false, erro: mensagemDeErro(error, "Não deu para guardar que você chamou.") };
  return { ok: true, chamadoEm: data };
}

/**
 * O e-mail de quem anunciou vaga (o público "Quem anunciou vaga" do E-mail às empresas), com o nome, o e-mail, a vaga
 * e onde ela foi vista. O banco confere o resto: e-mail pessoal, quem pediu para não receber, endereço ruim e quem já
 * recebeu.
 */
export async function mandarEmailAcharEmpresa(d: {
  nome: string;
  email: string;
  vaga: string;
  onde: string;
}): Promise<{ ok: true; mensagem: string } | { ok: false; erro: string }> {
  const acesso = await acessoDaEquipe([TELA, "/admin/email-empresas"]);
  if (!acesso) return { ok: false, erro: FORA };
  if (!d.vaga.trim()) return { ok: false, erro: "Escreva a vaga no alto da página: o e-mail cita a vaga." };
  const { data, error } = await acesso.cliente.rpc("admin_email_empresas_vaga_por", {
    p_nome: d.nome,
    p_email: d.email,
    p_vaga: d.vaga,
    p_onde: d.onde.trim() || null,
    p_link: null,
  });
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não entrou na fila.") };
  const r = (data ?? {}) as { ok?: boolean; mensagem?: string; erro?: string };
  if (!r.ok) return { ok: false, erro: r.erro ?? "Não entrou na fila." };
  refresh();
  return { ok: true, mensagem: `${r.mensagem ?? "Entrou na fila."} Sai no horário do E-mail às empresas.` };
}
