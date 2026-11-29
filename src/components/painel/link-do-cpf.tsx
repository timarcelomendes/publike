"use client";

import { usePathname } from "next/navigation";
import { BotaoLink } from "@/components/ui/botao";

// O botão do aviso do CPF no painel: confirmado o CPF, volta para a página onde a pessoa estava.
export function LinkDoCpf() {
  const caminho = usePathname() || "/painel";
  return (
    <span className="mt-2">
      <BotaoLink href={`/perfil/conferir?next=${encodeURIComponent(caminho)}`} variante="primario" tamanho="sm">
        Confirmar o CPF
      </BotaoLink>
    </span>
  );
}
