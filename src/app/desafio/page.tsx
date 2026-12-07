import { Award, BookOpen, Eye, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComoFunciona, OQueApareceNoCurriculo } from "@/components/desafio/pecas";
import { EsperaDoDesafio } from "@/components/desafio/espera";
import { MarcarDesafioVisto } from "@/components/desafio/no-menu";
import { SugerirAoDesafio } from "@/components/desafio/sugerir";
import { ToparDesafio } from "@/components/desafio/topar";
import { cartasDaSituacao, gabaritoDaSituacao } from "@/lib/desafio-cartas";
import { SeletorDeArea, TelaDaSituacao } from "@/components/desafio/situacao";
import { ContarVisitaDeTela } from "@/components/contar-visita-de-tela";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import {
  diaDaAbertura,
  estadoNaPrevia,
  funcaoDoDesafio,
  funcaoNaFrase,
  nomeDaReferencia,
  notaComVirgula,
  vagasNaFrase,
} from "@/lib/desafio";
import { plural, primeiro } from "@/lib/formato";
import { caminhoDaBusca } from "@/lib/paginas-busca";
import { IMAGEM_DO_SITE } from "@/lib/seo";
import {
  ligaDasCidades,
  meuAlbum,
  minhasCartas,
  minhaArea,
  minhasReferencias,
  proximoDesafio,
  situacoesDaPrevia,
  situacoesDaSemana,
  vagasPorArea,
} from "@/lib/servidor/desafio-dados";

const TITULO = "Desafio da semana";
const DESCRICAO =
  "Toda segunda, uma situação de trabalho em atendimento, cozinha, DP e fiscal, vendas, saúde, tecnologia, logística, produção, finanças e administrativo. Escolha as cartas, veja na hora se acertou e responda a carta extra para disputar a figurinha dourada no currículo.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: "/desafio" },
  openGraph: {
    images: [IMAGEM_DO_SITE],
    title: "Desafio Publike: a situação de trabalho da semana",
    description: DESCRICAO,
    url: "/desafio",
    type: "website",
  },
};

// Desafio Publike (claude/plano-desafio-resolve-ai.md). Uma situação por vez (06/12/2026, Marcelo: "aqui aparece uma
// por vez para o usuário?" e "a descrição, que de fato precisa ser lida, não está muito visível"): a da área da pessoa
// (pelo currículo) primeiro, com a situação para ler e o responder ali mesmo; as outras áreas num seletor (`?area=`).
// Em cima, o motivo antes do esforço (06/12/2026, Marcelo escolheu "Motivo antes" na proposta; a frase de 07/12/2026):
// muita gente quer a vaga e a empresa quer a pessoa certa, com as vagas abertas agora; e a situação começa num convite
// ("Topar o desafio", src/components/desafio/topar.tsx). Aberta a quem não entrou (o link do status); para responder,
// entra. A equipe vê a prévia (`?previa=1`, ou sozinha quando não tem desafio no ar).

type Parametros = Promise<Record<string, string | string[] | undefined>>;

export default function PaginaDesafio({ searchParams }: { searchParams: Parametros }) {
  return (
    <Container className="py-6 sm:py-10">
      <ContarVisitaDeTela tela="desafio" />
      {/* o Container tem largura máxima própria (max-w-6xl, que ganha de outra no className): a coluna fica aqui */}
      <div className="mx-auto flex max-w-4xl flex-col gap-8">
        <div className="flex flex-col gap-5">
          {/* 07/12/2026, Marcelo: "empresas contratam gente com habilidades, prove as suas [...] pretendentes tem muitos, e
              tem muitas vagas, as empresas querem as pessoas certas" (no cartão do Início e aqui). A mesma frase do cartão
              do Início; embaixo, as vagas abertas agora na praça de quem olha */}
          <header className="flex flex-col gap-3">
            <p className="text-label text-terra-text">Desafio Publike</p>
            <h1 className="max-w-4xl font-display text-[30px] leading-[1.08] font-extrabold tracking-[-0.02em] text-balance sm:text-[52px] sm:leading-[1.04]">
              {/* no computador, uma frase por linha */}
              <span className="sm:block">Muita gente quer a vaga.</span>{" "}
              <span className="sm:block">Mostre que a pessoa certa é você.</span>
            </h1>
            <Suspense fallback={<PorQue />}>
              <PorQueAgora />
            </Suspense>
          </header>
          <Suspense fallback={<Esqueleto className="h-96" />}>
            <Semana searchParams={searchParams} />
          </Suspense>
        </div>
        <section aria-labelledby="como-funciona" className="flex flex-col gap-3">
          <h2 id="como-funciona" className="text-h3">
            Como funciona
          </h2>
          <ComoFunciona />
        </section>
        <section aria-labelledby="no-curriculo" className="flex flex-col gap-3">
          <h2 id="no-curriculo" className="text-h3">
            O que aparece no currículo
          </h2>
          <OQueApareceNoCurriculo />
        </section>
        <Suspense fallback={null}>
          <Sugerir />
        </Suspense>
        <Suspense fallback={null}>
          <Liga />
        </Suspense>
      </div>
    </Container>
  );
}

async function Semana({ searchParams }: { searchParams: Parametros }) {
  const sp = await searchParams;
  const areaPedida = primeiro(sp.area);
  const pediuPrevia = primeiro(sp.previa) === "1";
  // veio do "Responder" do Início (ou entrou para responder): a situação já abre, sem o convite
  const topar = primeiro(sp.topar) === "1";
  const [situacoes, usuario] = await Promise.all([situacoesDaSemana(), obterUsuario()]);
  const [perfil, album, referencias, area, previa, jogadas] = usuario
    ? await Promise.all([
        obterMeuPerfil(),
        meuAlbum(),
        minhasReferencias(),
        minhaArea(),
        situacoesDaPrevia(),
        minhasCartas(),
      ])
    : [null, null, [], null, [], null];
  const semana = situacoes ?? [];
  // a equipe: a prévia quando pede ou quando não tem desafio no ar
  const naPrevia = previa.length > 0 && (pediuPrevia || semana.length === 0);
  const lista = naPrevia ? previa : semana;

  // a semana no ar (o selo do menu some quando a pessoa abre o desafio)
  const noAr = semana[0]?.aberto ? semana[0].semana : null;

  if (!lista.length) {
    // sem desafio no ar: o convite para esperar, com o dia e a hora do próximo (se já tem situação aprovada)
    const proximo = await proximoDesafio();
    return (
      <>
        <MarcarDesafioVisto semana={null} />
        {proximo ? (
          <EsperaDoDesafio
            abreEm={proximo.abreEm}
            areas={proximo.areas}
            visitante={!usuario}
            pessoa={perfil?.tipo === "pessoa"}
          />
        ) : (
          <section className="mt-3 flex flex-col items-center gap-3 rounded-lg bg-surface-200 p-8 text-center shadow-card">
            <h2 className="text-h2">O próximo desafio está chegando</h2>
            <p className="text-body text-ink-muted">
              Toda semana sai uma situação nova, sempre às 12h de segunda. Enquanto isso, deixe o seu currículo pronto.
            </p>
            <BotaoLink href="/perfil/curriculo" variante="primario">
              Ver meu currículo
            </BotaoLink>
          </section>
        )}
      </>
    );
  }

  const respondidas = new Map((album ?? []).map((a) => [a.situacao_id, a]));
  // as cartas que já estão no álbum (jogadas em outro aparelho também contam)
  const acertosNoAlbum = new Map((jogadas ?? []).map((j) => [j.situacao_id, j.acertos]));
  // a da área pedida; senão a da área da pessoa; senão a primeira que falta responder; senão a primeira
  const ativa =
    lista.find((s) => s.funcao === areaPedida) ??
    lista.find((s) => s.funcao === area) ??
    lista.find((s) => !respondidas.has(s.id)) ??
    lista[0];
  const link = (funcao: string) =>
    `/desafio?${new URLSearchParams({ ...(naPrevia && pediuPrevia ? { previa: "1" } : {}), area: funcao })}`;
  const empresa = Boolean(perfil && perfil.tipo !== "pessoa");
  const douradas = (album ?? []).filter((a) => a.dourada).length;
  const fim = semana[0] ? new Date(semana[0].fim) : null;
  const aberto = naPrevia || Boolean(semana[0]?.aberto);
  const prazo =
    !naPrevia && semana[0]?.aberto && fim
      ? `Respostas até domingo, ${fim.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })}, às 18h`
      : null;
  // com a semana fechada (domingo, 18h, até segunda, 12h): quando sai o próximo
  const proximoFechada = !naPrevia && !aberto ? await proximoDesafio() : null;
  // o motivo antes do esforço: as vagas da área abertas agora na praça de quem olha (quem contrata não vê)
  const vagas = empresa ? null : await vagasPorArea(perfil?.cidade);
  const nVagas = vagas?.porArea[ativa.funcao] ?? 0;
  // o convite ("Topar o desafio") para quem ainda não respondeu esta, com a semana aberta
  // com cartas, o convite abre o jogo em tela cheia, em passos (07/12/2026, Marcelo: "clicar em alguma coisa assim,
  // iniciar [...] na mesma tela, sem scroll")
  const comCartas = Boolean(cartasDaSituacao(ativa.id));
  const convidar = aberto && !empresa && (naPrevia || comCartas || !respondidas.has(ativa.id));
  const aqui = link(ativa.funcao);
  const tela = naPrevia ? (
    <TelaDaSituacao
      s={ativa}
      aqui={`${aqui}&topar=1`}
      sair={null}
      titulo="h2"
      previa={estadoNaPrevia(previa.find((p) => p.id === ativa.id) ?? { estado: "sugerida", semana: null })}
    />
  ) : (
    <TelaDaSituacao s={ativa} aqui={`${aqui}&topar=1`} sair={null} titulo="h2" />
  );

  // o porquê: as vagas da área abertas agora e a dourada que as empresas veem
  const porque = (onde: string) =>
    vagas && (
      <ul className={`${onde} flex-col gap-2.5 rounded-lg bg-surface-200 px-4 py-3 text-body-sm shadow-card sm:text-body`}>
        {nVagas > 0 && (
          <li className="flex items-center gap-3">
            <span className="w-8 shrink-0 text-center font-display text-h3 text-cerrado-text tabular-nums">{nVagas}</span>
            <span>
              {nVagas === 1 ? "vaga" : "vagas"} de {funcaoNaFrase(ativa.funcao)} {nVagas === 1 ? "aberta" : "abertas"} em{" "}
              {vagas.praca}.{" "}
              <Link href={caminhoDaBusca("vaga", vagas.cidade)} className="text-terra-text underline underline-offset-2">
                Ver as vagas
              </Link>
            </span>
          </li>
        )}
        <li className="flex items-center gap-3">
          <span className="flex w-8 shrink-0 justify-center">
            <Star aria-hidden className="size-5 fill-ipe text-ipe" />
          </span>
          <span>Os melhores da semana ganham a figurinha dourada, que as empresas veem no seu currículo.</span>
        </li>
      </ul>
    );

  return (
    <div className="flex flex-col gap-4">
      <MarcarDesafioVisto semana={noAr} />
      {/* na prévia, a volta ao desafio no ar; com a semana fechada, quando fechou (aberta, o prazo fica no convite) */}
      {(naPrevia || !aberto) && (
        <p className="text-body-sm text-ink-muted">
          {naPrevia ? (
            semana.length ? (
              <Link href="/desafio" className="underline underline-offset-2 hover:text-ink">
                Voltar ao desafio no ar
              </Link>
            ) : (
              "Nenhum desafio no ar agora."
            )
          ) : (
            // só entre domingo, 18h, e segunda, 12h (quando a semana vira): o resultado já saiu ou está saindo
            `As respostas fecharam no domingo, às 18h.${proximoFechada ? ` O próximo sai ${diaDaAbertura(proximoFechada.abreEm)}, às 12h.` : ""}`
          )}
        </p>
      )}

      <SeletorDeArea
        areas={lista.map((s) => ({
          funcao: s.funcao,
          href: link(s.funcao),
          ativa: s.id === ativa.id,
          nota: naPrevia ? null : (respondidas.get(s.id)?.nota ?? null),
          id: s.id,
          gabarito: naPrevia ? null : gabaritoDaSituacao(s.id),
          acertos: naPrevia ? null : (acertosNoAlbum.get(s.id) ?? null),
          minha: s.funcao === area,
          vagas: vagas?.porArea[s.funcao] ?? 0,
        }))}
      />

      {/* no computador, antes do convite; no celular, logo depois dele, para o "Topar o desafio" caber na primeira tela.
          Com cartas, sempre depois: o jogo vem primeiro */}
      {!comCartas && porque("hidden sm:flex")}

      {convidar ? (
        <ToparDesafio
          key={ativa.id}
          situacaoId={ativa.id}
          cartaz={ativa.cartaz}
          titulo={ativa.titulo}
          area={funcaoDoDesafio(ativa.funcao).nome}
          prazo={prazo}
          respostas={"respostas" in ativa ? Number(ativa.respostas ?? 0) : 0}
          abrir={topar}
          telaCheia={comCartas}
          gabarito={naPrevia ? null : gabaritoDaSituacao(ativa.id)}
          acertosNoAlbum={naPrevia ? null : (acertosNoAlbum.get(ativa.id) ?? null)}
          nota={naPrevia ? null : (respondidas.get(ativa.id)?.nota ?? null)}
        >
          {tela}
        </ToparDesafio>
      ) : (
        tela
      )}
      {comCartas ? porque("flex") : porque("flex sm:hidden")}

      {!naPrevia && !empresa && referencias.length > 0 && (
        <p className="flex items-start gap-2 rounded-md bg-surface-200 p-4 text-body-sm shadow-card">
          <Award aria-hidden className="mt-0.5 size-5 shrink-0 text-terra-text" />
          <span>
            <span className="font-semibold">Você é {referencias.map((r) => nomeDaReferencia(r.funcao)).join(" e ")}.</span>{" "}
            Pelo seu currículo, você tem 2 anos ou mais na função. No &quot;Quem você contrataria?&quot;, seu voto vale o
            dobro e você pode deixar dicas para quem está começando.
          </span>
        </p>
      )}

      {(usuario && !empresa) || (previa.length > 0 && !naPrevia) ? (
        <div className="flex flex-wrap gap-2">
          {usuario && !empresa && (
            <BotaoLink href="/desafio/album" variante="secundario">
              <BookOpen aria-hidden className="size-4" />
              Meu álbum{album?.length ? ` (${album.length})` : ""}
            </BotaoLink>
          )}
          {douradas > 0 && (
            <BotaoLink href="/desafio/resultado" variante="fantasma">
              <Star aria-hidden className="size-4" />
              {plural(douradas, "dourada", "douradas")}
            </BotaoLink>
          )}
          {previa.length > 0 && !naPrevia && (
            <BotaoLink href="/desafio?previa=1" variante="fantasma">
              <Eye aria-hidden className="size-4" />
              Prévia da equipe
            </BotaoLink>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** O porquê, embaixo do título: as vagas abertas agora (sem o número, enquanto carrega ou para quem contrata). */
function PorQue({ quantas, praca }: { quantas?: string | null; praca?: string }) {
  return (
    <p className="max-w-2xl text-body text-ink-muted sm:text-body-lg">
      {quantas ? (
        <>
          <strong className="font-semibold text-ink">
            {quantas.charAt(0).toUpperCase() + quantas.slice(1)} abertas em {praca}
          </strong>{" "}
          agora, e muita gente querendo cada uma.
        </>
      ) : (
        "Toda vaga tem muita gente querendo."
      )}{" "}
      As empresas escolhem quem sabe resolver.{" "}
      <span className="hidden sm:inline">
        Toda semana, uma situação real da sua área: escolha as cartas, veja na hora se acertou e leve a nota para o
        currículo.
      </span>
    </p>
  );
}

async function PorQueAgora() {
  const perfil = (await obterUsuario()) ? await obterMeuPerfil() : null;
  // quem contrata não vê as vagas (como no porquê da situação, mais abaixo)
  if (perfil && perfil.tipo !== "pessoa") return <PorQue />;
  const vagas = await vagasPorArea(perfil?.cidade).catch(() => null);
  return <PorQue quantas={vagasNaFrase(vagas)} praca={vagas?.praca} />;
}

/** Sugerir áreas e situações (quem não entrou vê o convite para entrar). */
async function Sugerir() {
  return <SugerirAoDesafio logado={Boolean(await obterUsuario())} aqui="/desafio" />;
}

/** A liga das cidades: a média de cada cidade na semana (só com 3 respostas ou mais: ninguém aparece sozinho). */
async function Liga() {
  const liga = await ligaDasCidades();
  if (!liga.length) return null;
  const semana = liga[0].semana;
  const daSemana = liga.filter((c) => c.semana === semana).slice(0, 8);
  const fechada = daSemana[0].fechada;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-h2">A liga das cidades</h2>
        <p className="text-body-sm text-ink-muted">{fechada ? "Resultado da semana" : "Nesta semana, até agora"}</p>
      </div>
      <ol className="flex flex-col divide-y divide-line rounded-lg bg-surface-200 shadow-card">
        {daSemana.map((c, i) => (
          <li key={c.cidade} className="flex items-center gap-3 px-4 py-3">
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-pill font-display text-label ${
                i === 0 ? "bg-ipe text-on-ipe" : "bg-surface-300"
              }`}
            >
              {i + 1}
            </span>
            {/* no celular, as contas embaixo do nome (na mesma linha, o nome da cidade virava "Goiân…") */}
            <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
              <span className="truncate text-label">{c.cidade}</span>
              <span className="text-body-sm text-ink-muted tabular-nums">
                {plural(c.respostas, "resposta", "respostas")}
                {c.douradas ? ` · ${plural(c.douradas, "dourada", "douradas")}` : ""}
              </span>
            </span>
            <span className="w-12 text-right text-label tabular-nums">{notaComVirgula(c.media)}</span>
          </li>
        ))}
      </ol>
      <p className="text-body-sm text-ink-muted">A média das notas de cada cidade. Entram as cidades com 3 respostas ou mais.</p>
    </section>
  );
}
