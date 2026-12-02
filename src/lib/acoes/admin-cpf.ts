"use server";

import { refresh } from "next/cache";
import { formatarCpf } from "@/lib/cpf";
import { decifrarCpf } from "@/lib/servidor/conferir-cpf";
import { clienteAdminOuNulo } from "@/lib/supabase/admin";
import type { Resultado } from "@/lib/tipos";
import { UUID } from "@/lib/validacao";

// Admin › CPF e acessos (migração 20271029120000), só no computador do dono: ligar a conferência do CPF e abrir o CPF
// de uma conta (fica anotado quando abriu; precisa da CPF_CHAVE neste computador).

// empresa com CNPJ não confirma CPF (02/12/2026, migração 20271122120000): "toda conta" não existe mais
export async function mudarConferenciaDoCpf(ligado: boolean, escopo: "pessoa" | "sem_cnpj"): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: "Só no admin do computador do dono." };
  if (escopo !== "pessoa" && escopo !== "sem_cnpj") return { ok: false, erro: "Escolha para quem vale." };
  const { data, error } = await c.rpc("admin_mudar_config_cpf", { p_ligado: Boolean(ligado), p_escopo: escopo });
  if (error) {
    if (error.code === "PGRST202") return { ok: false, erro: "Falta rodar a migração 20271029120000 no banco." };
    return { ok: false, erro: error.message || "Não deu para salvar agora." };
  }
  refresh();
  const avisadas = Number((data as { avisadas?: number } | null)?.avisadas) || 0;
  return {
    ok: true,
    mensagem: ligado
      ? `Salvo.${avisadas ? ` ${avisadas} ${avisadas === 1 ? "conta com vaga no ar recebeu" : "contas com vaga no ar receberam"} o pedido no sino.` : ""}`
      : "Desligado. As vagas saem sem o CPF.",
  };
}

export async function revelarCpf(conta: string): Promise<{ ok: true; cpf: string } | { ok: false; erro: string }> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: "Só no admin do computador do dono." };
  if (!UUID.test(conta)) return { ok: false, erro: "Conta inválida." };
  const { data, error } = await c.rpc("admin_cpf_cifrado", { p_conta: conta });
  if (error) return { ok: false, erro: error.message || "Não deu para abrir agora." };
  if (typeof data !== "string" || !data) return { ok: false, erro: "Esta conta não confirmou o CPF." };
  const cpf = decifrarCpf(data);
  if (!cpf) return { ok: false, erro: "Falta a CPF_CHAVE neste computador (a mesma da Vercel), ou ela é outra." };
  return { ok: true, cpf: formatarCpf(cpf) };
}
