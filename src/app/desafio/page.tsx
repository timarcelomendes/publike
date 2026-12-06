import { Award, BookOpen, Eye, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cartaz, ComoFunciona } from "@/components/desafio/pecas";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { FUNCOES_DESAFIO, nomeDaReferencia, notaComVirgula } from "@/lib/desafio";
import { plural } from "@/lib/formato";
import { IMAGEM_DO_SITE } from "@/lib/seo";
import {
  ligaDasCidades,
  meuAlbum,
  minhasReferencias,
  situacoesDaPrevia,
  situacoesDaSemana,
} from "@/lib/servidor/desafio-dados";

const TITULO = "Resolve aí";
const DESCRICAO =
  "Toda segunda, uma situação de trabalho em atendimento, cozinha, DP e fiscal e vendas. Responda falando em 1 minuto, veja sua nota na hora e ganhe a figurinha dourada no currículo.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: "/desafio" },
  openGraph: { images: [IMAGEM_DO_SITE], title: `${TITULO}: o desafio da semana · Publike`, description: DESCRICAO, url: "/desafio", type: "website" },
};

// Resolve aí (claude/plano-desafio-resolve-ai.md, 06/12/2026): o desafio da semana, um cartaz por função. Aberta a
// quem não entrou (o link do status); para responder, entra.

export default function PaginaDesafio() {
  return (
    <Container className="flex max-w-4xl flex-col gap-8 py-8 sm:py-10">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-display">Resolve aí</h1>
        <p className="max-w-2xl text-body-lg text-ink-muted">
          Toda segunda, às 12h, sai uma situação de trabalho. Conte o que você faria e mostre às empresas que você resolve.
        </p>
      </header>
      <ComoFunciona />
      <Suspense
        fallback={
          <div className="grid gap-4 sm:grid-cols-2">
            {FUNCOES_DESAFIO.map((f) => (
              <Esqueleto key={f.id} className="h-64" />
            ))}
          </div>
        }
      >
        <Semana />
      </Suspense>
      <Suspense fallback={null}>
        <Previa />
      </Suspense>
      <Suspense fallback={null}>
        <Liga />
      </Suspense>
    </Container>
  );
}

async function Semana() {
  const [situacoes, usuario] = await Promise.all([situacoesDaSemana(), obterUsuario()]);
  const [perfil, album, referencias] = usuario
    ? await Promise.all([obterMeuPerfil(), meuAlbum(), minhasReferencias()])
    : [null, null, []];
  if (!situacoes?.length) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-lg bg-surface-200 p-8 text-center shadow-card">
        <h2 className="text-h2">O próximo desafio sai na segunda, às 12h</h2>
        <p className="text-body text-ink-muted">
          {situacoes === null
            ? "O Resolve aí está chegando. Enquanto isso, deixe o seu currículo pronto."
            : "Volte na segunda para ver as situações da semana."}
        </p>
        <BotaoLink href="/perfil/curriculo" variante="primario">
          Ver meu currículo
        </BotaoLink>
      </section>
    );
  }
  const respondidas = new Map((album ?? []).map((a) => [a.situacao_id, a]));
  const empresa = Boolean(perfil && perfil.tipo !== "pessoa");
  const douradas = (album ?? []).filter((a) => a.dourada).length;
  const fim = new Date(situacoes[0].fim);
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-h2">Desafio da semana</h2>
        <p className="text-body-sm text-ink-muted">
          {situacoes[0].aberto
            ? `Respostas até domingo, ${fim.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })}, às 18h`
            : "As respostas desta semana fecharam. O resultado sai às 18h de domingo."}
        </p>
      </div>
      {!empresa && referencias.length > 0 && (
        <p className="flex items-start gap-2 rounded-md bg-surface-200 p-4 text-body-sm shadow-card">
          <Award aria-hidden className="mt-0.5 size-5 shrink-0 text-terra-text" />
          <span>
            <span className="font-semibold">
              Você é {referencias.map((r) => nomeDaReferencia(r.funcao)).join(" e ")}.
            </span>{" "}
            Pelo seu currículo, você tem 2 anos ou mais na função. No &quot;Quem você contrataria?&quot;, seu voto vale o
            dobro e você pode deixar dicas para quem está começando.
          </span>
        </p>
      )}
      {empresa && (
        <p className="rounded-md bg-surface-300 p-4 text-body-sm">
          O desafio é para quem procura trabalho. Quem ganha a dourada aparece com o selo nos seus candidatos e em
          Talentos.
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {situacoes.map((s) => {
          const minha = respondidas.get(s.id);
          return (
            <li key={s.id}>
              <Link
                href={`/desafio/${s.id}`}
                className="group flex h-full flex-col gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-focus"
              >
                <Cartaz cartaz={s.cartaz} funcao={s.funcao} numero={s.numero} tamanho="medio" className="transition-transform group-hover:-rotate-1" />
                <span className="flex items-center justify-between gap-2 px-1">
                  <span className="text-label">{s.titulo}</span>
                  {minha ? (
                    <span className="text-label text-cerrado-text tabular-nums">Sua nota: {notaComVirgula(minha.nota)}</span>
                  ) : (
                    <span className="text-label text-terra-text">{s.aberto && !empresa ? "Responder" : "Ver a situação"}</span>
                  )}
                </span>
                <span className="px-1 text-body-sm text-ink-muted">
                  {s.respostas > 0 ? `${plural(s.respostas, "pessoa respondeu", "pessoas responderam")}` : "Seja a primeira pessoa a responder"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {usuario && !empresa && (
        <div className="flex flex-wrap gap-2">
          <BotaoLink href="/desafio/album" variante="secundario">
            <BookOpen aria-hidden className="size-4" />
            Meu álbum{album?.length ? ` (${album.length})` : ""}
          </BotaoLink>
          {douradas > 0 && (
            <BotaoLink href="/desafio/resultado" variante="fantasma">
              <Star aria-hidden className="size-4" />
              {plural(douradas, "dourada", "douradas")}
            </BotaoLink>
          )}
        </div>
      )}
    </section>
  );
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
            <span className="min-w-0 flex-1 truncate text-label">{c.cidade}</span>
            <span className="text-body-sm text-ink-muted tabular-nums">
              {plural(c.respostas, "resposta", "respostas")}
              {c.douradas ? ` · ${plural(c.douradas, "dourada", "douradas")}` : ""}
            </span>
            <span className="w-12 text-right text-label tabular-nums">{notaComVirgula(c.media)}</span>
          </li>
        ))}
      </ol>
      <p className="text-body-sm text-ink-muted">A média das notas de cada cidade. Entram as cidades com 3 respostas ou mais.</p>
    </section>
  );
}

/**
 * A prévia da equipe (migração 20271216120000; 06/12/2026, Marcelo: "eu queria simular, talvez deixar sempre visível
 * para o admin"): a próxima situação de cada função, para responder e ver a nota de verdade, sem guardar nada. Só a
 * equipe vê.
 */
async function Previa() {
  if (!(await obterUsuario())) return null;
  const previa = await situacoesDaPrevia();
  if (!previa.length) return null;
  return (
    <section className="flex flex-col gap-4 rounded-lg border-2 border-dashed border-line-strong p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-h2">
          <Eye aria-hidden className="size-5 text-terra-text" />
          Prévia da equipe
        </h2>
        <p className="text-body-sm text-ink-muted">
          Só a equipe vê. A próxima situação de cada função, aprovada ou ainda sugerida. Responda para ver a nota que a
          IA daria: nada fica guardado, não vira figurinha nem entra no resultado.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {previa.map((s) => (
          <li key={s.id}>
            <Link
              href={`/desafio/${s.id}`}
              className="group flex h-full flex-col gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-focus"
            >
              <Cartaz cartaz={s.cartaz} funcao={s.funcao} numero={s.numero} tamanho="medio" />
              <span className="flex items-center justify-between gap-2 px-1">
                <span className="text-label">{s.titulo}</span>
                <span className="text-label text-terra-text">Simular</span>
              </span>
              <span className="px-1 text-body-sm text-ink-muted">
                {s.estado === "aprovada" && s.semana
                  ? `Aprovada para a semana de ${s.semana.split("-").reverse().slice(0, 2).join("/")}`
                  : "Sugerida: ainda falta aprovar no Admin"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
