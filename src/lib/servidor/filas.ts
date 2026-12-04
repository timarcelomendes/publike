import "server-only";
import { modelosEscolhidos } from "@/lib/ia/funcionalidades";
import nodemailer from "nodemailer";
import { conviteDoEmail } from "@/lib/agenda";
import { MODO_DEMO, SITE_URL } from "@/lib/config";
import {
  linkParaSair,
  linkParaSairDaIndicacao,
  logoPadraoDoEmail,
  montarEmail,
  paraSair,
  paraSairDaIndicacao,
} from "@/lib/email/montar";
import { EMAIL_DA_EQUIPE } from "@/lib/mensagem-equipe";
import { ErroIA, iaConfigurada, modeloDaIA } from "@/lib/ia/openai";
import { nomeDoUso, usoLigado } from "@/lib/ia/usos";
import { revisarAnuncio, revisarAvaliacao, revisarComentario, revisarRecado, type DecisaoIA } from "@/lib/ia/tarefas";
import { criarClienteAdmin, type ClienteBanco } from "@/lib/supabase/admin";
import { criarClientePublico } from "@/lib/supabase/servidor";
import { destinoDoAviso } from "@/lib/destino-aviso";
import { chaveDoServidor, chavesVapid, chaveSecretaSupabase, configSmtp, urlDosEmails } from "./ambiente";
import { enviarPush, type InscricaoPush } from "./web-push";
import { enviarSms, smsConfigurado, smsDaEntrevista } from "./sms";
import { emailValido } from "@/lib/email-valido";

// O banco põe os e-mails e as revisões da IA em filas. O servidor do site
// esvazia as filas logo depois de cada ação (com after(), sem atrasar a
// resposta). No site publicado, ele usa a chave do servidor; no seu
// computador, pode usar a chave secreta do Supabase.

type AcessoFila = { cliente: ClienteBanco; chave: string };

export function acessoFila(): AcessoFila | null {
  if (MODO_DEMO) return null;
  const chave = chaveDoServidor();
  if (chave) return { cliente: criarClientePublico(), chave };
  if (chaveSecretaSupabase()) return { cliente: criarClienteAdmin(), chave: "" };
  return null;
}

/** Para o admin mostrar o que falta configurar. */
export function situacaoFilas() {
  return {
    acesso: chaveDoServidor() ? "chave do servidor" : chaveSecretaSupabase() ? "chave secreta" : null,
    smtp: Boolean(configSmtp()),
    /** Sem endereço público, este servidor só manda o e-mail de teste. */
    enderecoEmails: urlDosEmails(),
    ia: iaConfigurada(),
  };
}

function textoDoErro(e: unknown) {
  if (e instanceof Error) return e.message.slice(0, 400);
  return String(e).slice(0, 400);
}

// ------------------------------------------------------------------ e-mails

/**
 * Logo do topo dos e-mails: a escolhida no admin ou a do Publike. Se não der
 * para ler a escolha (banco sem a migração da logo, por exemplo), vai a do Publike.
 */
export async function logoDosEmails(cliente: ClienteBanco, site: string): Promise<string | null> {
  const { data, error } = await cliente.rpc("logo_emails");
  if (error) {
    console.error("Publike: não deu para ler a logo dos e-mails:", error.message);
    return logoPadraoDoEmail(site);
  }
  const escolha = data?.[0];
  if (escolha && !escolha.mostrar) return null;
  return escolha?.url || logoPadraoDoEmail(site);
}

export type ResultadoEmails = {
  enviados: number;
  falhas: number;
  erros: { id: number; para: string; erro: string }[];
  motivo?: string;
  /** Sem endereço público do site: os avisos para as pessoas ficaram na fila. */
  semEndereco?: boolean;
};

export async function enviarEmailsPendentes(limite = 10): Promise<ResultadoEmails> {
  const resultado: ResultadoEmails = { enviados: 0, falhas: 0, erros: [] };
  const acesso = acessoFila();
  if (!acesso) return { ...resultado, motivo: "Falta a chave do servidor (PUBLIKE_CHAVE_SERVIDOR)." };
  const smtp = configSmtp();
  if (!smtp) {
    return {
      ...resultado,
      motivo: "Falta configurar o e-mail no servidor (SMTP_SERVIDOR, SMTP_USUARIO, SMTP_SENHA e SMTP_REMETENTE).",
    };
  }
  const { cliente, chave } = acesso;
  // Sem o endereço público do site, os links sairiam para localhost: aqui só
  // vai o e-mail de teste; o resto espera o site publicado (ou PUBLIKE_URL_PUBLICA).
  const base = urlDosEmails();
  if (!base) resultado.semEndereco = true;

  const { data: itens, error } = await cliente.rpc("servidor_pegar_emails", {
    p_chave: chave,
    p_limite: limite,
    p_so_teste: !base,
  });
  if (error) {
    console.error("Publike: falha ao ler a fila de e-mails:", error.message);
    return { ...resultado, motivo: "Não foi possível ler a fila de e-mails." };
  }
  if (!itens?.length) return resultado;

  // Marca o resultado no banco. Tenta duas vezes: se a marca não pegar, o
  // e-mail volta para a fila em 15 minutos e pode sair repetido.
  async function marcar(id: number, ok: boolean, erro?: string) {
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      const { error: e } = await cliente.rpc("servidor_marcar_email", {
        p_chave: chave,
        p_id: id,
        p_ok: ok,
        p_erro: erro,
      });
      if (!e) return;
      console.error(`Publike: não deu para marcar o e-mail ${id} (tentativa ${tentativa}):`, e.message);
    }
  }

  const site = base ?? SITE_URL;
  const logo = await logoDosEmails(cliente, site);

  const transporte = nodemailer.createTransport({
    host: smtp.servidor,
    port: smtp.porta,
    secure: smtp.seguro,
    requireTLS: !smtp.seguro,
    auth: { user: smtp.usuario, pass: smtp.senha },
    pool: true,
    maxConnections: 1,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  try {
    for (const item of itens) {
      // o endereço com formato estranho ("a;b@site.com") iria para outra pessoa: não sai (plano de segurança, item 3)
      if (!emailValido(item.para)) {
        await marcar(item.id, false, "Endereço de e-mail inválido.");
        resultado.falhas++;
        resultado.erros.push({ id: item.id, para: item.para, erro: "Endereço de e-mail inválido." });
        continue;
      }
      try {
        // entrevista marcada, confirmada ou cancelada: o convite de agenda vai junto
        const convite = conviteDoEmail(item.dados, site, new Date());
        // o "parar de receber" de um toque (Gmail e Yahoo): só nos avisos que a pessoa pode desligar
        const sair = paraSair(item.dados);
        // a vaga indicada para quem não tem conta: o "parar de receber indicações"
        const sairIndicacao = paraSairDaIndicacao(item.dados);
        const email = montarEmail(
          { modelo: item.modelo, grupo: item.grupo, assunto: item.assunto, corpo: item.corpo, botao: item.botao },
          item.dados,
          site,
          logo,
          convite?.google ? [{ rotulo: "Adicionar ao Google Agenda", link: convite.google }] : [],
        );
        await transporte.sendMail({
          from: { name: item.remetente_nome, address: smtp.remetente },
          to: item.para,
          // a mensagem da equipe: quem responde fala com a equipe
          replyTo:
            item.modelo === "mensagem_equipe"
              ? EMAIL_DA_EQUIPE
              : emailValido(item.responder_para)
                ? item.responder_para
                : undefined,
          subject: email.assunto,
          text: email.texto,
          html: email.html,
          headers: {
            "Auto-Submitted": "auto-generated",
            ...(sair
              ? {
                  // o "Cancelar inscrição" do Gmail e do Yahoo para todos os e-mails, como quem toca nele espera
                  "List-Unsubscribe": `<${linkParaSair(site, { chave: sair.chave, grupo: "todos" }, "um_toque")}>`,
                  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                }
              : sairIndicacao
                ? {
                    "List-Unsubscribe": `<${linkParaSairDaIndicacao(site, sairIndicacao, "um_toque")}>`,
                    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                  }
                : {}),
          },
          ...(convite
            ? { icalEvent: { method: convite.metodo, filename: "entrevista.ics", content: convite.ics } }
            : {}),
        });
      } catch (e) {
        const erro = textoDoErro(e);
        console.error(`Publike: e-mail ${item.id} (${item.modelo}) não saiu:`, erro);
        await marcar(item.id, false, erro);
        resultado.falhas++;
        resultado.erros.push({ id: item.id, para: item.para, erro });
        continue;
      }
      await marcar(item.id, true);
      resultado.enviados++;
    }
  } finally {
    transporte.close();
  }
  return resultado;
}

// ------------------------------------------------------------------ IA

/** O modelo escolhido para a Revisão, se houver (claude/plano-ia-por-funcionalidade.md). */
async function modeloDaRevisao(cliente: ClienteBanco): Promise<string | null> {
  const { data } = await cliente.rpc("config_publica");
  return modelosEscolhidos(data?.[0]).revisao ?? null;
}

export type ResultadoIA = { revisados: number; retidos: number; erros: number; motivo?: string };

export async function revisarAnunciosPendentes(limite = 5): Promise<ResultadoIA> {
  const resultado: ResultadoIA = { revisados: 0, retidos: 0, erros: 0 };
  const acesso = acessoFila();
  if (!acesso) return { ...resultado, motivo: "Falta a chave do servidor (PUBLIKE_CHAVE_SERVIDOR)." };
  if (!iaConfigurada()) {
    return { ...resultado, motivo: "Falta a chave da IA no servidor (OPENAI_API_KEY ou ANTHROPIC_API_KEY)." };
  }
  const { cliente, chave } = acesso;
  // o modelo escolhido para a revisão em Admin › IA (sem escolha, o padrão que a fila traz)
  // desligado em Admin › IA: a fila fica como está, sem tentar
  if (!(await usoLigado("revisar_anuncio"))) return { ...resultado, motivo: `${nomeDoUso("revisar_anuncio")} está desligado em Admin › IA.` };
  const revisao = await modeloDaRevisao(cliente);

  const { data: itens, error } = await cliente.rpc("servidor_pegar_revisoes_ia", { p_chave: chave, p_limite: limite });
  if (error) {
    console.error("Publike: falha ao ler a fila da IA:", error.message);
    return { ...resultado, motivo: "Não foi possível ler a fila da IA." };
  }

  await Promise.all(
    (itens ?? []).map(async (item) => {
      let decisao: DecisaoIA | null = null;
      let falha = "Erro ao falar com a IA.";
      try {
        decisao = await revisarAnuncio(item, revisao ?? item.modelo);
      } catch (e) {
        if (e instanceof ErroIA) falha = e.message;
        console.error(`Publike: a IA não revisou o anúncio ${item.anuncio_id}:`, textoDoErro(e));
      }
      // Erro também é gravado: o banco tenta de novo (até 3 vezes) e depois
      // mostra o anúncio para a moderação.
      const { data, error: erroBanco } = await cliente.rpc("servidor_resultado_ia", {
        p_chave: chave,
        p_anuncio: item.anuncio_id,
        p_versao: item.versao,
        p_decisao: decisao ? decisao.decisao : "erro",
        p_categorias: decisao ? decisao.categorias : [],
        p_explicacao: decisao ? decisao.explicacao : falha,
        p_modelo: decisao ? decisao.modelo : modeloDaIA(revisao ?? item.modelo).id,
      });
      if (erroBanco) {
        console.error(`Publike: não deu para gravar a revisão do anúncio ${item.anuncio_id}:`, erroBanco.message);
      }
      if (!decisao || erroBanco) {
        resultado.erros++;
        return;
      }
      resultado.revisados++;
      if (data === "retido") resultado.retidos++;
    }),
  );
  return resultado;
}

/** Comentários e respostas das avaliações: a IA decide se podem aparecer. */
export async function revisarAvaliacoesPendentes(limite = 5): Promise<ResultadoIA> {
  const resultado: ResultadoIA = { revisados: 0, retidos: 0, erros: 0 };
  const acesso = acessoFila();
  if (!acesso) return { ...resultado, motivo: "Falta a chave do servidor (PUBLIKE_CHAVE_SERVIDOR)." };
  if (!iaConfigurada()) {
    return { ...resultado, motivo: "Falta a chave da IA no servidor (OPENAI_API_KEY ou ANTHROPIC_API_KEY)." };
  }
  const { cliente, chave } = acesso;
  // o modelo escolhido para a revisão em Admin › IA (sem escolha, o padrão que a fila traz)
  // desligado em Admin › IA: a fila fica como está, sem tentar
  if (!(await usoLigado("revisar_avaliacao"))) return { ...resultado, motivo: `${nomeDoUso("revisar_avaliacao")} está desligado em Admin › IA.` };
  const revisao = await modeloDaRevisao(cliente);

  const { data: itens, error } = await cliente.rpc("servidor_pegar_avaliacoes_ia", {
    p_chave: chave,
    p_limite: limite,
  });
  if (error) {
    console.error("Publike: falha ao ler a fila de avaliações da IA:", error.message);
    return { ...resultado, motivo: "Não foi possível ler a fila de avaliações." };
  }

  await Promise.all(
    (itens ?? []).map(async (item) => {
      let decisao: DecisaoIA | null = null;
      let falha = "Erro ao falar com a IA.";
      try {
        decisao = await revisarAvaliacao(item, revisao ?? item.modelo);
      } catch (e) {
        if (e instanceof ErroIA) falha = e.message;
        console.error(`Publike: a IA não revisou a avaliação ${item.avaliacao_id}:`, textoDoErro(e));
      }
      const { data, error: erroBanco } = await cliente.rpc("servidor_resultado_avaliacao", {
        p_chave: chave,
        p_avaliacao: item.avaliacao_id,
        p_parte: item.parte,
        p_versao: item.versao,
        p_decisao: decisao ? decisao.decisao : "erro",
        p_categorias: decisao ? decisao.categorias : [],
        p_explicacao: decisao ? decisao.explicacao : falha,
        p_modelo: decisao ? decisao.modelo : modeloDaIA(revisao ?? item.modelo).id,
      });
      if (erroBanco) {
        console.error(`Publike: não deu para gravar a revisão da avaliação ${item.avaliacao_id}:`, erroBanco.message);
      }
      if (!decisao || erroBanco) {
        resultado.erros++;
        return;
      }
      resultado.revisados++;
      if (data === "retido") resultado.retidos++;
    }),
  );
  return resultado;
}

/** Recados da linha do tempo: a IA decide se vão ao ar. */
export async function revisarRecadosPendentes(limite = 5): Promise<ResultadoIA> {
  const resultado: ResultadoIA = { revisados: 0, retidos: 0, erros: 0 };
  const acesso = acessoFila();
  if (!acesso) return { ...resultado, motivo: "Falta a chave do servidor (PUBLIKE_CHAVE_SERVIDOR)." };
  if (!iaConfigurada()) {
    return { ...resultado, motivo: "Falta a chave da IA no servidor (OPENAI_API_KEY ou ANTHROPIC_API_KEY)." };
  }
  const { cliente, chave } = acesso;
  // o modelo escolhido para a revisão em Admin › IA (sem escolha, o padrão que a fila traz)
  // desligado em Admin › IA: a fila fica como está, sem tentar
  if (!(await usoLigado("revisar_recado"))) return { ...resultado, motivo: `${nomeDoUso("revisar_recado")} está desligado em Admin › IA.` };
  const revisao = await modeloDaRevisao(cliente);

  const { data: itens, error } = await cliente.rpc("servidor_pegar_recados_ia", { p_chave: chave, p_limite: limite });
  if (error) {
    // sem a migração dos recados, não há fila
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler a fila de recados da IA:", error.message);
    return { ...resultado, motivo: "Não foi possível ler a fila de recados." };
  }

  await Promise.all(
    (itens ?? []).map(async (item) => {
      let decisao: DecisaoIA | null = null;
      let falha = "Erro ao falar com a IA.";
      try {
        decisao = await revisarRecado(item, revisao ?? item.modelo);
      } catch (e) {
        if (e instanceof ErroIA) falha = e.message;
        console.error(`Publike: a IA não revisou o recado ${item.recado_id}:`, textoDoErro(e));
      }
      const { data, error: erroBanco } = await cliente.rpc("servidor_resultado_recado", {
        p_chave: chave,
        p_recado: item.recado_id,
        p_versao: item.versao,
        p_decisao: decisao ? decisao.decisao : "erro",
        p_categorias: decisao ? decisao.categorias : [],
        p_explicacao: decisao ? decisao.explicacao : falha,
        p_modelo: decisao ? decisao.modelo : modeloDaIA(revisao ?? item.modelo).id,
      });
      if (erroBanco) {
        console.error(`Publike: não deu para gravar a revisão do recado ${item.recado_id}:`, erroBanco.message);
      }
      if (!decisao || erroBanco) {
        resultado.erros++;
        return;
      }
      resultado.revisados++;
      if (data === "retido") resultado.retidos++;
    }),
  );
  return resultado;
}

/** Os comentários das vagas esperando a IA (migração 20270318120000; sem ela, não há fila). */
export async function revisarComentariosPendentes(limite = 5): Promise<ResultadoIA> {
  const resultado: ResultadoIA = { revisados: 0, retidos: 0, erros: 0 };
  const acesso = acessoFila();
  if (!acesso) return { ...resultado, motivo: "Falta a chave do servidor (PUBLIKE_CHAVE_SERVIDOR)." };
  if (!iaConfigurada()) {
    return { ...resultado, motivo: "Falta a chave da IA no servidor (OPENAI_API_KEY ou ANTHROPIC_API_KEY)." };
  }
  const { cliente, chave } = acesso;
  // desligado em Admin › IA: a fila fica como está, sem tentar
  if (!(await usoLigado("revisar_comentario"))) return { ...resultado, motivo: `${nomeDoUso("revisar_comentario")} está desligado em Admin › IA.` };
  const revisao = await modeloDaRevisao(cliente);
  const { data: itens, error } = await cliente.rpc("servidor_pegar_comentarios_ia", { p_chave: chave, p_limite: limite });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: falha ao ler a fila de comentários da IA:", error.message);
    return { ...resultado, motivo: "Não foi possível ler a fila de comentários." };
  }
  await Promise.all(
    (itens ?? []).map(async (item) => {
      let decisao: DecisaoIA | null = null;
      let falha = "Erro ao falar com a IA.";
      try {
        decisao = await revisarComentario(item, revisao ?? item.modelo);
      } catch (e) {
        if (e instanceof ErroIA) falha = e.message;
        console.error(`Publike: a IA não revisou o comentário ${item.comentario_id}:`, textoDoErro(e));
      }
      const { data, error: erroBanco } = await cliente.rpc("servidor_resultado_comentario", {
        p_chave: chave,
        p_comentario: item.comentario_id,
        p_versao: item.versao,
        p_decisao: decisao ? decisao.decisao : "erro",
        p_categorias: decisao ? decisao.categorias : [],
        p_explicacao: decisao ? decisao.explicacao : falha,
        p_modelo: decisao ? decisao.modelo : modeloDaIA(revisao ?? item.modelo).id,
      });
      if (erroBanco) {
        console.error(`Publike: não deu para gravar a revisão do comentário ${item.comentario_id}:`, erroBanco.message);
      }
      if (!decisao || erroBanco) {
        resultado.erros++;
        return;
      }
      resultado.revisados++;
      if (data === "retido") resultado.retidos++;
    }),
  );
  return resultado;
}

// ------------------------------------------------------------------ notificações no celular

export type ResultadoPush = { enviadas: number; falhas: number; expiradas: number; motivo?: string };

/** Uma etiqueta curta por assunto: a notificação nova do mesmo assunto troca a antiga no celular. */
function etiqueta(tipo: string, ...partes: (string | null)[]) {
  const id = partes.find(Boolean)?.replace(/-/g, "").slice(0, 16) ?? "";
  return `${tipo.replace(/[^a-z_]/g, "").slice(0, 15)}${id ? `-${id}` : ""}`.slice(0, 32);
}

/**
 * Manda os avisos do sino que estão na fila do celular (Web Push). Sem as chaves VAPID, as
 * notificações estão desligadas: não é erro, a fila espera (e a notificação velha some em 1 dia).
 */
export async function enviarPushPendentes(limite = 20): Promise<ResultadoPush> {
  const resultado: ResultadoPush = { enviadas: 0, falhas: 0, expiradas: 0 };
  const chaves = chavesVapid();
  if (!chaves) return resultado;
  const acesso = acessoFila();
  if (!acesso) return { ...resultado, motivo: "Falta a chave do servidor (PUBLIKE_CHAVE_SERVIDOR)." };
  const { cliente, chave } = acesso;
  const { data: itens, error } = await cliente.rpc("servidor_pegar_push", { p_chave: chave, p_limite: limite });
  if (error) {
    // banco sem a migração das notificações no celular: nada a fazer
    if (error.code === "PGRST202") return resultado;
    console.error("Publike: falha ao ler a fila do celular:", error.message);
    return { ...resultado, motivo: "Não foi possível ler a fila das notificações no celular." };
  }
  for (const item of itens ?? []) {
    const inscricoes = (Array.isArray(item.inscricoes) ? item.inscricoes : []) as InscricaoPush[];
    const dados = {
      titulo: "Publike",
      corpo: item.texto,
      url: destinoDoAviso(item, item.conta_id),
      tag: etiqueta(item.tipo, item.anuncio_id, item.ator_id, item.recado_id),
    };
    const envios = await Promise.all(
      inscricoes.map((i) =>
        enviarPush(i, dados, chaves, {
          topico: dados.tag.replace(/[^A-Za-z0-9_-]/g, ""),
          urgencia: ["mensagem", "match", "entrevista", "mensagem_equipe"].includes(item.tipo) ? "high" : "normal",
        }),
      ),
    );
    let algumaSaiu = inscricoes.length === 0;
    const erros: string[] = [];
    for (const [n, r] of envios.entries()) {
      if (r.ok) algumaSaiu = true;
      else if (r.expirada) {
        resultado.expiradas++;
        await cliente.rpc("servidor_inscricao_expirada", { p_chave: chave, p_endpoint: inscricoes[n].endpoint });
      } else erros.push(r.erro);
    }
    // só tenta de novo quando nenhum aparelho recebeu e algum falhou por um motivo passageiro
    const ok = algumaSaiu || erros.length === 0;
    if (ok) resultado.enviadas++;
    else resultado.falhas++;
    await cliente.rpc("servidor_marcar_push", { p_chave: chave, p_id: item.id, p_ok: ok, p_erro: erros[0] ?? null });
  }
  return resultado;
}

/** Roda depois de cada ação que pode gerar e-mail ou revisão (dentro de after()). */
/**
 * Vaga com curtida parada há 48 horas, de uma conta que nunca entrou (a equipe publicou em nome dela): o
 * contato é liberado e quem curtiu recebe o "Deu match" (migração 20261116120000). Só pela tarefa das filas.
 */
/**
 * A remoção agendada pela moderação (migração 20270525120000): na hora marcada, o anúncio sai do ar como no botão
 * Remover; com "só se não responder", fica no ar quando ninguém mais espera resposta.
 */
export async function removerAgendados(): Promise<{ feitas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { feitas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_remover_agendados", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { feitas: 0 };
    console.error("Publike: falha nas remoções agendadas:", error.message);
    return { feitas: 0, motivo: "Não foi possível fazer as remoções agendadas." };
  }
  return { feitas: Number((data as { feitas?: number } | null)?.feitas ?? 0) };
}

export async function liberarContatosParados(): Promise<{ liberadas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { liberadas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_liberar_contatos_parados", { p_chave: acesso.chave });
  if (error) {
    // banco sem a migração: nada a fazer
    if (error.code === "PGRST202") return { liberadas: 0 };
    console.error("Publike: falha ao liberar os contatos parados:", error.message);
    return { liberadas: 0, motivo: "Não foi possível liberar os contatos das curtidas paradas." };
  }
  return { liberadas: Number(data ?? 0) };
}

/**
 * Curtida sem resposta (migração 20261211120000): o lembrete para quem publicou em 24 h e em 72 h e, em 5 dias, o
 * aviso com as vagas parecidas para quem curtiu. Das 8h às 20h; o banco não repete.
 */
export async function lembrarRespostas(): Promise<{ empresa: number; pessoa: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { empresa: 0, pessoa: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_lembrar_respostas", { p_chave: acesso.chave });
  if (error) {
    // banco sem a migração: nada a fazer
    if (error.code === "PGRST202") return { empresa: 0, pessoa: 0 };
    console.error("Publike: falha ao lembrar as curtidas sem resposta:", error.message);
    return { empresa: 0, pessoa: 0, motivo: "Não foi possível lembrar as curtidas sem resposta." };
  }
  const r = (data ?? {}) as { empresa?: number; pessoa?: number };
  return { empresa: Number(r.empresa ?? 0), pessoa: Number(r.pessoa ?? 0) };
}

/**
 * O lembrete do currículo (migração 20270503120000, claude/plano-mais-curriculos.md): quem procura trabalho e está
 * sem currículo recebe o e-mail e o aviso no sino 2 horas depois de criar a conta e, se continuar sem, 3 dias depois
 * (no máximo 2, das 8h às 20h; cita a vaga curtida). Sem a migração, nada (e sem `motivo`).
 */
export async function lembrarCurriculos(): Promise<{ lembradas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { lembradas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_lembrar_curriculos", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { lembradas: 0 };
    console.error("Publike: falha no lembrete do currículo:", error.message);
    return { lembradas: 0, motivo: "Não foi possível lembrar do currículo." };
  }
  return { lembradas: Number(data ?? 0) };
}

/**
 * As conquistas (migração 20270322120000; 7 dias desde a 20270526120000): 7 dias depois do match numa vaga (ou de ir
 * para Contratado), a pergunta "Deu certo?" para a pessoa; e, para quem publicou, "Começou? Chamaria de novo?"
 * (no sino, no celular e por e-mail); sem resposta ou "Ainda não", de novo em 7 dias, no máximo 3 vezes. Sem a
 * migração, nada (e sem `motivo`).
 */
export async function perguntarConquistas(limite = 100): Promise<{ perguntas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { perguntas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_perguntar_conquistas", {
    p_chave: acesso.chave,
    p_limite: limite,
  });
  if (error) {
    if (error.code === "PGRST202") return { perguntas: 0 };
    console.error("Publike: falha ao perguntar das conquistas:", error.message);
    return { perguntas: 0, motivo: "Não foi possível perguntar das conquistas." };
  }
  return { perguntas: Number(data ?? 0) };
}

/**
 * Procuradas sem vaga (migração 20270822120000): uma vez por semana, com o envio ligado no Admin, a empresa que já
 * anunciou a função e as agências ficam sabendo das funções procuradas sem vaga. `agora`: o "Mandar agora" do Admin.
 */
export async function avisarProcuradas(agora = false): Promise<{ avisos: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisos: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_procuradas", {
    p_chave: acesso.chave,
    p_limite: 50,
    p_agora: agora,
  });
  if (error) {
    if (error.code === "PGRST202") return { avisos: 0 };
    console.error("Publike: falha ao avisar as procuradas sem vaga:", error.message);
    return { avisos: 0, motivo: "Não foi possível avisar as procuradas sem vaga." };
  }
  return { avisos: Number(data ?? 0) };
}

/**
 * O vencimento da vaga (migração 20270529120000): para quem publicou, 2 dias antes, no dia e 7 dias depois (se não
 * renovou), das 8h às 20h. Sem a migração, nada (e sem `motivo`).
 */
export async function avisarVencimentos(limite = 100): Promise<{ avisos: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisos: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_vencimentos", {
    p_chave: acesso.chave,
    p_limite: limite,
  });
  if (error) {
    if (error.code === "PGRST202") return { avisos: 0 };
    console.error("Publike: falha ao avisar o vencimento das vagas:", error.message);
    return { avisos: 0, motivo: "Não foi possível avisar o vencimento das vagas." };
  }
  return { avisos: Number(data ?? 0) };
}

/**
 * A vaga ainda está aberta? (migração 20271003120000): a pergunta para quem publicou a vaga no ar há 14 dias ou mais
 * desde a última confirmação e com 10 curtidas ou mais, ou que alguém perguntou pelo "Ainda está aberta?" (das 8h às
 * 20h, no máximo uma a cada 7 dias por vaga; no sino, no celular, no WhatsApp e por e-mail). Sem a migração, nada (e
 * sem `motivo`).
 */
/**
 * "Quem você contratou?" (migração 20271006120000): 5 dias depois do primeiro aceite numa vaga sem ninguém em
 * Contratados, a pergunta vai até quem publicou, com o nome de cada aceito (no e-mail, um botão por pessoa; sem entrar
 * no Publike), no sino, no celular e no WhatsApp. Das 8h às 20h, uma vaga por conta por dia. `agora`: fora do horário
 * (o Admin). Sem a migração, nada (e sem `motivo`).
 */
export async function perguntarQuemContratou(limite = 30, agora = false): Promise<{ perguntas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { perguntas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_perguntar_quem_contratou", {
    p_chave: acesso.chave,
    p_limite: limite,
    p_agora: agora,
  });
  if (error) {
    if (error.code === "PGRST202") return { perguntas: 0 };
    console.error("Publike: falha ao perguntar quem foi contratado:", error.message);
    return { perguntas: 0, motivo: "Não foi possível perguntar às empresas quem foi contratado." };
  }
  return { perguntas: Number(data ?? 0) };
}

/**
 * A resposta no prazo (migrações 20271008120000 e 20271205120000): candidatura sem resposta há 5 dias numa vaga no ar
 * dá o alerta a quem publicou, com 3 dias de prazo; vencido o prazo com gente esperando, a vaga desce na busca e mostra
 * "Responde devagar" (antes, era suspensa), e quem espera há 10 dias recebe o aviso; com o retorno, o aviso sai. Os
 * avisos das 8h às 20h. Sem a migração, nada (e sem `motivo`).
 */
export async function cobrarRespostasNoPrazo(
  limite = 50,
): Promise<{ alertas: number; devagar?: number; suspensas: number; religadas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { alertas: 0, suspensas: 0, religadas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_respostas_no_prazo", {
    p_chave: acesso.chave,
    p_limite: limite,
  });
  if (error) {
    if (error.code === "PGRST202") return { alertas: 0, suspensas: 0, religadas: 0 };
    console.error("Publike: falha ao cobrar as respostas no prazo:", error.message);
    return { alertas: 0, suspensas: 0, religadas: 0, motivo: "Não foi possível cobrar as respostas no prazo." };
  }
  return {
    alertas: Number(data?.alertas ?? 0),
    devagar: Number(data?.devagar ?? 0),
    suspensas: Number(data?.suspensas ?? 0),
    religadas: Number(data?.religadas ?? 0),
  };
}

export async function perguntarSeContinua(limite = 50): Promise<{ perguntas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { perguntas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_perguntar_se_continua", {
    p_chave: acesso.chave,
    p_limite: limite,
  });
  if (error) {
    if (error.code === "PGRST202") return { perguntas: 0 };
    console.error("Publike: falha ao perguntar se a vaga continua aberta:", error.message);
    return { perguntas: 0, motivo: "Não foi possível perguntar se as vagas continuam abertas." };
  }
  return { perguntas: Number(data ?? 0) };
}

/**
 * Os selos de reputação de quem publica vaga (migração 20271004120000; src/lib/selos.ts): o banco refaz a conta de quem
 * tem vaga no ar, no máximo a cada meia hora (o robô chama a cada minuto). Sem a migração, nada (e sem `motivo`).
 */
export async function calcularSelos(): Promise<{ contas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { contas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_calcular_selos", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { contas: 0 };
    console.error("Publike: falha ao refazer os selos:", error.message);
    return { contas: 0, motivo: "Não foi possível refazer os selos de quem publica." };
  }
  return { contas: Number(data ?? 0) };
}

/**
 * "A empresa te respondeu?" (migração 20270526120000): 2 dias depois do contato numa vaga, a pergunta para a pessoa (no
 * sino, no celular e por e-mail); sem resposta ou "Ainda não", de novo em 3 dias, no máximo 2 vezes. Sem a migração,
 * nada (e sem `motivo`).
 */
export async function perguntarSeRespondeu(limite = 100): Promise<{ perguntas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { perguntas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_perguntar_se_respondeu", {
    p_chave: acesso.chave,
    p_limite: limite,
  });
  if (error) {
    if (error.code === "PGRST202") return { perguntas: 0 };
    console.error("Publike: falha ao perguntar se a empresa respondeu:", error.message);
    return { perguntas: 0, motivo: "Não foi possível perguntar se a empresa respondeu." };
  }
  return { perguntas: Number(data ?? 0) };
}

/**
 * Quem deu match numa vaga de contato direto e não chamou (migração 20271109120000; 30/11/2026, Marcelo: "a empresa
 * fica esperando e o candidato também"): 3 horas depois, das 9h às 19h, o aviso 'chamar_empresa' com o link de um toque
 * (sino, celular, e-mail e WhatsApp). Sem a migração, nada (e sem `motivo`).
 */
export async function lembrarDeChamar(limite = 50): Promise<{ lembretes: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { lembretes: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_lembrar_de_chamar", {
    p_chave: acesso.chave,
    p_limite: limite,
  });
  if (error) {
    if (error.code === "PGRST202") return { lembretes: 0 };
    console.error("Publike: falha ao lembrar quem deu match de chamar a empresa:", error.message);
    return { lembretes: 0, motivo: "Não foi possível lembrar quem deu match de chamar a empresa." };
  }
  return { lembretes: Number(data ?? 0) };
}

/**
 * O SMS da entrevista que não chegou pelo WhatsApp (migração 20271115120000): a empresa, o dia, a hora e o link, um por
 * entrevista. Sem a chave da SendPulse, nem pede a lista (nada fica marcado como enviado).
 */
export async function enviarSmsDasEntrevistas(): Promise<{ sms: number; falhas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso || !smsConfigurado()) return { sms: 0, falhas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_sms_da_entrevista", { p_chave: acesso.chave, p_limite: 10 });
  if (error) {
    if (error.code === "PGRST202") return { sms: 0, falhas: 0 };
    console.error("Publike: falha ao ler os SMS das entrevistas:", error.message);
    return { sms: 0, falhas: 0, motivo: "Não foi possível ler os SMS das entrevistas." };
  }
  const site = (urlDosEmails() ?? SITE_URL).replace(/^https?:\/\//, "").replace(/\/$/, "");
  let sms = 0;
  let falhas = 0;
  for (const x of data ?? []) {
    const link = `${site}${x.link.startsWith("/") ? x.link : `/${x.link}`}`;
    const r = await enviarSms(x.numero, smsDaEntrevista(x.empresa, x.quando, link));
    if (r.ok) sms++;
    else falhas++;
    await acesso.cliente.rpc("servidor_sms_resultado", { p_chave: acesso.chave, p_id: x.id, p_erro: r.ok ? "" : r.erro });
  }
  return { sms, falhas };
}

/**
 * O aviso crítico (entrevista, lembrete, match, convite) que não saiu pelo WhatsApp por um motivo fora da regra
 * (migração 20271113120000): um e-mail para a equipe com a lista, uma vez por aviso.
 */
export async function alertarAvisosCriticos(): Promise<{ alertados: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { alertados: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_alertar_avisos_criticos", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { alertados: 0 };
    console.error("Publike: falha ao alertar os avisos críticos do WhatsApp:", error.message);
    return { alertados: 0, motivo: "Não foi possível alertar os avisos críticos do WhatsApp." };
  }
  return { alertados: Number(data ?? 0) };
}

/**
 * A conversa com a equipe sem resposta e a janela de 24 horas perto de fechar (migração 20271112120000): a equipe
 * recebe o aviso de novo, uma vez, faltando 4 horas.
 */
export async function lembrarEquipeDaJanela(): Promise<{ avisos: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisos: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_lembrar_equipe_janela", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { avisos: 0 };
    console.error("Publike: falha ao avisar a equipe da janela do WhatsApp:", error.message);
    return { avisos: 0, motivo: "Não foi possível avisar a equipe da janela do WhatsApp." };
  }
  return { avisos: Number(data ?? 0) };
}

/**
 * O retorno a quem não seguiu (migração 20261230120000): as dispensas de 15 minutos atrás viram o aviso
 * `dispensada`, das 8h às 20h. Sem a migração, nada (e sem `motivo`, para a tarefa não responder 500).
 */
export async function enviarRetornos(): Promise<{ enviados: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { enviados: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_retornos", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { enviados: 0 };
    console.error("Publike: falha ao mandar os retornos:", error.message);
    return { enviados: 0, motivo: "Não foi possível mandar os retornos de quem não seguiu." };
  }
  return { enviados: Number(data ?? 0) };
}

/**
 * O Painel do admin: guarda os números de ontem (e os dias que faltarem nas últimas 2 semanas), depois das 00:15
 * (migração 20270401120000). Sem a migração, nada (e sem `motivo`).
 */
export async function guardarIndicadores(): Promise<{ guardados: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { guardados: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_guardar_indicadores", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { guardados: 0 };
    console.error("Publike: falha ao guardar os números do Painel:", error.message);
    return { guardados: 0, motivo: "Não foi possível guardar os números de ontem do Painel." };
  }
  return { guardados: Number(data ?? 0) };
}

/**
 * O resumo da Base da Receita (Admin › Base da Receita; migração 20270725120000): reconta a cada 6 horas e depois de
 * uma carga terminar, para a tela ler o guardado (contar na hora passava dos 8 s do banco). Fora disso, uma linha só.
 * Sem a migração, nada; uma falha também não vira problema (a tela mostra o último guardado e a próxima volta tenta).
 * Com o pg_cron (migração 20271117120000), quem reconta é o banco, sem o limite de 8 s: aqui volta sempre "não".
 */
export async function guardarResumoDaReceita(): Promise<{ recontado: boolean }> {
  const acesso = acessoFila();
  if (!acesso) return { recontado: false };
  const { data, error } = await acesso.cliente.rpc("servidor_resumo_receita", { p_chave: acesso.chave });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: o resumo da Base da Receita não foi recontado:", error.message);
    return { recontado: false };
  }
  return { recontado: data === true };
}

/**
 * O lembrete na véspera da entrevista, das 18h às 22h (Brasília), para o candidato e para quem marcou (migração
 * 20270102120000). Sem a migração, nada (e sem `motivo`).
 */
export async function lembrarEntrevistas(): Promise<{ lembradas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { lembradas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_lembretes_entrevista", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { lembradas: 0 };
    console.error("Publike: falha ao lembrar as entrevistas:", error.message);
    return { lembradas: 0, motivo: "Não foi possível lembrar as entrevistas de amanhã." };
  }
  return { lembradas: Number(data ?? 0) };
}

/**
 * A entrevista em vídeo (migração 20270105120000): vence o pedido de quem não respondeu em 5 dias e lembra, uma vez,
 * quando faltam 2 dias (das 8h às 20h). Sem a migração, nada (e sem `motivo`).
 */
export async function prazosDaEntrevistaVideo(): Promise<{ lembradas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { lembradas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_video_prazos", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { lembradas: 0 };
    console.error("Publike: falha nos prazos da entrevista em vídeo:", error.message);
    return { lembradas: 0, motivo: "Não foi possível conferir os prazos das entrevistas em vídeo." };
  }
  return { lembradas: Number(data ?? 0) };
}

/** A automação "Lembrar dos parados": um aviso por vaga para quem publicou, das 8h às 20h (migração 20270109120000). */
export async function lembrarParados(): Promise<{ lembrados: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { lembrados: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_automacoes_parados", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { lembrados: 0 };
    console.error("Publike: falha no lembrete dos parados:", error.message);
    return { lembrados: 0, motivo: "Não foi possível lembrar dos candidatos parados." };
  }
  return { lembrados: Number(data ?? 0) };
}

/** As notícias de hoje num aviso só, no sino e no celular: a partir das 18h, uma vez por dia (migração 20261202120000). */
export async function avisarNoticiasDoDia(): Promise<{ avisadas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisadas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_noticias", { p_chave: acesso.chave });
  if (error) {
    // banco sem a migração: nada a fazer
    if (error.code === "PGRST202") return { avisadas: 0 };
    console.error("Publike: falha ao avisar as notícias do dia:", error.message);
    return { avisadas: 0, motivo: "Não foi possível avisar as notícias do dia." };
  }
  return { avisadas: Number(data ?? 0) };
}

/** Os resultados dos testes Publike saem 12 meses depois que a vaga sai do ar (migração 20261204120000). */
export async function limparTestesAntigos(): Promise<{ apagados: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { apagados: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_limpar_avaliacoes", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { apagados: 0 };
    console.error("Publike: falha ao limpar os testes antigos:", error.message);
    return { apagados: 0, motivo: "Não foi possível apagar os resultados antigos dos testes." };
  }
  return { apagados: Number(data ?? 0) };
}

/**
 * O aviso "Sua página de carreiras está liberada" para as contas que passaram de 10 vagas publicadas (migração
 * 20270212120000; uma vez por conta). O e-mail e o celular saem com os outros avisos.
 */
export async function avisarLiberacoesPorMeta(): Promise<{ avisadas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisadas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_liberacoes", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { avisadas: 0 };
    console.error("Publike: falha ao avisar as liberações:", error.message);
    return { avisadas: 0, motivo: "Não foi possível avisar as funcionalidades liberadas." };
  }
  return { avisadas: Number(data ?? 0) };
}

/**
 * A garantia acompanhada com o cliente (migração 20270410120000): 7 dias antes do fim da garantia de cada colocação
 * de agência com o Plano Agência, o cliente recebe a pergunta "continua?" (ou a agência, o lembrete, sem o e-mail do
 * cliente). Devolve quantas perguntas saíram.
 */
export async function perguntarGarantias(): Promise<{ perguntas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { perguntas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_perguntar_garantias", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { perguntas: 0 };
    console.error("Publike: falha ao perguntar as garantias:", error.message);
    return { perguntas: 0, motivo: "Não foi possível perguntar as garantias aos clientes." };
  }
  return { perguntas: Number(data ?? 0) };
}

/**
 * Os planos por faixa (migrações 20270407120000 e 20270412120000): quem passou das vagas no ar da faixa ganha 30 dias
 * para mudar de plano, com o aviso no sino ao passar e de novo a 7 dias do fim. Nada trava. Devolve quantos avisos.
 */
export async function avisarFaixasDosPlanos(): Promise<{ avisadas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisadas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_faixas", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { avisadas: 0 };
    console.error("Publike: falha ao avisar as faixas dos planos:", error.message);
    return { avisadas: 0, motivo: "Não foi possível avisar quem passou da faixa do plano." };
  }
  return { avisadas: Number(data ?? 0) };
}

/**
 * O plano por 30 dias, sem renovar (migração 20270416120000): o aviso 3 dias antes do fim e no dia, com o link para
 * comprar mais 30 dias ou assinar. Devolve quantas contas foram avisadas.
 */
export async function avisarFimDosPlanosDe30Dias(): Promise<{ avisadas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisadas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_fim_avulsas", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { avisadas: 0 };
    console.error("Publike: falha ao avisar o fim dos planos de 30 dias:", error.message);
    return { avisadas: 0, motivo: "Não foi possível avisar o fim dos planos de 30 dias." };
  }
  return { avisadas: Number(data ?? 0) };
}

/**
 * As consultas de salário pelas vagas (claude/plano-consulta-de-salarios.md; migração 20270218120000): 2 a cada 5
 * vagas novas de quem contrata, com o aviso no sino. Devolve quantas contas ganharam.
 */
export async function darConsultasDeSalario(): Promise<{ contas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { contas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_creditos_salario", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { contas: 0 };
    console.error("Publike: falha ao dar as consultas de salário:", error.message);
    return { contas: 0, motivo: "Não foi possível dar as consultas de salário pelas vagas." };
  }
  return { contas: Number(data ?? 0) };
}

/**
 * As buscas salvas de Talentos com o aviso ligado (migração 20270308120000): uma vez por semana, quantos talentos
 * novos batem com cada uma. Devolve quantas contas foram avisadas.
 */
export async function avisarBuscasDeTalentos(): Promise<{ avisadas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisadas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_buscas_talentos", { p_chave: acesso.chave });
  if (error) {
    if (error.code === "PGRST202") return { avisadas: 0 };
    console.error("Publike: falha ao avisar as buscas de Talentos:", error.message);
    return { avisadas: 0, motivo: "Não foi possível avisar as buscas salvas de Talentos." };
  }
  return { avisadas: Number(data ?? 0) };
}

export async function processarFilas() {
  try {
    // as Automações personalizadas primeiro: o que elas fazem também vira aviso e e-mail (import aqui: o motor
    // usa o acessoFila deste arquivo)
    const regras = await import("./regras").then((m) => m.processarRegras()).catch(() => null);
    if (regras?.motivo) console.warn(`Publike: ${regras.motivo}`);
    // as perguntas do match: a conversa começa logo depois do aceite (import aqui pelo mesmo motivo)
    const perguntas = await import("./perguntas-do-match").then((m) => m.perguntarNosMatches()).catch(() => null);
    if (perguntas?.motivo) console.warn(`Publike: ${perguntas.motivo}`);
    const [ia, avaliacoes, recados, comentarios] = await Promise.all([
      revisarAnunciosPendentes(),
      revisarAvaliacoesPendentes(),
      revisarRecadosPendentes(),
      revisarComentariosPendentes(),
    ]);
    if (comentarios.erros) console.warn(`Publike: ${comentarios.erros} comentário(s) vão ser revisados de novo.`);
    if (avaliacoes.erros) console.warn(`Publike: ${avaliacoes.erros} avaliação(ões) vão ser revisadas de novo.`);
    if (recados.erros) console.warn(`Publike: ${recados.erros} recado(s) vão ser revisados de novo.`);
    // a IA pode ter tirado um anúncio do ar: esses avisos também saem agora
    await Promise.all([enviarEmailsPendentes(), enviarPushPendentes()]);
    if (ia.erros) console.warn(`Publike: ${ia.erros} revisão(ões) da IA vão ser tentadas de novo.`);
  } catch (e) {
    console.error("Publike: falha ao processar as filas:", textoDoErro(e));
  }
}

/**
 * Rota do currículo (migração 20270606120000): uma semana depois de entregar as cópias, "Alguém te chamou?" (no sino,
 * no celular e por e-mail), das 8h às 20h, uma vez por rota. Sem a migração, nada.
 */
export async function perguntarRotas(limite = 100): Promise<{ perguntas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { perguntas: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_perguntar_rotas", {
    p_chave: acesso.chave,
    p_limite: limite,
  });
  if (error) {
    if (error.code === "PGRST202") return { perguntas: 0 };
    console.error("Publike: falha ao perguntar das rotas do currículo:", error.message);
    return { perguntas: 0, motivo: "Não foi possível perguntar das rotas do currículo." };
  }
  return { perguntas: Number(data ?? 0) };
}

/**
 * O mês no Publike (migração 20271019120000; claude/plano-concentrar-contratacoes.md, parte 4): na primeira terça do
 * mês, das 10h às 18h, cada conta que contrata recebe o ganho do mês passado, o "Contratou?" e o radar da cidade. Sino,
 * celular e e-mail. Começa desligado (privado.config_mes_no_publike). Sem a migração, nada.
 */
export async function avisarMesNoPublike(agora = false): Promise<{ avisos: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisos: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_mes_no_publike", {
    p_chave: acesso.chave,
    p_limite: 100,
    p_agora: agora,
  });
  if (error) {
    if (error.code === "PGRST202") return { avisos: 0 };
    console.error("Publike: falha ao avisar o mês no Publike:", error.message);
    return { avisos: 0, motivo: "Não foi possível avisar o mês no Publike." };
  }
  return { avisos: Number(data ?? 0) };
}

/**
 * O currículo na semana (migração 20270904120000; claude/plano-curriculo-otimizado.md, fase 2): uma vez por semana,
 * quem tem currículo fica sabendo quantas empresas abriram e quantos convites chegaram, com uma dica (contar falando o
 * que fazia, atualizar ou melhorar). Sino, celular e e-mail. Começa desligado (Admin › Qualificados). `agora`: o
 * "Mandar agora" do Admin. Sem a migração, nada (e sem `motivo`).
 */
export async function avisarCurriculosDaSemana(agora = false): Promise<{ avisos: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisos: 0 };
  const { data, error } = await acesso.cliente.rpc("servidor_avisar_curriculos_da_semana", {
    p_chave: acesso.chave,
    p_limite: 100,
    p_agora: agora,
  });
  if (error) {
    if (error.code === "PGRST202") return { avisos: 0 };
    console.error("Publike: falha ao avisar o currículo da semana:", error.message);
    return { avisos: 0, motivo: "Não foi possível avisar o currículo da semana." };
  }
  return { avisos: Number(data ?? 0) };
}
