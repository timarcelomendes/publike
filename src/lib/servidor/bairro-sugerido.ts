import "server-only";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/**
 * O bairro que a pessoa disse ao pedir vaga pelo WhatsApp, para o currículo já vir com ele (migração 20271117120000;
 * 01/12/2026: 74 pessoas tentaram salvar o currículo sem o bairro em uma semana, e 20 desistiram). Null sem a
 * migração, sem conversa ou numa falha: o campo fica vazio, como antes.
 */
export async function meuBairroSugerido(): Promise<string | null> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("meu_bairro_sugerido");
  if (error) return null;
  const bairro = typeof data === "string" ? data.trim() : "";
  return bairro.length >= 2 && bairro.length <= 80 ? bairro : null;
}
