"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { classesBotao } from "@/components/ui/botao";

/**
 * "Compartilhar" de uma vaga no painel simples: no celular, o menu do sistema (com o WhatsApp e os grupos); no
 * computador, copia o link. A origem vai no link (Admin › Campanhas), como no botão da página da vaga.
 */
export function CompartilharVaga({ id, titulo }: { id: string; titulo: string }) {
  const [copiado, setCopiado] = useState(false);

  async function compartilhar() {
    const url = `${window.location.origin}/anuncio/${id}?utm_source=compartilhar&utm_campaign=anuncio`;
    const texto = `Vaga de ${titulo} no Publike. Candidate-se pelo link:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo, text: texto, url });
        return;
      } catch {
        // fechou o menu do sistema: segue para copiar
      }
    }
    try {
      await navigator.clipboard.writeText(`${texto} ${url}`);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`, "_blank", "noopener");
    }
  }

  return (
    <button
      type="button"
      onClick={compartilhar}
      aria-label={copiado ? "Link copiado" : `Compartilhar a vaga ${titulo}`}
      title={copiado ? "Link copiado" : "Compartilhar"}
      className={classesBotao("secundario", "sm", "px-0 min-w-10")}
    >
      {copiado ? <Check aria-hidden /> : <Share2 aria-hidden />}
      <span aria-live="polite" className="sr-only">
        {copiado ? "Link copiado" : ""}
      </span>
    </button>
  );
}
