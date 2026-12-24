import { ChevronRight, CircleCheck, type LucideIcon } from "lucide-react";
import Link from "@/components/link";
import { Avatar } from "@/components/ui/basicos";
import type { Cartao } from "./hoje";

// "Para fazer", o miolo do Hoje de quem contrata (claude/plano-painel-hoje-novo-design.md): o item mais urgente num
// cartão escuro (com "Agora" em amarelo, as pessoas e uma ação branca) e o resto numa lista, com a hora (ou o
// "quando") na frente de cada item, como uma agenda do dia e da semana. Cada item tem uma ação.

export type ItemAgora = Cartao & {
  /** a ação principal do dia (o primeiro item) */
  principal?: boolean;
  /** gente esperando a resposta ou o retorno: no Início, numa linha só (ParaFazerCurto) */
  grupo?: "retorno";
  /** quem espera (até 3 nomes): as iniciais no cartão escuro */
  pessoas?: string[];
};

export function Agora({ itens, vazio }: { itens: ItemAgora[]; vazio: string }) {
  const [primeiro, ...resto] = itens;
  return (
    <section aria-labelledby="agora-titulo" className="flex min-w-0 flex-col gap-3">
      <h2 id="agora-titulo" className="text-h2">
        Para fazer
      </h2>
      {!primeiro ? (
        <p className="flex items-center gap-2 rounded-lg border border-line bg-surface-200 px-4 py-4 text-body text-ink sm:px-6">
          <CircleCheck aria-hidden className="size-5 shrink-0 text-cerrado-text" />
          {vazio}
        </p>
      ) : (
        <>
          <article className="flex flex-col gap-4 rounded-lg bg-hero px-5 py-6 text-on-hero shadow-raised sm:p-7">
            <span className="self-start rounded-pill bg-ipe px-3 py-1.5 text-[13px] leading-4 font-bold text-on-ipe">
              {primeiro.quando ?? "Agora"}
            </span>
            <h3 className="font-display text-[25px] leading-[30px] font-bold tracking-[-0.4px] sm:text-[30px] sm:leading-9 sm:tracking-[-0.5px]">
              {primeiro.titulo}
            </h3>
            {primeiro.pessoas && primeiro.pessoas.length > 0 && (
              <span className="flex items-center gap-3">
                <span aria-hidden className="flex shrink-0">
                  {primeiro.pessoas.slice(0, 3).map((nome, i) => (
                    <Avatar
                      key={`${nome}-${i}`}
                      nome={nome}
                      tamanho={44}
                      className={`border-[3px] border-hero text-ink ${i > 0 ? "-ml-2" : ""}`}
                    />
                  ))}
                </span>
                <span className="text-body">{nomes(primeiro.pessoas)}</span>
              </span>
            )}
            {primeiro.texto && <p className="text-body-sm text-on-hero-muted sm:text-[15px] sm:leading-[22px]">{primeiro.texto}</p>}
            <Link
              href={primeiro.href}
              className="inline-flex min-h-12 items-center justify-center gap-2 self-stretch rounded-md bg-surface-200 px-5 text-label text-ink transition-opacity hover:opacity-90 sm:self-start"
            >
              {primeiro.acao}
              <ChevronRight aria-hidden className="size-[18px]" strokeWidth={2.25} />
            </Link>
          </article>

          {resto.length > 0 && (
            <ol className="overflow-hidden rounded-lg border border-line bg-surface-200 shadow-card">
              {resto.map((item, i) => (
                <li
                  key={`${item.titulo}-${i}`}
                  className={`flex flex-wrap items-center gap-x-4 gap-y-0.5 px-4 py-3.5 sm:flex-nowrap sm:px-5 sm:py-4 ${
                    i > 0 ? "border-t border-line" : ""
                  }`}
                >
                  <span
                    className={`basis-full font-display text-[15px] leading-5 font-bold sm:w-[100px] sm:shrink-0 sm:basis-auto sm:text-[17px] ${
                      item.tom === "bom" ? "text-cerrado-text" : "text-ink"
                    }`}
                  >
                    {item.quando ?? "Hoje"}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body font-semibold">{item.titulo}</span>
                    {item.texto && <span className="text-body-sm text-ink-muted">{item.texto}</span>}
                  </span>
                  <Link
                    href={item.href}
                    className="inline-flex shrink-0 items-center gap-0.5 text-label whitespace-nowrap text-terra-text sm:min-h-10 sm:rounded-md sm:border sm:border-line-strong sm:bg-surface-200 sm:px-3.5 sm:text-ink sm:hover:bg-surface-300"
                  >
                    {item.acao}
                    <ChevronRight aria-hidden className="size-4 sm:hidden" strokeWidth={2.25} />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

/** "Ana, Kauã e Larissa" */
function nomes(lista: string[]) {
  const n = lista.slice(0, 3);
  return n.length <= 1 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}`;
}

export type LinhaParaFazer = {
  titulo: string;
  /** onde, em poucas palavras ("Em 3 vagas"), ou a primeira frase da explicação do cartão do painel */
  detalhe?: string | null;
  /** o que aperta, em terra ("1 vaga já mostra “Responde devagar”") */
  alerta?: string | null;
  href: string;
  acao: string;
  /** o ícone e o tom do cartão do painel (sem ícone, a linha fica só com o texto) */
  icone?: LucideIcon;
  tom?: "urgente" | "bom" | "normal";
  /** quem está no item (até 3): as fotos ao lado do botão, no computador */
  pessoas?: { nome: string; foto?: string | null }[];
};

// o ícone de cada tarefa num quadrado de cantos redondos (as fotos das pessoas são redondas), no tom do cartão do
// painel: terra para o que aperta, verde para o que deu certo, neutro para o resto
const TOM_DO_ICONE = {
  urgente: "bg-terra-soft text-terra-text",
  bom: "bg-cerrado/15 text-cerrado-text",
  normal: "bg-surface-300 text-ink",
} as const;

/** A primeira frase da explicação do cartão do painel ("Pela vaga Atendente. Confirme…" → "Pela vaga Atendente."). */
export function primeiraFrase(texto: string | undefined) {
  if (!texto) return null;
  return texto.split(/(?<=[.!?])\s+/)[0]?.trim() || null;
}

/**
 * O "Para fazer" no alto do Início da empresa (04/12/2026, Marcelo: o Início "carregado demais"; depois, "está
 * pobre"): uma linha por tarefa, com o ícone no tom do cartão do painel, uma linha curta do porquê e, quando há
 * gente, as fotos de quem espera; o resto no painel.
 */
export function ParaFazerCurto({ linhas, mais }: { linhas: LinhaParaFazer[]; mais: number }) {
  if (!linhas.length) return null;
  const total = linhas.length + mais;
  return (
    <section aria-labelledby="para-fazer-curto" className="flex min-w-0 flex-col gap-2.5">
      <h2
        id="para-fazer-curto"
        className="flex items-center gap-2 font-display text-[18px] leading-6 font-bold sm:text-[20px] sm:leading-7"
      >
        Para fazer
        <span className="rounded-pill bg-terra-soft px-2 font-sans text-[13px] leading-6 font-bold text-terra-text tabular-nums">
          {total}
          <span className="sr-only">{total === 1 ? " tarefa" : " tarefas"}</span>
        </span>
      </h2>
      <ul className="overflow-hidden rounded-lg border border-line bg-surface-200 shadow-card">
        {linhas.map((l, i) => {
          const Icone = l.icone;
          return (
            <li
              key={`${l.titulo}-${i}`}
              className={`flex items-center gap-3 px-4 py-3 sm:gap-3.5 sm:px-5 sm:py-3.5 ${i > 0 ? "border-t border-line" : ""}`}
            >
              {Icone && (
                <span
                  aria-hidden
                  className={`grid size-10 shrink-0 place-items-center self-start rounded-[12px] sm:self-center ${
                    TOM_DO_ICONE[l.tom ?? "normal"]
                  }`}
                >
                  <Icone className="size-5" />
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-body leading-[22px] font-semibold text-ink">{l.titulo}</span>
                {(l.detalhe || l.alerta) && (
                  // o alerta ("Responde devagar") aparece inteiro; o porquê tirado do painel, em até 2 linhas (1 no
                  // computador)
                  <span
                    className={`text-body-sm text-ink-muted ${l.alerta ? "" : "line-clamp-2 sm:line-clamp-1"}`}
                  >
                    {l.detalhe}
                    {l.detalhe && l.alerta && " · "}
                    {l.alerta && <span className="font-semibold text-terra-text">{l.alerta}</span>}
                  </span>
                )}
              </span>
              {l.pessoas && l.pessoas.length > 0 && (
                <span aria-hidden className="hidden shrink-0 items-center md:flex">
                  {l.pessoas.slice(0, 3).map((p, j) => (
                    <Avatar
                      key={`${p.nome}-${j}`}
                      nome={p.nome}
                      foto={p.foto ?? null}
                      tamanho={32}
                      colorida
                      className={`ring-2 ring-surface-200 ${j > 0 ? "-ml-1" : ""}`}
                    />
                  ))}
                </span>
              )}
              <Link
                href={l.href}
                className={`inline-flex min-h-10 shrink-0 items-center rounded-md px-3.5 text-label whitespace-nowrap transition-colors ${
                  i === 0
                    ? "bg-ink text-surface-100 hover:opacity-90"
                    : "border border-line-strong bg-surface-200 text-ink hover:bg-surface-300"
                }`}
              >
                {l.acao}
              </Link>
            </li>
          );
        })}
        {mais > 0 && (
          <li className="border-t border-line">
            <Link
              href="/painel"
              className="flex min-h-11 items-center gap-1 px-4 text-label text-ink-muted transition-colors hover:bg-surface-300 hover:text-ink sm:px-5"
            >
              {mais === 1 ? "Mais 1 tarefa no painel" : `Mais ${mais} tarefas no painel`}
              <ChevronRight aria-hidden className="size-4" strokeWidth={2.25} />
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}
