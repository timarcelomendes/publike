import { ChevronRight, MessageCircleQuestion } from "lucide-react";
import Link from "@/components/link";
import { AREA_GERAL } from "@/lib/comunidade";
import { funcaoDaVaga, funcaoNaFrase } from "@/lib/desafio";
import { perguntasRespondidas } from "@/lib/servidor/comunidade-dados";

/**
 * "Dúvidas de quem é de cozinha" na página da vaga (quadro "Comunidade Publike: telas", tela "Na página da vaga"): até 3
 * perguntas respondidas da área da vaga (pelo título, como o Desafio) e, sem elas, as gerais. Sem nenhuma, nada.
 */
export async function DuvidasNaVaga({ titulo, className = "" }: { titulo: string; className?: string }) {
  const area = funcaoDaVaga(titulo);
  const lista = await perguntasRespondidas(area ?? AREA_GERAL, 3);
  if (!lista.length) return null;
  const daArea = Boolean(area && lista.some((p) => p.area === area));
  return (
    <section aria-labelledby="duvidas-da-area" className={`flex flex-col gap-3 ${className}`}>
      <h2 id="duvidas-da-area" className="text-h2">
        {daArea && area ? `Dúvidas de quem é de ${funcaoNaFrase(area)}` : "Dúvidas de quem procura trabalho"}
      </h2>
      <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface-200">
        {lista.map((p) => (
          <li key={p.id}>
            <Link
              href={`/comunidade/${p.id}`}
              className="flex min-h-13 items-center gap-3 px-4 py-3 text-label transition-colors hover:bg-surface-300"
            >
              <MessageCircleQuestion aria-hidden className="size-5 shrink-0 text-terra-text" />
              <span className="flex-1">{p.texto}</span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href={daArea && area ? `/comunidade?area=${area}` : "/comunidade"}
        className="self-start text-label text-terra-text underline-offset-2 hover:underline"
      >
        Ver todas na comunidade
      </Link>
    </section>
  );
}
