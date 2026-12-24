import { ChevronRight, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SITE_URL } from "@/lib/config";
import { CATEGORIAS, type Categoria, type Cidade } from "@/lib/constantes";
import {
  areaDoSlug,
  caminhoDaBusca,
  caminhoDasRecentes,
  caminhoDeHoje,
  caminhoDosProgramas,
  caminhoDaAreaContabil,
  caminhoDosBicos,
  caminhoDoBairro,
  caminhoDeAnunciar,
  cidadeDoSlug,
  CIDADES_PRINCIPAIS,
  descricaoDaBusca,
  DIAS_RECENTES,
  introDaBusca,
  slugDaCidade,
  tituloDaBusca,
} from "@/lib/paginas-busca";
import { nomeDoBairro } from "@/lib/formato";
import { vagasDoQuadro } from "@/lib/impulso";
import { distanciaEmKm } from "@/lib/impulso-cidades";
import { pracaDaCidade } from "@/lib/pracas";
import { centroDaCidade } from "@/lib/regioes";
import { anunciosDaPagina, vagasImpulsionadasDaPagina, type VagaImpulsionada } from "@/lib/servidor/paginas-busca";
import { CONTEUDOS } from "@/lib/conteudos";
import type { TemaConteudo } from "@/lib/conteudos/tipos";
import { funcoesDasVagasDaPraca } from "@/lib/servidor/paginas-funcao";
import { caminhoDaFuncao, comMaiuscula, funcaoDaListaPeloCbo } from "@/lib/funcoes-das-paginas";
import { agoraDaPaginaPublica } from "@/lib/tempo";
import type { AnuncioResumo, TipoAnuncio } from "@/lib/tipos";
import { CardAnuncio } from "./card-anuncio";
import { CARTOES_INTEIROS, ListaLeveDeAnuncios } from "./lista-leve-de-anuncios";
import { ConviteParaImpulsionar } from "./convite-para-impulsionar";
import { AvisarBusca } from "./explorar/avisar-busca";
import { DadosEstruturados } from "./dados-estruturados";
import { BotaoLink } from "./ui/botao";
import { Container } from "./ui/basicos";
import { IMAGEM_DO_SITE } from "@/lib/seo";

// "Vagas perto de <cidade>" (13/12/2026): na cidade com menos vagas no ar que isto, as mais perto dela, até estes km
const POUCAS_NA_CIDADE = 12;
const RAIO_DE_PERTO = 30;

type Busca = { tipo: TipoAnuncio; cidade: string; area: (typeof CATEGORIAS)[number] | null };

/** Confere o endereço (cidade e área que existem). "Outros" não tem página. */
export function lerBusca(tipo: TipoAnuncio, slugCidade: string, slugArea?: string): Busca {
  const cidade = cidadeDoSlug(slugCidade);
  const area = slugArea ? areaDoSlug(slugArea) : null;
  if (!cidade || (slugArea && (!area || area.slug === "outros"))) notFound();
  return { tipo, cidade, area };
}

function filtrar(lista: AnuncioResumo[], cidade: string, area: Categoria | null) {
  return lista.filter((a) => a.cidade === cidade && (!area || a.categoria === area));
}

export async function metadadosDaBusca({ tipo, cidade, area }: Busca): Promise<Metadata> {
  const total = filtrar(await anunciosDaPagina(tipo, cidade), cidade, area?.slug ?? null).length;
  const titulo = tituloDaBusca(tipo, cidade, area?.nome ?? null);
  const descricao = descricaoDaBusca(tipo, cidade, area?.nome ?? null, total);
  const caminho = caminhoDaBusca(tipo, cidade, area?.slug);
  // página de área (ou de cidade pequena) sem nenhum anúncio: o Google não precisa listar
  const vazia = total === 0 && (area !== null || !CIDADES_PRINCIPAIS.includes(cidade));
  return {
    title: titulo,
    description: descricao,
    alternates: { canonical: caminho },
    openGraph: {
      images: [IMAGEM_DO_SITE],
      title: `${titulo} · Publike`,
      description: descricao,
      url: caminho,
      type: "website",
    },
    robots: vazia ? { index: false, follow: true } : undefined,
  };
}

/**
 * A rota: lê a cidade e a área do endereço. Sem Suspense em volta (17/11/2026, "deixe a performance invejável"): as
 * cidades vêm do generateStaticParams e a página sai pronta do build/cache com o título e o texto no começo do HTML.
 * Com o Suspense, o React mandava a página inteira depois do topo, escondida, e ela só aparecia no fim do HTML.
 */
export async function RotaDeBusca({
  tipo,
  params,
}: {
  tipo: TipoAnuncio;
  params: Promise<{ cidade: string; area?: string }>;
}) {
  const { cidade, area } = await params;
  return <PaginaDeBusca {...lerBusca(tipo, cidade, area)} />;
}

/** A página toda: título, anúncios, áreas e cidades vizinhas. */
export function PaginaDeBusca(busca: Busca) {
  const { tipo, cidade, area } = busca;
  const titulo = tituloDaBusca(tipo, cidade, area?.nome ?? null);
  const vaga = tipo === "vaga";
  return (
    <Container className="py-8 sm:py-10">
      <nav aria-label="Você está em" className="text-body-sm text-ink-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/" className="hover:text-ink hover:underline">
              Início
            </Link>
          </li>
          <ChevronRight aria-hidden className="size-4" />
          <li>
            {area ? (
              <Link href={caminhoDaBusca(tipo, cidade)} className="hover:text-ink hover:underline">
                {vaga ? "Vagas" : "Serviços"} em {cidade}
              </Link>
            ) : (
              <span aria-current="page">
                {vaga ? "Vagas" : "Serviços"} em {cidade}
              </span>
            )}
          </li>
          {area && (
            <>
              <ChevronRight aria-hidden className="size-4" />
              <li aria-current="page">{area.nome}</li>
            </>
          )}
        </ol>
      </nav>

      {/* página de uma área (a entrada dos anúncios do Google): título menor, para a lista caber na primeira tela */}
      <h1 className={`mt-3 max-w-4xl ${area ? "text-h2 sm:text-h1" : "text-h1 sm:text-display"}`}>{titulo}</h1>

      {/* sem Suspense (17/11/2026): os dados vêm do cache e a página sai pronta, com o texto logo depois do título */}
      <Conteudo {...busca} />
    </Container>
  );
}

async function Conteudo({ tipo, cidade, area }: Busca) {
  // os da praça desta cidade
  const [todos, agora, funcoesDasVagas, impulsionadas] = await Promise.all([
    anunciosDaPagina(tipo, cidade),
    agoraDaPaginaPublica(),
    tipo === "vaga" ? funcoesDasVagasDaPraca(cidade) : Promise.resolve({} as Record<string, string>),
    tipo === "vaga" ? vagasImpulsionadasDaPagina() : Promise.resolve({} as Record<string, VagaImpulsionada>),
  ]);
  // a distância dos cartões a partir do centro desta cidade (13/12/2026): a da lista é do centro da praça, e em
  // Trindade a vaga do Setor Sul aparecia a "25 km" (de Goiânia), logo acima das "Vagas perto de Trindade", que contam
  // do centro de Trindade. Em Goiânia e em Anápolis, o centro é o mesmo de antes
  const cidadeDoPublike = cidadeDoSlug(slugDaCidade(cidade));
  const centroDaPagina = cidadeDoPublike ? centroDaCidade(cidadeDoPublike as Cidade) : null;
  const daCidade = todos
    .filter((a) => a.cidade === cidade)
    .map((a) =>
      centroDaPagina && a.lat != null && a.lng != null
        ? { ...a, distancia_km: distanciaEmKm(centroDaPagina, { lat: a.lat, lng: a.lng }) }
        : a,
    );
  const itens = area ? daCidade.filter((a) => a.categoria === area.slug) : daCidade;
  const vaga = tipo === "vaga";
  // as vagas impulsionadas da região (a praça toda: em Goiânia, também as de Aparecida), num quadro à parte, acima da
  // lista de sempre, que não muda de ordem (migração 20270506120000, 13/11/2026); até 2 de cada cliente, na ordem que
  // gira a cada hora (`vagasDoQuadro`)
  const destaques = vaga
    ? vagasDoQuadro(
        todos.filter((a) => impulsionadas[a.id] && (!area || a.categoria === area.slug)),
        agora,
      )
    : [];
  const caminho = caminhoDaBusca(tipo, cidade, area?.slug);

  // áreas com anúncio nesta cidade, e cidades com anúncio (para os links)
  const porArea = CATEGORIAS.filter((c) => c.slug !== "outros")
    .map((c) => ({ ...c, total: daCidade.filter((a) => a.categoria === c.slug).length }))
    .filter((c) => c.total > 0);
  const contagemCidades = new Map<string, number>();
  for (const a of todos) {
    if (!area || a.categoria === area.slug) contagemCidades.set(a.cidade, (contagemCidades.get(a.cidade) ?? 0) + 1);
  }
  // as outras cidades da mesma praça
  const praca = pracaDaCidade(cidade);
  const outrasCidades = [...new Set([...CIDADES_PRINCIPAIS, ...contagemCidades.keys()])]
    .filter((c) => c !== cidade && cidadeDoSlug(slugDaCidade(c)) !== null && pracaDaCidade(c) === praca)
    .map((c) => ({ cidade: c, total: contagemCidades.get(c) ?? 0 }))
    .filter((c) => c.total > 0 || (!area && CIDADES_PRINCIPAIS.includes(c.cidade)));

  // na lista de vagas da cidade: os bairros com vaga no ar (cada um tem a sua página)
  const porBairro = new Map<string, { nome: string; total: number }>();
  if (vaga && !area) {
    for (const a of daCidade) {
      if (!a.bairro || a.bairro === cidade) continue;
      const chave = slugDaCidade(a.bairro);
      const atual = porBairro.get(chave);
      porBairro.set(chave, { nome: atual?.nome ?? nomeDoBairro(a.bairro), total: (atual?.total ?? 0) + 1 });
    }
  }
  const bairros = [...porBairro.values()].sort((x, y) => y.total - x.total || x.nome.localeCompare(y.nome, "pt-BR"));

  // os artigos para ler (17/11/2026: os conteúdos com poucos links de dentro do site ficavam fora do Google): os da
  // cidade primeiro (aparecida-de-goiania-empregos), depois os do tema da página, um de cada tema por vez; cada cidade
  // e área começa num ponto diferente da lista, para os links se espalharem por todos os artigos
  const temas: TemaConteudo[] = vaga ? ["procurar", "mercado"] : ["servicos"];
  const slugCidade = slugDaCidade(cidade);
  const artigosDaCidade = CONTEUDOS.filter((c) => temas.includes(c.tema) && c.slug.includes(slugCidade));
  let giro = 0;
  for (const ch of `${slugCidade}/${area?.slug ?? ""}`) giro = (giro * 31 + ch.charCodeAt(0)) % 9973;
  const porTema = temas.map((t) => {
    const l = CONTEUDOS.filter((c) => c.tema === t && !artigosDaCidade.includes(c));
    return l.length ? [...l.slice(giro % l.length), ...l.slice(0, giro % l.length)] : [];
  });
  const paraLer = [...artigosDaCidade];
  for (let k = 0; paraLer.length < 6 && porTema.some((l) => l[k]); k++) {
    for (const l of porTema) if (l[k] && paraLer.length < 6) paraLer.push(l[k]);
  }

  // as funções das vagas desta lista (cada uma tem a sua página: /vagas/goiania/frentista)
  const porFuncao = new Map<string, { slug: string; nome: string; total: number }>();
  if (vaga) {
    for (const a of itens) {
      const cbo = funcoesDasVagas[a.id];
      const f = funcaoDaListaPeloCbo(cbo);
      if (!f) continue;
      porFuncao.set(f.slug, { slug: f.slug, nome: f.nome, total: (porFuncao.get(f.slug)?.total ?? 0) + 1 });
    }
  }
  const funcoes = [...porFuncao.values()].sort((x, y) => y.total - x.total || x.nome.localeCompare(y.nome, "pt-BR"));

  // a cidade com poucas vagas (Trindade, Goianira): as vagas mais perto dela, nas cidades em volta (13/12/2026;
  // claude/plano-posicionamento-nas-buscas.md). "vagas de emprego trindade" aparecia entre os 10 primeiros só com a
  // página de cada vaga; a da cidade, com 2 vagas, ficava perto da posição 30
  const centro = vaga && !area && itens.length < POUCAS_NA_CIDADE ? centroDaPagina : null;
  const perto = centro
    ? todos
        .filter((a) => a.cidade !== cidade && a.lat != null && a.lng != null)
        .map((a) => ({ ...a, distancia_km: distanciaEmKm(centro, { lat: a.lat, lng: a.lng }) }))
        .filter((a) => a.distancia_km <= RAIO_DE_PERTO)
        .sort((x, y) => x.distancia_km - y.distancia_km)
        .slice(0, 12)
    : [];

  const verNoMapa = `/?tipo=${tipo}${area ? `&categoria=${area.slug}` : ""}`;
  const dados = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_URL}/` },
        {
          "@type": "ListItem",
          position: 2,
          name: `${vaga ? "Vagas" : "Serviços"} em ${cidade}`,
          item: `${SITE_URL}${caminhoDaBusca(tipo, cidade)}`,
        },
        ...(area ? [{ "@type": "ListItem", position: 3, name: area.nome, item: `${SITE_URL}${caminho}` }] : []),
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: itens.slice(0, 50).map((a, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/anuncio/${a.id}`,
        name: a.titulo,
      })),
    },
  ];

  // vagas de uma área com vaga no ar: a lista vem logo, com uma linha só antes; o texto e os botões vão para baixo
  const listaPrimeiro = vaga && area !== null && itens.length > 0;
  const botoes = (
    <div className="mt-5 flex flex-wrap gap-3">
      <BotaoLink href={verNoMapa} variante="primario">
        <MapPin aria-hidden />
        Ver no mapa, perto de casa
      </BotaoLink>
      {/* quem contrata vai para a página de anunciar na cidade (o link que dá força a ela na busca), que publica */}
      <BotaoLink href={vaga ? caminhoDeAnunciar(cidade) : "/painel/servicos"}>
        {vaga ? `Anunciar vaga grátis em ${cidade}` : "Oferecer meus serviços"}
      </BotaoLink>
    </div>
  );

  return (
    <>
      {listaPrimeiro ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-ink-muted">
          <span>
            {/* sem o número de vagas (30/11/2026, Marcelo: "como não é uma quantidade incrível, acho melhor não mostrar") */}
            Tocar em Quero esta vaga é se candidatar, de graça.
          </span>
          <AvisarBusca caminho={verNoMapa} salvaId={null} logado={false} />
        </div>
      ) : (
        <>
          <p className="mt-3 max-w-3xl text-body-lg text-ink-muted">
            {introDaBusca(tipo, cidade, area?.nome ?? null, itens.length)}
          </p>
          {botoes}
          {vaga && !area && (
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-body">
              <Link href={caminhoDeHoje(cidade)} className="font-semibold underline underline-offset-2">
                As vagas de hoje em números
              </Link>
              <Link href={caminhoDasRecentes(cidade)} className="font-semibold underline underline-offset-2">
                Só as dos últimos {DIAS_RECENTES} dias
              </Link>
              <Link href={caminhoDosProgramas(cidade)} className="font-semibold underline underline-offset-2">
                Estágio e jovem aprendiz
              </Link>
              <Link href={caminhoDaAreaContabil(cidade)} className="font-semibold underline underline-offset-2">
                Contábil, fiscal e DP
              </Link>
              <Link href={caminhoDosBicos(cidade)} className="font-semibold underline underline-offset-2">
                Freelancer e diárias
              </Link>
            </p>
          )}
        </>
      )}

      <DadosEstruturados dados={dados} />
      {destaques.length > 0 && (
        <section aria-labelledby="vagas-impulsionadas" className={listaPrimeiro ? "mt-4" : "mt-8"}>
          <h2 id="vagas-impulsionadas" className="text-h3">
            Vagas impulsionadas na região
          </h2>
          {/* sem a frase "Quem contrata pagou..." (14/11/2026): o título basta para quem procura trabalho; quem contrata
              vê o convite para impulsionar */}
          <Suspense fallback={null}>
            <ConviteParaImpulsionar className="max-w-3xl" />
          </Suspense>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {destaques.map((a) => (
              <li key={a.id} className="grid">
                <CardAnuncio
                  anuncio={a}
                  agora={agora}
                  usuarioId={null}
                  // sem o selo "Impulsionada" (14/11/2026): o título do quadro já diz, e o selo cortava o nome
                  // o código do impulso: a visita e a curtida que vêm do quadro contam para quem impulsionou
                  impulso={impulsionadas[a.id]?.codigo ?? null}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {destaques.length > 0 && itens.length > 0 && (
        <h2 className="mt-10 text-h3">
          Todas as vagas{area ? ` de ${area.nome.toLowerCase()}` : ""} em {cidade}
        </h2>
      )}

      {itens.length > 0 ? (
        <ul
          className={`${destaques.length > 0 ? "mt-4" : listaPrimeiro ? "mt-4" : "mt-8"} grid gap-4 sm:grid-cols-2 lg:grid-cols-3`}
        >
          {itens.slice(0, CARTOES_INTEIROS).map((a) => (
            <li key={a.id} className="grid">
              <CardAnuncio anuncio={a} agora={agora} usuarioId={null} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 rounded-lg border border-dashed border-line-strong p-6 text-body">
          <p>
            {vaga
              ? `Ainda não há vagas${area ? ` de ${area.nome.toLowerCase()}` : ""} em ${cidade} no Publike.`
              : `Ainda não há profissionais${area ? ` de ${area.nome.toLowerCase()}` : ""} em ${cidade} no Publike.`}{" "}
            {area ? (
              <Link href={caminhoDaBusca(tipo, cidade)} className="font-semibold underline underline-offset-2">
                Veja todas as {vaga ? "vagas" : "áreas"} em {cidade}
              </Link>
            ) : (
              <Link href={`/?tipo=${tipo}`} className="font-semibold underline underline-offset-2">
                Veja o que há na região
              </Link>
            )}
            .
          </p>
        </div>
      )}
      <ListaLeveDeAnuncios
        anuncios={itens.slice(CARTOES_INTEIROS)}
        agora={agora}
        titulo={`Mais ${vaga ? "vagas" : "anúncios"}${area ? ` de ${area.nome.toLowerCase()}` : ""} em ${cidade}`}
      />

      {perto.length > 0 && (
        <section aria-labelledby="perto-da-cidade" className="mt-12">
          <h2 id="perto-da-cidade" className="text-h3">
            Vagas perto de {cidade}
          </h2>
          <p className="mt-1 max-w-3xl text-body-sm text-ink-muted">
            Nas cidades em volta, da mais perto para a mais longe. A distância é do centro de {cidade} até a vaga, em
            linha reta.
          </p>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {perto.map((a) => (
              <li key={a.id} className="grid">
                <CardAnuncio anuncio={a} agora={agora} usuarioId={null} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {listaPrimeiro && (
        <>
          <p className="mt-8 max-w-3xl text-body text-ink-muted">
            {introDaBusca(tipo, cidade, area?.nome ?? null, itens.length)}
          </p>
          {botoes}
        </>
      )}

      {porArea.length > 0 && (
        <section aria-labelledby="por-area" className="mt-12">
          <h2 id="por-area" className="text-h3">
            {vaga ? "Vagas" : "Serviços"} em {cidade} por área
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {porArea.map((c) => (
              <li key={c.slug}>
                <Link
                  href={caminhoDaBusca(tipo, cidade, c.slug)}
                  scroll={false}
                  aria-current={area?.slug === c.slug ? "page" : undefined}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-pill border px-3.5 text-body-sm transition-colors ${
                    area?.slug === c.slug
                      ? "border-ink bg-ink text-surface-100"
                      : "border-line-strong bg-surface-200 hover:bg-surface-300"
                  }`}
                >
                  {c.nome}
                  <span className={area?.slug === c.slug ? "" : "text-ink-muted"}>({c.total})</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {funcoes.length > 0 && (
        <section aria-labelledby="por-funcao" className="mt-10">
          <h2 id="por-funcao" className="text-h3">
            {area ? `Vagas de ${area.nome.toLowerCase()} em ${cidade}` : `Vagas em ${cidade}`} por função
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-body-sm">
            {funcoes.map((f) => (
              <li key={f.slug}>
                <Link
                  href={caminhoDaFuncao(cidade, f.slug)}
                  className="underline underline-offset-2 hover:text-terra-text"
                >
                  {comMaiuscula(f.nome)}
                </Link>
                <span className="text-ink-muted"> ({f.total})</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {bairros.length > 0 && (
        <section aria-labelledby="por-bairro" className="mt-10">
          <h2 id="por-bairro" className="text-h3">
            Vagas em {cidade} por bairro
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-body-sm">
            {bairros.map((b) => (
              <li key={b.nome}>
                <Link
                  href={caminhoDoBairro(cidade, b.nome)}
                  className="underline underline-offset-2 hover:text-terra-text"
                >
                  {b.nome}
                </Link>
                <span className="text-ink-muted"> ({b.total})</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {outrasCidades.length > 0 && (
        <section aria-labelledby="outras-cidades" className="mt-10">
          <h2 id="outras-cidades" className="text-h3">
            {area ? `${area.nome} em` : vaga ? "Vagas em" : "Serviços em"} outras cidades
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-body-sm">
            {outrasCidades.map(({ cidade: c, total }) => (
              <li key={c}>
                <Link
                  href={caminhoDaBusca(tipo, c, area?.slug)}
                  className="underline underline-offset-2 hover:text-terra-text"
                >
                  {c}
                </Link>
                {total > 0 && <span className="text-ink-muted"> ({total})</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {paraLer.length > 0 && (
        <section aria-labelledby="para-ler" className="mt-10">
          <h2 id="para-ler" className="text-h3">
            {vaga ? `Para quem procura trabalho em ${cidade}` : `Para quem trabalha por conta em ${cidade}`}
          </h2>
          <ul className="mt-3 flex flex-col gap-2 text-body-sm">
            {paraLer.map((c) => (
              <li key={c.slug}>
                <Link href={`/conteudos/${c.slug}`} className="underline underline-offset-2 hover:text-terra-text">
                  {c.titulo}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 text-body-sm text-ink-muted">
        {vaga ? "Procurando quem faça um serviço? " : "Procurando trabalho? "}
        <Link
          href={caminhoDaBusca(vaga ? "servico" : "vaga", cidade, area?.slug)}
          className="text-ink underline underline-offset-2 hover:text-terra-text"
        >
          {vaga ? "Profissionais" : "Vagas"}
          {area ? ` de ${area.nome.toLowerCase()}` : ""} em {cidade}
        </Link>
      </p>
    </>
  );
}

