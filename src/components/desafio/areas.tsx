"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { notaComVirgula, PALAVRAS_DAS_AREAS, SETORES_DESAFIO } from "@/lib/desafio";
import { AcertosNaArea } from "./cartas";

// A escolha da área do desafio, para quando forem muitas (07/12/2026, Marcelo: "se tiver 50, como fica?" e, sobre a
// proposta, "concordo"). Na tela, só 6 áreas, escolhidas para a pessoa: a do currículo, as que ela já começou e as com
// mais vagas na região. O resto fica em "Ver as áreas": a busca pelo nome ou pelo cargo ("estoquista" leva à
// logística) e as áreas por setor. No celular, a área aberta e o "Trocar", que abre a mesma busca em tela cheia.

export type AreaParaEscolher = {
  funcao: string;
  nome: string;
  href: string;
  ativa: boolean;
  nota?: number | null;
  id?: string;
  gabarito?: boolean[] | null;
  acertos?: number | null;
};

const NA_TELA = 6;

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Uma área: o nome e o que a pessoa já fez (a nota, os acertos nas cartas ou "Jogar"). */
function BlocoDaArea({ a, aoEscolher }: { a: AreaParaEscolher; aoEscolher?: () => void }) {
  return (
    <Link
      href={a.href}
      scroll={false}
      onClick={aoEscolher}
      aria-current={a.ativa ? "page" : undefined}
      className={`flex min-h-14 flex-col justify-center rounded-md border px-3 py-1.5 transition-colors ${
        a.ativa ? "border-ink bg-ink text-surface-100" : "border-line-strong bg-surface-200 text-ink hover:bg-surface-300"
      }`}
    >
      <span className="truncate text-label">{a.nome}</span>
      <span className={`text-body-sm ${a.ativa ? "text-surface-100/80" : "text-ink-muted"}`}>
        {a.nota != null ? (
          <span className={`inline-flex items-center gap-0.5 tabular-nums ${a.ativa ? "" : "text-cerrado-text"}`}>
            <Check aria-hidden className="size-4" />
            Nota {notaComVirgula(a.nota)}
          </span>
        ) : a.id && a.gabarito ? (
          <AcertosNaArea
            situacaoId={a.id}
            gabarito={a.gabarito}
            ativa={a.ativa}
            doAlbum={a.acertos}
            vazio={a.ativa ? "Aberta agora" : "Jogar"}
          />
        ) : a.ativa ? (
          "Aberta agora"
        ) : (
          "Jogar"
        )}
      </span>
    </Link>
  );
}

function Grade({ areas, aoEscolher }: { areas: AreaParaEscolher[]; aoEscolher?: () => void }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {areas.map((a) => (
        <li key={a.funcao}>
          <BlocoDaArea a={a} aoEscolher={aoEscolher} />
        </li>
      ))}
    </ul>
  );
}

/**
 * As áreas, já na ordem da pessoa (quem chama ordena: a do currículo, as começadas, as com mais vagas). Até 7, todas à
 * vista; mais que isso, 6 e o "Ver as áreas".
 */
export function EscolherArea({ areas }: { areas: AreaParaEscolher[] }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const ativa = areas.find((a) => a.ativa) ?? areas[0];
  const feitas = areas.filter((a) => a.nota != null || a.acertos != null).length;
  const todasNaTela = areas.length <= NA_TELA + 1;
  // as 6 da tela, sempre com a aberta
  const naTela = useMemo(() => {
    if (todasNaTela) return areas;
    const primeiras = areas.slice(0, NA_TELA);
    return primeiras.some((a) => a.ativa) ? primeiras : [...primeiras.slice(0, NA_TELA - 1), ativa];
  }, [areas, ativa, todasNaTela]);

  const achadas = useMemo(() => {
    const q = semAcento(busca);
    if (q.length < 2) return null;
    return areas.filter((a) => {
      const setor = SETORES_DESAFIO.find((s) => s.areas.includes(a.funcao))?.nome ?? "";
      return [a.nome, setor, ...(PALAVRAS_DAS_AREAS[a.funcao] ?? [])].some((t) => semAcento(t).includes(q));
    });
  }, [areas, busca]);

  const porSetor = useMemo(() => {
    const grupos = SETORES_DESAFIO.map((s) => ({
      nome: s.nome,
      areas: areas.filter((a) => s.areas.includes(a.funcao)),
    })).filter((g) => g.areas.length);
    const soltas = areas.filter((a) => !SETORES_DESAFIO.some((s) => s.areas.includes(a.funcao)));
    return soltas.length ? [...grupos, { nome: "Outras áreas", areas: soltas }] : grupos;
  }, [areas]);

  // aberta: a página embaixo não rola, o Esc fecha e o cursor vai para a busca
  useEffect(() => {
    if (!aberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    window.addEventListener("keydown", tecla);
    campo.current?.focus();
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const fechar = () => {
    setAberto(false);
    setBusca("");
  };

  if (areas.length < 2) return null;
  return (
    <nav aria-label="Áreas do desafio" className="flex flex-col gap-2">
      {/* no computador: as da tela e o "Ver as áreas" */}
      <div className="hidden flex-col gap-2 sm:flex">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-label text-ink-muted">
            {todasNaTela ? `${areas.length} áreas nesta semana` : "Para você"} · {feitas}{" "}
            {feitas === 1 ? "feita" : "feitas"}
          </p>
          {!todasNaTela && (
            <button
              type="button"
              onClick={() => setAberto(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-line-strong px-3.5 text-label text-ink hover:bg-surface-300"
            >
              <Search aria-hidden className="size-4" />
              Ver as {areas.length} áreas
            </button>
          )}
        </div>
        <Grade areas={naTela} />
      </div>

      {/* no celular: a área aberta e o "Trocar" */}
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="flex min-h-14 items-center gap-3 rounded-lg bg-surface-200 px-4 text-left shadow-card sm:hidden"
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-body-sm text-ink-muted">
            Área · {feitas} de {areas.length} {areas.length === 1 ? "feita" : "feitas"}
          </span>
          <span className="truncate font-display text-h3">{ativa.nome}</span>
        </span>
        <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-pill border border-line-strong px-3 py-1.5 text-label">
          Trocar
          <ChevronDown aria-hidden className="size-4" />
        </span>
      </button>

      {aberto && (
        <div className="fixed inset-0 z-[60] flex sm:items-center sm:justify-center sm:bg-ink/40 sm:p-6" onClick={fechar}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="escolher-area"
            onClick={(e) => e.stopPropagation()}
            className="flex w-full flex-col bg-surface-100 animate-[desafio-abre_.25s_ease-out_both] motion-reduce:animate-none sm:max-h-[85dvh] sm:max-w-2xl sm:rounded-lg sm:shadow-raised"
          >
            <div className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
              <h2 id="escolher-area" className="font-display text-h3">
                Escolha a área
              </h2>
              <button
                type="button"
                onClick={fechar}
                className="flex min-h-11 shrink-0 items-center gap-1 rounded-pill px-3 text-label text-ink hover:bg-surface-300"
              >
                Fechar
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <div className="shrink-0 px-4 pt-4">
              <label className="flex min-h-12 items-center gap-2 rounded-pill border border-line-strong bg-surface-200 px-4 focus-within:outline-2 focus-within:outline-ink">
                <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
                <span className="sr-only">Buscar a área</span>
                <input
                  ref={campo}
                  type="search"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Digite: estoque, cozinha, caixa…"
                  className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-muted"
                />
              </label>
            </div>
            <div className="flex-1 overflow-y-auto px-4 pt-3 pb-6">
              {achadas ? (
                achadas.length ? (
                  <Grade areas={achadas} aoEscolher={fechar} />
                ) : (
                  <p className="rounded-md bg-surface-200 p-4 text-body-sm text-ink-muted">
                    Nenhuma área com “{busca.trim()}” nesta semana. Toda segunda entram situações novas: sugira a sua área
                    no fim da página.
                  </p>
                )
              ) : (
                <div className="flex flex-col gap-5">
                  {!todasNaTela && (
                    <section className="flex flex-col gap-2">
                      <h3 className="text-label text-ink-muted">Para você</h3>
                      <Grade areas={naTela} aoEscolher={fechar} />
                    </section>
                  )}
                  {porSetor.map((g) => (
                    <section key={g.nome} className="flex flex-col gap-2">
                      <h3 className="text-label text-ink-muted">{g.nome}</h3>
                      <Grade areas={g.areas} aoEscolher={fechar} />
                    </section>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
