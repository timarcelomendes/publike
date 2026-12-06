"use client";

import { Download, LoaderCircle, Share2 } from "lucide-react";
import { useState } from "react";
import { Botao } from "../ui/botao";

// "Postar no status" (Desafio Publike, fase 2): baixa o cartão (1080×1920) e abre o compartilhar do celular com a imagem
// (o WhatsApp aparece lá, com o Status). No computador, ou onde o navegador não compartilha arquivo, a imagem baixa.

export function PostarNoStatus({
  respostaId,
  texto,
  variante = "primario",
  className = "",
}: {
  respostaId: string;
  /** a frase que vai junto (com o link do desafio) */
  texto: string;
  variante?: "primario" | "secundario";
  className?: string;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [baixado, setBaixado] = useState(false);

  async function postar() {
    setErro(null);
    setOcupado(true);
    try {
      const resposta = await fetch(`/desafio/cartao/${respostaId}`);
      if (!resposta.ok) throw new Error(String(resposta.status));
      const imagem = await resposta.blob();
      const arquivo = new File([imagem], "desafio-publike.png", { type: "image/png" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo], text: `${texto} https://publike.org/desafio` });
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return;
        }
      }
      // sem o compartilhar com arquivo: baixa a imagem para postar depois
      const url = URL.createObjectURL(imagem);
      const a = document.createElement("a");
      a.href = url;
      a.download = "desafio-publike.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setBaixado(true);
    } catch {
      setErro("Não deu para montar a imagem agora. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <Botao variante={variante} onClick={postar} disabled={ocupado}>
        {ocupado ? (
          <LoaderCircle aria-hidden className="size-5 animate-spin" />
        ) : baixado ? (
          <Download aria-hidden className="size-5" />
        ) : (
          <Share2 aria-hidden className="size-5" />
        )}
        Postar no status
      </Botao>
      {baixado && (
        <p role="status" className="text-body-sm text-ink-muted">
          A imagem foi baixada. No WhatsApp, toque em Status, depois em adicionar, e escolha a imagem.
        </p>
      )}
      {erro && (
        <p role="alert" className="text-body-sm text-danger">
          {erro}
        </p>
      )}
    </div>
  );
}
