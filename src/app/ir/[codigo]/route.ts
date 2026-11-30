import { type NextRequest, NextResponse } from "next/server";
import { MODO_DEMO } from "@/lib/config";
import { linkWhatsApp } from "@/lib/formato";
import {
  abertoPorPessoa,
  CODIGO_DE_CHAMAR,
  destinoSemWhatsapp,
  lerLinkDeChamar,
  mensagemDoLink,
} from "@/lib/link-de-chamar";
import { acessoFila } from "@/lib/servidor/filas";

// O link de um toque (migração 20271109120000; src/lib/link-de-chamar.ts): publike.org/ir/<código> abre o WhatsApp do
// outro lado da candidatura com a mensagem pronta, sem entrar no Publike. O toque de uma pessoa num navegador fica no
// histórico da candidatura, como o botão do site; a prévia do WhatsApp, os buscadores e os leitores de link abrem do
// mesmo jeito e não contam. O link vencido (14 dias), da candidatura desfeita ou da vaga que saiu do Publike leva à
// vaga (a pessoa) ou ao quadro dela (quem publicou).

const SEM_GUARDAR = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

function ir(destino: string | URL) {
  const r = NextResponse.redirect(destino, { status: 302 });
  for (const [k, v] of Object.entries(SEM_GUARDAR)) r.headers.set(k, v);
  return r;
}

export async function GET(request: NextRequest, ctx: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await ctx.params;
  const acesso = acessoFila();
  if (MODO_DEMO || !acesso || !CODIGO_DE_CHAMAR.test(codigo)) return ir(new URL("/", request.url));
  const agente = request.headers.get("user-agent");
  // o pré-carregamento (do navegador ou do Link do site) e a navegação do próprio Next não são o toque: a página abre
  // o link de verdade em seguida
  const h = request.headers;
  const preCarga =
    h.has("next-router-prefetch") ||
    h.has("rsc") ||
    /prefetch|prerender/i.test(`${h.get("purpose") ?? ""} ${h.get("sec-purpose") ?? ""} ${h.get("x-purpose") ?? ""}`);
  const { data, error } = await acesso.cliente.rpc("servidor_link_de_chamar", {
    p_chave: acesso.chave,
    p_codigo: codigo,
    p_tocar: !preCarga && abertoPorPessoa(agente),
    p_agente: agente ? agente.slice(0, 200) : null,
  });
  if (error) {
    // sem a migração (PGRST202), ou o banco fora: o início, para não deixar a pessoa numa página de erro
    if (error.code !== "PGRST202") console.error(`Publike: o link de chamar ${codigo} não abriu: ${error.message}`);
    return ir(new URL("/", request.url));
  }
  const r = lerLinkDeChamar(data);
  if (!r.ok) return ir(new URL(destinoSemWhatsapp(r), request.url));
  return ir(linkWhatsApp(r.numero, mensagemDoLink(r)));
}

// o HEAD (leitores de link conferindo se o endereço existe) não conta nem consulta nada
export function HEAD() {
  return new NextResponse(null, { status: 200, headers: SEM_GUARDAR });
}
