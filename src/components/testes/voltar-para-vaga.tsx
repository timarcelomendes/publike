import { ChevronLeft } from "lucide-react";
import Link from "@/components/link";
import { obterAnuncio } from "@/lib/dados";
import { UUID } from "@/lib/validacao";
import { TemVoltarProprio } from "@/components/voltar";

/**
 * A vaga de onde a pessoa veio (`?vaga=` na biblioteca de testes), se for dela: para voltar aos testes da
 * vaga depois de ver ou criar um teste.
 */
export async function vagaDaVolta(vaga: unknown, usuarioId: string) {
  if (typeof vaga !== "string" || !UUID.test(vaga)) return null;
  const anuncio = await obterAnuncio(vaga);
  if (!anuncio || anuncio.autor_id !== usuarioId || anuncio.tipo !== "vaga") return null;
  return { id: anuncio.id, titulo: anuncio.titulo };
}

/** "?vaga=…" para os links da biblioteca, quando a pessoa veio de uma vaga. */
export const comVaga = (href: string, vaga: { id: string } | null) =>
  vaga ? `${href}${href.includes("?") ? "&" : "?"}vaga=${vaga.id}` : href;

// As voltas das telas de teste, no jeito do "voltar" do alto das telas do painel (CabecalhoDaPagina).
const CLASSE_VOLTA =
  "inline-flex min-h-10 items-center gap-1 self-start text-label text-ink-muted hover:text-ink print:hidden";

/** "‹ Teste Prático": a biblioteca, com a vaga junto quando a pessoa veio de uma. */
export function VoltarParaOsTestes({ vaga }: { vaga: { id: string } | null }) {
  return (
    <Link href={comVaga("/painel/testes", vaga)} className={CLASSE_VOLTA}>
      <ChevronLeft aria-hidden className="size-4" />
      <TemVoltarProprio />
      Teste Prático
    </Link>
  );
}

/** "‹ Testes da vaga: Auxiliar de cozinha" (os testes da vaga). */
export function VoltarParaVaga({ vaga }: { vaga: { id: string; titulo: string } }) {
  return (
    <Link href={`/painel/anuncio/${vaga.id}/testes`} className={CLASSE_VOLTA}>
      <ChevronLeft aria-hidden className="size-4" />
      <TemVoltarProprio />
      Testes da vaga: {vaga.titulo}
    </Link>
  );
}
