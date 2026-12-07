"use client";

import { ArrowRight, Check, ChevronDown, ChevronLeft, Pointer, Star, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as EventoPonteiro,
  type ReactNode,
} from "react";
import { acertosGuardados, chaveDasCartas, type CartaDoDesafio } from "@/lib/desafio-cartas";
import { useFecharDesafio } from "./topar";

// O jogo de cartas do Desafio (07/12/2026, Marcelo: "jogo de cartas para o desafio, usando a lógica do descobrir"; e
// depois: "não está com estilo de cartas" e "criar um movimento com aqueles movimentos de mãos que indicam que podem
// mover/virar a carta e já ver o resultado"). Um baralho: as cartas de trás mostram o verso amarelo; a de cima, a
// atitude. A mão balança a carta até a pessoa mexer. Arrastar para a direita (faria) ou para a esquerda (não faria), ou
// os botões e as setas: a carta vira e mostra na hora se acertou e por quê; tocar nela (ou em "Próxima carta") a tira da
// mesa. No fim, quantas acertou. As escolhas ficam neste aparelho: quem volta vê o resultado.

const LIMIAR = 90;
/** avisa as outras partes da página (o visto nas áreas) quando a pessoa termina as cartas */
const EVENTO = "publike-cartas";
function ouvirCartas(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  return () => window.removeEventListener(EVENTO, avisar);
}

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
  if (acertos * 2 > total) return { titulo: "Quase lá", frase: "Reveja as cartas para acertar todas na próxima." };
  return { titulo: "Dá para melhorar", frase: "Reveja as cartas: é assim que um recrutador pensa." };
}

const CANTO = "rounded-[22px]";
const MOLDURA = "pointer-events-none absolute inset-2 rounded-[16px] border";

function Carimbo({ texto, classe, visivel }: { texto: string; classe: string; visivel: number }) {
  return (
    <span
      aria-hidden
      style={{ opacity: Math.min(1, Math.max(0, visivel)) }}
      className={`pointer-events-none absolute top-6 z-10 rounded-md border-4 bg-surface-200 px-2.5 py-0.5 font-display text-h3 font-extrabold tracking-wide uppercase ${classe}`}
    >
      {texto}
    </span>
  );
}

/** O número e a estrela no canto, como nas cartas de baralho. */
function Indice({ n, embaixo = false }: { n: number; embaixo?: boolean }) {
  return (
    <span
      aria-hidden
      className={`absolute flex flex-col items-center font-display text-[18px] leading-none font-extrabold text-terra-text ${
        embaixo ? "right-4 bottom-3.5 rotate-180" : "top-3.5 left-4"
      }`}
    >
      {n}
      <Star className="mt-0.5 size-3 fill-current" />
    </span>
  );
}

/** O verso: o amarelo do cartaz, com listras e a estrela no meio (as cartas de trás do baralho). */
function Verso() {
  return (
    <div className={`absolute inset-0 overflow-hidden ${CANTO} border-2 border-on-ipe bg-ipe shadow-card`}>
      <div
        className={`${MOLDURA} border-2 border-on-ipe/70`}
        style={{ backgroundImage: "repeating-linear-gradient(45deg, rgb(31 26 20 / 0.09) 0 6px, transparent 6px 14px)" }}
      />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex size-14 items-center justify-center rounded-pill bg-on-ipe text-ipe">
          <Star className="size-7 fill-current" />
        </span>
      </span>
    </div>
  );
}

export function JogoDeCartas({
  situacaoId,
  cartas,
  situacao,
  children,
}: {
  situacaoId: string;
  cartas: CartaDoDesafio[];
  /** a situação para ler antes (o 1º passo): com ela, as cartas só aparecem depois do "Ver as cartas" */
  situacao?: ReactNode;
  /** o que vem depois do resultado (a resposta falada, valendo a dourada) */
  children?: ReactNode;
}) {
  const guardado = useSyncExternalStore(ouvirCartas, () => lerGuardadas(situacaoId), () => null);
  const fechar = useFecharDesafio();
  const [escolhas, setEscolhas] = useState<boolean[]>([]);
  /** a escolha da carta de cima: com ela, a carta está virada, mostrando se acertou */
  const [escolha, setEscolha] = useState<boolean | null>(null);
  const [arrasto, setArrasto] = useState({ x: 0, ativo: false });
  /** a carta saindo da mesa, para o lado (true: direita) */
  const [saindo, setSaindo] = useState<boolean | null>(null);
  /** a pessoa já mexeu: a mão some */
  const [mexeu, setMexeu] = useState(false);
  /** o 1º passo: lendo a situação */
  const [lendo, setLendo] = useState(Boolean(situacao));
  const inicio = useRef<number | null>(null);
  /** o arrasto vai para a tela uma vez por quadro (no celular, o dedo manda muitos eventos por quadro) */
  const ultimoX = useRef(0);
  const quadro = useRef<number | null>(null);
  const resultado = useRef<HTMLElement>(null);

  // jogou agora: as escolhas desta vez; senão, as que o aparelho guardou
  const final =
    escolhas.length === cartas.length ? escolhas : escolhas.length === 0 ? escolhasValidas(guardado, cartas.length) : null;
  const indice = escolhas.length;
  const atual = cartas[indice];
  const virada = escolha !== null;
  const acertou = virada && atual ? escolha === atual.faria : false;

  const decidir = useCallback(
    (faria: boolean) => {
      if (final || saindo !== null || escolha !== null || !atual) return;
      setMexeu(true);
      setEscolha(faria);
      setArrasto({ x: 0, ativo: false });
    },
    [final, saindo, escolha, atual],
  );

  /** tira a carta virada da mesa (para o lado escolhido, ou para onde a pessoa arrastou) */
  const proxima = useCallback(
    (lado?: boolean) => {
      if (escolha === null || saindo !== null) return;
      setSaindo(lado ?? escolha);
      const novas = [...escolhas, escolha];
      window.setTimeout(() => {
        if (novas.length === cartas.length) {
          try {
            window.localStorage.setItem(chaveDasCartas(situacaoId), JSON.stringify(novas));
            window.dispatchEvent(new Event(EVENTO));
          } catch {
            // sem o aparelho guardar, o resultado vale só nesta visita
          }
        }
        setEscolhas(novas);
        setEscolha(null);
        setSaindo(null);
        setArrasto({ x: 0, ativo: false });
      }, 260);
    },
    [escolha, saindo, escolhas, cartas.length, situacaoId],
  );

  // as setas do teclado, enquanto tem carta na mesa
  useEffect(() => {
    if (final) return;
    function tecla(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement | null;
      if (alvo && ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName)) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      if (escolha !== null) proxima(e.key === "ArrowRight");
      else decidir(e.key === "ArrowRight");
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [decidir, proxima, escolha, final]);

  // acabou agora: o resultado sobe para a tela
  const acabouAgora = escolhas.length === cartas.length;
  useEffect(() => {
    if (acabouAgora) resultado.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [acabouAgora]);

  function apertar(e: EventoPonteiro<HTMLDivElement>) {
    if (saindo !== null) return;
    inicio.current = e.clientX;
    ultimoX.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    setMexeu(true);
    setArrasto({ x: 0, ativo: true });
  }
  function mover(e: EventoPonteiro<HTMLDivElement>) {
    if (inicio.current === null) return;
    ultimoX.current = e.clientX - inicio.current;
    if (quadro.current !== null) return;
    quadro.current = window.requestAnimationFrame(() => {
      quadro.current = null;
      if (inicio.current !== null) setArrasto({ x: ultimoX.current, ativo: true });
    });
  }
  function soltar() {
    if (inicio.current === null) return;
    inicio.current = null;
    if (quadro.current !== null) {
      window.cancelAnimationFrame(quadro.current);
      quadro.current = null;
    }
    const x = ultimoX.current;
    if (virada) {
      // virada: arrastar para qualquer lado ou só tocar tira a carta
      if (Math.abs(x) > LIMIAR) proxima(x > 0);
      else if (Math.abs(x) < 6) proxima();
      else setArrasto({ x: 0, ativo: false });
      return;
    }
    if (x > LIMIAR) decidir(true);
    else if (x < -LIMIAR) decidir(false);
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
          <Pontos cartas={cartas} escolhas={final} />
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-label text-terra-text [&::-webkit-details-marker]:hidden">
              Rever as cartas e o porquê
              <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <ul className="flex flex-col divide-y divide-line">
              {cartas.map((c, i) => {
                const certo = final[i] === c.faria;
                return (
                  <li key={c.texto} className="flex gap-3 py-3">
                    <span
                      className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-pill ${
                        certo ? "bg-cerrado text-on-cerrado" : "bg-terra text-on-terra"
                      }`}
                    >
                      {certo ? (
                        <Check aria-hidden className="size-4" strokeWidth={3} />
                      ) : (
                        <X aria-hidden className="size-4" strokeWidth={3} />
                      )}
                      <span className="sr-only">{certo ? "Você acertou:" : "Você errou:"}</span>
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-body font-semibold">{c.texto}</p>
                      <p className="text-body-sm text-ink-muted">
                        <span className={`font-semibold ${c.faria ? "text-cerrado-text" : "text-terra-text"}`}>
                          {c.faria ? "Faria." : "Não faria."}
                        </span>{" "}
                        {c.porque}
                        {!certo && ` Você marcou “${final[i] ? "faria" : "não faria"}”.`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </details>
        </section>
        {children}
      </>
    );
  }

  if (lendo) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        {situacao}
        <button
          type="button"
          onClick={() => setLendo(false)}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-pill bg-ink px-6 font-display text-h3 text-surface-100 shadow-card transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.99] motion-reduce:transition-none"
        >
          {escolhas.length ? "Voltar às cartas" : "Ver as cartas"}
          <ArrowRight aria-hidden className="size-5" />
        </button>
        <p className="text-center text-body-sm text-ink-muted">
          {cartas.length} atitudes. Para cada uma: você faria ou não?
        </p>
        {fechar && (
          <button
            type="button"
            onClick={fechar}
            className="min-h-11 self-center text-label text-ink-muted underline-offset-2 hover:text-ink hover:underline"
          >
            Desistir
          </button>
        )}
      </div>
    );
  }

  // a carta de cima: arrastando, voltando ao meio para virar ou saindo da mesa
  const x = saindo === true ? 560 : saindo === false ? -560 : arrasto.x;
  const transicao = arrasto.ativo && saindo === null ? "none" : "transform 260ms ease-out, opacity 260ms ease-out";
  const dica = !mexeu && indice === 0 && !virada;
  const atras = cartas.slice(indice + 1, indice + 3);

  return (
    <section aria-labelledby={`cartas-${situacaoId}`} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        {situacao && (
          <button
            type="button"
            onClick={() => setLendo(true)}
            aria-label="Voltar para a situação"
            className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-pill text-ink hover:bg-surface-300"
          >
            <ChevronLeft aria-hidden className="size-6" />
          </button>
        )}
        <h3 id={`cartas-${situacaoId}`} className="mr-auto font-display text-h3">
          Você faria isso?
        </h3>
        <Pontos cartas={cartas} escolhas={escolhas} atual={indice} />
      </div>

      <div className="relative mx-auto aspect-[5/7] h-[min(calc(100dvh-17rem),23rem)] min-h-64 max-w-full">
        {/* o baralho: as próximas, viradas para baixo */}
        {atras
          .map((c, i) => (
            <div
              key={c.texto}
              aria-hidden
              className="absolute inset-0"
              style={{ transform: i === 0 ? "translate(6px, 8px) rotate(3deg)" : "translate(-6px, 14px) rotate(-4deg)" }}
            >
              <Verso />
            </div>
          ))
          .reverse()}

        {/* a carta de cima; a entrada só "para trás" (backwards): depois dela, vale o transform do arrasto */}
        <div
          key={indice}
          role="group"
          aria-roledescription="carta"
          aria-label={
            virada
              ? `${acertou ? "Acertou" : "Não foi dessa vez"}. ${atual.faria ? "Um recrutador faria isso" : "Um recrutador não faria isso"}: ${atual.porque}`
              : `${atual.texto}. Você faria isso? Use os botões ou as setas: direita, faria; esquerda, não faria.`
          }
          onPointerDown={apertar}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          className="absolute inset-0 cursor-grab touch-pan-y animate-[desafio-abre_.25s_ease-out_backwards] active:cursor-grabbing motion-reduce:animate-none"
          style={{
            transform: `translateX(${x}px) rotate(${x / 18}deg)`,
            transition: transicao,
            willChange: arrasto.ativo ? "transform" : undefined,
            opacity: saindo !== null ? 0 : 1,
          }}
        >
          {!virada && (
            <>
              <Carimbo
                texto="Faria"
                classe="left-5 -rotate-12 border-cerrado text-cerrado-text"
                visivel={arrasto.x / LIMIAR}
              />
              <Carimbo
                texto="Não faria"
                classe="right-5 rotate-12 border-terra text-terra-text"
                visivel={-arrasto.x / LIMIAR}
              />
            </>
          )}
          {/* a mão balança a carta: dá para arrastar */}
          <div
            className={`absolute inset-0 ${
              dica ? "animate-[cartas-balanco_2.4s_ease-in-out_infinite] motion-reduce:animate-none" : ""
            }`}
            style={{ perspective: "1200px" }}
          >
            <div
              className="relative size-full transition-transform duration-500 ease-out motion-reduce:transition-none"
              style={{ transformStyle: "preserve-3d", transform: virada ? "rotateY(180deg)" : "none" }}
            >
              {/* a frente: a atitude */}
              <div
                className={`absolute inset-0 ${CANTO} border-2 border-ink bg-surface-200 shadow-card select-none`}
                style={{ backfaceVisibility: "hidden" }}
              >
                <div className={`${MOLDURA} border-line`} />
                <Indice n={indice + 1} />
                <Indice n={indice + 1} embaixo />
                <div className="relative flex h-full items-center justify-center px-7 text-center">
                  <p className="font-display text-[21px] leading-[1.2] font-bold text-ink sm:text-[23px]">{atual.texto}</p>
                </div>
              </div>
              {/* o verso que vira: se acertou e por quê */}
              <div
                className={`absolute inset-0 ${CANTO} border-2 border-ink shadow-card select-none ${
                  acertou ? "bg-cerrado text-on-cerrado" : "bg-terra text-on-terra"
                }`}
                style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
              >
                <div className={`${MOLDURA} border-current opacity-40`} />
                {virada && (
                  <div className="relative flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                    <span className="flex size-12 items-center justify-center rounded-pill bg-surface-200 text-ink">
                      {acertou ? (
                        <Check aria-hidden className="size-7" strokeWidth={3} />
                      ) : (
                        <X aria-hidden className="size-7" strokeWidth={3} />
                      )}
                    </span>
                    <p className="font-display text-h2">{acertou ? "Acertou!" : "Não foi dessa vez"}</p>
                    <p className="text-label">
                      {atual.faria ? "Um recrutador faria isso." : "Um recrutador não faria isso."}
                    </p>
                    <p className="text-body-sm">{atual.porque}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {dica && (
          <span aria-hidden className="pointer-events-none absolute bottom-12 left-1/2 z-20 -ml-6 motion-reduce:hidden">
            <span className="flex size-12 animate-[cartas-mao_2.4s_ease-in-out_infinite] items-center justify-center rounded-pill bg-ink text-surface-100 shadow-card">
              <Pointer className="size-6" />
            </span>
          </span>
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {virada ? `${acertou ? "Acertou" : "Não foi dessa vez"}. ${atual.porque}` : ""}
      </p>

      <div className="mx-auto w-full max-w-md pt-1">
        {virada ? (
          <button
            type="button"
            onClick={() => proxima()}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-pill bg-ink px-4 text-label text-surface-100 shadow-card transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-95 motion-reduce:transition-none"
          >
            {indice + 1 === cartas.length ? "Ver o resultado" : "Próxima carta"}
            <ArrowRight aria-hidden className="size-5" />
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3">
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
        )}
      </div>
      <p className="text-center text-body-sm text-ink-muted">
        {virada ? "Toque na carta ou arraste para tirar da mesa." : "Arraste a carta para o lado ou toque num botão."}
        {fechar && (
          <>
            {" "}
            <button
              type="button"
              onClick={fechar}
              className="inline-flex min-h-9 items-center text-label text-ink-muted underline underline-offset-2 hover:text-ink"
            >
              Desistir
            </button>
          </>
        )}
      </p>
    </section>
  );
}

/** As 5 bolinhas do placar: verde (acertou), terra (errou), a da vez com contorno. */
function Pontos({ cartas, escolhas, atual }: { cartas: CartaDoDesafio[]; escolhas: boolean[]; atual?: number }) {
  const acertos = escolhas.filter((f, i) => f === cartas[i].faria).length;
  return (
    <ol
      aria-label={`${escolhas.length} de ${cartas.length} cartas, ${acertos} ${acertos === 1 ? "acerto" : "acertos"}`}
      className="flex items-center gap-1.5"
    >
      {cartas.map((c, i) => {
        const feita = i < escolhas.length;
        const certo = feita && escolhas[i] === c.faria;
        return (
          <li
            key={c.texto}
            aria-hidden
            className={`size-3 rounded-pill ${
              feita
                ? certo
                  ? "bg-cerrado"
                  : "bg-terra"
                : i === atual
                  ? "border-2 border-ink"
                  : "bg-surface-300 ring-1 ring-line-strong/40"
            }`}
          />
        );
      })}
    </ol>
  );
}

/** O visto e os acertos na área (no seletor das áreas), para quem já jogou as cartas neste aparelho. */
export function AcertosNaArea({ situacaoId, gabarito, ativa }: { situacaoId: string; gabarito: boolean[]; ativa: boolean }) {
  const guardado = useSyncExternalStore(ouvirCartas, () => lerGuardadas(situacaoId), () => null);
  const acertos = acertosGuardados(gabarito, guardado);
  if (acertos === null) return null;
  return (
    <span className={`inline-flex items-center gap-0.5 tabular-nums ${ativa ? "" : "text-cerrado-text"}`}>
      <Check aria-hidden className="size-4" />
      {acertos}/{gabarito.length}
      <span className="sr-only">
        {" "}
        (já jogou: {acertos} de {gabarito.length})
      </span>
    </span>
  );
}
