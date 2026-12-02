"use client";

import { BadgeCheck, BellRing, ShieldOff, X } from "lucide-react";
import { useId, useState } from "react";
import { avisarSelosSemBase, manterSelo, recusarSelo, tirarSelo } from "@/lib/acoes/admin-selos";
import { Botao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";
import { useAcao } from "../ui/usar-acao";

// Os botões do selo de verificado no Admin (migração 20271123120000): recusar o pedido, tirar o selo com o motivo (a
// conta recebe no sino e por e-mail), manter e pedir o CPF ou o e-mail a quem tem o selo sem a base.

function Motivo({
  id,
  valor,
  aoMudar,
  rotulo,
  exemplo,
}: {
  id: string;
  valor: string;
  aoMudar: (v: string) => void;
  rotulo: string;
  exemplo: string;
}) {
  return (
    <>
      <label htmlFor={id} className="text-label">
        {rotulo} <span className="font-normal text-ink-muted">(a conta recebe)</span>
      </label>
      <textarea
        id={id}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        maxLength={300}
        rows={3}
        placeholder={exemplo}
        className={`${classesEntrada} min-h-24 py-2`}
      />
    </>
  );
}

export function RecusarPedidoDoSelo({ usuarioId }: { usuarioId: string }) {
  const id = useId();
  const { rodar, pendente, mensagem } = useAcao();
  const [motivo, setMotivo] = useState("");
  return (
    <details className="group rounded-md border border-line px-4 py-3">
      <summary className="cursor-pointer text-label text-ink-muted marker:text-ink-muted">Recusar o pedido</summary>
      <div className="mt-3 flex flex-col gap-2">
        <Motivo
          id={id}
          valor={motivo}
          aoMudar={setMotivo}
          rotulo="Motivo"
          exemplo="Ex.: o domínio do e-mail não é o da empresa do CNPJ."
        />
        <Botao
          tamanho="sm"
          className="self-start"
          disabled={pendente || motivo.trim().length < 5}
          onClick={() => rodar(() => recusarSelo(usuarioId, motivo))}
        >
          <X aria-hidden />
          Recusar e avisar a conta
        </Botao>
        {mensagem}
      </div>
    </details>
  );
}

export function TirarSeloComMotivo({ usuarioId, motivoPadrao }: { usuarioId: string; motivoPadrao: string }) {
  const id = useId();
  const { rodar, pendente, mensagem } = useAcao();
  const [motivo, setMotivo] = useState(motivoPadrao);
  return (
    <div className="flex flex-col gap-2">
      <Motivo id={id} valor={motivo} aoMudar={setMotivo} rotulo="Motivo" exemplo={motivoPadrao} />
      <Botao
        variante="perigo"
        tamanho="sm"
        className="self-start"
        disabled={pendente || motivo.trim().length < 5}
        onClick={() => rodar(() => tirarSelo(usuarioId, motivo))}
      >
        <ShieldOff aria-hidden />
        Tirar o selo e avisar a conta
      </Botao>
      {mensagem}
    </div>
  );
}

/** Na lista dos reincidentes: tirar (com o motivo) ou manter (sai da lista até a próxima suspensão). */
export function DecisaoDoSelo({ usuarioId, motivoPadrao }: { usuarioId: string; motivoPadrao: string }) {
  const manter = useAcao();
  const [tirando, setTirando] = useState(false);
  if (tirando) return <TirarSeloComMotivo usuarioId={usuarioId} motivoPadrao={motivoPadrao} />;
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        <Botao variante="perigo" tamanho="sm" onClick={() => setTirando(true)}>
          <ShieldOff aria-hidden />
          Tirar o selo
        </Botao>
        <Botao tamanho="sm" disabled={manter.pendente} onClick={() => manter.rodar(() => manterSelo(usuarioId))}>
          <BadgeCheck aria-hidden />
          Manter
        </Botao>
      </div>
      {manter.mensagem}
    </div>
  );
}

export function AvisarSelosSemBase({ quantos }: { quantos: number }) {
  const { rodar, pendente, mensagem } = useAcao();
  return (
    <div className="flex flex-col items-start gap-2">
      <Botao tamanho="sm" disabled={pendente || quantos === 0} onClick={() => rodar(avisarSelosSemBase)}>
        <BellRing aria-hidden />
        {pendente ? "Avisando…" : "Pedir o CPF ou o e-mail a quem ainda não recebeu"}
      </Botao>
      {mensagem}
    </div>
  );
}
