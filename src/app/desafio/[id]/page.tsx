import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TelaDaSituacao } from "@/components/desafio/situacao";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { obterUsuario } from "@/lib/dados";
import { estadoNaPrevia } from "@/lib/desafio";
import { situacoesDaPrevia, situacoesDaSemana } from "@/lib/servidor/desafio-dados";
import { UUID } from "@/lib/validacao";

export const metadata: Metadata = {
  title: "Situação da semana",
  description: "Uma situação de trabalho para você resolver em 1 minuto. A nota sai na hora.",
};

// Uma situação (o link do Início, do aviso e do convite depois da candidatura): o cartaz, a situação para ler e o
// responder. A prévia da equipe abre aqui também. Na página do desafio, a mesma tela vem com o seletor das áreas.

type Parametros = Promise<{ id: string }>;

export default function PaginaSituacao({ params }: { params: Parametros }) {
  return (
    <Container className="py-6 sm:py-10">
      {/* o Container tem largura máxima própria (max-w-6xl, que ganha de outra no className): a coluna fica aqui */}
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <Suspense fallback={<Esqueleto className="h-80" />}>
          <Situacao params={params} />
        </Suspense>
      </div>
    </Container>
  );
}

async function Situacao({ params }: { params: Parametros }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const s = (await situacoesDaSemana())?.find((x) => x.id === id);
  if (s) return <TelaDaSituacao s={s} aqui={`/desafio/${s.id}`} sair="/desafio" titulo="h1" />;
  // a prévia da equipe: a situação que ainda não está no ar (migração 20271216120000)
  const previa = (await obterUsuario()) ? (await situacoesDaPrevia()).find((x) => x.id === id) : undefined;
  if (previa) {
    return <TelaDaSituacao s={previa} aqui={`/desafio/${id}`} sair="/desafio" titulo="h1" previa={estadoNaPrevia(previa)} />;
  }
  return (
    <section className="flex flex-col items-center gap-3 rounded-lg bg-surface-200 p-8 text-center shadow-card">
      <h1 className="text-h2">Esta situação já saiu do ar</h1>
      <p className="text-body text-ink-muted">Toda segunda, às 12h, sai uma nova. Veja as desta semana.</p>
      <BotaoLink href="/desafio" variante="primario">
        Ver o desafio da semana
      </BotaoLink>
    </section>
  );
}
