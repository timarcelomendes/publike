"use client";

import { Briefcase, Layers, MessageSquareText, SlidersHorizontal, Wrench, X, type LucideIcon } from "lucide-react";
import { useLinkStatus } from "next/link";
import Link from "@/components/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { guardarOrdemDaLinha } from "@/lib/linha-do-tempo";
import { Botao } from "../../ui/botao";

export const EVENTO_FILTROS = "publike-filtros-linha";
/** O painel dos filtros abriu ou fechou: o ícone do celular (BuscaERecado) acompanha. */
const EVENTO_ESTADO_FILTROS = "publike-filtros-linha-estado";

// o painel está aberto agora (o ícone do celular pode aparecer na tela depois do painel)
let painelAberto = false;

/** O painel dos filtros já abriu sozinho uma vez neste aparelho (com filtro mudado): não abre de novo. */
const FILTROS_JA_ABRIRAM = "publike_filtros_ja_abriram";

/** Para o ícone dos filtros no celular: se o painel está aberto, e o aviso quando muda. */
export function assinarFiltrosDaLinha(avisar: () => void) {
  window.addEventListener(EVENTO_ESTADO_FILTROS, avisar);
  return () => window.removeEventListener(EVENTO_ESTADO_FILTROS, avisar);
}
export const filtrosDaLinhaAbertos = () => painelAberto;

type Aba = "tudo" | "vaga" | "servico" | "recado";

const ABAS: { valor: Aba; nome: string; icone: LucideIcon }[] = [
  { valor: "tudo", nome: "Tudo", icone: Layers },
  { valor: "vaga", nome: "Vagas", icone: Briefcase },
  { valor: "servico", nome: "Serviços", icone: Wrench },
  { valor: "recado", nome: "Posts", icone: MessageSquareText },
];

/**
 * As abas da linha do tempo, sublinhadas como as outras abas do site: cada uma mostra quantas
 * novidades chegaram (Tudo e Vagas, desde a última visita; Serviços e Posts, desde que a pessoa abriu a aba). Ficam
 * presas no alto ao rolar. À direita, Filtros (no celular, o ícone ao lado da busca); o painel dos filtros abre logo
 * embaixo, numa linha só que rola de lado. A linha abre em Vagas (a empresa, em Tudo, e sem a aba Serviços): a aba
 * escolhida não fica guardada.
 */
export function AbasDaLinha({
  aba,
  numeros,
  hrefs,
  mudados,
  abrirFiltros = false,
  textoDoRaio,
  filtros,
  ordem = null,
  novidades = null,
  nomes = {},
  esconder = [],
}: {
  /** outros nomes para as abas (a empresa: "Outras vagas") */
  nomes?: Partial<Record<Aba, string>>;
  /** as abas que não aparecem (a empresa: Serviços) */
  esconder?: Aba[];
  aba: Aba;
  numeros: Record<Aba, string | null>;
  hrefs: Record<Aba, string>;
  mudados: number;
  /** já abre o painel dos filtros (vem de "Informe seu CEP") */
  abrirFiltros?: boolean;
  textoDoRaio: string;
  /** os filtros da lista (FiltrosLista) e o "Limpar filtros" */
  filtros: ReactNode;
  /** Relevantes ou Recentes (OrdemDaLinha): fora do painel, sempre à vista logo acima da lista */
  ordem?: ReactNode;
  /** o aviso do que chegou em Posts e em Serviços (NovidadesDasAbas), logo embaixo das abas */
  novidades?: ReactNode;
}) {
  // a aba tocada fica marcada na hora (21/12/2026; Marcelo: "às vezes clico na aba e ela não muda"): a lista nova
  // vem do servidor e, no celular, demorava sem nenhum sinal, e parecia que o toque não tinha pegado. Quando a página
  // chega com a aba nova, vale a dela
  const [escolha, setEscolha] = useState<{ de: Aba; para: Aba } | null>(null);
  const mostrada = escolha && escolha.de === aba ? escolha.para : aba;
  // com filtro mudado, o painel abre sozinho só na primeira vez neste aparelho (para a pessoa ver o que está
  // valendo); depois fica fechado, e o número no botão Filtros avisa (03/11/2026). "Informe seu CEP" sempre abre.
  const [aberto, setAberto] = useState(abrirFiltros);
  const id = useId();
  useEffect(() => {
    if (mudados === 0 || abrirFiltros) return;
    try {
      if (localStorage.getItem(FILTROS_JA_ABRIRAM)) return;
      localStorage.setItem(FILTROS_JA_ABRIRAM, "1");
    } catch {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o localStorage só existe no navegador
    setAberto(true);
  }, [mudados, abrirFiltros]);
  useEffect(() => {
    const alternar = () => setAberto((a) => !a);
    window.addEventListener(EVENTO_FILTROS, alternar);
    return () => {
      window.removeEventListener(EVENTO_FILTROS, alternar);
      painelAberto = false;
      window.dispatchEvent(new Event(EVENTO_ESTADO_FILTROS));
    };
  }, []);
  useEffect(() => {
    painelAberto = aberto;
    window.dispatchEvent(new Event(EVENTO_ESTADO_FILTROS));
  }, [aberto]);

  // fechar pelo painel (o Fechar ou o Esc): o foco volta para o botão que abre os filtros
  function fechar() {
    setAberto(false);
    [...document.querySelectorAll<HTMLElement>("[data-abre-filtros]")]
      .find((b) => b.offsetParent !== null)
      ?.focus({ preventScroll: true });
  }

  // numa coluna estreita (no computador, a do meio da home tem 544px), os números das abas podem não caber
  // junto dos ícones: com muitos, as abas ficam só com o nome (a conta, em px, é por cima)
  const abas = ABAS.filter((a) => !esconder.includes(a.valor));
  const larguraDosNumeros =
    abas.reduce((soma, { valor }) => {
      const n = numeros[valor];
      return soma + (n ? 8 + Math.max(22, 14 + 8 * n.length) : 0);
    }, 0) + (mudados > 0 ? 26 : 0);
  const semIcone = larguraDosNumeros > 92;

  const botaoFiltros = (classe: string) => (
    <button
      type="button"
      aria-expanded={aberto}
      aria-controls={id}
      data-abre-filtros
      onClick={() => setAberto((a) => !a)}
      className={`min-h-[38px] shrink-0 items-center gap-1.5 rounded-pill whitespace-nowrap border px-3 text-label text-ink ${
        aberto ? "border-ink bg-surface-300" : "border-line-strong bg-surface-200 hover:bg-surface-300"
      } ${classe}`}
    >
      <SlidersHorizontal aria-hidden className="size-4" />
      Filtros
      {mudados > 0 ? (
        <span className="rounded-pill bg-ink px-1.5 text-caption text-surface-100">
          {mudados}
          <span className="sr-only"> {mudados === 1 ? "mudado" : "mudados"}</span>
        </span>
      ) : (
        // numa coluna estreita, só "Filtros" (o raio fica para o leitor de tela): não cabe junto das abas
        <span className="font-medium text-ink-muted @max-[720px]:sr-only">{textoDoRaio}</span>
      )}
    </button>
  );

  return (
    <>
      <div className="sticky top-16 z-30 -mx-4 bg-surface-100 px-4 sm:mx-0 sm:px-0">
        {/* @container: a largura da coluna decide o que cabe (sem espaço, saem o raio do Filtros e, com muitos
            números, os ícones das abas; se ainda faltar, as abas rolam de lado: o Filtros nunca sai da coluna) */}
        <nav aria-label="O que ver na linha do tempo" className="@container flex items-end border-b border-line">
          <div className="sem-barra -mb-px flex min-w-0 flex-1 items-end overflow-x-auto pb-px sm:gap-3 sm:@min-[600px]:gap-4 sm:@min-[760px]:gap-6">
            {/* o contorno do foco fica por dentro de cada aba: a faixa rola de lado e cortaria o de fora */}
            {abas.map(({ valor, nome, icone: Icone }) => {
              const atual = valor === mostrada;
              const n = numeros[valor];
              return (
                <Link
                  key={valor}
                  href={hrefs[valor]}
                  scroll={false}
                  aria-current={atual ? "page" : undefined}
                  onClick={() => setEscolha(valor === aba ? null : { de: aba, para: valor })}
                  className={`relative -mb-px flex flex-1 flex-col items-center gap-0.5 border-b-[3px] px-1 pt-2.5 pb-2 text-[13px] leading-4 font-semibold whitespace-nowrap transition-colors sm:flex-initial sm:flex-row sm:gap-2 sm:px-0.5 sm:pt-3 sm:pb-3 sm:text-[15px] sm:leading-5 focus-visible:-outline-offset-2 ${
                    atual ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink"
                  }`}
                >
                  <span className={`relative ${semIcone ? "sm:@max-[600px]:hidden" : ""}`}>
                    <Icone aria-hidden className="size-5 text-terra-text sm:size-[18px]" />
                    {n && (
                      // no celular, o número fica no canto do ícone
                      <span className="absolute -top-2 left-3.5 min-w-[18px] rounded-pill bg-terra-soft px-1.5 text-center text-[11px] leading-4 font-bold text-terra-text tabular-nums sm:hidden">
                        {n}
                      </span>
                    )}
                  </span>
                  <NomeDaAba nome={nomes[valor] ?? nome} />
                  {n && (
                    <span className="hidden min-w-[22px] rounded-pill bg-terra-soft px-[7px] py-0.5 text-center text-[12px] leading-4 font-bold text-terra-text tabular-nums sm:inline-block">
                      {n}
                    </span>
                  )}
                  {n && <span className="sr-only"> ({n === "1" ? "1 novidade" : `${n} novidades`})</span>}
                </Link>
              );
            })}
          </div>
          {botaoFiltros("mb-2 ml-3 hidden self-center sm:inline-flex")}
        </nav>
      </div>
      {/* no celular, o Filtros é o ícone ao lado da busca (BuscaERecado), que avisa por EVENTO_FILTROS */}
      {/* com o Fechar em cima (e o Esc): no celular, o ícone que abre fica lá no alto */}
      <div
        id={id}
        role="region"
        aria-label="Filtros da linha do tempo"
        onKeyDown={(e) => {
          if (e.key === "Escape") fechar();
        }}
        className={aberto ? "mt-3 rounded-lg border border-line bg-surface-200 p-3 shadow-card sm:p-4" : "hidden"}
      >
        <div className="-mt-1 mb-2 flex items-center justify-between gap-3">
          <p className="text-label text-ink">Filtros</p>
          <Botao variante="fantasma" tamanho="sm" onClick={fechar} className="-mr-2">
            <X aria-hidden />
            Fechar<span className="sr-only"> os filtros</span>
          </Botao>
        </div>
        {filtros}
      </div>
      {novidades}
      {ordem && <div className="mt-3">{ordem}</div>}
    </>
  );
}

/** O nome da aba, piscando enquanto a lista dela chega do servidor. */
function NomeDaAba({ nome }: { nome: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "animate-pulse" : undefined}>{nome}</span>;
}

/**
 * A ordem da linha do tempo, à vista (não dentro dos Filtros): Relevantes (para você: o currículo, perto de
 * casa, o que a pessoa segue e o que é novo), o padrão, ou Recentes. A escolha fica guardada.
 */
export function OrdemDaLinha({
  relevantes,
  ultimas,
  maisRelevantes,
}: {
  relevantes: boolean;
  ultimas: string;
  maisRelevantes: string;
}) {
  const opcao = (ativa: boolean) =>
    `inline-flex min-h-9 items-center rounded-pill px-3.5 text-label transition-colors ${
      ativa ? "bg-ink text-surface-100" : "text-ink-muted hover:text-ink"
    }`;
  return (
    <nav aria-label="Ordem da linha do tempo" className="flex items-center gap-2">
      <span className="text-body-sm text-ink-muted">Ordem:</span>
      <span className="inline-flex rounded-pill border border-line-strong bg-surface-200 p-0.5">
        <Link
          href={maisRelevantes}
          scroll={false}
          aria-current={relevantes ? "true" : undefined}
          onClick={() => guardarOrdemDaLinha("relevantes")}
          className={opcao(relevantes)}
        >
          Relevantes<span className="sr-only"> para você</span>
        </Link>
        <Link
          href={ultimas}
          scroll={false}
          aria-current={relevantes ? undefined : "true"}
          onClick={() => guardarOrdemDaLinha("ultimas")}
          className={opcao(!relevantes)}
        >
          Recentes
        </Link>
      </span>
    </nav>
  );
}
