"use client";

import { Check, Star, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { linhasDoCartaz, notaComVirgula } from "@/lib/desafio";
import { acertosGuardados, chaveDasCartas } from "@/lib/desafio-cartas";

// O convite antes da situação (06/12/2026, Marcelo: "deixe a tela do desafio mais atrativa e interativa, precisa ser
// algo que o usuário sinta facilidade e conforto"). Primeiro o cartaz da semana, grande, com os três passos e o
// "Topar o desafio"; a situação e o responder só abrem no toque. Quem já tem rascunho neste aparelho (ou veio do
// "Responder" do Início, com `topar=1`) entra direto; quem já jogou as cartas também (vê o resultado).

/** Fecha o desafio de volta para o convite (o "Agora não" de dentro da resposta, na página do desafio). */
const FecharDesafio = createContext<(() => void) | null>(null);
export const useFecharDesafio = () => useContext(FecharDesafio);

const nadaMuda = () => () => {};
function temRascunho(situacaoId: string) {
  try {
    return Boolean(
      window.localStorage.getItem(`publike_desafio_rascunho:${situacaoId}`) ||
        window.localStorage.getItem(chaveDasCartas(situacaoId)),
    );
  } catch {
    return false;
  }
}

function cartasGuardadas(situacaoId: string) {
  try {
    return window.localStorage.getItem(chaveDasCartas(situacaoId));
  } catch {
    return null;
  }
}

export function ToparDesafio({
  situacaoId,
  cartaz,
  titulo,
  area,
  prazo,
  respostas,
  abrir = false,
  telaCheia = false,
  gabarito = null,
  acertosNoAlbum = null,
  nota = null,
  children,
}: {
  situacaoId: string;
  cartaz: string;
  titulo: string;
  /** "Atendimento e caixa" */
  area: string;
  /** "Respostas até domingo, 13/12, às 18h" */
  prazo: string | null;
  /** quantas pessoas já responderam (só aparece a partir de 3) */
  respostas: number;
  /** já entra aberto (veio do Início, com `topar=1`) */
  abrir?: boolean;
  /**
   * o jogo de cartas (07/12/2026, Marcelo: "clicar em alguma coisa assim, iniciar [...] e fazer ali o joguinho das
   * cartas, mas na mesma tela, sem scroll", também no computador): abre por cima da página, em passos
   */
  telaCheia?: boolean;
  /** o gabarito das cartas (para dizer quantas a pessoa acertou, se já jogou) */
  gabarito?: boolean[] | null;
  /** os acertos que estão no álbum (jogou em outro aparelho também): valem mais que os do aparelho */
  acertosNoAlbum?: number | null;
  /** a nota da resposta com as palavras, se a pessoa já respondeu */
  nota?: number | null;
  children: ReactNode;
}) {
  const rascunho = useSyncExternalStore(nadaMuda, () => temRascunho(situacaoId), () => false);
  const jogadas = useSyncExternalStore(nadaMuda, () => cartasGuardadas(situacaoId), () => null);
  const acertos = acertosNoAlbum ?? (gabarito ? acertosGuardados(gabarito, jogadas) : null);
  // já jogou ou já respondeu nesta semana: o convite diz, e o botão leva ao resultado
  const jaFez = acertos !== null || nota !== null;
  const [aberto, setAberto] = useState(abrir);
  const [tocou, setTocou] = useState(false);
  const conteudo = useRef<HTMLDivElement>(null);

  // depois do toque, o leitor de tela e o teclado vão para a situação
  useEffect(() => {
    if (tocou) conteudo.current?.focus({ preventScroll: true });
  }, [tocou]);

  // a tela cheia trava a rolagem da página embaixo
  useEffect(() => {
    if (!(telaCheia && aberto)) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [telaCheia, aberto]);

  if (telaCheia && aberto) {
    return (
      <FecharDesafio.Provider
        value={() => {
          setAberto(false);
          setTocou(false);
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Desafio: ${titulo}`}
          className="fixed inset-0 z-[60] flex flex-col bg-surface-100 animate-[desafio-abre_.3s_ease-out_both] motion-reduce:animate-none"
        >
          <div className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
            <p className="truncate text-label">
              {area} · {titulo}
            </p>
            <button
              type="button"
              onClick={() => {
                setAberto(false);
                setTocou(false);
              }}
              className="flex min-h-11 shrink-0 items-center gap-1 rounded-pill px-3 text-label text-ink hover:bg-surface-300"
            >
              Fechar
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <div ref={conteudo} tabIndex={-1} className="flex-1 overflow-y-auto outline-none">
            <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col px-4 py-4 sm:py-6">{children}</div>
          </div>
        </div>
      </FecharDesafio.Provider>
    );
  }

  if (!telaCheia && (aberto || rascunho)) {
    return (
      <FecharDesafio.Provider
        value={() => {
          setAberto(false);
          setTocou(false);
        }}
      >
        <div
          ref={conteudo}
          tabIndex={-1}
          className={`outline-none ${tocou ? "animate-[desafio-abre_.35s_ease-out_both] motion-reduce:animate-none" : ""}`}
        >
          {children}
        </div>
      </FecharDesafio.Provider>
    );
  }

  return (
    <section
      aria-labelledby={`convite-${situacaoId}`}
      className="flex flex-col gap-4 sm:grid sm:grid-cols-[minmax(0,1fr)_16rem] sm:items-center sm:gap-10"
    >
      {/* a pergunta como uma carta do baralho (07/12/2026, Marcelo: "dá pra deixar mais legal, como um cartão essa
          pergunta?"): a carta amarela da pergunta em cima das cartas brancas das respostas, como num jogo de cartas */}
      <div className="relative mx-2 mt-1 mb-2 sm:mx-4 sm:my-3">
        <div
          aria-hidden
          className="absolute inset-0 translate-x-2.5 translate-y-1.5 rotate-[4deg] rounded-[22px] border-2 border-ink bg-surface-200 shadow-card sm:rotate-[1.5deg]"
        />
        <div
          aria-hidden
          className="absolute inset-0 -translate-x-1.5 translate-y-2.5 -rotate-3 rounded-[22px] border-2 border-ink bg-surface-200 shadow-card sm:-rotate-1"
        />
        <div className="relative -rotate-1 rounded-[22px] border-2 border-ink bg-ipe px-5 pt-4 pb-7 sm:-rotate-[0.5deg] text-on-ipe shadow-card sm:px-8 sm:pt-6 sm:pb-10">
          <div aria-hidden className="pointer-events-none absolute inset-2 rounded-[16px] border border-on-ipe/30" />
          <p className="relative flex items-center justify-between gap-3 text-label">
            <span className="flex items-center gap-1.5">
              <Star aria-hidden className="size-3.5 fill-current" />
              {area}
            </span>
            <span>3 minutos</span>
          </p>
          <h2
            id={`convite-${situacaoId}`}
            className="relative mt-3 font-display text-[24px] leading-[0.98] font-extrabold tracking-[-0.02em] uppercase sm:mt-5 sm:text-[44px]"
          >
            <span className="sr-only">{titulo}: </span>
            {linhasDoCartaz(cartaz).map((l, i) => (
              <span key={i} aria-hidden className="block">
                {l}
              </span>
            ))}
            <span className="sr-only">{linhasDoCartaz(cartaz).join(" ")}</span>
          </h2>
          {/* o canto de baixo: a carta da pergunta */}
          <span
            aria-hidden
            className="absolute right-4 bottom-2 font-display text-[20px] leading-none font-extrabold sm:right-6 sm:bottom-3"
          >
            ?
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {/* é um caminho de verdade, em ordem: os números mostram que é curto */}
        <ol className="hidden flex-wrap justify-between gap-2 text-body-sm sm:flex sm:flex-col sm:justify-start">
          {["Ler", "Escolher as cartas", "Ver se acertou", "Carta extra, valendo a dourada"].map((passo, i) => (
            <li key={passo} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="flex size-6 shrink-0 items-center justify-center rounded-pill bg-ink text-label text-surface-100"
              >
                {i + 1}
              </span>
              {passo}
            </li>
          ))}
        </ol>

        {jaFez && (
          <p className="flex items-center gap-2 rounded-md bg-surface-200 px-3 py-2 text-label text-ink shadow-card">
            <Check aria-hidden className="size-5 shrink-0 text-cerrado-text" strokeWidth={3} />
            <span>
              Você já jogou esta semana
              {acertos !== null && gabarito ? `: ${acertos} de ${gabarito.length} nas cartas` : ""}
              {nota !== null ? `${acertos !== null ? " ·" : ":"} nota ${notaComVirgula(nota)} na carta extra` : ""}
            </span>
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            setAberto(true);
            setTocou(true);
          }}
          className="flex min-h-14 w-full items-center justify-center rounded-pill bg-ink px-6 font-display text-h3 text-surface-100 transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.99] motion-reduce:transition-none"
        >
          {telaCheia && (rascunho || jaFez) ? "Ver meu resultado" : "Topar o desafio"}
        </button>

        {(prazo || respostas >= 3) && (
          <p className="text-body-sm text-ink-muted">
            {[prazo, respostas >= 3 ? `${respostas} pessoas já responderam` : null].filter(Boolean).join(". ")}.
          </p>
        )}
      </div>
    </section>
  );
}
