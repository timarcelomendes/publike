import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { FazerPergunta } from "@/components/comunidade/perguntar";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { TemVoltarProprio } from "@/components/voltar";
import { ehAreaDaComunidade } from "@/lib/comunidade";
import { obterUsuario } from "@/lib/dados";
import { primeiro } from "@/lib/formato";
import { minhasAreas } from "@/lib/servidor/desafio-dados";

// Fazer uma pergunta na comunidade (quadro "Comunidade Publike: telas", tela "Fazer uma pergunta"). A área vem do filtro
// de onde a pessoa veio (`?area=`) ou do currículo.

export const metadata: Metadata = {
  title: "Fazer uma pergunta na comunidade",
  description: "Pergunte sobre trabalho. Quem responde são as Referências, com 2 anos ou mais na área, e a equipe.",
  alternates: { canonical: "/comunidade/perguntar" },
  robots: { index: false, follow: true },
};

type Parametros = Promise<Record<string, string | string[] | undefined>>;

export default function PaginaPerguntar({ searchParams }: { searchParams: Parametros }) {
  return (
    <Container className="py-3 sm:py-8">
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        <Link
          href="/comunidade"
          className="-ml-1 inline-flex min-h-11 items-center gap-1 self-start text-label text-ink hover:underline"
        >
          <ChevronLeft aria-hidden className="size-5" />
          Comunidade
        </Link>
        <TemVoltarProprio />
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-[26px] leading-8 font-bold tracking-[-0.01em] sm:text-h1">
            Fazer uma pergunta
          </h1>
          <p className="text-body text-ink-muted">
            Quem responde são as Referências, que têm 2 anos ou mais na função, e a equipe Publike.
          </p>
        </header>
        <Suspense fallback={<Esqueleto className="h-96 rounded-lg" />}>
          <Formulario searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}

async function Formulario({ searchParams }: { searchParams: Parametros }) {
  const [sp, usuario] = await Promise.all([searchParams, obterUsuario()]);
  const pedida = primeiro(sp.area);
  const minhas = usuario ? await minhasAreas() : [];
  const areaInicial = (pedida && ehAreaDaComunidade(pedida) ? pedida : null) ?? minhas[0] ?? null;
  return <FazerPergunta logado={!!usuario} areaInicial={areaInicial} minhas={minhas} />;
}
