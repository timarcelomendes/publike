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

const NOME: Record<VisaoDoPainel, string> = { simples: "Painel simples", completo: "Painel completo" };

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
      className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-pill px-4 text-label font-semibold transition-colors disabled:cursor-wait sm:flex-none ${
        atual === v ? "bg-ink text-surface-100 shadow-sm" : "text-ink-muted hover:bg-surface-300 hover:text-ink"
      }`}
    >
      <Icone aria-hidden className="size-4 shrink-0" />
      {nome}
      {v === "simples" && atual !== "simples" && ehNovidade(NOVO_PAINEL_SIMPLES) && (
        <span className="rounded-pill bg-ipe px-1.5 text-[11px] leading-[18px] font-semibold text-ink">Novo</span>
      )}
    </button>
  );

  return (
    <div
      data-troca-de-visao
      className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pl-4"
    >
      <div className="min-w-0">
        <p id={id} className="text-label font-semibold text-ink">
          {NOME[atual]}
        </p>
        <p className="text-body-sm text-ink-muted" aria-live="polite">
          {erro ? <span className="text-danger">{erro}</span> : AJUDA[atual]}
        </p>
      </div>
      <div
        role="group"
        aria-labelledby={id}
        className="flex shrink-0 gap-1 rounded-pill border border-line-strong bg-surface-100 p-1"
      >
        {opcao("simples", "Simples", Zap)}
        {opcao("completo", "Completo", LayoutGrid)}
      </div>
    </div>
  );
}
