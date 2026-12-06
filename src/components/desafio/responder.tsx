"use client";

import { Check, LoaderCircle, Mic, PenLine, Square, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { deixarEmpresasLerem, deixarUsarNasRedes } from "@/lib/acoes/desafio";
import {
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

// Responder a situação (versão clara): falando (até 2 minutos) ou escrevendo, uma tentativa só. A nota sai na hora,
// com o que foi bem e o que faltou, e a figurinha entra no álbum. Depois, o "Quem você contrataria?" (opcional).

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
}: {
  situacao: { id: string; titulo: string; numero: number };
  podeFalar: boolean;
  /** "domingo, às 18h" */
  resultadoEm: string;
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
}) {
  const gravaAqui = useSyncExternalStore(nadaMuda, podeGravarFala, () => false);
  const [etapa, setEtapa] = useState<Etapa>("escolher");
  const [resposta, setResposta] = useState<RespostaGuardada | null>(guardada);
  const [erro, setErro] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [desde, setDesde] = useState<number | null>(null);
  const [agora, setAgora] = useState(0);
  const gravacao = useRef<Gravacao | null>(null);
  const router = useRouter();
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
    else setEtapa("escolher");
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
      setResposta({ respostaId: r.respostaId, nota: r.nota, bem: r.bem, faltou: r.faltou, texto: r.texto, empresasPodemVer: false });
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

  if (resposta)
    return (
      <NotaDaResposta
        situacao={situacao}
        resposta={resposta}
        resultadoEm={resultadoEm}
        referencia={referencia}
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
    <div className="flex flex-col gap-4">
      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {etapa === "escolher" && (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            {falaAqui && (
              <Botao variante={rascunhoTexto ? "secundario" : "primario"} onClick={falar} className="sm:flex-1">
                <Mic aria-hidden className="size-5" />
                Responder falando
              </Botao>
            )}
            <Botao
              variante={falaAqui && !rascunhoTexto ? "secundario" : "primario"}
              onClick={escrever}
              className="sm:flex-1"
            >
              <PenLine aria-hidden className="size-5" />
              {rascunhoTexto ? "Continuar o que escrevi" : falaAqui ? "Prefiro escrever" : "Escrever a resposta"}
            </Botao>
          </div>
          {salvo && (
            <Aviso tipo="sucesso">Rascunho salvo neste aparelho. Volte quando quiser e toque em “Continuar o que escrevi”.</Aviso>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-body-sm text-ink-muted">
              {previa
                ? "Prévia: dá para responder quantas vezes quiser."
                : rascunhoTexto
                  ? "Você salvou um rascunho neste aparelho. Uma tentativa só: envie quando estiver pronto."
                  : "Uma tentativa só. Sotaque e português do dia a dia não tiram ponto: conta o que você faria."}
            </p>
            {(rascunhoTexto || sair) && (
              <Botao variante="fantasma" tamanho="sm" onClick={desistirDeTudo}>
                {rascunhoTexto ? "Desistir e apagar o rascunho" : "Agora não"}
              </Botao>
            )}
          </div>
        </>
      )}

      {etapa === "gravando" && desde !== null && (
        <div className="flex flex-col items-center gap-4 rounded-lg bg-surface-200 p-6 shadow-card">
          <p className="font-display text-display tabular-nums" aria-live="off">
            {relogio((agora - desde) / 1000)}
          </p>
          <Onda />
          <p className="text-center text-body-sm text-ink-muted">
            Dica: diga o que faria primeiro, com quem falaria e como explicaria para a pessoa.
            <br />
            Para sozinho em {relogio(FALA_MAXIMA_SEGUNDOS)}.
          </p>
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Botao variante="primario" onClick={() => void terminar()} className="sm:flex-1">
              <Square aria-hidden className="size-4 fill-current" />
              Terminar e ver a nota
            </Botao>
            <Botao variante="fantasma" onClick={desistir}>
              <X aria-hidden className="size-4" />
              Desistir
            </Botao>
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
          <label className="flex flex-col gap-1.5">
            <span className="text-label">O que você faria?</span>
            <textarea
              value={texto}
              onChange={(e) => {
                const v = e.target.value.slice(0, ESCRITA_MAXIMA);
                setTexto(v);
                // o rascunho que já existe acompanha o que a pessoa escreve (salvar de novo não é preciso)
                if (rascunhoTexto && !previa) gravarRascunho(situacao.id, v);
              }}
              rows={6}
              placeholder="Primeiro eu…"
              className="rounded-md border border-line-strong bg-surface-200 p-3 text-body focus:outline-2 focus:outline-focus"
            />
            <span className="text-body-sm text-ink-muted tabular-nums">
              {texto.trim().length < ESCRITA_MINIMA
                ? `Escreva pelo menos ${ESCRITA_MINIMA} letras (${texto.trim().length}).`
                : `${texto.length} de ${ESCRITA_MAXIMA} letras.`}
            </span>
          </label>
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

      {etapa === "enviando" && (
        <div role="status" className="flex items-center gap-3 rounded-lg bg-surface-200 p-6 shadow-card">
          <LoaderCircle aria-hidden className="size-6 animate-spin text-terra-text" />
          <span className="text-body">A IA está lendo a sua resposta…</span>
        </div>
      )}
    </div>
  );
}

/** A onda da gravação (parada para quem pede menos movimento). */
function Onda() {
  const alturas = [40, 70, 55, 90, 60, 100, 75, 50, 85, 45, 65, 35];
  return (
    <div aria-hidden className="flex h-12 items-center gap-1">
      {alturas.map((h, i) => (
        <span
          key={i}
          className="w-1.5 origin-center animate-[onda_1.1s_ease-in-out_infinite] rounded-pill bg-terra motion-reduce:animate-none"
          style={{ height: `${h}%`, animationDelay: `${(i % 6) * 0.12}s` }}
        />
      ))}
    </div>
  );
}

function NotaDaResposta({
  situacao,
  resposta,
  resultadoEm,
  referencia,
  deNovo,
  naPaginaDoDesafio,
}: {
  situacao: { id: string; titulo: string; numero: number };
  resposta: RespostaGuardada;
  resultadoEm: string;
  referencia: string | null;
  /** na prévia da equipe: responder de novo (nada fica guardado) */
  deNovo: (() => void) | null;
  /** já na página do desafio: sem o "Agora não" (que levava para ela) */
  naPaginaDoDesafio: boolean;
}) {
  const [votar, setVotar] = useState(false);
  const nota = notaComVirgula(resposta.nota);

  if (votar) return <Duelo situacaoId={situacao.id} resultadoEm={resultadoEm} referencia={referencia} />;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-5 rounded-lg bg-surface-200 p-5 shadow-card sm:p-6">
        <div className="w-24 shrink-0 animate-[colar_.5s_ease-out_both] motion-reduce:animate-none">
          <Figurinha numero={situacao.numero} titulo={situacao.titulo} nota={nota} />
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-label text-ink-muted">Sua nota</p>
          <p className="font-display text-[56px] leading-none font-extrabold tabular-nums">
            {nota}
            <span className="text-h3 text-ink-muted">/10</span>
          </p>
          <p className="text-body-sm text-ink-muted">{deNovo ? "Prévia: não fica guardada." : "Foi para o seu álbum."}</p>
        </div>
      </div>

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
            texto={`Tirei ${nota} no Desafio Publike desta semana. Topa também?`}
            variante="secundario"
          />
        )}

        <div className="flex flex-col divide-y divide-line rounded-md border border-line">
          <Permissao
            rotulo="Deixar as empresas lerem a minha resposta"
            ajuda="Aparece na sua ficha quando você se candidata. Sem marcar, elas veem só a nota e a dourada."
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
function Permissao({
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
