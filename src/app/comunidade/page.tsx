import { Award, Hourglass, MessageCircleQuestion, MessagesSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import {
  AtalhosDaArea,
  CartaoDaPergunta,
  EtiquetaDaPergunta,
  FiltroDeAreas,
  VirarReferencia,
} from "@/components/comunidade/pecas";
import { ContarVisitaDeTela } from "@/components/contar-visita-de-tela";
import { MarcarComunidadeVista, MarcarDesafioVisto } from "@/components/desafio/no-menu";
import { Container, Esqueleto, Vazio } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { AREA_GERAL, ehAreaDaComunidade } from "@/lib/comunidade";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { funcaoNaFrase, nomeDaReferencia, type SituacaoDaSemana } from "@/lib/desafio";
import { primeiro } from "@/lib/formato";
import { ONDE_FUNCIONA, PRACA_PADRAO, pracaDaCidade } from "@/lib/pracas";
import { IMAGEM_DO_SITE } from "@/lib/seo";
import { minhasPerguntas, paraResponder, perguntasRespondidas } from "@/lib/servidor/comunidade-dados";
import { meuAlbum, minhasAreas, minhasReferencias, situacoesDaSemana } from "@/lib/servidor/desafio-dados";

// A comunidade do Publike (claude/plano-comunidade.md; 14/12/2026, Marcelo: "crie a comunidade dentro do Publike" e,
// vendo as telas, "Parece legal"). A aba do meio da barra de quem procura trabalho, no lugar do Desafio, que fica aqui
// dentro (o cartão amarelo). Perguntas de trabalho respondidas pelas Referências da área e pela equipe; as áreas do
// Desafio como filtro (`?area=`); os atalhos da área (vagas, quanto paga, cursos). Aberta a quem não entrou.

// o título curto (o "Voltar para..." das outras telas usa ele); o das redes diz mais
const TITULO = "Comunidade: dúvidas de trabalho";
const TITULO_NAS_REDES = "Comunidade Publike: dúvidas de trabalho respondidas por quem é da área";
const DESCRICAO =
  `Perguntas de trabalho em ${ONDE_FUNCIONA}, respondidas por quem tem 2 anos ou mais na área e pela equipe do ` +
  "Publike: direitos, entrevista, escala, golpe, primeiro emprego e o dia a dia de cada função.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: "/comunidade" },
  openGraph: {
    images: [IMAGEM_DO_SITE],
    title: TITULO_NAS_REDES,
    description: DESCRICAO,
    url: "/comunidade",
    type: "website",
  },
};

type Parametros = Promise<Record<string, string | string[] | undefined>>;

/** "cozinha", "DP e fiscal"; a geral, "qualquer área". */
const areaNaFrase = (a: string) => (a === AREA_GERAL ? "qualquer área" : funcaoNaFrase(a));

export default function PaginaComunidade({ searchParams }: { searchParams: Parametros }) {
  return (
    <Container className="py-5 sm:py-10">
      <ContarVisitaDeTela tela="comunidade" />
      <MarcarComunidadeVista />
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <header className="flex flex-col gap-1.5">
          <h1 className="font-display text-[34px] leading-10 font-bold tracking-[-0.02em] sm:text-h1">Comunidade</h1>
          <p className="text-body text-ink-muted">
            Dúvidas de trabalho em {ONDE_FUNCIONA}, respondidas por quem é da área.
          </p>
        </header>
        <Suspense fallback={<Carregando />}>
          <Conteudo searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}

function Carregando() {
  return (
    <div className="flex flex-col gap-4">
      <Esqueleto className="h-40 rounded-lg" />
      <Esqueleto className="h-9 w-2/3" />
      <Esqueleto className="h-28 rounded-lg" />
      <Esqueleto className="h-28 rounded-lg" />
    </div>
  );
}

async function Conteudo({ searchParams }: { searchParams: Parametros }) {
  const sp = await searchParams;
  const pedida = primeiro(sp.area);
  const filtro = pedida && ehAreaDaComunidade(pedida) && pedida !== AREA_GERAL ? pedida : null;
  const usuario = await obterUsuario();
  const [perfil, areas, minhas, responder, referencias, situacoes, respondidas] = await Promise.all([
    usuario ? obterMeuPerfil() : null,
    usuario ? minhasAreas() : [],
    minhasPerguntas(),
    paraResponder(),
    usuario ? minhasReferencias() : [],
    situacoesDaSemana(),
    perguntasRespondidas(filtro, 40),
  ]);
  const empresa = Boolean(perfil && perfil.tipo !== "pessoa");
  const cidade = (pracaDaCidade(perfil?.cidade) ?? PRACA_PADRAO).cidade;
  // a área dos atalhos: a do filtro; senão, a do currículo
  const areaDosAtalhos = filtro ?? areas[0] ?? null;
  const link = (a: string | null) => (a ? `/comunidade?area=${a}` : "/comunidade");
  const perguntar = `/comunidade/perguntar${filtro ? `?area=${filtro}` : ""}`;
  const noAr = situacoes?.find((s) => s.aberto)?.semana ?? null;
  // as perguntas de quem olha que ainda esperam (as respondidas já chegaram pelo aviso e estão na lista)
  const esperando = minhas.filter((p) => p.respostas === 0 && p.estado !== "removida").slice(0, 3);
  // para responder: a Referência vê as da área dela, as sem resposta primeiro; a equipe, só as sem resposta
  const paraVoce = (referencias.length ? responder : responder.filter((p) => p.respostas === 0)).slice(0, 5);

  return (
    <>
      <MarcarDesafioVisto semana={noAr} />
      {!empresa && <DesafioDaSemana situacoes={situacoes ?? []} area={filtro} minhas={areas} logado={!!usuario} />}

      {esperando.length > 0 && (
        <section aria-labelledby="suas-perguntas" className="flex flex-col gap-2">
          <h2 id="suas-perguntas" className="text-label text-ink-muted">
            {esperando.length === 1 ? "Sua pergunta" : "Suas perguntas"}
          </h2>
          <ul className="flex flex-col gap-2">
            {esperando.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/comunidade/${p.id}`}
                  className="flex items-start gap-3 rounded-md border border-line bg-surface-200 p-3.5 transition-colors hover:border-line-strong"
                >
                  <Hourglass aria-hidden className="mt-0.5 size-5 shrink-0 text-terra-text" />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-label">{p.texto}</span>
                    <span className="text-body-sm text-ink-muted">
                      {p.estado === "no_ar"
                        ? `Esperando resposta de quem é de ${areaNaFrase(p.area)}.`
                        : "A equipe está conferindo antes de ela ir para quem responde."}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {paraVoce.length > 0 && (
        <section aria-labelledby="para-responder" className="flex flex-col gap-3 rounded-lg bg-surface-200 p-4 shadow-card">
          <div className="flex items-start gap-2.5">
            <Award aria-hidden className="mt-0.5 size-5 shrink-0 text-cerrado-text" />
            <div className="flex flex-col gap-0.5">
              <h2 id="para-responder" className="text-h3">
                Perguntas para você responder
              </h2>
              <p className="text-body-sm text-ink-muted">
                {referencias.length
                  ? `Você é ${referencias.map((r) => nomeDaReferencia(r.funcao)).join(" e ")}. `
                  : "Você é da equipe. "}
                Quem está começando conta com a sua experiência.
              </p>
            </div>
          </div>
          <ul className="flex flex-col divide-y divide-line">
            {paraVoce.map((p) => (
              <li key={p.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                <EtiquetaDaPergunta p={p} />
                <span className="text-label">{p.texto}</span>
                <Link
                  href={`/comunidade/${p.id}#responder`}
                  className="self-start text-label text-terra-text underline-offset-2 hover:underline"
                >
                  {p.respostas ? "Responder também" : "Responder"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FiltroDeAreas ativa={filtro} minhas={areas} link={link} />

      <section aria-labelledby="respondidas" className="flex flex-col gap-3">
        <h2 id="respondidas" className="font-display text-h2">
          {filtro ? `Perguntas de ${funcaoNaFrase(filtro)}` : "Perguntas respondidas"}
        </h2>
        {respondidas.length ? (
          <ul className="flex flex-col gap-3">
            {respondidas.map((p) => (
              <li key={p.id} className="grid">
                <CartaoDaPergunta p={p} />
              </li>
            ))}
          </ul>
        ) : (
          <Vazio
            icone={MessagesSquare}
            titulo={
              filtro
                ? `Ainda sem pergunta respondida de ${funcaoNaFrase(filtro)}`
                : "As primeiras perguntas estão chegando"
            }
            acao={
              <BotaoLink href={perguntar} variante="primario">
                Fazer a primeira pergunta
              </BotaoLink>
            }
          >
            Pergunte o que você quer saber do trabalho. Quem responde é quem tem 2 anos ou mais na área.
          </Vazio>
        )}
      </section>

      <AtalhosDaArea
        area={areaDosAtalhos ?? AREA_GERAL}
        cidade={cidade}
        titulo={areaDosAtalhos ? `Da sua área, ${funcaoNaFrase(areaDosAtalhos)}` : "Para quem procura trabalho"}
      />

      {respondidas.length > 0 && (
        <BotaoLink href={perguntar} variante="primario" className="w-full sm:w-auto sm:self-start">
          <MessageCircleQuestion aria-hidden />
          Fazer uma pergunta
        </BotaoLink>
      )}

      {!empresa && referencias.length === 0 && <VirarReferencia area={areaDosAtalhos} logado={!!usuario} />}
    </>
  );
}

/**
 * O Desafio da semana dentro da comunidade (o cartão amarelo do quadro): a situação da área do filtro, ou da pessoa,
 * ou a primeira. Sem semana no ar, o convite para treinar.
 */
async function DesafioDaSemana({
  situacoes,
  area,
  minhas,
  logado,
}: {
  situacoes: SituacaoDaSemana[];
  area: string | null;
  minhas: readonly string[];
  logado: boolean;
}) {
  const abertas = situacoes.filter((s) => s.aberto);
  const s =
    abertas.find((x) => x.funcao === area) ?? abertas.find((x) => minhas.includes(x.funcao)) ?? abertas[0] ?? null;
  if (!s) {
    return (
      <Link
        href={area ? `/desafio?area=${area}` : "/desafio"}
        className="flex flex-col gap-1 rounded-lg bg-ipe p-4 text-on-ipe transition-opacity hover:opacity-95"
      >
        <span className="text-label">Desafio Publike</span>
        <span className="text-body">Treine com situações reais da sua área e veja na hora se acertou.</span>
      </Link>
    );
  }
  const respondida = logado ? (await meuAlbum())?.some((a) => a.situacao_id === s.id) : false;
  return (
    <section aria-labelledby="desafio-da-semana" className="flex flex-col gap-1.5 rounded-lg bg-ipe p-4 text-on-ipe sm:p-5">
      <p className="text-label">Desafio da semana de {funcaoNaFrase(s.funcao)}</p>
      <h2 id="desafio-da-semana" className="font-display text-[28px] leading-8 font-extrabold tracking-[-0.02em] text-balance">
        {s.titulo}
      </h2>
      <p className="text-body">
        {s.cartas
          ? "Escolha as cartas e veja na hora se acertou. A nota vai para o currículo."
          : "Responda em poucos minutos. A nota sai na hora e vai para o currículo."}
      </p>
      <Link
        href={respondida ? `/desafio?area=${s.funcao}` : `/desafio?area=${s.funcao}&topar=1`}
        className="mt-1.5 inline-flex min-h-11 items-center self-start rounded-pill bg-ink px-5 text-label text-surface-200 transition-opacity hover:opacity-90"
      >
        {respondida ? "Ver o desafio" : "Responder o desafio"}
      </Link>
    </section>
  );
}
