import "server-only";
import { nomeDaArea } from "@/lib/comunidade";
import { modeloDaFuncionalidade } from "@/lib/ia/funcionalidades";
import { revisarComentario } from "@/lib/ia/tarefas";
import { acessoFila } from "@/lib/servidor/filas";

// A comunidade (claude/plano-comunidade.md; migração 20280114120000): a IA revisa cada pergunta e cada resposta antes
// de aparecer (a mesma revisão dos comentários das vagas). Sem a IA ou com erro, fica pendente e a equipe decide em
// Admin › Comunidade.

export type EstadoDaRevisao = "publicada" | "retida" | "pendente";

/** O que a IA precisa saber: não é vaga, e perguntar se algo é golpe pode (reter só quem aplica o golpe). */
function contexto(area: string, tipo: "pergunta" | "resposta") {
  return (
    `Comunidade Publike (não é uma vaga): perguntas de trabalho de quem procura emprego, respondidas por pessoas ` +
    `experientes da área e pela equipe. Área: ${nomeDaArea(area)}. Perguntar ou explicar direitos, salário, escala, ` +
    `entrevista, currículo e cursos é normal e pode. Perguntar se algo é golpe, ou avisar que é golpe, pode: retenha ` +
    `só quem tenta aplicar um golpe ou chamar para fora. ` +
    (tipo === "pergunta" ? "É a pergunta." : "É a resposta a uma pergunta.")
  );
}

/** A IA revisa a pergunta ou a resposta pendente: publica ou retém (a equipe vê a retida). */
export async function moderarNaComunidade(tipo: "pergunta" | "resposta", id: string): Promise<EstadoDaRevisao> {
  const acesso = acessoFila();
  if (!acesso) return "pendente";
  const { cliente, chave } = acesso;
  const { data } = await cliente.rpc("servidor_comunidade_item", { p_chave: chave, p_tipo: tipo, p_id: id });
  const item = data?.[0];
  if (!item) return "pendente";
  if (item.estado !== "pendente") {
    return item.estado === "no_ar" || item.estado === "publicada" ? "publicada" : "retida";
  }
  try {
    const decisao = await revisarComentario(
      {
        texto: item.texto,
        vaga: contexto(item.area, tipo),
        respondendo: tipo === "resposta" ? item.pergunta.slice(0, 600) : null,
        de_quem_publicou: false,
      },
      await modeloDaFuncionalidade("revisao"),
    );
    const publicar = decisao.decisao === "aprovado";
    const { error } = await cliente.rpc("servidor_comunidade_moderar", {
      p_chave: chave,
      p_tipo: tipo,
      p_id: id,
      p_publicar: publicar,
      p_motivo: decisao.explicacao,
    });
    if (error) throw new Error(error.message);
    return publicar ? "publicada" : "retida";
  } catch (e) {
    console.error(`Publike: a IA não revisou a ${tipo} da comunidade:`, e instanceof Error ? e.message : e);
    return "pendente";
  }
}
