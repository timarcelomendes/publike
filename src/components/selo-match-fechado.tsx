"use client";

import { useRouter } from "next/navigation";
import { pedirEntrar } from "./folha-de-entrar";

// Para quem está sem conta, no cartão da vaga, no lugar do % de match (11/11/2026: chamar para entrar, "quer ver se
// combina com você?"): "?%"; o toque abre a folha de entrar e, de volta à mesma lista, cada vaga mostra o % de verdade
// (com o currículo preenchido). Sem cadeado: é grátis, e o cadeado dava a ideia de que era pago.

const DICA = "Entre grátis e veja o quanto esta vaga combina com você";

function useEntrarParaVer() {
  const router = useRouter();
  return () => {
    const proximo = `${window.location.pathname}${window.location.search}`;
    const pediu = pedirEntrar({
      proximo,
      titulo: "Veja o quanto cada vaga combina com você",
      texto: "É grátis. Depois de entrar, cada vaga mostra o % de match com o seu currículo.",
    });
    if (!pediu) router.push(`/entrar?next=${encodeURIComponent(proximo)}`);
  };
}

/** Na grade e na lista: o selo "Ver % de match", com o contorno do selo de match. */
export function SeloMatchFechado({ className = "" }: { className?: string }) {
  const entrar = useEntrarParaVer();
  return (
    <button
      type="button"
      data-funil="match"
      title={DICA}
      onClick={entrar}
      className={`relative z-10 inline-flex min-h-9 shrink-0 items-center rounded-pill border border-cerrado-text px-2.5 text-caption whitespace-nowrap text-cerrado-text uppercase transition-colors hover:bg-cerrado hover:text-on-cerrado ${className}`}
    >
      <span aria-hidden>Ver % de match</span>
      <span className="sr-only">{DICA}</span>
    </button>
  );
}
