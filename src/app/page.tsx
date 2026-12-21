import type { Metadata } from "next";
import { LocalizacaoDaPagina } from "@/components/local/localizacao-da-pagina";
import { avisoDaVez } from "@/lib/servidor/aviso-da-vez";
import { Eye } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { DadosEstruturados } from "@/components/dados-estruturados";
import { MarcarPaginaLarga } from "@/components/largura-da-pagina";
import { BuscaEsqueleto, BuscaExplorar, Explorar, ExplorarEsqueleto } from "@/components/explorar/explorar";
import { EmpresasContratando } from "@/components/home/empresas-contratando";
import { FaixaArte } from "@/components/home/faixa-arte";
import { ChamadaQuemContrata } from "@/components/home/quem-contrata-perto";
import { ServicosDoBairro } from "@/components/home/servicos-do-bairro";
import { HeroVitrine, NovasHoje } from "@/components/home/vitrine";
import { ContarFunilDaVitrine } from "@/components/home/contar-funil";
import { CartaoDaConta } from "@/components/home/cartao-da-conta";
import { ContratandoPerto } from "@/components/home/coluna-direita";
import { NovosPerto } from "@/components/home/novos-perto";
import { SuasVagasNoLado } from "@/components/home/suas-vagas-no-lado";
import { ChegaramPertoParaQuemContrata, ProntosNoLado } from "@/components/home/quem-contrata-lados";
import { CombinamComVoce } from "@/components/home/combinam";
import { LateralDaLinha } from "@/components/home/linha/lateral-da-linha";
import { LinhaDoTempo } from "@/components/home/linha/linha-do-tempo";
import { AteALinha } from "@/components/home/linha/ate-a-linha";
import { CartaoDoDesafio } from "@/components/home/cartao-desafio";
import { AbriuPertoNoFeed } from "@/components/rota/abriu-perto-no-feed";
import { CartaoDaVisita } from "@/components/cartao-da-visita";
import { TopoDaConta } from "@/components/home/linha/topo-da-conta";
import { EsqueletoCards } from "@/components/card-anuncio";
import { ColunaDoMapa } from "@/components/explorar/visao-explorar";
import { primeiro } from "@/lib/formato";
import { EntendaOPublike } from "@/components/inicio";
import { ContratacoesNaHome } from "@/components/social/secoes";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { REDES_DO_PUBLIKE, SITE_URL } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { obterLocal } from "@/lib/local";
import { chaveDaLinha } from "@/lib/servidor/linha";
import { soOlharComoPessoa } from "@/lib/servidor/so-olhar";
import { contaDeEmpresa } from "@/lib/servidor/quem-espera";
import { agoraDaRequisicao } from "@/lib/tempo";
import { ONDE_FUNCIONA, PRACA_PADRAO, PRACAS } from "@/lib/pracas";

// Quem é o Publike, para o Google (nome do site e da organização nos resultados).
const DADOS_SITE = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Publike",
    alternateName: `Publike ${PRACA_PADRAO.cidade}`,
    url: `${SITE_URL}/`,
    inLanguage: "pt-BR",
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Publike",
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/logo/publike-icone-1024.png`,
    description: `Ferramenta gratuita para gerar emprego em ${ONDE_FUNCIONA}: vagas, diárias, freelances e profissionais do bairro.`,
    areaServed: PRACAS.map((p) => ({ "@type": "AdministrativeArea", name: `${p.nomeOficial}, ${p.uf}` })),
    // as páginas do Publike nas redes (o Google liga o site a elas)
    sameAs: [REDES_DO_PUBLIKE.instagram, REDES_DO_PUBLIKE.facebook],
  },
];

type Parametros = PageProps<"/">["searchParams"];

// a página inicial tem um endereço só para o Google: os filtros (?q=, ?cidade=…) são a mesma página
// o og:url que o Depurador de compartilhamento da Meta pede (21/12/2026); o resto do openGraph vem do layout
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "pt_BR", siteName: "Publike", url: "/" },
};

// as colunas dos lados, presas ao rolar: mais altas que a tela, rolam por dentro (senão o fim nunca aparece; 04/12/2026,
// Marcelo: "Chegaram perto de você" cortado); a margem negativa e o respiro deixam a sombra dos cartões fora do corte
const ROLA_POR_DENTRO_LG =
  "lg:max-h-[calc(100dvh-104px)] lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin] " +
  "lg:-mx-2 lg:px-2 lg:pb-3 lg:*:shrink-0";
const ROLA_POR_DENTRO_XL =
  "xl:max-h-[calc(100dvh-104px)] xl:overflow-y-auto xl:overscroll-contain xl:[scrollbar-width:thin] " +
  "xl:-mx-2 xl:px-2 xl:pb-3 xl:*:shrink-0";

export default function Inicio({ searchParams }: PageProps<"/">) {
  return (
    <>
      <DadosEstruturados dados={DADOS_SITE} />
      {/* A home muda com quem chega: o visitante vê a vitrine; quem entrou, a home da conta */}
      <Suspense fallback={<HomeEsqueleto />}>
        <HomeDaVisita searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function HomeEsqueleto() {
  return (
    <>
      <Container className="pt-4 sm:pt-6 lg:pt-8">
        <BuscaEsqueleto />
      </Container>
      <ExplorarEsqueleto />
    </>
  );
}

async function HomeDaVisita({ searchParams }: { searchParams: Parametros }) {
  const usuario = await obterUsuario();
  return usuario ? <HomeDaConta searchParams={searchParams} /> : <HomeVisitante searchParams={searchParams} />;
}

/**
 * Visitante (direção B): a faixa clara (papel da marca) com a busca e, logo embaixo, a lista completa (filtros e
 * mapa): quem chega vê as vagas primeiro. Depois, as vagas novas, as empresas contratando, a faixa
 * da arte da vaga e os serviços.
 */
function HomeVisitante({ searchParams }: { searchParams: Parametros }) {
  return (
    <>
      <ContarFunilDaVitrine />
      <HeroVitrine
        busca={
          <Suspense fallback={<BuscaEsqueleto />}>
            <BuscaExplorar searchParams={searchParams} className="" faixa />
          </Suspense>
        }
      />
      <div id="vagas" className="mt-2 scroll-mt-20 sm:mt-4">
        <Suspense fallback={<ExplorarEsqueleto />}>
          <Explorar
            searchParams={searchParams}
            doPublike={
              <Suspense fallback={null}>
                <CartaoDaVisita jeito="lista" />
              </Suspense>
            }
          />
        </Suspense>
      </div>
      <Suspense fallback={null}>
        <SecoesDaVitrine searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <Contratados />
      </Suspense>
      <EntendaOPublike />
    </>
  );
}

/** As vagas novas, quem está contratando, a faixa da arte da vaga e os serviços (leituras com cache). */
async function SecoesDaVitrine({ searchParams }: { searchParams: Parametros }) {
  // com uma busca no endereço, a lista vem logo depois da faixa (as seções ficam para a home limpa)
  const [local, sp] = await Promise.all([obterLocal(), searchParams]);
  if (Object.keys(sp).some((k) => BUSCA.includes(k))) return null;
  return (
    <>
      <NovasHoje local={local} />
      <EmpresasContratando local={local} />
      {/* com as pessoas que chegaram à praça de quem visita (o número que era um quadro próprio, 03/12/2026) */}
      <Suspense fallback={null}>
        <FaixaArte logado={false} />
      </Suspense>
      <ServicosDoBairro />
    </>
  );
}

/**
 * Quem entrou: o Início é o mesmo feed para todos, em qualquer modo do painel. Quem contrata vê, no
 * topo, a faixa das vagas e dos candidatos (FaixaDeQuemContrata); o trabalho com os candidatos fica no
 * painel. (Antes, o modo Contratar trocava o Início pelo Hoje do painel: quem publicava não via a vaga
 * em lugar nenhum e achava que ela não tinha saído.)
 */
async function HomeDaConta({ searchParams }: { searchParams: Parametros }) {
  // empresa, comércio ou agência vendo como pessoa ("só olhar", no Trocar do painel): sem as ações da conta
  const soOlhar = await soOlharComoPessoa();
  return <LinhaDaConta searchParams={searchParams} soOlhar={soOlhar} />;
}

/**
 * A linha do tempo de quem entrou, em três colunas no computador: à esquerda, o cartão da conta
 * (a foto, o nome e os atalhos: o currículo, ou o painel de vagas de quem contrata); no meio, o
 * topo (a saudação, o recado e as abas) e a linha; à direita, quem está contratando e o mapa.
 * No celular, uma coluna só.
 */
function LinhaDaConta({ searchParams, soOlhar = false }: { searchParams: Parametros; soOlhar?: boolean }) {
  const contratando = (
    <Suspense fallback={null}>
      <ContratandoAcimaDoMapa />
    </Suspense>
  );
  // o mesmo, em cima do mapa da coluna da direita: começado já, vem junto com o mapa (LateralDaLinha)
  const contratandoNoLado = ContratandoAcimaDoMapa({}).catch(() => null);
  // no meio da linha (celular e tablet): quem está contratando e quem chegou perto, em faixas que rolam de lado
  // empresa: sem "Contratando perto" (as outras empresas) e sem "Chegaram perto" no meio da linha (04/12/2026)
  const meio = (
    <ForaDaEmpresa>
      <div className="flex flex-col gap-6">
      <Suspense fallback={null}>
        <ContratandoAcimaDoMapa jeito="faixa" />
      </Suspense>
        {!soOlhar && (
          <div className="lg:hidden">
            <Suspense fallback={null}>
              <NovosPerto jeito="faixa" />
            </Suspense>
          </div>
        )}
      </div>
    </ForaDaEmpresa>
  );
  return (
    // no computador grande, até 1280 px: o meio fica com espaço para o tíquete inteiro
    <Container data-pagina-larga="" className="pt-4 pb-4 sm:pt-6 xl:max-w-7xl">
      <MarcarPaginaLarga />
      {/* com o mapa da lista na coluna da direita (a busca em Blocos + mapa), ela fica da largura da lista: é o mapa que
          mostra o caminho até o anúncio da vez (26/11/2026) */}
      <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start lg:gap-6 xl:grid-cols-[232px_minmax(0,1fr)_280px] xl:has-[[data-mapa-da-lista]]:grid-cols-[232px_minmax(0,1fr)_minmax(0,1fr)]">
        {/* as colunas dos lados ficam presas ao rolar (a grade é alta; a coluna, do tamanho dela), e rolam por dentro */}
        <aside className={`hidden flex-col gap-4 lg:sticky lg:top-[88px] lg:flex ${ROLA_POR_DENTRO_LG}`}>
          {soOlhar ? (
            <CartaoSoOlhar />
          ) : (
            <>
              <Suspense fallback={<Esqueleto className="h-72 rounded-lg" />}>
                <CartaoDaConta jeito="linha" />
              </Suspense>
              {/* quem entrou no Publike nos últimos 30 dias, do mais perto para o mais longe (a empresa: só o cartão) */}
              <Suspense fallback={null}>
                <NovosPertoDaConta />
              </Suspense>
            </>
          )}
        </aside>
        <div className="min-w-0">
          {/* O topo, o convite da localização, a chamada e a linha num Suspense só (17/11/2026, "deixe a performance
              invejável"). O topo e a linha esperam a mesma leitura (dadosDaLinha) e chegavam com ~30 ms de diferença,
              mas cada um no seu Suspense: o topo trocava um esqueleto de 160 px por ~300 px e empurrava a linha, e o
              convite da localização aparecia depois de abrir e empurrava de novo (de 0,3 a 0,5 de CLS no celular, no
              Admin › Velocidade). Juntos, o que já está na tela não muda de lugar. */}
          <Suspense
            fallback={
              <>
                <Esqueleto className="mb-6 h-40 rounded-lg" />
                <EsqueletoCards quantos={3} />
              </>
            }
          >
            <TopoDaConta searchParams={searchParams} soOlhar={soOlhar} />
            {/* o convite da localização e, para a pessoa sem bairro, "É onde você mora?" (decididos no servidor) */}
            {!soOlhar && (
              <div className="mb-4 empty:hidden">
                <LocalizacaoDaVez searchParams={searchParams} />
              </div>
            )}
            <CentroDaLinha searchParams={searchParams} contratando={contratando} meio={meio} soOlhar={soOlhar} />
          </Suspense>
        </div>
        <Suspense fallback={null}>
          <LadoDaLinha searchParams={searchParams} contratando={contratandoNoLado} />
        </Suspense>
      </div>
      <Suspense fallback={null}>
        <Contratados />
      </Suspense>
    </Container>
  );
}

/**
 * No meio, embaixo do topo: a linha do tempo; com uma busca por palavra ou uma ordem escolhida
 * ("Combina mais", "Mais perto"), a lista de resultados de sempre.
 */
/**
 * Na home de quem entrou, a busca e as ordens da lista (Mais perto, Novas, Para você) trocam a linha
 * do tempo pela lista. "Relevantes" (o padrão) e "Recentes" (`ultimas`) não: só mudam a ordem da própria linha.
 */
function ordemDeLista(sp: Awaited<Parametros>) {
  const ordem = primeiro(sp.ordem);
  return Boolean(ordem) && ordem !== "relevantes" && ordem !== "ultimas";
}

async function CentroDaLinha({
  searchParams,
  contratando,
  meio,
  soOlhar = false,
}: {
  searchParams: Parametros;
  contratando: ReactNode;
  meio: ReactNode;
  soOlhar?: boolean;
}) {
  const sp = await searchParams;
  if (primeiro(sp.q) || ordemDeLista(sp)) {
    return (
      <Suspense fallback={<ExplorarEsqueleto />}>
        <Explorar searchParams={searchParams} variante="feed" acimaDoMapa={contratando} abasDaBusca />
      </Suspense>
    );
  }
  // Os blocos do alto da linha começam já, junto com a leitura dela, e vêm com ela ou ficam de fora desta vez
  // (AteALinha, 17/11/2026): num Suspense próprio, o que terminava depois aparecia em cima da linha e a empurrava
  const chave = chaveDaLinha(sp);
  return (
    <>
      {/* as vagas (ou os talentos) que combinam com a conta, no alto da linha; "só olhar" vê a linha de pessoa */}
      {!soOlhar && <AteALinha bloco={CombinamComVoce().catch(() => null)} chave={chave} />}
      {/* o Desafio Publike: o desafio da semana que falta responder (só quem procura trabalho; migração 20271214120000) */}
      {!soOlhar && <AteALinha bloco={CartaoDoDesafio().catch(() => null)} chave={chave} />}
      <LinhaDoTempo
        searchParams={searchParams}
        meio={meio}
        soOlhar={soOlhar}
        abriuPerto={soOlhar ? null : AbriuPertoNoFeed().catch(() => null)}
        // Quem contrata perto (só para quem procura trabalho; some para empresa): no meio da linha, não antes dela
        chamada={
          soOlhar ? null : (
            <Suspense fallback={null}>
              <ChamadaQuemContrata />
            </Suspense>
          )
        }
        doPublike={
          soOlhar ? null : (
            <Suspense fallback={null}>
              <CartaoDaVisita jeito="linha" />
            </Suspense>
          )
        }
        noTopo={
          soOlhar ? null : <AteALinha bloco={CartaoDaVisita({ jeito: "topo" }).catch(() => null)} chave={chave} />
        }
      />
    </>
  );
}

/**
 * À esquerda, embaixo do cartão da conta: quem chegou perto. Para quem contrata, só quem procura trabalho, com o
 * Convidar (06/12/2026; de 04/12 até aqui, a empresa ficava sem a lista).
 */
async function NovosPertoDaConta() {
  return (await contaDeEmpresa()) ? <ChegaramPertoParaQuemContrata /> : <NovosPerto />;
}

/** O que é de quem procura trabalho ou presta serviço: some para comércio, empresa e agência. */
async function ForaDaEmpresa({ children }: { children: ReactNode }) {
  return (await contaDeEmpresa()) ? null : children;
}

/** "Só olhar", à esquerda no lugar do cartão da conta: o que é esta página e como as vagas da conta aparecem. */
function CartaoSoOlhar() {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
      <span className="flex size-11 items-center justify-center rounded-pill bg-surface-300 text-ink">
        <Eye aria-hidden className="size-5" />
      </span>
      <h2 className="text-label">Vendo como pessoa</h2>
      <p className="text-body-sm text-ink-muted">
        Esta é a linha de quem procura trabalho por aqui: as vagas, os serviços e os posts. Abra uma vaga sua para ver
        como as pessoas a veem.
      </p>
    </section>
  );
}

/** À direita (computador grande): quem está contratando e o mapa (o da busca ou o da linha). */
async function LadoDaLinha({
  searchParams,
  contratando,
}: {
  searchParams: Parametros;
  /** quem está contratando, já começado (vem junto com o mapa) */
  contratando: Promise<ReactNode>;
}) {
  const sp = await searchParams;
  if (primeiro(sp.q) || ordemDeLista(sp)) {
    return <ColunaDoMapa className="hidden min-w-0 flex-col gap-4 self-stretch xl:flex" />;
  }
  // empresa: as vagas dela e quem espera em cada uma, no lugar das outras empresas e do mapa (04/12/2026)
  if (await contaDeEmpresa()) {
    return (
      <aside aria-label="Suas vagas" className={`hidden min-w-0 xl:sticky xl:top-[88px] xl:block ${ROLA_POR_DENTRO_XL}`}>
        <div className="flex flex-col gap-4">
          <SuasVagasNoLado />
          {/* quem está pronto para assumir as vagas (sem ninguém, o quadro diz o que fazer; 06/12/2026) */}
          <Suspense fallback={<Esqueleto className="h-48 rounded-lg" />}>
            <ProntosNoLado />
          </Suspense>
        </div>
      </aside>
    );
  }
  return (
    <aside
      aria-label="Perto de você"
      className={`hidden min-w-0 xl:sticky xl:top-[88px] xl:block ${ROLA_POR_DENTRO_XL}`}
    >
      <Suspense fallback={<Esqueleto className="aspect-[4/5] rounded-lg" />}>
        <LateralDaLinha searchParams={searchParams} acima={contratando} />
      </Suspense>
    </aside>
  );
}

/** Os parâmetros de busca da home: com qualquer um, a vitrine de quem não entrou fica só com a lista. */
const BUSCA = [
  "q",
  "tipo",
  "categoria",
  "regime",
  "turno",
  "raio",
  "tempo",
  "ordem",
  "lat",
  "lng",
  "origem",
  "meus",
  "quem",
  "casa",
];

/** Quem contrata perto: em cima do mapa (computador) ou, em faixa, no meio da linha (celular). */
async function ContratandoAcimaDoMapa({ jeito = "coluna" }: { jeito?: "coluna" | "faixa" }) {
  return <ContratandoPerto local={await obterLocal()} jeito={jeito} />;
}

/** Gente contratada pelo Publike (com o sim dos dois lados): aparece com 3 ou mais. */
async function Contratados() {
  return <ContratacoesNaHome agora={await agoraDaRequisicao()} />;
}

/** O convite da localização, quando é a vez dele (um aviso por vez: src/lib/servidor/aviso-da-vez.ts). */
async function LocalizacaoDaVez({ searchParams }: { searchParams: Parametros }) {
  const vez = await avisoDaVez(chaveDaLinha(await searchParams)).catch(() => "localizacao");
  return <LocalizacaoDaPagina calar={vez !== "localizacao"} />;
}
