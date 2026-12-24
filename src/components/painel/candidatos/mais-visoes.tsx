"use client";

import { Check, ChevronDown } from "lucide-react";
import Link from "@/components/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type OutraVisao = {
  href: string;
  nome: string;
  icone: ReactNode;
  ativa: boolean;
  /** a visão que fica lembrada (o cookie da tela); sem ela, é só um link (a lista com detalhes) */
  lembrar?: { cookie: string; visao: string };
};

/**
 * "Mais visões" de Candidatos (claude/plano-painel-simples-e-completo.md): à vista, só a Lista e o Quadro; as outras
 * (O que fazer agora, Mapa, Agenda e a lista com detalhes) ficam nesta lista que abre, sem cadeado (o que é dos planos
 * se apresenta quando abre). Aberta uma delas, o botão mostra o nome dela, aceso.
 */
export function MaisVisoes({ visoes }: { visoes: OutraVisao[] }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const id = useId();
  const caminho = usePathname();
  const busca = useSearchParams()?.toString();
  // trocou de página ou de visão: fecha (sem efeito, durante a renderização)
  const endereco = `${caminho}?${busca}`;
  const [deQual, setDeQual] = useState(endereco);
  if (deQual !== endereco) {
    setDeQual(endereco);
    setAberto(false);
  }
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const atual = visoes.find((v) => v.ativa) ?? null;
  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((a) => !a)}
        className={`relative inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-pill px-3 text-label whitespace-nowrap sm:min-h-9 [&_svg]:size-4 [&_svg]:shrink-0 ${
          atual ? "bg-ink text-surface-100 shadow-card" : "text-ink-muted hover:bg-surface-100/60 hover:text-ink"
        }`}
      >
        {atual ? (
          <>
            {atual.icone}
            {atual.nome}
          </>
        ) : (
          "Mais visões"
        )}
        <ChevronDown aria-hidden className={`transition-transform ${aberto ? "rotate-180" : ""}`} />
      </button>
      {aberto && (
        <ul
          id={id}
          className="absolute top-full right-0 z-30 mt-1.5 flex w-64 max-w-[calc(100vw-2rem)] flex-col gap-0.5 rounded-md border border-line-strong bg-surface-200 p-1.5 shadow-raised sm:right-auto sm:left-0"
        >
          {visoes.map((v) => (
            <li key={v.href}>
              <Link
                href={v.href}
                scroll={false}
                aria-current={v.ativa ? "page" : undefined}
                onClick={() => {
                  if (v.lembrar)
                    document.cookie = `${v.lembrar.cookie}=${v.lembrar.visao}; path=/; max-age=31536000; samesite=lax`;
                  setAberto(false);
                }}
                className="flex min-h-11 items-center gap-2.5 rounded-md px-3 text-label text-ink hover:bg-surface-300 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-muted"
              >
                {v.icone}
                <span className="flex-1">{v.nome}</span>
                {v.ativa && <Check aria-hidden />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
