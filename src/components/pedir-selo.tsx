"use client";

import { BadgeCheck } from "lucide-react";
import { pedirSelo } from "@/lib/acoes/selo";
import { Botao } from "./ui/botao";
import { useAcao } from "./ui/usar-acao";

/** "Pedir o selo" (migração 20271123120000): só com a base; o pedido vai para a equipe do Publike. */
export function BotaoPedirSelo({ pode }: { pode: boolean }) {
  const { rodar, pendente, mensagem } = useAcao();
  return (
    <div className="flex flex-col items-start gap-2">
      <Botao variante="primario" tamanho="sm" disabled={!pode || pendente} onClick={() => rodar(pedirSelo)}>
        <BadgeCheck aria-hidden className="size-4" />
        {pendente ? "Pedindo…" : "Pedir o selo"}
      </Botao>
      {mensagem}
    </div>
  );
}
