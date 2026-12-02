"use server";

import { refresh } from "next/cache";
import { prepararMateriasDoMes } from "@/lib/servidor/materias-receita";
import { dispararRoboReceita, roboReceitaLigado } from "@/lib/servidor/robo-receita";
import { possoVerTela } from "@/lib/servidor/telas-do-admin";
import { clienteAdminOuNulo } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";

async function clienteDaTela() {
  const admin = await clienteAdminOuNulo();
  return admin ?? ((await possoVerTela("/admin/receita")) ? await criarClienteServidor() : null);
}

/** Admin › Base da Receita: as duas matérias do mês viram rascunho em Admin › Notícias. */
export async function prepararMaterias(mes?: string | null): Promise<Resultado> {
  const c = await clienteDaTela();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  const r = await prepararMateriasDoMes(c, mes && /^\d{4}-\d{2}-01$/.test(mes) ? mes : null);
  if (!r.ok) return { ok: false, erro: r.erro };
  refresh();
  return {
    ok: true,
    mensagem: r.novas
      ? `${r.novas === 1 ? "1 rascunho entrou" : `${r.novas} rascunhos entraram`} em Admin › Notícias. Revise antes de aprovar.`
      : "Os rascunhos deste mês já estavam em Admin › Notícias.",
  };
}

/** Admin › Base da Receita: os dias da semana em que o robô carrega (0 = domingo) e a pausa (migração 20271118120000). */
export async function salvarAgendaReceita(dias: number[], pausada: boolean): Promise<Resultado> {
  const c = await clienteDaTela();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  const limpos = [...new Set(dias.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  if (!limpos.length && !pausada) return { ok: false, erro: "Escolha pelo menos um dia, ou pause o robô." };
  const { error } = await c.rpc("admin_agenda_receita_salvar", { p_dias: limpos, p_pausada: pausada });
  if (error) {
    console.error(`Publike: a agenda da Receita não salvou: ${error.code} ${error.message}`);
    return { ok: false, erro: error.code === "PGRST202" ? "Falta a migração 20271118120000 no banco." : error.message };
  }
  refresh();
  return { ok: true, mensagem: pausada ? "Robô pausado." : "Dias salvos." };
}

/**
 * "Carregar agora": com a chave do GitHub, o robô começa na hora; sem ela, o pedido fica para a próxima madrugada.
 * `refazer` carrega de novo o mês que o site já tem.
 */
export async function carregarReceitaAgora(refazer: boolean): Promise<Resultado> {
  const c = await clienteDaTela();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  if (roboReceitaLigado()) {
    const r = await dispararRoboReceita(refazer);
    if (!r.ok) return { ok: false, erro: r.erro };
    refresh();
    return { ok: true, mensagem: "O robô começou. Leva umas 2 horas e meia; esta tela mostra quando terminar." };
  }
  const { error } = await c.rpc("admin_receita_pedir", { p_refazer: refazer });
  if (error) {
    console.error(`Publike: o pedido da Receita não salvou: ${error.code} ${error.message}`);
    return { ok: false, erro: error.code === "PGRST202" ? "Falta a migração 20271118120000 no banco." : error.message };
  }
  refresh();
  return { ok: true, mensagem: "Pedido guardado: o robô carrega na próxima madrugada, às 2h17." };
}

export async function cancelarPedidoReceita(): Promise<Resultado> {
  const c = await clienteDaTela();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  const { error } = await c.rpc("admin_receita_pedir", { p_refazer: false, p_cancelar: true });
  if (error) return { ok: false, erro: error.message };
  refresh();
  return { ok: true, mensagem: "Pedido cancelado." };
}
