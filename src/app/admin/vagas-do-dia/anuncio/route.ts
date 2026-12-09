import type { NextRequest } from "next/server";
import { urlDosEmails } from "@/lib/servidor/ambiente";
import { anuncioDaVaga, anuncioDoDia, pecasDoAnuncio } from "@/lib/servidor/imagens-do-dia";
import { nomeDeArquivo } from "@/lib/servidor/kit-imagens";
import { acessoVagasDoDia, vagasEscolhidas } from "@/lib/servidor/vagas-do-dia";
import { montarZip } from "@/lib/servidor/zip";
import { agoraDaRequisicao } from "@/lib/tempo";
import {
  diaEmNumeros,
  lerIdsDoDia,
  linkDoPatrocinadoDaVaga,
  linkDoPatrocinadoDoDia,
  textoDaCapa,
  textoDoArquivoDoAnuncio,
  textosDoAnuncioDaVaga,
  textosDoAnuncioDoDia,
} from "@/lib/vagas-do-dia";

// "Baixar as 3 (.zip)" do patrocinado de Admin › Vagas do dia: a peça escolhida nos três tamanhos da Meta (feed 4:5,
// quadrado 1:1 e Stories e Reels 9:16, em JPG) e os textos do anúncio. ?ids=a,b,c: o anúncio com as vagas (com o
// título e a praça da página, &titulo= e &cidade=); ?id=a: o anúncio de uma vaga. Só para quem abre a página.

export async function GET(request: NextRequest) {
  // ler o pedido antes de tudo deixa a rota dinâmica (o build não guarda uma resposta pronta)
  const sp = request.nextUrl.searchParams;
  const umaVaga = lerIdsDoDia(sp.get("id"))[0] ?? null;
  const ids = umaVaga ? [umaVaga] : lerIdsDoDia(sp.get("ids"));
  // o admin no computador ou um moderador logado (também pelo celular)
  const c = await acessoVagasDoDia();
  if (!c) return new Response("Não encontrado", { status: 404 });
  const agora = await agoraDaRequisicao();
  const vagas = await vagasEscolhidas(c, ids, new Date(agora).toISOString());
  if (!vagas.length) return new Response("Escolha pelo menos uma vaga que esteja no ar.", { status: 400 });

  const site = urlDosEmails() ?? "https://publike.org";
  const capa = textoDaCapa(
    { titulo: sp.get("titulo"), cidade: sp.get("cidade"), periodo: sp.get("periodo"), de: sp.get("de"), ate: sp.get("ate") },
    agora,
  );
  const vaga = umaVaga ? vagas[0]! : null;
  const { arquivos, nomes } = await pecasDoAnuncio((f) => (vaga ? anuncioDaVaga(vaga, f) : anuncioDoDia(vagas, f, undefined, null, capa)));
  const textos = vaga
    ? textosDoAnuncioDaVaga(vaga, linkDoPatrocinadoDaVaga(site, vaga.id))
    : textosDoAnuncioDoDia(vagas, capa, linkDoPatrocinadoDoDia(site));
  arquivos.push({
    nome: "textos-do-anuncio.txt",
    dados: new TextEncoder().encode(textoDoArquivoDoAnuncio(textos, vaga ? vaga.titulo : capa.titulo, nomes)),
  });
  const zip = montarZip(arquivos, new Date(agora));
  // "patrocinado-auxiliar-de-cozinha-2026-12-09.zip" ou "patrocinado-vagas-do-dia-2026-12-09.zip"
  const nome = `patrocinado-${nomeDeArquivo(vaga ? vaga.titulo : capa.titulo)}-${diaEmNumeros(agora)}.zip`;
  return new Response(new Blob([zip]), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${nome}"`,
      "cache-control": "private, no-store",
    },
  });
}
