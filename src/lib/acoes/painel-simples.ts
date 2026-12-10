"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { after } from "next/server";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { caminhoConversa } from "@/lib/conversas";
import { faltaContatoParaAceitar, obterUsuario } from "@/lib/dados";
import { mensagemDeErro } from "@/lib/erros";
import { linkWhatsApp } from "@/lib/formato";
import { linkDoMatch, mensagemComLink } from "@/lib/link-do-match";
import { COOKIE_VISAO_OLHANDO, mensagemDoChamado } from "@/lib/painel-simples";
import { processarFilas } from "@/lib/servidor/filas";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";
import { UUID } from "@/lib/validacao";

// O painel simples e o completo (claude/plano-painel-simples-e-completo.md; migração 20280103120000).

/** A troca de visão ("Painel: Simples | Completo", no alto das telas do painel). */
export async function escolherVisaoDoPainel(visao: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (visao !== "simples" && visao !== "completo") return { ok: false, erro: "Pedido inválido." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: "/entrar?next=/painel" };
  // a equipe vendo como o dono: troca só para quem olha (o banco não grava nada nesse modo)
  if (usuario.olhando) {
    (await cookies()).set(COOKIE_VISAO_OLHANDO, `${usuario.id}:${visao}`, {
      path: "/",
      maxAge: 60 * 60,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    refresh();
    return { ok: true };
  }
  const { error } = await (await criarClienteServidor()).rpc("escolher_visao_do_painel", { p_visao: visao });
  if (error) {
    // sem a migração, o painel fica o completo de sempre
    if (error.code === "PGRST202") return { ok: false, erro: "A troca de painel ainda não está disponível." };
    return { ok: false, erro: mensagemDeErro(error, "Não deu para trocar o painel agora. Tente de novo.") };
  }
  refresh();
  return { ok: true };
}

export type ResultadoDoChamar =
  | {
      ok: true;
      /** o WhatsApp da pessoa com a mensagem pronta (null: ela não tem WhatsApp no cadastro) */
      whatsapp: string | null;
      /** a conversa no Publike (sem WhatsApp, é por lá) */
      conversa: string;
      primeiro: string;
    }
  | { ok: false; erro: string; ir?: string };

/**
 * "Chamar no WhatsApp", o botão principal do painel simples: aceita a candidatura (se ainda não aceitou; o aceite de
 * sempre, que libera o contato dos dois) e devolve o WhatsApp da pessoa com a mensagem pronta (o nome dela, a vaga e a
 * empresa). O toque que abre o WhatsApp é anotado pelo navegador (/api/contato-candidato), como na ficha: é o que conta
 * como retorno.
 */
export async function chamarNoWhatsapp(anuncioId: string, perfilId: string): Promise<ResultadoDoChamar> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(anuncioId) || !UUID.test(perfilId)) return { ok: false, erro: "Pedido inválido." };
  if (!(await obterUsuario())) return { ok: false, erro: "Entre na sua conta.", ir: "/entrar?next=/painel" };
  const supabase = await criarClienteServidor();
  const [{ data: curtida }, falta] = await Promise.all([
    supabase.from("curtidas").select("status").eq("anuncio_id", anuncioId).eq("perfil_id", perfilId).maybeSingle(),
    // aceitar libera o contato da empresa para a pessoa: antes, o WhatsApp e o e-mail da conta
    faltaContatoParaAceitar("/painel/caixa"),
  ]);
  const jaChamada = curtida?.status === "match";
  if (falta && !jaChamada) return { ok: false, ...falta };

  const { data, error } = await supabase.rpc("chamar_candidato", { p_anuncio: anuncioId, p_perfil: perfilId });
  if (error) {
    if (error.code === "PGRST202") return { ok: false, erro: "Atualize a página e tente de novo." };
    return { ok: false, erro: mensagemDeErro(error, "Não deu para chamar agora. Tente de novo.") };
  }
  const r = (data ?? {}) as {
    whatsapp?: string | null;
    nome?: string | null;
    vaga?: string;
    empresa?: string | null;
    direto?: boolean;
  };
  // o aviso do aceite para a pessoa (e-mail, sino, WhatsApp) sai pelas filas
  if (!jaChamada) after(processarFilas);
  refresh();
  const primeiro = (r.nome ?? "").trim().split(/\s+/)[0] ?? "";
  const texto = mensagemDoChamado({ primeiro, empresa: r.empresa ?? null, vaga: r.vaga ?? "" });
  return {
    ok: true,
    whatsapp: r.whatsapp
      ? linkWhatsApp(
          r.whatsapp,
          mensagemComLink(texto, linkDoMatch({ anuncioId, perfilId, para: "quem_curtiu", direto: Boolean(r.direto) })),
        )
      : null,
    conversa: caminhoConversa(perfilId),
    primeiro: primeiro || "A pessoa",
  };
}
