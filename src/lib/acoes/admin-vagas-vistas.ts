"use server";

import { revalidatePath } from "next/cache";
import { lerHandle } from "@/lib/candidatura";
import { clienteAdminOuNulo } from "@/lib/supabase/admin";
import type { Resultado } from "@/lib/tipos";
import { UUID } from "@/lib/validacao";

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

export async function resolverPedidoDaVagaVista(id: number): Promise<Resultado> {
  const c = await clienteAdminOuNulo();
  if (!c) return { ok: false, erro: FORA };
  if (!Number.isInteger(id)) return { ok: false, erro: "Pedido não encontrado." };
  const { error } = await c.rpc("admin_vagas_vistas_resolver", { p_id: id });
  if (error) return { ok: false, erro: error.message };
  revalidatePath(TELA);
  return { ok: true };
}
