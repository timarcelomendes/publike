import "server-only";
import { cache } from "react";
import { MODO_DEMO } from "@/lib/config";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { UUID } from "@/lib/validacao";

// A vaga vista no Instagram (claude/plano-vagas-vistas-no-instagram.md; migração 20280130120000): de onde veio. Antes
// da migração, ou com erro, null: a vaga aparece como uma vaga do site da empresa.

/** site: o link da vaga no site da empresa que o post também dá, além do WhatsApp (migração 20280207120000) */
export type FonteDaVaga = {
  handle: string;
  link: string;
  codigo: string;
  site?: string | null;
  /** o e-mail do post para mandar o currículo, e o assunto que ele pede (migração 20280213120000) */
  email?: string | null;
  assunto?: string | null;
};

/** O @ da página, o link do post e o código que a empresa manda para assumir a vaga. */
export const fonteDaVaga = cache(async (anuncioId: string): Promise<FonteDaVaga | null> => {
  if (MODO_DEMO || !UUID.test(anuncioId)) return null;
  try {
    const { data, error } = await (await criarClienteServidor())
      .rpc("fonte_da_vaga", { p_anuncio: anuncioId })
      .maybeSingle();
    if (error) {
      if (error.code !== "PGRST202") console.error(`Publike: a fonte da vaga ${anuncioId} não veio: ${error.message}`);
      return null;
    }
    return data ?? null;
  } catch (e) {
    console.error("Publike: a fonte da vaga não veio:", e);
    return null;
  }
});
