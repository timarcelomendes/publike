"use client";

import { usePathname, useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { escolherVisaoDoPainel } from "@/lib/acoes/painel-simples";
import { NOVO_PAINEL_SIMPLES, PAGINAS_DO_SIMPLES, type VisaoDoPainel } from "@/lib/modo-painel";
import { ehNovidade } from "@/lib/novidade";

const AJUDA: Record<VisaoDoPainel, string> = {
  simples: "Só o que você precisa para contratar. O completo tem etapas, quadro, entrevistas e resultados.",
  completo: "Etapas, quadro, entrevistas, resultados e ferramentas. O simples tem só o essencial para contratar.",
};

/**
 * "Painel: Simples | Completo" (claude/plano-painel-simples-e-completo.md): no fim do menu, no computador, e no fim das
 * telas do painel, no celular. A escolha fica guardada na conta (vale nos dois aparelhos); os dois painéis mexem nos
 * mesmos candidatos.
 */
export function TrocaDeVisao({ visao, jeito = "menu" }: { visao: VisaoDoPainel; jeito?: "menu" | "fim" }) {
  const router = useRouter();
  const caminho = usePathname() ?? "/painel";
  const id = useId();
  const [atual, setAtual] = useState(visao);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  // a visão mudou no servidor (a troca no outro lugar da tela, outra aba): segue
  const [doServidor, setDoServidor] = useState(visao);
  if (doServidor !== visao) {
    setDoServidor(visao);
    setAtual(visao);
  }

  function escolher(v: VisaoDoPainel) {
    if (v === atual || pendente) return;
    setErro(null);
    setAtual(v);
    iniciar(async () => {
      const r = await chamarAcao(() => escolherVisaoDoPainel(v));
      if (!r.ok) {
        setAtual(visao);
        setErro(r.erro);
        return;
      }
      // no simples, a página aberta que ele não tem (uma ferramenta do completo) dá lugar aos candidatos
      if (v === "simples" && caminho !== "/painel" && !PAGINAS_DO_SIMPLES.some((p) => caminho.startsWith(p))) {
        router.push("/painel");
      }
    });
  }

  const opcao = (v: VisaoDoPainel, nome: string) => (
    <button
      type="button"
      aria-pressed={atual === v}
      disabled={pendente}
      onClick={() => escolher(v)}
      className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[6px] px-3 text-label transition-colors disabled:cursor-wait ${
        atual === v ? "bg-ink text-surface-100" : "text-ink-muted hover:bg-surface-300 hover:text-ink"
      }`}
    >
      {nome}
      {v === "simples" && atual !== "simples" && ehNovidade(NOVO_PAINEL_SIMPLES) && (
        <span className="rounded-pill border border-line-strong px-1.5 text-[11px] leading-[18px] font-semibold">Novo</span>
      )}
    </button>
  );

  return (
    <div
      data-menu-some
      data-troca-de-visao
      className={`flex flex-col gap-1.5 ${jeito === "fim" ? "mx-auto w-full max-w-md text-center" : ""}`}
    >
      <p id={id} className={`text-body-sm font-semibold text-ink-muted ${jeito === "menu" ? "px-3" : ""}`}>
        Painel
      </p>
      <div
        role="group"
        aria-labelledby={id}
        className="flex gap-0.5 rounded-md border border-line-strong bg-surface-200 p-0.5"
      >
        {opcao("simples", "Simples")}
        {opcao("completo", "Completo")}
      </div>
      <p className={`text-body-sm text-ink-muted ${jeito === "menu" ? "px-3" : ""}`} aria-live="polite">
        {erro ? <span className="text-danger">{erro}</span> : AJUDA[atual]}
      </p>
    </div>
  );
}
