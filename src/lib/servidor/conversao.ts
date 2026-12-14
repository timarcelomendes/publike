import "server-only";
import { cookies } from "next/headers";
import { COOKIE_CONVERSAO, lerConversoes, type Conversao } from "@/lib/google-ads";
import { eventoDoMomento } from "@/lib/meta-site";
import { avisarMetaDoSite, navegadorParaAMeta } from "./meta-site";

/**
 * Marca um momento que vale para as campanhas (cadastro, currículo, vaga, candidatura). Só nas ações.
 *  * Google Ads: um cookie curto com o nome do momento; o navegador avisa o Google só se a pessoa aceitou os cookies de
 *    propaganda (google-ads.tsx).
 *  * Meta: o servidor avisa na hora, só com o aceite da Meta (meta-site.ts). A conta nova só vai quando é de quem
 *    contrata (`quem.contrata`); o currículo não vai.
 */
export async function marcarConversao(nome: Conversao, quem?: { contrata?: boolean }) {
  try {
    const loja = await cookies();
    const atuais = lerConversoes(loja.get(COOKIE_CONVERSAO)?.value);
    const todas = [...new Set([...atuais, nome])];
    loja.set(COOKIE_CONVERSAO, todas.join(","), { path: "/", maxAge: 600, sameSite: "lax", httpOnly: false });
  } catch {
    // fora de uma ação (não dá para gravar cookie): fica sem a conversão
  }
  const evento = eventoDoMomento(nome, quem?.contrata ?? false);
  if (!evento) return;
  const nav = await navegadorParaAMeta();
  if (nav) avisarMetaDoSite(evento, nav);
}
