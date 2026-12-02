"use client";

import { Play } from "lucide-react";
import { useState, useTransition } from "react";
import { cancelarPedidoReceita, carregarReceitaAgora, salvarAgendaReceita } from "@/lib/acoes/receita-admin";
import type { Resultado } from "@/lib/tipos";
import { Botao } from "../ui/botao";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/**
 * Admin › Base da Receita: quando o robô do GitHub carrega (os dias da semana, sempre às 2h17 da madrugada, e a pausa)
 * e o "Carregar agora" (migração 20271118120000; src/lib/servidor/robo-receita.ts).
 */
export function RoboDaReceita({
  dias: diasIniciais,
  pausada: pausadaInicial,
  pedidoEm,
  ligadoAoGithub,
}: {
  dias: number[];
  pausada: boolean;
  pedidoEm: string | null;
  ligadoAoGithub: boolean;
}) {
  const [dias, setDias] = useState<number[]>(diasIniciais);
  const [pausada, setPausada] = useState(pausadaInicial);
  const [refazer, setRefazer] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const mudou =
    pausada !== pausadaInicial || [...dias].sort().join() !== [...diasIniciais].sort().join();

  const rodar = (f: () => Promise<Resultado>) =>
    iniciar(async () => {
      const r = await f();
      setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Pronto." } : { ok: false, texto: r.erro });
    });

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-3" disabled={pendente}>
        <legend className="text-label">Dias em que o robô carrega, às 2h17 da madrugada</legend>
        <div className="flex flex-wrap gap-2">
          {DIAS.map((nome, d) => (
            <label
              key={nome}
              className="flex cursor-pointer items-center gap-2 rounded-md border border-line bg-surface-100 px-3 py-2 text-body-sm has-[:checked]:border-ink"
            >
              <input
                type="checkbox"
                checked={dias.includes(d)}
                onChange={(e) => setDias((xs) => (e.target.checked ? [...xs, d] : xs.filter((x) => x !== d)))}
                className="size-4 accent-[var(--color-ink)]"
              />
              {nome}
            </label>
          ))}
        </div>
        <p className="text-body-sm text-ink-muted">
          A Receita publica um mês novo por vez. Nos dias sem mês novo o robô só confere e para, em segundos.
        </p>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={pausada}
            onChange={(e) => setPausada(e.target.checked)}
            className="mt-1 size-4 accent-[var(--color-ink)]"
          />
          <span className="text-body-sm">Pausar o robô (nenhuma carga até tirar a pausa)</span>
        </label>
        {mudou && (
          <div>
            <Botao variante="primario" onClick={() => rodar(() => salvarAgendaReceita(dias, pausada))}>
              {pendente ? "Salvando…" : "Salvar os dias"}
            </Botao>
          </div>
        )}
      </fieldset>

      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={refazer}
            disabled={pendente}
            onChange={(e) => setRefazer(e.target.checked)}
            className="mt-1 size-4 accent-[var(--color-ink)]"
          />
          <span className="text-body-sm">Carregar de novo, mesmo que o site já tenha o último mês</span>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <Botao disabled={pendente} onClick={() => rodar(() => carregarReceitaAgora(refazer))}>
            <Play aria-hidden />
            {pendente ? "Pedindo…" : ligadoAoGithub ? "Carregar agora" : "Carregar na próxima madrugada"}
          </Botao>
          {pedidoEm && (
            <Botao variante="secundario" disabled={pendente} onClick={() => rodar(cancelarPedidoReceita)}>
              Cancelar o pedido
            </Botao>
          )}
        </div>
        {!ligadoAoGithub && (
          <p className="text-body-sm text-ink-muted">
            Para o botão começar na hora, ponha na Vercel a chave GITHUB_ACOES_TOKEN (um token do GitHub só deste
            repositório, só com &quot;Actions: Read and write&quot;).
          </p>
        )}
      </div>

      {resposta && (
        <p role={resposta.ok ? "status" : "alert"} className={`text-body-sm ${resposta.ok ? "text-cerrado-text" : "text-danger"}`}>
          {resposta.texto}
        </p>
      )}
    </div>
  );
}
