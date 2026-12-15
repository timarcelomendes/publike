"use client";

import { ThumbsUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { marcarAjudou } from "@/lib/acoes/comunidade";

/**
 * O "Ajudou" de uma resposta: marca e desmarca na hora (volta se o servidor recusar). Quem não entrou vai para o entrar
 * e volta à pergunta.
 */
export function BotaoAjudou({
  respostaId,
  perguntaId,
  marcado,
  total,
  logado,
}: {
  respostaId: string;
  perguntaId: string;
  marcado: boolean;
  total: number;
  logado: boolean;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState({ marcado, total });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function tocar() {
    if (!logado) {
      router.push(`/entrar?next=${encodeURIComponent(`/comunidade/${perguntaId}`)}`);
      return;
    }
    const antes = estado;
    setErro(null);
    setEstado({ marcado: !antes.marcado, total: Math.max(0, antes.total + (antes.marcado ? -1 : 1)) });
    iniciar(async () => {
      const r = await chamarAcao(() => marcarAjudou(respostaId, perguntaId));
      if (r.ok && "ajudou" in r) setEstado({ marcado: r.ajudou, total: r.total });
      else {
        setEstado(antes);
        if (!r.ok) {
          if ("ir" in r && r.ir) router.push(r.ir);
          else setErro(r.erro);
        }
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <button
        type="button"
        onClick={tocar}
        disabled={pendente}
        aria-pressed={estado.marcado}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-pill border px-3.5 text-label transition-colors disabled:opacity-70 ${
          estado.marcado
            ? "border-cerrado bg-cerrado text-on-cerrado"
            : "border-line-strong bg-surface-200 text-ink hover:bg-surface-300"
        }`}
      >
        <ThumbsUp aria-hidden className={`size-4 ${estado.marcado ? "fill-current" : ""}`} />
        Ajudou
        {estado.total > 0 && (
          <span className="tabular-nums">
            {estado.total}
            <span className="sr-only">{estado.total === 1 ? " pessoa marcou" : " pessoas marcaram"}</span>
          </span>
        )}
      </button>
      <span className="text-body-sm text-ink-muted" role={erro ? "alert" : undefined}>
        {erro ?? (estado.marcado ? "Obrigado por avisar." : "Diga se a resposta te ajudou")}
      </span>
    </div>
  );
}
