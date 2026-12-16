// O e-mail às empresas (18/11/2026; migração 20270722120000): o texto que o Admin escreve vira um e-mail com cara de
// e-mail de gente (sem layout de newsletter, que cai mais no spam), com o botão "Sim, podem publicar", a assinatura e
// o "Não quero receber" no fim. Usado pelo robô e pela prévia do Admin (por isso fica fora do servidor).
// Com imagem e links (16/12/2026; Marcelo: "melhore esse texto, coloque link do app, do instagram e do whatsapp", "com
// imagem"; migração 20280121120000): uma imagem só, depois do texto, e o WhatsApp, o Instagram e o app no fim.

import { PAGINA_DO_APP } from "@/lib/android";
import { REDES_DO_PUBLIKE } from "@/lib/config";
import { WHATSAPP_OFICIAL } from "@/lib/whatsapp-oficial";

/** A imagem do e-mail (public/convites/email-empresas.jpg, 1200 × 744), mostrada com 560 de largura. */
export const IMAGEM_EMAIL_EMPRESAS = "/convites/email-empresas.jpg";

export const PUBLICOS_EMAIL_EMPRESAS = {
  publike: {
    nome: "Contas do Publike",
    ajuda: "Contas de quem contrata, sem vaga no ar e com os e-mails ligados.",
  },
  agencias: { nome: "Agências da Receita", ajuda: "Agências de emprego de Goiás que ainda não têm conta no Publike." },
  abriram: {
    nome: "Abriram perto",
    ajuda: "Empresas abertas na região nos últimos 90 dias, sem conta no Publike (o MEI fica de fora).",
  },
  // migração 20270814120000: postas uma a uma no Admin, com a vaga que anunciaram em outro lugar
  vagas: {
    nome: "Quem anunciou vaga",
    ajuda: "Empresas que anunciaram vaga em outro lugar, postas uma a uma, com o texto que cita a vaga.",
  },
} as const;
export type PublicoEmailEmpresas = keyof typeof PUBLICOS_EMAIL_EMPRESAS;

/** O endereço do botão (o sim) e o do "não quero receber". */
export const linkDaResposta = (site: string, token: string, sair = false) =>
  `${site}/empresas/resposta/${token}${sair ? "?sair=1" : ""}`;

/** O endereço do "parar de receber" de um toque (Gmail e Yahoo). */
export const linkDeSairUmToque = (site: string, token: string) => `${site}/api/email-empresas/sair?t=${token}`;

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Onde a vaga foi vista, como entra no texto ({onde}): "no Indeed", "no Instagram"... */
export const ONDE_VIU = [
  "no Indeed",
  "no LinkedIn",
  "no InfoJobs",
  "na Catho",
  "na Gupy",
  "no Instagram",
  "no Facebook",
  "num grupo de vagas",
  "no site de vocês",
] as const;

/**
 * O cargo no meio da frase: "AUXILIAR DE COZINHA" e "Auxiliar de cozinha" viram "auxiliar de cozinha"; "Analista de
 * TI" fica "analista de TI".
 */
export const cargoNaFrase = (t: string) =>
  t === t.toUpperCase() ? t.toLowerCase() : t.charAt(0).toLowerCase() + t.slice(1);

/** O nome da empresa no lugar de {empresa}; a vaga no de {vaga} e onde ela foi vista no de {onde} (com o espaço). */
export function comEmpresa(texto: string, empresa: string, vaga?: string | null, onde?: string | null) {
  return texto
    .replace(/\{empresa\}/g, empresa.trim() || "sua empresa")
    .replace(/\{vaga\}/g, cargoNaFrase((vaga ?? "").trim()) || "vocês")
    .replace(/\{onde\}/g, onde?.trim() ? ` ${onde.trim()}` : "");
}

/** O e-mail pronto: o assunto, o texto puro e o HTML. */
export function montarEmailEmpresas(
  { assunto, texto, remetenteNome }: { assunto: string; texto: string; remetenteNome: string },
  {
    empresa,
    token,
    site,
    vaga,
    onde,
  }: { empresa: string; token: string; site: string; vaga?: string | null; onde?: string | null },
) {
  const sim = linkDaResposta(site, token);
  const sair = linkDaResposta(site, token, true);
  const corpo = comEmpresa(texto, empresa, vaga, onde).trim();
  // a assinatura: o primeiro nome do remetente ("Marcelo, do Publike" vira "Marcelo")
  const quem = remetenteNome.split(",")[0].trim() || "Equipe";
  const paragrafos = corpo.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const dominio = site.replace(/^https?:\/\//, "");
  // o WhatsApp abre a conversa com "Quero publicar uma vaga no Publike" (src/app/whatsapp/route.ts)
  const zap = `${site}/whatsapp?m=publicar`;
  const app = `${site}${PAGINA_DO_APP}`;
  const insta = REDES_DO_PUBLIKE.instagram;
  const arroba = `@${insta.replace(/\/+$/, "").split("/").pop()}`;
  const peloZap = `Se preferir, mande a foto ou o texto da vaga para o WhatsApp do Publike, ${WHATSAPP_OFICIAL.exibicao}: o Publike prepara tudo e manda o botão para vocês conferirem e publicarem.`;
  const link = (href: string, texto: string, estilo = "") =>
    `<a href="${href}" style="color:#1f1b16${estilo}">${texto}</a>`;
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:16px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#1f1b16">
<div style="max-width:560px">
${paragrafos.map((p) => `<p style="margin:0 0 14px">${escapar(p).replace(/\n/g, "<br>")}</p>`).join("\n")}
<p style="margin:20px 0"><a href="${site}/empresas"><img src="${site}${IMAGEM_EMAIL_EMPRESAS}" width="560" alt="Publike: suas vagas na frente de quem mora perto. De graça, sem plano e sem limite de candidatos." style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:12px"></a></p>
<p style="margin:20px 0 12px"><a href="${sim}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#1f1b16;color:#ffffff;text-decoration:none;font-weight:bold">Sim, podem publicar</a></p>
<p style="margin:0 0 20px;font-size:14px">${escapar(peloZap).replace(WHATSAPP_OFICIAL.exibicao, link(zap, WHATSAPP_OFICIAL.exibicao, ";white-space:nowrap"))}</p>
<p style="margin:0 0 14px">${escapar(quem)}<br>Publike · ${link(site, dominio)}<br>Instagram: ${link(insta, arroba)}<br>App para Android: ${link(app, `${dominio}${PAGINA_DO_APP}`)}</p>
<p style="margin:24px 0 0;font-size:12px;color:#6b6259">Não quer receber? <a href="${sair}" style="color:#6b6259">Não quero receber</a>.</p>
</div>
</body></html>`;
  const textoPuro = `${corpo}

Sim, podem publicar: ${sim}

${peloZap} ${zap}

${quem}
Publike · ${dominio}
Instagram: ${insta}
App para Android: ${app}

Não quer receber? ${sair}`;
  return { assunto: comEmpresa(assunto, empresa, vaga, onde), texto: textoPuro, html };
}
