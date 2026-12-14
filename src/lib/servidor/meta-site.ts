import "server-only";
import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { SITE_URL } from "@/lib/config";
import {
  COOKIE_FBC,
  COOKIE_FBP,
  COOKIE_META,
  FBC_VALIDO,
  FBP_VALIDO,
  paginaParaAMeta,
  type EventoDaMeta,
} from "@/lib/meta-site";
import { urlDosEmails } from "./ambiente";
import { acessoFila } from "./filas";

// O site avisa a Meta pela API de Conversões, sem o código da Meta na página (src/lib/meta-site.ts diz o porquê e os
// eventos). Só com o aceite: o cookie publike_meta = "sim", que o navegador grava no aviso de cookies ou na página
// Cookies. Sem ele, nada sai.
//
// O conjunto de dados (o "Pixel") e o token, na Vercel (opcionais; só o usuário põe):
//   META_PIXEL_ID      o conjunto de dados do site; sem ele, vale o das conversões do WhatsApp (META_DATASET_ID ou o
//                      guardado pelo botão "Ligar as conversões" de Admin › WhatsApp › Ligação)
//   META_PIXEL_TOKEN   o token com acesso a ele (o "Gerar token de acesso" do Gerenciador de Eventos); sem ele, vale o
//                      META_CONVERSOES_TOKEN e, por último, o WHATSAPP_TOKEN
// O endereço e a versão da API são os do WhatsApp (WHATSAPP_GRAPH_URL, para o teste local, e WHATSAPP_GRAPH_VERSAO).
// Sem conjunto de dados ou sem token, nada sai e nada dá erro. Admin › WhatsApp › Ligação mostra qual vale e manda um
// evento de teste.

const env = (nome: string) => (process.env[nome] || "").trim();
const ID_DA_META = /^\d{5,30}$/;

// robôs não aceitam cookies, mas um navegador automatizado pode ter o cookie: a mesma lista do /api/tempo
const ROBO =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|lighthouse|headless|curl|wget|python|axios|node-fetch|go-http|java\/|okhttp/i;

/** O que vai junto com o evento para a Meta achar a pessoa: nunca nome, telefone ou e-mail. */
export type NavegadorDaMeta = {
  ip: string | null;
  navegador: string;
  fbp: string | null;
  fbc: string | null;
  /** O caminho da página de onde veio o pedido (o referer), para quando o evento não diz a página. */
  pagina: string;
};

/**
 * Lê do pedido o que vai junto com o evento. Sem o aceite (publike_meta = "sim"), sem navegador ou de robô: null, e
 * nada vai para a Meta.
 */
export function navegadorDoPedido(
  lerCookie: (nome: string) => string | undefined,
  lerCabecalho: (nome: string) => string | null,
): NavegadorDaMeta | null {
  if (lerCookie(COOKIE_META) !== "sim") return null;
  const navegador = (lerCabecalho("user-agent") ?? "").trim();
  if (!navegador || ROBO.test(navegador)) return null;
  const ip = (lerCabecalho("x-forwarded-for")?.split(",")[0] ?? lerCabecalho("x-real-ip") ?? "").trim();
  const fbp = lerCookie(COOKIE_FBP) ?? "";
  const fbc = lerCookie(COOKIE_FBC) ?? "";
  let pagina = "/";
  try {
    pagina = new URL(lerCabecalho("referer") ?? "").pathname;
  } catch {
    // sem de onde veio: a página inicial
  }
  return {
    ip: isIP(ip) ? ip : null,
    navegador: navegador.slice(0, 512),
    fbp: FBP_VALIDO.test(fbp) ? fbp : null,
    fbc: FBC_VALIDO.test(fbc) ? fbc : null,
    pagina,
  };
}

/** O navegador do pedido de agora (numa ação ou numa rota). Fora de um pedido, null. */
export async function navegadorParaAMeta(): Promise<NavegadorDaMeta | null> {
  try {
    const [loja, cabecalhos] = await Promise.all([cookies(), headers()]);
    return navegadorDoPedido(
      (nome) => loja.get(nome)?.value,
      (nome) => cabecalhos.get(nome),
    );
  } catch {
    return null;
  }
}

/** O endereço do site no evento: o público (o mesmo dos e-mails); no computador sem ele, o local. */
export function siteDaMeta() {
  return urlDosEmails() ?? SITE_URL;
}

/** Um evento do site no formato da API de Conversões (action_source "website"). */
export function eventoDoSite(
  evento: EventoDaMeta,
  nav: NavegadorDaMeta,
  opcoes: { site: string; agora: number; id: string; pagina?: string },
) {
  const dados: Record<string, string> = { client_user_agent: nav.navegador };
  if (nav.ip) dados.client_ip_address = nav.ip;
  if (nav.fbp) dados.fbp = nav.fbp;
  if (nav.fbc) dados.fbc = nav.fbc;
  return {
    event_name: evento,
    event_time: Math.floor(opcoes.agora / 1000),
    event_id: opcoes.id,
    action_source: "website",
    event_source_url: `${opcoes.site.replace(/\/+$/, "")}${paginaParaAMeta(opcoes.pagina ?? nav.pagina)}`,
    user_data: dados,
  };
}

export type EventoDoSite = ReturnType<typeof eventoDoSite>;

type ConfigDoSite = { dataset: string; token: string; base: string };

// o conjunto de dados guardado no banco pelo "Ligar as conversões" (lido uma vez a cada 10 minutos por servidor)
let doBanco: { id: string | null; ate: number } | null = null;

async function datasetDoWhatsapp(): Promise<string | null> {
  if (ID_DA_META.test(env("META_DATASET_ID"))) return env("META_DATASET_ID");
  if (doBanco && doBanco.ate > Date.now()) return doBanco.id;
  const acesso = acessoFila();
  if (!acesso) return null;
  const { data, error } = await acesso.cliente.rpc("servidor_meta_dataset", { p_chave: acesso.chave });
  const id = !error && typeof data === "string" && ID_DA_META.test(data) ? data : null;
  doBanco = { id, ate: Date.now() + 10 * 60_000 };
  return id;
}

async function configDoSite(): Promise<ConfigDoSite | null> {
  const proprio = env("META_PIXEL_ID");
  const dataset = ID_DA_META.test(proprio) ? proprio : await datasetDoWhatsapp();
  const token = env("META_PIXEL_TOKEN") || env("META_CONVERSOES_TOKEN") || env("WHATSAPP_TOKEN");
  if (!dataset || !token) return null;
  const versao = env("WHATSAPP_GRAPH_VERSAO") || "v24.0";
  const base = `${(env("WHATSAPP_GRAPH_URL") || "https://graph.facebook.com").replace(/\/+$/, "")}/${versao}`;
  return { dataset, token, base };
}

/** Para o Admin: o que está na Vercel (só sim ou não, nunca o valor). */
export function situacaoDoSite() {
  return {
    pixelProprio: ID_DA_META.test(env("META_PIXEL_ID")),
    pixelInvalido: Boolean(env("META_PIXEL_ID")) && !ID_DA_META.test(env("META_PIXEL_ID")),
    token: env("META_PIXEL_TOKEN")
      ? "META_PIXEL_TOKEN"
      : env("META_CONVERSOES_TOKEN")
        ? "META_CONVERSOES_TOKEN"
        : env("WHATSAPP_TOKEN")
          ? "WHATSAPP_TOKEN"
          : null,
  };
}

export const SEM_CONFIGURACAO = "sem conjunto de dados ou sem token";

export type RespostaDaMeta = { ok: true; recebidos: number } | { ok: false; erro: string };

/** Manda os eventos para a Meta. `teste`: o código do "Testar eventos" do Gerenciador de Eventos. Não lança. */
export async function mandarParaAMeta(eventos: EventoDoSite[], opcoes?: { teste?: string }): Promise<RespostaDaMeta> {
  let cfg: ConfigDoSite | null;
  try {
    cfg = await configDoSite();
  } catch (e) {
    return { ok: false, erro: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  }
  if (!cfg) return { ok: false, erro: SEM_CONFIGURACAO };
  try {
    const r = await fetch(`${cfg.base}/${cfg.dataset}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.token}` },
      body: JSON.stringify({ data: eventos, ...(opcoes?.teste ? { test_event_code: opcoes.teste } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    const corpo = (await r.json().catch(() => null)) as {
      events_received?: number;
      error?: { message?: string; code?: number; error_user_msg?: string };
    } | null;
    if (!r.ok) {
      const erro = corpo?.error;
      return {
        ok: false,
        erro: `HTTP ${r.status}${erro?.code ? ` (${erro.code})` : ""}: ${erro?.error_user_msg || erro?.message || ""}`
          .trim()
          .slice(0, 300),
      };
    }
    return { ok: true, recebidos: Number(corpo?.events_received ?? eventos.length) };
  } catch (e) {
    return { ok: false, erro: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  }
}

/**
 * Para as ações e o /api/meta: manda o evento depois da resposta (não atrasa quem publicou ou se candidatou) e só
 * anota no log se a Meta recusar.
 */
export function avisarMetaDoSite(evento: EventoDaMeta, nav: NavegadorDaMeta, pagina?: string) {
  const dados = eventoDoSite(evento, nav, { site: siteDaMeta(), agora: Date.now(), id: randomUUID(), pagina });
  const mandar = async () => {
    const r = await mandarParaAMeta([dados]);
    if (!r.ok && r.erro !== SEM_CONFIGURACAO) console.error(`Publike: a Meta não recebeu o ${evento} do site: ${r.erro}`);
  };
  try {
    after(mandar);
  } catch {
    // fora de um pedido (não deveria acontecer): manda agora, sem esperar
    void mandar();
  }
}
