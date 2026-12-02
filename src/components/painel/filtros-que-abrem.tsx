"use client";

import { ChevronDown, ChevronUp, Funnel, Lightbulb } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { COOKIE_FILTROS_DA_MESA } from "@/lib/filtros-da-mesa";

const UM_ANO = 365 * 24 * 3600;

function lembrar(valor: "abertos" | "fechados") {
  try {
    document.cookie = `${COOKIE_FILTROS_DA_MESA}=${valor}; max-age=${UM_ANO}; path=/; samesite=lax`;
  } catch {
    // navegador que não guarda cookie: abre e fecha só nesta visita
  }
}

/**
 * O quadro dos filtros da tela Candidatos (lib/filtros-da-mesa.ts). Fechado, uma linha: "Mostrar filtros", a frase do
 * que está na tela e "Limpar filtros" (no celular, a frase em cima). Aberto, as linhas dos filtros embaixo; o botão
 * vira "Ocultar filtros" no mesmo lugar. Aberto ou fechado fica lembrado neste aparelho, e o servidor já desenha no
 * lembrado (`abertos`): nada muda de lugar depois de abrir a página. Para quem nunca abriu, a `dica` embaixo da
 * linha diz que os filtros estão ali; abrir ou tocar em "Entendi" tira de vez.
 */
export function FiltrosQueAbrem({
  abertos,
  frase,
  limpar,
  dica,
  children,
  className = "",
}: {
  abertos: boolean;
  frase: ReactNode;
  /** "Limpar filtros", quando algum está ligado */
  limpar?: ReactNode;
  /** a dica de primeira vez (o servidor só manda para quem ainda não conhece os filtros) */
  dica?: { titulo: string; texto: string } | null;
  children: ReactNode;
  className?: string;
}) {
  const [aberto, setAberto] = useState(abertos);
  const [comDica, setComDica] = useState(Boolean(dica));
  const id = useId();
  return (
    <section
      aria-label="Filtros dos candidatos"
      className={`overflow-hidden rounded-lg border border-line bg-surface-200 shadow-card ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-3.5 py-3 sm:px-5">
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls={id}
          onClick={() => {
            setAberto(!aberto);
            setComDica(false);
            lembrar(aberto ? "fechados" : "abertos");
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
      {dica && comDica && !aberto && (
        <div
          role="note"
          className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-surface-300/70 px-3.5 py-2.5 sm:px-5"
        >
          <p className="flex min-w-0 flex-1 basis-64 items-start gap-2 text-body-sm text-ink">
            <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-terra-text" />
            <span>
              <strong className="font-semibold">{dica.titulo}</strong> {dica.texto}
            </span>
          </p>
          <button
            type="button"
            onClick={() => {
              setComDica(false);
              lembrar("fechados");
            }}
            className="inline-flex min-h-10 shrink-0 items-center rounded-md border border-line-strong bg-surface-200 px-3.5 text-label text-ink hover:bg-surface-300"
          >
            Entendi
          </button>
        </div>
      )}
      <div id={id} hidden={!aberto} className="border-t border-line px-3.5 pt-3.5 pb-4 sm:px-5 sm:pt-4 sm:pb-5">
        {children}
      </div>
    </section>
  );
}
