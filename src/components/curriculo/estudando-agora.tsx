"use client";

import { useEffect, useId, useState } from "react";
import { NOMES_DE_CURSOS } from "@/lib/cursos";
import {
  MAX_ANO,
  MAX_PERIODO,
  NIVEIS_ESTAGIO,
  periodoDeHoje,
  TURNOS_DO_ESTUDO,
  type Estudando,
  type NivelEstagio,
  type TurnoDoEstudo,
  type UnidadeEstagio,
} from "@/lib/estagio";
import { classesEntrada, MensagemErro, Seletor } from "../ui/campo";

// "Está estudando agora?" no currículo (02/12/2026; migração 20271120120000; claude/plano-estagio-por-periodo.md): o
// que a pessoa estuda, o período (ou o ano) e o turno das aulas. É o que as vagas de estágio conferem: o curso e o
// período pedidos. O período mostrado já vem avançado (o banco avança a cada semestre); a pessoa só corrige se mudou.
// Vai num campo escondido ("estudando", em JSON); sem resposta, vazio. O formulário recomeça o bloco (pela `key`) quando
// a leitura do currículo pronto traz o que a pessoa estuda, e fica sabendo do que ela muda pelo `aoMudar`.

const pilula =
  "inline-flex min-h-10 cursor-pointer items-center rounded-pill border border-line bg-surface-300 px-3.5 text-label transition-colors has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus";

const NIVEL_PELA_ESCOLARIDADE: Record<string, NivelEstagio> = {
  medio_incompleto: "medio",
  tecnico: "tecnico",
  superior_incompleto: "superior",
};

export function EstudandoAgora({
  inicial,
  escolaridade,
  curso,
  hoje,
  erro,
  aoMudar,
  compacto = false,
}: {
  inicial: Estudando | null;
  /** "Até onde você estudou" e o curso de lá: o começo da resposta, quando ainda não respondeu */
  escolaridade: string;
  curso: string;
  /** mês atual ("2026-12"), para mostrar o período de hoje */
  hoje: string;
  erro?: string;
  /** o que está escolhido agora, quando muda (undefined: o mesmo do começo) */
  aoMudar?: (valor: Estudando | null | undefined) => void;
  /** dentro do cartão da vaga de estágio (que já pergunta): sem a moldura, sem a pergunta escrita e sem a dica */
  compacto?: boolean;
}) {
  const id = useId();
  const dito = inicial?.situacao === "sim" ? inicial : null;
  const [situacao, setSituacao] = useState<"" | "sim" | "nao">(inicial?.situacao ?? "");
  const [nivel, setNivel] = useState<NivelEstagio | "">(dito?.nivel ?? NIVEL_PELA_ESCOLARIDADE[escolaridade] ?? "");
  const [nome, setNome] = useState(dito?.curso ?? "");
  const [unidade, setUnidade] = useState<UnidadeEstagio>(dito?.unidade ?? "periodo");
  const [periodo, setPeriodo] = useState(dito ? String(periodoDeHoje(dito, `${hoje}-15`) ?? "") : "");
  const [turno, setTurno] = useState<TurnoDoEstudo | "">(dito?.turno ?? "");

  // o curso de "Até onde você estudou" quando é o mesmo nível e ainda não escreveu outro
  const cursoDoNivel = nivel && NIVEL_PELA_ESCOLARIDADE[escolaridade] === nivel ? curso : "";
  const cursoFinal = nome || cursoDoNivel;
  const max = unidade === "ano" ? MAX_ANO : MAX_PERIODO;
  // o `em` (quando disse o período) é o banco que marca, ao salvar
  const valor: Estudando | null =
    situacao === "nao"
      ? { situacao: "nao" }
      : situacao === "sim" && nivel
        ? {
            situacao: "sim",
            nivel,
            curso: nivel === "medio" ? "" : cursoFinal,
            periodo: periodo ? Number(periodo) : null,
            unidade,
            em: null,
            turno: turno || null,
          }
        : null;
  const texto = valor ? JSON.stringify(valor) : "";
  const [textoAoAbrir] = useState(texto);
  useEffect(() => {
    if (aoMudar) aoMudar(texto === textoAoAbrir ? undefined : valor);
    // o texto resume o valor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);

  function trocarNivel(n: NivelEstagio) {
    setNivel(n);
    // ensino médio conta em ano (1º ao 3º); o resto, em período, até a pessoa trocar
    if (n === "medio") setUnidade("ano");
    if (n === "medio" && Number(periodo) > 3) setPeriodo("");
  }

  return (
    <fieldset
      className={compacto ? "flex flex-col gap-4" : "flex flex-col gap-4 rounded-md border border-line-strong p-4"}
    >
      <legend className="sr-only">Está estudando agora?</legend>
      <input type="hidden" name="estudando" value={texto} />
      <div className="flex flex-col gap-2">
        {!compacto && (
          <p aria-hidden className="text-label">
            Está estudando agora?
          </p>
        )}
        <div role="radiogroup" aria-label="Está estudando agora?" className="flex flex-wrap gap-2">
          {(
            [
              ["sim", "Sim"],
              ["nao", "Não"],
            ] as const
          ).map(([v, rotulo]) => (
            <label key={v} className={pilula}>
              <input
                type="radio"
                name={`${id}-situacao`}
                checked={situacao === v}
                onChange={() => setSituacao(v)}
                className="sr-only"
              />
              {rotulo}
            </label>
          ))}
        </div>
        {!compacto && (
          <p className="text-body-sm text-ink-muted">
            As vagas de estágio pedem o curso e o período: assim elas acham você.
          </p>
        )}
      </div>

      {situacao === "sim" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-nivel`} className="text-label">
                O que você estuda
              </label>
              <Seletor
                id={`${id}-nivel`}
                value={nivel}
                onChange={(e) => trocarNivel(e.target.value as NivelEstagio)}
                className={classesEntrada}
              >
                <option value="" disabled>
                  Escolha…
                </option>
                {NIVEIS_ESTAGIO.map((n) => (
                  <option key={n.valor} value={n.valor}>
                    {n.nome}
                  </option>
                ))}
              </Seletor>
            </div>
            {nivel && nivel !== "medio" && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-curso`} className="text-label">
                  Qual curso
                </label>
                <input
                  id={`${id}-curso`}
                  list={`${id}-cursos`}
                  value={nome || cursoDoNivel}
                  onChange={(e) => setNome(e.target.value)}
                  maxLength={80}
                  placeholder="Ex.: Ciências Contábeis"
                  className={classesEntrada}
                />
                <datalist id={`${id}-cursos`}>
                  {NOMES_DE_CURSOS.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </div>
            )}
          </div>
          {nivel && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span id={`${id}-periodo-rotulo`} className="text-label">
                  Em que {unidade === "ano" ? "ano" : "período"} você está
                </span>
                <div className="flex gap-2">
                  <Seletor
                    aria-labelledby={`${id}-periodo-rotulo`}
                    value={periodo}
                    onChange={(e) => setPeriodo(e.target.value)}
                    envoltorio="w-28 shrink-0"
                    className={classesEntrada}
                  >
                    <option value="">—</option>
                    {Array.from({ length: nivel === "medio" ? 3 : max }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}º
                      </option>
                    ))}
                  </Seletor>
                  {nivel !== "medio" && (
                    <Seletor
                      aria-label="Conta em período ou em ano"
                      value={unidade}
                      onChange={(e) => {
                        const u = e.target.value as UnidadeEstagio;
                        setUnidade(u);
                        if (Number(periodo) > (u === "ano" ? MAX_ANO : MAX_PERIODO)) setPeriodo("");
                      }}
                      envoltorio="min-w-0 flex-1"
                      className={classesEntrada}
                    >
                      <option value="periodo">período (semestre)</option>
                      <option value="ano">ano</option>
                    </Seletor>
                  )}
                </div>
                <p className="text-body-sm text-ink-muted">Avança sozinho a cada semestre.</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-turno`} className="text-label">
                  Turno das aulas <span className="font-normal text-ink-muted">(opcional)</span>
                </label>
                <Seletor
                  id={`${id}-turno`}
                  value={turno}
                  onChange={(e) => setTurno(e.target.value as TurnoDoEstudo | "")}
                  className={classesEntrada}
                >
                  <option value="">Não dizer</option>
                  {TURNOS_DO_ESTUDO.map((t) => (
                    <option key={t.valor} value={t.valor}>
                      {t.nome}
                    </option>
                  ))}
                </Seletor>
              </div>
            </div>
          )}
        </>
      )}
      {erro && <MensagemErro>{erro}</MensagemErro>}
    </fieldset>
  );
}
