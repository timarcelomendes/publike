import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { MODO_DEMO } from "@/lib/config";
import { falasDaIA, limparApelido } from "@/lib/ia-nomes";
import { criarClientePublico } from "@/lib/supabase/servidor";

// O apelido da IA (claude/plano-ia-por-funcionalidade.md): o mesmo para todo mundo, guardado por um dia e renovado na
// hora em que o admin salva (TAG_APELIDO_IA). Sem a migração ou com falha, null ("a IA").

export const TAG_APELIDO_IA = "apelido-ia";

/** `undefined`: o banco não respondeu. */
async function lerApelido(): Promise<string | null | undefined> {
  if (MODO_DEMO) return null;
  try {
    const { data, error } = await criarClientePublico().rpc("config_publica");
    return error ? undefined : limparApelido(data?.[0]?.ia_apelido ?? null);
  } catch {
    return undefined;
  }
}

export async function apelidoDaIA(): Promise<string | null> {
  "use cache";
  cacheTag(TAG_APELIDO_IA);
  const apelido = await lerApelido();
  // Está no layout: o prazo daqui é o de todas as páginas do site, até das que nunca mudam. Um dia (eram horas, e cada
  // página era regravada na Vercel a cada hora; 23/12/2026); só na falha do banco ele tenta de novo em 15 minutos.
  if (apelido === undefined) {
    cacheLife("default");
    return null;
  }
  cacheLife("days");
  return apelido;
}

/** As falas da IA com o apelido de agora ("com Ipê" ou "com a IA"), para as telas do servidor e os e-mails. */
export async function falasDaIANoServidor() {
  return falasDaIA(await apelidoDaIA());
}
