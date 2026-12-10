import { visaoDoPainel } from "@/lib/servidor/visao-do-painel";
import { TrocaDeVisao } from "./troca-de-visao";

/**
 * No celular, a troca do painel (simples ou completo) fica no fim de cada tela do painel de quem contrata (no
 * computador, ela fica no fim do menu). Nas Mensagens, que no celular são uma tela de app, não aparece.
 */
export async function TrocaNoFimDoPainel() {
  const visao = await visaoDoPainel();
  if (!visao) return null;
  return (
    <div className="mt-12 border-t border-line pt-6 lg:hidden [html[data-sem-linha-painel]_&]:hidden print:hidden">
      <TrocaDeVisao visao={visao} jeito="fim" />
    </div>
  );
}
