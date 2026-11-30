"use server";

import { redirect } from "next/navigation";
import { possoVerTela } from "@/lib/servidor/telas-do-admin";
import { clienteAdminOuNulo } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";

const AQUI = "/admin/retorno";

/**
 * O lembrete para quem deu match numa vaga de contato direto e não chamou (Admin › Retorno; migração 20271109120000):
 * liga, desliga e o teto do dia. O admin do computador do dono ou a equipe que vê a tela.
 */
export async function salvarLembreteChamar(formData: FormData) {
  const admin = await clienteAdminOuNulo();
  const c = admin ?? ((await possoVerTela(AQUI)) ? await criarClienteServidor() : null);
  if (!c) redirect(`${AQUI}?lembrete=fora#quem-chamou`);
  const v = Math.floor(Number(formData.get("por_dia")));
  if (!Number.isFinite(v) || v < 0 || v > 2000) redirect(`${AQUI}?lembrete=teto#quem-chamou`);
  const { error } = await c.rpc("equipe_lembrete_chamar", { p_ligado: formData.get("ligado") === "on", p_por_dia: v });
  if (error) console.error("Publike: o lembrete de chamar não foi salvo:", error.message);
  redirect(`${AQUI}?lembrete=${error ? "erro" : "salvo"}#quem-chamou`);
}
