"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { Botao } from "../ui/botao";

/** Compartilhar o anúncio (no celular abre o menu do sistema, com WhatsApp). */
export function BotaoCompartilhar({ titulo, texto }: { titulo: string; texto: string }) {
  const [copiado, setCopiado] = useState(false);

  async function compartilhar() {
    // com a origem: quem cria a conta por esse link aparece em Admin › Campanhas
    const url = `${window.location.href.split("?")[0]}?utm_source=compartilhar&utm_campaign=anuncio`;
    if (navigator.share) {
      try {
        // só o link (10/12/2026; Marcelo: "quando copio o link, aparece duplicado ao colar [...] não aparece a prévia"):
        // com o texto junto, o "Copiar" do iPhone levava o link duas vezes, e o WhatsApp não montava a prévia. Sozinho, o
        // link cola uma vez e a prévia (o título e a imagem da vaga) vem da própria página
        await navigator.share({ title: titulo, url });
        return;
      } catch {
        // a pessoa fechou o menu: segue para copiar
      }
    }
    try {
      await navigator.clipboard.writeText(`${texto} ${url}`);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`, "_blank", "noopener");
    }
  }

  return (
    <Botao tamanho="sm" onClick={compartilhar}>
      {copiado ? <Check aria-hidden /> : <Share2 aria-hidden />}
      <span aria-live="polite">{copiado ? "Link copiado" : "Compartilhar"}</span>
    </Botao>
  );
}
