import "server-only";
import { cacheLife } from "next/cache";
import { cache } from "react";
import type {
  MinhaPergunta,
  PerguntaDaComunidade,
  PerguntaParaResponder,
  PerguntaRespondida,
} from "@/lib/comunidade";
import { MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { criarClientePublico, criarClienteServidor } from "@/lib/supabase/servidor";

// As leituras da comunidade (migração 20280114120000). Sem a migração (entre a publicação e a migração no banco),
// vazio: a tela mostra a comunidade começando, sem erro.

function falhou(o_que: string, error: { code?: string; message: string }) {
  if (error.code !== "PGRST202") console.error(`Publike: falha ao ler ${o_que} da comunidade:`, error.message);
}

/** As perguntas respondidas (da área e as gerais; sem área, todas). Aberta a quem não entrou. */
export async function perguntasRespondidas(area: string | null, limite = 30): Promise<PerguntaRespondida[]> {
  if (MODO_DEMO) return [];
  const { data, error } = await criarClientePublico().rpc("comunidade_perguntas", {
    p_area: area ?? undefined,
    p_limite: limite,
  });
  if (error) {
    falhou("as perguntas", error);
    return [];
  }
  return (data ?? []) as PerguntaRespondida[];
}

/** Uma pergunta com as respostas. Null: não existe, foi tirada ou quem olha não pode ver (a que espera resposta). */
export async function perguntaDaComunidade(id: string): Promise<PerguntaDaComunidade | null> {
  if (MODO_DEMO) return null;
  const cliente = (await obterUsuario()) ? await criarClienteServidor() : criarClientePublico();
  const { data, error } = await cliente.rpc("comunidade_pergunta", { p_id: id });
  if (error) {
    falhou("a pergunta", error);
    return null;
  }
  return (data as PerguntaDaComunidade | null) ?? null;
}

/**
 * A pergunta como quem não entrou vê (só a respondida), para o título da página e o Google. Igual para todo mundo;
 * guardada por uma hora (o prazo das páginas prontas, next.config.ts).
 */
export async function perguntaPublica(id: string): Promise<PerguntaDaComunidade | null> {
  "use cache";
  cacheLife("pagina");
  if (MODO_DEMO) return null;
  const { data, error } = await criarClientePublico().rpc("comunidade_pergunta", { p_id: id });
  if (error || !data) return null;
  return data as PerguntaDaComunidade;
}

/** As perguntas de quem entrou (a que espera resposta aparece no alto). */
export const minhasPerguntas = cache(async (): Promise<MinhaPergunta[]> => {
  if (MODO_DEMO || !(await obterUsuario())) return [];
  const { data, error } = await (await criarClienteServidor()).rpc("comunidade_minhas_perguntas");
  if (error) {
    falhou("as suas perguntas", error);
    return [];
  }
  return (data ?? []) as MinhaPergunta[];
});

/** Para as Referências (e a equipe): as perguntas das áreas delas que ainda não responderam. */
export const paraResponder = cache(async (): Promise<PerguntaParaResponder[]> => {
  if (MODO_DEMO || !(await obterUsuario())) return [];
  const { data, error } = await (await criarClienteServidor()).rpc("comunidade_para_responder", { p_limite: 10 });
  if (error) {
    falhou("as perguntas para responder", error);
    return [];
  }
  return (data ?? []) as PerguntaParaResponder[];
});
