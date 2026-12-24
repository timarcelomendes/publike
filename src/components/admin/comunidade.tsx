"use client";

import Link from "@/components/link";
import { useState, useTransition } from "react";
import {
  aprovarSugeridas,
  decidirPergunta,
  decidirResposta,
  responderComoEquipe,
} from "@/lib/acoes/comunidade";
import { AREA_GERAL, etiquetaDaPergunta, RESPOSTA_MAXIMA } from "@/lib/comunidade";
import { FUNCOES_DESAFIO } from "@/lib/desafio";
import type { Resultado } from "@/lib/tipos";
import { Aviso } from "../ui/basicos";
import { Botao } from "../ui/botao";
import { classesEntrada, Seletor } from "../ui/campo";

// Admin › Comunidade (migração 20280114120000; claude/plano-comunidade.md): o que a IA reteve ou não revisou, as
// sugeridas da equipe para aprovar, as que esperam resposta (a equipe responde) e as que estão no ar.

export type RespostaNoAdmin = {
  id: string;
  texto: string;
  estado: string;
  motivo: string | null;
  da_equipe: boolean;
  quem: string;
  ajudou: number;
  criada_em: string;
};

export type PerguntaNoAdmin = {
  id: string;
  area: string;
  tema: string | null;
  texto: string;
  estado: string;
  motivo: string | null;
  criada_em: string;
  respondida_em: string | null;
  da_equipe: boolean;
  respostas: RespostaNoAdmin[];
};

const ESTADOS: Record<string, string> = {
  sugerida: "Sugerida",
  pendente: "A IA não revisou",
  retida: "Retida",
  no_ar: "No ar",
  publicada: "Publicada",
};

function useDecisao() {
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  const rodar = (acao: () => Promise<Resultado>) =>
    iniciar(async () => {
      const r = await acao();
      setMsg(r.ok ? { ok: true, texto: r.mensagem ?? "Feito." } : { ok: false, texto: r.erro });
    });
  const aviso = msg && (
    <p role="status" className={`text-body-sm ${msg.ok ? "text-cerrado-text" : "text-danger"}`}>
      {msg.texto}
    </p>
  );
  return { rodar, ocupado, aviso };
}

/** Aprova de uma vez as sugeridas da equipe. */
export function AprovarAsSugeridas({ ids }: { ids: string[] }) {
  const { rodar, ocupado, aviso } = useDecisao();
  if (!ids.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <Botao variante="primario" className="self-start" disabled={ocupado} onClick={() => rodar(() => aprovarSugeridas(ids))}>
        {ids.length === 1 ? "Pôr a sugerida no ar" : `Pôr as ${ids.length} sugeridas no ar`}
      </Botao>
      {aviso}
    </div>
  );
}

/** Uma pergunta: a etiqueta, o texto, o estado, as respostas e o que dá para fazer. */
export function PerguntaParaDecidir({ p, responder = false }: { p: PerguntaNoAdmin; responder?: boolean }) {
  const { rodar, ocupado, aviso } = useDecisao();
  const [corrigindo, setCorrigindo] = useState(false);
  const [texto, setTexto] = useState(p.texto);
  const [area, setArea] = useState(p.area);
  const noAr = p.estado === "no_ar";
  return (
    <li className="flex flex-col gap-2.5 rounded-md border border-line p-3.5">
      <div className="flex flex-wrap items-center gap-2 text-body-sm text-ink-muted">
        <span className="rounded-pill bg-surface-300 px-2.5 py-0.5 text-caption font-semibold text-ink">
          {etiquetaDaPergunta(p)}
        </span>
        <span>{ESTADOS[p.estado] ?? p.estado}</span>
        <span>{p.da_equipe ? "da equipe" : "de alguém da comunidade"}</span>
        <span>{new Date(p.criada_em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
      </div>
      {corrigindo ? (
        <div className="flex flex-col gap-2">
          <textarea
            aria-label="Texto da pergunta"
            className={`${classesEntrada} min-h-20`}
            value={texto}
            maxLength={300}
            onChange={(e) => setTexto(e.target.value)}
          />
          <Seletor aria-label="Área" className={classesEntrada} value={area} onChange={(e) => setArea(e.target.value)}>
            <option value={AREA_GERAL}>Todas as áreas</option>
            {FUNCOES_DESAFIO.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </Seletor>
        </div>
      ) : (
        <p className="text-body font-semibold">
          {noAr ? (
            <Link href={`/comunidade/${p.id}`} className="hover:underline">
              {p.texto}
            </Link>
          ) : (
            p.texto
          )}
        </p>
      )}
      {p.motivo && p.estado !== "no_ar" && <p className="text-body-sm text-ink-muted">Motivo da IA: {p.motivo}</p>}
      {p.respostas.length > 0 && (
        <ul className="flex flex-col gap-2 border-l-2 border-line pl-3">
          {p.respostas.map((r) => (
            <RespostaParaDecidir key={r.id} r={r} />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {corrigindo ? (
          <>
            <Botao
              tamanho="sm"
              variante="primario"
              disabled={ocupado}
              onClick={() =>
                rodar(async () => {
                  const r = await decidirPergunta(p.id, p.estado === "retida" ? "retida" : "no_ar", { texto, area });
                  if (r.ok) setCorrigindo(false);
                  return r;
                })
              }
            >
              {noAr || p.estado === "retida" ? "Salvar" : "Salvar e pôr no ar"}
            </Botao>
            <Botao tamanho="sm" variante="fantasma" disabled={ocupado} onClick={() => setCorrigindo(false)}>
              Cancelar
            </Botao>
          </>
        ) : (
          <>
            {!noAr && (
              <Botao tamanho="sm" variante="primario" disabled={ocupado} onClick={() => rodar(() => decidirPergunta(p.id, "no_ar"))}>
                Pôr no ar
              </Botao>
            )}
            <Botao tamanho="sm" variante="secundario" disabled={ocupado} onClick={() => setCorrigindo(true)}>
              Corrigir
            </Botao>
            <Botao tamanho="sm" variante="perigo" disabled={ocupado} onClick={() => rodar(() => decidirPergunta(p.id, "removida"))}>
              Tirar
            </Botao>
          </>
        )}
      </div>
      {aviso}
      {responder && <ResponderComoEquipe perguntaId={p.id} />}
    </li>
  );
}

function RespostaParaDecidir({ r }: { r: RespostaNoAdmin }) {
  const { rodar, ocupado, aviso } = useDecisao();
  return (
    <li className="flex flex-col gap-1.5">
      <p className="text-body-sm text-ink-muted">
        {r.da_equipe ? "Equipe Publike" : r.quem}, {ESTADOS[r.estado] ?? r.estado}
        {r.ajudou ? `, ${r.ajudou} disseram que ajudou` : ""}
        {r.motivo && r.estado !== "publicada" ? `. Motivo da IA: ${r.motivo}` : ""}
      </p>
      <p className="text-body-sm whitespace-pre-line">{r.texto}</p>
      <div className="flex flex-wrap gap-2">
        {r.estado !== "publicada" && (
          <Botao tamanho="sm" variante="secundario" disabled={ocupado} onClick={() => rodar(() => decidirResposta(r.id, "publicada"))}>
            Publicar
          </Botao>
        )}
        <Botao tamanho="sm" variante="fantasma" disabled={ocupado} onClick={() => rodar(() => decidirResposta(r.id, "removida"))}>
          Tirar a resposta
        </Botao>
      </div>
      {aviso}
    </li>
  );
}

/** A resposta da equipe: vai ao ar na hora, e quem perguntou recebe o aviso. */
function ResponderComoEquipe({ perguntaId }: { perguntaId: string }) {
  const { rodar, ocupado, aviso } = useDecisao();
  const [texto, setTexto] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <textarea
        aria-label="Resposta da equipe"
        className={`${classesEntrada} min-h-24`}
        placeholder="A resposta da equipe Publike (vai ao ar na hora)"
        value={texto}
        maxLength={RESPOSTA_MAXIMA}
        onChange={(e) => setTexto(e.target.value)}
      />
      <Botao
        tamanho="sm"
        variante="primario"
        className="self-start"
        disabled={ocupado || texto.trim().length < 10}
        onClick={() =>
          rodar(async () => {
            const r = await responderComoEquipe(perguntaId, texto);
            if (r.ok) setTexto("");
            return r;
          })
        }
      >
        Responder como equipe
      </Botao>
      {aviso}
    </div>
  );
}

export function SemNada({ children }: { children: string }) {
  return <Aviso tipo="info">{children}</Aviso>;
}
