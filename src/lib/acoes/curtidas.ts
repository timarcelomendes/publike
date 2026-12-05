"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { after } from "next/server";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { categoria as categoriaDe, ETAPAS_CANDIDATO, etapasPermitidas, type EtapaCandidato } from "@/lib/constantes";
import { contatoDoMatch, faltaContatoParaAceitar, obterMeuPerfil, obterUsuario, perfilCompleto } from "@/lib/dados";
import { linkDoMatch, mensagemComLink } from "@/lib/link-do-match";
import { mensagemDeErro, precisaCompletarPerfil } from "@/lib/erros";
import { marcarConversao } from "@/lib/servidor/conversao";
import { processarFilas } from "@/lib/servidor/filas";
import { curriculoDeQuemCurte } from "@/lib/servidor/curriculo-de-quem-curte";
import { registrarIndicacaoDaCurtida } from "@/lib/servidor/indicacao";
import { lerCandidatosNovos } from "@/lib/servidor/triagem-automatica";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { EstadoForm, Resultado } from "@/lib/tipos";
import { lerDesfazerMatch, normalizarWhatsapp, temContato, UUID } from "@/lib/validacao";
import { lerRespostas, perguntasDoBanco, type Respostas } from "@/lib/vaga-extra";
import { salvarBusca } from "./buscas";
import { marcarMotivoSaida } from "./processo";
import { contarCurtidaDoImpulso } from "./impulso";
import { avisarMetaDaCandidatura } from "@/lib/servidor/meta-conversoes";

const RESPONDER = (anuncioId: string) => `/anuncio/${anuncioId}?responder=1`;

/** O aviso de vaga nova ligado sozinho na primeira curtida (o balão mostra e deixa parar). */
export type AvisoLigado = { id: number; area: string };
export type ResultadoCurtida = Resultado & {
  aviso?: AvisoLigado | null;
  /**
   * contato direto (o match sai na hora): o WhatsApp e o e-mail de quem publicou e a mensagem pronta, para a tela
   * sugerir chamar já (05/11/2026)
   */
  contato?: ContatoDaCurtida | null;
  /** deu match (curtindo ou curtindo de novo): a conversa com quem publicou, que a tela abre sozinha no Chat */
  conversa?: ConversaDoMatch | null;
  /**
   * falta o WhatsApp de quem curte (o perfil nasceu sozinho pela rede, claude/plano-perfil-sem-cadastro.md): o quadro
   * da vaga pede o número ali mesmo e curte junto; o cartão leva à vaga (`ir`)
   */
  pedirWhatsapp?: boolean;
  /**
   * quem curtiu a vaga é pessoa e não tem currículo: a tela pede logo depois da curtida (12/11/2026,
   * claude/plano-mais-curriculos.md)
   */
  semCurriculo?: boolean;
  /** a curtida virou interesse sem currículo (ainda não é candidatura) */
  interesse?: boolean;
};

/** Com quem é a conversa do match (o mesmo pedido do Chat do canto). */
export type ConversaDoMatch = { outroId: string; outroNome: string; titulo: string };

/** O contato de quem publicou logo depois de curtir (só quando já deu match) e a mensagem pronta. */
export type ContatoDaCurtida = {
  whatsapp: string | null;
  email: string | null;
  mensagem: string;
  perfilId: string;
  /** quem publicou: o "Conversar pelo chat" abre a conversa com ela */
  autorId: string | null;
  autorNome: string | null;
  titulo: string;
  /** a vaga é só pelo chat do Publike: sem o WhatsApp nem o e-mail de quem publicou; a conversa é no chat */
  soChat: boolean;
};

// uma vez por navegador: quem parou o aviso (ou já tinha busca com aviso) não ganha outro
const COOKIE_AVISO_AUTO = "publike_aviso_auto";

/**
 * Na primeira curtida de vaga de uma pessoa sem nenhuma busca com aviso: liga o aviso de vaga nova da área da
 * vaga, perto de onde ela mora (o mesmo `salvarBusca` do "Me avise"). Vaga em "Outros" não liga (não há área).
 */
async function avisoDaPrimeiraCurtida(
  supabase: Awaited<ReturnType<typeof criarClienteServidor>>,
  categoria: string | null,
): Promise<AvisoLigado | null> {
  const jar = await cookies();
  if (jar.get(COOKIE_AVISO_AUTO) || !categoria || categoria === "outros") return null;
  const perfil = await obterMeuPerfil().catch(() => null);
  if (perfil?.tipo !== "pessoa") return null;
  const marcar = () => jar.set(COOKIE_AVISO_AUTO, "1", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const { count } = await supabase.from("buscas_salvas").select("id", { count: "exact", head: true });
  if (count === null || count > 0) {
    if (count) marcar();
    return null;
  }
  const r = await salvarBusca(`/?tipo=vaga&categoria=${categoria}`);
  if (!r.ok || !r.id) return null;
  marcar();
  return { id: r.id, area: categoriaDe(categoria).nome };
}

type AlvoDaCurtida = { tipo: string; titulo: string; autor_id: string } | null;

/** "Deu match!": na vaga só pelo chat, a conversa é no chat; nas outras, o contato já está liberado. */
function mensagemDoMatch(contato: ContatoDaCurtida | null) {
  return contato?.soChat
    ? "Deu match! A conversa é pelo chat do Publike."
    : "Deu match! O contato já está liberado: chame no WhatsApp.";
}

/**
 * Deu match na hora (contato direto, curtindo ou curtindo de novo): o contato de quem publicou com a mensagem pronta
 * e a conversa que a tela abre sozinha no Chat. A conversa não depende do contato: sem ele (ou se a leitura falhar),
 * a conversa abre do mesmo jeito. `comCurriculo`: o currículo de quem curtiu está à mostra, e o link dele vai na
 * mensagem (só na vaga).
 */
async function oQueAbreNoMatch(
  anuncioId: string,
  perfilId: string,
  alvo: AlvoDaCurtida,
  comCurriculo = false,
): Promise<{ contato: ContatoDaCurtida | null; conversa: ConversaDoMatch | null }> {
  const supabase = await criarClienteServidor();
  const anuncio =
    alvo ?? (await supabase.from("anuncios").select("tipo, titulo, autor_id").eq("id", anuncioId).maybeSingle()).data;
  const c = await contatoDoMatch(anuncioId).catch(() => null);
  const servico = anuncio?.tipo === "servico";
  const titulo = anuncio?.titulo ?? "";
  const autorId = c?.autorId ?? anuncio?.autor_id ?? null;
  let autorNome = c?.autorNome ?? null;
  if (autorId && !autorNome) {
    const { data: autor } = await supabase.from("perfis").select("nome").eq("id", autorId).maybeSingle();
    autorNome = autor?.nome ?? null;
  }
  const contato: ContatoDaCurtida | null = c
    ? {
        autorId,
        autorNome,
        titulo,
        whatsapp: c.whatsapp,
        email: c.email,
        soChat: c.soChat,
        perfilId,
        mensagem: mensagemComLink(
          servico
            ? `Olá! Pedi o seu serviço “${titulo}” pelo Publike. Podemos combinar?`
            : `Olá! Me candidatei à vaga “${titulo}” pelo Publike. Podemos conversar?`,
          linkDoMatch({ anuncioId, perfilId, para: "quem_publicou", direto: true, servico }),
          !servico && comCurriculo ? perfilId : null,
        ),
      }
    : null;
  return {
    contato,
    conversa: autorId ? { outroId: autorId, outroNome: autorNome ?? "", titulo } : null,
  };
}

/**
 * Curtir = "tenho interesse". Se a vaga tem perguntas, as respostas vão junto. Sem elas
 * (curtiu pelo cartão ou pelo Descobrir) e com pergunta obrigatória, leva à página da vaga.
 *
 * Vaga que pede currículo, pessoa sem currículo (04/12/2026, claude/plano-tenho-interesse.md): sem `interesse` (a
 * pessoa respondeu "Sim, quero" na pergunta da página da vaga), leva à página da vaga, que pergunta antes. Com ele, a
 * curtida sai e o banco marca como interesse (ainda não é candidatura; migração 20271212120000).
 */
export async function curtirAnuncio(
  anuncioId: string,
  mensagem: string | null = null,
  respostasBrutas: Respostas | null = null,
  interesse = false,
): Promise<ResultadoCurtida> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Anúncio não encontrado." };
  const voltar = `/anuncio/${anuncioId}`;
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre para curtir.", ir: `/entrar?next=${encodeURIComponent(voltar)}` };
  // o WhatsApp (e, de quem contrata, o e-mail) antes de curtir: a conta antiga sem ele completa agora
  const meu = await obterMeuPerfil().catch(() => null);
  // a pessoa com perfil e sem WhatsApp (nasceu sozinho pela rede): o número ali mesmo, sem o cadastro inteiro
  if (meu && meu.tipo === "pessoa" && !meu.whatsapp) {
    return {
      ok: false,
      erro: "Ponha o seu WhatsApp para a empresa chamar você.",
      pedirWhatsapp: true,
      ir: `/anuncio/${anuncioId}?curtir=auto`,
    };
  }
  if (!perfilCompleto(meu)) {
    return {
      ok: false,
      erro: "Complete seu perfil com um WhatsApp para curtir.",
      ir: `/perfil?completar=1&next=${encodeURIComponent(voltar)}`,
    };
  }

  const texto = (mensagem ?? "").trim().slice(0, 280) || null;
  if (temContato(texto)) {
    return { ok: false, erro: "Tire o telefone ou e-mail da mensagem. O contato aparece sozinho quando der match." };
  }

  const supabase = await criarClienteServidor();
  const { data: alvo } = await supabase
    .from("anuncios")
    .select("perguntas, tipo, categoria, titulo, autor_id, pede_curriculo")
    .eq("id", anuncioId)
    .maybeSingle();
  // sem currículo numa vaga que pede: a página da vaga pergunta antes (o cartão e o Descobrir não sabem perguntar)
  if (alvo?.tipo === "vaga" && alvo.pede_curriculo && !interesse && (await curriculoDeQuemCurte(alvo.tipo)).sem) {
    return { ok: false, erro: "Esta vaga pede currículo.", ir: `${voltar}?curtir=1` };
  }
  const perguntas = perguntasDoBanco(alvo?.perguntas);
  let respostas: Respostas = {};
  if (perguntas.length) {
    const lidas = lerRespostas(perguntas, respostasBrutas ?? {});
    if (!lidas.ok) {
      return respostasBrutas
        ? { ok: false, erro: lidas.erro }
        : { ok: false, erro: "A empresa fez perguntas para esta vaga. Responda para curtir.", ir: RESPONDER(anuncioId) };
    }
    respostas = lidas.respostas;
  }
  const { error } = await supabase.from("curtidas").insert({ anuncio_id: anuncioId, mensagem: texto, respostas });
  if (error) {
    if (error.hint === "perguntas") return { ok: false, erro: mensagemDeErro(error), ir: RESPONDER(anuncioId) };
    // a vaga recebe os candidatos no site da empresa (migração 20270513120000): a página dela tem o botão
    if (error.hint === "site") return { ok: false, erro: mensagemDeErro(error), ir: voltar };
    // a vaga de estágio e quem não estuda agora (migração 20271213120000): a página da vaga tem o "Voltei a estudar"
    if (error.hint === "estagio") return { ok: false, erro: mensagemDeErro(error), ir: voltar };
    if (precisaCompletarPerfil(error) || error.code === "23503") {
      return {
        ok: false,
        erro: "Complete seu perfil com um WhatsApp para curtir.",
        ir: `/perfil?completar=1&next=${encodeURIComponent(voltar)}`,
      };
    }
    if (error.code === "23505") {
      // já curtida (a tela estava velha): se já é match, abre a conversa do mesmo jeito
      refresh();
      const { data: ja } = await supabase
        .from("curtidas")
        .select("status")
        .eq("anuncio_id", anuncioId)
        .eq("perfil_id", usuario.id)
        .maybeSingle();
      const cv = await curriculoDeQuemCurte(alvo?.tipo);
      if (ja?.status === "match") {
        const abre = await oQueAbreNoMatch(anuncioId, usuario.id, alvo, cv.naVitrine);
        return { ok: true, mensagem: mensagemDoMatch(abre.contato), semCurriculo: cv.sem, ...abre };
      }
      return { ok: true, semCurriculo: cv.sem };
    }
    if (error.code === "42501")
      return { ok: false, erro: "Este anúncio não pode ser curtido (é seu ou já saiu do ar)." };
    return { ok: false, erro: mensagemDeErro(error) };
  }

  // chegou pelo link de quem indica (cookie de 30 dias): a curtida guarda quem indicou
  if (alvo?.tipo === "vaga") await registrarIndicacaoDaCurtida(supabase, anuncioId);
  after(processarFilas);
  // a Triagem com IA lê a candidatura logo (só na vaga de quem tem o recurso; o banco confere)
  if (alvo?.tipo === "vaga") after(() => lerCandidatosNovos(3, anuncioId));
  // candidatura a vaga vale para a campanha (Google Ads)
  if (alvo?.tipo === "vaga") await marcarConversao("candidatura");
  // e para a campanha da Meta, se a pessoa chegou por um anúncio de clique para o WhatsApp (migração 20271116120000)
  if (alvo?.tipo === "vaga") after(() => avisarMetaDaCandidatura(anuncioId, usuario.id).catch(() => undefined));
  // chegou pelo anúncio do impulso desta vaga: a curtida entra no relatório de quem pagou
  if (alvo?.tipo === "vaga") after(() => contarCurtidaDoImpulso(anuncioId).catch(() => {}));
  refresh();
  // contato direto: a curtida já virou match
  // "*": a coluna do interesse só existe depois da migração 20271212120000
  const { data: feita } = await supabase
    .from("curtidas")
    .select("*")
    .eq("anuncio_id", anuncioId)
    .eq("perfil_id", usuario.id)
    .maybeSingle();
  // primeira curtida de vaga: o aviso de vaga nova da mesma área já vem ligado
  const aviso = alvo?.tipo === "vaga" ? await avisoDaPrimeiraCurtida(supabase, alvo.categoria).catch(() => null) : null;
  // sem currículo, a tela pede logo depois da curtida; com ele à mostra, o link vai na mensagem do WhatsApp
  const cv = await curriculoDeQuemCurte(alvo?.tipo);
  if (feita?.status === "match") {
    // o contato já liberado: a tela sugere mandar a mensagem agora, com o texto pronto, e abre a conversa
    const abre = await oQueAbreNoMatch(anuncioId, usuario.id, alvo, cv.naVitrine);
    return { ok: true, mensagem: mensagemDoMatch(abre.contato), aviso, semCurriculo: cv.sem, ...abre };
  }
  if (feita && "interesse_em" in feita && feita.interesse_em) {
    return {
      ok: true,
      mensagem: "Interesse enviado. Ainda não é candidatura: falta o currículo. A empresa pode chamar você, se quiser.",
      aviso,
      semCurriculo: cv.sem,
      interesse: true,
    };
  }
  return {
    ok: true,
    mensagem: "Pronto! Agora quem publicou decide se aceita. Se aceitar, vocês se conectam e o contato aparece no seu painel.",
    aviso,
    semCurriculo: cv.sem,
  };
}

/** O candidato muda as respostas às perguntas da vaga (enquanto a curtida está de pé). */
export async function responderPerguntas(anuncioId: string, respostasBrutas: Respostas): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Anúncio não encontrado." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: `/entrar?next=/anuncio/${anuncioId}` };
  const supabase = await criarClienteServidor();
  const { data: alvo } = await supabase.from("anuncios").select("perguntas").eq("id", anuncioId).maybeSingle();
  const lidas = lerRespostas(perguntasDoBanco(alvo?.perguntas), respostasBrutas);
  if (!lidas.ok) return { ok: false, erro: lidas.erro };
  const { error } = await supabase.rpc("responder_perguntas", { p_anuncio: anuncioId, p_respostas: lidas.respostas });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  refresh();
  return { ok: true, mensagem: "Respostas salvas." };
}

/** Desfaz a curtida enquanto ainda não houve resposta. */
export async function descurtirAnuncio(anuncioId: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Anúncio não encontrado." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: "/entrar" };

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("curtidas")
    .delete()
    .eq("anuncio_id", anuncioId)
    .eq("perfil_id", usuario.id)
    .select("anuncio_id");
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  if (!data?.length) return { ok: false, erro: "Essa curtida já teve resposta e não pode ser desfeita." };

  refresh();
  return { ok: true };
}

/**
 * Quem está na reserva de uma vaga sempre aberta responde ao chamado (migração 20271017120000): "Tenho" vira a
 * candidatura de verdade, e a empresa recebe o aviso; "Não procuro mais" tira a pessoa da fila.
 */
export async function responderReserva(anuncioId: string, tenho: boolean): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Anúncio não encontrado." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: `/entrar?next=/anuncio/${anuncioId}` };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("responder_reserva", { p_anuncio: anuncioId, p_tenho: tenho });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  refresh();
  return {
    ok: true,
    mensagem: tenho ? "Pronto! A empresa já sabe que você tem interesse." : "Tudo bem, você saiu da reserva.",
  };
}

/**
 * A empresa chama da reserva as pessoas escolhidas (a ordem vem da tela: a nota, a distância, quem chegou mais
 * recente). Cada uma recebe no sino, no celular e por e-mail "abriu a vaga: ainda tem interesse?".
 */
export async function chamarDaReserva(anuncioId: string, perfis: string[]): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const ids = [...new Set(perfis)].filter((p) => UUID.test(p));
  if (!UUID.test(anuncioId) || !ids.length || ids.length > 30) return { ok: false, erro: "Escolha de 1 a 30 pessoas." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: `/entrar?next=/painel/anuncio/${anuncioId}` };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("chamar_da_reserva", { p_anuncio: anuncioId, p_perfis: ids });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  // o aviso por e-mail sai pela fila
  after(processarFilas);
  refresh();
  const n = Number(data ?? 0);
  return {
    ok: true,
    mensagem:
      n === 0
        ? "Ninguém foi chamado: essas pessoas já saíram da reserva."
        : n === 1
          ? "Chamamos 1 pessoa. Quando ela confirmar, aparece em Novos."
          : `Chamamos ${n} pessoas. Quem confirmar aparece em Novos.`,
  };
}

/** Quem publicou responde: dar match, dispensar ou desfazer a resposta. */
export async function responderCurtida(
  anuncioId: string,
  perfilId: string,
  decisao: "match" | "dispensada" | "pendente",
  /** ao dispensar: o motivo (migração 20270315120000); undefined, não mexe */
  motivo?: string | null,
): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId) || !UUID.test(perfilId) || !["match", "dispensada", "pendente"].includes(decisao)) {
    return { ok: false, erro: "Pedido inválido." };
  }
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: "/entrar?next=/painel" };
  // aceitar libera o contato da empresa: antes, o WhatsApp (e o e-mail de quem contrata)
  if (decisao === "match") {
    const falta = await faltaContatoParaAceitar(`/painel/anuncio/${anuncioId}`);
    if (falta) return { ok: false, ...falta };
  }

  if (decisao === "dispensada" && motivo !== undefined) {
    const m = await marcarMotivoSaida(anuncioId, [perfilId], motivo);
    if (!m.ok) return { ok: false, erro: m.erro };
  }
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("responder_curtida", {
    p_anuncio: anuncioId,
    p_perfil: perfilId,
    p_decisao: decisao,
  });
  if (error) return { ok: false, erro: mensagemDeErro(error), precisaMotivo: error.hint === "motivo_saida" };

  if (decisao === "match") after(processarFilas);
  refresh();
  // vaga que pede currículo e a pessoa ainda não mandou: o aceite fica guardado e ela
  // recebe o pedido; o match sai sozinho quando o currículo chegar (o cartão mostra isso)
  if (data === "aceita") return { ok: true };
  if (decisao === "match") return { ok: true, mensagem: "Deu match! Agora é só conversar." };
  return { ok: true };
}

/**
 * Um dos lados desiste do match. Precisa de motivo e justificativa: a outra
 * pessoa vê o motivo; a justificativa fica só para a equipe. O contato some
 * para os dois na hora.
 */
export async function desfazerMatch(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const leitura = lerDesfazerMatch(formData);
  if (!leitura.ok) return { ok: false, erro: "Confira os campos marcados.", erros: leitura.erros };
  const d = leitura.dados;
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para continuar." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("desfazer_match", {
    p_anuncio: d.anuncio,
    p_perfil: d.perfil,
    p_motivo: d.motivo,
    p_justificativa: d.justificativa,
    p_futuro: d.futuro === "sim",
  });
  if (error) {
    const campo =
      error.hint === "motivo" || error.hint === "justificativa" || error.hint === "futuro" ? error.hint : null;
    const erro = mensagemDeErro(error, "Não foi possível desfazer o match agora.");
    return campo ? { ok: false, erro, erros: { [campo]: erro } } : { ok: false, erro };
  }

  after(processarFilas);
  refresh();
  return { ok: true, mensagem: "Match desfeito. O contato não aparece mais para nenhum dos dois." };
}

/** "Não quero mais negociar com X" (ou desfazer isso). Só com quem já houve curtida. */
export async function bloquearPessoa(outroId: string, bloquear: boolean): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(outroId)) return { ok: false, erro: "Pessoa não encontrada." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta." };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("bloquear_pessoa", { p_outro: outroId, p_bloquear: bloquear });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  refresh();
  return {
    ok: true,
    mensagem: bloquear
      ? "Pronto. Essa pessoa não consegue mais procurar você."
      : "Desbloqueado. Vocês podem negociar de novo.",
  };
}

/** Curtir de novo um anúncio cujo match foi desfeito (se quem publicou não bloqueou). */
export async function curtirDeNovo(anuncioId: string, mensagem: string | null = null): Promise<ResultadoCurtida> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Anúncio não encontrado." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: `/entrar?next=/anuncio/${anuncioId}` };
  const texto = (mensagem ?? "").trim().slice(0, 280) || null;
  if (temContato(texto)) {
    return { ok: false, erro: "Tire o telefone ou e-mail da mensagem. O contato aparece sozinho quando der match." };
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("curtir_de_novo", { p_anuncio: anuncioId, p_mensagem: texto });
  if (error)
    return {
      ok: false,
      erro: mensagemDeErro(error, "Não foi possível curtir de novo agora."),
      ...(error.hint === "site" ? { ir: `/anuncio/${anuncioId}` } : {}),
    };
  after(processarFilas);
  refresh();
  const { data: feita } = await supabase
    .from("curtidas")
    .select("status")
    .eq("anuncio_id", anuncioId)
    .eq("perfil_id", usuario.id)
    .maybeSingle();
  const { data: alvo } = await supabase
    .from("anuncios")
    .select("tipo, titulo, autor_id")
    .eq("id", anuncioId)
    .maybeSingle();
  const cv = await curriculoDeQuemCurte(alvo?.tipo);
  // contato direto: o match volta na hora, com o contato e a conversa (que a tela abre sozinha)
  if (feita?.status === "match") {
    const abre = await oQueAbreNoMatch(anuncioId, usuario.id, alvo, cv.naVitrine);
    return {
      ok: true,
      mensagem: abre.contato?.soChat
        ? "Deu match de novo! A conversa é pelo chat do Publike."
        : "Deu match de novo! O contato já está liberado.",
      semCurriculo: cv.sem,
      ...abre,
    };
  }
  return { ok: true, mensagem: "Pronto! Se a outra pessoa topar, dá match de novo.", semCurriculo: cv.sem };
}

/** Quem publicou a vaga muda a etapa e a anotação de um interessado (só ele vê). */
export async function salvarEtapaCandidato(
  anuncioId: string,
  perfilId: string,
  etapa: string,
  nota: string | null,
): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId) || !UUID.test(perfilId) || !(etapa in ETAPAS_CANDIDATO)) {
    return { ok: false, erro: "Pedido inválido." };
  }
  const texto = typeof nota === "string" ? nota.trim() : "";
  if (texto.length > 1000) return { ok: false, erro: "A anotação passa de 1000 letras." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: `/entrar?next=/painel/anuncio/${anuncioId}` };

  const supabase = await criarClienteServidor();
  // Entrevista e Contratado (no serviço, Orçamento, Agendado e Concluído) só depois do
  // match; dispensado ou match desfeito não muda de etapa. Só a anotação continua livre.
  const [{ data: curtida }, { data: anuncio }] = await Promise.all([
    supabase
      .from("curtidas")
      .select("status, aceita_em")
      .eq("anuncio_id", anuncioId)
      .eq("perfil_id", perfilId)
      .maybeSingle(),
    supabase.from("anuncios").select("tipo").eq("id", anuncioId).maybeSingle(),
  ]);
  if (!curtida || !anuncio) return { ok: false, erro: "Essa pessoa não curtiu um anúncio seu." };
  if (!etapasPermitidas(anuncio.tipo, curtida.status).includes(etapa as EtapaCandidato)) {
    const { data: atuais } = await supabase.rpc("etapas_dos_candidatos", { p_anuncio: anuncioId });
    const atual = atuais?.find((l) => l.perfil_id === perfilId)?.etapa ?? "novo";
    if (atual !== etapa) {
      const servico = anuncio.tipo === "servico";
      return {
        ok: false,
        erro:
          curtida.status === "pendente"
            ? servico
              ? "Aceite o pedido primeiro: orçamento, agendamento e conclusão vêm depois."
              : curtida.aceita_em
                ? "Falta o currículo: entrevista e contratação vêm depois do match, assim que ele chegar."
                : "Aceite primeiro: entrevista e contratação vêm depois do match."
            : `Essa pessoa não está mais no processo ${servico ? "deste serviço" : "desta vaga"}.`,
      };
    }
  }
  const { error } = await supabase.rpc("salvar_etapa_candidato", {
    p_anuncio: anuncioId,
    p_perfil: perfilId,
    p_etapa: etapa,
    p_nota: texto || null,
  });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  // etapa nova: o aviso por e-mail para quem curtiu sai pela fila
  after(processarFilas);
  refresh();
  return { ok: true, mensagem: "Salvo." };
}

/**
 * Só o WhatsApp, na hora de curtir (claude/plano-perfil-sem-cadastro.md): o perfil que nasceu pela rede não tem o
 * número; o quadro da vaga pede e curte em seguida. Guarda no contato da própria conta (a mesma regra do perfil).
 */
export async function salvarMeuWhatsapp(numero: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta." };
  const whatsapp = normalizarWhatsapp(String(numero ?? ""));
  if (!/^55[1-9]\d\d{8,9}$/.test(whatsapp)) {
    return { ok: false, erro: "Confira o número: DDD + número, como (62) 99999-0000." };
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("contatos").update({ whatsapp }).eq("perfil_id", usuario.id);
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não deu para guardar o número agora. Tente de novo.") };
  return { ok: true, mensagem: "WhatsApp guardado." };
}
