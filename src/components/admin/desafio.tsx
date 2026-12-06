"use client";

import { Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import {
  ligarAvisosDoDesafio,
  salvarSituacao,
  sugerirSituacoesComIA,
  type SituacaoNoAdmin,
} from "@/lib/acoes/desafio";
import { FUNCOES_DESAFIO, funcaoDoDesafio } from "@/lib/desafio";
import { Cartaz } from "../desafio/pecas";
import { Aviso } from "../ui/basicos";
import { Botao } from "../ui/botao";
import { classesEntrada, Seletor } from "../ui/campo";

// Admin › Resolve aí: o liga dos avisos, as situações (conferir, editar, aprovar com a semana) e o "Sugerir com IA".

export function LigarAvisosDoDesafio({ ligados }: { ligados: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <Botao
        variante={ligados ? "secundario" : "primario"}
        disabled={ocupado}
        onClick={() =>
          iniciar(async () => {
            const r = await ligarAvisosDoDesafio(!ligados);
            setMsg(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro });
          })
        }
        className="self-start"
      >
        {ligados ? "Desligar os avisos" : "Ligar os avisos"}
      </Botao>
      {msg && <Aviso tipo={msg.ok ? "sucesso" : "erro"}>{msg.texto}</Aviso>}
    </div>
  );
}

type Linha = SituacaoNoAdmin & { respostas?: number; media?: number | null; douradas?: number };

export function EditorDeSituacao({ inicial, aberto = false }: { inicial: Linha; aberto?: boolean }) {
  const [s, setS] = useState<Linha>(inicial);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  const muda = <K extends keyof Linha>(k: K, v: Linha[K]) => setS((x) => ({ ...x, [k]: v }));

  function salvar(estado?: Linha["estado"]) {
    const dados = { ...s, estado: estado ?? s.estado };
    iniciar(async () => {
      const r = await salvarSituacao(dados);
      if (r.ok) {
        setS({ ...dados, id: r.id ?? dados.id });
        setMsg({ ok: true, texto: r.mensagem ?? "Salvo." });
      } else setMsg({ ok: false, texto: r.erro });
    });
  }

  return (
    <details open={aberto} className="rounded-md border border-line bg-surface-100 p-3">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-label">
        <span>
          {funcaoDoDesafio(s.funcao).curto} nº {s.numero}: {s.titulo || "nova"}
        </span>
        <span className="text-body-sm font-normal text-ink-muted">
          {s.estado === "aprovada" ? `aprovada · semana de ${s.semana ?? "?"}` : s.estado}
          {s.respostas ? ` · ${s.respostas} respostas, média ${s.media ?? "–"}, ${s.douradas ?? 0} douradas` : ""}
        </span>
      </summary>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_220px]">
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-label">
              Função
              <Seletor className={classesEntrada} value={s.funcao} onChange={(e) => muda("funcao", e.target.value)}>
                {FUNCOES_DESAFIO.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </Seletor>
            </label>
            <label className="flex flex-col gap-1 text-label">
              Número da figurinha
              <input
                type="number"
                min={1}
                max={99}
                className={classesEntrada}
                value={s.numero}
                onChange={(e) => muda("numero", Number(e.target.value))}
              />
            </label>
            <label className="flex flex-col gap-1 text-label">
              Semana (segunda-feira)
              <input
                type="date"
                className={classesEntrada}
                value={s.semana ?? ""}
                onChange={(e) => muda("semana", e.target.value || null)}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-label">
            Título (até 40 letras)
            <input className={classesEntrada} maxLength={40} value={s.titulo} onChange={(e) => muda("titulo", e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-label">
            Cartaz (linhas separadas por |, até 80 letras)
            <input className={classesEntrada} maxLength={80} value={s.cartaz} onChange={(e) => muda("cartaz", e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-label">
            Situação (o que a pessoa lê, até 600 letras)
            <textarea
              rows={3}
              maxLength={600}
              className={classesEntrada}
              value={s.texto}
              onChange={(e) => muda("texto", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-label">
            O que uma boa resposta tem (só a IA e a equipe leem; nas de lei, a regra com a fonte)
            <textarea
              rows={4}
              maxLength={2000}
              className={classesEntrada}
              value={s.referencia}
              onChange={(e) => muda("referencia", e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Botao variante="primario" tamanho="sm" disabled={ocupado} onClick={() => salvar("aprovada")}>
              {s.estado === "aprovada" ? "Salvar" : "Aprovar"}
            </Botao>
            {s.estado !== "aprovada" && (
              <Botao tamanho="sm" disabled={ocupado} onClick={() => salvar()}>
                Salvar sem aprovar
              </Botao>
            )}
            {s.estado === "aprovada" && (
              <Botao tamanho="sm" disabled={ocupado} onClick={() => salvar("sugerida")}>
                Voltar para sugerida
              </Botao>
            )}
            {s.id && (
              <Botao variante="fantasma" tamanho="sm" disabled={ocupado} onClick={() => salvar("arquivada")}>
                Arquivar
              </Botao>
            )}
          </div>
          {msg && <Aviso tipo={msg.ok ? "sucesso" : "erro"}>{msg.texto}</Aviso>}
        </div>
        <Cartaz cartaz={s.cartaz || "Cartaz"} funcao={s.funcao} numero={s.numero} tamanho="medio" className="self-start" />
      </div>
    </details>
  );
}

/** A situação nova, em branco ou sugerida pela IA (a equipe confere antes de aprovar). */
export function NovaSituacao({ titulos, proximos }: { titulos: string[]; proximos: Record<string, number> }) {
  const [funcao, setFuncao] = useState<string>(FUNCOES_DESAFIO[0].id);
  const [novas, setNovas] = useState<Linha[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  const numero = (proximos[funcao] ?? 1) + novas.filter((n) => n.funcao === funcao).length;
  const vazia = (): Linha => ({
    id: null,
    funcao,
    numero,
    titulo: "",
    cartaz: "",
    texto: "",
    referencia: "",
    semana: null,
    estado: "sugerida",
  });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-label">
          Função
          <Seletor className={classesEntrada} value={funcao} onChange={(e) => setFuncao(e.target.value)}>
            {FUNCOES_DESAFIO.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </Seletor>
        </label>
        <Botao tamanho="sm" onClick={() => setNovas((n) => [vazia(), ...n])}>
          Escrever uma
        </Botao>
        <Botao
          tamanho="sm"
          disabled={ocupado}
          onClick={() =>
            iniciar(async () => {
              setErro(null);
              const r = await sugerirSituacoesComIA(funcao, titulos);
              if (!r.ok) return setErro(r.erro);
              setNovas((n) => [
                ...r.situacoes.map((x, i) => ({ ...vazia(), ...x, numero: numero + i })),
                ...n,
              ]);
            })
          }
        >
          <Sparkles aria-hidden className="size-4" />
          {ocupado ? "Pensando…" : "Sugerir 3 com IA"}
        </Botao>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {novas.map((n) => (
        <EditorDeSituacao key={`${n.funcao}-${n.numero}-${n.titulo}`} inicial={n} aberto />
      ))}
    </div>
  );
}
