import { visaoDoPainel } from "@/lib/servidor/visao-do-painel";
import { TrocaDeVisao } from "./troca-de-visao";

/**
 * A troca do painel de quem contrata (simples ou completo), no alto de cada tela do painel, no computador e no celular.
 * Nas Mensagens, que no celular são uma tela de app, não aparece no celular.
 */
export async function TrocaNoAltoDoPainel() {
  const visao = await visaoDoPainel();
  if (!visao) return null;
  return (
    <div className="mb-6 [html[data-sem-linha-painel]_&]:max-lg:hidden print:hidden">
      <TrocaDeVisao visao={visao} />
    </div>
  );
}
