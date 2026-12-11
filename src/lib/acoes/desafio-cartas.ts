"use server";

import { MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { UUID } from "@/lib/validacao";

/**
 * Guarda as cartas jogadas (07/12/2026, Marcelo: "respondi mas não foi para o álbum?"): viram figurinha no álbum, com os
 * acertos. A conta é do banco, pelo gabarito de lá (migração 20280106120000); a primeira vez vale. Devolve se ficou
 * guardado (false: sem entrar, sem a migração, ou escolhas que não batem com as cartas).
 */
export async function guardarCartas(situacaoId: string, escolhas: boolean[]): Promise<boolean> {
  if (MODO_DEMO || !UUID.test(situacaoId)) return false;
  if (!Array.isArray(escolhas) || escolhas.length < 3 || escolhas.length > 8) return false;
  if (!escolhas.every((e) => typeof e === "boolean")) return false;
  if (!(await obterUsuario())) return false;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("desafio_jogar_cartas", {
    p_situacao: situacaoId,
    p_escolhas: escolhas,
    // o banco conta os acertos pelo gabarito dele; o número daqui é ignorado
    p_acertos: 0,
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao guardar as cartas do desafio:", error.message);
    return false;
  }
  return data === true;
}
