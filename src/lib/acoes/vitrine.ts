"use server";

import { refresh } from "next/cache";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { mensagemDeErro } from "@/lib/erros";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";
import { UUID } from "@/lib/validacao";

// Trabalhando, aberto a propostas (03/12/2026; migração 20271204120000).

const SEM_MIGRACAO = "Ainda não dá para fazer isso. Tente de novo mais tarde.";

/** Liga ou desliga o "aberto a propostas" (só com currículo). */
export async function marcarAbertoAPropostas(aberto: boolean): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!(await obterUsuario())) return { ok: false, erro: "Entre na sua conta.", ir: "/entrar?next=/painel/conexoes" };
  const { data, error } = await (await criarClienteServidor()).rpc("marcar_aberto_a_propostas", {
    p_aberto: aberto === true,
  });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? SEM_MIGRACAO : mensagemDeErro(error) };
  if (data == null)
    return { ok: false, erro: "Primeiro faça o seu currículo: é com ele que as empresas acham você.", ir: "/perfil/curriculo" };
  refresh();
  return {
    ok: true,
    mensagem: data
      ? "Pronto: as empresas da aba Talentos veem que você está aberto a propostas."
      : "Combinado: o selo de aberto a propostas saiu.",
  };
}

/** O emprego do "Comecei!" no currículo, com um toque, e o "aberto a propostas" junto. */
export async function empregoNoCurriculo(anuncioId: string, aberto: boolean): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Pedido inválido." };
  if (!(await obterUsuario())) return { ok: false, erro: "Entre na sua conta.", ir: "/entrar?next=/perfil/trabalho-novo" };
  const { data, error } = await (await criarClienteServidor()).rpc("emprego_da_conquista_no_curriculo", {
    p_anuncio: anuncioId,
    p_aberto: aberto === true,
  });
  if (error) return { ok: false, erro: error.code === "PGRST202" ? SEM_MIGRACAO : mensagemDeErro(error) };
  const r = (data ?? {}) as { ok?: boolean; erro?: string; adicionada?: boolean; aberto?: boolean };
  if (!r.ok) {
    if (r.erro === "sem_curriculo")
      return { ok: false, erro: "Você ainda não tem currículo: faça o seu, leva uns 3 minutos.", ir: "/perfil/curriculo" };
    return { ok: false, erro: "Não achamos esse trabalho nas suas candidaturas." };
  }
  refresh();
  return {
    ok: true,
    mensagem: [
      r.adicionada ? "O trabalho novo entrou no seu currículo." : "O seu currículo já tinha esse trabalho.",
      r.aberto
        ? "E as empresas da aba Talentos veem que você está aberto a propostas melhores."
        : "Quando quiser receber propostas, ligue o aberto a propostas em Conexões.",
    ].join(" "),
  };
}
