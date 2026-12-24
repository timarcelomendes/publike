import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { MODO_DEMO, SITE_URL } from "@/lib/config";
import { CATEGORIAS } from "@/lib/constantes";
import { CONTEUDOS } from "@/lib/conteudos";
import { perguntasRespondidas } from "@/lib/servidor/comunidade-dados";
import { noticiasPublicadas } from "@/lib/servidor/noticias";
import {
  caminhoDaBusca,
  caminhoDasRecentes,
  caminhoDeAnunciar,
  caminhoDeHoje,
  caminhoDosProgramas,
  caminhoDaAreaContabil,
  bicosNoGoogle,
  caminhoDosBicos,
  vagaDaAreaContabil,
  caminhoDoBairro,
  cidadeDoSlug,
  CIDADES_PRINCIPAIS,
  MINIMO_DO_BAIRRO,
  REGIMES_BICOS,
  REGIMES_PROGRAMAS,
  slugDaCidade,
} from "@/lib/paginas-busca";
import { cidadeDePraca, PRACAS, pracaDaCidade } from "@/lib/pracas";
import { anuncioDeQuemSeOferece } from "@/lib/se-oferece";
import { anunciosDaPagina } from "@/lib/servidor/paginas-busca";
import { paginasDeFuncao } from "@/lib/servidor/paginas-funcao";
import { caminhoDaFuncao } from "@/lib/funcoes-das-paginas";
import { CASOS_RESCISAO } from "@/lib/rescisao-casos";
import { criarClientePublico } from "@/lib/supabase/servidor";
import type { TipoAnuncio } from "@/lib/tipos";

/**
 * A data do anúncio mais novo de uma lista (o "lastmod" das páginas de busca, 17/11/2026: o Google volta quando a
 * página muda de verdade); sem anúncio, nada (melhor sem data do que com uma que não diz nada).
 */
function maisNova(lista: { criado_em: string }[]) {
  let maior = "";
  for (const a of lista) if (a.criado_em > maior) maior = a.criado_em;
  return maior ? new Date(maior).toISOString() : undefined;
}

/** Páginas de busca por cidade e área: as cidades principais sempre; o resto, se tiver anúncio. */
async function paginasDeBusca(): Promise<MetadataRoute.Sitemap> {
  const lista: MetadataRoute.Sitemap = [];
  for (const tipo of ["vaga", "servico"] as TipoAnuncio[]) {
    // os anúncios de todas as praças
    // (sem repetir: a lista de cada praça pega 100 km, e a de Anápolis traz as vagas de Goiânia de novo; repetidas, a
    // vaga contava duas vezes e o bairro de uma vaga só entrava no sitemap)
    const anuncios = [
      ...new Map(
        (await Promise.all(PRACAS.map((p) => anunciosDaPagina(tipo, p.cidade)))).flat().map((a) => [a.id, a] as const),
      ).values(),
    ];
    const cidades = new Set(CIDADES_PRINCIPAIS);
    for (const a of anuncios) if (cidadeDoSlug(slugDaCidade(a.cidade))) cidades.add(a.cidade);
    for (const cidade of cidades) {
      const daCidade = anuncios.filter((a) => a.cidade === cidade);
      lista.push({
        url: `${SITE_URL}${caminhoDaBusca(tipo, cidade)}`,
        lastModified: maisNova(daCidade),
        changeFrequency: "hourly",
        priority: cidadeDePraca(cidade) ? 0.9 : 0.8,
      });
      // as vagas novas da cidade (/vagas/goiania/ultimos-3-dias), nas cidades principais
      if (tipo === "vaga" && CIDADES_PRINCIPAIS.includes(cidade)) {
        lista.push({
          url: `${SITE_URL}${caminhoDasRecentes(cidade)}`,
          lastModified: maisNova(daCidade),
          changeFrequency: "daily",
          priority: 0.7,
        });
      }
      // os números do dia (/vagas/goiania/hoje; claude/plano-organico.md), com pelo menos 3 vagas (com menos, noindex)
      if (tipo === "vaga" && CIDADES_PRINCIPAIS.includes(cidade) && daCidade.length >= 3) {
        lista.push({
          url: `${SITE_URL}${caminhoDeHoje(cidade)}`,
          lastModified: maisNova(daCidade),
          changeFrequency: "hourly",
          priority: 0.7,
        });
      }
      // estágio e jovem aprendiz: Goiânia sempre (o conteúdo se sustenta); as outras, com vaga assim no ar
      const temPrograma = daCidade.some((a) => REGIMES_PROGRAMAS.includes(a.regime ?? ""));
      if (tipo === "vaga" && (cidade === "Goiânia" || temPrograma)) {
        lista.push({
          url: `${SITE_URL}${caminhoDosProgramas(cidade)}`,
          lastModified: maisNova(daCidade.filter((a) => REGIMES_PROGRAMAS.includes(a.regime ?? ""))),
          changeFrequency: "daily",
          priority: 0.6,
        });
      }
      // contábil, fiscal e DP (27/11/2026): Goiânia sempre; as outras, com 2 vagas da área no ar
      const daArea = daCidade.filter((a) => vagaDaAreaContabil(a.titulo));
      if (tipo === "vaga" && (cidade === "Goiânia" || daArea.length >= 2)) {
        lista.push({
          url: `${SITE_URL}${caminhoDaAreaContabil(cidade)}`,
          lastModified: maisNova(daArea),
          changeFrequency: "daily",
          priority: 0.7,
        });
      }
      // freela, diária e temporário (13/12/2026): as cidades onde a busca já aparece sempre; as outras, com vaga assim
      // na região (a página mostra a praça toda, com as da cidade primeiro)
      if (tipo === "vaga" && CIDADES_PRINCIPAIS.includes(cidade)) {
        const praca = pracaDaCidade(cidade);
        const assim = anuncios.filter(
          (a) =>
            pracaDaCidade(a.cidade) === praca && REGIMES_BICOS.includes(a.regime ?? "") && !anuncioDeQuemSeOferece(a),
        );
        if (bicosNoGoogle(cidade, assim.length)) {
          lista.push({
            url: `${SITE_URL}${caminhoDosBicos(cidade)}`,
            lastModified: maisNova(assim),
            changeFrequency: "daily",
            priority: 0.7,
          });
        }
      }
      // os bairros com pelo menos 2 vagas no ar (só vagas: /vagas/goiania/bairro/setor-bueno); com uma só, a página
      // repete a da vaga e tem noindex (17/11/2026)
      if (tipo === "vaga") {
        const porBairro = new Map<string, typeof daCidade>();
        for (const a of daCidade) {
          if (!a.bairro || a.bairro === cidade) continue;
          const slug = slugDaCidade(a.bairro);
          porBairro.set(slug, [...(porBairro.get(slug) ?? []), a]);
        }
        for (const doBairro of porBairro.values()) {
          if (doBairro.length < MINIMO_DO_BAIRRO) continue;
          lista.push({
            url: `${SITE_URL}${caminhoDoBairro(cidade, doBairro[0].bairro as string)}`,
            lastModified: maisNova(doBairro),
            changeFrequency: "daily",
            priority: 0.6,
          });
        }
      }
      for (const c of CATEGORIAS) {
        const daArea = daCidade.filter((a) => a.categoria === c.slug);
        if (c.slug === "outros" || !daArea.length) continue;
        lista.push({
          url: `${SITE_URL}${caminhoDaBusca(tipo, cidade, c.slug)}`,
          lastModified: maisNova(daArea),
          changeFrequency: "daily",
          priority: 0.7,
        });
      }
    }
  }
  return lista;
}

/**
 * As páginas de quem contrata (empresa ou comércio, nunca pessoa física) com vaga no ar: o perfil e "Vagas de …", que
 * respondem a quem procura "vagas na <empresa>". O perfil de pessoa fica fora do sitemap.
 */
async function paginasDasEmpresas(
  anuncios: { autor_id: string; tipo: string; atualizado_em: string }[],
): Promise<MetadataRoute.Sitemap> {
  const ultima = new Map<string, string>();
  for (const a of anuncios) {
    if (a.tipo !== "vaga") continue;
    if (!ultima.has(a.autor_id) || (ultima.get(a.autor_id) as string) < a.atualizado_em) ultima.set(a.autor_id, a.atualizado_em);
  }
  const ids = [...ultima.keys()];
  const empresas = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await criarClientePublico()
      .from("perfis")
      .select("id, tipo")
      .in("id", ids.slice(i, i + 200))
      .neq("tipo", "pessoa");
    for (const p of data ?? []) empresas.add(p.id);
  }
  return [...empresas].flatMap((id) => {
    const lastModified = new Date(ultima.get(id) as string).toISOString();
    return [
      { url: `${SITE_URL}/perfil/${id}/vagas`, lastModified, changeFrequency: "daily" as const, priority: 0.6 },
      { url: `${SITE_URL}/perfil/${id}`, lastModified, changeFrequency: "weekly" as const, priority: 0.4 },
    ];
  });
}

// Lista as páginas para o Google, incluindo os anúncios no ar.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const paginas: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/descobrir`, changeFrequency: "hourly", priority: 0.7 },
    { url: `${SITE_URL}/como-funciona`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/missao`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/gratis`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/empresas`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/empresas/fim-da-6x1`, changeFrequency: "monthly", priority: 0.6 },
    ...CIDADES_PRINCIPAIS.map((c) => ({
      url: `${SITE_URL}${caminhoDeAnunciar(c)}`,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/profissionais`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacidade`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/cookies`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/regras`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/conteudos`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/curriculo-simples`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/quem-contrata-perto`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/cursos`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/comunidade`, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/seguro-desemprego`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/calculadora-rescisao`, changeFrequency: "monthly", priority: 0.7 },
    ...CASOS_RESCISAO.map((c) => ({
      url: `${SITE_URL}/calculadora-rescisao/${c.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${SITE_URL}/noticias`, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/novidades`, changeFrequency: "weekly", priority: 0.4 },
    { url: `${SITE_URL}/ajuda`, changeFrequency: "monthly", priority: 0.4 },
    ...CONTEUDOS.map((c) => ({
      url: `${SITE_URL}/conteudos/${c.slug}`,
      lastModified: c.publicado,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
  if (MODO_DEMO) return paginas;

  const { data } = await criarClientePublico()
    .from("anuncios")
    .select("id, atualizado_em, autor_id, tipo")
    .eq("status", "ativo")
    .gt("expira_em", new Date().toISOString())
    .order("criado_em", { ascending: false })
    .limit(5000);

  return [
    ...paginas,
    ...(await paginasDeBusca()),
    ...(await paginasDasEmpresas(data ?? [])),
    // as vagas por função e cidade: com vaga no ar, ou só com o salário nas cidades de praça
    ...(await paginasDeFuncao().catch(() => [])).map((f) => ({
      url: `${SITE_URL}${caminhoDaFuncao(f.cidade, f.funcao.slug)}`,
      lastModified: f.ultima ? new Date(f.ultima).toISOString() : undefined,
      changeFrequency: "daily" as const,
      priority: f.vagas > 0 ? 0.7 : 0.5,
    })),
    // as perguntas respondidas da comunidade (migração 20280114120000)
    ...(await perguntasRespondidas(null, 100)).map((p) => ({
      url: `${SITE_URL}/comunidade/${p.id}`,
      lastModified: new Date(p.respondida_em).toISOString(),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...(await noticiasPublicadas(500)).map((n) => ({
      url: `${SITE_URL}/noticias/${n.slug}`,
      lastModified: n.publicar_em ? new Date(n.publicar_em).toISOString() : undefined,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...(data ?? []).map((a) => ({
      url: `${SITE_URL}/anuncio/${a.id}`,
      // data no formato curto e padrão (o Google lê melhor que microssegundos com fuso)
      lastModified: new Date(a.atualizado_em).toISOString(),
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
  ];
}
