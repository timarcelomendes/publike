"use server";

import { MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { gabaritoDaSituacao } from "@/lib/desafio-cartas";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { UUID } from "@/lib/validacao";

/**
 * Guarda as cartas jogadas (07/12/2026, Marcelo: "respondi mas não foi para o álbum?"): viram figurinha no álbum, com os
 * acertos. A conta é daqui, pelo gabarito; a primeira vez vale. Devolve se ficou guardado (false: sem entrar, sem a
 * migração, ou escolhas que não batem com as cartas).
 */
export async function guardarCartas(situacaoId: string, escolhas: boolean[]): Promise<boolean> {
  if (MODO_DEMO || !UUID.test(situacaoId)) return false;
  const gabarito = gabaritoDaSituacao(situacaoId);
  if (!gabarito || !Array.isArray(escolhas) || escolhas.length !== gabarito.length) return false;
  if (!escolhas.every((e) => typeof e === "boolean")) return false;
  if (!(await obterUsuario())) return false;
  const acertos = escolhas.filter((e, i) => e === gabarito[i]).length;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("desafio_jogar_cartas", {
    p_situacao: situacaoId,
    p_escolhas: escolhas,
    p_acertos: acertos,
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao guardar as cartas do desafio:", error.message);
    return false;
  }
  return data === true;
}
