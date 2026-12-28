"use server";

import { MODO_DEMO } from "@/lib/config";
import { criarClientePublico } from "@/lib/supabase/servidor";
import { UUID } from "@/lib/validacao";

/**
 * "Esta vaga é sua? Tirar do ar" (migração 20280130120000): a vaga vista sai na hora, para quem pedir. O WhatsApp
 * dela só entra em "não publicar" com `bloquear` (migração 20280216120000). Não precisa de conta, nem olha a de quem
 * está logado: a regra da moderação recusaria a equipe.
 */
export async function tirarVagaVista(
  anuncioId: string,
  motivo: string,
  bloquear: boolean,
): Promise<{ ok: boolean; erro?: string }> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return { ok: false, erro: "Vaga não encontrada." };
  const { data, error } = await criarClientePublico().rpc("tirar_vaga_vista", {
    p_anuncio: anuncioId,
    p_motivo: String(motivo ?? "").slice(0, 300) || null,
    p_bloquear: bloquear === true,
  });
  if (error) {
    console.error(`Publike: não deu para tirar a vaga vista ${anuncioId}: ${error.message}`);
    return { ok: false, erro: "Não deu para tirar agora. Tente de novo em alguns minutos." };
  }
  if (!data) return { ok: false, erro: "Não deu para tirar agora. Tente de novo em alguns minutos." };
  // sem revalidar a página: quem tirou continua vendo o "Pronto" (a vaga já saiu da busca, que lê o banco na hora)
  return { ok: true };
}
