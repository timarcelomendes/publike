import type { NextRequest } from "next/server";
import {
  anuncioDaVaga,
  anuncioDoDia,
  arquivoDoAnuncio,
  capaDoDia,
  fimDoDia,
  storyCapaDoDia,
  storyDoDia,
  storyFimDoDia,
  storyTrioDoDia,
  vagaDoDia,
} from "@/lib/servidor/imagens-do-dia";
import { nomeDeArquivo } from "@/lib/servidor/kit-imagens";
import { acessoVagasDoDia, vagasEscolhidas } from "@/lib/servidor/vagas-do-dia";
import { agoraDaRequisicao } from "@/lib/tempo";
import { diaPorExtenso, lerFormatoDoAnuncio, lerIdsDoDia, textoDaCapa } from "@/lib/vagas-do-dia";

// As imagens de Admin › Vagas do dia, uma por endereço e só para quem abre a página (admin ou moderador), em JPG:
//   capa?ids=a,b,c · vaga?id=a&n=1&total=12 · fim?total=12 · story?id=a · story-capa?ids=a,b,c · story-fim
// As capas também leem o título (&titulo=), a praça (&cidade=) e o período (&periodo=) da página.
//   story-trio?ids=a,b,c&n=1&total=4: três vagas num story (a pilha da inicial do site), o 1º de 4 ("1/4" no selo;
//   com &numero=0, sem o número)
// O patrocinado (o anúncio da Meta), com &formato=feed (4:5), quadrado (1:1) ou vertical (9:16):
//   anuncio?ids=a,b,c (as vagas, com o título e a praça da página) · anuncio-vaga?id=a (uma vaga)
// Com &baixar=1, vem como arquivo, com o número da ordem do carrossel no nome.

const naoEncontrado = () => new Response("Não encontrado", { status: 404 });
const doisDigitos = (n: number) => String(n).padStart(2, "0");

function numero(valor: string | null, padrao: number) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 && n <= 99 ? n : padrao;
}

export async function GET(request: NextRequest, ctx: RouteContext<"/admin/vagas-do-dia/imagem/[peca]">) {
  // o admin no computador ou um moderador logado (também pelo celular)
  const c = await acessoVagasDoDia();
  if (!c) return naoEncontrado();
  const { peca } = await ctx.params;
  const sp = request.nextUrl.searchParams;
  const baixar = sp.has("baixar");
  const agora = await agoraDaRequisicao();
  const agoraIso = new Date(agora).toISOString();
  const capa = textoDaCapa(
    { titulo: sp.get("titulo"), cidade: sp.get("cidade"), periodo: sp.get("periodo"), de: sp.get("de"), ate: sp.get("ate") },
    agora,
  );

  if (peca === "fim") {
    const total = numero(sp.get("total"), 1);
    return fimDoDia(undefined, baixar ? `${doisDigitos(total + 2)}-como-se-candidatar.jpg` : null);
  }
  if (peca === "story-fim") return storyFimDoDia(undefined, baixar ? "story-mais-vagas.jpg" : null);
  if (peca === "story-capa") {
    const vagas = await vagasEscolhidas(c, lerIdsDoDia(sp.get("ids")), agoraIso);
    return storyCapaDoDia(vagas, diaPorExtenso(agora), undefined, baixar ? "story-capa.jpg" : null, capa);
  }
  if (peca === "story-trio") {
    const vagas = await vagasEscolhidas(c, lerIdsDoDia(sp.get("ids")).slice(0, 3), agoraIso);
    if (!vagas.length) return naoEncontrado();
    const n = numero(sp.get("n"), 1);
    const total = Math.max(numero(sp.get("total"), n), n);
    return storyTrioDoDia(vagas, n, total, undefined, baixar ? `story-${doisDigitos(n)}-tres-vagas.jpg` : null, capa, sp.get("numero") !== "0");
  }
  if (peca === "capa") {
    const vagas = await vagasEscolhidas(c, lerIdsDoDia(sp.get("ids")), agoraIso);
    return capaDoDia(vagas, diaPorExtenso(agora), undefined, baixar ? "01-capa.jpg" : null, capa, sp.get("arraste") !== "0");
  }
  if (peca === "anuncio") {
    const vagas = await vagasEscolhidas(c, lerIdsDoDia(sp.get("ids")), agoraIso);
    if (!vagas.length) return naoEncontrado();
    const formato = lerFormatoDoAnuncio(sp.get("formato"));
    return anuncioDoDia(vagas, formato, undefined, baixar ? `${arquivoDoAnuncio(formato)}-${nomeDeArquivo(capa.titulo)}.jpg` : null, capa);
  }
  if (peca === "vaga" || peca === "story" || peca === "anuncio-vaga") {
    const [v] = await vagasEscolhidas(c, lerIdsDoDia(sp.get("id")), agoraIso);
    if (!v) return naoEncontrado();
    if (peca === "story") return storyDoDia(v, undefined, baixar ? `story-${nomeDeArquivo(v.titulo)}.jpg` : null);
    if (peca === "anuncio-vaga") {
      const formato = lerFormatoDoAnuncio(sp.get("formato"));
      return anuncioDaVaga(v, formato, undefined, baixar ? `${arquivoDoAnuncio(formato)}-${nomeDeArquivo(v.titulo)}.jpg` : null);
    }
    const n = numero(sp.get("n"), 1);
    const total = Math.max(numero(sp.get("total"), n), n);
    return vagaDoDia(v, n, total, undefined, baixar ? `${doisDigitos(n + 1)}-${nomeDeArquivo(v.titulo)}.jpg` : null);
  }
  return naoEncontrado();
}
