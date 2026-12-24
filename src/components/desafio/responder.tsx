"use client";

import {
  Check,
  HeartHandshake,
  LoaderCircle,
  MessageCircle,
  Mic,
  PenLine,
  Puzzle,
  RotateCcw,
  ShieldCheck,
  Square,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { deixarEmpresasLerem, deixarUsarNasRedes } from "@/lib/acoes/desafio";
import {
  CRITERIOS_DESAFIO,
  ESCRITA_MAXIMA,
  ESCRITA_MINIMA,
  FALA_MAXIMA_SEGUNDOS,
  nomeDaReferencia,
  NOTA_PARA_O_STATUS,
  notaComVirgula,
  tempoNaFuncao,
  type DicaDaReferencia,
  type RespostaDoDesafio,
} from "@/lib/desafio";
import { comecarGravacao, ErroDaFala, podeGravarFala, relogio, type Gravacao } from "@/lib/gravar-fala";
import { Aviso } from "../ui/basicos";
import { Botao, BotaoLink } from "../ui/botao";
import { Duelo } from "./duelo";
import { Figurinha } from "./pecas";
import { PostarNoStatus } from "./postar-no-status";
import { useFecharDesafio } from "./topar";

// Responder a situação (versão clara): falando (até 2 minutos) ou escrevendo, uma tentativa só. A nota sai na hora,
// com o que foi bem e o que faltou, e a figurinha entra no álbum. Depois, o "Quem você contrataria?" (opcional).
// Mais confortável (06/12/2026, Marcelo: "precisa ser algo que o usuário sinta facilidade e conforto"): o que conta na
// nota antes de começar, duas escolhas grandes (falar como num áudio do WhatsApp ou escrever), ideias para começar a
// escrever, o recomeçar da gravação e, na nota, os quatro critérios em barras.

// o ícone de cada critério da nota (CRITERIOS_DESAFIO)
const ICONE_DO_CRITERIO: Record<string, LucideIcon> = {
  resolve: Puzzle,
  cuida: HeartHandshake,
  regras: ShieldCheck,
  clareza: MessageCircle,
};

// os critérios em poucas palavras, para caberem dois por linha no celular
const CRITERIO_CURTO: Record<string, string> = {
  resolve: "Resolver",
  cuida: "Cuidar das pessoas",
  regras: "Seguir as regras",
  clareza: "Explicar bem",
};

// os começos que a pessoa toca para não travar na caixa vazia
const COMECOS = ["Primeiro eu", "Depois eu", "Para a pessoa, eu diria:", "Se não resolver, eu"];

const nadaMuda = () => () => {};

// o rascunho da resposta escrita, neste aparelho (06/12/2026, Marcelo: "falta a opção desistir e outra opção salvar,
// continuar depois"). Só no navegador: sem ele (aba anônima, armazenamento bloqueado), o "Salvar" avisa que não deu.
type Rascunho = { texto: string; em: number };
const chaveDoRascunho = (situacaoId: string) => `publike_desafio_rascunho:${situacaoId}`;
function lerRascunho(situacaoId: string): Rascunho | null {
  try {
    const r = JSON.parse(window.localStorage.getItem(chaveDoRascunho(situacaoId)) ?? "null") as Rascunho | null;
    return r && typeof r.texto === "string" && r.texto.trim() ? r : null;
  } catch {
    return null;
  }
}
// quem mostra o rascunho fica sabendo quando ele muda (o "Salvar" sem sair da página)
const MUDOU_O_RASCUNHO = "publike-desafio-rascunho";
function acompanharRascunho(aviso: () => void) {
  window.addEventListener(MUDOU_O_RASCUNHO, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(MUDOU_O_RASCUNHO, aviso);
    window.removeEventListener("storage", aviso);
  };
}
function gravarRascunho(situacaoId: string, texto: string) {
  try {
    if (texto.trim()) window.localStorage.setItem(chaveDoRascunho(situacaoId), JSON.stringify({ texto, em: Date.now() }));
    else window.localStorage.removeItem(chaveDoRascunho(situacaoId));
    window.dispatchEvent(new Event(MUDOU_O_RASCUNHO));
    return true;
  } catch {
    return false;
  }
}

export type RespostaGuardada = {
  respostaId: string;
  nota: number;
  bem: string[];
  faltou: string;
  texto: string;
  /** os quatro critérios (0 a 2,5 cada), para as barras da nota */
  criterios?: Record<string, number>;
  empresasPodemVer: boolean;
  /** deixou usar a resposta, sem o nome, nas redes do Publike (fase 2) */
  podeNasRedes?: boolean;
  /** as dicas das Referências (fase 2) */
  dicas?: DicaDaReferencia[];
};

type Etapa = "escolher" | "gravando" | "escrevendo" | "enviando";

export function ResponderDesafio({
  situacao,
  podeFalar,
  resultadoEm,
  guardada,
  referencia = null,
  previa = false,
  sair = "/desafio",
  compacto = false,
  proxima = null,
}: {
  situacao: { id: string; titulo: string; numero: number };
  podeFalar: boolean;
  /** "domingo, às 18h"; null: treino (a situação não é a da semana: sem dourada nem duelo) */
  resultadoEm: string | null;
  guardada: RespostaGuardada | null;
  /** "Referência em cozinha" (fase 2): o voto vale o dobro e dá para deixar dicas */
  referencia?: string | null;
  /** a prévia da equipe: a nota de verdade, sem guardar (dá para responder de novo) */
  previa?: boolean;
  /**
   * para onde o "Desistir" e o "Salvar e continuar depois" levam; null: a pessoa já está na página do desafio (a
   * resposta começa de novo ali mesmo)
   */
  sair?: string | null;
  /** embaixo da carta extra: o falar e o escrever primeiro, e o que conta na nota numa frase (cabe na tela) */
  compacto?: boolean;
  /** no treino: a próxima situação da área que a pessoa ainda não jogou (o "Jogar a próxima") */
  proxima?: { id: string; titulo: string } | null;
}) {
  const gravaAqui = useSyncExternalStore(nadaMuda, podeGravarFala, () => false);
  const [etapa, setEtapa] = useState<Etapa>("escolher");
  const [resposta, setResposta] = useState<RespostaGuardada | null>(guardada);
  const [erro, setErro] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [desde, setDesde] = useState<number | null>(null);
  const [agora, setAgora] = useState(0);
  const gravacao = useRef<Gravacao | null>(null);
  const caixa = useRef<HTMLTextAreaElement>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const router = useRouter();
  // na página do desafio, o "Agora não" e o "Desistir" voltam para o convite ("Topar o desafio")
  const fechar = useFecharDesafio();
  // a nota que acabou de sair sobe na tela (a guardada aparece parada)
  const [agoraMesmo, setAgoraMesmo] = useState(false);
  // o rascunho salvo neste aparelho (o texto, lido uma vez; no servidor, nenhum)
  const [salvo, setSalvo] = useState(false);
  const rascunhoTexto = useSyncExternalStore(
    acompanharRascunho,
    () => lerRascunho(situacao.id)?.texto ?? null,
    () => null,
  );

  function escrever() {
    setErro(null);
    setSalvo(false);
    if (!texto && rascunhoTexto) setTexto(rascunhoTexto);
    setEtapa("escrevendo");
  }

  function salvarParaDepois() {
    if (!gravarRascunho(situacao.id, texto)) {
      setErro("Não deu para salvar neste aparelho. Copie o texto antes de sair.");
      return;
    }
    if (sair) {
      router.push(sair);
      return;
    }
    setTexto("");
    setEtapa("escolher");
    setSalvo(true);
  }

  /** Desistir: apaga o rascunho e volta para o desafio (nada foi enviado). */
  function desistirDeTudo() {
    gravacao.current?.cancelar();
    gravacao.current = null;
    gravarRascunho(situacao.id, "");
    setDesde(null);
    setTexto("");
    setErro(null);
    setSalvo(false);
    if (sair) router.push(sair);
    else if (fechar) fechar();
    else setEtapa("escolher");
  }

  /** O texto da resposta escrita (o rascunho que já existe acompanha o que a pessoa escreve). */
  function mudarTexto(v: string) {
    const t = v.slice(0, ESCRITA_MAXIMA);
    setTexto(t);
    if (rascunhoTexto && !previa) gravarRascunho(situacao.id, t);
  }

  /** Um começo tocado entra no fim do texto, numa linha nova, e o cursor fica logo depois. */
  function comecar(comeco: string) {
    const atual = texto.replace(/\s+$/, "");
    mudarTexto(`${atual}${atual ? "\n" : ""}${comeco} `);
    requestAnimationFrame(() => {
      const c = caixa.current;
      if (!c) return;
      c.focus();
      c.setSelectionRange(c.value.length, c.value.length);
    });
  }

  async function enviar(dados: FormData) {
    setEtapa("enviando");
    setErro(null);
    dados.set("situacao", situacao.id);
    if (previa) dados.set("previa", "1");
    let r: RespostaDoDesafio;
    try {
      const resp = await fetch("/api/desafio/resposta", { method: "POST", body: dados });
      if (resp.status === 413) throw new ErroDaFala("A gravação ficou grande demais. Fale em até 2 minutos.");
      r = (await resp.json()) as RespostaDoDesafio;
    } catch (e) {
      r = { ok: false, erro: e instanceof ErroDaFala ? e.message : "A internet caiu no meio do envio. Tente de novo." };
    }
    if (r.ok) {
      if (!previa) gravarRascunho(situacao.id, "");
      setAgoraMesmo(true);
      setResposta({
        respostaId: r.respostaId,
        nota: r.nota,
        criterios: r.criterios,
        bem: r.bem,
        faltou: r.faltou,
        texto: r.texto,
        empresasPodemVer: false,
      });
      return;
    }
    if (r.ja) {
      // respondeu em outra aba: a página mostra a nota guardada
      window.location.reload();
      return;
    }
    setErro(r.erro);
    setEtapa(dados.has("texto") ? "escrevendo" : "escolher");
  }

  async function terminar() {
    const g = gravacao.current;
    if (!g || desde === null) return;
    gravacao.current = null;
    const segundos = Math.round((Date.now() - desde) / 1000);
    setDesde(null);
    const audio = await g.terminar();
    if (segundos < 5) {
      setErro("A gravação ficou curta demais. Conte com calma o que você faria.");
      setEtapa("escolher");
      return;
    }
    const dados = new FormData();
    dados.set("audio", audio, audio.type.includes("mp4") ? "resposta.mp4" : "resposta.webm");
    dados.set("segundos", String(segundos));
    await enviar(dados);
  }

  useEffect(() => {
    if (desde === null) return;
    const t = setInterval(() => {
      const n = Date.now();
      setAgora(n);
      if ((n - desde) / 1000 >= FALA_MAXIMA_SEGUNDOS) void terminar();
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando começa ou para de gravar
  }, [desde]);

  // gravando ou escrevendo: o painel aparece inteiro na tela (o relógio e o "Terminar" à vista)
  useEffect(() => {
    if (etapa !== "gravando" && etapa !== "escrevendo") return;
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    raiz.current?.scrollIntoView({ block: "nearest", behavior: suave ? "smooth" : "auto" });
  }, [etapa]);

  // sair da página no meio da gravação desliga o microfone
  useEffect(() => () => gravacao.current?.cancelar(), []);

  async function falar() {
    setErro(null);
    try {
      gravacao.current = await comecarGravacao();
    } catch (e) {
      setErro(e instanceof ErroDaFala ? e.message : "Não deu para ligar o microfone. Escreva a sua resposta.");
      return;
    }
    const n = Date.now();
    setAgora(n);
    setDesde(n);
    setEtapa("gravando");
  }

  function desistir() {
    gravacao.current?.cancelar();
    gravacao.current = null;
    setDesde(null);
    setEtapa("escolher");
  }

  /** Recomeçar a gravação: o que foi falado até aqui não é enviado. */
  async function recomecar() {
    gravacao.current?.cancelar();
    gravacao.current = null;
    setDesde(null);
    await falar();
  }

  if (resposta)
    return (
      <NotaDaResposta
        situacao={situacao}
        resposta={resposta}
        resultadoEm={resultadoEm}
        referencia={referencia}
        proxima={proxima}
        animar={agoraMesmo}
        naPaginaDoDesafio={!sair}
        deNovo={
          previa
            ? () => {
                setResposta(null);
                setTexto("");
                setEtapa("escolher");
              }
            : null
        }
      />
    );

  const falaAqui = podeFalar && gravaAqui;
  return (
    <div ref={raiz} className="flex scroll-mt-20 flex-col gap-4">
      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {etapa === "escolher" && (
        <>
          {!compacto && (
            <div className="flex flex-col gap-3 rounded-lg bg-surface-200 p-4 shadow-card sm:p-5">
              <p className="text-label">O que conta na nota</p>
              <ul className="flex flex-wrap gap-2">
                {CRITERIOS_DESAFIO.map((c) => {
                  const Icone = ICONE_DO_CRITERIO[c.id];
                  return (
                    <li key={c.id} className="flex items-center gap-1.5 rounded-pill bg-surface-300 px-3 py-1.5 text-body-sm">
                      <Icone aria-hidden className="size-4 shrink-0 text-terra-text" />
                      {CRITERIO_CURTO[c.id] ?? c.nome}
                    </li>
                  );
                })}
              </ul>
              <p className="text-body-sm text-ink-muted">
                Gíria e sotaque não tiram ponto. Nota baixa não aparece para as empresas: elas só veem a dourada e, se você
                deixar, a sua resposta.
              </p>
            </div>
          )}

          <div role="group" aria-label="Como você quer responder?" className="grid gap-3 sm:grid-cols-2">
            {falaAqui && (
              <Escolha
                icone={Mic}
                titulo="Falar"
                texto="Como um áudio no WhatsApp, até 2 minutos."
                destaque={!rascunhoTexto}
                onClick={falar}
              />
            )}
            <Escolha
              icone={PenLine}
              titulo={rascunhoTexto ? "Continuar o que escrevi" : "Escrever"}
              texto={rascunhoTexto ? "O seu rascunho está guardado neste aparelho." : "Com calma. Dá para salvar e terminar depois."}
              destaque={!falaAqui || Boolean(rascunhoTexto)}
              onClick={escrever}
            />
          </div>
          {compacto && (
            <p className="text-body-sm text-ink-muted">
              Conta na nota: resolver, cuidar das pessoas, seguir as regras e explicar bem. Gíria e sotaque não tiram ponto.
            </p>
          )}
          {salvo && (
            <Aviso tipo="sucesso">Rascunho salvo neste aparelho. Volte quando quiser e toque em “Continuar o que escrevi”.</Aviso>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-body-sm text-ink-muted">
              {previa
                ? "Prévia: dá para responder quantas vezes quiser."
                : rascunhoTexto
                  ? "Uma tentativa só: envie quando estiver pronto."
                  : "Uma tentativa só. Conta o que você faria, não o jeito de falar."}
            </p>
            {(rascunhoTexto || sair || fechar) && (
              <Botao variante="fantasma" tamanho="sm" onClick={desistirDeTudo}>
                {rascunhoTexto ? "Desistir e apagar o rascunho" : "Agora não"}
              </Botao>
            )}
          </div>
        </>
      )}

      {etapa === "gravando" && desde !== null && (
        <div className="flex flex-col items-center gap-4 rounded-lg bg-surface-200 p-5 shadow-card sm:p-6">
          <div aria-hidden className="relative flex size-24 items-center justify-center">
            <span className="absolute inset-2 animate-ping rounded-pill bg-terra/25 motion-reduce:animate-none" />
            <span className="relative flex size-20 items-center justify-center rounded-pill bg-terra text-on-terra">
              <Mic className="size-9" />
            </span>
          </div>
          <p className="font-display text-[40px] leading-none font-extrabold tabular-nums" aria-live="off">
            {relogio((agora - desde) / 1000)}
          </p>
          <div
            role="progressbar"
            aria-label="Tempo da gravação"
            aria-valuemin={0}
            aria-valuemax={FALA_MAXIMA_SEGUNDOS}
            aria-valuenow={Math.round((agora - desde) / 1000)}
            className="h-2 w-full max-w-sm overflow-hidden rounded-pill bg-surface-300"
          >
            <div
              className="h-full rounded-pill bg-terra transition-[width] duration-200"
              style={{ width: `${Math.min(100, ((agora - desde) / 1000 / FALA_MAXIMA_SEGUNDOS) * 100)}%` }}
            />
          </div>
          <p className="max-w-sm text-center text-body-sm text-ink-muted">
            Fale do seu jeito: o que faria primeiro, com quem falaria e o que diria. Para sozinho em{" "}
            {relogio(FALA_MAXIMA_SEGUNDOS)}.
          </p>
          <div className="flex w-full max-w-md flex-col gap-2">
            <Botao variante="primario" onClick={() => void terminar()}>
              <Square aria-hidden className="size-4 fill-current" />
              Terminar e ver a nota
            </Botao>
            <div className="grid grid-cols-2 gap-2">
              <Botao variante="secundario" onClick={() => void recomecar()}>
                <RotateCcw aria-hidden className="size-4" />
                Recomeçar
              </Botao>
              <Botao variante="fantasma" onClick={desistir}>
                <X aria-hidden className="size-4" />
                Desistir
              </Botao>
            </div>
          </div>
        </div>
      )}

      {etapa === "escrevendo" && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const dados = new FormData();
            dados.set("texto", texto);
            void enviar(dados);
          }}
        >
          <label htmlFor={`resposta-${situacao.id}`} className="text-label">
            O que você faria?
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Ideias para começar">
            {COMECOS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => comecar(c)}
                className="min-h-9 rounded-pill border border-line-strong bg-surface-200 px-3 text-body-sm text-ink hover:bg-surface-300"
              >
                {c.endsWith(":") ? c : `${c}…`}
              </button>
            ))}
          </div>
          <textarea
            id={`resposta-${situacao.id}`}
            ref={caixa}
            value={texto}
            onChange={(e) => mudarTexto(e.target.value)}
            rows={6}
            placeholder="Toque numa ideia acima ou escreva do seu jeito."
            aria-describedby={`resposta-${situacao.id}-conta`}
            className="rounded-md border border-line-strong bg-surface-200 p-3 text-body focus:outline-2 focus:outline-focus"
          />
          <div id={`resposta-${situacao.id}-conta`} className="flex flex-col gap-1.5">
            {texto.trim().length < ESCRITA_MINIMA ? (
              <>
                <div aria-hidden className="h-1.5 overflow-hidden rounded-pill bg-surface-300">
                  <div
                    className="h-full rounded-pill bg-ipe transition-[width] duration-200"
                    style={{ width: `${(texto.trim().length / ESCRITA_MINIMA) * 100}%` }}
                  />
                </div>
                <span className="text-body-sm text-ink-muted tabular-nums">
                  Mais {ESCRITA_MINIMA - texto.trim().length} letras para poder enviar.
                </span>
              </>
            ) : (
              <span className="flex items-center gap-1.5 text-body-sm text-cerrado-text tabular-nums">
                <Check aria-hidden className="size-4" />
                Pronto para enviar · {texto.length} de {ESCRITA_MAXIMA} letras
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Botao type="submit" variante="primario" disabled={texto.trim().length < ESCRITA_MINIMA} className="sm:flex-1">
              Enviar e ver a nota
            </Botao>
            {!previa && (
              <Botao variante="secundario" onClick={salvarParaDepois} disabled={!texto.trim()}>
                Salvar e continuar depois
              </Botao>
            )}
            <Botao variante="fantasma" onClick={desistirDeTudo}>
              Desistir
            </Botao>
          </div>
        </form>
      )}

      {etapa === "enviando" && <Lendo />}
    </div>
  );
}

/** Uma das duas formas de responder: um botão grande, com o ícone e o que esperar. */
function Escolha({
  icone: Icone,
  titulo,
  texto,
  destaque,
  onClick,
}: {
  icone: LucideIcon;
  titulo: string;
  texto: string;
  destaque: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-20 items-center gap-4 rounded-lg border-2 bg-surface-200 p-4 text-left shadow-card transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
        destaque ? "border-terra" : "border-line-strong hover:border-ink"
      }`}
    >
      <span
        className={`flex size-12 shrink-0 items-center justify-center rounded-pill ${
          destaque ? "bg-terra text-on-terra" : "bg-surface-300 text-ink"
        }`}
      >
        <Icone aria-hidden className="size-6" />
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="font-display text-h3">{titulo}</span>
        <span className="text-body-sm text-ink-muted">{texto}</span>
      </span>
    </button>
  );
}

/** Enquanto a IA lê: o que ela está conferindo, um critério por vez. */
function Lendo() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % CRITERIOS_DESAFIO.length), 1400);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex items-center gap-4 rounded-lg bg-surface-200 p-6 shadow-card">
      <LoaderCircle aria-hidden className="size-8 shrink-0 animate-spin text-terra-text" />
      <div className="flex flex-col gap-0.5">
        <p role="status" className="text-body">
          A IA está lendo a sua resposta…
        </p>
        <p aria-hidden className="text-body-sm text-ink-muted">
          Conferindo: {CRITERIOS_DESAFIO[i].nome.toLowerCase()}
        </p>
      </div>
    </div>
  );
}

/** A nota que sobe de 0 até o valor (só na que acabou de sair; parada para quem pede menos movimento). */
function NotaQueSobe({ valor, animar }: { valor: number; animar: boolean }) {
  const [mostrada, setMostrada] = useState(() =>
    animar && typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : valor,
  );
  useEffect(() => {
    if (mostrada === valor) return;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (t: number) => {
      const p = Math.min(1, (t - inicio) / 900);
      setMostrada(p >= 1 ? valor : Math.round(valor * (1 - (1 - p) ** 3) * 10) / 10);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando a nota chega
  }, [valor]);
  return <>{notaComVirgula(mostrada)}</>;
}

function NotaDaResposta({
  situacao,
  resposta,
  resultadoEm,
  referencia,
  deNovo,
  naPaginaDoDesafio,
  animar = false,
  proxima = null,
}: {
  proxima?: { id: string; titulo: string } | null;
  situacao: { id: string; titulo: string; numero: number };
  resposta: RespostaGuardada;
  /** a nota acabou de sair: sobe na tela e as barras crescem */
  animar?: boolean;
  resultadoEm: string | null;
  referencia: string | null;
  /** na prévia da equipe: responder de novo (nada fica guardado) */
  deNovo: (() => void) | null;
  /** já na página do desafio: sem o "Agora não" (que levava para ela) */
  naPaginaDoDesafio: boolean;
}) {
  const [votar, setVotar] = useState(false);
  const nota = notaComVirgula(resposta.nota);
  const topo = useRef<HTMLDivElement>(null);
  // a nota que acabou de sair aparece no alto da tela
  useEffect(() => {
    if (!animar) return;
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    topo.current?.scrollIntoView({ block: "start", behavior: suave ? "smooth" : "auto" });
  }, [animar]);

  if (votar && resultadoEm) return <Duelo situacaoId={situacao.id} resultadoEm={resultadoEm} referencia={referencia} />;

  return (
    <div className="flex flex-col gap-5">
      <div ref={topo} className="flex scroll-mt-20 items-center gap-5 rounded-lg bg-surface-200 p-5 shadow-card sm:p-6">
        <div className="w-24 shrink-0 animate-[colar_.5s_ease-out_both] motion-reduce:animate-none">
          <Figurinha numero={situacao.numero} titulo={situacao.titulo} nota={nota} />
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-label text-ink-muted">Sua nota</p>
          <p className="font-display text-[56px] leading-none font-extrabold tabular-nums">
            <NotaQueSobe valor={resposta.nota} animar={animar} />
            <span className="text-h3 text-ink-muted">/10</span>
          </p>
          <p className="text-body-sm text-ink-muted">{deNovo ? "Prévia: não fica guardada." : "Foi para o seu álbum."}</p>
          {/* os pontos (migração 20280108120000): a nota × 10; a da semana em dobro */}
          {!deNovo && (
            <p className="text-label tabular-nums">
              +{Math.round(resposta.nota * 10) * (resultadoEm ? 2 : 1)} pontos{resultadoEm ? " (em dobro)" : ""}
            </p>
          )}
        </div>
      </div>

      {resposta.criterios && Object.keys(resposta.criterios).length > 0 && (
        <ul aria-label="A nota, critério por critério" className="flex flex-col gap-3 rounded-lg bg-surface-200 p-4 shadow-card sm:p-5">
          {CRITERIOS_DESAFIO.map((c, i) => {
            const v = Number(resposta.criterios?.[c.id] ?? 0);
            const Icone = ICONE_DO_CRITERIO[c.id];
            return (
              <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
                <span className="flex items-center gap-2 text-body-sm">
                  <Icone aria-hidden className="size-4 shrink-0 text-terra-text" />
                  {c.nome}
                </span>
                <span className="text-body-sm text-ink-muted tabular-nums">{notaComVirgula(v)} de 2,5</span>
                <span aria-hidden className="col-span-2 h-2 overflow-hidden rounded-pill bg-surface-300">
                  <span
                    className={`block h-full origin-left rounded-pill ${v >= 2 ? "bg-cerrado" : v >= 1 ? "bg-ipe" : "bg-terra"} ${
                      animar ? "animate-[desafio-barra_.7s_ease-out_both] motion-reduce:animate-none" : ""
                    }`}
                    style={{ width: `${(v / 2.5) * 100}%`, animationDelay: animar ? `${0.9 + i * 0.12}s` : undefined }}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-h3 text-cerrado-text">Mandou bem</h2>
        <ul className="flex flex-col gap-1.5">
          {resposta.bem.map((b) => (
            <li key={b} className="flex gap-2 text-body">
              <Check aria-hidden className="mt-1 size-4 shrink-0 text-cerrado-text" />
              {b}
            </li>
          ))}
        </ul>
      </section>

      {resposta.faltou && (
        <section className="flex flex-col gap-1">
          <h2 className="text-h3 text-terra-text">O que faltou</h2>
          <p className="text-body">{resposta.faltou}</p>
        </section>
      )}

      <details className="rounded-md bg-surface-300 p-4">
        <summary className="cursor-pointer text-label">Sua resposta</summary>
        <p className="mt-2 text-body-sm whitespace-pre-line text-ink-muted">{resposta.texto}</p>
      </details>

      {deNovo && (
        <div className="flex flex-col gap-2 rounded-md bg-surface-300 p-4">
          <p className="text-body-sm">
            É a nota que a IA daria de verdade, com a mesma referência. Na prévia, a resposta não vira figurinha, não entra
            nos duelos e não conta no resultado.
          </p>
          <Botao variante="primario" onClick={deNovo} className="self-start">
            Responder de novo
          </Botao>
        </div>
      )}

      {!deNovo && resposta.dicas && resposta.dicas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-h3">Dicas de quem é da área</h2>
          <ul className="flex flex-col gap-2">
            {resposta.dicas.map((d) => (
              <li key={d.criada_em + d.texto} className="flex flex-col gap-1 rounded-md bg-surface-200 p-4 shadow-card">
                <p className="text-body">“{d.texto}”</p>
                <p className="text-body-sm text-ink-muted">
                  {nomeDaReferencia(d.funcao)} · {tempoNaFuncao(d.meses)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!deNovo && (
        <>
        {resposta.nota >= NOTA_PARA_O_STATUS && (
          <PostarNoStatus
            respostaId={resposta.respostaId}
            texto={`Tirei ${nota} no Desafio Publike${resultadoEm ? " desta semana" : ""}. Topa também?`}
            variante="secundario"
          />
        )}

        <div className="flex flex-col divide-y divide-line rounded-md border border-line">
          <Permissao
            rotulo="Deixar as empresas lerem a minha resposta"
            ajuda="Aparece na sua ficha quando você se candidata. Sem marcar, as empresas não veem a sua nota nem a resposta: só a dourada, se você ganhar."
            inicial={resposta.empresasPodemVer}
            salvar={(v) => deixarEmpresasLerem(resposta.respostaId, v)}
          />
          <Permissao
            rotulo="Pode usar a minha resposta nas redes do Publike, sem o meu nome"
            ajuda="No post #QuemVocêContrataria. Só marque se você tem 18 anos ou mais."
            inicial={Boolean(resposta.podeNasRedes)}
            salvar={(v) => deixarUsarNasRedes(resposta.respostaId, v)}
          />
        </div>

        {resultadoEm ? (
          <>
            <p className="text-body-sm text-ink-muted">
              {resultadoEm.charAt(0).toUpperCase() + resultadoEm.slice(1)} sai o resultado: as melhores respostas ganham a
              figurinha dourada no currículo.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Botao variante="primario" onClick={() => setVotar(true)} className="sm:flex-1">
                Votar em quem você contrataria
              </Botao>
              {!naPaginaDoDesafio && (
                <BotaoLink href="/desafio" variante="fantasma">
                  Agora não
                </BotaoLink>
              )}
            </div>
          </>
        ) : (
          // o treino (11/12/2026): esta não disputa a dourada; a próxima situação está a um toque
          <div className="flex flex-col gap-2">
            <p className="text-body-sm text-ink-muted">
              Esta é de treino: vale a figurinha e a nota. A dourada é da situação da semana.
            </p>
            <BotaoLink
              href={proxima ? `/desafio/${proxima.id}` : "/desafio#para-treinar"}
              variante="primario"
              className="self-start"
            >
              {proxima ? `Jogar a próxima: ${proxima.titulo}` : "Ver os desafios da área"}
            </BotaoLink>
          </div>
        )}
        <p className="text-center text-body-sm">
          <Link href="/desafio/album" className="text-terra-text underline underline-offset-2">
            Ver o meu álbum
          </Link>
        </p>
        </>
      )}
    </div>
  );
}

/** Uma permissão da resposta (as empresas lerem, as redes do Publike), salva ao marcar. */
export function Permissao({
  rotulo,
  ajuda,
  inicial,
  salvar,
}: {
  rotulo: string;
  ajuda: string;
  inicial: boolean;
  salvar: (v: boolean) => Promise<{ ok: true; mensagem?: string } | { ok: false; erro: string }>;
}) {
  const [marcado, setMarcado] = useState(inicial);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();
  return (
    <label className="flex items-start gap-3 p-4">
      <input
        type="checkbox"
        checked={marcado}
        disabled={salvando}
        onChange={(e) => {
          const v = e.target.checked;
          setMarcado(v);
          iniciar(async () => {
            const r = await salvar(v);
            setAviso(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro });
            if (!r.ok) setMarcado(!v);
          });
        }}
        className="mt-1 size-5 shrink-0 accent-terra"
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-label">{rotulo}</span>
        <span className="text-body-sm text-ink-muted">{ajuda}</span>
        {aviso && (
          <span role="status" className={`text-body-sm ${aviso.ok ? "text-cerrado-text" : "text-danger"}`}>
            {aviso.texto}
          </span>
        )}
      </span>
    </label>
  );
}
