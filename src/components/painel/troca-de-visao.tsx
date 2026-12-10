"use client";

import { LayoutGrid, Zap } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { escolherVisaoDoPainel } from "@/lib/acoes/painel-simples";
import { NOVO_PAINEL_SIMPLES, PAGINAS_DO_SIMPLES, type VisaoDoPainel } from "@/lib/modo-painel";
import { ehNovidade } from "@/lib/novidade";

const AJUDA: Record<VisaoDoPainel, string> = {
  simples: "Só o essencial para contratar: candidatos, vagas e mensagens.",
  completo: "Etapas, quadro, entrevistas, resultados e ferramentas.",
};

/**
 * "Painel: Simples | Completo" (claude/plano-painel-simples-e-completo.md): no alto de cada tela do painel de quem
 * contrata, à vista no computador e no celular (no fim do menu, ela se perdia; pedido do Marcelo, 10/12). A escolha
 * fica guardada na conta (vale nos dois aparelhos); os dois painéis mexem nos mesmos candidatos.
 */
export function TrocaDeVisao({ visao }: { visao: VisaoDoPainel }) {
  const router = useRouter();
  const caminho = usePathname() ?? "/painel";
  const id = useId();
  const [atual, setAtual] = useState(visao);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  // a visão mudou no servidor (outra aba, outro aparelho): segue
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

  const opcao = (v: VisaoDoPainel, nome: string, Icone: typeof Zap) => (
    <button
      type="button"
      aria-pressed={atual === v}
      disabled={pendente}
      onClick={() => escolher(v)}
      title={AJUDA[v]}
      className={`flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-pill px-3.5 text-body-sm font-semibold transition-colors disabled:cursor-wait sm:flex-none ${
        atual === v ? "bg-ink text-surface-100" : "text-ink-muted hover:bg-surface-300 hover:text-ink"
      }`}
    >
      <Icone aria-hidden className="size-3.5 shrink-0" />
      {nome}
      {v === "simples" && atual !== "simples" && ehNovidade(NOVO_PAINEL_SIMPLES) && (
        <span className="rounded-pill bg-ipe px-1.5 text-[11px] leading-[18px] font-semibold text-ink">Novo</span>
      )}
    </button>
  );

  return (
    <div data-troca-de-visao className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5">
      <p className="text-body-sm text-ink-muted max-sm:hidden" aria-live="polite">
        {erro ? <span className="text-danger">{erro}</span> : AJUDA[atual]}
      </p>
      <span id={id} className="sr-only">
        Painel
      </span>
      <div
        role="group"
        aria-labelledby={id}
        className="flex shrink-0 gap-0.5 rounded-pill border border-line-strong bg-surface-100 p-0.5 max-sm:w-full"
      >
        {opcao("simples", "Simples", Zap)}
        {opcao("completo", "Completo", LayoutGrid)}
      </div>
      {erro && (
        <p className="w-full text-right text-body-sm text-danger sm:hidden" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}
