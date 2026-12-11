import { visaoDoPainel } from "@/lib/servidor/visao-do-painel";
import { TrocaDeVisao } from "./troca-de-visao";

/**
 * A troca do painel de quem contrata (simples ou completo). No computador, no alto de cada tela do painel; no celular,
 * no fim, depois do que importa (10/12/2026; Marcelo: no alto do celular ela vinha antes dos candidatos). Nas
 * Mensagens, que no celular são uma tela de app, não aparece no celular.
 */
export async function TrocaNoAltoDoPainel({ onde = "alto" }: { onde?: "alto" | "fim" }) {
  const visao = await visaoDoPainel();
  if (!visao) return null;
  return (
    <div
      className={`[html[data-sem-linha-painel]_&]:max-lg:hidden print:hidden ${
        onde === "alto" ? "mb-4 max-sm:hidden" : "mt-10 border-t border-line pt-5 sm:hidden"
      }`}
    >
      {onde === "fim" && <p className="mb-2 text-body-sm text-ink-muted">Ver o painel:</p>}
      <TrocaDeVisao visao={visao} />
    </div>
  );
}
