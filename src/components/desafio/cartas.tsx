"use client";

import { Check, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as EventoPonteiro,
  type ReactNode,
} from "react";
import { chaveDasCartas, type CartaDoDesafio } from "@/lib/desafio-cartas";

// O jogo de cartas do Desafio (07/12/2026, Marcelo: "jogo de cartas para o desafio, usando a lógica do descobrir").
// Como no Descobrir: arrastar para a direita (faria) ou para a esquerda (não faria), ou os botões e as setas do
// teclado. No fim, quantas a pessoa acertou e o porquê de cada carta; embaixo, a resposta falada, valendo a dourada.
// As escolhas ficam neste aparelho: quem volta vê o resultado.

const LIMIAR = 90;
const nadaMuda = () => () => {};

function lerGuardadas(situacaoId: string): string | null {
  try {
    return window.localStorage.getItem(chaveDasCartas(situacaoId));
  } catch {
    return null;
  }
}

function escolhasValidas(bruto: string | null, total: number): boolean[] | null {
  if (!bruto) return null;
  try {
    const v: unknown = JSON.parse(bruto);
    return Array.isArray(v) && v.length === total && v.every((x) => typeof x === "boolean") ? (v as boolean[]) : null;
  } catch {
    return null;
  }
}

/** O que a pessoa leva do resultado, pelo número de acertos. */
function comoFoi(acertos: number, total: number): { titulo: string; frase: string } {
  if (acertos === total) return { titulo: "Acertou todas", frase: "Um recrutador faria do mesmo jeito que você." };
  if (acertos === total - 1) return { titulo: "Mandou bem", frase: "Um recrutador concordaria com você em quase tudo." };
  if (acertos * 2 > total) return { titulo: "Quase lá", frase: "Veja embaixo o porquê de cada carta." };
  return { titulo: "Dá para melhorar", frase: "Veja embaixo o porquê de cada carta: é assim que um recrutador pensa." };
}

function Carimbo({ texto, classe, visivel }: { texto: string; classe: string; visivel: number }) {
  return (
    <span
      aria-hidden
      style={{ opacity: Math.min(1, Math.max(0, visivel)) }}
      className={`pointer-events-none absolute top-4 z-10 rounded-md border-4 bg-surface-200 px-2.5 py-0.5 font-display text-h3 font-extrabold tracking-wide uppercase ${classe}`}
    >
      {texto}
    </span>
  );
}

function Carta({ c }: { c: CartaDoDesafio }) {
  return (
    <div className="flex h-full items-center rounded-lg border-2 border-ink bg-surface-200 px-5 py-6 shadow-card select-none sm:px-7">
      <p className="font-display text-[22px] leading-[1.2] font-bold text-ink sm:text-[26px]">{c.texto}</p>
    </div>
  );
}

export function JogoDeCartas({
  situacaoId,
  cartas,
  children,
}: {
  situacaoId: string;
  cartas: CartaDoDesafio[];
  /** o que vem depois do resultado (a resposta falada, valendo a dourada) */
  children?: ReactNode;
}) {
  const guardado = useSyncExternalStore(nadaMuda, () => lerGuardadas(situacaoId), () => null);
  const [escolhas, setEscolhas] = useState<boolean[]>([]);
  const [arrasto, setArrasto] = useState({ x: 0, ativo: false });
  const [saindo, setSaindo] = useState<boolean | null>(null);
  const inicio = useRef<number | null>(null);
  const resultado = useRef<HTMLElement>(null);

  // jogou agora: as escolhas desta vez; senão, as que o aparelho guardou
  const final =
    escolhas.length === cartas.length ? escolhas : escolhas.length === 0 ? escolhasValidas(guardado, cartas.length) : null;
  const indice = escolhas.length;
  const atual = cartas[indice];
  const proxima = cartas[indice + 1];

  const decidir = useCallback(
    (faria: boolean) => {
      if (saindo !== null || final || !atual) return;
      setSaindo(faria);
      const novas = [...escolhas, faria];
      window.setTimeout(() => {
        if (novas.length === cartas.length) {
          try {
            window.localStorage.setItem(chaveDasCartas(situacaoId), JSON.stringify(novas));
          } catch {
            // sem o aparelho guardar, o resultado vale só nesta visita
          }
        }
        setEscolhas(novas);
        setSaindo(null);
        setArrasto({ x: 0, ativo: false });
      }, 240);
    },
    [saindo, final, atual, escolhas, cartas.length, situacaoId],
  );

  // as setas do teclado, enquanto tem carta na mesa
  useEffect(() => {
    if (final) return;
    function tecla(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement | null;
      if (alvo && ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName)) return;
      if (e.key === "ArrowRight") decidir(true);
      else if (e.key === "ArrowLeft") decidir(false);
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [decidir, final]);

  // acabou agora: o resultado sobe para a tela
  const acabouAgora = escolhas.length === cartas.length;
  useEffect(() => {
    if (acabouAgora) resultado.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [acabouAgora]);

  function apertar(e: EventoPonteiro<HTMLDivElement>) {
    if (saindo !== null) return;
    inicio.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrasto({ x: 0, ativo: true });
  }
  function mover(e: EventoPonteiro<HTMLDivElement>) {
    if (inicio.current === null) return;
    setArrasto({ x: e.clientX - inicio.current, ativo: true });
  }
  function soltar() {
    if (inicio.current === null) return;
    inicio.current = null;
    if (arrasto.x > LIMIAR) decidir(true);
    else if (arrasto.x < -LIMIAR) decidir(false);
    else setArrasto({ x: 0, ativo: false });
  }

  if (final) {
    const acertos = final.filter((f, i) => f === cartas[i].faria).length;
    const { titulo, frase } = comoFoi(acertos, cartas.length);
    return (
      <>
        <section
          ref={resultado}
          aria-labelledby={`cartas-${situacaoId}`}
          className={`flex scroll-mt-20 flex-col gap-4 rounded-lg bg-surface-200 p-4 shadow-card sm:p-6 ${
            acabouAgora ? "animate-[desafio-abre_.35s_ease-out_both] motion-reduce:animate-none" : ""
          }`}
        >
          <div className="flex items-center gap-4">
            <p className="shrink-0 font-display leading-none font-extrabold tabular-nums">
              <span className="text-[44px]">{acertos}</span>
              <span className="text-h3 text-ink-muted"> de {cartas.length}</span>
            </p>
            <div className="flex flex-col gap-0.5">
              <h3 id={`cartas-${situacaoId}`} className="font-display text-h3">
                {titulo}
                <span className="sr-only">
                  : {acertos} de {cartas.length} cartas
                </span>
              </h3>
              <p className="text-body-sm text-ink-muted">{frase}</p>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-label">O que um recrutador faria</p>
            <ul className="flex flex-col divide-y divide-line">
              {cartas.map((c, i) => {
                const acertou = final[i] === c.faria;
                return (
                  <li key={c.texto} className="flex gap-3 py-3">
                    <span
                      className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-pill ${
                        acertou ? "bg-cerrado text-on-cerrado" : "bg-terra text-on-terra"
                      }`}
                    >
                      {acertou ? (
                        <Check aria-hidden className="size-4" strokeWidth={3} />
                      ) : (
                        <X aria-hidden className="size-4" strokeWidth={3} />
                      )}
                      <span className="sr-only">{acertou ? "Você acertou:" : "Você errou:"}</span>
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-body font-semibold">{c.texto}</p>
                      <p className="text-body-sm text-ink-muted">
                        <span className={`font-semibold ${c.faria ? "text-cerrado-text" : "text-terra-text"}`}>
                          {c.faria ? "Faria." : "Não faria."}
                        </span>{" "}
                        {c.porque}
                        {!acertou && ` Você marcou “${final[i] ? "faria" : "não faria"}”.`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
        {children}
      </>
    );
  }

  // a carta de cima: arrastando ou saindo
  const x = saindo === true ? 520 : saindo === false ? -520 : arrasto.x;
  const transicao = arrasto.ativo && saindo === null ? "none" : "transform 240ms ease-out, opacity 240ms ease-out";

  return (
    <section aria-labelledby={`cartas-${situacaoId}`} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`cartas-${situacaoId}`} className="font-display text-h3">
          Você faria isso?
        </h3>
        <p className="text-body-sm text-ink-muted tabular-nums">
          {indice + 1} de {cartas.length}
        </p>
      </div>
      <div className="relative mx-auto h-52 w-full max-w-md sm:h-56" aria-live="polite">
        {proxima && (
          <div
            aria-hidden
            className="absolute inset-0 opacity-80"
            style={{ transform: `translateY(10px) scale(${0.95 + Math.min(Math.abs(arrasto.x), 140) / 3000})` }}
          >
            <Carta c={proxima} />
          </div>
        )}
        <div
          key={indice}
          role="group"
          aria-roledescription="carta"
          aria-label={`${atual.texto}. Você faria isso? Use os botões ou as setas: direita, faria; esquerda, não faria.`}
          onPointerDown={apertar}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
          style={{
            transform: `translateX(${x}px) rotate(${x / 20}deg)`,
            transition: transicao,
            opacity: saindo !== null ? 0 : 1,
          }}
        >
          <Carimbo texto="Faria" classe="left-4 -rotate-12 border-cerrado text-cerrado-text" visivel={arrasto.x / LIMIAR} />
          <Carimbo
            texto="Não faria"
            classe="right-4 rotate-12 border-terra text-terra-text"
            visivel={-arrasto.x / LIMIAR}
          />
          <Carta c={atual} />
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => decidir(false)}
          className="flex min-h-14 items-center justify-center gap-2 rounded-pill border-2 border-line-strong bg-surface-200 px-4 text-label text-ink shadow-card transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-95 motion-reduce:transition-none"
        >
          <X aria-hidden className="size-5" strokeWidth={2.5} />
          Não faria
        </button>
        <button
          type="button"
          onClick={() => decidir(true)}
          className="flex min-h-14 items-center justify-center gap-2 rounded-pill bg-ink px-4 text-label text-surface-100 shadow-card transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-95 motion-reduce:transition-none"
        >
          <Check aria-hidden className="size-5" strokeWidth={2.5} />
          Faria
        </button>
      </div>
      <p className="text-center text-body-sm text-ink-muted">Arraste a carta ou toque num botão.</p>
    </section>
  );
}
