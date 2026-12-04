import {
  ArrowLeft,
  Briefcase,
  Clock,
  FileText,
  GraduationCap,
  Inbox,
  Plus,
  Search,
  Store,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { forcaDoCurriculo } from "@/lib/curriculo-forca";
import { listarMeusAnuncios, obterMeuCurriculo, obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { nomeDoTempo } from "@/lib/deslocamento";
import { listaDeQuemEspera } from "@/lib/espera";
import { filtrosMudados, hrefFiltros, SEM_FILTROS } from "@/lib/filtros";
import { plural, primeiro, tempoRelativo } from "@/lib/formato";
import { numeroDaAba, quandoFoi, saudacao } from "@/lib/linha-do-tempo";
import { avisoDaVez, conviteDoRecado } from "@/lib/servidor/aviso-da-vez";
import { chaveDaLinha, dadosDaLinha } from "@/lib/servidor/linha";
import { perfilDeUso } from "@/lib/servidor/perfil-de-uso";
import { BarraBusca, FiltrosLista } from "../../explorar/barra-busca";
import { FotoDaConta } from "../foto-da-conta";
import { AbasDaLinha, OrdemDaLinha } from "./abas-da-linha";
import { NovidadesDasAbas } from "./novidades-das-abas";
import { RaioDaLinha } from "./raio-da-linha";
import { FaixaDeQuemContrata } from "./faixa-de-quem-contrata";
import { BotaoPostar, BuscaERecado } from "./busca-e-recado";
import { quemEsperaAConta, quemEsperaAEmpresa } from "@/lib/servidor/quem-espera";
import { cidadeDaVisita } from "@/lib/servidor/cidade";
import { meuPdfNaoSalvo } from "@/lib/servidor/curriculo-pendente";
import { Aviso } from "../../ui/basicos";
import { ehNovidade } from "@/lib/novidade";

type Parametros = Promise<Record<string, string | string[] | undefined>>;

/** `noCartao`: no computador o cartão da esquerda já tem esse atalho (o botão some de lá) */
type Acao = { texto: string; href: string; icone: LucideIcon; noCartao?: boolean };

/** A ação que mais pede a conta agora, pelo uso: quem contrata, quem presta serviço, quem procura. */
async function proximaAcao(): Promise<Acao | null> {
  const uso = await perfilDeUso();
  if (uso === "contratar") {
    // quem espera a resposta ou o retorno: o número do menu Candidatos, e a lista dessas pessoas
    const esperam = (await quemEsperaAConta().catch(() => null))?.length ?? 0;
    return esperam
      ? {
          texto: `Responder ${plural(esperam, "candidato", "candidatos")}`,
          href: listaDeQuemEspera(),
          icone: Inbox,
        }
      : { texto: "Publicar vaga", href: "/publicar", icone: Plus };
  }
  if (uso === "servicos") {
    const anuncios = await listarMeusAnuncios().catch(() => []);
    const servicos = anuncios.filter((a) => a.tipo === "servico");
    if (!servicos.length) return { texto: "Montar a vitrine", href: "/painel/servicos", icone: Store, noCartao: true };
    const pedidos = servicos.reduce((t, a) => t + (a.curtidas_novas ?? 0), 0);
    return pedidos
      ? {
          texto: `Responder ${plural(pedidos, "pedido", "pedidos")}`,
          href: "/painel/anuncios?tipo=servico",
          icone: Inbox,
          noCartao: true,
        }
      : null;
  }
  const curriculo = await obterMeuCurriculo().catch(() => null);
  const { pontos } = forcaDoCurriculo(curriculo);
  if (pontos >= 100) return null;
  return {
    texto: curriculo ? `Completar o currículo · ${pontos}%` : "Montar o currículo",
    href: "/perfil/curriculo",
    icone: FileText,
    noCartao: true,
  };
}

/** A busca no celular e no tablet (no computador, ela fica no cabeçalho). */
function CampoDaBusca({ valor = "", className }: { valor?: string; className?: string }) {
  return (
    <form action="/" role="search" className={className}>
      <label className="flex h-12 items-center gap-2.5 rounded-pill border border-line bg-surface-200 px-4 text-ink focus-within:outline-2 focus-within:outline-focus">
        <Search aria-hidden className="size-5 shrink-0 text-terra-text" />
        <span className="sr-only">Buscar vagas e serviços</span>
        <input
          type="search"
          name="q"
          enterKeyHint="search"
          placeholder="Garçom, diarista, auxiliar…"
          maxLength={80}
          defaultValue={valor}
          className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-muted"
        />
      </label>
    </form>
  );
}

/**
 * O topo da home de quem entrou (no meio, ao lado do cartão da conta): a saudação com as novidades
 * desde a última visita e a ação que mais pede a conta; o campo do recado, numa linha só (abre ao
 * tocar); as abas da linha do tempo e os filtros. No celular, sem o cartão, a foto (que troca ali
 * mesmo) vai ao lado da saudação.
 */
export async function TopoDaConta({ searchParams, soOlhar = false }: { searchParams: Parametros; soOlhar?: boolean }) {
  const sp = await searchParams;
  // busca por palavra ("mecânico"): a página vira a dos resultados, com o título na lista; a saudação,
  // o recado e as abas da linha do tempo saem. Fica só o campo da busca no celular, já com a palavra.
  const q = primeiro(sp.q)?.trim().slice(0, 80);
  if (q) return <CampoDaBusca valor={q} className="mb-4 lg:hidden" />;
  // as listas ("Para você", "Mais perto", "Novas"): a lista tem a barra dela (os atalhos e o Filtros);
  // aqui, só a volta para a linha do tempo (e a busca, no celular)
  if (primeiro(sp.ordem) && primeiro(sp.ordem) !== "relevantes" && primeiro(sp.ordem) !== "ultimas") {
    return (
      <div className="mb-3 flex flex-col gap-3">
        <CampoDaBusca className="lg:hidden" />
        <Link
          href="/"
          className="inline-flex min-h-9 items-center gap-1.5 self-start text-label text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Linha do tempo
        </Link>
      </div>
    );
  }
  // "Informe seu CEP" (?casa=1): os filtros já abrem com o "Onde você mora?"
  const casa = primeiro(sp.casa) === "1";
  const [d, perfil, proxima, usuario, visita, convite, pdfNaoSalvo, faixaDeQuemContrata, uso] = await Promise.all([
    dadosDaLinha(chaveDaLinha(sp)),
    obterMeuPerfil(),
    // só olhando (empresa vendo como pessoa), nada a fazer pela conta
    soOlhar ? Promise.resolve(null) : proximaAcao(),
    obterUsuario(),
    cidadeDaVisita(),
    // um aviso por vez (aviso-da-vez.ts): o convite do primeiro post só quando é a vez dele
    soOlhar
      ? Promise.resolve(null)
      : avisoDaVez(chaveDaLinha(sp)).then((vez) => (vez === "recado" ? conviteDoRecado() : null)).catch(() => null),
    // mandou o PDF do currículo e ele não foi salvo: o aviso fica aqui até salvar
    soOlhar ? Promise.resolve(null) : meuPdfNaoSalvo(),
    // a faixa de quem tem vaga no ar, junto com o resto do topo (17/11/2026): num Suspense próprio, ela chegava depois
    // e empurrava as abas e a linha para baixo
    soOlhar ? Promise.resolve(null) : FaixaDeQuemContrata().catch(() => null),
    soOlhar ? Promise.resolve(null) : perfilDeUso().catch(() => null),
  ]);
  // os cursos grátis no alto do celular só quando nenhum outro aviso tem a vez
  const cursosNaVez = !soOlhar && (await avisoDaVez(chaveDaLinha(sp)).catch(() => "cursos")) === "cursos";
  // a empresa com vaga no ar (04/12/2026, Marcelo: o Início "carregado demais"): na saudação, as vagas no ar e quem
  // espera (o mesmo número do menu Candidatos, do "Para fazer" e de "Suas vagas"; tocar abre a lista dessas pessoas);
  // sem o botão ao lado (o "Publicar vaga" já está no cabeçalho e na barra de baixo), e o post abre pelo "Postar"
  const espera = d.empresa ? await quemEsperaAEmpresa().catch(() => null) : null;
  const mesa = Boolean(espera && espera.noAr > 0);
  // embaixo da saudação, em pílulas que levam a cada lista (04/12/2026, Marcelo: o alto "está pobre"): as vagas no ar
  // e, em terra, quem espera você
  const pilula =
    "inline-flex min-h-8 items-center gap-1.5 rounded-pill px-3 text-[13px] leading-[18px] font-semibold transition-colors";
  const resumo =
    espera && mesa ? (
      <span className="flex flex-wrap gap-1.5">
        <Link
          href="/painel/anuncios?tipo=vaga"
          className={`${pilula} border border-line bg-surface-200 text-ink hover:bg-surface-300`}
        >
          <Briefcase aria-hidden className="size-4 text-terra-text" />
          {plural(espera.noAr, "vaga no ar", "vagas no ar")}
        </Link>
        {espera.esperam > 0 && (
          <Link href={listaDeQuemEspera()} className={`${pilula} bg-terra-soft text-terra-text hover:brightness-[0.97]`}>
            <Clock aria-hidden className="size-4" />
            {plural(espera.esperam, "pessoa espera", "pessoas esperam")} você
          </Link>
        )}
      </span>
    ) : null;
  const acao: Acao | null = mesa
    ? null
    : pdfNaoSalvo && proxima?.href === "/perfil/curriculo"
      ? { ...proxima, texto: "Terminar o currículo" }
      : proxima;
  const empresa = Boolean(perfil && perfil.tipo !== "pessoa");
  // pessoa: o primeiro nome; empresa, comércio e agência: o nome inteiro
  const nome = (empresa ? perfil?.nome : perfil?.nome?.split(" ")[0])?.trim() ?? "";
  // "N novidades desde…" só quando a pessoa volta depois de mais de 30 min fora (a 1ª abertura da visita)
  const frase =
    d.marca === null || !d.visitaNova
      ? null
      : d.novas.tudo > 0
        ? `${d.novas.tudo === 1 ? "1 novidade" : `${d.novas.tudo > 99 ? "99+" : d.novas.tudo} novidades`} desde ${quandoFoi(d.marca, d.agora)}`
        : `Nada novo desde ${quandoFoi(d.marca, d.agora)}`;
  // os links das abas e dos filtros levam a ordem da linha (Relevantes ou Recentes): ela continua a mesma
  const base = { ...d.filtrosDaBusca, ordem: d.relevantes ? ("relevantes" as const) : ("ultimas" as const) };
  // a ordem fica à vista, fora dos Filtros: não conta como filtro mudado
  const mudados = filtrosMudados(d.filtrosDaBusca, true);
  const textoDoRaio = d.filtros.tempo ? nomeDoTempo(d.filtros.tempo).toLowerCase() : `até ${d.filtros.raio} km`;
  const Icone = acao?.icone;
  const hrefsDasAbas = {
    tudo: hrefFiltros(base, { tipo: null, tudo: true, regime: base.regime, turno: null }),
    vaga: hrefFiltros(base, { tipo: "vaga", tudo: false }),
    servico: hrefFiltros(base, { tipo: "servico", tudo: false, regime: null, turno: null }),
    // a aba dos recados não é um tipo de anúncio: o mesmo endereço de Tudo, com tipo=recado
    recado: hrefFiltros(base, { tipo: null, tudo: true, regime: null, turno: null }).replace("tipo=tudo", "tipo=recado"),
  };

  // sem um invólucro: as abas ficam presas no alto ao rolar a página toda (o "sticky" vale dentro do pai)
  return (
    <>
      <section aria-label="Sua conta" className="flex flex-col gap-3.5 sm:gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {soOlhar ? (
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="font-display text-[18px] leading-6 font-bold text-ink sm:text-[20px]">
                Como quem procura trabalho vê o Publike
              </h2>
              <p className="text-body-sm text-ink-muted sm:text-body">
                As vagas, os serviços e os posts de quem está perto. Só olhar.
              </p>
            </div>
          ) : (
            // a saudação; na empresa com vaga no ar, maior e com as pílulas embaixo (no celular, na largura toda, sob a
            // foto)
            <div className="flex min-w-0 flex-col gap-2.5">
              <div className="flex min-w-0 items-center gap-3">
                {usuario && (
                  <span className="shrink-0 lg:hidden">
                    <FotoDaConta
                      nome={perfil?.nome ?? "?"}
                      foto={perfil?.foto ?? null}
                      empresa={empresa}
                      pessoaId={usuario.pessoaId}
                      podeTrocar={usuario.id === usuario.pessoaId}
                      tamanho={44}
                      className="shrink-0"
                    />
                  </span>
                )}
                {resumo ? (
                  <p className="min-w-0 font-display text-[22px] leading-7 font-bold tracking-[-0.3px] text-ink sm:text-[26px] sm:leading-8">
                    {saudacao(d.agora)}
                    {nome ? `, ${nome}` : ""}
                  </p>
                ) : (
                  <p className="min-w-0 text-body-sm text-ink-muted sm:text-body">
                    <span className="font-display text-[18px] leading-6 font-bold text-ink sm:text-[20px]">
                      {saudacao(d.agora)}
                      {nome ? `, ${nome}` : ""}.
                    </span>{" "}
                    {frase}
                  </p>
                )}
              </div>
              {resumo}
            </div>
          )}
          {mesa && <BotaoPostar className="hidden lg:inline-flex" />}
          {acao && Icone && (
            <Link
              href={acao.href}
              className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-terra px-4 text-label text-on-terra transition-colors hover:bg-terra-hover ${
                acao.noCartao ? "lg:hidden" : ""
              }`}
            >
              <Icone aria-hidden className="size-[18px]" />
              {acao.texto}
            </Link>
          )}
        </div>
        {/* quem tem vaga no ar: o "Para fazer" logo embaixo da saudação, antes do campo do post e das vagas dos outros
            (04/12/2026, claude/plano-redesenho-para-o-publico.md, item 2); sem nada para fazer, a faixa curta */}
        {faixaDeQuemContrata && <div className="empty:hidden [&>*]:mt-0">{faixaDeQuemContrata}</div>}
        {/* os cursos grátis no celular (claude/plano-cursos-gratis.md; Marcelo: "não fica visível para o usuário
            quando ele acessa"); no computador, o atalho fica no cartão da conta */}
        {usuario && uso === "trabalho" && cursosNaVez && (
          <Link
            href="/cursos"
            className="inline-flex min-h-10 items-center gap-2 self-start rounded-pill border border-line-strong bg-surface-200 px-3.5 text-label transition-colors hover:bg-surface-300 lg:hidden"
          >
            <GraduationCap aria-hidden className="size-[18px] text-terra-text" />
            Cursos grátis com certificado
            {ehNovidade("2026-12-04") && (
              <span className="rounded-pill bg-terra-soft px-1.5 text-caption leading-5 text-terra-text">Novo</span>
            )}
          </Link>
        )}
        {pdfNaoSalvo && (
          <Aviso tipo="alerta" titulo="Seu currículo ainda não foi salvo">
            <p>
              O PDF que você mandou
              {pdfNaoSalvo.enviadoEm ? ` ${tempoRelativo(pdfNaoSalvo.enviadoEm, d.agora)}` : ""} está guardado. Falta
              conferir e tocar em “Salvar currículo” para as empresas verem.
            </p>
            <Link href="/perfil/curriculo" className="self-start text-label underline underline-offset-2">
              Terminar meu currículo
            </Link>
          </Aviso>
        )}
        {usuario && !soOlhar ? (
          // no celular e no tablet, a busca e o "Recado" numa linha (no computador, a busca fica no cabeçalho)
          <BuscaERecado
            busca={<CampoDaBusca />}
            mudados={mudados}
            convite={convite}
            soBotao={mesa}
            recado={{
              pessoaId: usuario.pessoaId,
              autorTipo: d.autorTipo,
              // no celular a foto já está ao lado da saudação
              avatar: (
                <span className="hidden shrink-0 lg:block">
                  <FotoDaConta
                    nome={perfil?.nome ?? "?"}
                    foto={perfil?.foto ?? null}
                    empresa={empresa}
                    pessoaId={usuario.pessoaId}
                    podeTrocar={usuario.id === usuario.pessoaId}
                    tamanho={40}
                    className="shrink-0"
                  />
                </span>
              ),
            }}
          />
        ) : (
          <BuscaERecado busca={<CampoDaBusca />} mudados={mudados} />
        )}
      </section>
      <div aria-hidden className="h-3 sm:h-4" />
      <AbasDaLinha
        aba={d.aba}
        // a empresa abre em Tudo, sem as vagas das outras empresas: elas ficam na aba à parte. E sem a aba Serviços
        // (04/12/2026, Marcelo: "remove apenas serviços")
        nomes={d.empresa ? { vaga: "Outras vagas" } : undefined}
        esconder={d.empresa ? ["servico"] : undefined}
        numeros={{
          // na empresa, Tudo não tem as vagas dos outros nem os serviços: conta o resto (posts, aceites)
          tudo: numeroDaAba(d.empresa ? d.novas.tudo - d.novas.vaga - d.novas.servico : d.novas.tudo),
          vaga: numeroDaAba(d.novas.vaga),
          // Serviços e Posts: o que chegou desde que a pessoa abriu a aba (o mesmo número do aviso embaixo das abas)
          servico: numeroDaAba(d.naoVistos ? d.naoVistos.servicos.quantos : d.novas.servico),
          recado: numeroDaAba(d.naoVistos ? d.naoVistos.posts.quantos : d.novas.recado),
        }}
        hrefs={hrefsDasAbas}
        // a empresa: sem a faixa das novidades (o número já está na aba) e com a ordem dentro dos Filtros
        novidades={
          mesa ? null : (
            <NovidadesDasAbas aba={d.aba} naoVistos={d.naoVistos} hrefs={hrefsDasAbas} semServicos={d.empresa} />
          )
        }
        mudados={mudados}
        abrirFiltros={casa}
        textoDoRaio={textoDoRaio}
        filtros={
          <div className="flex flex-col gap-4">
            {mesa && d.aba !== "recado" && (
              <OrdemDaLinha
                relevantes={d.relevantes}
                ultimas={hrefFiltros(base, { ordem: "ultimas" })}
                maisRelevantes={hrefFiltros(base, { ordem: "relevantes" })}
              />
            )}
            {/* de onde contam as distâncias: a casa (CEP) ou onde a pessoa está agora */}
            <div className="flex flex-col gap-1">
              <span className="text-caption font-semibold text-ink-muted">De onde contar a distância</span>
              <BarraBusca
                filtros={base}
                local={d.local}
                cidade={visita.cidade}
                abrirOndeMora={casa}
                className=""
                soLugar
              />
            </div>
            {/* cada filtro com o nome em cima, em grade: nada fica escondido numa faixa que rola de lado */}
            <FiltrosLista filtros={base} semOrdem comRotulos selo={d.comSelo >= 3 || Boolean(base.selo)} />
            {mudados > 0 && (
              <Link
                href={hrefFiltros(base, { ...SEM_FILTROS, ordem: base.ordem })}
                scroll={false}
                className="self-end text-label text-ink underline underline-offset-2 hover:text-terra-text"
              >
                Limpar filtros
              </Link>
            )}
          </div>
        }
        ordem={
          d.aba === "recado" || mesa ? null : (
            // a ordem e até onde a linha busca numa linha só (12/11/2026, pedido do Marcelo); com o "Mudar" aberto
            // (ou com mais longe), o raio desce para a linha de baixo
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <OrdemDaLinha
                relevantes={d.relevantes}
                ultimas={hrefFiltros(base, { ordem: "ultimas" })}
                maisRelevantes={hrefFiltros(base, { ordem: "relevantes" })}
              />
              <RaioDaLinha d={d} />
            </div>
          )
        }
      />
      <div aria-hidden className="h-4 sm:h-5" />
    </>
  );
}
