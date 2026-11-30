import { SITE_URL } from "./config";
import { mensagemComLink } from "./link-do-match";

// O link de um toque (/ir/<código>, migração 20271109120000; 30/11/2026, Marcelo: "a empresa fica esperando e o
// candidato também"): abre o WhatsApp do outro lado da candidatura com a mensagem pronta. Chega no lembrete para quem
// deu match e não chamou, na resposta do "Ainda não" e no aviso "ainda espera" de quem publicou.

export const CODIGO_DE_CHAMAR = /^[0-9a-f]{24}$/;

/** O que o banco devolve para o código (public.servidor_link_de_chamar). */
export type LinkDeChamar =
  | {
      ok: true;
      /** quem toca: a pessoa chama quem publicou; a empresa chama a pessoa */
      lado: "pessoa" | "empresa";
      origem: "lembrete" | "ainda_nao" | "ainda_espera";
      numero: string;
      anuncio_id: string;
      perfil_id: string;
      titulo: string | null;
      servico: boolean;
      empresa: string | null;
      pessoa: string | null;
      com_curriculo: boolean;
    }
  | {
      ok: false;
      motivo: "nao_existe" | "venceu" | "fechado";
      lado?: "pessoa" | "empresa";
      anuncio_id?: string;
      perfil_id?: string;
    };

export function lerLinkDeChamar(dados: unknown): LinkDeChamar {
  const d = (dados ?? null) as Record<string, unknown> | null;
  if (!d || typeof d !== "object") return { ok: false, motivo: "nao_existe" };
  const lado = d.lado === "pessoa" || d.lado === "empresa" ? d.lado : undefined;
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  if (d.ok === true && lado && typeof d.numero === "string" && /^\d{10,15}$/.test(d.numero)) {
    const origem = d.origem === "ainda_nao" || d.origem === "ainda_espera" ? d.origem : "lembrete";
    return {
      ok: true,
      lado,
      origem,
      numero: d.numero,
      anuncio_id: String(d.anuncio_id ?? ""),
      perfil_id: String(d.perfil_id ?? ""),
      titulo: texto(d.titulo),
      servico: d.servico === true,
      empresa: texto(d.empresa),
      pessoa: texto(d.pessoa),
      com_curriculo: d.com_curriculo === true,
    };
  }
  const motivo = d.motivo === "venceu" || d.motivo === "fechado" ? d.motivo : "nao_existe";
  return {
    ok: false,
    motivo,
    lado,
    anuncio_id: typeof d.anuncio_id === "string" ? d.anuncio_id : undefined,
    perfil_id: typeof d.perfil_id === "string" ? d.perfil_id : undefined,
  };
}

/**
 * Quem abriu o link é uma pessoa num navegador (o toque conta) ou um robô: a prévia do WhatsApp e do Facebook, os
 * buscadores, os leitores de link (o link abre do mesmo jeito; só não conta).
 */
export function abertoPorPessoa(agente: string | null | undefined) {
  const a = agente ?? "";
  return (
    /Mozilla\//.test(a) &&
    !/\bbot\b|[a-z]bot\/|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|meta-externalagent/i.test(a)
  );
}

/** O primeiro nome ("Ana Chamar Silva" → "Ana"). */
function primeiroNome(nome: string | null) {
  return nome?.trim().split(/\s+/)[0] || null;
}

/** A mensagem que vai pronta no WhatsApp. */
export function mensagemDoLink(r: Extract<LinkDeChamar, { ok: true }>) {
  const titulo = r.titulo ?? "do Publike";
  const vaga = `${SITE_URL}/anuncio/${r.anuncio_id}`;
  if (r.lado === "empresa") {
    const nome = primeiroNome(r.pessoa);
    const ola = nome ? `Olá, ${nome}!` : "Olá!";
    return mensagemComLink(`${ola} Recebemos a sua candidatura para a vaga “${titulo}” pelo Publike.`, vaga);
  }
  const curriculo = !r.servico && r.com_curriculo ? r.perfil_id : null;
  // "Ainda não": a pessoa chama de novo, perguntando se a vaga continua
  if (r.origem === "ainda_nao")
    return mensagemComLink(
      `Olá! Me candidatei à vaga “${titulo}” pelo Publike e queria saber se ela continua aberta. Podemos conversar?`,
      vaga,
      curriculo,
    );
  return mensagemComLink(`Olá! Me candidatei à vaga “${titulo}” pelo Publike. Podemos conversar?`, vaga, curriculo);
}

/**
 * Para onde vai o link que não abre mais o WhatsApp (vencido, a candidatura desfeita, a vaga fora do Publike): a vaga
 * (a pessoa) ou o quadro dela (quem publicou); o código que não existe, o início.
 */
export function destinoSemWhatsapp(r: Extract<LinkDeChamar, { ok: false }>) {
  if (!r.anuncio_id) return "/";
  if (r.lado === "empresa")
    return `/painel/anuncio/${r.anuncio_id}/quadro${r.perfil_id ? `?candidato=${r.perfil_id}` : ""}`;
  return `/anuncio/${r.anuncio_id}`;
}
