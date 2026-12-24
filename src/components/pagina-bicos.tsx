import { ChevronRight, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { SITE_URL } from "@/lib/config";
import { formatarMoeda } from "@/lib/formato";
import {
  bicosNoGoogle,
  caminhoDaBusca,
  caminhoDosBicos,
  CIDADES_PRINCIPAIS,
  REGIMES_BICOS,
} from "@/lib/paginas-busca";
import { pracaDaCidade } from "@/lib/pracas";
import { anuncioDeQuemSeOferece } from "@/lib/se-oferece";
import { IMAGEM_DO_SITE } from "@/lib/seo";
import { anunciosDaPagina } from "@/lib/servidor/paginas-busca";
import { agoraDaPaginaPublica } from "@/lib/tempo";
import { CardAnuncio } from "./card-anuncio";
import { DadosEstruturados } from "./dados-estruturados";
import { AvisarBusca } from "./explorar/avisar-busca";
import { CARTOES_INTEIROS, ListaLeveDeAnuncios } from "./lista-leve-de-anuncios";
import { BotaoLink } from "./ui/botao";
import { Container } from "./ui/basicos";

// Freela, diária e temporário na região (13/12/2026; claude/plano-posicionamento-nas-buscas.md): as vagas no ar de
// diária, freelance, temporário e intermitente na praça da cidade (as da cidade primeiro), quanto se paga pela diária,
// o caminho para quem quer oferecer o próprio trabalho e as perguntas. As buscas "freelancer em Aparecida de Goiânia",
// "diária em Goiânia" e "vagas de freelancer" caíam num anúncio de quem se oferece como freelancer.

const PERGUNTAS = [
  {
    p: "O que é freela, diária e temporário?",
    r: "Freela (freelance) é o trabalho por tarefa ou por evento, combinado direto com quem contrata. Diária é um dia de trabalho, pago no fim do dia ou como for combinado. Temporário é o contrato por um período, para cobrir o movimento do fim de ano ou alguém de férias, com carteira assinada e data para acabar.",
  },
  {
    p: "Diarista tem carteira assinada?",
    r: "Quem trabalha até 2 dias por semana na mesma casa é diarista e não tem carteira assinada. A partir de 3 dias por semana para a mesma família, é trabalho doméstico com carteira, pela Lei Complementar 150, de 2015.",
  },
  {
    p: "E o contrato intermitente?",
    r: "É com carteira assinada: a empresa chama para trabalhar por algumas horas ou dias, com pelo menos 3 dias de antecedência, e paga o que você trabalhou junto com as férias, o 13º e o FGTS proporcionais. Entre um chamado e outro, você pode trabalhar para outras empresas.",
  },
  {
    p: "Como me candidato?",
    r: "Toque em Quero esta vaga. Quem publicou vê o seu currículo e, se aceitar, vocês conversam pelo chat do Publike ou pelo WhatsApp. É grátis para quem procura trabalho, sempre.",
  },
  {
    p: "Como não cair em golpe?",
    r: "Ninguém sério cobra para dar trabalho. Desconfie de quem pede taxa, uniforme, curso ou Pix adiantado para liberar a diária. Combine antes o que será feito, o horário e o valor, de preferência por mensagem, para ficar registrado.",
  },
  {
    p: "Sou freelancer. Como os clientes me acham?",
    r: "Monte a sua vitrine de serviços no Publike, de graça: o que você faz, quanto cobra, fotos dos trabalhos e os bairros onde atende. Quem mora perto e precisa de alguém pede o serviço, e você decide se aceita.",
  },
];

async function vagasDosBicos(cidade: string) {
  // só as da praça da cidade: a lista de cada praça pega 100 km, e a de Anápolis traria as diárias de Goiânia
  const praca = pracaDaCidade(cidade);
  const todas = (await anunciosDaPagina("vaga", cidade)).filter(
    (a) =>
      pracaDaCidade(a.cidade) === praca && REGIMES_BICOS.includes(a.regime ?? "") && !anuncioDeQuemSeOferece(a),
  );
  // as da cidade primeiro; depois as da região, na ordem de sempre
  return [...todas.filter((a) => a.cidade === cidade), ...todas.filter((a) => a.cidade !== cidade)];
}

function titulo(cidade: string) {
  return `Vagas de freelancer e diárias em ${cidade}`;
}

/** O valor do meio das diárias no ar (com 3 ou mais com o valor por dia), e de quanto a quanto. */
function valorDasDiarias(vagas: Awaited<ReturnType<typeof vagasDosBicos>>) {
  const valores = vagas
    .filter((a) => a.pagamento_unidade === "dia" && (a.pagamento_valor ?? 0) > 0)
    .map((a) => a.pagamento_valor as number)
    .sort((x, y) => x - y);
  if (valores.length < 3) return null;
  const meio = valores.length / 2;
  const mediana = valores.length % 2 ? valores[Math.floor(meio)] : (valores[meio - 1] + valores[meio]) / 2;
  return { mediana, menor: valores[0], maior: valores[valores.length - 1] };
}

export async function metadadosDosBicos(cidade: string): Promise<Metadata> {
  const vagas = await vagasDosBicos(cidade);
  const caminho = caminhoDosBicos(cidade);
  // sem o número de vagas (30/11/2026, Marcelo: "como não é uma quantidade incrível, acho melhor não mostrar")
  const descricao = `Vagas de freela, diária, bico e temporário em ${cidade} (GO) e região, com o valor e o bairro. Candidate-se de graça pelo Publike.`;
  return {
    title: titulo(cidade),
    description: descricao,
    alternates: { canonical: caminho },
    openGraph: {
      images: [IMAGEM_DO_SITE],
      title: `${titulo(cidade)} · Publike`,
      description: descricao,
      url: caminho,
      type: "website",
    },
    robots: bicosNoGoogle(cidade, vagas.length) ? undefined : { index: false, follow: true },
  };
}

export function PaginaDosBicos({ cidade }: { cidade: string }) {
  return (
    <Container className="py-8 sm:py-10">
      <DadosEstruturados
        dados={[
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
              {
                "@type": "ListItem",
                position: 2,
                name: `Vagas em ${cidade}`,
                item: `${SITE_URL}${caminhoDaBusca("vaga", cidade)}`,
              },
              {
                "@type": "ListItem",
                position: 3,
                name: "Freelancer e diárias",
                item: `${SITE_URL}${caminhoDosBicos(cidade)}`,
              },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: PERGUNTAS.map((q) => ({
              "@type": "Question",
              name: q.p,
              acceptedAnswer: { "@type": "Answer", text: q.r },
            })),
          },
        ]}
      />
      <nav aria-label="Você está em" className="text-body-sm text-ink-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/" className="hover:text-ink hover:underline">
              Início
            </Link>
          </li>
          <ChevronRight aria-hidden className="size-4" />
          <li>
            <Link href={caminhoDaBusca("vaga", cidade)} className="hover:text-ink hover:underline">
              Vagas em {cidade}
            </Link>
          </li>
          <ChevronRight aria-hidden className="size-4" />
          <li aria-current="page">Freelancer e diárias</li>
        </ol>
      </nav>
      <h1 className="mt-3 max-w-4xl text-h2 sm:text-h1">{titulo(cidade)}</h1>
      <Vagas cidade={cidade} />

      <section
        aria-labelledby="vitrine"
        className="mt-10 flex max-w-3xl flex-col gap-3 rounded-lg border border-line bg-surface-100 p-5"
      >
        <h2 id="vitrine" className="flex items-center gap-2 text-h3">
          <Store aria-hidden className="size-5 text-cerrado-text" />É freelancer? Deixe os clientes acharem você
        </h2>
        <p className="text-body">
          Na vitrine de serviços do Publike, você mostra o que faz, quanto cobra, fotos dos trabalhos e os bairros onde
          atende. Quem mora perto e precisa de alguém pede o serviço, e o WhatsApp aparece para os dois quando você
          aceita. Grátis.
        </p>
        <div>
          <BotaoLink href="/profissionais" variante="primario">
            Montar minha vitrine grátis
          </BotaoLink>
        </div>
      </section>

      <section aria-labelledby="perguntas" className="mt-12 max-w-3xl">
        <h2 id="perguntas" className="text-h3">
          Perguntas frequentes
        </h2>
        <dl className="mt-3 flex flex-col gap-4">
          {PERGUNTAS.map((q) => (
            <div key={q.p}>
              <dt className="text-label">{q.p}</dt>
              <dd className="mt-1 text-body text-ink-muted">{q.r}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-body">
          Para ideias de bico e como combinar bem o serviço, leia{" "}
          <Link href="/conteudos/renda-extra-bicos-goiania" className="font-semibold underline underline-offset-2">
            Renda extra em Goiânia: bicos, diárias e freelances perto de casa
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="para-quem-contrata" className="mt-10 max-w-3xl rounded-lg border border-line p-5">
        <h2 id="para-quem-contrata" className="text-h3">
          Precisa de alguém para uma diária ou um evento?
        </h2>
        <p className="mt-2 text-body">
          Publique a vaga de graça, com o valor da diária. Quem mora perto se candidata e você escolhe com quem
          conversar.
        </p>
        <div className="mt-4">
          <BotaoLink href="/publicar">Publicar vaga grátis</BotaoLink>
        </div>
      </section>

      <section aria-labelledby="outras-cidades" className="mt-10">
        <h2 id="outras-cidades" className="text-h3">
          Freelancer e diárias em outras cidades
        </h2>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-body-sm">
          {CIDADES_PRINCIPAIS.filter((c) => c !== cidade).map((c) => (
            <li key={c}>
              <Link href={caminhoDosBicos(c)} className="underline underline-offset-2 hover:text-terra-text">
                {c}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}

async function Vagas({ cidade }: { cidade: string }) {
  const [vagas, agora] = await Promise.all([vagasDosBicos(cidade), agoraDaPaginaPublica()]);
  const diaria = valorDasDiarias(vagas);
  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-ink-muted">
        <span>
          {vagas.length === 0
            ? `Nenhuma vaga de freela, diária ou temporária no ar em ${cidade} e região agora.`
            : `Freelas, diárias, bicos e vagas temporárias em ${cidade} e região. Tocar em Quero esta vaga é se candidatar, de graça.`}
        </span>
        <AvisarBusca caminho="/?tipo=vaga&regime=diaria" salvaId={null} logado={false} />
      </div>
      {diaria && (
        <p className="mt-3 max-w-3xl text-body">
          Nas diárias no ar no Publike em {cidade} e região, o valor do meio é{" "}
          <strong>{formatarMoeda(diaria.mediana)} por dia</strong>, de {formatarMoeda(diaria.menor)} a{" "}
          {formatarMoeda(diaria.maior)}.
        </p>
      )}
      {vagas.length > 0 ? (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {vagas.slice(0, CARTOES_INTEIROS).map((a) => (
            <li key={a.id} className="grid">
              <CardAnuncio anuncio={a} agora={agora} usuarioId={null} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-body">
          Toque em “Me avise de vagas assim” e o Publike avisa quando abrir. Enquanto isso, veja{" "}
          <Link href={caminhoDaBusca("vaga", cidade)} className="font-semibold underline underline-offset-2">
            todas as vagas em {cidade}
          </Link>
          .
        </p>
      )}
      <ListaLeveDeAnuncios anuncios={vagas.slice(CARTOES_INTEIROS)} agora={agora} titulo="Mais vagas assim" />
    </>
  );
}
