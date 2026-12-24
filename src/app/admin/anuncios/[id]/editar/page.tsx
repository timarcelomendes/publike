import { ArrowLeft } from "lucide-react";
import { lerDiaADia } from "@/lib/jeito-de-trabalhar";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormAnuncio } from "@/components/form-anuncio";
import { Esqueleto } from "@/components/ui/basicos";
import { salvarAnuncioDaEquipe } from "@/lib/acoes/moderacao";
import { iaConfigurada } from "@/lib/ia/openai";
import { acessoDaEquipe } from "@/lib/supabase/admin";
import { UUID } from "@/lib/validacao";
import { comecaJaDaVaga, sempreAbertaDaVaga } from "@/lib/servidor/comeca-ja";
import { contatoPorDaVaga } from "@/lib/servidor/contato-por";
import { valoresDoAnuncio } from "@/lib/valores-anuncio";
import { obterTriagem } from "@/lib/servidor/triagem";
import { TemVoltarProprio } from "@/components/voltar";

export const metadata: Metadata = { title: "Corrigir anúncio" };

export default function CorrigirAnuncio({ params }: PageProps<"/admin/anuncios/[id]/editar">) {
  return (
    <div className="max-w-3xl">
      <Suspense fallback={<Esqueleto className="h-[60rem] w-full rounded-lg" />}>
        <Conteudo params={params} />
      </Suspense>
    </div>
  );
}

async function Conteudo({ params }: { params: PageProps<"/admin/anuncios/[id]/editar">["params"] }) {
  const acesso = await acessoDaEquipe("/admin/anuncios");
  if (!acesso) notFound();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { data: a } = await acesso.cliente.rpc("obter_anuncio", { p_id: id }).maybeSingle();
  if (!a) notFound();
  const [triagem, comecaJa, contatoPor, diaADia, sempreAberta] = await Promise.all([
    obterTriagem(id, acesso.cliente),
    comecaJaDaVaga(id, acesso.cliente),
    contatoPorDaVaga(id, acesso.cliente),
    // como é o dia a dia (com o cliente da equipe, que lê também a vaga em análise)
    acesso.cliente
      .from("anuncios")
      .select("dia_a_dia")
      .eq("id", id)
      .maybeSingle()
      .then((r) => lerDiaADia(r.data?.dia_a_dia)),
    sempreAbertaDaVaga(id, acesso.cliente),
  ]);

  return (
    <>
      <Link
        href={`/admin/anuncios/${id}`}
        className="inline-flex min-h-11 items-center gap-2 text-label text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        <TemVoltarProprio />
        Voltar ao anúncio
      </Link>
      <h2 className="mt-1 text-h2">Corrigir anúncio</h2>
      <p className="mt-1 mb-6 text-body-sm text-ink-muted">
        De {a.autor_nome}. Corrija só o necessário, como tirar uma exigência irregular ou um erro de digitação.
      </p>
      <FormAnuncio
        equipe
        ia={acesso.admin && iaConfigurada()}
        acaoSalvar={salvarAnuncioDaEquipe}
        agencia={a.autor_tipo === "agencia"}
        enderecoPublico={a.autor_tipo !== "pessoa"}
        inicial={{ ...valoresDoAnuncio(a, { triagem }), comeca_ja: comecaJa, sempre_aberta: sempreAberta, contato_por: contatoPor, dia_a_dia: diaADia }}
      />
    </>
  );
}
