import { BadgeCheck, ChevronLeft, MessageCircleQuestion, MessagesSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { BotaoAjudou } from "@/components/comunidade/ajudou";
import { AtalhosEmLinhas, EtiquetaDaPergunta, RostoDaEquipe, VirarReferencia } from "@/components/comunidade/pecas";
import { ResponderPergunta } from "@/components/comunidade/responder";
import { DadosEstruturados } from "@/components/dados-estruturados";
import { TemVoltarProprio } from "@/components/voltar";
import { Aviso, Avatar, Container, Esqueleto, Vazio } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { AREA_GERAL, type PerguntaDaComunidade, type RespostaDaComunidade } from "@/lib/comunidade";
import { SITE_URL } from "@/lib/config";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { funcaoNaFrase, nomeDaReferencia, tempoNaFuncao } from "@/lib/desafio";
import { primeiro, tempoRelativo } from "@/lib/formato";
import { PRACA_PADRAO, pracaDaCidade } from "@/lib/pracas";
import { perguntaDaComunidade, perguntaPublica } from "@/lib/servidor/comunidade-dados";
import { minhasReferencias } from "@/lib/servidor/desafio-dados";
import { agoraDaRequisicao } from "@/lib/tempo";
import { UUID } from "@/lib/validacao";

// Uma pergunta da comunidade (quadro "Comunidade Publike: telas", tela "Uma pergunta respondida"): as respostas das
// Referências e da equipe, o "Ajudou", o responder (para quem pode) e os atalhos da área. A respondida é aberta a quem
// não entrou e vai para o Google (QAPage); quem perguntou vê a dela em qualquer estado.

type Props = PageProps<"/comunidade/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = UUID.test(id) ? await perguntaPublica(id) : null;
  if (!p) return { title: "Pergunta da comunidade", robots: { index: false, follow: true } };
  const titulo = p.texto.length > 70 ? `${p.texto.slice(0, 68).trimEnd()}…` : p.texto;
  const resposta = p.respostas.find((r) => r.estado === "publicada")?.texto ?? "";
  const descricao = resposta.replace(/\s+/g, " ").slice(0, 158);
  return {
    title: titulo,
    description: descricao || "Pergunta de trabalho respondida por quem é da área, na comunidade do Publike.",
    alternates: { canonical: `/comunidade/${p.id}` },
    openGraph: { title: p.texto, description: descricao, url: `/comunidade/${p.id}`, type: "article" },
  };
}

export default function PaginaPergunta({ params, searchParams }: Props) {
  return (
    <Container className="py-3 sm:py-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <Link
          href="/comunidade"
          className="-ml-1 inline-flex min-h-11 items-center gap-1 self-start text-label text-ink hover:underline"
        >
          <ChevronLeft aria-hidden className="size-5" />
          Comunidade
        </Link>
        <TemVoltarProprio />
        <Suspense fallback={<Esqueleto className="h-80 rounded-lg" />}>
          <Conteudo params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}

async function Conteudo({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const p = UUID.test(id) ? await perguntaDaComunidade(id) : null;
  if (!p) {
    return (
      <Vazio
        icone={MessagesSquare}
        titulo="Pergunta não encontrada"
        acao={
          <BotaoLink href="/comunidade" variante="primario">
            Ver as perguntas respondidas
          </BotaoLink>
        }
      >
        Ela pode ter saído da comunidade, ou ainda espera a primeira resposta.
      </Vazio>
    );
  }
  const [usuario, agora] = await Promise.all([obterUsuario(), agoraDaRequisicao()]);
  const [perfil, referencias] = usuario ? await Promise.all([obterMeuPerfil(), minhasReferencias()]) : [null, []];
  const cidade = (pracaDaCidade(perfil?.cidade) ?? PRACA_PADRAO).cidade;
  const publicadas = p.respostas.filter((r) => r.estado === "publicada");
  const minhaResposta = p.respostas.find((r) => r.minha && r.estado !== "publicada");
  const enviada = primeiro(sp.enviada) === "1";
  const geral = p.area === AREA_GERAL;
  const empresa = Boolean(perfil && perfil.tipo !== "pessoa");

  return (
    <>
      {p.estado === "no_ar" && publicadas.length > 0 && <QAPage p={p} respostas={publicadas} />}
      <header className="flex flex-col gap-2.5">
        <EtiquetaDaPergunta p={p} />
        <h1 className="font-display text-[26px] leading-8 font-bold tracking-[-0.01em] text-balance sm:text-h1">{p.texto}</h1>
        <p className="text-body-sm text-ink-muted">
          {p.minha
            ? `Sua pergunta, ${tempoRelativo(p.criada_em, agora)}. Ninguém vê que é sua.`
            : `Pergunta de alguém da comunidade, ${tempoRelativo(p.criada_em, agora)}. Quem pergunta não aparece.`}
        </p>
      </header>

      {p.minha && <SituacaoDaMinha p={p} enviada={enviada} temResposta={publicadas.length > 0} />}
      {p.estado === "sugerida" && (
        <Aviso tipo="info">Sugerida pela equipe: só vai ao ar quando alguém aprovar em Admin › Comunidade.</Aviso>
      )}

      {publicadas.length > 0 && (
        <section aria-label="Respostas" className="flex flex-col gap-3">
          {publicadas.map((r, i) => (
            <Resposta key={r.id} r={r} perguntaId={p.id} destaque={i === 0} logado={!!usuario} />
          ))}
        </section>
      )}

      {minhaResposta && (
        <Aviso tipo="info">
          {minhaResposta.estado === "retida"
            ? "Sua resposta está com a equipe, que confere antes de ela aparecer."
            : "Sua resposta foi enviada e aparece aqui depois da revisão."}
        </Aviso>
      )}

      {p.posso_responder && (
        <section aria-labelledby="titulo-responder" className="flex flex-col gap-2">
          <h2 id="titulo-responder" className="text-h3">
            {publicadas.length ? "Responder também" : "Seja a primeira resposta"}
          </h2>
          <ResponderPergunta perguntaId={p.id} area={geral ? "trabalho" : funcaoNaFrase(p.area)} />
        </section>
      )}

      <AtalhosEmLinhas
        area={p.area}
        cidade={cidade}
        titulo={geral ? "Para quem procura trabalho" : `Para quem é de ${funcaoNaFrase(p.area)}`}
      />

      {!empresa && referencias.length === 0 && <VirarReferencia area={geral ? null : p.area} logado={!!usuario} />}
      {referencias.length > 0 && !p.posso_responder && !p.minha && !p.respostas.some((r) => r.minha) && (
        <p className="text-body-sm text-ink-muted">
          Você é {referencias.map((r) => nomeDaReferencia(r.funcao)).join(" e ")}: as perguntas da sua área aparecem no
          alto da{" "}
          <Link href="/comunidade" className="text-terra-text underline underline-offset-2">
            comunidade
          </Link>
          .
        </p>
      )}

      <BotaoLink href={`/comunidade/perguntar?area=${p.area}`} variante="secundario" className="self-start">
        <MessageCircleQuestion aria-hidden />
        Fazer uma pergunta
      </BotaoLink>
    </>
  );
}

/** Para quem perguntou: onde a pergunta está (a equipe conferindo, com as Referências, respondida). */
function SituacaoDaMinha({
  p,
  enviada,
  temResposta,
}: {
  p: PerguntaDaComunidade;
  enviada: boolean;
  temResposta: boolean;
}) {
  if (temResposta) return null;
  const quem =
    p.area === AREA_GERAL ? "quem tem 2 anos ou mais numa área" : `as Referências de ${funcaoNaFrase(p.area)}`;
  if (p.estado === "no_ar") {
    return (
      <Aviso tipo={enviada ? "sucesso" : "info"}>
        {enviada ? "Pergunta enviada. " : ""}Ela já está com {quem}. Você recebe um aviso quando alguém responder.
      </Aviso>
    );
  }
  if (p.estado === "retida") {
    return (
      <Aviso tipo="alerta">
        A equipe está conferindo a sua pergunta antes de ela ir para quem responde. Se precisar de ajuste, a gente
        avisa.
      </Aviso>
    );
  }
  return (
    <Aviso tipo={enviada ? "sucesso" : "info"}>
      {enviada ? "Pergunta enviada. " : ""}A equipe confere antes de ela ir para {quem}. Você recebe um aviso quando
      alguém responder.
    </Aviso>
  );
}

/** Uma resposta: quem respondeu (a Referência, com o tempo na área, ou a equipe), o texto e o "Ajudou". */
function Resposta({
  r,
  perguntaId,
  destaque,
  logado,
}: {
  r: RespostaDaComunidade;
  perguntaId: string;
  destaque: boolean;
  logado: boolean;
}) {
  return (
    <article
      id={`resposta-${r.id}`}
      className={`flex scroll-mt-24 flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 ${destaque ? "shadow-card" : ""}`}
    >
      <div className="flex items-center gap-2.5">
        {r.da_equipe ? <RostoDaEquipe /> : <Avatar nome={r.quem} tamanho={40} colorida />}
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-label">{r.da_equipe ? "Equipe Publike" : r.quem}</span>
          {!r.da_equipe && r.funcao && (
            <span className="flex items-center gap-1 text-body-sm font-semibold text-cerrado-text">
              <BadgeCheck aria-hidden className="size-4 shrink-0" />
              {nomeDaReferencia(r.funcao)}
              {r.meses ? `, ${tempoNaFuncao(r.meses)}` : ""}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2 text-body">
        {r.texto.split(/\n+/).map((par, i) => (
          <p key={i}>{par}</p>
        ))}
      </div>
      {!r.minha && (
        <BotaoAjudou respostaId={r.id} perguntaId={perguntaId} marcado={r.eu_ajudei} total={r.ajudou} logado={logado} />
      )}
      {r.minha && r.ajudou > 0 && (
        <p className="text-body-sm text-ink-muted">
          {r.ajudou === 1 ? "1 pessoa disse" : `${r.ajudou} pessoas disseram`} que a sua resposta ajudou.
        </p>
      )}
    </article>
  );
}

/** Os dados da pergunta para o Google (QAPage): a pergunta e as respostas publicadas, a mais útil como sugerida. */
function QAPage({ p, respostas }: { p: PerguntaDaComunidade; respostas: RespostaDaComunidade[] }) {
  const url = `${SITE_URL}/comunidade/${p.id}`;
  const autor = (r: RespostaDaComunidade) =>
    r.da_equipe ? { "@type": "Organization", name: "Publike", url: SITE_URL } : { "@type": "Person", name: r.quem };
  return (
    <DadosEstruturados
      dados={{
        "@context": "https://schema.org",
        "@type": "QAPage",
        mainEntity: {
          "@type": "Question",
          name: p.texto,
          text: p.texto,
          answerCount: respostas.length,
          datePublished: p.criada_em,
          author: { "@type": "Person", name: "Alguém da comunidade" },
          suggestedAnswer: respostas.map((r) => ({
            "@type": "Answer",
            text: r.texto,
            datePublished: r.criada_em,
            upvoteCount: r.ajudou,
            url: `${url}#resposta-${r.id}`,
            author: autor(r),
          })),
        },
      }}
    />
  );
}
