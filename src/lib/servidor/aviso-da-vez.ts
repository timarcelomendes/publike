import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { TextoDoConvite } from "@/components/recados/convite-recado";
import { pedidoDaLocalizacao } from "@/components/local/localizacao-da-pagina";
import { COOKIE_CONVITE_RECADO, conviteRecadoFechado } from "@/lib/convite-recado";
import { listarMeusAnuncios, obterUsuario } from "@/lib/dados";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { agoraDaRequisicao } from "@/lib/tempo";
import { dadosDaLinha } from "./linha";
import { perfilDeUso, type PerfilDeUso } from "./perfil-de-uso";

/**
 * Um aviso por vez no alto da home de quem entrou (04/12/2026, claude/plano-redesenho-para-o-publico.md: antes da
 * primeira vaga vinham, um embaixo do outro, o convite do primeiro post, o da localização, os cursos e a pergunta da
 * conquista, e a primeira vaga ficava quase duas telas para baixo). Na ordem: a conquista a confirmar (a empresa
 * espera), a localização (as distâncias da lista dependem dela), o primeiro post e, sem nenhum, os cursos grátis.
 * Os que esperam aparecem numa próxima visita, quando o da vez for respondido ou adiado. Quem contrata e tem vaga no
 * ar abre o Início pelo "Para fazer" (faixa-de-quem-contrata.tsx): nenhum outro aviso em cima dele.
 */
export type AvisoDaVez = "conquista" | "parafazer" | "localizacao" | "recado" | "cursos";

export const avisoDaVez = cache(async (chaveDaLinha: string): Promise<AvisoDaVez> => {
  const d = await dadosDaLinha(chaveDaLinha).catch(() => null);
  if (d && (d.conquistasPendentes.length > 0 || (d.perguntasDeResposta?.length ?? 0) > 0)) return "conquista";
  if ((await perfilDeUso().catch(() => null)) === "contratar") {
    const agora = await agoraDaRequisicao();
    const noAr = (await listarMeusAnuncios().catch(() => [])).some(
      (a) => a.tipo === "vaga" && a.status === "ativo" && new Date(a.expira_em).getTime() > agora,
    );
    if (noAr) return "parafazer";
  }
  if ((await pedidoDaLocalizacao().catch(() => null))?.aparece) return "localizacao";
  if (await conviteDoRecado().catch(() => null)) return "recado";
  return "cursos";
});

const TEXTOS_DO_CONVITE: Record<PerfilDeUso, TextoDoConvite> = {
  trabalho: {
    pedido: "Conte o que você procura.",
    exemplo: "Tenho experiência como garçom e procuro vaga aqui perto.",
    quemVe: "Quem contrata perto de você vê.",
  },
  servicos: {
    pedido: "Conte o serviço que você faz.",
    exemplo: "Sou eletricista e atendo aqui no bairro. Orçamento sem compromisso.",
    quemVe: "Quem precisa do serviço perto de você vê.",
  },
  contratar: {
    pedido: "Conte quem você está contratando.",
    exemplo: "Estamos contratando auxiliar de cozinha para o fim de semana.",
    quemVe: "Quem procura trabalho perto de você vê.",
  },
};

/**
 * O convite para o primeiro recado (em cima do campo): só para a conta que nunca deixou recado e
 * que não tocou em "Agora não" há pouco. O texto segue o uso da conta.
 */
export const conviteDoRecado = cache(async (): Promise<TextoDoConvite | null> => {
  const [usuario, jar, agora] = await Promise.all([obterUsuario(), cookies(), agoraDaRequisicao()]);
  if (!usuario || conviteRecadoFechado(jar.get(COOKIE_CONVITE_RECADO)?.value, agora)) return null;
  // os recados da própria conta (para a dona, também os em revisão)
  const [{ data, error }, uso] = await Promise.all([
    (await criarClienteServidor()).rpc("recados_do_perfil", { p_perfil: usuario.id, p_limite: 1 }),
    perfilDeUso(),
  ]);
  // sem dar para saber (ou já escreveu), sem convite
  if (error || (data ?? []).length > 0) return null;
  return TEXTOS_DO_CONVITE[uso];
});
