"use client";

import { useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { resolverDenunciaConversa } from "@/lib/acoes/moderacao";
import { Aviso } from "../ui/basicos";
import { Botao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";

/**
 * Admin › Denúncias › Conversas (migração 20271102120000): procede ou não procede, com uma nota para a equipe; a
 * decidida pode ser reaberta. O que fazer com a vaga ou a conta fica nas páginas delas.
 */
export function AcoesDenunciaConversa({ id, status }: { id: number; status: string }) {
  const [nota, setNota] = useState("");
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const decidir = (s: "procedente" | "improcedente" | "aberta") =>
    iniciar(async () => {
      const r = await chamarAcao(() => resolverDenunciaConversa(id, s, nota));
      setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Pronto." } : { ok: false, texto: r.erro });
    });
  if (status !== "aberta")
    return (
      <div className="flex flex-col items-start gap-2">
        <Botao tamanho="sm" variante="fantasma" disabled={pendente} onClick={() => decidir("aberta")}>
          Reabrir
        </Botao>
        {resposta && <Aviso tipo={resposta.ok ? "sucesso" : "erro"}>{resposta.texto}</Aviso>}
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-body-sm">
        <span className="text-label">
          Nota da equipe <span className="font-normal text-ink-muted">(opcional, só a equipe vê)</span>
        </span>
        <input
          className={classesEntrada}
          maxLength={500}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Ex.: conversei com a empresa e tirei a vaga do ar."
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Botao tamanho="sm" variante="perigo" disabled={pendente} onClick={() => decidir("procedente")}>
          Procede
        </Botao>
        <Botao tamanho="sm" variante="secundario" disabled={pendente} onClick={() => decidir("improcedente")}>
          Não procede
        </Botao>
      </div>
      {resposta && <Aviso tipo={resposta.ok ? "sucesso" : "erro"}>{resposta.texto}</Aviso>}
    </div>
  );
}
