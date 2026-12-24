import { ArrowRight, MapPin } from "lucide-react";
import Link from "@/components/link";
import { Avatar } from "@/components/ui/basicos";
import { formatarLugar } from "@/lib/formato";
import type { VagaQueCombina } from "@/lib/servidor/combinam-home";

// "Empresas que procuram gente como você" (03/12/2026): as vagas no ar que combinam com o currículo, juntas por quem
// publicou, no alto de Conexões. Cada cartão leva para a vaga que mais combina daquela empresa.

const NO_MAXIMO = 4;

export function EmpresasQueProcuram({ vagas }: { vagas: VagaQueCombina[] }) {
  const porEmpresa = new Map<string, VagaQueCombina[]>();
  for (const v of vagas) porEmpresa.set(v.quem, [...(porEmpresa.get(v.quem) ?? []), v]);
  const empresas = [...porEmpresa.entries()]
    .map(([quem, lista]) => ({ quem, lista: [...lista].sort((a, b) => b.nota - a.nota) }))
    .sort((a, b) => b.lista[0].nota - a.lista[0].nota)
    .slice(0, NO_MAXIMO);
  if (!empresas.length) return null;
  return (
    <section aria-labelledby="procuram-voce" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="procuram-voce" className="text-h3">
          Empresas que procuram gente como você
        </h2>
        <Link href="/?tipo=vaga" className="text-body-sm font-semibold underline underline-offset-2">
          Ver todas as vagas
        </Link>
      </div>
      <ul className="sem-barra -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {empresas.map(({ quem, lista }) => {
          const v = lista[0];
          const outras = lista.length - 1;
          return (
            <li key={quem} className="w-64 shrink-0 snap-start sm:w-auto">
              <Link
                href={`/anuncio/${v.id}`}
                className="flex h-full flex-col gap-2.5 rounded-lg border border-line bg-surface-200 p-4 shadow-card transition-[box-shadow,border-color] hover:border-line-strong hover:shadow-raised"
              >
                <span className="flex items-center gap-2.5">
                  <Avatar nome={quem} tamanho={36} forma="quadrada" colorida />
                  <span className="min-w-0 truncate text-label">{quem}</span>
                </span>
                <span className="text-body-sm">
                  Procura <strong className="font-semibold">{v.titulo}</strong>
                  {outras > 0 && <span className="text-ink-muted"> e mais {outras === 1 ? "1 vaga" : `${outras} vagas`}</span>}
                </span>
                <span className="mt-auto flex items-center justify-between gap-2 text-body-sm text-ink-muted">
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <MapPin aria-hidden className="size-4 shrink-0 text-terra-text" />
                    <span className="truncate">{formatarLugar(v.bairro, v.cidade)}</span>
                  </span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 text-ink" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
