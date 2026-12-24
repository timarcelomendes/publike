"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "@/components/link";
import { Fragment, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

// Quantos por página, pelo tamanho da tela: 4 no celular, até 12 no computador grande
// (sempre linhas cheias: 2 colunas no tablet, 3 no computador).
const TAMANHOS: [string, number][] = [
  ["(min-width: 1280px)", 12],
  ["(min-width: 1024px)", 9],
  ["(min-width: 640px)", 6],
];
const NO_CELULAR = 4;

function usePorPagina() {
  return useSyncExternalStore(
    (avisar) => {
      const mqs = TAMANHOS.map(([q]) => window.matchMedia(q));
      for (const mq of mqs) mq.addEventListener("change", avisar);
      return () => {
        for (const mq of mqs) mq.removeEventListener("change", avisar);
      };
    },
    () => TAMANHOS.find(([q]) => window.matchMedia(q).matches)?.[1] ?? NO_CELULAR,
    () => 12,
  );
}

/**
 * Os cartões da busca, em páginas (4 no celular, até 12 no computador). Até 26/11/2026, com o mapa na tela, só os que
 * estavam na parte do mapa à mostra; agora é o mapa que acompanha a lista (VisaoExplorar), e a lista é a busca inteira.
 */
export function ListaPaginada({
  itens,
  cartoes,
  depois,
  entre,
  pergunta,
  className,
  maisHref,
}: {
  itens: { id: string }[];
  /** os cartões, na mesma ordem dos itens (podem vir só os primeiros: o resto, pelo maisHref) */
  cartoes: ReactNode[];
  /** o endereço com todos os cartões (quando vieram só os primeiros) */
  maisHref?: string;
  /** o que vem no fim da lista (avisos), na última página */
  depois?: ReactNode;
  /**
   * o que entra uma vez no meio da primeira página, depois do 3º cartão (o cartão "Do Publike"): de ponta a
   * ponta da grade, que é densa, fica logo embaixo da primeira linha cheia e não toma o lugar de um anúncio
   */
  entre?: ReactNode;
  /** a pergunta da primeira visita, depois dos dois primeiros (04/12/2026: antes, numa janela por cima) */
  pergunta?: ReactNode;
  className: string;
}) {
  const porPagina = usePorPagina();
  const topo = useRef<HTMLDivElement>(null);
  // a página volta para a primeira quando o tamanho da página muda (a chave é o tamanho)
  const [pagina, setPagina] = useState({ porPagina, n: 1 });
  const atual = pagina.porPagina === porPagina ? pagina.n : 1;

  const carregados = cartoes.length;
  const total = itens.length;
  // só os que têm o cartão na página; os outros, pelo "Ver os outros"
  const visiveis = itens.map((it, i) => ({ ...it, i })).filter((it) => it.i < carregados);
  const faltam = total - visiveis.length;
  const paginas = Math.max(1, Math.ceil(visiveis.length / porPagina));
  const n = Math.min(atual, paginas);
  const desta = visiveis.slice((n - 1) * porPagina, n * porPagina);

  function ir(p: number) {
    setPagina({ porPagina, n: p });
    topo.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  return (
    <div ref={topo} className="flex scroll-mt-24 flex-col gap-4">
      {desta.length > 0 && (
        <div className={className}>
          {desta.map((it, i) => (
            <Fragment key={it.id}>
              {/* no servidor vão 12 (ele não sabe o tamanho da tela): o CSS já esconde os que a tela não mostra, e o
                  celular abre com os 4 dele, sem a página encolher depois (17/11/2026: era o pulo da home no celular) */}
              <div className={`contents ${escondidoNaTela(i)}`}>{cartoes[it.i]}</div>
              {n === 1 && pergunta && i === Math.min(desta.length, 2) - 1 && pergunta}
              {n === 1 && entre && i === Math.min(desta.length, 3) - 1 && entre}
            </Fragment>
          ))}
          {n === paginas && faltam === 0 && depois}
        </div>
      )}
      {n === paginas && faltam > 0 && maisHref && (
        <p className="flex justify-center">
          <Link
            href={maisHref}
            scroll={false}
            className="inline-flex min-h-11 items-center justify-center rounded-pill border border-line-strong bg-surface-200 px-5 text-label text-ink hover:bg-surface-300"
          >
            Ver {faltam === 1 ? "o outro anúncio" : `os outros ${faltam} anúncios`}
          </Link>
        </p>
      )}
      {paginas > 1 && (
        <nav
          aria-label="Páginas da busca"
          data-pode-olhar
          className="flex flex-wrap items-center justify-center gap-2 pt-2"
        >
          <button
            type="button"
            onClick={() => ir(n - 1)}
            disabled={n === 1}
            className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-pill border border-line-strong bg-surface-200 px-3 text-label text-ink hover:bg-surface-300 disabled:opacity-40"
          >
            <ChevronLeft aria-hidden className="size-4" />
            <span className="max-sm:sr-only">Anterior</span>
          </button>
          {numeros(n, paginas).map((p, i) =>
            p === null ? (
              <span key={`r${i}`} className="px-1 text-ink-muted">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => ir(p)}
                aria-current={p === n ? "page" : undefined}
                aria-label={`Página ${p}`}
                className={`inline-flex size-10 items-center justify-center rounded-pill text-label tabular-nums ${
                  p === n
                    ? "bg-ink text-surface-100"
                    : "border border-line-strong bg-surface-200 text-ink hover:bg-surface-300"
                }`}
              >
                {p}
              </button>
            ),
          )}
          <button
            type="button"
            onClick={() => ir(n + 1)}
            disabled={n === paginas}
            className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-pill border border-line-strong bg-surface-200 px-3 text-label text-ink hover:bg-surface-300 disabled:opacity-40"
          >
            <span className="max-sm:sr-only">Próxima</span>
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </nav>
      )}
    </div>
  );
}

/**
 * Os cartões que a tela não mostra numa página: a mesma regra do usePorPagina (4 no celular, 6 no tablet, 9 no
 * computador e 12 no grande), em CSS, para valer já no HTML do servidor.
 */
function escondidoNaTela(i: number) {
  return [i >= NO_CELULAR && "max-sm:hidden", i >= 6 && "sm:max-lg:hidden", i >= 9 && "lg:max-xl:hidden"]
    .filter(Boolean)
    .join(" ");
}

/** 1 … 4 5 6 … 10: a primeira, a última e as vizinhas da atual. */
function numeros(atual: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const meio = [atual - 1, atual, atual + 1].filter((p) => p > 1 && p < total);
  const lista: (number | null)[] = [1];
  if (meio[0] > 2) lista.push(null);
  lista.push(...meio);
  if (meio[meio.length - 1] < total - 1) lista.push(null);
  lista.push(total);
  return lista;
}
