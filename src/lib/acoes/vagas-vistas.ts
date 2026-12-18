"use server";

import { MODO_DEMO } from "@/lib/config";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { UUID } from "@/lib/validacao";

/**
 * "Esta vaga é sua? Tirar do ar" (migração 20280130120000): a vaga vista sai na hora, para quem pedir, e o WhatsApp
 * dela não volta mais ao Publike. Não precisa de conta.
 */
export async function tirarVagaVista(anuncioId: string, motivo: string): Promise<{ ok: boolean; erro?: string }> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return { ok: false, erro: "Vaga não encontrada." };
  const { data, error } = await (await criarClienteServidor()).rpc("tirar_vaga_vista", {
    p_anuncio: anuncioId,
    p_motivo: String(motivo ?? "").slice(0, 300) || null,
  });
  if (error) {
    console.error(`Publike: não deu para tirar a vaga vista ${anuncioId}: ${error.message}`);
    return { ok: false, erro: "Não deu para tirar agora. Tente de novo em alguns minutos." };
  }
  if (!data) return { ok: false, erro: "Não deu para tirar agora. Tente de novo em alguns minutos." };
  // sem revalidar a página: quem tirou continua vendo o "Pronto" (a vaga já saiu da busca, que lê o banco na hora)
  return { ok: true };
}
