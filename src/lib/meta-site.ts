import type { Conversao } from "./google-ads";

// A Meta (Instagram e Facebook) fica sabendo dos momentos que valem para os anúncios, só com o aceite dos cookies de
// propaganda (14/12/2026, claude/resultado-meta-no-site.md; Marcelo: "tinha que ter uma maneira de alcançar as empresas
// que publicam vagas por meio de patrocinados", e escolheu "Pixel da Meta no site, com o aceite").
//
// O código da Meta (o Pixel, fbevents.js) não carrega na página: quem avisa a Meta é o servidor do Publike, pela API de
// Conversões (src/lib/servidor/meta-site.ts), no mesmo conjunto de dados das conversões do WhatsApp. Assim vai só o que
// o Publike escolhe: o evento, o começo do endereço da página (nunca a busca nem os códigos dos links), o IP, o
// navegador e dois cookies do próprio Publike (_fbp, um número sorteado do navegador, e _fbc, o código do clique no
// anúncio). Nunca nome, telefone, e-mail ou currículo. Sem o código na página, o site também fica mais leve.
//
// Os eventos são os padrões da Meta, para escolher direto na campanha:
//   Lead                  a vaga publicada (quem publica é quem contrata)
//   CompleteRegistration  a conta nova de quem contrata (comércio, empresa, agência ou pessoa que marcou "contratar")
//   SubmitApplication     a candidatura a uma vaga (quem procura trabalho: serve para tirar essa gente da campanha de
//                         empresas, como público excluído)
//   PageView              a visita às páginas para quem contrata (para lembrar quem viu e não publicou)

/** A escolha da pessoa sobre a Meta: "sim" ou "nao". É cookie (e não só do navegador) porque o servidor precisa ler. */
export const COOKIE_META = "publike_meta";
/** O número sorteado do navegador, no formato da Meta (fb.1.<quando>.<número>). */
export const COOKIE_FBP = "_fbp";
/** O código do clique no anúncio (fb.1.<quando>.<fbclid>). */
export const COOKIE_FBC = "_fbc";
/** Quanto duram o _fbp e o _fbc: o que a Meta recomenda. */
export const DIAS_DOS_COOKIES_DA_META = 90;
/** Quanto dura a escolha (publike_meta). */
export const DIAS_DA_ESCOLHA_DA_META = 365;

export type EventoDaMeta = "Lead" | "CompleteRegistration" | "SubmitApplication" | "PageView";

/**
 * O momento que vale para as campanhas (o mesmo do Google Ads, `marcarConversao`) que vira evento na Meta. A conta nova
 * só vai quando é de quem contrata: assim o CompleteRegistration serve direto para a campanha de empresas. O currículo
 * e a conta de quem procura trabalho não vão.
 */
export function eventoDoMomento(momento: Conversao, quemContrata = false): EventoDaMeta | null {
  if (momento === "vaga") return "Lead";
  if (momento === "candidatura") return "SubmitApplication";
  if (momento === "cadastro" && quemContrata) return "CompleteRegistration";
  return null;
}

/**
 * As páginas para quem contrata, onde a visita vira PageView: Para empresas (e os textos de /empresas, sem o link com
 * código de /empresas/resposta/…), Anunciar vaga em cada cidade, Publicar e Talentos.
 */
const PAGINAS_DE_QUEM_CONTRATA =
  /^\/(?:empresas(?:\/(?!resposta(?:\/|$))[a-z0-9-]{1,80})?|anunciar-vaga\/[a-z0-9-]{1,80}|publicar|talentos)\/?$/;

export function paginaDeQuemContrata(caminho: string): boolean {
  return PAGINAS_DE_QUEM_CONTRATA.test(caminho);
}

/**
 * A página que vai para a Meta junto com o evento: a página para quem contrata inteira; das outras, só o começo
 * (/anuncio, /perfil, /publicar), porque o resto do caminho pode ser o código de um link (/publicar/whatsapp/<código>,
 * /convite/<código>). Nunca a busca (o que vem depois do "?").
 */
export function paginaParaAMeta(caminho: string): string {
  const c = (caminho.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  if (paginaDeQuemContrata(c)) return c;
  const primeiro = c.startsWith("/") ? (c.split("/")[1] ?? "") : "";
  return /^[a-z0-9-]{1,40}$/.test(primeiro) ? `/${primeiro}` : "/";
}

/** O número sorteado do navegador: fb.<índice do domínio>.<quando, em milissegundos>.<número>. */
export function novoFbp(indice: number, agora: number, sorteio: number): string {
  return `fb.${indice}.${Math.floor(agora)}.${Math.floor(sorteio)}`;
}

/** O código do clique, a partir do ?fbclid= do anúncio: fb.<índice do domínio>.<quando>.<fbclid> (sem mexer nele). */
export function fbcDoClique(indice: number, agora: number, fbclid: string): string {
  return `fb.${indice}.${Math.floor(agora)}.${fbclid}`;
}

/** O índice do domínio do cookie, como a Meta conta: "org" = 0, "publike.org" = 1, "www.publike.org" = 2. */
export function indiceDoDominio(host: string): number {
  return Math.max(0, Math.min(2, host.split(".").length - 1));
}

export const FBCLID_VALIDO = /^[A-Za-z0-9_-]{8,500}$/;
// o final opcional (".<letras>") é o que a biblioteca da Meta acrescenta; o Publike não põe, mas aceita
export const FBP_VALIDO = /^fb\.[0-2]\.\d{10,13}\.\d{1,20}(?:\.[A-Za-z0-9_-]{1,64})?$/;
export const FBC_VALIDO = /^fb\.[0-2]\.\d{10,13}\.[A-Za-z0-9_-]{8,500}(?:\.[A-Za-z0-9_-]{1,64})?$/;

/** O fbclid guardado no _fbc (para não trocar o cookie quando o clique é o mesmo). */
export function cliqueDoFbc(fbc: string): string | null {
  return FBC_VALIDO.test(fbc) ? (fbc.split(".")[3] ?? null) : null;
}
