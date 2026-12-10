import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import type { ModoPainel, VisaoDoPainel } from "@/lib/modo-painel";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { COOKIE_AVISO_SIMPLES } from "@/lib/painel-simples";
import { atividadesDoMenu } from "./modo";

/**
 * A visão do painel de quem contrata (migração 20280103120000; claude/plano-painel-simples-e-completo.md): a que a
 * pessoa escolheu ou, na primeira vez, a da regra (a agência e quem já segue o fluxo no completo; o resto no
 * simples), que o banco guarda. null: a conta não contrata (sem troca). Sem a migração, ou sem conseguir ler, o
 * completo de sempre.
 */
export const visaoDoPainel = cache(async (): Promise<VisaoDoPainel | null> => {
  if (MODO_DEMO || !(await obterUsuario().catch(() => null))) return null;
  const atividades = await atividadesDoMenu().catch((): ModoPainel[] => []);
  if (!atividades.includes("contratar")) return null;
  try {
    const { data, error } = await (await criarClienteServidor()).rpc("minha_visao_do_painel");
    if (!error) return data === "simples" ? "simples" : "completo";
    if (error.code !== "PGRST202") console.error(`Publike: falha ao ler a visão do painel: ${error.message}`);
  } catch (e) {
    console.error("Publike: falha ao ler a visão do painel:", e);
  }
  return "completo";
});

/** O painel simples está aberto para esta pessoa. */
export async function noPainelSimples() {
  return (await visaoDoPainel()) === "simples";
}

/** O aviso "Novo: o painel simples" ainda não foi fechado neste aparelho. */
export async function avisoDoSimplesPendente() {
  return !(await cookies()).get(COOKIE_AVISO_SIMPLES)?.value;
}
