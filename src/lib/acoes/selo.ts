"use server";

import { refresh } from "next/cache";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { mensagemDeErro } from "@/lib/erros";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";

// O pedido do selo de verificado (migração 20271123120000): a conta com CNPJ que mostrou quem cuida dela (o CPF
// conferido ou o e-mail da empresa) pede, e a equipe do Publike aprova no Admin.

export async function pedirSelo(): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para pedir o selo.", ir: "/entrar?next=%2Fperfil%23selo" };
  const { data, error } = await (await criarClienteServidor()).rpc("pedir_selo");
  if (error) {
    if (error.code === "PGRST202") return { ok: false, erro: "O pedido do selo ainda não está disponível." };
    return { ok: false, erro: mensagemDeErro(error, "Não deu para pedir o selo agora. Tente de novo daqui a pouco.") };
  }
  const r = (data ?? {}) as { ok?: boolean; erro?: string; mensagem?: string };
  if (!r.ok) return { ok: false, erro: r.erro || "Não deu para pedir o selo agora." };
  refresh();
  return { ok: true, mensagem: r.mensagem };
}
