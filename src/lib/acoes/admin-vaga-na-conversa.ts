"use server";

import { refresh } from "next/cache";
import { rascunhoValido, type RascunhoConvite } from "@/lib/convites";
import { lerVagas } from "@/lib/ia/ler-vagas";
import { ErroIA } from "@/lib/ia/openai";
import { resumoDaVaga } from "@/lib/leitura-de-vagas";
import { acessoFila } from "@/lib/servidor/filas";
import { possoVerTela } from "@/lib/servidor/telas-do-admin";
import {
  configVagasWhatsapp,
  mandarVagasDaEquipe,
  mensagemDasVagasDaEquipe,
  modeloDaLeitura,
} from "@/lib/servidor/vaga-pelo-whatsapp";
import { configMeta } from "@/lib/servidor/whatsapp";
import { clienteAdminOuNulo, type ClienteBanco } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";
import { lugarDoLote, semLugar } from "@/lib/vagas-pelo-whatsapp";

// Admin › WhatsApp › Conversas › Preparar vaga (15/12/2026; Marcelo, com a Maria Eduarda do IMD Laboratório: "vou gerar
// o link e você confirma os dados e clica em publicar"). A equipe cola o texto das vagas, confere o que a pessoa vai
// receber e manda: as vagas saem pela conversa com o "Sim, publicar", como as que o robô lê, e a conversa volta para o
// automático, que publica quando ela tocar.

async function banco(): Promise<ClienteBanco | null> {
  const admin = await clienteAdminOuNulo();
  return admin ?? ((await possoVerTela("/admin/whatsapp")) ? await criarClienteServidor() : null);
}

const MAX_VAGAS = 10;

export type VagasDaEquipe = {
  vagas: RascunhoConvite[];
  empresa: string | null;
  /** o que cada vaga mostra (o mesmo resumo da mensagem de uma vaga) */
  resumos: string[];
  /** a mensagem que a pessoa recebe e os botões dela */
  mensagem: { texto: string; botoes: string[] };
  /** o que conferir antes de mandar */
  avisos: string[];
};

/** Lê o texto das vagas com a IA (a mesma leitura do Publicar pelo WhatsApp) e mostra o que a pessoa vai receber. */
export async function lerVagasDaEquipe(
  texto: string,
): Promise<{ ok: true; lidas: VagasDaEquipe } | { ok: false; erro: string }> {
  const c = await banco();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  const escrito = String(texto ?? "").trim();
  if (escrito.length < 20) return { ok: false, erro: "Escreva a vaga: o cargo, o horário, o bairro e a cidade." };
  if (escrito.length > 6000) return { ok: false, erro: "O texto passa de 6.000 letras." };
  let lida;
  try {
    lida = await lerVagas({ texto: escrito }, await modeloDaLeitura());
  } catch (e) {
    return { ok: false, erro: e instanceof ErroIA ? e.message : "A IA não conseguiu ler agora. Tente de novo." };
  }
  if (lida.tipo !== "vaga" || !lida.vagas.length)
    return { ok: false, erro: `Não li uma vaga nesse texto${lida.motivo ? ` (${lida.motivo})` : ""}.` };
  const acesso = acessoFila();
  const config = acesso ? await configVagasWhatsapp(acesso.cliente, acesso.chave) : null;
  const vagas = lugarDoLote(lida.vagas.slice(0, MAX_VAGAS));
  const m = mensagemDasVagasDaEquipe(
    config?.textos ?? {},
    vagas,
    vagas.map(() => "0".repeat(64)),
  );
  const varias = vagas.length > 1;
  const avisos = [
    ...lida.alertas,
    ...vagas.flatMap((v) => (v.conferir ?? []).map((x) => (varias ? `${v.titulo}: ${x}` : x))),
    ...(vagas.some((v) => !v.regime)
      ? ["Sem o tipo de contratação: o Publike pergunta para a pessoa, com botões, antes de publicar."]
      : []),
    ...(vagas.some(semLugar) ? ["Falta o bairro ou a cidade: a mensagem pergunta para a pessoa."] : []),
  ];
  return {
    ok: true,
    lidas: {
      vagas,
      empresa: lida.empresa.nome?.trim() || null,
      resumos: vagas.map(resumoDaVaga),
      mensagem: { texto: m.texto, botoes: m.botoes?.map((b) => b.titulo) ?? (m.botao ? [m.botao.titulo] : []) },
      avisos: [...new Set(avisos)],
    },
  };
}

/**
 * Manda as vagas lidas pela conversa, com o botão de publicar (só na janela de 24 horas), e devolve a conversa para o
 * automático, sem o aviso de que ele voltou: é ele que publica e confirma quando a pessoa tocar.
 */
export async function mandarVagasDaEquipeNaConversa(
  conversa: string,
  vagas: unknown,
  empresa: string | null,
): Promise<Resultado> {
  const c = await banco();
  if (!c) return { ok: false, erro: "Só a equipe do Publike." };
  const brutas = Array.isArray(vagas) ? vagas.slice(0, MAX_VAGAS) : [];
  const lista = brutas.map(rascunhoValido).filter((v): v is RascunhoConvite => v !== null);
  if (!lista.length || lista.length !== brutas.length)
    return { ok: false, erro: "Leia as vagas de novo antes de mandar." };
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return { ok: false, erro: "Faltam o WHATSAPP_TOKEN e o WHATSAPP_PHONE_ID na Vercel." };
  const { data, error } = await c.rpc("admin_whatsapp_conversa_numero", { p_conversa: String(conversa ?? "") });
  if (error || !data) return { ok: false, erro: error?.message || "Não achamos essa conversa." };
  const d = data as { numero?: string | null; janela_aberta?: boolean | null };
  if (!d.numero) return { ok: false, erro: "Não achamos o número dessa conversa." };
  if (!d.janela_aberta)
    return {
      ok: false,
      erro: "Passaram 24 horas desde a última mensagem da pessoa: a Meta só deixa mandar com modelo aprovado. Quando ela escrever de novo, dá para mandar.",
    };
  const r = await mandarVagasDaEquipe({
    cfg,
    banco: acesso.cliente,
    chave: acesso.chave,
    conversa,
    numero: d.numero,
    vagas: lista,
    empresa: typeof empresa === "string" ? empresa : null,
  });
  if (!r.ok) return r;
  const { error: erroDaVolta } = await c.rpc("admin_whatsapp_conversa_situacao", {
    p_conversa: conversa,
    p_situacao: "robo",
  });
  refresh();
  const quais = r.n === 1 ? "a vaga" : `as ${r.n} vagas`;
  return {
    ok: true,
    mensagem: erroDaVolta
      ? `Mandei ${quais} com o botão de publicar, mas a conversa continua com a equipe: devolva para o automático para os botões funcionarem.`
      : `Mandei ${quais} com o botão de publicar. A conversa voltou para o automático: quando a pessoa tocar, o Publike publica e avisa.`,
  };
}
