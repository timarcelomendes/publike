import { linkWhatsApp } from "./formato";
// A vaga com candidatura no site da empresa (migração 20270513120000; claude/plano-candidatura-no-site-da-empresa.md).
// A vaga aparece no Publike como qualquer outra, mas o Curtir vira "Candidatar no site da empresa", que leva ao link
// da vaga no sistema de recrutamento dela (Gupy, Inhire, Sólides...). As regras valem no navegador e no servidor; o
// banco confere de novo (privado.anuncio_candidatura).

export type Candidatura = "publike" | "site";

/**
 * Os sites de vaga que quem publica pode usar, com o nome para mostrar. A mesma lista do banco:
 * privado.site_de_candidatura_aceito (a equipe, pelo admin, usa qualquer site com https).
 */
export const SITES_DE_CANDIDATURA: Readonly<Record<string, string>> = {
  "gupy.io": "Gupy",
  "gupy.com.br": "Gupy",
  "inhire.app": "Inhire",
  "kenoby.com": "Kenoby",
  "solides.jobs": "Sólides",
  "solides.com.br": "Sólides",
  "recrutei.com.br": "Recrutei",
  "pandape.com.br": "Pandapé",
  "abler.com.br": "Abler",
  "quickin.io": "Quickin",
  "taqe.com.br": "Taqe",
  "99jobs.com": "99jobs",
  "empregare.com": "Empregare",
  "selecty.com.br": "Selecty",
  "vagas.com.br": "Vagas.com",
  "factorialhr.com": "Factorial",
  "factorialhr.com.br": "Factorial",
  "greenhouse.io": "Greenhouse",
  "lever.co": "Lever",
  "workable.com": "Workable",
  "myworkdayjobs.com": "Workday",
  "smartrecruiters.com": "SmartRecruiters",
  "teamtailor.com": "Teamtailor",
  "recruitee.com": "Recruitee",
  "bamboohr.com": "BambooHR",
  "breezy.hr": "Breezy",
  "jobvite.com": "Jobvite",
};

/** Os nomes que o formulário cita como exemplo. */
export const EXEMPLOS_DE_SITES = "Gupy, Inhire, Sólides, Recrutei, Pandapé";

/** O tamanho máximo do link (o banco confere o mesmo). */
export const MAX_LINK_CANDIDATURA = 500;

/** O endereço do site ("nutriex.gupy.io"), em letra minúscula; null quando não é um link https que dá para abrir. */
export function hostDoLink(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const u = new URL(link.trim());
    if (u.protocol !== "https:" || !u.hostname.includes(".")) return null;
    return u.hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** O site de vaga conhecido do link ("gupy.io"), ou null (o site da própria empresa). */
function siteConhecido(host: string): string | null {
  for (const site of Object.keys(SITES_DE_CANDIDATURA)) {
    if (host === site || host.endsWith(`.${site}`)) return site;
  }
  return null;
}

/** O link é de um site de vaga que quem publica pode usar. */
export function siteDeCandidaturaAceito(link: string | null | undefined): boolean {
  const host = hostDoLink(link);
  return host !== null && siteConhecido(host) !== null;
}

/** O nome do site de vaga ("Gupy"), ou null quando é o site da própria empresa. */
export function nomeDoSiteDeCandidatura(link: string | null | undefined): string | null {
  const host = hostDoLink(link);
  const site = host ? siteConhecido(host) : null;
  return site ? (SITES_DE_CANDIDATURA[site] ?? null) : null;
}

export type LeituraDoLink = { ok: true; link: string } | { ok: false; erro: string };

/**
 * Confere o link colado no formulário: https, sem usuário e senha no endereço e, para quem publica, de um site de vaga
 * conhecido (a equipe usa qualquer site). Devolve o link limpo (como o navegador escreve).
 */
export function lerLinkDeCandidatura(valor: string | null | undefined, { equipe = false } = {}): LeituraDoLink {
  const bruto = (valor ?? "").trim();
  if (!bruto) return { ok: false, erro: "Cole o link da vaga no site da empresa." };
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(bruto) ? bruto : `https://${bruto}`);
  } catch {
    return { ok: false, erro: "Esse link não abre. Copie o endereço da página da vaga e cole aqui." };
  }
  if (u.protocol !== "https:")
    return { ok: false, erro: "Use o link com https:// (o endereço seguro da página da vaga)." };
  if (!u.hostname.includes(".") || u.username || u.password)
    return { ok: false, erro: "Esse link não abre. Copie o endereço da página da vaga e cole aqui." };
  const link = u.toString();
  if (link.length > MAX_LINK_CANDIDATURA) return { ok: false, erro: "Esse link é longo demais. Use o da página da vaga." };
  if (!equipe && !siteDeCandidaturaAceito(link))
    return {
      ok: false,
      erro: `Esse site ainda não está na lista do Publike (${EXEMPLOS_DE_SITES} e outros sites de vagas). Para usar o site da sua empresa, fale com a equipe do Publike.`,
    };
  return { ok: true, link };
}

/** O link que sai do Publike: com a origem, para a empresa ver de onde veio o candidato (sem trocar a que já vem). */
export function linkComOrigem(link: string): string {
  // o WhatsApp da vaga vista leva a mensagem pronta, que já diz de onde veio
  if (ehVagaVista(link) || soPorEmail(link)) return link;
  try {
    const u = new URL(link);
    if (!u.searchParams.has("utm_source")) {
      u.searchParams.set("utm_source", "publike");
      u.searchParams.set("utm_medium", "vagas");
    }
    return u.toString();
  } catch {
    return link;
  }
}

/**
 * A vaga recebe os candidatos fora do Publike: no site da empresa ou, na vaga vista no Instagram, no WhatsApp do post
 * (a busca diz "whatsapp"; migração 20280130120000). Sem o campo, antes da migração: pelo Publike.
 */
export const candidaturaNoSite = (a: { candidatura?: string | null } | null | undefined) =>
  a?.candidatura === "site" || a?.candidatura === "whatsapp";

// A vaga vista no Instagram (claude/plano-vagas-vistas-no-instagram.md; migração 20280130120000): a equipe viu a vaga
// numa página conhecida do Instagram e publicou pela conta oficial do Publike. A candidatura é o WhatsApp do post
// (https://wa.me/55...), com a mensagem pronta que diz que a pessoa viu no Publike.

/** O link da candidatura é o WhatsApp do post: a vaga é vista no Instagram. */
export const ehVagaVista = (link: string | null | undefined) => /^https:\/\/wa\.me\/55\d{10,11}$/.test(link ?? "");

/** O WhatsApp do post com a mensagem pronta do candidato. */
export function whatsappDaVagaVista(link: string, funcao: string, urlDaVaga: string): string {
  const texto = `Oi! Vi a vaga de ${funcao} no Publike (${urlDaVaga}). Ela ainda está aberta?`;
  return linkWhatsApp(link.replace(/^https:\/\/wa\.me\//, ""), texto);
}

/**
 * A vaga vista só com o e-mail (migração 20280213120000): o link da candidatura é a própria página da vaga no Publike,
 * que mostra o e-mail. O banco troca este endereço pelo da vaga ao gravar.
 */
export const LINK_SO_POR_EMAIL = "https://publike.org/anuncio";
export const soPorEmail = (link: string | null | undefined) => /^https:\/\/publike\.org\//.test(link ?? "");

/** O e-mail do post, em letra minúscula (null: não parece um e-mail). A mesma regra do banco. */
export function lerEmailDoPost(valor: string | null | undefined): string | null {
  const v = (valor ?? "")
    .trim()
    .replace(/^mailto:/i, "")
    .replace(/[).,;]+$/, "")
    .toLowerCase();
  return v.length <= 160 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(v) ? v : null;
}

/** O assunto que o post pede no e-mail, numa linha só, sem o ponto do fim (null: não pede). */
export function lerAssuntoDoPost(valor: string | null | undefined): string | null {
  return (
    (valor ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^["“”']+|["“”'.]+$/g, "")
      .trim()
      .slice(0, 120) || null
  );
}

/** O e-mail da candidatura já escrito (mailto:), com o link do currículo ou o lembrete de anexar. */
export function emailDaVagaVista(v: {
  email: string;
  assunto: string;
  funcao: string;
  url: string;
  curriculo: string | null;
}): string {
  const corpo = [
    "Olá!",
    `Vi a vaga de ${v.funcao} no Publike (${v.url}) e quero me candidatar.`,
    v.curriculo ? `Meu currículo: ${v.curriculo}` : "Segue o meu currículo em anexo.",
    "Fico à disposição para uma entrevista.",
  ].join("\r\n\r\n");
  return `mailto:${v.email}?subject=${encodeURIComponent(v.assunto)}&body=${encodeURIComponent(corpo)}`;
}

/** O WhatsApp do post, do jeito que a equipe colou: com o 55 e o DDD, só os números (null: não é celular do Brasil). */
export function lerWhatsappDoPost(valor: string | null | undefined): string | null {
  let d = (valor ?? "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (!/^55[1-9]\d{9,10}$/.test(d)) return null;
  return d;
}

/** O @ da página, sem o @, em letra minúscula (null: não parece um @ do Instagram). */
export function lerHandle(valor: string | null | undefined): string | null {
  const h = (valor ?? "")
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  return /^[a-z0-9_.]{1,30}$/.test(h) ? h : null;
}

/** O link do post no Instagram, limpo (null: não é um post ou reel do Instagram). */
export function lerLinkDoPost(valor: string | null | undefined): string | null {
  try {
    const u = new URL((valor ?? "").trim());
    if (u.protocol !== "https:" || !/^(www\.)?instagram\.com$/i.test(u.hostname)) return null;
    // com ou sem o @ da página na frente (instagram.com/nisacomunica/p/...)
    const m = /^(?:\/[A-Za-z0-9_.]{1,30})?\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)\/?$/.exec(u.pathname);
    return m ? `https://www.instagram.com/${m[1]}/${m[2]}/` : null;
  } catch {
    return null;
  }
}

/** O @ da página, quando o link do post traz (instagram.com/nisacomunica/p/...); null: o link não diz. */
export function handleDoLinkDoPost(valor: string | null | undefined): string | null {
  if (!lerLinkDoPost(valor)) return null;
  const partes = new URL((valor ?? "").trim()).pathname.split("/").filter(Boolean);
  return partes.length === 3 ? lerHandle(partes[0]) : null;
}

/**
 * O link da vaga do post sem WhatsApp (migração 20280205130000; "vrmobilidade.rhgestor.com.br"): com o https:// na
 * frente, um endereço de site de verdade, que não é o do Instagram nem o do WhatsApp (null: não serve).
 */
export function lerLinkDaVagaDoPost(valor: string | null | undefined): string | null {
  let v = (valor ?? "").trim().replace(/[).,;]+$/, "");
  if (!v) return null;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  v = v.replace(/^http:\/\//i, "https://");
  if (v.length > 500 || /\s/.test(v)) return null;
  try {
    const u = new URL(v);
    if (!/\.[a-z]{2,}$/i.test(u.hostname)) return null;
    if (/(^|\.)(instagram\.com|wa\.me|whatsapp\.com)$/i.test(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * O logo de quem publicou, para o cartão. A vaga vista no Instagram (buscar_anuncios dá candidatura "whatsapp") sai pela
 * conta do Publike: no lugar do logo do Publike, null, e o cartão mostra as iniciais da empresa do post (20/12/2026).
 */
export function logoNoCartao(
  a: { autor_id: string | null; candidatura?: string | null },
  logos: Readonly<Record<string, string | null | undefined>>,
): string | null {
  if (!a.autor_id || a.candidatura === "whatsapp") return null;
  return logos[a.autor_id] ?? null;
}
