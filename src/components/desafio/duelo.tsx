"use client";

import { Award, LoaderCircle, Mic, Sparkles } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { buscarDuelo, deixarDica, votarNoDuelo, type RespostaDoDuelo } from "@/lib/acoes/desafio";
import { notaComVirgula, VOTOS_POR_SEMANA, type ResultadoDoVoto } from "@/lib/desafio";
import { Aviso } from "../ui/basicos";
import { Botao, BotaoLink } from "../ui/botao";

// "Quem você contrataria?" (opcional): duas respostas de outras pessoas para a mesma situação, sem nome. Depois do
// voto, a escolha da IA e o porquê (a pessoa aprende comparando). Até 5 duelos por semana.

type Estado =
  | { tipo: "carregando" }
  | { tipo: "duelo"; respostas: RespostaDoDuelo[]; feitos: number }
  | { tipo: "votado"; respostas: RespostaDoDuelo[]; escolhida: string; resultado: ResultadoDoVoto }
  | { tipo: "fim"; feitos: number }
  | { tipo: "erro"; erro: string };

export function Duelo({
  situacaoId,
  resultadoEm,
  referencia = null,
}: {
  situacaoId: string;
  resultadoEm: string;
  /** "Referência em cozinha", quando quem vota é Referência na função (fase 2) */
  referencia?: string | null;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [ocupado, iniciar] = useTransition();

  function carregar() {
    setEstado({ tipo: "carregando" });
    buscar();
  }

  function buscar() {
    iniciar(async () => {
      const r = await buscarDuelo(situacaoId);
      if (!r.ok) return setEstado({ tipo: "erro", erro: r.erro });
      setEstado(r.respostas.length === 2 ? { tipo: "duelo", respostas: r.respostas, feitos: r.feitos } : { tipo: "fim", feitos: r.feitos });
    });
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir (o estado já começa em "carregando")
  useEffect(buscar, []);

  function votar(respostas: RespostaDoDuelo[], escolhida: string) {
    iniciar(async () => {
      const r = await votarNoDuelo(respostas[0].id, respostas[1].id, escolhida);
      if (!r.ok) return setEstado({ tipo: "erro", erro: r.erro });
      setEstado({ tipo: "votado", respostas, escolhida, resultado: r.resultado });
    });
  }

  if (estado.tipo === "carregando") {
    return (
      <div role="status" className="flex items-center gap-3 p-6">
        <LoaderCircle aria-hidden className="size-6 animate-spin text-terra-text" />
        Procurando duas respostas…
      </div>
    );
  }
  if (estado.tipo === "erro") {
    return (
      <div className="flex flex-col gap-3">
        <Aviso tipo="erro">{estado.erro}</Aviso>
        <Botao onClick={carregar}>Tentar de novo</Botao>
      </div>
    );
  }
  if (estado.tipo === "fim") {
    const acabouOsVotos = estado.feitos >= VOTOS_POR_SEMANA;
    return (
      <div className="flex flex-col gap-4 rounded-lg bg-surface-200 p-6 text-center shadow-card">
        <h2 className="text-h2">{acabouOsVotos ? "Pronto, você votou nos 5 desta semana" : "Por enquanto, é isso"}</h2>
        <p className="text-body text-ink-muted">
          {acabouOsVotos
            ? `Seus votos ajudam a escolher quem ganha a dourada. ${resultadoEm.charAt(0).toUpperCase() + resultadoEm.slice(1)} sai o resultado.`
            : "Ainda não tem respostas suficientes para comparar. Volte mais tarde: mais gente responde durante a semana."}
        </p>
        <BotaoLink href="/desafio" variante="primario">
          Voltar ao desafio
        </BotaoLink>
      </div>
    );
  }

  const respostas = estado.respostas;
  const votado = estado.tipo === "votado" ? estado : null;
  const numero = estado.tipo === "duelo" ? estado.feitos + 1 : votado!.resultado.votos_feitos;
  const letras = ["A", "B"];
  const notaDe = (i: number) => (votado ? (i === 0 ? votado.resultado.nota_a : votado.resultado.nota_b) : null);
  const iaEscolheu = votado?.resultado.ia ?? null;
  const letraDe = (id: string) => letras[respostas.findIndex((r) => r.id === id)];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-h2">Quem você contrataria?</h2>
        <span className="text-label text-ink-muted tabular-nums">
          {Math.min(numero, VOTOS_POR_SEMANA)} de {VOTOS_POR_SEMANA}
        </span>
      </div>
      {referencia && (
        <p className="flex items-start gap-2 rounded-md bg-surface-300 p-3 text-body-sm">
          <Award aria-hidden className="mt-0.5 size-4 shrink-0 text-terra-text" />
          <span>
            <span className="font-semibold">Você é {referencia}.</span> Seu voto vale o dobro e, depois de votar, você
            pode deixar uma dica para quem respondeu.
          </span>
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {respostas.map((r, i) => {
          const escolhida = votado?.escolhida === r.id;
          const daIA = iaEscolheu === r.id;
          return (
            <div
              key={r.id}
              className={`flex flex-col gap-3 rounded-lg bg-surface-200 p-4 shadow-card ${escolhida ? "outline-2 outline-terra" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex size-9 items-center justify-center rounded-pill bg-ipe font-display text-label text-on-ipe">
                  {letras[i]}
                </span>
                {r.falada && (
                  <span className="flex items-center gap-1 text-body-sm text-ink-muted">
                    <Mic aria-hidden className="size-3.5" />
                    Falada
                  </span>
                )}
              </div>
              <p className="text-body whitespace-pre-line">{r.texto}</p>
              {votado ? (
                <p className="mt-auto flex flex-wrap items-center gap-2 text-label">
                  <span className="tabular-nums">Nota da IA: {notaComVirgula(notaDe(i))}</span>
                  {daIA && (
                    <span className="inline-flex items-center gap-1 text-cerrado-text">
                      <Sparkles aria-hidden className="size-4" />A IA escolheu
                    </span>
                  )}
                </p>
              ) : (
                <Botao variante="secundario" disabled={ocupado} onClick={() => votar(respostas, r.id)} className="mt-auto">
                  Contrataria a {letras[i]}
                </Botao>
              )}
            </div>
          );
        })}
      </div>

      {votado ? (
        <>
          <Aviso
            tipo="info"
            titulo={
              iaEscolheu
                ? iaEscolheu === votado.escolhida
                  ? "Você e a IA escolheram a mesma."
                  : "A IA escolheu a outra."
                : "A IA deu a mesma nota às duas."
            }
          >
            {iaEscolheu && votado.resultado.porque && (
              <p>
                Para quem escreveu a {letraDe(iaEscolheu)}, a IA disse: “{votado.resultado.porque}”
              </p>
            )}
            {iaEscolheu && votado.resultado.faltou && (
              <p className="text-ink-muted">
                Para quem escreveu a {letraDe(respostas.find((r) => r.id !== iaEscolheu)!.id)}: “{votado.resultado.faltou}”
              </p>
            )}
          </Aviso>
          {(votado.resultado.referencia || referencia) && (
            <DarDica key={respostas.map((r) => r.id).join()} respostas={respostas} letras={letras} />
          )}
          <Botao variante="primario" disabled={ocupado} onClick={carregar}>
            {votado.resultado.votos_feitos >= VOTOS_POR_SEMANA ? "Terminar" : "Próximo duelo"}
          </Botao>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-body-sm text-ink-muted">Depois de votar, você vê qual a IA escolheu e por quê.</p>
          <Botao variante="fantasma" disabled={ocupado} onClick={carregar}>
            Pular
          </Botao>
        </div>
      )}
    </div>
  );
}

/** A dica da Referência: escolhe a resposta e escreve (a IA revisa antes de aparecer para a pessoa). */
function DarDica({ respostas, letras }: { respostas: RespostaDoDuelo[]; letras: string[] }) {
  const [para, setPara] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  if (msg?.ok) {
    return (
      <Aviso tipo="sucesso" titulo="Obrigado pela dica">
        {msg.texto}
      </Aviso>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-md border border-line p-4">
      <p className="text-label">Deixe uma dica, como Referência</p>
      <div className="flex flex-wrap gap-2">
        {respostas.map((r, i) => (
          <Botao
            key={r.id}
            tamanho="sm"
            variante={para === r.id ? "primario" : "secundario"}
            aria-pressed={para === r.id}
            onClick={() => setPara(r.id)}
          >
            Para quem escreveu a {letras[i]}
          </Botao>
        ))}
      </div>
      {para && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            iniciar(async () => {
              const r = await deixarDica(para, texto);
              setMsg(r.ok ? { ok: true, texto: r.mensagem ?? "Dica enviada." } : { ok: false, texto: r.erro });
            });
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="text-body-sm text-ink-muted">
              O que você faria diferente, do jeito que ensinaria um colega novo. Sem telefone nem link.
            </span>
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, 280))}
              rows={3}
              className="rounded-md border border-line-strong bg-surface-200 p-3 text-body focus:outline-2 focus:outline-focus"
            />
          </label>
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm text-ink-muted tabular-nums">{texto.length} de 280</span>
            <Botao type="submit" tamanho="sm" variante="primario" disabled={enviando || texto.trim().length < 10}>
              Enviar a dica
            </Botao>
          </div>
          {msg && !msg.ok && <Aviso tipo="erro">{msg.texto}</Aviso>}
        </form>
      )}
    </div>
  );
}
