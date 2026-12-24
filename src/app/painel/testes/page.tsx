import { ClipboardCheck, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { CabecalhoDaPagina } from "@/components/painel/cabecalho-da-pagina";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { FaixaExperimento, OfertaRecurso } from "@/components/recurso-pago";
import { SeloCortesia } from "@/components/selo-cortesia";
import { SoComSupabase } from "@/components/so-com-supabase";
import { comVaga, vagaDaVolta } from "@/components/testes/voltar-para-vaga";
import { Aviso } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { MODO_DEMO } from "@/lib/config";
import { recursosPagos } from "@/lib/dados";
import { bibliotecaDeTestes } from "@/lib/servidor/testes";
import { exigirUsuario } from "@/lib/sessao";
import { NAO_E_PSICOLOGICO } from "@/lib/testes";
import { agoraDaRequisicao } from "@/lib/tempo";
import { marcaDoRecurso } from "@/lib/recursos-pagos";

export const metadata: Metadata = { title: "Teste Prático" };

// A biblioteca de testes (migração 20261204120000): os da Publike e os da casa. Na vaga, em Testes da vaga.

export default function Testes({ searchParams }: PageProps<"/painel/testes">) {
  return (
    <Suspense fallback={<EsqueletoLista />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

function Linha({
  href,
  titulo,
  descricao,
  questoes,
  extra,
}: {
  href: string;
  titulo: string;
  descricao: string | null;
  questoes: number;
  extra?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex flex-col gap-0.5 rounded-lg border border-line bg-surface-200 p-4 hover:bg-surface-300"
      >
        <span className="text-label">{titulo}</span>
        <span className="text-body-sm text-ink-muted">
          {questoes} {questoes === 1 ? "questão" : "questões"}
          {extra ? ` · ${extra}` : ""}
          {descricao ? ` · ${descricao}` : ""}
        </span>
      </Link>
    </li>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/painel/testes">["searchParams"] }) {
  if (MODO_DEMO) return <SoComSupabase />;
  const sp = await searchParams;
  const usuario = await exigirUsuario("/painel/testes");
  // veio dos testes de uma vaga: a volta para ela, e os links daqui levam a vaga junto
  const [biblioteca, vaga, recursos, agora] = await Promise.all([
    bibliotecaDeTestes(),
    vagaDaVolta(sp.vaga, usuario.id),
    recursosPagos(),
    agoraDaRequisicao(),
  ]);
  // recurso pago: sem ele, a oferta dos 15 dias grátis (migração 20261215120000)
  const cabecalho = (
    <CabecalhoDaPagina
      voltar={vaga ? { href: `/painel/anuncio/${vaga.id}/testes`, nome: `Testes da vaga: ${vaga.titulo}` } : undefined}
      titulo="Teste Prático"
      selo={recursos?.testes.liberado ? <SeloCortesia texto={marcaDoRecurso(recursos?.testes, agora).longo} /> : undefined}
      descricao="Ponha um teste na vaga e quem curtir faz pelo celular. Você vê o resultado no quadro de cada vaga, em Teste Prático."
    />
  );
  if (recursos && !recursos.testes.liberado) {
    return (
      <div className="flex flex-col gap-6">
        {cabecalho}
        <OfertaRecurso recurso="testes" estado={recursos.testes} />
      </div>
    );
  }
  if (biblioteca === null) {
    return (
      <div className="flex flex-col gap-6">
        {cabecalho}
        <Aviso tipo="alerta" titulo="Os testes ainda não estão disponíveis">
          Tente de novo em instantes.
        </Aviso>
      </div>
    );
  }
  const publike = biblioteca.filter((m) => !m.da_casa);
  const casa = biblioteca.filter((m) => m.da_casa);
  return (
    <div className="flex flex-col gap-6">
      {cabecalho}
      <FaixaExperimento recurso="testes" estado={recursos?.testes} agora={agora} />

      <section aria-labelledby="titulo-publike" className="flex flex-col gap-3">
        <h3 id="titulo-publike" className="flex items-center gap-2 text-h3">
          <ClipboardCheck aria-hidden className="size-5 text-ink-muted" />
          Da Publike
        </h3>
        {publike.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {publike.map((m) => (
              <Linha
                key={m.id}
                href={comVaga(`/painel/testes/${m.id}`, vaga)}
                titulo={m.titulo}
                descricao={m.descricao}
                questoes={m.questoes}
                extra={m.tipo === "situacoes" ? "por competência" : "acertos de 0 a 10"}
              />
            ))}
          </ul>
        ) : (
          <p className="text-body-sm text-ink-muted">Os testes da Publike estão em revisão e aparecem aqui em breve.</p>
        )}
      </section>

      <section aria-labelledby="titulo-casa" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="titulo-casa" className="text-h3">
            Da sua empresa
          </h3>
          <BotaoLink href={comVaga("/painel/testes/novo", vaga)} tamanho="sm">
            <Plus aria-hidden />
            Criar teste
          </BotaoLink>
        </div>
        {casa.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {casa.map((m) => (
              <Linha
                key={m.id}
                href={comVaga(`/painel/testes/${m.id}`, vaga)}
                titulo={m.titulo}
                descricao={m.descricao}
                questoes={m.questoes}
              />
            ))}
          </ul>
        ) : (
          <p className="text-body-sm text-ink-muted">
            Crie as perguntas que só a sua empresa sabe fazer: o cardápio da casa, o produto que vocês vendem.
          </p>
        )}
      </section>
      <p className="text-body-sm text-ink-muted">{NAO_E_PSICOLOGICO}</p>
    </div>
  );
}
