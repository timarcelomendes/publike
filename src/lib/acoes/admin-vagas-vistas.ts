"use server";

import { revalidatePath } from "next/cache";
import {
  lerAssuntoDoPost,
  lerEmailDoPost,
  lerHandle,
  lerLinkDaVagaDoPost,
  lerLinkDoPost,
  lerWhatsappDoPost,
} from "@/lib/candidatura";
import { clienteAdminOuNulo } from "@/lib/supabase/admin";
import type { Resultado } from "@/lib/tipos";
import { UUID } from "@/lib/validacao";
import { responderConversaWhatsapp } from "./whatsapp-admin";

// Admin › Vagas vistas (migração 20280130120000; claude/plano-vagas-vistas-no-instagram.md): as páginas de onde a
// equipe colhe, a vaga que fica mais 7 dias, a que sai do ar, o WhatsApp que volta a poder aparecer e o pedido visto.

const FORA = "O admin só funciona no seu computador, com o site rodando em modo de desenvolvimento.";
const TELA = "/admin/vagas-vistas";

export async function salvarFonteDeVagas(handle: string, cidade: string, ativa: boolean): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  const h = lerHandle(handle);
  if (!h) return { ok: false, erro: "Escreva o @ da página, como empregosgoiania." };
  const { error } = await c.rpc("admin_vagas_vistas_fonte", {
    p_handle: h,
    p_cidade: String(cidade ?? "").slice(0, 60),
    p_ativa: Boolean(ativa),
  });
  if (error) return { ok: false, erro: error.message };
  revalidatePath(TELA);
  return { ok: true };
}

export async function renovarVagaVista(anuncioId: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Vaga não encontrada." };
  const { data, error } = await c.rpc("admin_vagas_vistas_renovar", { p_anuncio: anuncioId });
  if (error) return { ok: false, erro: error.message };
  if (!data) return { ok: false, erro: "Só a vaga no ar ou vencida fica mais 7 dias." };
  revalidatePath(TELA);
  revalidatePath("/");
  return { ok: true };
}

/** O nome da empresa da vaga vista (migração 20280202120000); vazio, a vaga volta a mostrar o @ da página. */
export async function salvarEmpresaDaVagaVista(anuncioId: string, empresa: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Vaga não encontrada." };
  const nome = String(empresa ?? "").trim();
  if (nome.length > 120) return { ok: false, erro: "Use até 120 letras no nome da empresa." };
  const { data, error } = await c.rpc("admin_vagas_vistas_empresa", { p_anuncio: anuncioId, p_empresa: nome });
  if (error)
    return { ok: false, erro: error.hint === "contato_no_texto" ? "Tire o telefone ou o link do nome." : error.message };
  if (!data) return { ok: false, erro: "Vaga vista não encontrada." };
  revalidatePath(TELA);
  revalidatePath("/");
  revalidatePath(`/anuncio/${anuncioId}`);
  return { ok: true };
}

/**
 * O WhatsApp e o link da vaga de uma vaga vista já publicada (migração 20280207130000): com WhatsApp, ele é o botão e o
 * link aparece também; sem, o link é o botão. O e-mail (migração 20280213120000) aparece junto ou, sozinho, é o botão.
 * Um dos três é preciso.
 */
export async function salvarContatoDaVagaVista(
  anuncioId: string,
  whatsapp: string,
  site: string,
  email: string,
  assunto: string,
): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Vaga não encontrada." };
  const zapEscrito = String(whatsapp ?? "").trim();
  const zap = zapEscrito ? lerWhatsappDoPost(zapEscrito) : "";
  if (zap === null) return { ok: false, erro: "Escreva o WhatsApp com o DDD, como (62) 99999-1234." };
  const siteEscrito = String(site ?? "").trim();
  const link = siteEscrito ? lerLinkDaVagaDoPost(siteEscrito) : "";
  if (link === null) return { ok: false, erro: "Use o endereço do site, como empresa.com.br/vagas." };
  const emailEscrito = String(email ?? "").trim();
  const correio = emailEscrito ? lerEmailDoPost(emailEscrito) : "";
  if (correio === null) return { ok: false, erro: "Confira o e-mail, como vagas@empresa.com.br." };
  if (!zap && !link && !correio) return { ok: false, erro: "Escreva o WhatsApp do post, o link da vaga ou o e-mail." };
  const { data, error } = await c.rpc("admin_vagas_vistas_contato", {
    p_anuncio: anuncioId,
    p_whatsapp: zap,
    p_site: link,
    p_email: correio,
    p_assunto: lerAssuntoDoPost(String(assunto ?? "")) ?? "",
  });
  if (error?.code === "PGRST202")
    return { ok: false, erro: "Rode antes a migração 20280213120000_vaga_vista_com_email.sql no Supabase." };
  if (error) return { ok: false, erro: error.message };
  if (!data) return { ok: false, erro: "Vaga vista não encontrada." };
  revalidatePath(TELA);
  revalidatePath("/");
  revalidatePath(`/anuncio/${anuncioId}`);
  return { ok: true };
}

/** A página e o post de uma vaga vista já publicada (migração 20280207140000): a página tem de estar na lista. */
export async function salvarOrigemDaVagaVista(anuncioId: string, handle: string, link: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Vaga não encontrada." };
  const pagina = lerHandle(String(handle ?? ""));
  const post = lerLinkDoPost(String(link ?? ""));
  if (!pagina) return { ok: false, erro: "Escolha a página." };
  if (!post) return { ok: false, erro: "Cole o link do post (instagram.com/p/...)." };
  const { data, error } = await c.rpc("admin_vagas_vistas_origem", {
    p_anuncio: anuncioId,
    p_handle: pagina,
    p_link: post,
  });
  if (error) return { ok: false, erro: error.message };
  if (!data) return { ok: false, erro: "Vaga vista não encontrada." };
  revalidatePath(TELA);
  revalidatePath(`/anuncio/${anuncioId}`);
  return { ok: true };
}

export async function tirarVagaVistaPeloAdmin(anuncioId: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Vaga não encontrada." };
  const { error } = await c.rpc("admin_vagas_vistas_tirar", { p_anuncio: anuncioId });
  if (error) return { ok: false, erro: error.message };
  revalidatePath(TELA);
  revalidatePath("/");
  return { ok: true };
}

export async function liberarNaoPublicar(id: number): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!Number.isInteger(id)) return { ok: false, erro: "Pedido não encontrado." };
  const { error } = await c.rpc("admin_vagas_vistas_liberar", { p_id: id });
  if (error) return { ok: false, erro: error.message };
  revalidatePath(TELA);
  return { ok: true };
}

/** Bloquear uma empresa pelo nome em quem contrata (migração 20280208150000), mesmo com outro WhatsApp. */
export async function bloquearEmpresaDaVagaVista(empresa: string, motivo: string): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  const nome = String(empresa ?? "").trim();
  if (nome.length < 3 || nome.length > 120) return { ok: false, erro: "Escreva o nome da empresa." };
  const { data, error } = await c.rpc("admin_vagas_vistas_bloquear_empresa", {
    p_empresa: nome,
    p_motivo: String(motivo ?? "").slice(0, 300),
  });
  if (error) return { ok: false, erro: error.message };
  if (!data) return { ok: false, erro: "Essa empresa já está na lista." };
  revalidatePath(TELA);
  return { ok: true };
}

export async function resolverPedidoDaVagaVista(id: number): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!Number.isInteger(id)) return { ok: false, erro: "Pedido não encontrado." };
  const { error } = await c.rpc("admin_vagas_vistas_resolver", { p_id: id });
  if (error) return { ok: false, erro: error.message };
  revalidatePath(TELA);
  return { ok: true };
}

/**
 * O pedido de assumir a vaga que não é da empresa (24/12/2026; migração 20280212120000): fica rejeitado e a vaga
 * continua com o Publike. Com o texto, a pessoa recebe a resposta na conversa do WhatsApp, como a equipe.
 */
export async function rejeitarPedidoDaVagaVista(
  id: number,
  conversa: string | null,
  resposta: string | null,
): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!Number.isInteger(id)) return { ok: false, erro: "Pedido não encontrado." };
  const { data, error } = await c.rpc("admin_vagas_vistas_rejeitar", { p_id: id });
  if (error)
    return {
      ok: false,
      erro:
        error.code === "PGRST202"
          ? "Rode antes a migração 20280212120000_rejeitar_pedido_da_vaga_vista.sql no Supabase."
          : error.message,
    };
  if (!data) return { ok: false, erro: "Este pedido não dá para rejeitar: a vaga já passou para a conta da empresa." };
  if (conversa && resposta?.trim()) {
    const r = await responderConversaWhatsapp(conversa, resposta);
    if (!r.ok) return { ok: false, erro: `O pedido foi rejeitado, mas a resposta não saiu: ${r.erro}` };
  }
  revalidatePath(TELA);
  return { ok: true };
}
