"use server";

import { diaADiaDoFormulario } from "@/lib/jeito-de-trabalhar";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { MOTIVOS_DENUNCIA_CONVERSA } from "@/lib/constantes";
import { obterUsuario } from "@/lib/dados";
import { mensagemDeErro } from "@/lib/erros";
import { processarFilas } from "@/lib/servidor/filas";
import { acessoDaEquipe } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { EstadoForm, Resultado } from "@/lib/tipos";
import { errosPorCampo, lerAnuncio, lerDenuncia, registroDoAnuncio, UUID } from "@/lib/validacao";
import { salvarTriagem } from "@/lib/servidor/triagem";
import { gravarVaga } from "@/lib/servidor/comeca-ja";
import { conferirExigencias, declaracaoGravada } from "@/lib/servidor/exigencias";
import { ajustarErros, completarAnuncio } from "@/lib/servidor/completar-anuncio";
import { limparListasDaConfidencial } from "@/lib/servidor/vaga-confidencial";
import { LIMITE_CONVERSA_MODERACAO } from "@/lib/conversa-moderacao";

export async function denunciarAnuncio(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const leitura = lerDenuncia(formData);
  if (!leitura.success) {
    return { ok: false, erro: "Escolha o motivo da denúncia.", erros: errosPorCampo(leitura.error) };
  }
  const d = leitura.data;
  if (!UUID.test(d.anuncio_id)) return { ok: false, erro: "Anúncio não encontrado." };

  const usuario = await obterUsuario();
  if (!usuario) redirect(`/entrar?next=${encodeURIComponent(`/anuncio/${d.anuncio_id}/denunciar`)}`);

  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("denuncias")
    .insert({ anuncio_id: d.anuncio_id, motivo: d.motivo, detalhes: d.detalhes });
  if (error) {
    if (error.code === "23505") {
      return { ok: true, mensagem: "Você já tinha denunciado este anúncio. A moderação vai analisar." };
    }
    if (error.code === "42501") return { ok: false, erro: "Não dá para denunciar este anúncio (ele é seu?)." };
    return { ok: false, erro: mensagemDeErro(error) };
  }
  after(processarFilas);
  return { ok: true, mensagem: "Denúncia enviada. Obrigado por cuidar da comunidade." };
}

/**
 * A denúncia de uma pessoa pela conversa do site (migração 20271102120000; 29/11/2026, Marcelo: "deixar um botão, opção
 * para denunciar, mas precisa deixar claro que deve ser usado para situações reais"). Quando a pessoa denunciada publicou
 * a vaga da conversa, a vaga recebe a denúncia também (é o que a tira do ar quando várias pessoas denunciam). Com
 * `bloquear`, quem denunciou também não quer mais negociar com ela.
 */
export async function denunciarConversa(dados: {
  outroId: string;
  motivo: string;
  detalhes?: string;
  anuncioId?: string | null;
  bloquear?: boolean;
}): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const outro = String(dados?.outroId ?? "");
  if (!UUID.test(outro)) return { ok: false, erro: "Não achamos essa conversa." };
  if (!MOTIVOS_DENUNCIA_CONVERSA.some((m) => m.valor === dados.motivo)) return { ok: false, erro: "Escolha o que aconteceu." };
  const detalhes = String(dados.detalhes ?? "").trim().slice(0, 2000);
  if (dados.motivo === "outro" && detalhes.length < 10)
    return { ok: false, erro: "Conte o que aconteceu, em poucas palavras." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para denunciar.", ir: `/entrar?next=/painel/conversas/${outro}` };
  const anuncio = dados.anuncioId && UUID.test(dados.anuncioId) ? dados.anuncioId : null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("denunciar_conversa", {
    p_outro: outro,
    p_motivo: dados.motivo,
    p_detalhes: detalhes || null,
    p_anuncio: anuncio,
  });
  if (error) {
    if (error.code === "PGRST202")
      return { ok: false, erro: "A denúncia pela conversa ainda não está no ar. Tente de novo daqui a pouco." };
    return { ok: false, erro: mensagemDeErro(error) };
  }
  let bloqueio = "";
  if (dados.bloquear) {
    const b = await supabase.rpc("bloquear_pessoa", { p_outro: outro, p_bloquear: true });
    bloqueio = b.error
      ? " Não deu para bloquear agora: tente de novo daqui a pouco."
      : " Essa pessoa não consegue mais curtir seus anúncios nem dar match com você.";
  }
  after(processarFilas);
  refresh();
  const naVaga = (data as { na_vaga?: boolean } | null)?.na_vaga === true;
  return {
    ok: true,
    mensagem: `Denúncia enviada. A equipe do Publike vai analisar${naVaga ? ", e a vaga também recebeu a denúncia" : ""}.${bloqueio}`,
  };
}

/** Admin › Denúncias › Conversas: a equipe decide a denúncia (procede, não procede, ou reabre), com uma nota. */
export async function resolverDenunciaConversa(
  id: number,
  status: "procedente" | "improcedente" | "aberta",
  nota?: string,
): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!Number.isSafeInteger(id) || id <= 0 || !["procedente", "improcedente", "aberta"].includes(status))
    return { ok: false, erro: "Pedido inválido." };
  const acesso = await acessoDaEquipe(["/admin/denuncias"]);
  if (!acesso) return { ok: false, erro: "Só a moderação pode fazer isso.", ir: "/entrar?next=/admin/denuncias" };
  const { error } = await acesso.cliente.rpc("admin_resolver_denuncia_conversa", {
    p_id: id,
    p_status: status,
    p_nota: (nota ?? "").trim().slice(0, 500) || null,
  });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  refresh();
  return {
    ok: true,
    mensagem:
      status === "procedente"
        ? "Marcada como procedente. Tire a vaga do ar ou suspenda a conta pela página dela, se ainda não fez."
        : status === "improcedente"
          ? "Marcada como não procedente."
          : "Denúncia reaberta.",
  };
}

/** Admin (no computador dele) ou moderador: remover (com motivo para quem publicou) ou liberar. */
export async function moderarAnuncio(id: string, decisao: "remover" | "liberar", nota?: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(id) || !["remover", "liberar"].includes(decisao)) return { ok: false, erro: "Pedido inválido." };
  const acesso = await acessoDaEquipe(["/admin/denuncias", "/admin/anuncios"]);
  if (!acesso) return { ok: false, erro: "Só a moderação pode fazer isso.", ir: "/entrar?next=/admin/denuncias" };

  const motivo = (nota ?? "").trim().slice(0, 500) || null;
  const { error } = await acesso.cliente.rpc("moderar_anuncio", { p_anuncio: id, p_decisao: decisao, p_nota: motivo });
  if (error) return { ok: false, erro: mensagemDeErro(error) };

  after(processarFilas);
  revalidatePath("/");
  refresh();
  return {
    ok: true,
    mensagem: decisao === "remover" ? "Anúncio removido. Quem publicou recebe o aviso." : "Pronto: anúncio no ar e denúncias fechadas.",
  };
}

/** Correção de um anúncio pela moderação (o tipo e o autor não mudam). */
export async function salvarAnuncioDaEquipe(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const id = formData.get("id");
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, erro: "Anúncio não encontrado." };
  const acesso = await acessoDaEquipe(["/admin/denuncias", "/admin/anuncios"]);
  if (!acesso) return { ok: false, erro: "Só a moderação pode fazer isso." };

  // como na publicação: a confidencial (sem CEP, endereço nem pino na tela) fica no meio do bairro ou no centro da
  // cidade, e sem ponto no mapa vale o meio do bairro (09/12/2026: marcar "Empresa confidencial" aqui travava em
  // "Marque no mapa a região do trabalho", porque o mapa sai da tela e o ponto não vinha)
  const trocas = await completarAnuncio(formData);
  // a moderação corrige o anúncio de outra pessoa: o link de qualquer site vale (o banco só confere o link que muda)
  const leitura = lerAnuncio(formData, { equipe: true });
  if (!leitura.ok)
    return { ok: false, erro: "Confira os campos marcados.", erros: ajustarErros(leitura.erros, trocas) };
  const d = leitura.dados;
  // o trecho que a lei não deixa: vale a vaga afirmativa (ou a natureza) que a empresa declarou; a equipe só tira
  const travada = await conferirExigencias(formData, d, {
    equipe: true,
    lerAntes: () => declaracaoGravada(acesso.cliente, id),
  });
  if (travada) return travada;
  const diaADia = diaADiaDoFormulario(formData, d.tipo);
  const { data, error } = await gravarVaga({ ...registroDoAnuncio(d), ...(diaADia ? { dia_a_dia: diaADia } : {}) }, (r) =>
    acesso.cliente.from("anuncios").update(r).eq("id", id).select("id, autor_id"),
  );
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  if (!data?.length) return { ok: false, erro: "Anúncio não encontrado." };
  if (d.tipo === "vaga" && d.contratante_confidencial) limparListasDaConfidencial(data[0].autor_id);
  await salvarTriagem(acesso.cliente, id, d.triagem);

  revalidatePath("/");
  redirect(`/admin/anuncios/${id}?salvo=1`);
}

/** Conversa com a moderação (migração 20270405120000): quem publicou explica o anúncio em análise ou removido. */
export async function explicarParaModeracao(anuncioId: string, texto: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Pedido inválido." };
  const limpo = texto.trim();
  if (!limpo) return { ok: false, erro: "Escreva a explicação." };
  if (limpo.length > LIMITE_CONVERSA_MODERACAO) return { ok: false, erro: `Use até ${LIMITE_CONVERSA_MODERACAO} letras.` };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: `/entrar?next=/anuncio/${anuncioId}` };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("explicar_para_moderacao", { p_anuncio: anuncioId, p_texto: limpo });
  if (error?.code === "PGRST202") return { ok: false, erro: "A conversa com a moderação ainda não está pronta. Tente mais tarde." };
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  after(processarFilas);
  refresh();
  return { ok: true, mensagem: "Enviado. A moderação lê antes de decidir, e você recebe um aviso quando ela responder." };
}

/** A moderação pergunta a quem publicou (chega no sino, no celular e no e-mail). */
export async function perguntarAoAnunciante(anuncioId: string, texto: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Pedido inválido." };
  const limpo = texto.trim();
  if (limpo.length < 3) return { ok: false, erro: "Escreva a pergunta." };
  if (limpo.length > LIMITE_CONVERSA_MODERACAO) return { ok: false, erro: `Use até ${LIMITE_CONVERSA_MODERACAO} letras.` };
  const acesso = await acessoDaEquipe(["/admin/denuncias", "/admin/anuncios"]);
  if (!acesso) return { ok: false, erro: "Só a moderação pode fazer isso.", ir: "/entrar?next=/admin/denuncias" };
  const { error } = await acesso.cliente.rpc("perguntar_ao_anunciante", { p_anuncio: anuncioId, p_texto: limpo });
  if (error?.code === "PGRST202")
    return { ok: false, erro: "Rode antes a migração 20270405120000_conversa_da_moderacao.sql." };
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  after(processarFilas);
  refresh();
  return { ok: true, mensagem: "Pergunta enviada para o sino e o e-mail de quem publicou." };
}

/**
 * As horas que a moderação pode escolher para a remoção agendada (14/11/2026, Marcelo: "em 7h, 3h e 24h"; 15/11:
 * "Preciso das opções de 3 e 7 dias"). O banco aceita até 168 horas (7 dias).
 */
const HORAS_DA_REMOCAO = [3, 7, 24, 72, 168];

/**
 * Agenda a saída do ar (migração 20270525120000). Quem publicou recebe o aviso na conversa da moderação (sino, celular
 * e e-mail), com a hora; na hora marcada, o robô remove como o botão Remover.
 */
export async function agendarRemocao(
  anuncioId: string,
  horas: number,
  nota: string,
  soSemResposta: boolean,
): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId) || !HORAS_DA_REMOCAO.includes(horas)) return { ok: false, erro: "Pedido inválido." };
  const acesso = await acessoDaEquipe(["/admin/denuncias", "/admin/anuncios"]);
  if (!acesso) return { ok: false, erro: "Só a moderação pode fazer isso.", ir: "/entrar?next=/admin/denuncias" };
  const motivo = nota.trim().slice(0, 500) || null;
  const { data, error } = await acesso.cliente.rpc("agendar_remocao", {
    p_anuncio: anuncioId,
    p_horas: horas,
    p_nota: motivo,
    p_so_sem_resposta: soSemResposta,
  });
  if (error?.code === "PGRST202") return { ok: false, erro: "Rode antes a migração 20270525120000_remocao_agendada.sql." };
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  const quando = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(String((data as { remover_em?: string } | null)?.remover_em ?? Date.now())));
  const aviso = soSemResposta
    ? `Olá! Aqui é da equipe do Publike. Este anúncio sai do ar em ${quando} se os candidatos continuarem sem resposta. Para ele continuar no ar, responda cada pessoa em Painel › Candidatos (Chamar para entrevista ou Não seguir).`
    : `Olá! Aqui é da equipe do Publike. Este anúncio sai do ar em ${quando}.${motivo ? ` Motivo: ${motivo}` : ""}`;
  const { error: e2 } = await acesso.cliente.rpc("perguntar_ao_anunciante", { p_anuncio: anuncioId, p_texto: aviso });
  if (e2) console.error("Publike: a remoção foi agendada, mas o aviso não saiu:", e2.message);
  after(processarFilas);
  refresh();
  return {
    ok: true,
    mensagem: e2
      ? `Agendada para ${quando}. O aviso para quem publicou não saiu; mande pela conversa.`
      : `Agendada para ${quando}. Quem publicou recebeu o aviso.`,
  };
}

/** Desfaz a remoção agendada. */
export async function cancelarRemocao(anuncioId: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Pedido inválido." };
  const acesso = await acessoDaEquipe(["/admin/denuncias", "/admin/anuncios"]);
  if (!acesso) return { ok: false, erro: "Só a moderação pode fazer isso.", ir: "/entrar?next=/admin/denuncias" };
  const { error } = await acesso.cliente.rpc("cancelar_remocao", { p_anuncio: anuncioId });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  refresh();
  return { ok: true, mensagem: "Remoção cancelada." };
}

/**
 * Desfaz o "Dispensar denúncias" (migração 20270527120000): as denúncias dispensadas voltam a abertas e o anúncio volta
 * para a fila.
 */
export async function reabrirDenuncias(anuncioId: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Pedido inválido." };
  const acesso = await acessoDaEquipe("/admin/denuncias");
  if (!acesso) return { ok: false, erro: "Só a moderação pode fazer isso.", ir: "/entrar?next=/admin/denuncias" };
  const { data, error } = await acesso.cliente.rpc("reabrir_denuncias", { p_anuncio: anuncioId });
  if (error?.code === "PGRST202") return { ok: false, erro: "Rode antes a migração 20270527120000_historico_da_moderacao.sql." };
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  refresh();
  const n = Number(data ?? 0);
  return { ok: true, mensagem: n === 1 ? "Denúncia reaberta: o anúncio voltou para a fila." : `${n} denúncias reabertas: o anúncio voltou para a fila.` };
}
