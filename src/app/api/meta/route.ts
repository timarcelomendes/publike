import { MODO_DEMO } from "@/lib/config";
import { paginaDeQuemContrata } from "@/lib/meta-site";
import { dentroDoLimite } from "@/lib/servidor/limite";
import { avisarMetaDoSite, navegadorParaAMeta } from "@/lib/servidor/meta-site";

// A visita a uma página para quem contrata (src/components/meta-no-site.tsx, por sendBeacon): vira PageView na Meta,
// só com o aceite (o cookie publike_meta) e só nas páginas de `paginaDeQuemContrata`. Fica fora do proxy, como o
// /api/tempo. Responde sempre 204: quem chama não precisa saber se foi.

const NADA = () => new Response(null, { status: 204 });

export async function POST(request: Request) {
  if (MODO_DEMO) return NADA();
  // só o próprio site avisa
  const de = request.headers.get("sec-fetch-site");
  if (de && de !== "same-origin") return NADA();
  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const pagina = (corpo as { pagina?: unknown } | null)?.pagina;
  if (typeof pagina !== "string" || !paginaDeQuemContrata(pagina)) return NADA();
  const nav = await navegadorParaAMeta();
  if (!nav) return NADA();
  // quem dispara em sequência: no máximo 30 avisos a cada 10 minutos por endereço de internet
  if (!dentroDoLimite(`meta:${nav.ip ?? "sem-ip"}`, 30, 10 * 60_000)) return NADA();
  avisarMetaDoSite("PageView", nav, pagina);
  return NADA();
}
