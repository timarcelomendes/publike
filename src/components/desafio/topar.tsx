"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { linhasDoCartaz } from "@/lib/desafio";
import { chaveDasCartas } from "@/lib/desafio-cartas";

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

export function ToparDesafio({
  situacaoId,
  cartaz,
  titulo,
  area,
  prazo,
  respostas,
  abrir = false,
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
  children: ReactNode;
}) {
  const rascunho = useSyncExternalStore(nadaMuda, () => temRascunho(situacaoId), () => false);
  const [aberto, setAberto] = useState(abrir);
  const [tocou, setTocou] = useState(false);
  const conteudo = useRef<HTMLDivElement>(null);

  // depois do toque, o leitor de tela e o teclado vão para a situação
  useEffect(() => {
    if (tocou) conteudo.current?.focus({ preventScroll: true });
  }, [tocou]);

  if (aberto || rascunho) {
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
      className="relative overflow-hidden rounded-lg bg-ipe p-4 text-on-ipe shadow-card sm:grid sm:grid-cols-[minmax(0,1fr)_16rem] sm:items-end sm:gap-8 sm:p-7"
    >
      <div className="flex flex-col gap-2">
        <p className="text-label">{area} · 1 minuto</p>
        <h2
          id={`convite-${situacaoId}`}
          className="font-display text-[26px] leading-[0.98] font-extrabold tracking-[-0.02em] uppercase sm:text-[44px]"
        >
          <span className="sr-only">{titulo}: </span>
          {linhasDoCartaz(cartaz).map((l, i) => (
            <span key={i} aria-hidden className="block">
              {l}
            </span>
          ))}
          <span className="sr-only">{linhasDoCartaz(cartaz).join(" ")}</span>
        </h2>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:mt-0">
        {/* é um caminho de verdade, em ordem: os números mostram que é curto */}
        <ol className="flex flex-wrap justify-between gap-2 text-body-sm sm:flex-col sm:justify-start">
          {["Ler", "Escolher as cartas", "Ver se acertou"].map((passo, i) => (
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

        <button
          type="button"
          onClick={() => {
            setAberto(true);
            setTocou(true);
          }}
          className="flex min-h-14 w-full items-center justify-center rounded-pill bg-ink px-6 font-display text-h3 text-surface-100 transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.99] motion-reduce:transition-none"
        >
          Topar o desafio
        </button>

        {(prazo || respostas >= 3) && (
          <p className="text-body-sm">
            {[prazo, respostas >= 3 ? `${respostas} pessoas já responderam` : null].filter(Boolean).join(". ")}.
          </p>
        )}
      </div>
    </section>
  );
}
