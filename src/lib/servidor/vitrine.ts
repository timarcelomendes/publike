import "server-only";
import { cache } from "react";
import { MODO_DEMO } from "@/lib/config";
import { criarClienteServidor } from "@/lib/supabase/servidor";

// Trabalhando, aberto a propostas (03/12/2026; migração 20271204120000): quem já trabalha continua na aba Talentos, com
// o selo, para receber propostas melhores. A empresa da vaga em que a pessoa disse "Comecei!" pelo Publike não vê o selo.

/** O último "Comecei!" da pessoa: a vaga, o cargo, a empresa (null: confidencial) e se o cargo já está no currículo. */
export type EmpregoNovo = {
  anuncio_id: string;
  cargo: string;
  empresa: string | null;
  desde: string | null;
  no_curriculo: boolean;
};

export type MinhaVitrine = {
  tem_curriculo: boolean;
  na_vitrine: boolean;
  aberto: boolean;
  aberto_desde: string | null;
  comecei: EmpregoNovo | null;
};

/** A vitrine de quem entrou (null: sem a migração, sem conta ou erro). */
export const minhaVitrine = cache(async (): Promise<MinhaVitrine | null> => {
  if (MODO_DEMO) return null;
  try {
    const { data, error } = await (await criarClienteServidor()).rpc("minha_vitrine");
    if (error || !data || typeof data !== "object") return null;
    return data as unknown as MinhaVitrine;
  } catch {
    return null;
  }
});

/** Quem, da lista, está na aba Talentos e aberto a propostas (o selo do cartão; sem a migração, ninguém). */
export async function abertosAPropostas(ids: string[]): Promise<Set<string>> {
  if (MODO_DEMO || !ids.length) return new Set();
  try {
    const { data, error } = await (await criarClienteServidor()).rpc("abertos_a_propostas", { p_ids: ids.slice(0, 200) });
    return new Set(error ? [] : (data ?? []).map((l) => l.perfil_id));
  } catch {
    return new Set();
  }
}
