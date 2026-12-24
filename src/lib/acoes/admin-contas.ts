"use server";

import { diaADiaDoFormulario } from "@/lib/jeito-de-trabalhar";
import { randomBytes } from "node:crypto";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { mensagemDeErro } from "@/lib/erros";
import { limparFotosDeTrabalho } from "@/lib/servidor/arquivos";
import { urlDosEmails } from "@/lib/servidor/ambiente";
import { salvarContatoDireto } from "@/lib/servidor/contato-direto";
import { mandarEmailDeAcesso } from "@/lib/servidor/email-acesso";
import { enviarEmailsPendentes, enviarPushPendentes, processarFilas } from "@/lib/servidor/filas";
import { clienteAdminOuNulo, type ClienteBanco } from "@/lib/supabase/admin";
import { telefoneDoLogin } from "@/lib/telefone-login";
import {
  lerAssuntoDoPost,
  lerEmailDoPost,
  lerHandle,
  lerLinkDaVagaDoPost,
  lerLinkDoPost,
  lerWhatsappDoPost,
  LINK_SO_POR_EMAIL,
} from "@/lib/candidatura";
import type { EstadoForm, Resultado } from "@/lib/tipos";
import { errosPorCampo, lerAnuncio, lerPerfil, lerServicos, registroDoAnuncio, UUID } from "@/lib/validacao";
import { ajustarErros, completarAnuncio } from "@/lib/servidor/completar-anuncio";
import { salvarTriagem } from "@/lib/servidor/triagem";
import { areasSemRepetir } from "@/lib/constantes";
import { LIMITES_MENSAGEM_EQUIPE } from "@/lib/mensagem-equipe";
import { gravarVaga } from "@/lib/servidor/comeca-ja";
import { conferirExigencias } from "@/lib/servidor/exigencias";
import { emailValido } from "@/lib/email-valido";

// Contas criadas pela equipe (quem pediu ajuda para entrar no Publike, como uma
// agência que mandou a lista de vagas). Só no admin, no computador do dono.

const FORA = "O admin só funciona no seu computador, com o site rodando em modo de desenvolvimento.";

/** A conta que já usa este e-mail para entrar (a busca do admin também olha o e-mail de login). */
async function contaDoEmail(c: ClienteBanco, email: string) {
  const { data } = await c.rpc("admin_listar_usuarios", { p_busca: email, p_filtro: "todos", p_limite: 20 });
  return data?.find((u) => u.email?.toLowerCase() === email)?.id ?? null;
}

/** Cria o login (só com o e-mail, sem senha) e o perfil. O e-mail de acesso vai agora ou depois. */
export async function criarContaPeloAdmin(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };

  const login = String(formData.get("login") ?? "")
    .trim()
    .toLowerCase();
  // o e-mail de contato (o que aparece no match) é o de login, se não vier outro
  if (!String(formData.get("email") ?? "").trim()) formData.set("email", login);
  formData.set("receber_emails", "on");
  const leitura = lerPerfil(formData, { admin: true });
  const erros: Record<string, string> = leitura.success ? {} : errosPorCampo(leitura.error);
  if (!emailValido(login)) erros.login = "Confira o e-mail.";
  if (!leitura.success || Object.keys(erros).length) return { ok: false, erro: "Confira os campos marcados.", erros };
  const d = leitura.data;

  const existente = await contaDoEmail(c, login);
  if (existente) redirect(`/admin/usuarios/${existente}?existente=1`);

  const { data: criado, error: erroLogin } = await c.auth.admin.createUser({
    email: login,
    email_confirm: true,
    user_metadata: { name: d.nome, criada_pela_equipe: true },
  });
  if (erroLogin || !criado.user) {
    return { ok: false, erro: `O Supabase não criou o login: ${erroLogin?.message ?? "erro desconhecido"}` };
  }
  const id = criado.user.id;

  const { error: erroPerfil } = await c
    .from("perfis")
    .insert({ id, nome: d.nome, tipo: d.tipo, cidade: d.cidade, bairro: d.bairro, sobre: d.sobre, cnpj: d.cnpj });
  const { error: erroContato } = erroPerfil
    ? { error: null }
    : await c.from("contatos").insert({ perfil_id: id, whatsapp: d.whatsapp, email: d.email, receber_emails: true });
  const erro = erroPerfil ?? erroContato;
  if (erro) {
    // sem perfil, o login não serve para nada: desfaz para dar para tentar de novo
    await c.auth.admin.deleteUser(id);
    if (erro.hint === "cnpj")
      return { ok: false, erro: "Confira os campos marcados.", erros: { cnpj: mensagemDeErro(erro) } };
    return { ok: false, erro: mensagemDeErro(erro, "Não foi possível criar o perfil.") };
  }
  // conta nova avisa a equipe por e-mail (como no cadastro normal)
  after(processarFilas);
  // veio de um convite (Admin > Convites): o convite fica ligado à conta
  const convite = String(formData.get("convite") ?? "");
  if (UUID.test(convite)) {
    const { error: erroConvite } = await c
      .from("convites")
      .update({ usuario_id: id, status: "autorizou" })
      .eq("id", convite);
    if (erroConvite) console.error("Publike: não deu para ligar o convite à conta:", erroConvite.message);
  }

  let aviso = "";
  if (formData.get("enviar_acesso") === "on") {
    const envio = await mandarEmailDeAcesso(c, { email: login, nome: d.nome, primeiro: true, vagas: 0, servicos: 0 });
    aviso = envio.ok ? "&acesso=1" : `&acesso=0&erro_acesso=${encodeURIComponent(envio.erro)}`;
  }
  revalidatePath("/admin/usuarios");
  redirect(`/admin/usuarios/${id}?criada=1${aviso}`);
}

/**
 * Cria o perfil de uma conta que já entrou (login feito) mas ainda não terminou o perfil: a empresa
 * autorizou e vai completar depois. Com o perfil, dá para publicar em nome dela; no primeiro acesso,
 * ela confere os dados e aceita as regras, como numa conta criada pela equipe.
 */
export async function criarPerfilPeloAdmin(
  usuarioId: string,
  _anterior: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Conta não encontrada." };
  // a ficha do admin (a mesma da página da conta): o login existe e o e-mail dele
  const { data: ficha, error: erroConta } = await c.rpc("admin_usuario", { p_id: usuarioId });
  const conta = ficha as unknown as { email: string | null; perfil: unknown } | null;
  if (erroConta || !conta) return { ok: false, erro: "Conta não encontrada." };
  if (conta.perfil) redirect(`/admin/usuarios/${usuarioId}/publicar`);

  // o e-mail de contato (o que aparece no match) é o de login, se não vier outro
  if (!String(formData.get("email") ?? "").trim() && conta.email) formData.set("email", conta.email);
  formData.set("receber_emails", "on");
  const leitura = lerPerfil(formData, { admin: true });
  if (!leitura.success) return { ok: false, erro: "Confira os campos marcados.", erros: errosPorCampo(leitura.error) };
  const d = leitura.data;

  const { error: erroPerfil } = await c.from("perfis").insert({
    id: usuarioId,
    nome: d.nome,
    tipo: d.tipo,
    cidade: d.cidade,
    bairro: d.bairro,
    sobre: d.sobre,
    cnpj: d.cnpj,
  });
  if (erroPerfil) {
    if (erroPerfil.hint === "cnpj")
      return { ok: false, erro: "Confira os campos marcados.", erros: { cnpj: mensagemDeErro(erroPerfil) } };
    return { ok: false, erro: mensagemDeErro(erroPerfil, "Não foi possível criar o perfil.") };
  }
  const { error: erroContato } = await c
    .from("contatos")
    .upsert({ perfil_id: usuarioId, whatsapp: d.whatsapp, email: d.email, receber_emails: true });
  if (erroContato) console.error("Publike: o perfil saiu, mas o contato não:", erroContato.message);
  after(processarFilas);
  revalidatePath("/admin/usuarios");
  redirect(`/admin/usuarios/${usuarioId}/publicar?perfil=1${erroContato ? "&contato=0" : ""}`);
}

/** Manda (ou manda de novo) o link de entrar para o e-mail de login da conta. */
export async function enviarAcessoPeloAdmin(usuarioId: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Pedido inválido." };

  const { data, error } = await c.auth.admin.getUserById(usuarioId);
  const email = data?.user?.email;
  if (error || !data?.user) return { ok: false, erro: "Conta não encontrada." };
  if (!email) return { ok: false, erro: "Esta conta entra pelo celular: não tem e-mail de login para mandar o link." };
  if (data.user.banned_until && new Date(data.user.banned_until).getTime() > Date.now()) {
    return { ok: false, erro: "A conta está suspensa: o link não funcionaria." };
  }

  const ativos = (tipo: "vaga" | "servico") =>
    c
      .from("anuncios")
      .select("id", { count: "exact", head: true })
      .eq("autor_id", usuarioId)
      .eq("status", "ativo")
      .eq("tipo", tipo);
  const [{ data: perfil }, { count: vagas }, { count: servicos }] = await Promise.all([
    c.from("perfis").select("nome").eq("id", usuarioId).maybeSingle(),
    ativos("vaga"),
    ativos("servico"),
  ]);
  const envio = await mandarEmailDeAcesso(c, {
    email,
    nome: perfil?.nome ?? "tudo bem",
    // nunca entrou: vai o texto de boas-vindas, que passa pelo perfil para aceitar as regras
    primeiro: !data.user.last_sign_in_at,
    vagas: vagas ?? 0,
    servicos: servicos ?? 0,
  });
  if (!envio.ok) return { ok: false, erro: envio.erro };
  refresh();
  return { ok: true, mensagem: `Link de acesso enviado para ${email}. Ele vale por pouco tempo e funciona uma vez.` };
}

/** De onde veio a vaga vista: vai junto na vaga, além do formulário. */
type DadosDaFonte = {
  fonte_handle: string;
  fonte_link: string;
  fonte_site: string | null;
  /** o e-mail do post e o assunto que ele pede; só quando há e-mail (migração 20280213120000) */
  fonte_email?: string;
  fonte_assunto?: string | null;
  contratante: string | null;
};

/** Publica uma vaga em nome da conta (o formulário do admin). Não redireciona: quem chama decide. */
async function gravarEmNomeDe(
  c: ClienteBanco,
  usuarioId: string,
  formData: FormData,
  /** o que vai junto na vaga, além do formulário (a vaga vista: a fonte e quem contrata) */
  extra: Partial<DadosDaFonte> = {},
): Promise<
  | { ok: true; id: string }
  | { ok: false; erro: string; erros?: Record<string, string>; exigencias?: EstadoForm["exigencias"] }
> {
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Conta não encontrada." };
  const { data: perfil } = await c.from("perfis").select("tipo, suspenso_ate").eq("id", usuarioId).maybeSingle();
  if (!perfil) return { ok: false, erro: "Esta conta ainda não tem perfil. Crie o perfil antes de publicar." };
  if (perfil.suspenso_ate && new Date(perfil.suspenso_ate).getTime() > Date.now()) {
    return { ok: false, erro: "A conta está suspensa: não dá para publicar em nome dela." };
  }

  // como na publicação normal: sem ponto no mapa, o meio do bairro; a confidencial (sem CEP, endereço nem
  // pino na tela), o meio do bairro ou o centro da cidade; sem categoria ou descrição, as do título
  const trocas = await completarAnuncio(formData);
  // a equipe pode usar o link de qualquer site na candidatura no site da empresa
  const leitura = lerAnuncio(formData, { equipe: true });
  if (!leitura.ok)
    return { ok: false, erro: "Confira os campos marcados.", erros: ajustarErros(leitura.erros, trocas) };
  const d = leitura.dados;
  if (d.tipo !== "vaga") return { ok: false, erro: "Pelo admin dá para publicar só vagas." };
  // o trecho que a lei não deixa (sexo, idade, aparência...): a equipe não declara pela empresa, só tira o trecho
  const travada = await conferirExigencias(formData, d, { equipe: true });
  if (travada) return { ok: false, erro: travada.erro ?? "Confira o texto da vaga.", exigencias: travada.exigencias };

  const diaADia = diaADiaDoFormulario(formData, d.tipo);
  const { data, error } = await gravarVaga({ ...registroDoAnuncio(d), ...(diaADia ? { dia_a_dia: diaADia } : {}) }, (r) =>
    c
      .from("anuncios")
      .insert({ ...r, ...extra, tipo: d.tipo, autor_id: usuarioId })
      .select("id")
      .single(),
  );
  if (error) {
    const erro = mensagemDeErro(error);
    if (error.hint === "contratante" || error.hint === "pagamento_ate" || error.hint === "link_candidatura") {
      return { ok: false, erro: "Confira os campos marcados.", erros: { [error.hint]: erro } };
    }
    return { ok: false, erro };
  }
  await salvarTriagem(c, data.id, d.triagem);
  return { ok: true, id: data.id };
}

/**
 * Admin › Vagas vistas › Publicar (migração 20280130120000; claude/plano-vagas-vistas-no-instagram.md): a vaga que a
 * equipe viu numa página conhecida do Instagram sai pela conta oficial do Publike, com o WhatsApp do post na
 * candidatura e a empresa do post como quem contrata. O banco confere a página na lista, a conta e quem pediu para
 * não aparecer, e deixa a vaga 7 dias no ar.
 */
export async function publicarVagaVista(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  const v = await dadosDaVagaVista(c, formData);
  if (!v.ok) return v;
  const r = await gravarEmNomeDe(c, v.conta, formData, v.extra);
  if (!r.ok) return r;
  after(processarFilas);
  revalidatePath("/");
  redirect(`/admin/vagas-vistas?publicada=${r.id}`);
}

/**
 * Várias vagas do mesmo post (18/12/2026: o "Publicar todas de uma vez" saía como vaga comum da conta do Publike, sem a
 * fonte): todas com a página, o post, o WhatsApp e a empresa do alto.
 */
export async function publicarVariasVagasVistas(formData: FormData, outras: OutraVaga[]): Promise<ResultadoVarias> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  const v = await dadosDaVagaVista(c, formData);
  if (!v.ok) return v;
  const r = await gravarVarias(c, v.conta, formData, outras, v.extra);
  if (r.ok) revalidatePath("/admin/vagas-vistas");
  return r;
}

/** A conta oficial e o que vai na vaga vista (a página, o post e a empresa); o formulário leva o WhatsApp do post. */
async function dadosDaVagaVista(
  c: ClienteBanco,
  formData: FormData,
): Promise<
  | {
      ok: true;
      conta: string;
      extra: DadosDaFonte;
    }
  | { ok: false; erro: string }
> {
  const { data: painel, error } = await c.rpc("admin_vagas_vistas");
  if (error) return { ok: false, erro: "Falta a migração 20280130120000_vagas_vistas.sql neste banco." };
  const { conta: oficial, fontes = [] } = (painel ?? {}) as {
    conta?: { id?: string } | null;
    fontes?: { handle: string; ativa: boolean }[];
  };
  const conta = oficial?.id;
  if (!conta) return { ok: false, erro: "Falta a conta oficial do Publike (privado.config_vagas_vistas)." };
  const handle = lerHandle(String(formData.get("fonte_handle") ?? ""));
  const link = lerLinkDoPost(String(formData.get("fonte_link") ?? ""));
  const zap = lerWhatsappDoPost(String(formData.get("fonte_whatsapp") ?? ""));
  // o link da vaga no site que o post dá: sem WhatsApp, é a candidatura (migração 20280205130000); com ele, vai à
  // parte, e a vaga mostra os dois (migração 20280207120000)
  const site = lerLinkDaVagaDoPost(String(formData.get("fonte_site") ?? ""));
  // o post que pede o currículo por e-mail: sozinho ou junto dos outros (migração 20280213120000)
  const emailEscrito = String(formData.get("fonte_email") ?? "").trim();
  const email = lerEmailDoPost(emailEscrito);
  if (emailEscrito && !email) return { ok: false, erro: "No alto, confira o e-mail do post (como vagas@empresa.com.br)." };
  const faltam = [
    handle ? null : "escolha a página de onde veio a vaga",
    link ? null : "cole o link do post (instagram.com/p/...)",
    zap || site || email ? null : "escreva o WhatsApp do post, com o DDD, o link da vaga ou o e-mail que o post dá",
  ].filter(Boolean);
  if (!handle || !link || !(zap || site || email)) return { ok: false, erro: `No alto, ${faltam.join("; ")}.` };
  // a página que ainda não está na lista entra agora (24/12/2026, Marcelo: "se nao tiver adiciona"); a bloqueada, não:
  // desbloquear é só na aba Páginas
  const naLista = fontes.find((f) => f.handle === handle);
  if (naLista && !naLista.ativa)
    return { ok: false, erro: `A página @${handle} está bloqueada (Vagas vistas › Páginas): não sai vaga dela.` };
  if (!naLista) {
    const { error: erroDaPagina } = await c.rpc("admin_vagas_vistas_fonte", {
      p_handle: handle,
      p_cidade: String(formData.get("fonte_cidade") || formData.get("cidade") || "").slice(0, 60),
      p_ativa: true,
    });
    if (erroDaPagina) return { ok: false, erro: `A página @${handle} não entrou na lista: ${erroDaPagina.message}` };
  }
  const empresa =
    String(formData.get("fonte_empresa") ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120) || null;
  formData.set("candidatura", "site");
  formData.set("link_candidatura", zap ? `https://wa.me/${zap}` : (site ?? LINK_SO_POR_EMAIL));
  return {
    ok: true,
    conta,
    extra: {
      fonte_handle: handle,
      fonte_link: link,
      fonte_site: zap ? site : null,
      contratante: empresa,
      ...(email
        ? { fonte_email: email, fonte_assunto: lerAssuntoDoPost(String(formData.get("fonte_assunto") ?? "")) }
        : {}),
    },
  };
}

export async function publicarEmNomeDe(
  usuarioId: string,
  _anterior: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  const r = await gravarEmNomeDe(c, usuarioId, formData);
  if (!r.ok) return r;
  // a IA revisa o texto logo depois, como em qualquer vaga
  after(processarFilas);
  revalidatePath("/");
  redirect(`/admin/usuarios/${usuarioId}?publicada=${r.id}`);
}

/** Uma das outras vagas da lista importada: o que muda em relação à vaga do formulário. */
export type OutraVaga = { titulo: string; descricao: string; categoria: string; vagas: number };

export type ResultadoVarias =
  | { ok: true; publicadas: number; falhas: { titulo: string; erro: string }[] }
  | { ok: false; erro: string; campos?: string[] };

/**
 * Admin › Publicar vaga › "Publicar todas de uma vez": a vaga do formulário e as outras da lista importada.
 * O salário, os benefícios, o horário, o endereço e o contato saem do formulário para todas; de cada uma
 * mudam só o título, a descrição, a categoria e quantas pessoas.
 */
export async function publicarVariasEmNomeDe(
  usuarioId: string,
  formData: FormData,
  outras: OutraVaga[],
): Promise<ResultadoVarias> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  // no site da empresa, cada vaga tem o próprio link: uma por vez
  if (outras.length && formData.get("candidatura") === "site")
    return {
      ok: false,
      erro: "Com a candidatura no site da empresa, publique uma vaga por vez: cada uma tem o próprio link.",
      campos: ["link_candidatura"],
    };
  return gravarVarias(c, usuarioId, formData, outras);
}

/**
 * As vagas do mesmo anúncio, de uma vez: a do formulário e as outras da lista, com os campos do formulário (e o
 * `extra` da vaga vista, a fonte e quem contrata, em todas).
 */
async function gravarVarias(
  c: ClienteBanco,
  usuarioId: string,
  formData: FormData,
  outras: OutraVaga[],
  extra: Parameters<typeof gravarEmNomeDe>[3] = {},
): Promise<ResultadoVarias> {
  if (!Array.isArray(outras) || outras.length > 12) return { ok: false, erro: "Vagas demais de uma vez (até 12)." };
  // a primeira (a do formulário) precisa passar: os campos que valem para todas estão nela. Depois dela, o
  // formulário já vem completo (o ponto do mapa do bairro, por exemplo) e serve de base para as outras
  const primeira = await gravarEmNomeDe(c, usuarioId, formData, extra);
  if (!primeira.ok) return { ok: false, erro: primeira.erro, campos: Object.keys(primeira.erros ?? {}) };
  const base = formData;
  let publicadas = 1;
  const falhas: { titulo: string; erro: string }[] = [];
  for (const o of outras) {
    const dados = new FormData();
    for (const [k, v] of base.entries()) dados.append(k, v);
    dados.set("titulo", String(o.titulo ?? "").slice(0, 90));
    // sem descrição, o Publike escreve uma pelo título (como na publicação normal)
    if (String(o.descricao ?? "").trim()) dados.set("descricao", String(o.descricao).slice(0, 3000));
    else dados.delete("descricao");
    dados.set("categoria", String(o.categoria ?? ""));
    dados.set("vagas", String(Number.isInteger(o.vagas) && o.vagas > 0 && o.vagas <= 99 ? o.vagas : 1));
    // o assunto que o post pede é o da primeira vaga: nas outras, o e-mail sai com o nome de cada uma
    const daOutra = extra.fonte_assunto ? { ...extra, fonte_assunto: null } : extra;
    const r = await gravarEmNomeDe(c, usuarioId, dados, daOutra);
    if (r.ok) publicadas++;
    else {
      const campos = Object.values(r.erros ?? {}).join(" ");
      falhas.push({ titulo: o.titulo || "Vaga sem título", erro: campos || r.erro });
    }
  }
  after(processarFilas);
  revalidatePath("/");
  return { ok: true, publicadas, falhas };
}

/**
 * Manda um modelo de e-mail para a conta na hora, mesmo com os avisos desligados
 * (para quando a pessoa não recebeu). `dados`: as variáveis do modelo.
 */
export async function enviarEmailParaConta(
  usuarioId: string,
  modelo: string,
  dados: Record<string, string>,
): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId) || !/^[a-z_]{3,40}$/.test(modelo)) return { ok: false, erro: "Pedido inválido." };
  const { data: id, error } = await c.rpc("admin_enviar_email", {
    p_usuario: usuarioId,
    p_modelo: modelo,
    p_dados: dados,
  });
  if (error || id == null) return { ok: false, erro: mensagemDeErro(error) };

  const envio = await enviarEmailsPendentes(50);
  const { data: estado } = await c.rpc("admin_status_email", { p_id: id });
  const s = estado?.[0];
  refresh();
  if (s?.status === "enviado") return { ok: true, mensagem: "E-mail enviado. Peça para a pessoa olhar também o spam." };
  if (envio.motivo) return { ok: false, erro: `O e-mail ficou na fila: ${envio.motivo}` };
  if (envio.semEndereco)
    return { ok: false, erro: "O e-mail ficou na fila: falta o endereço do site no ar (PUBLIKE_URL_PUBLICA)." };
  return {
    ok: false,
    erro: `O servidor de e-mail recusou: ${s?.erro ?? envio.erros.find((e) => e.id === id)?.erro ?? "erro desconhecido"}`,
  };
}

/**
 * Mensagem da equipe: chega no sino da conta e, com `email`, também no e-mail (a resposta vai para a
 * equipe). O e-mail sai na hora, como no "Enviar agora".
 */
export async function mandarMensagemDaEquipe(
  contaId: string,
  assunto: string,
  texto: string,
  email: boolean,
): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(contaId)) return { ok: false, erro: "Pedido inválido." };
  const { data, error } = await c.rpc("admin_mandar_mensagem_equipe", {
    p_conta: contaId,
    p_assunto: assunto.slice(0, LIMITES_MENSAGEM_EQUIPE.assunto + 20),
    p_texto: texto.slice(0, LIMITES_MENSAGEM_EQUIPE.texto + 50),
    p_email: email,
  });
  if (error?.code === "PGRST202") return { ok: false, erro: "Rode antes a migração da mensagem da equipe." };
  if (error || !data) return { ok: false, erro: mensagemDeErro(error) };
  refresh();
  // a notificação no celular sai já (precisa das chaves das notificações também neste computador)
  after(() => enviarPushPendentes());
  if (!data.email_id) return { ok: true, mensagem: "Mensagem no sino da conta." };

  const envio = await enviarEmailsPendentes(50);
  const { data: estado } = await c.rpc("admin_status_email", { p_id: data.email_id });
  const s = estado?.[0];
  if (s?.status === "enviado") return { ok: true, mensagem: "Mensagem no sino e no e-mail da conta." };
  if (envio.motivo) return { ok: false, erro: `Foi para o sino, mas o e-mail ficou na fila: ${envio.motivo}` };
  return {
    ok: false,
    erro: `Foi para o sino, mas o servidor de e-mail recusou: ${s?.erro ?? envio.erros.find((e) => e.id === data.email_id)?.erro ?? "erro desconhecido"}`,
  };
}

/** Abriu a conta no admin: as respostas dela às mensagens da equipe deixam de ser novas. */
export async function verRespostasDaEquipe(contaId: string): Promise<void> {
  const c = await clienteAdminOuNulo();
  if (!c || !UUID.test(contaId)) return;
  const { error } = await c.rpc("admin_ver_respostas_equipe", { p_conta: contaId });
  if (error && error.code !== "PGRST202") console.error("Publike: não deu para marcar as respostas:", error.message);
}

/** Boas-vindas para quem se cadastrou, não publicou nada e ainda não recebeu. */
export async function enviarBoasVindasPendentes(): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  const { data: total, error } = await c.rpc("admin_boas_vindas_pendentes");
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  if (!total) {
    refresh();
    return {
      ok: true,
      mensagem:
        "Ninguém para receber: todo mundo sem anúncio já recebeu, desligou os avisos ou não tem e-mail confirmado.",
    };
  }
  const envio = await enviarEmailsPendentes(50);
  refresh();
  if (envio.motivo) return { ok: false, erro: `${total} e-mail(s) ficaram na fila: ${envio.motivo}` };
  const falhas = envio.falhas ? ` ${envio.falhas} falharam: veja em E-mails.` : "";
  return { ok: true, mensagem: `Boas-vindas enviadas para ${total} conta(s).${falhas}` };
}

/** Monta (ou atualiza) a vitrine de serviços da conta, com as regras de "Meus serviços". */
export async function salvarServicosEmNomeDe(
  usuarioId: string,
  _anterior: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Conta não encontrada." };

  const leitura = lerServicos(formData);
  if (!leitura.ok) return { ok: false, erro: "Confira os campos marcados.", erros: leitura.erros };
  const d = leitura.dados;
  // pelo admin não sobe foto nova: só ficam as que já estão na pasta da conta
  if (d.servicos.some((s) => s.fotos.some((f) => !f.startsWith(`${usuarioId}/`)))) {
    return { ok: false, erro: "Pelo admin não dá para enviar fotos." };
  }
  const atende = areasSemRepetir(d.atende);

  const { error } = await c.rpc("admin_salvar_servicos_de", {
    p_usuario: usuarioId,
    p_servicos: d.servicos.map((s) => ({
      ...(s.id ? { id: s.id } : {}),
      oficio: s.oficio,
      categoria: s.categoria,
      titulo: s.titulo,
      descricao: s.descricao,
      pagamento_valor: s.pagamento_valor,
      pagamento_unidade: s.pagamento_unidade,
      fotos: s.fotos,
    })),
    p_cidade: d.cidade,
    p_bairro: d.bairro,
    p_lat: d.lat,
    p_lng: d.lng,
    p_atende: atende,
    p_horario: d.horario,
  });
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não foi possível salvar a vitrine agora.") };
  await salvarContatoDireto(c, usuarioId, formData);

  // fotos que nenhum serviço usa mais saem do Storage (como em "Meus serviços")
  const { data: todos } = await c.from("anuncios").select("fotos").eq("autor_id", usuarioId);
  await limparFotosDeTrabalho(
    c,
    usuarioId,
    (todos ?? []).flatMap((a) => a.fotos),
  );
  after(processarFilas);
  revalidatePath("/");
  redirect(`/admin/usuarios/${usuarioId}?servicos=1`);
}

// ------------------------------------------------------------------ acesso da conta

/**
 * "(62) 99999-0000" → "5562999990000" (o Supabase guarda assim). Vazio: null. O mesmo formato do entrar pelo celular
 * (com o 9 no celular; src/lib/telefone-login.ts).
 */
function telefoneDeLogin(valor: string): string | null | "invalido" {
  if (!valor.replace(/\D/g, "")) return null;
  return telefoneDoLogin(valor) ?? "invalido";
}

/**
 * Troca o e-mail e o celular de login da conta (já confirmados: a equipe
 * conferiu com a pessoa) e, se pedido, o contato que aparece nos matches.
 */
export async function alterarLoginPeloAdmin(
  usuarioId: string,
  _anterior: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Pedido inválido." };

  const { data: atual, error: erroLer } = await c.auth.admin.getUserById(usuarioId);
  if (erroLer || !atual?.user) return { ok: false, erro: "Conta não encontrada." };

  const email = String(formData.get("email_login") ?? "")
    .trim()
    .toLowerCase();
  const telefone = telefoneDeLogin(String(formData.get("telefone_login") ?? ""));
  const erros: Record<string, string> = {};
  if (email && !emailValido(email)) erros.email_login = "Confira o e-mail.";
  if (telefone === "invalido") erros.telefone_login = "Use o DDD e o número, como (62) 99999-0000.";
  if (!email && !telefone) erros.email_login = "A conta precisa de um e-mail ou de um celular para entrar.";
  if (Object.keys(erros).length) return { ok: false, erro: "Confira os campos marcados.", erros };

  const mudarEmail = email && email !== (atual.user.email ?? "").toLowerCase();
  const mudarTelefone = telefone && telefone !== "invalido" && telefone !== (atual.user.phone ?? "");
  if (!mudarEmail && !mudarTelefone && formData.get("atualizar_contato") !== "on") {
    // 21/12/2026: tirar o 9 do celular dava só "Nada mudou." — o login guarda sempre com o 9 (entra dos dois jeitos)
    const semONove = telefone && telefone !== "invalido" && telefone === (atual.user.phone ?? "");
    return {
      ok: false,
      erro: semONove
        ? "Nada mudou: o celular de login fica sempre com o 9, e a pessoa entra digitando com ou sem ele."
        : "Nada mudou.",
    };
  }
  if (mudarEmail) {
    const dono = await contaDoEmail(c, email);
    if (dono && dono !== usuarioId) {
      return {
        ok: false,
        erro: "Confira os campos marcados.",
        erros: { email_login: "Esse e-mail já é de outra conta." },
      };
    }
  }

  if (mudarEmail || mudarTelefone) {
    const { error } = await c.auth.admin.updateUserById(usuarioId, {
      ...(mudarEmail ? { email, email_confirm: true } : {}),
      ...(mudarTelefone ? { phone: telefone as string, phone_confirm: true } : {}),
    });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes("phone")) {
        return {
          ok: false,
          erro: "Confira os campos marcados.",
          erros: { telefone_login: "Esse celular já é de outra conta." },
        };
      }
      if (m.includes("email")) {
        return {
          ok: false,
          erro: "Confira os campos marcados.",
          erros: { email_login: "Esse e-mail já é de outra conta." },
        };
      }
      return { ok: false, erro: `O Supabase não trocou: ${error.message}` };
    }
  }

  // o contato dos matches acompanha, se pedido (WhatsApp = celular de login)
  if (formData.get("atualizar_contato") === "on") {
    const contato: { email?: string; whatsapp?: string } = {};
    if (email) contato.email = email;
    if (telefone && telefone !== "invalido") contato.whatsapp = telefone;
    if (Object.keys(contato).length) {
      const { error } = await c.from("contatos").update(contato).eq("perfil_id", usuarioId);
      if (error) return { ok: false, erro: `O login mudou, mas o contato não: ${mensagemDeErro(error)}` };
    }
  }

  refresh();
  const partes = [mudarEmail && `e-mail de login: ${email}`, mudarTelefone && "celular de login trocado"].filter(
    Boolean,
  );
  return {
    ok: true,
    mensagem: partes.length ? `Pronto (${partes.join("; ")}). Agora mande o link de acesso.` : "Contato atualizado.",
  };
}

/**
 * Um link de entrar para a equipe mandar à pessoa por outro caminho (WhatsApp),
 * quando o e-mail não chega. Vale uma vez e por pouco tempo.
 */
export async function gerarLinkDeAcesso(usuarioId: string): Promise<Resultado & { link?: string }> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Pedido inválido." };
  const site = urlDosEmails();
  if (!site) return { ok: false, erro: "Falta o endereço do site no ar (PUBLIKE_URL_PUBLICA) para montar o link." };
  const { data: u } = await c.auth.admin.getUserById(usuarioId);
  const conta = u?.user;
  const email = conta?.email;
  if (!conta || !email) {
    return { ok: false, erro: "A conta não tem e-mail de login. Coloque um e-mail acima e tente de novo." };
  }
  if (conta.banned_until && new Date(conta.banned_until).getTime() > Date.now()) {
    return { ok: false, erro: "A conta está suspensa: o link não funcionaria." };
  }
  const { data, error } = await c.auth.admin.generateLink({ type: "magiclink", email });
  const token = data?.properties?.hashed_token;
  if (error || !token) return { ok: false, erro: "O Supabase não gerou o link agora. Tente de novo." };
  const proximo = conta.last_sign_in_at ? "/painel" : "/perfil?completar=1&next=/painel";
  const params = new URLSearchParams({ token_hash: token, type: "magiclink", next: proximo });
  return { ok: true, mensagem: "Link gerado.", link: `${site}/auth/callback?${params}` };
}

/**
 * Conta sem e-mail (criada pelo admin, a empresa disse "sim" no WhatsApp): gera o link /acesso/<token>
 * e a mensagem para o WhatsApp de contato. A empresa abre, coloca o e-mail e entra com ele.
 */
export async function gerarAcessoPorWhatsapp(
  usuarioId: string,
): Promise<{ ok: true; link: string; whatsapp: string; mensagem: string } | { ok: false; erro: string }> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(usuarioId)) return { ok: false, erro: "Pedido inválido." };
  const { data: u } = await c.auth.admin.getUserById(usuarioId);
  if (!u?.user) return { ok: false, erro: "Conta não encontrada." };
  if (u.user.email) return { ok: false, erro: `A conta já entra pelo e-mail ${u.user.email}: use Enviar acesso.` };
  const [{ data: perfil }, { data: contato }, { data: anuncio }] = await Promise.all([
    c.from("perfis").select("nome").eq("id", usuarioId).maybeSingle(),
    c.from("contatos").select("whatsapp").eq("perfil_id", usuarioId).maybeSingle(),
    c
      .from("anuncios")
      .select("id, titulo, tipo")
      .eq("autor_id", usuarioId)
      .order("tipo", { ascending: false }) // a vaga antes do serviço
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!perfil) return { ok: false, erro: "Esta conta ainda não tem perfil." };
  if (!contato?.whatsapp) return { ok: false, erro: "A conta não tem WhatsApp de contato." };
  const token = randomBytes(32).toString("hex");
  const { error } = await c.from("acessos_conta").insert({ token, perfil_id: usuarioId });
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não deu para gerar o link. A migração já rodou?") };
  const site = urlDosEmails() ?? "https://publike.org";
  const link = `${site}/acesso/${token}`;
  const fim = "O link vale por 30 dias e só uma vez. Qualquer dúvida, é só responder aqui.";
  // vitrine de serviços (prestador): a mensagem é para a pessoa, não para a empresa
  const mensagem = (
    anuncio?.tipo === "servico"
      ? [
          `Olá, ${perfil.nome}! Aqui é do Publike.`,
          `Sua vitrine de serviços já está no ar: ${site}/anuncio/${anuncio.id}`,
          `Para colocar fotos dos seus trabalhos e cuidar da vitrine, abra este link e coloque o seu e-mail (é por ele que você entra, sem senha):\n${link}`,
          fim,
        ]
      : [
          `Olá, pessoal da ${perfil.nome}! Aqui é do Publike.`,
          anuncio
            ? `A vaga de ${anuncio.titulo} já está no ar: ${site}/anuncio/${anuncio.id}`
            : "A conta de vocês no Publike já está pronta.",
          `Para ver os candidatos e cuidar da vaga, abra este link e coloque o e-mail da empresa (é por ele que vocês entram, sem senha):\n${link}`,
          fim,
        ]
  ).join("\n\n");
  return { ok: true, link, whatsapp: contato.whatsapp, mensagem };
}

/**
 * Admin › Anúncios › Repetidos (migração 20270404120000): encerra a cópia (fica a que tem mais curtidas) e avisa a
 * conta pela mensagem da equipe, no sino e no e-mail (só no sino, se a conta não tiver e-mail).
 */
export async function encerrarAnuncioRepetido(copiaId: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(copiaId)) return { ok: false, erro: "Pedido inválido." };
  const { data, error } = await c.rpc("admin_encerrar_repetido", { p_copia: copiaId });
  if (error?.code === "PGRST202") return { ok: false, erro: "Rode antes a migração 20270404120000_anuncio_repetido.sql." };
  if (error || !data) return { ok: false, erro: mensagemDeErro(error) };
  const r = data as { encerrado: string; fica: string; autor: string; titulo: string; minutos: number };
  const intervalo = r.minutos <= 1 ? "1 minuto" : r.minutos < 120 ? `${r.minutos} minutos` : "poucas horas";
  const texto = [
    `A vaga “${r.titulo}” foi publicada duas vezes, com o mesmo texto, com ${intervalo} de diferença.`,
    "Deixamos uma no ar e encerramos a cópia, para quem procura emprego não ver a mesma vaga repetida e os candidatos não se dividirem entre as duas.",
    `A vaga continua no ar: ${urlDosEmails() ?? "https://publike.org"}/anuncio/${r.fica}`,
    "Nada muda para você. Se a ideia era publicar uma segunda vaga, como em outro bairro ou para outra empresa, publique de novo com essa diferença no anúncio.",
  ].join("\n\n");
  const assunto = "Sua vaga estava repetida";
  let aviso = await mandarMensagemDaEquipe(r.autor, assunto, texto, true);
  if (!aviso.ok && /não tem e-mail/i.test(aviso.erro ?? "")) aviso = await mandarMensagemDaEquipe(r.autor, assunto, texto, false);
  refresh();
  return aviso.ok
    ? { ok: true, mensagem: `Cópia encerrada. ${aviso.mensagem ?? ""}`.trim() }
    : { ok: false, erro: `A cópia foi encerrada, mas o aviso não saiu: ${aviso.erro}` };
}
