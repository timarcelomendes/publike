import { Award, BookOpen, Eye, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComoFunciona } from "@/components/desafio/pecas";
import { SugerirAoDesafio } from "@/components/desafio/sugerir";
import { SeletorDeArea, TelaDaSituacao } from "@/components/desafio/situacao";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { estadoNaPrevia, nomeDaReferencia, notaComVirgula } from "@/lib/desafio";
import { plural, primeiro } from "@/lib/formato";
import { IMAGEM_DO_SITE } from "@/lib/seo";
import {
  ligaDasCidades,
  meuAlbum,
  minhaArea,
  minhasReferencias,
  situacoesDaPrevia,
  situacoesDaSemana,
} from "@/lib/servidor/desafio-dados";

const TITULO = "Desafio da semana";
const DESCRICAO =
  "Toda segunda, uma situação de trabalho em atendimento, cozinha, DP e fiscal e vendas. Responda falando em 1 minuto, veja sua nota na hora e ganhe a figurinha dourada no currículo.";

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
// Em cima, só o nome e o prazo (Marcelo: "está redundante e preenchendo muito espaço no celular"): a explicação fica no
// "Como funciona", embaixo. Aberta a quem não entrou (o link do status); para responder, entra. A equipe vê a prévia
// (`?previa=1`, ou sozinha quando não tem desafio no ar).

type Parametros = Promise<Record<string, string | string[] | undefined>>;

export default function PaginaDesafio({ searchParams }: { searchParams: Parametros }) {
  return (
    <Container className="py-6 sm:py-10">
      {/* o Container tem largura máxima própria (max-w-6xl, que ganha de outra no className): a coluna fica aqui */}
      <div className="mx-auto flex max-w-4xl flex-col gap-8">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-h1 sm:text-display">Desafio Publike</h1>
          {/* o prazo, as áreas e a situação: o prazo fica colado no nome */}
          <Suspense fallback={<Esqueleto className="mt-3 h-96" />}>
            <Semana searchParams={searchParams} />
          </Suspense>
        </div>
        <section aria-labelledby="como-funciona" className="flex flex-col gap-3">
          <h2 id="como-funciona" className="text-h3">
            Como funciona
          </h2>
          <ComoFunciona />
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
  const [situacoes, usuario] = await Promise.all([situacoesDaSemana(), obterUsuario()]);
  const [perfil, album, referencias, area, previa] = usuario
    ? await Promise.all([obterMeuPerfil(), meuAlbum(), minhasReferencias(), minhaArea(), situacoesDaPrevia()])
    : [null, null, [], null, []];
  const semana = situacoes ?? [];
  // a equipe: a prévia quando pede ou quando não tem desafio no ar
  const naPrevia = previa.length > 0 && (pediuPrevia || semana.length === 0);
  const lista = naPrevia ? previa : semana;

  if (!lista.length) {
    return (
      <section className="mt-3 flex flex-col items-center gap-3 rounded-lg bg-surface-200 p-8 text-center shadow-card">
        <h2 className="text-h2">O próximo desafio sai na segunda, às 12h</h2>
        <p className="text-body text-ink-muted">
          {situacoes === null
            ? "O Desafio Publike está chegando. Enquanto isso, deixe o seu currículo pronto."
            : "Volte na segunda para ver a situação da semana."}
        </p>
        <BotaoLink href="/perfil/curriculo" variante="primario">
          Ver meu currículo
        </BotaoLink>
      </section>
    );
  }

  const respondidas = new Map((album ?? []).map((a) => [a.situacao_id, a]));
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

  return (
    <div className="flex flex-col gap-4">
      {/* embaixo do nome: o prazo (na prévia, o aviso de que é da equipe fica na própria situação) */}
      <p className="text-body-sm text-ink-muted">
        {naPrevia ? (
          semana.length ? (
            <Link href="/desafio" className="underline underline-offset-2 hover:text-ink">
              Voltar ao desafio no ar
            </Link>
          ) : (
            "Nenhum desafio no ar agora."
          )
        ) : semana[0].aberto && fim ? (
          `Respostas até domingo, ${fim.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })}, às 18h`
        ) : (
          // só entre domingo, 18h, e segunda, 12h (quando a semana vira): o resultado já saiu ou está saindo
          "As respostas fecharam no domingo, às 18h."
        )}
      </p>

      <SeletorDeArea
        areas={lista.map((s) => ({
          funcao: s.funcao,
          href: link(s.funcao),
          ativa: s.id === ativa.id,
          nota: naPrevia ? null : (respondidas.get(s.id)?.nota ?? null),
        }))}
      />

      {naPrevia ? (
        <TelaDaSituacao
          s={ativa}
          aqui={link(ativa.funcao)}
          sair={null}
          titulo="h2"
          previa={estadoNaPrevia(previa.find((p) => p.id === ativa.id) ?? { estado: "sugerida", semana: null })}
        />
      ) : (
        <TelaDaSituacao s={ativa} aqui={link(ativa.funcao)} sair={null} titulo="h2" />
      )}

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
