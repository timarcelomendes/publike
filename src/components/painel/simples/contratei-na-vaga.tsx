"use client";

import { Check, UserCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { marcarVagaPreenchida } from "@/lib/acoes/anuncios";
import { quemPodeTerSidoContratado, registrarQuemContratou } from "@/lib/acoes/processo";
import { moverCandidatos } from "@/lib/acoes/recrutamento";
import { Botao } from "../../ui/botao";
import { useAcao } from "../../ui/usar-acao";

type Etapa = "onde" | "quem" | "fechar";

/**
 * "Contratei", no cartão da vaga do painel simples (Marcelo, 10/12/2026), no lugar de "Vaga preenchida":
 * 1. "Contratou pelo Publike?" (sim ou fora);
 * 2. pelo Publike, quem foi, entre quem você chamou nesta vaga (a pessoa vai para Contratados);
 * 3. nos dois casos, "Fechar a vaga?" (preenchida: quem ainda espera recebe o aviso). Com vagas sobrando, o "Não" vem
 *    primeiro.
 * A resposta (quem foi, ou "fora do Publike") fica em registrar_quem_contratou, como no "Vaga preenchida".
 */
export function ContrateiNaVaga({ id, titulo, quantas }: { id: string; titulo: string; quantas: number }) {
  const { rodar, pendente, mensagem } = useAcao();
  const [etapa, setEtapa] = useState<Etapa | null>(null);
  const [quem, setQuem] = useState<{ contratados: number; candidatos: { id: string; nome: string }[] } | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [fora, setFora] = useState(false);
  const [carregando, carregar] = useTransition();

  function abrir() {
    setEtapa("onde");
    setMarcados([]);
    setFora(false);
    carregar(async () => setQuem(await quemPodeTerSidoContratado(id).catch(() => null)));
  }

  function fechar(sim: boolean) {
    rodar(
      async () => {
        if (sim) {
          const r = await marcarVagaPreenchida(id, true);
          if (r.ok) await registrarQuemContratou(id, marcados, fora, "preenchida").catch(() => undefined);
          return r;
        }
        return { ok: true as const };
      },
      (r) => r.ok && setEtapa(null),
    );
  }

  function confirmarQuem() {
    rodar(
      async () => {
        const r = await moverCandidatos(id, marcados, "contratado");
        if (!r.ok) return r;
        if (r.falhas.length)
          return { ok: false as const, erro: `${r.falhas.map((f) => `${f.perfil}: ${f.erro}`).join(" ")}` };
        return { ok: true as const };
      },
      (r) => r.ok && setEtapa("fechar"),
    );
  }

  if (!etapa) {
    return (
      <Botao tamanho="sm" disabled={pendente} onClick={abrir}>
        <UserCheck aria-hidden />
        Contratei
      </Botao>
    );
  }

  const chip =
    "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-pill border border-line-strong bg-surface-200 px-3.5 text-body-sm font-semibold has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus";
  // contratados depois desta resposta (os de antes e os marcados agora): com vagas sobrando, o "Não" vem primeiro
  const total = (quem?.contratados ?? 0) + marcados.length;
  const sobram = !fora && quantas > 1 && total < quantas;

  return (
    <div
      role="group"
      aria-label={`Contratei: ${titulo}`}
      className="flex w-full flex-col gap-3 rounded-md bg-surface-300 p-3 text-body-sm sm:p-4"
    >
      {etapa === "onde" && (
        <>
          <p className="text-label">Contratou pelo Publike?</p>
          <div className="flex flex-wrap gap-2">
            <Botao tamanho="sm" variante="sucesso" disabled={carregando} onClick={() => setEtapa("quem")}>
              Sim, pelo Publike
            </Botao>
            <Botao
              tamanho="sm"
              onClick={() => {
                setFora(true);
                setEtapa("fechar");
              }}
            >
              Fora do Publike
            </Botao>
            <Botao tamanho="sm" variante="fantasma" onClick={() => setEtapa(null)}>
              Cancelar
            </Botao>
          </div>
        </>
      )}

      {etapa === "quem" && (
        <>
          <p className="text-label">Quem você contratou?</p>
          {carregando ? (
            <p className="text-ink-muted">Carregando quem você chamou…</p>
          ) : quem?.candidatos.length ? (
            <fieldset className="flex flex-wrap gap-1.5">
              <legend className="sr-only">Quem você chamou nesta vaga</legend>
              {quem.candidatos.map((c) => (
                <label key={c.id} className={chip}>
                  <input
                    type="checkbox"
                    checked={marcados.includes(c.id)}
                    onChange={(e) =>
                      setMarcados(e.target.checked ? [...marcados, c.id] : marcados.filter((x) => x !== c.id))
                    }
                    className="sr-only"
                  />
                  {marcados.includes(c.id) && <Check aria-hidden className="size-4" />}
                  {c.nome}
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="text-ink-muted">
              Ninguém que você chamou nesta vaga está esperando resposta. Para contratar alguém daqui, chame a pessoa
              primeiro em Ver candidatos.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Botao tamanho="sm" variante="sucesso" disabled={pendente || !marcados.length} onClick={confirmarQuem}>
              {marcados.length > 1 ? `Contratei as ${marcados.length}` : "Contratei"}
            </Botao>
            <Botao tamanho="sm" variante="fantasma" onClick={() => setEtapa("onde")}>
              Voltar
            </Botao>
          </div>
        </>
      )}

      {etapa === "fechar" && (
        <>
          <p className="text-label">
            {fora ? "Anotado: contratou fora do Publike." : "Anotado: a pessoa está em Contratados."} Fechar a vaga?
          </p>
          <p className="text-ink-muted">
            {sobram
              ? `A vaga é para ${quantas} pessoas e ${total === 1 ? "1 foi contratada" : `${total} foram contratadas`}.`
              : "Quem ainda espera recebe o aviso de que a vaga foi preenchida. Ela continua no site, com a marcação."}
          </p>
          <div className={`flex flex-wrap gap-2 ${sobram ? "flex-row-reverse justify-end" : ""}`}>
            <Botao tamanho="sm" variante={sobram ? "secundario" : "sucesso"} disabled={pendente} onClick={() => fechar(true)}>
              Sim, fechar
            </Botao>
            <Botao tamanho="sm" variante={sobram ? "sucesso" : "fantasma"} disabled={pendente} onClick={() => fechar(false)}>
              Não, ainda contrato mais
            </Botao>
          </div>
        </>
      )}
      {mensagem}
    </div>
  );
}
