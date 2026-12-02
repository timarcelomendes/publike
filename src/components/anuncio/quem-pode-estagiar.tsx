"use client";

import { Check, GraduationCap, Plus, X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { NOMES_DE_CURSOS } from "@/lib/cursos";
import {
  MAX_ANO,
  MAX_CURSOS_ESTAGIO,
  MAX_PERIODO,
  NIVEIS_ESTAGIO,
  textoDoEstagio,
  type NivelEstagio,
  type RequisitoEstagio,
  type UnidadeEstagio,
} from "@/lib/estagio";
import { Botao } from "../ui/botao";
import { classesEntrada, MensagemErro, Seletor } from "../ui/campo";

// Quem pode se candidatar ao estágio (02/12/2026; migração 20271120120000; claude/plano-estagio-por-periodo.md): na
// vaga de estágio, no lugar da escolaridade mínima. Estudante de quê (ensino médio, técnico, faculdade), de quais cursos
// (ou áreas parecidas) e de que período ou ano. O que for escolhido vai num campo escondido ("estagio", em JSON); a
// prévia mostra a frase que a vaga vai ter. Sem nada escolhido, vale qualquer estudante.

const pilula =
  "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-pill border border-line bg-surface-300 px-3.5 text-label transition-colors has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus";

type Faixa = "qualquer" | "a_partir" | "ate" | "entre";

function faixaInicial(r: RequisitoEstagio | null): Faixa {
  if (!r || (!r.de && !r.ate)) return "qualquer";
  if (r.de && r.ate) return "entre";
  return r.de ? "a_partir" : "ate";
}

export function QuemPodeEstagiar({ inicial, erro }: { inicial: RequisitoEstagio | null; erro?: string }) {
  const id = useId();
  const [niveis, setNiveis] = useState<NivelEstagio[]>(inicial?.niveis ?? []);
  const [cursos, setCursos] = useState<string[]>(inicial?.cursos ?? []);
  const [novo, setNovo] = useState("");
  const [parecidos, setParecidos] = useState(inicial?.parecidos ?? false);
  const [unidade, setUnidade] = useState<UnidadeEstagio>(inicial?.unidade ?? "periodo");
  const [faixa, setFaixa] = useState<Faixa>(faixaInicial(inicial));
  const [de, setDe] = useState(inicial?.de ? String(inicial.de) : "");
  const [ate, setAte] = useState(inicial?.ate ? String(inicial.ate) : "");

  const max = unidade === "ano" ? MAX_ANO : MAX_PERIODO;
  const numeros = Array.from({ length: max }, (_, i) => i + 1);
  const soMedio = niveis.length === 1 && niveis[0] === "medio";
  const requisito: RequisitoEstagio = {
    niveis,
    cursos: soMedio ? [] : cursos,
    parecidos: !soMedio && cursos.length > 0 && parecidos,
    unidade,
    de: faixa === "a_partir" || faixa === "entre" ? Number(de) || null : null,
    ate: faixa === "ate" || faixa === "entre" ? Number(ate) || null : null,
  };
  const invertido = Boolean(requisito.de && requisito.ate && requisito.de > requisito.ate);

  function adicionar() {
    const nome = novo.replace(/\s+/g, " ").trim().slice(0, 60);
    if (nome.length < 2) return;
    if (!cursos.some((c) => c.toLowerCase() === nome.toLowerCase()) && cursos.length < MAX_CURSOS_ESTAGIO)
      setCursos((l) => [...l, nome]);
    setNovo("");
  }
  const aoEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      adicionar();
    }
  };
  // trocar período por ano (ou o contrário) com um número que não cabe: o número sai
  function trocarUnidade(u: UnidadeEstagio) {
    const limite = u === "ano" ? MAX_ANO : MAX_PERIODO;
    setUnidade(u);
    if (Number(de) > limite) setDe("");
    if (Number(ate) > limite) setAte("");
  }

  const nomeDaUnidade = unidade === "ano" ? "ano" : "período";
  const seletor = (valor: string, mudar: (v: string) => void, rotulo: string) => (
    <Seletor
      aria-label={rotulo}
      value={valor}
      onChange={(e) => mudar(e.target.value)}
      envoltorio="w-28 shrink-0"
      className={classesEntrada}
    >
      <option value="">—</option>
      {numeros.map((n) => (
        <option key={n} value={n}>
          {n}º
        </option>
      ))}
    </Seletor>
  );

  return (
    <fieldset className="flex flex-col gap-4 rounded-md border border-line bg-surface-100 p-4">
      <legend className="flex items-center gap-2 px-1 text-label">
        <GraduationCap aria-hidden className="size-4" />
        Quem pode se candidatar ao estágio
      </legend>
      <input type="hidden" name="estagio" value={JSON.stringify(requisito)} />

      <div className="flex flex-col gap-2">
        <span className="text-body-sm">Estudante de</span>
        <div className="flex flex-wrap gap-2">
          {NIVEIS_ESTAGIO.map((n) => (
            <label key={n.valor} className={pilula}>
              <input
                type="checkbox"
                checked={niveis.includes(n.valor)}
                onChange={(e) =>
                  setNiveis((l) => (e.target.checked ? [...l, n.valor] : l.filter((x) => x !== n.valor)))
                }
                className="sr-only"
              />
              {niveis.includes(n.valor) && <Check aria-hidden className="size-4" />}
              {n.nome}
            </label>
          ))}
        </div>
        <span className="text-body-sm text-ink-muted">Sem marcar, vale qualquer estudante.</span>
      </div>

      {!soMedio && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-curso`} className="text-body-sm">
            Cursos
          </label>
          {cursos.length > 0 && (
            <ul aria-label="Cursos do estágio" className="flex flex-wrap gap-2">
              {cursos.map((c) => (
                <li
                  key={c}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-ink bg-ink pl-3.5 pr-1.5 text-label text-surface-100"
                >
                  {c}
                  <button
                    type="button"
                    onClick={() => setCursos((l) => l.filter((x) => x !== c))}
                    aria-label={`Tirar ${c}`}
                    className="inline-flex size-7 items-center justify-center rounded-pill hover:bg-surface-100/20"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {cursos.length < MAX_CURSOS_ESTAGIO && (
            <div className="flex gap-2">
              <input
                id={`${id}-curso`}
                list={`${id}-cursos`}
                value={novo}
                onChange={(e) => setNovo(e.target.value)}
                onKeyDown={aoEnter}
                maxLength={60}
                placeholder="Ex.: Ciências Contábeis"
                className={`${classesEntrada} min-w-0 flex-1`}
              />
              <datalist id={`${id}-cursos`}>
                {NOMES_DE_CURSOS.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <Botao tamanho="sm" onClick={adicionar} disabled={novo.trim().length < 2} className="min-h-11">
                <Plus aria-hidden />
                Adicionar
              </Botao>
            </div>
          )}
          {cursos.length > 0 ? (
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={parecidos}
                onChange={(e) => setParecidos(e.target.checked)}
                className="mt-1 size-4 accent-[var(--color-ink)]"
              />
              <span className="text-body-sm">Aceita também áreas parecidas</span>
            </label>
          ) : (
            <span className="text-body-sm text-ink-muted">Sem curso, vale qualquer curso.</span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-body-sm">Em que {unidade === "ano" ? "ano" : "período"} do curso</span>
        <div className="flex flex-wrap items-center gap-2">
          <Seletor
            aria-label="Que período"
            value={faixa}
            onChange={(e) => setFaixa(e.target.value as Faixa)}
            envoltorio="w-full sm:w-52"
            className={classesEntrada}
          >
            <option value="qualquer">Qualquer {nomeDaUnidade}</option>
            <option value="a_partir">A partir do…</option>
            <option value="ate">Até o…</option>
            <option value="entre">Do… ao…</option>
          </Seletor>
          {(faixa === "a_partir" || faixa === "entre") && seletor(de, setDe, `${faixa === "entre" ? "Do" : "A partir do"} ${nomeDaUnidade}`)}
          {faixa === "entre" && <span className="text-body-sm">ao</span>}
          {(faixa === "ate" || faixa === "entre") && seletor(ate, setAte, `${faixa === "entre" ? "Ao" : "Até o"} ${nomeDaUnidade}`)}
          {faixa !== "qualquer" && (
            <Seletor
              aria-label="Conta em período ou em ano"
              value={unidade}
              onChange={(e) => trocarUnidade(e.target.value as UnidadeEstagio)}
              envoltorio="w-full sm:w-48"
              className={classesEntrada}
            >
              <option value="periodo">período (semestre)</option>
              <option value="ano">ano</option>
            </Seletor>
          )}
        </div>
        {invertido && <MensagemErro>O começo precisa ser antes do fim.</MensagemErro>}
      </div>

      <p className="rounded-sm bg-surface-300 px-3 py-2 text-body-sm">
        Na vaga: <strong className="font-semibold">{textoDoEstagio(requisito)}.</strong>
      </p>
      <p className="text-body-sm text-ink-muted">
        Quem estuda o que a vaga pede aparece primeiro, e quem já se formou fica no fim da lista. Pela Lei do Estágio, a
        jornada vai até 6 horas por dia e 30 por semana para faculdade, técnico e ensino médio.
      </p>
      {erro && <MensagemErro>{erro}</MensagemErro>}
    </fieldset>
  );
}
