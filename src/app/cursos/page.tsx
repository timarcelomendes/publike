import { GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { CompartilharPagina } from "@/components/compartilhar-pagina";
import { CartaoCurso, ContarPaginaDeCursos } from "@/components/cursos/cartao-curso";
import { DadosEstruturados } from "@/components/dados-estruturados";
import { MaisDoPublike } from "@/components/mais-do-publike";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { SITE_URL } from "@/lib/config";
import {
  CURSOS,
  cursosDaTrilha,
  jaNoCurriculo,
  trilha as trilhaPelaId,
  trilhaDaFuncao,
  TRILHAS,
  type Trilha,
} from "@/lib/cursos-gratis";
import { obterMeuCurriculo, obterUsuario } from "@/lib/dados";
import { primeiro } from "@/lib/formato";
import { IMAGEM_DO_SITE } from "@/lib/seo";
import { funcaoDaPessoa } from "@/lib/servidor/curriculo-mercado";

// Cursos grátis por função (claude/plano-cursos-gratis.md; 04/12/2026, Marcelo: um motivo para voltar que não
// depende de vaga, "dentro de capacidade e emprego"). Aberta, para o Google; com currículo, abre na trilha da função
// da pessoa, e o curso feito entra no currículo com um toque.

const TITULO = "Cursos grátis com certificado para quem procura emprego";
const DESCRICAO =
  "Cursos online e gratuitos, com certificado, do Sebrae, da Fundação Bradesco, da Escola Virtual do Governo e do Ministério do Trabalho, separados pela sua profissão. Fez? Ponha no currículo com um toque.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: "/cursos" },
  openGraph: {
    images: [IMAGEM_DO_SITE],
    title: `${TITULO} · Publike`,
    description: DESCRICAO,
    url: "/cursos",
    type: "website",
  },
};

type Parametros = Promise<Record<string, string | string[] | undefined>>;

export default function PaginaCursos({ searchParams }: { searchParams: Parametros }) {
  return (
    <Container className="py-8 sm:py-10">
      <DadosEstruturados
        dados={[
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: TITULO,
            url: `${SITE_URL}/cursos`,
            itemListElement: CURSOS.map((c, i) => ({
              "@type": "ListItem",
              position: i + 1,
              item: {
                "@type": "Course",
                name: c.nome,
                description: c.sobre,
                url: c.url,
                provider: { "@type": "Organization", name: c.instituicao },
                offers: { "@type": "Offer", price: "0", priceCurrency: "BRL", category: "Free" },
              },
            })),
          },
        ]}
      />
      <ContarPaginaDeCursos />
      <div className="max-w-3xl">
        <h1 className="flex items-center gap-3 text-h2 sm:text-h1">
          <GraduationCap aria-hidden className="size-9 shrink-0 text-terra-text" />
          Cursos grátis com certificado
        </h1>
        <p className="mt-3 text-body-lg text-ink-muted">
          Cursos online e gratuitos de quem você conhece (Sebrae, Fundação Bradesco, Escola Virtual do Governo e
          Ministério do Trabalho), separados pela sua profissão. Fez? Ponha no currículo com um toque: as empresas veem
          e o curso conta nas vagas que pedem.
        </p>
        <div className="mt-4">
          <CompartilharPagina caminho="/cursos" texto="Cursos grátis com certificado para quem procura emprego:" />
        </div>
      </div>

      <Suspense fallback={<Esqueleto className="mt-8 h-96 w-full rounded-lg" />}>
        <Trilhas searchParams={searchParams} />
      </Suspense>

      <section aria-labelledby="cuidado" className="mt-14 max-w-3xl">
        <h2 id="cuidado" className="text-h3">
          Antes de se inscrever
        </h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-body">
          <li>
            Todos aqui são grátis do começo ao fim, com o certificado. Curso grátis de verdade não cobra para emitir o
            certificado e não promete vaga. Veja os sinais de golpe em{" "}
            <Link href="/conteudos/golpe-de-emprego-como-evitar" className="font-semibold underline underline-offset-2">
              Vaga falsa: como se proteger
            </Link>
            .
          </li>
          <li>
            NR-35, NR-10, empilhadeira, vigilante e primeiros socorros não estão aqui: o curso que a vaga aceita tem parte
            prática, feita numa escola como o Senai ou o Sesi.
          </li>
          <li>
            Turmas presenciais e gratuitas em Goiânia (Senai, Senac, Colégios Tecnológicos, Sine) aparecem em{" "}
            <Link href="/noticias" className="font-semibold underline underline-offset-2">
              Notícias
            </Link>{" "}
            quando abrem as inscrições. Veja também{" "}
            <Link
              href="/conteudos/cursos-gratuitos-qualificacao-goias"
              className="font-semibold underline underline-offset-2"
            >
              onde estudar de graça em Goiás
            </Link>
            .
          </li>
        </ul>
        <p className="mt-4 text-body-sm text-ink-muted">
          O Publike não tem ligação com as escolas e não ganha nada com as inscrições. Cada link foi aberto e conferido;
          se algum não abrir, avise pelo chat.
        </p>
      </section>

      <MaisDoPublike atual="cursos" />
    </Container>
  );
}

async function Trilhas({ searchParams }: { searchParams: Parametros }) {
  const [sp, usuario] = await Promise.all([searchParams, obterUsuario().catch(() => null)]);
  const curriculo = usuario ? await obterMeuCurriculo().catch(() => null) : null;
  const pedida = trilhaPelaId(primeiro(sp.trilha));
  const daPessoa = curriculo
    ? trilhaPelaId(trilhaDaFuncao((await funcaoDaPessoa(curriculo).catch(() => null))?.cbo))
    : null;
  const escolhida = primeiro(sp.trilha) === "todas" ? null : (pedida ?? daPessoa);
  // sem conta: o "pôr no currículo" leva a entrar; com conta e sem currículo, a ação pede o currículo
  const noCurriculo = (c: (typeof CURSOS)[number]) => (usuario ? jaNoCurriculo(c, curriculo?.cursos) : null);
  const lista = escolhida ? [escolhida] : TRILHAS;
  return (
    <div className="mt-8 flex flex-col gap-8">
      <nav aria-label="Profissões" className="flex flex-wrap gap-2">
        <Chip href="/cursos?trilha=todas" ativo={!escolhida}>
          Todas
        </Chip>
        {TRILHAS.map((t) => (
          <Chip key={t.id} href={`/cursos?trilha=${t.id}`} ativo={escolhida?.id === t.id}>
            {t.nome}
          </Chip>
        ))}
      </nav>
      {escolhida && !pedida && (
        <p className="-mt-4 text-body-sm text-ink-muted">Pela sua profissão no currículo. Toque em outra para trocar.</p>
      )}
      {lista.map((t) => (
        // todas as trilhas: 3 de cada (sem repetir tanto curso), com o link para a trilha inteira
        <SecaoDaTrilha key={t.id} trilha={t} noCurriculo={noCurriculo} limite={escolhida ? null : 3} />
      ))}
    </div>
  );
}

function SecaoDaTrilha({
  trilha,
  noCurriculo,
  limite,
}: {
  trilha: Trilha;
  noCurriculo: (c: (typeof CURSOS)[number]) => boolean | null;
  limite: number | null;
}) {
  const todos = cursosDaTrilha(trilha.id);
  const cursos = limite ? todos.slice(0, limite) : todos;
  return (
    <section aria-labelledby={`trilha-${trilha.id}`} className="flex flex-col gap-3">
      <div>
        <h2 id={`trilha-${trilha.id}`} className="text-h3">
          {trilha.nome}
        </h2>
        <p className="text-body-sm text-ink-muted">Para {trilha.para}.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cursos.map((c) => (
          <CartaoCurso key={c.chave} curso={c} noCurriculo={noCurriculo(c)} />
        ))}
      </ul>
      {cursos.length < todos.length && (
        <Link
          href={`/cursos?trilha=${trilha.id}`}
          scroll={false}
          className="self-start text-body-sm font-semibold underline underline-offset-2"
        >
          Ver os {todos.length} cursos de {trilha.nome.toLowerCase()}
        </Link>
      )}
    </section>
  );
}

function Chip({ href, ativo, children }: { href: string; ativo: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={ativo ? "page" : undefined}
      className={`rounded-pill border px-3.5 py-1.5 text-body-sm transition-colors ${
        ativo ? "border-ink bg-ink text-surface-100" : "border-line-strong hover:bg-surface-200"
      }`}
    >
      {children}
    </Link>
  );
}
