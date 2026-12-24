import { MessageSquareText } from "lucide-react";
import { IA } from "@/components/apelido-da-ia";
import { falasDaIANoServidor } from "@/lib/servidor/apelido-ia";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { AvatarAssistente, Conversa } from "@/components/assistente/conversa";
import { JornadasAjuda } from "@/components/assistente/jornadas-ajuda";
import { ListaAjuda } from "@/components/assistente/lista-ajuda";
import { Container } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { PERFIS_AJUDA, TEMAS_AJUDA } from "@/lib/ajuda";
import { ID_CONVERSA_AJUDA } from "@/lib/assistente";
import { assistenteDisponivel } from "@/lib/servidor/assistente";
import { obterMeuPerfil } from "@/lib/dados";
import type { Intencao } from "@/lib/intencao";
import { obterIntencao } from "@/lib/servidor/intencao";
import type { TipoConta } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Ajuda",
  alternates: { canonical: "/ajuda" },
  description:
    "Dúvidas sobre o Publike: como achar vagas perto de casa, publicar grátis, curtir, dar match, evitar golpes e cuidar da conta.",
};

export default function Ajuda() {
  return (
    <>
      <section className="border-b border-line">
        <Container className="py-10 sm:py-14">
          <h1 className="text-h1 sm:text-display">Como podemos ajudar?</h1>
          <p className="mt-3 max-w-2xl text-body-lg text-ink-muted">
            As dúvidas mais comuns sobre achar trabalho, contratar e cuidar da conta no Publike.{" "}
            <Suspense fallback="Não achou a sua? Fale com a equipe.">
              <NaoAchou />
            </Suspense>
          </p>
          <nav aria-label="Temas" className="mt-6 flex flex-wrap gap-2">
            <a
              href="#passo-a-passo"
              className="inline-flex min-h-10 items-center rounded-pill border border-ink bg-ink px-3.5 text-label text-surface-100"
            >
              Passo a passo
            </a>
            {TEMAS_AJUDA.map((t) => (
              <a
                key={t.id}
                href={`#${t.id}`}
                className="inline-flex min-h-10 items-center rounded-pill border border-line bg-surface-300 px-3.5 text-label hover:border-line-strong"
              >
                {t.titulo}
              </a>
            ))}
          </nav>
        </Container>
      </section>

      <section id="passo-a-passo" aria-labelledby="titulo-passo-a-passo" className="scroll-mt-20 border-b border-line">
        <Container className="py-10">
          <h2 id="titulo-passo-a-passo" className="text-h2">
            Seu caminho no Publike
          </h2>
          <p className="mt-2 mb-6 max-w-2xl text-body text-ink-muted">
            Escolha o seu tipo de conta e veja, passo a passo, do começo até fechar o trabalho.
          </p>
          <Suspense fallback={<JornadasAjuda perfis={PERFIS_AJUDA} inicial={{ tipo: "pessoa" }} />}>
            <JornadasDoPerfil />
          </Suspense>
        </Container>
      </section>

      <Container className="grid gap-10 py-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7">
          <ListaAjuda temas={TEMAS_AJUDA} />
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:col-span-5">
          <Suspense fallback={null}>
            <ConversaSeDisponivel />
          </Suspense>
          <section className="rounded-lg border border-line bg-surface-200 p-5">
            <h2 className="flex items-center gap-2 text-h3">
              <MessageSquareText aria-hidden className="size-5 text-terra-text" />
              Fale com a equipe
            </h2>
            <p className="mt-2 text-body-sm text-ink-muted">
              Achou um erro, tem uma ideia ou quer elogiar? Mande pela página Sugestões e erros, com ou sem conta. Para
              anúncio suspeito, use “Denunciar anúncio”, dentro do anúncio.
            </p>
            <BotaoLink href="/sugerir" className="mt-4">
              Mandar sugestão ou erro
            </BotaoLink>
          </section>
          <p className="text-body-sm text-ink-muted">
            Veja também{" "}
            <Link href="/como-funciona" className="underline">
              Como funciona
            </Link>
            , as{" "}
            <Link href="/como-funciona#seguranca" className="underline">
              dicas de segurança
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" className="underline">
              política de privacidade
            </Link>
            .
          </p>
        </aside>
      </Container>
    </>
  );
}

/**
 * Abre no tipo da conta de quem entrou; sem conta, pelo que a pessoa respondeu em "O que você
 * quer fazer no Publike?" (sem resposta: Pessoa, procurando trabalho).
 */
async function JornadasDoPerfil() {
  const [perfil, intencao] = await Promise.all([obterMeuPerfil().catch(() => null), obterIntencao().catch(() => null)]);
  const caminho: Record<Intencao, { tipo: TipoConta; jornada?: string }> = {
    trabalho: { tipo: "pessoa", jornada: "trabalho" },
    oferecer_servico: { tipo: "pessoa", jornada: "servicos" },
    contratar_servico: { tipo: "pessoa", jornada: "casa" },
    contratar_pessoa: { tipo: "empresa" },
    talento: { tipo: "pessoa", jornada: "trabalho" },
  };
  const porIntencao = intencao ? caminho[intencao] : null;
  const inicial: { tipo: TipoConta; jornada?: string } = perfil
    ? { tipo: perfil.tipo as TipoConta, jornada: porIntencao?.tipo === perfil.tipo ? porIntencao.jornada : undefined }
    : (porIntencao ?? { tipo: "pessoa" as const });
  return <JornadasAjuda perfis={PERFIS_AJUDA} inicial={inicial} />;
}

/** O que fazer quando a pergunta não está na lista: o assistente, quando está ligado, ou a equipe. */
async function NaoAchou() {
  const ia = await falasDaIANoServidor();
  return (await assistenteDisponivel())
    ? `Não achou a sua? Pergunte ${ia.aoAssistente}, que responde na hora, ou fale com a equipe.`
    : "Não achou a sua? Fale com a equipe.";
}

async function ConversaSeDisponivel() {
  if (!(await assistenteDisponivel())) return null;
  return (
    <section
      id={ID_CONVERSA_AJUDA}
      aria-labelledby="titulo-assistente"
      className="flex h-[32rem] scroll-mt-24 flex-col overflow-hidden rounded-lg border border-line bg-surface-100 shadow-card"
    >
      <div className="flex items-center gap-3 border-b border-line bg-surface-200 px-4 py-3">
        <AvatarAssistente />
        <div className="min-w-0">
          <h2 id="titulo-assistente" className="font-display text-label">
            Pergunte <IA forma="aoAssistente" />
          </h2>
          <p className="text-body-sm text-ink-muted">
            Responde suas dúvidas e encontra a resposta na hora. Com conta, também procura vagas, serviços e
            empresas.
          </p>
        </div>
      </div>
      {/* o título já explica o que ele faz: a conversa começa direto nas perguntas comuns */}
      <Conversa boasVindas={false} className="flex-1" />
    </section>
  );
}
