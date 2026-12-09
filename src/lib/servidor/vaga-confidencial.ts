import "server-only";
import { updateTag } from "next/cache";
import { TAG_VAGAS_NO_AR } from "./paginas-busca";

/**
 * A vaga salva como "Empresa confidencial" (migração 20271230120000): limpa na hora as listas guardadas por 15
 * minutos e o quadro de vagas da empresa. Sem isto, a vaga que era aberta e virou confidencial ainda saía com o nome
 * da empresa nessas listas (09/12/2026, a página de Senador Canedo). Só numa Server Action (updateTag).
 */
export function limparListasDaConfidencial(conta: string | null) {
  updateTag(TAG_VAGAS_NO_AR);
  if (conta) updateTag(`vagas-da-empresa-${conta}`);
}
