"use client";

import { useSyncExternalStore } from "react";
import { aceitou, guardarPropaganda, marcarAvisoRespondido, type Propaganda } from "@/lib/consentimento";
import { EVENTO_PROPAGANDA } from "@/lib/google-ads";

// Na página Cookies (/cookies): liga ou desliga, um por um, os cookies de propaganda (o Google Ads e a Meta) depois do
// aviso. Mexer aqui também responde o aviso de cookies.

function assinar(avisar: () => void) {
  window.addEventListener(EVENTO_PROPAGANDA, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO_PROPAGANDA, avisar);
    window.removeEventListener("storage", avisar);
  };
}

const TEXTOS: Record<Propaganda, { rotulo: string; desligado: string }> = {
  google: { rotulo: "Permitir os cookies do Google Ads neste navegador", desligado: "Desligado. Nada vai para o Google." },
  meta: {
    rotulo: "Permitir que o Publike avise a Meta (Instagram e Facebook) a partir deste navegador",
    desligado: "Desligado. Nada vai para a Meta.",
  },
};

export function ConsentimentoPropaganda({ quem }: { quem: Propaganda }) {
  const ligado = useSyncExternalStore(
    assinar,
    () => aceitou(quem),
    () => false,
  );
  const textos = TEXTOS[quem];
  return (
    <label className="flex items-start gap-3 rounded-lg border border-line bg-surface-200 p-4 text-body-sm">
      <input
        type="checkbox"
        data-consentimento={quem}
        className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
        checked={ligado}
        onChange={(e) => {
          guardarPropaganda({ [quem]: e.target.checked });
          marcarAvisoRespondido();
          // desligou o Google: o código dele já carregado só sai recarregando a página (a Meta não tem código na página)
          if (quem === "google" && !e.target.checked) window.location.reload();
        }}
      />
      <span>
        <span className="block text-label">{textos.rotulo}</span>
        <span className="text-ink-muted">{ligado ? "Ligado. Desmarque para parar." : textos.desligado}</span>
      </span>
    </label>
  );
}
