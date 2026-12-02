"use client";

import { ChevronDown, ChevronUp, Funnel } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { COOKIE_FILTROS_DA_MESA } from "@/lib/filtros-da-mesa";

const UM_ANO = 365 * 24 * 3600;

function lembrar(abertos: boolean) {
  try {
    document.cookie = abertos
      ? `${COOKIE_FILTROS_DA_MESA}=abertos; max-age=${UM_ANO}; path=/; samesite=lax`
      : `${COOKIE_FILTROS_DA_MESA}=; max-age=0; path=/; samesite=lax`;
  } catch {
    // navegador que não guarda cookie: abre e fecha só nesta visita
  }
}

/**
 * O quadro dos filtros da tela Candidatos (lib/filtros-da-mesa.ts). Fechado, uma linha: "Mostrar filtros", a frase do
 * que está na tela e "Limpar filtros" (no celular, a frase em cima). Aberto, as linhas dos filtros embaixo; o botão
 * vira "Ocultar filtros" no mesmo lugar. Aberto ou fechado fica lembrado neste aparelho, e o servidor já desenha no
 * lembrado (`abertos`): nada muda de lugar depois de abrir a página.
 */
export function FiltrosQueAbrem({
  abertos,
  frase,
  limpar,
  children,
  className = "",
}: {
  abertos: boolean;
  frase: ReactNode;
  /** "Limpar filtros", quando algum está ligado */
  limpar?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [aberto, setAberto] = useState(abertos);
  const id = useId();
  return (
    <section
      aria-label="Filtros dos candidatos"
      className={`rounded-lg border border-line bg-surface-200 shadow-card ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-3.5 py-3 sm:px-5">
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls={id}
          onClick={() => {
            setAberto(!aberto);
            lembrar(!aberto);
          }}
          className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-line-strong pr-3 pl-3.5 text-label text-ink transition-colors hover:bg-surface-300 [&_svg]:size-[1.125rem] [&_svg]:shrink-0 ${
            aberto ? "bg-surface-300" : "bg-surface-200"
          }`}
        >
          <Funnel aria-hidden />
          {aberto ? "Ocultar filtros" : "Mostrar filtros"}
          {aberto ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
        </button>
        <p className="order-first basis-full text-body text-ink sm:order-none sm:min-w-0 sm:flex-1 sm:basis-80">
          {frase}
        </p>
        {limpar}
      </div>
      <div id={id} hidden={!aberto} className="border-t border-line px-3.5 pt-3.5 pb-4 sm:px-5 sm:pt-4 sm:pb-5">
        {children}
      </div>
    </section>
  );
}
