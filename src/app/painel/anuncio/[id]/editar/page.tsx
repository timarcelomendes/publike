import type { Metadata } from "next";
import Link from "@/components/link";
import { diaADiaDasVagas } from "@/lib/servidor/jeito-de-trabalhar";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FormAnuncio } from "@/components/form-anuncio";
import { CabecalhoDaVaga } from "@/components/painel/cabecalho-da-vaga";
import { SoComSupabase } from "@/components/so-com-supabase";
import { Aviso, Esqueleto } from "@/components/ui/basicos";
import { MODO_DEMO } from "@/lib/config";
import { ajudaDaIADisponivel, obterAnuncio, obterMeuPerfil } from "@/lib/dados";
import { exigirUsuario } from "@/lib/sessao";
import { comecaJaDaVaga, sempreAbertaDaVaga } from "@/lib/servidor/comeca-ja";
import { contatoPorDaVaga } from "@/lib/servidor/contato-por";
import { valoresDoAnuncio } from "@/lib/valores-anuncio";
import { obterTriagem } from "@/lib/servidor/triagem";
import { clienteDaVaga, clientesParaVaga } from "@/lib/servidor/clientes";
import { funcaoSalvaDaVaga } from "@/lib/servidor/funcao";

export const metadata: Metadata = { title: "Editar anúncio" };

export default function EditarAnuncio({ params }: PageProps<"/painel/anuncio/[id]/editar">) {
  return (
    <div>
      <Suspense fallback={<Esqueleto className="h-[60rem] w-full max-w-3xl rounded-lg" />}>
        <Conteudo params={params} />
      </Suspense>
    </div>
  );
}

async function Conteudo({ params }: { params: PageProps<"/painel/anuncio/[id]/editar">["params"] }) {
  if (MODO_DEMO) return <SoComSupabase />;
  const { id } = await params;
  const usuario = await exigirUsuario(`/painel/anuncio/${id}/editar`);
  const [anuncio, ia, perfil] = await Promise.all([obterAnuncio(id), ajudaDaIADisponivel(), obterMeuPerfil()]);
  if (!anuncio || anuncio.autor_id !== usuario.id) notFound();
  // os serviços são editados juntos, no cadastro "Meus serviços"
  if (anuncio.tipo === "servico") redirect("/painel/servicos");
  const agencia = anuncio.autor_tipo === "agencia";
  const [triagem, cliente, comecaJa, funcao, contatoPor, diaADia, sempreAberta] = await Promise.all([
    obterTriagem(id),
    agencia ? clienteDaVaga(id) : null,
    comecaJaDaVaga(id),
    funcaoSalvaDaVaga(id),
    contatoPorDaVaga(id),
    diaADiaDasVagas([id]),
    sempreAbertaDaVaga(id),
  ]);
  // a lista de clientes traz o desta vaga, mesmo arquivado
  const clientes = agencia ? await clientesParaVaga(cliente) : null;

  return (
    <>
      <div className="mb-6">
        <CabecalhoDaVaga anuncio={anuncio} aba="editar" />
      </div>
      <div className="max-w-3xl">
        {anuncio.status === "removido" ? (
          <Aviso tipo="alerta" titulo="Este anúncio foi removido pela moderação">
            <p>
              Ele não pode mais ser alterado.{" "}
              <Link href={`/anuncio/${anuncio.id}#moderacao`} className="underline underline-offset-2">
                Não concorda? Fale com a moderação
              </Link>
            </p>
          </Aviso>
        ) : anuncio.status === "em_analise" ? (
          <Aviso tipo="alerta" titulo="Este anúncio está com a moderação">
            Ele não pode ser alterado até a moderação analisar as denúncias.
          </Aviso>
        ) : (
          <FormAnuncio
            ia={ia}
            agencia={agencia}
            contatoAgencia={perfil ? { whatsapp: perfil.whatsapp, email: perfil.email } : null}
            clientes={clientes}
            enderecoPublico={anuncio.autor_tipo !== "pessoa"}
            inicial={{
              ...valoresDoAnuncio(anuncio, { triagem }),
              cliente_id: clientes ? cliente : null,
              comeca_ja: comecaJa,
              sempre_aberta: sempreAberta,
              funcao,
              contato_por: contatoPor,
              dia_a_dia: diaADia.get(id) ?? [],
            }}
          />
        )}
      </div>
    </>
  );
}
