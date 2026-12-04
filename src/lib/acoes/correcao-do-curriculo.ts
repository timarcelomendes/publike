"use server";

import {
  correcaoDasVagasDoCurriculo,
  enviarCorrecaoDoCurriculo,
  type CorrecaoDoCurriculo,
} from "@/lib/servidor/atendimento-whatsapp";
import { possoVerTela } from "@/lib/servidor/telas-do-admin";
import { clienteAdminOuNulo, type ClienteBanco } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";

// Admin › WhatsApp, "Corrigir as vagas do currículo" (04/12/2026; Marcelo: "que o próprio chat reconheça o erro e
// envie a informação correta"): as conversas que receberam as vagas do currículo pela conta antiga, na janela de 24
// horas. A mensagem de cada uma aparece antes; só vai a que a equipe mandar.

async function banco(): Promise<ClienteBanco | null> {
  const admin = await clienteAdminOuNulo();
  return admin ?? ((await possoVerTela("/admin/whatsapp")) ? await criarClienteServidor() : null);
}

export type ConversaParaCorrigir = { chave: string; nome: string | null; final: string };

export async function conversasParaCorrigir(): Promise<ConversaParaCorrigir[]> {
  const c = await banco();
  if (!c) return [];
  const { data, error } = await c.rpc("admin_whatsapp_vagas_do_curriculo_para_corrigir");
  if (error || !data) return [];
  return data.map((x) => ({ chave: x.chave, nome: x.nome, final: x.final }));
}

/** A correção que iria para a conversa (sem enviar). */
export async function previaDaCorrecao(conversa: string, nome: string | null): Promise<CorrecaoDoCurriculo> {
  const c = await banco();
  if (!c || !/^[0-9]{8,15}$/.test(conversa)) return { ok: false, motivo: "Sem acesso." };
  return correcaoDasVagasDoCurriculo(conversa, nome);
}

/** Envia a correção que a equipe viu. */
export async function enviarCorrecaoAgora(conversa: string, texto: string): Promise<Resultado> {
  const c = await banco();
  if (!c || !/^[0-9]{8,15}$/.test(conversa)) return { ok: false, erro: "Sem acesso." };
  const t = texto.trim();
  if (!t || t.length > 4000) return { ok: false, erro: "A mensagem está vazia ou passa de 4.000 letras." };
  const { data } = await c.rpc("admin_whatsapp_conversa_numero", { p_conversa: conversa });
  const d = data as { numero: string; janela_aberta: boolean } | null;
  if (!d?.numero || !d.janela_aberta) return { ok: false, erro: "Passaram 24 horas da última mensagem da pessoa." };
  const r = await enviarCorrecaoDoCurriculo(conversa, d.numero, t);
  return r.ok ? { ok: true } : { ok: false, erro: r.erro };
}
