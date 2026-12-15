"use server";

import { headers } from "next/headers";
import { MODO_DEMO } from "@/lib/config";
import { criarClienteServidor } from "@/lib/supabase/servidor";

// Robôs que rodam o JavaScript da página também ficam de fora (a mesma lista do contador do site).
const ROBO =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|lighthouse|headless|curl|wget|python|axios|node-fetch|go-http|java\/|okhttp/i;

export type TelaContada = "desafio" | "descobrir" | "comunidade";

const TELAS: readonly TelaContada[] = ["desafio", "descobrir", "comunidade"];

/**
 * Alguém abriu o Desafio, o Descobrir ou a comunidade (migrações 20271219120000 e 20280114120000): conta por dia, sem
 * guardar quem foi (o código do dia, como o contador do site). Chamada pelo navegador depois que a tela aparece; a troca
 * de tela pelo menu conta.
 */
export async function contarVisitaDeTela(tela: TelaContada): Promise<void> {
  if (MODO_DEMO || !TELAS.includes(tela)) return;
  const h = await headers();
  const navegador = h.get("user-agent") ?? "";
  if (ROBO.test(navegador)) return;
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
  if (!ip) return;
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("contar_visita_tela", { p_tela: tela, p_ip: ip, p_navegador: navegador });
  // sem a migração (ou com o banco fora), a tela segue sem contar
  if (error && error.code !== "PGRST202") console.error(`Publike: falha ao contar a visita da tela: ${error.message}`);
}
