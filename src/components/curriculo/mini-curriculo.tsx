"use client";

import { useActionState, useState } from "react";
import { salvarCurriculo } from "@/lib/acoes/curriculo";
import type { EstadoForm } from "@/lib/tipos";
import { Botao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";

/** Quanto tempo trabalhou com isso: a resposta vira a descrição da experiência (sem inventar datas). */
const TEMPOS = [
  { valor: "menos_1", nome: "Menos de 1 ano", texto: "Menos de 1 ano de experiência." },
  { valor: "1_2", nome: "1 a 2 anos", texto: "De 1 a 2 anos de experiência." },
  { valor: "mais_2", nome: "Mais de 2 anos", texto: "Mais de 2 anos de experiência." },
] as const;

/**
 * O currículo em três toques, no quadro da vaga, logo depois da candidatura (04/12/2026,
 * claude/plano-redesenho-para-o-publico.md, item 1.5: 32% das candidaturas chegavam sem currículo, e a empresa via só o
 * nome). Sem sair da página: o que a pessoa faz (já com a função da vaga), se já trabalhou com isso e quanto tempo, e o
 * bairro quando o perfil não tem. Salva pelo mesmo caminho do currículo inteiro (salvarCurriculo) e volta para a vaga;
 * o "Completar o currículo" continua depois. Não é pedido antes de se candidatar (decisão de 12/11/2026).
 */
export function MiniCurriculo({
  anuncioId,
  funcao,
  pedirBairro,
}: {
  anuncioId: string;
  /** a função da vaga: a resposta pronta de "O que você faz?" */
  funcao: string;
  /** o perfil ainda não tem o bairro */
  pedirBairro: boolean;
}) {
  const [estado, enviar, enviando] = useActionState<EstadoForm, FormData>(salvarCurriculo, { ok: false });
  const [titulo, setTitulo] = useState(funcao.slice(0, 60));
  const [trabalhou, setTrabalhou] = useState<"sim" | "nao" | null>(null);
  const [tempo, setTempo] = useState<(typeof TEMPOS)[number]["valor"] | null>(null);
  const pronto = titulo.trim().length >= 2 && (trabalhou === "nao" || (trabalhou === "sim" && tempo));
  const experiencias =
    trabalhou === "sim" && tempo
      ? [
          {
            cargo: titulo.trim(),
            onde: "",
            inicio: "",
            atual: false,
            fim: "",
            descricao: TEMPOS.find((t) => t.valor === tempo)?.texto ?? "",
          },
        ]
      : [];
  const opcao = (ativa: boolean) =>
    `inline-flex min-h-11 items-center justify-center rounded-pill border px-4 text-label transition-colors ${
      ativa ? "border-ink bg-ink text-surface-100" : "border-line-strong bg-surface-200 hover:bg-surface-300"
    }`;

  return (
    <form action={enviar} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={`/anuncio/${anuncioId}`} />
      <input type="hidden" name="experiencias" value={JSON.stringify(experiencias)} />
      <input type="hidden" name="cursos" value="[]" />
      <input type="hidden" name="habilidades" value="[]" />
      <input type="hidden" name="estudos" value="[]" />
      <label className="flex flex-col gap-1">
        <span className="text-label">1. O que você faz?</span>
        <input
          name="titulo"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          maxLength={60}
          required
          className={classesEntrada}
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-label">2. Já trabalhou com isso?</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={trabalhou === "sim"} onClick={() => setTrabalhou("sim")} className={opcao(trabalhou === "sim")}>
            Sim
          </button>
          <button
            type="button"
            aria-pressed={trabalhou === "nao"}
            onClick={() => {
              setTrabalhou("nao");
              setTempo(null);
            }}
            className={opcao(trabalhou === "nao")}
          >
            Não, seria o primeiro
          </button>
        </div>
        {trabalhou === "sim" && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Por quanto tempo">
            {TEMPOS.map((t) => (
              <button
                key={t.valor}
                type="button"
                aria-pressed={tempo === t.valor}
                onClick={() => setTempo(t.valor)}
                className={opcao(tempo === t.valor)}
              >
                {t.nome}
              </button>
            ))}
          </div>
        )}
      </fieldset>
      {pedirBairro && (
        <label className="flex flex-col gap-1">
          <span className="text-label">3. Bairro onde você mora</span>
          <input name="bairro" maxLength={80} required placeholder="Ex.: Setor Bueno" className={classesEntrada} />
        </label>
      )}
      {!estado.ok && estado.erro && (
        <p role="alert" className="text-body-sm text-danger">
          {estado.erro}
        </p>
      )}
      <Botao type="submit" disabled={!pronto || enviando} className="w-full">
        {enviando ? "Salvando…" : "Mandar para a empresa"}
      </Botao>
    </form>
  );
}
