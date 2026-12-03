"use client";

import { useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { marcarAbertoAPropostas } from "@/lib/acoes/vitrine";

/**
 * O interruptor "Trabalhando, aberto a propostas" (migração 20271204120000): muda na hora e volta atrás se não salvar.
 * `claro`: sobre o fundo escuro do quadro da vitrine.
 */
export function AbertoAPropostas({ inicial, claro = false }: { inicial: boolean; claro?: boolean }) {
  const [ligado, setLigado] = useState(inicial);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);
  const [enviando, iniciar] = useTransition();

  function mudar() {
    const novo = !ligado;
    setLigado(novo);
    setAviso(null);
    iniciar(async () => {
      const r = await chamarAcao(() => marcarAbertoAPropostas(novo));
      if (!r.ok) {
        setLigado(!novo);
        setAviso({ erro: true, texto: "erro" in r && r.erro ? r.erro : "Não foi possível agora. Tente de novo." });
        return;
      }
      if ("mensagem" in r && r.mensagem) setAviso({ erro: false, texto: r.mensagem });
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={ligado}
          aria-labelledby="aberto-a-propostas"
          aria-describedby="aberto-a-propostas-texto"
          disabled={enviando}
          onClick={mudar}
          className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-pill border transition-colors disabled:opacity-60 ${
            ligado ? "border-transparent bg-ipe" : claro ? "border-white/40 bg-white/15" : "border-line-strong bg-surface-300"
          }`}
        >
          <span
            aria-hidden
            className={`inline-block size-5 rounded-pill bg-surface-100 shadow-card transition-transform ${
              ligado ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
        <div className="min-w-0">
          <p id="aberto-a-propostas" className="text-label">
            Trabalhando, aberto a propostas
          </p>
          <p id="aberto-a-propostas-texto" className={`text-body-sm ${claro ? "opacity-85" : "text-ink-muted"}`}>
            Já tem trabalho e topa ouvir uma proposta melhor? As empresas da aba Talentos veem o selo. A empresa em que
            você começou pelo Publike não vê.
          </p>
        </div>
      </div>
      {aviso && (
        <p role={aviso.erro ? "alert" : "status"} className={`text-body-sm ${aviso.erro ? "font-semibold" : ""}`}>
          {aviso.texto}
        </p>
      )}
    </div>
  );
}
