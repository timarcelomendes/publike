import { ChevronLeft, ChevronRight, FileUser, Megaphone, Search, Sparkles, UserSearch, Users } from "lucide-react";
import { destaquesDoDesafio, referenciasDoDesafio } from "@/lib/servidor/desafio-dados";
import { LocalizacaoDaPagina } from "@/components/local/localizacao-da-pagina";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { BotaoConectar } from "@/components/conexoes/botao-conectar";
import { ABA_TALENTOS, ABAS_ANUNCIOS, classesAba, classesGrupoAbas, MioloAba } from "@/components/explorar/abas";
import { FiltroVaga } from "@/components/painel/filtro-vaga";
import { MenuDaConta } from "@/components/painel/menu-da-conta";
import { MenuPainelEsqueleto } from "@/components/painel/menu-painel";
import { CartaoTalento } from "@/components/talentos/cartao-talento";
import { ConviteEmLote, MarcarConvite, MarcarTodos } from "@/components/talentos/convite-em-lote";
import { MapaDosTalentos } from "@/components/talentos/mapa-dos-talentos";
import { ParaAVaga } from "@/components/talentos/para-a-vaga";
import { ProntosParaAVaga } from "@/components/talentos/prontos-para-a-vaga";
import { Aviso, Container, Esqueleto, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { classesEntrada, Seletor } from "@/components/ui/campo";
import { MODO_DEMO } from "@/lib/config";
import { CIDADES } from "@/lib/constantes";
import { listarMeusAnuncios, meuCurriculoNaVitrine, obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { formatarNumero, primeiro } from "@/lib/formato";
import { obterLocal } from "@/lib/local";
import { estadosDeConexao } from "@/lib/servidor/conexoes";
import { obterIntencao } from "@/lib/servidor/intencao";
import { buscarTalentos, convitesDasMinhasVagas, procurandoAgora } from "@/lib/servidor/talentos";
import { abertosAPropostas } from "@/lib/servidor/vitrine";
import { mapaDaBusca, meuLugarAproximado } from "@/lib/servidor/mapa-dos-talentos";
import { distanciaDoTalento, type Ponto } from "@/lib/mapa-dos-talentos";
import { modosMarcados } from "@/lib/servidor/modo";
import { pontoDoLocal } from "@/lib/regioes";
import { minhasBuscasDeTalentos } from "@/lib/servidor/buscas-talentos";
import { BuscasSalvas } from "@/components/talentos/buscas-salvas";
import { MAX_PAGINAS_TALENTOS, TALENTOS_POR_PAGINA } from "@/lib/talentos";
import { agoraDaRequisicao } from "@/lib/tempo";
import type { MeuAnuncio } from "@/lib/tipos";
import { ONDE_FUNCIONA } from "@/lib/pracas";

// A aba Talentos: gente procurando trabalho onde o Publike funciona, que escolheu aparecer.
// Aberta, mas só com o resumo; o currículo completo e o convite ficam na página de cada
// um, para empresa, comércio e agência que entraram. Elas também pedem conexão daqui, sem
// precisar de vaga (Conectar em cada cartão). Fora do Google (robots e noindex).
// Quem tem vaga no ar abre em "Para a sua vaga" (`?vaga=`): quem mais combina com ela primeiro, com o %
// e o Convidar (era a página Talentos do painel, que agora leva para cá); "Todos os talentos" (`?ver=todos`)
// é a lista de sempre, e a busca por palavra procura em todos.

export const metadata: Metadata = {
  title: "Talentos: gente procurando trabalho perto de você",
  description: `Quem procura trabalho em ${ONDE_FUNCIONA} e escolheu aparecer: o que faz, a experiência e as habilidades. Conecte-se ou convide para a sua vaga, de graça.`,
  robots: { index: false, follow: false },
};

type Parametros = PageProps<"/talentos">["searchParams"];

/**
 * Os filtros da URL: o texto, a cidade e a página. Quem tem vaga no ar: `vaga` (a do "Para a sua vaga") e
 * `todos` ("Todos os talentos", o `ver=todos`).
 */
function lerBusca(sp: Awaited<Parametros>) {
  const q = (primeiro(sp.q) ?? "").trim().slice(0, 100);
  const cidade = primeiro(sp.cidade);
  const pagina = Math.min(Math.max(Number(primeiro(sp.pagina)) || 1, 1), MAX_PAGINAS_TALENTOS);
  return {
    q,
    cidade: cidade && (CIDADES as readonly string[]).includes(cidade) ? cidade : null,
    pagina,
    vaga: primeiro(sp.vaga) ?? null,
    todos: primeiro(sp.ver) === "todos",
    // "Para a sua vaga": quem atende a vaga (padrão desde 22/11/2026; Marcelo: "Atende a vaga precisa ser default e o
    // usuário decide expandir") ou mais gente (`nivel=leve`)
    nivel: primeiro(sp.nivel) === "leve" ? ("leve" as const) : ("rigida" as const),
  };
}

function hrefBusca(f: { q: string; cidade: string | null; pagina: number; todos: boolean }) {
  const p = new URLSearchParams();
  if (f.todos) p.set("ver", "todos");
  if (f.q) p.set("q", f.q);
  if (f.cidade) p.set("cidade", f.cidade);
  if (f.pagina > 1) p.set("pagina", String(f.pagina));
  const s = p.toString();
  return `/talentos${s ? `?${s}` : ""}`;
}

/** As vagas no ar da conta, da mais nova para a mais antiga (a mais nova abre o "Para a sua vaga"). */
function vagasNoAr(anuncios: MeuAnuncio[], agora: number) {
  return anuncios
    .filter((a) => a.tipo === "vaga" && a.status === "ativo" && new Date(a.expira_em).getTime() > agora)
    .sort((a, b) => new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime());
}

/** Abre no "Para a sua vaga": com vaga no ar, fora do "Todos os talentos" e sem busca (ou com a vaga no endereço). */
function naVagaEscolhida(f: ReturnType<typeof lerBusca>, noAr: MeuAnuncio[]) {
  return noAr.length > 0 && !f.todos && Boolean(f.vaga || (!f.q && !f.cidade));
}

/** O "Para a sua vaga" ou "Todos os talentos", logo embaixo das abas (quem não tem vaga no ar não vê). */
async function EscolhaDosTalentos({ searchParams }: { searchParams: Parametros }) {
  const [sp, noAr] = await Promise.all([searchParams, minhasVagasNoAr()]);
  if (!noAr.length) return null;
  const f = lerBusca(sp);
  const vaga = naVagaEscolhida(f, noAr) ? (noAr.find((v) => v.id === f.vaga) ?? noAr[0]).id : null;
  return (
    <div className="mt-4">
      <QuaisTalentos vagas={noAr} vaga={vaga} />
    </div>
  );
}

/** As vagas no ar de quem entrou (com elas, o "Para a sua vaga"); quem visita não tem. */
async function minhasVagasNoAr() {
  if (MODO_DEMO || !(await obterUsuario())) return [];
  const [anuncios, agora] = await Promise.all([listarMeusAnuncios().catch(() => []), agoraDaRequisicao()]);
  return vagasNoAr(anuncios, agora);
}

export default function Talentos({ searchParams }: PageProps<"/talentos">) {
  return (
    <Suspense
      fallback={
        <Container className="py-6 sm:py-8 lg:max-w-[96rem]">
          <EsqueletoTalentos />
        </Container>
      }
    >
      <Pagina searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Quem entrou vê Talentos como as telas do painel (16/11/2026: "fica com espaço na lateral e no meio"): a mesma largura
 * (até 96rem; o topo acompanha pelo endereço, em largura-da-pagina.tsx), o mesmo menu da conta à esquerda e a página ao
 * lado. Quem visita, a página aberta, com o título grande.
 */
async function Pagina({ searchParams }: { searchParams: Parametros }) {
  const usuario = MODO_DEMO ? null : await obterUsuario();
  if (!usuario) return <TalentosAberta searchParams={searchParams} />;
  return (
    <Container className="py-6 sm:py-8 lg:max-w-[96rem]">
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div className="hidden lg:sticky lg:top-20 lg:z-20 lg:block">
          <Suspense fallback={<MenuPainelEsqueleto />}>
            <MenuDaConta />
          </Suspense>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-h3 sm:text-h2">Talentos perto de você</h1>
            <Selo variante="novo">Grátis</Selo>
          </div>
          {/* no painel, sem as abas Tudo, Vagas e Serviços: elas levavam para a lista de anúncios, fora do painel
              (Marcelo, 10/12: "porque a gente exibe tudo, vagas e serviços aqui?") */}
          {/* quem tem vaga no ar: "Para a sua vaga" ou "Todos os talentos" logo embaixo das abas, com a vaga ao lado
              (22/11/2026; Marcelo: "revise a parte superior de filtro e abas"); a busca só em "Todos os talentos" */}
          <Suspense fallback={null}>
            <EscolhaDosTalentos searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={<Esqueleto className="mt-3 h-14 w-full rounded-lg" />}>
            <Busca searchParams={searchParams} />
          </Suspense>
          {/* a dica e o "Você aparece aqui" na mesma linha (16/11/2026); no celular, um embaixo do outro */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 empty:hidden">
            <Suspense fallback={null}>
              <DicaEBuscasSalvas searchParams={searchParams} emLinha />
            </Suspense>
            <Suspense fallback={null}>
              <ChamadaTalento compacta />
            </Suspense>
          </div>
          <Suspense fallback={null}>
            <div className="mt-3 empty:hidden">
              <LocalizacaoDaPagina />
            </div>
          </Suspense>
          <div className="mt-5">
            <Suspense fallback={<EsqueletoTalentos />}>
              <Lista searchParams={searchParams} explicar estreita />
            </Suspense>
          </div>
        </div>
      </div>
    </Container>
  );
}

/** Tudo, Vagas e Serviços levam à lista da home; Talentos é esta página. */
function Abas() {
  return (
    <nav aria-label="O que você procura" className={`mt-3 sm:mt-5 ${classesGrupoAbas}`}>
      {ABAS_ANUNCIOS.map((a) => (
        <Link key={a.nome} href={`/?tipo=${a.valor ?? "tudo"}`} scroll={false} className={classesAba(false)}>
          <MioloAba aba={a} ativo={false} />
        </Link>
      ))}
      <Link href={ABA_TALENTOS.href} scroll={false} aria-current="page" className={classesAba(true)}>
        <MioloAba aba={ABA_TALENTOS} ativo />
      </Link>
    </nav>
  );
}

/** Quem visita: a página aberta, com o título grande. */
function TalentosAberta({ searchParams }: { searchParams: Parametros }) {
  return (
    <>
      <section className="border-b border-line pb-4 sm:pb-5">
        <Container className="pt-4 sm:pt-6 lg:max-w-[96rem] lg:pt-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-h3 sm:text-h1">Talentos perto de você.</h1>
            <Selo variante="novo">Grátis</Selo>
          </div>
          <Abas />
          <Suspense fallback={<Esqueleto className="mt-3 h-14 w-full rounded-lg" />}>
            <Busca searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={null}>
            <DicaEBuscasSalvas searchParams={searchParams} />
          </Suspense>
          <p className="mt-3 text-body-sm text-ink-muted">
            Gente procurando trabalho perto de você, que escolheu aparecer aqui. Empresas, comércios e agências que
            entraram na conta abrem o currículo completo, pedem conexão (mesmo sem vaga aberta) e convidam para uma
            vaga.
          </p>
          <Suspense fallback={null}>
            <ChamadaTalento />
          </Suspense>
        </Container>
      </section>
      <Container className="py-6 sm:py-8 lg:max-w-[96rem]">
        <Suspense fallback={<EsqueletoTalentos />}>
          <Lista searchParams={searchParams} />
        </Suspense>
      </Container>
    </>
  );
}

/**
 * O que procurar (cargo, habilidade, curso) e a cidade. Formulário simples: funciona sem JavaScript. Quem
 * tem vaga no ar busca em todos os talentos (e não no "Para a sua vaga").
 */
async function Busca({ searchParams }: { searchParams: Parametros }) {
  const [sp, noAr] = await Promise.all([searchParams, minhasVagasNoAr()]);
  const f = lerBusca(sp);
  if (naVagaEscolhida(f, noAr)) return null;
  return (
    <form
      role="search"
      action="/talentos"
      className="mt-3 flex flex-col gap-2 rounded-lg border border-line-strong bg-surface-200 p-1.5 shadow-card sm:mt-4 sm:flex-row sm:items-center"
    >
      {noAr.length > 0 && <input type="hidden" name="ver" value="todos" />}
      <div className="flex min-w-0 flex-1 items-center gap-2 pl-2">
        <Search aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <label htmlFor="busca-talentos" className="sr-only">
          Cargo, habilidade ou curso
        </label>
        <input
          id="busca-talentos"
          name="q"
          type="search"
          enterKeyHint="search"
          defaultValue={f.q}
          placeholder="Cozinheira, motorista, Excel…"
          className="min-h-11 w-full min-w-0 bg-transparent text-body text-ink outline-none placeholder:text-ink-muted/80"
        />
      </div>
      <div className="flex gap-2">
        <label htmlFor="cidade-talentos" className="sr-only">
          Cidade
        </label>
        <Seletor
          id="cidade-talentos"
          name="cidade"
          defaultValue={f.cidade ?? ""}
          envoltorio="min-w-0 flex-1 sm:w-56 sm:flex-none"
          className={classesEntrada}
        >
          <option value="">Todas as cidades</option>
          {CIDADES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Seletor>
        <button
          type="submit"
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-ink px-4 text-label text-surface-100 hover:opacity-90"
        >
          Buscar
        </button>
      </div>
    </form>
  );
}

/**
 * Embaixo da busca: o jeito de combinar palavras e, para quem contrata, as buscas salvas (migração 20270308120000).
 */
async function DicaEBuscasSalvas({ searchParams, emLinha = false }: { searchParams: Parametros; emLinha?: boolean }) {
  const [sp, perfil, noAr] = await Promise.all([searchParams, obterMeuPerfil().catch(() => null), minhasVagasNoAr()]);
  const f = lerBusca(sp);
  if (naVagaEscolhida(f, noAr)) return null;
  const empresa = Boolean(perfil && perfil.tipo !== "pessoa");
  const buscas = empresa ? await minhasBuscasDeTalentos() : null;
  return (
    <>
      <p className={`text-body-sm text-ink-muted ${emLinha ? "min-w-0 flex-1 basis-80" : "mt-2"}`}>
        Dica: <span className="text-ink">caixa OU atendente</span> acha qualquer uma;{" "}
        <span className="text-ink">&quot;auxiliar administrativo&quot;</span>, a frase inteira;{" "}
        <span className="text-ink">-motorista</span> tira quem tem essa palavra.
      </p>
      {buscas && (
        <div className={emLinha ? "order-last basis-full" : ""}>
          <BuscasSalvas buscas={buscas} atual={{ texto: f.q, cidade: f.cidade }} />
        </div>
      )}
    </>
  );
}

/**
 * A lista: o "Para a sua vaga" ou a de todos os talentos. `explicar`: quem entrou vê, em cima da lista de
 * todos, o que é a aba (quem visita já tem o texto no alto da página; no "Para a sua vaga", o título dele
 * explica).
 */
async function Lista({
  searchParams,
  explicar = false,
  estreita = false,
}: {
  searchParams: Parametros;
  explicar?: boolean;
  /** na moldura de quem entrou (com o menu ao lado): duas colunas de cartões, e não três */
  estreita?: boolean;
}) {
  const f = lerBusca(await searchParams);
  const [local, perfil, intencao, noAr, agora] = await Promise.all([
    obterLocal().catch(() => null),
    obterMeuPerfil().catch(() => null),
    obterIntencao().catch(() => null),
    minhasVagasNoAr(),
    agoraDaRequisicao(),
  ]);
  const empresa = Boolean(perfil && perfil.tipo !== "pessoa");
  // quem contrata (16/11/2026): a conta de empresa, comércio ou agência e também a pessoa que tem vaga no ar ou marcou
  // "Contratar" (a doméstica, o pedreiro, o negócio no CPF): o mapa e o convite valem para todas
  const contrata =
    empresa || noAr.length > 0 || Boolean(perfil && (await modosMarcados().catch(() => null))?.includes("contratar"));

  // com vaga no ar e sem busca, abre no "Para a sua vaga" (a vaga do endereço ou a mais nova)
  if (naVagaEscolhida(f, noAr)) {
    const vaga = noAr.find((v) => v.id === f.vaga) ?? noAr[0];
    return (
      <div className="flex flex-col gap-5">
        {/* quem a leitura do currículo indicou como pronto (5 sem assinatura; migração 20270827120000) */}
        {f.pagina <= 1 && <ProntosParaAVaga vaga={vaga} agora={agora} />}
        <ParaAVaga
          vaga={vaga}
          pagina={f.pagina}
          href={(n, nivel) =>
            `/talentos?vaga=${vaga.id}${nivel === "leve" ? "&nivel=leve" : ""}${n > 1 ? `&pagina=${n}` : ""}`
          }
          agora={agora}
          nivel={f.nivel}
        />
      </div>
    );
  }

  // quem respondeu "Procuro funcionário" (e ainda não entrou como empresa nem tem vaga no ar) vê o convite para publicar
  const procuraFuncionario = !empresa && !noAr.length && intencao === "contratar_pessoa";
  const resultado = MODO_DEMO
    ? { lista: [], total: 0 }
    : await buscarTalentos({ texto: f.q, cidade: f.cidade, bairro: local?.bairro || null, pagina: f.pagina });

  if (!resultado) {
    return (
      <Aviso tipo="alerta" titulo="Não deu para carregar os talentos agora">
        Tente de novo em instantes.
      </Aviso>
    );
  }
  const { lista: daBusca, total } = resultado;
  // "Procurando agora": quem postou "Procuro trabalho" nos últimos 14 dias vem primeiro na página, com o selo
  // e quem já trabalha e está aberto a propostas (o selo; a empresa onde a pessoa começou pelo Publike não vê)
  // e a dourada do Desafio Publike (o selo "Destaque em …"; migração 20271214120000)
  const [procurando, abertos, destaques, referencias] = await Promise.all([
    procurandoAgora(daBusca.map((t) => t.perfil_id)),
    abertosAPropostas(daBusca.map((t) => t.perfil_id)),
    destaquesDoDesafio(daBusca.map((t) => t.perfil_id)),
    referenciasDoDesafio(daBusca.map((t) => t.perfil_id)),
  ]);
  const lista = [...daBusca].sort((a, b) => Number(procurando.has(b.perfil_id)) - Number(procurando.has(a.perfil_id)));
  const paginas = Math.min(Math.ceil(total / TALENTOS_POR_PAGINA), MAX_PAGINAS_TALENTOS);
  const filtrado = Boolean(f.q || f.cidade);
  // empresa: o botão Conectar em cada cartão, já com o estado (pedido enviado, conectados…)
  const [estados, convites, busca, meuLugar] = await Promise.all([
    empresa ? estadosDeConexao(lista.map((t) => t.perfil_id)) : null,
    // os convites que já mandei: "Convidado" (com o Desconvidar) no lugar do "Marcar para convidar"
    noAr.length
      ? convitesDasMinhasVagas(
          lista.map((t) => t.perfil_id),
          noAr.map((v) => ({ id: v.id, titulo: v.titulo })),
        )
      : null,
    // quem contrata: o mapa da busca (todas as páginas) e o lugar de cada pessoa (a distância no cartão)
    contrata ? mapaDaBusca({ texto: f.q, cidade: f.cidade }) : null,
    // sem a localização do aparelho, a distância conta do CEP de casa ou do centro do bairro do perfil
    contrata && !(local?.ponto || local?.centro) ? meuLugarAproximado() : null,
  ]);
  // a distância no cartão: até a vaga mais perto (quem tem vaga no ar) ou até o lugar de quem vê
  const daqui: Ponto | null = local && (local.ponto || local.centro) ? pontoDoLocal(local) : meuLugar;
  const distanciaDe = (t: { perfil_id: string; bairro: string | null }) =>
    busca ? distanciaDoTalento(busca.lugares.get(t.perfil_id), busca.mapa.vagas, daqui, t.bairro) : null;

  return (
    <div className="flex flex-col gap-5">
      {explicar && !contrata && (
        <p className="text-body-sm text-ink-muted">
          Gente procurando trabalho que escolheu aparecer aqui. Empresas, comércios e agências abrem o currículo
          completo, pedem conexão (mesmo sem vaga aberta) e convidam para uma vaga.
        </p>
      )}
      {busca && busca.mapa.bairros.length > 0 && (
        <MapaDosTalentos
          dados={busca.mapa}
          titulo={f.q ? `Onde estão os talentos com “${f.q}”` : "Onde estão os talentos"}
        />
      )}
      {lista.length === 0 ? (
        f.pagina > 1 ? (
          <p className="rounded-md bg-surface-300 px-4 py-3 text-body-sm">
            Esta página está vazia.{" "}
            <Link href={hrefBusca({ ...f, pagina: 1 })} className="font-semibold underline underline-offset-2">
              Ver a primeira
            </Link>
          </p>
        ) : (
          <Vazio
            icone={UserSearch}
            titulo={filtrado ? "Ninguém com essa busca ainda" : "Ninguém na aba Talentos ainda"}
            acao={
              filtrado ? (
                <BotaoLink href={hrefBusca({ q: "", cidade: null, pagina: 1, todos: f.todos })}>
                  Ver todos os talentos
                </BotaoLink>
              ) : empresa ? null : (
                <BotaoLink href="/perfil/curriculo?para=talentos">Cadastrar meu currículo</BotaoLink>
              )
            }
          >
            {filtrado
              ? "Tente outra palavra, como o nome do cargo ou uma habilidade, ou procure em todas as cidades."
              : empresa
                ? "Quem procura trabalho e escolhe aparecer vem para cá. Enquanto isso, publique sua vaga: quem procura vê."
                : "Quem procura trabalho e escolhe aparecer vem para cá. Procura trabalho? Seja o primeiro."}
          </Vazio>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-h3">
              {formatarNumero(total)} {total === 1 ? "talento" : "talentos"}
              {f.cidade ? ` em ${f.cidade}` : ""}
              {f.q ? ` com “${f.q}”` : ""}
            </h2>
            <p className="text-body-sm text-ink-muted">
              {local?.bairro
                ? `Quem mora no ${local.bairro} vem primeiro.`
                : "Quem atualizou o currículo há menos tempo vem primeiro."}
            </p>
          </div>
          <ConviteEmLote vagas={noAr.map((v) => ({ id: v.id, titulo: v.titulo }))}>
          <MarcarTodos
            perfis={lista
              .filter((t) => (convites?.get(t.perfil_id)?.length ?? 0) < noAr.length)
              .map((t) => t.perfil_id)}
          />
          <ul aria-label="Talentos" className={`mt-3 grid gap-4 sm:grid-cols-2 ${estreita ? "xl:grid-cols-3" : "lg:grid-cols-3"}`}>
            {lista.map((t) => (
              <li key={t.perfil_id}>
                <CartaoTalento
                  t={t}
                  procurando={procurando.has(t.perfil_id)}
                  aberto={abertos.has(t.perfil_id)}
                  destaques={destaques.get(t.perfil_id)?.map((d) => d.funcao)}
                  referencias={referencias.get(t.perfil_id)?.map((r) => r.funcao)}
                  agora={agora}
                  distancia={distanciaDe(t)}
                  acao={
                    (estados || noAr.length > 0) && (
                      <div className="flex flex-wrap items-start gap-2">
                        {estados && (
                          <BotaoConectar
                            outroId={t.perfil_id}
                            outroNome={t.nome}
                            estado={estados.get(t.perfil_id) ?? null}
                            logado
                            voltar={hrefBusca(f)}
                            para="talento"
                            jeito="cartao"
                          />
                        )}
                        <MarcarConvite
                          perfilId={t.perfil_id}
                          nome={t.nome}
                          convites={convites?.get(t.perfil_id) ?? []}
                        />
                      </div>
                    )
                  }
                />
              </li>
            ))}
          </ul>
          </ConviteEmLote>
          {paginas > 1 && (
            <nav aria-label="Páginas" className="flex items-center justify-center gap-3">
              {f.pagina > 1 ? (
                <BotaoLink href={hrefBusca({ ...f, pagina: f.pagina - 1 })} tamanho="sm" variante="fantasma">
                  <ChevronLeft aria-hidden />
                  Anterior
                </BotaoLink>
              ) : (
                <span className="w-24" />
              )}
              <span className="text-body-sm text-ink-muted">
                Página {f.pagina} de {paginas}
              </span>
              {f.pagina < paginas ? (
                <BotaoLink href={hrefBusca({ ...f, pagina: f.pagina + 1 })} tamanho="sm" variante="fantasma">
                  Próxima
                  <ChevronRight aria-hidden />
                </BotaoLink>
              ) : (
                <span className="w-24" />
              )}
            </nav>
          )}
        </>
      )}

      {empresa ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface-200 p-4 sm:p-5">
          <Megaphone aria-hidden className="size-5 shrink-0 text-ink-muted" />
          <p className="min-w-0 grow basis-64 text-body-sm">
            <span className="text-label">Achou alguém?</span> Toque em Conectar: não precisa ter vaga aberta. Quando a
            pessoa aceita, aparecem o contato e a conversa.{" "}
            {noAr.length
              ? "Ou abra o currículo e convide para uma vaga sua."
              : "Com uma vaga no ar, você vê aqui quem mais combina com ela e convida direto."}
          </p>
          <div className="flex flex-wrap gap-2">
            <BotaoLink href="/painel/conexoes" tamanho="sm" variante="fantasma">
              Minhas conexões
            </BotaoLink>
            <BotaoLink href="/publicar" tamanho="sm">
              Publicar vaga grátis
            </BotaoLink>
          </div>
        </div>
      ) : procuraFuncionario ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface-200 p-4 sm:p-5">
          <Megaphone aria-hidden className="size-5 shrink-0 text-ink-muted" />
          <p className="min-w-0 grow basis-64 text-body-sm">
            <span className="text-label">Procura funcionário?</span> Publique a vaga grátis: quem combina curte e
            aparece para você. Para abrir o currículo completo e convidar daqui, entre com a conta da empresa, comércio
            ou agência.
          </p>
          <BotaoLink href="/publicar" tamanho="sm">
            Publicar vaga grátis
          </BotaoLink>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Quem tem vaga no ar: "Para a sua vaga" (quem mais combina com ela, com o Convidar) ou "Todos os talentos".
 * No "Para a sua vaga", com mais de uma vaga no ar, a escolha da vaga embaixo. `vaga`: a escolhida (no
 * "Todos os talentos", null).
 */
const classesSegmento = (ativo: boolean) =>
  `inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-pill px-4 text-label whitespace-nowrap transition-colors sm:flex-none ${
    ativo ? "bg-ink text-surface-100" : "text-ink-muted hover:text-ink"
  }`;

function QuaisTalentos({ vagas, vaga }: { vagas: MeuAnuncio[]; vaga: string | null }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      {/* as duas listas num controle só (16/11/2026, "dá um tapa no visual"): a escolhida em tinta */}
      <nav
        aria-label="Quais talentos"
        className="flex w-full rounded-pill border border-line-strong bg-surface-200 p-1 shadow-card sm:w-auto"
      >
        <Link
          href={vaga ? `/talentos?vaga=${vaga}` : "/talentos"}
          scroll={false}
          aria-current={vaga ? "page" : undefined}
          className={classesSegmento(Boolean(vaga))}
        >
          <Sparkles aria-hidden className="size-4 shrink-0" />
          {vagas.length === 1 ? "Para a sua vaga" : "Para as suas vagas"}
        </Link>
        <Link
          href="/talentos?ver=todos"
          scroll={false}
          aria-current={vaga ? undefined : "page"}
          className={classesSegmento(!vaga)}
        >
          <Users aria-hidden className="size-4 shrink-0" />
          Todos os talentos
        </Link>
      </nav>
      {/* a vaga, num botão do mesmo jeito (antes, um campo com o rótulo "Vaga" em cima, embaixo do controle) */}
      {vaga && vagas.length > 1 && (
        <FiltroVaga
          vagas={vagas.map((v) => ({ id: v.id, titulo: v.titulo }))}
          vaga={vaga}
          etapa={null}
          caminho="/talentos"
          todas={false}
          compacto
          prefixo="Vaga: "
          aoLado
        />
      )}
    </div>
  );
}

/**
 * No alto da aba, o cadastro de quem procura trabalho: "Cadastrar meu currículo" (ou, para quem
 * já aparece, o lembrete de manter o currículo em dia). Empresa e quem procura funcionário não veem.
 */
async function ChamadaTalento({ compacta = false }: { compacta?: boolean }) {
  if (MODO_DEMO) return null;
  const [perfil, intencao] = await Promise.all([obterMeuPerfil().catch(() => null), obterIntencao().catch(() => null)]);
  if ((perfil && perfil.tipo !== "pessoa") || (!perfil && intencao === "contratar_pessoa")) return null;
  const naAba = perfil ? await meuCurriculoNaVitrine() : false;
  // na linha da dica (quem entrou): só a frase curta e o link
  if (compacta) {
    return (
      <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm">
        <FileUser aria-hidden className="size-4 shrink-0 text-terra-text" />
        <span className="text-label">{naAba ? "Você aparece aqui." : "Procura trabalho? Apareça aqui."}</span>
        <Link
          href={naAba ? "/perfil/curriculo" : "/perfil/curriculo?para=talentos"}
          className="text-label text-terra-text underline underline-offset-2 hover:text-ink"
        >
          {naAba ? "Editar meu currículo" : "Cadastrar meu currículo"}
        </Link>
      </p>
    );
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-line-strong bg-surface-200 px-3 py-3 shadow-card sm:px-4">
      <FileUser aria-hidden className="size-5 shrink-0 text-terra-text" />
      {naAba ? (
        <p className="min-w-0 grow basis-56 text-body-sm">
          <span className="text-label">Você aparece aqui.</span> Quem atualizou o currículo há menos tempo vem primeiro:
          mantenha o seu em dia.
        </p>
      ) : (
        <p className="min-w-0 grow basis-56 text-body-sm">
          <span className="text-label">Procura trabalho?</span> Cadastre seu currículo e apareça aqui para as empresas
          da região. Telefone e e-mail ficam escondidos até o match.
        </p>
      )}
      <BotaoLink href={naAba ? "/perfil/curriculo" : "/perfil/curriculo?para=talentos"} tamanho="sm">
        {naAba ? "Editar meu currículo" : "Cadastrar meu currículo"}
      </BotaoLink>
    </div>
  );
}

function EsqueletoTalentos() {
  return (
    <div aria-busy="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <Esqueleto key={i} className="h-48 w-full rounded-lg" />
      ))}
    </div>
  );
}
