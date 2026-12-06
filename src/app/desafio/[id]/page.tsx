import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cartaz } from "@/components/desafio/pecas";
import { ResponderDesafio } from "@/components/desafio/responder";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { funcaoNaFrase, nomeDaReferencia } from "@/lib/desafio";
import { falaDisponivel } from "@/lib/ia/transcrever";
import {
  meuAlbum,
  minhasDicas,
  minhasReferencias,
  situacoesDaPrevia,
  situacoesDaSemana,
} from "@/lib/servidor/desafio-dados";
import { UUID } from "@/lib/validacao";

export const metadata: Metadata = {
  title: "Situação da semana · Resolve aí",
  description: "Uma situação de trabalho para você resolver em 1 minuto. A nota sai na hora.",
};

// Uma situação da semana: o cartaz, o texto e o responder (falando ou escrevendo). Quem já respondeu vê a nota.

type Parametros = Promise<{ id: string }>;

export default function PaginaSituacao({ params }: { params: Parametros }) {
  return (
    <Container className="flex max-w-2xl flex-col gap-6 py-6 sm:py-10">
      <Suspense
        fallback={
          <>
            <Esqueleto className="h-72" />
            <Esqueleto className="h-24" />
          </>
        }
      >
        <Situacao params={params} />
      </Suspense>
    </Container>
  );
}

async function Situacao({ params }: { params: Parametros }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const situacoes = await situacoesDaSemana();
  const s = situacoes?.find((x) => x.id === id);
  if (!s) {
    // a prévia da equipe: a situação que ainda não está no ar (migração 20271216120000)
    const previa = (await obterUsuario()) ? (await situacoesDaPrevia()).find((x) => x.id === id) : undefined;
    if (previa) {
      return (
        <>
          <p className="rounded-md border-2 border-dashed border-line-strong p-3 text-body-sm">
            <span className="font-semibold">Prévia da equipe.</span> Só a equipe vê esta situação agora. A nota é a que a
            IA daria de verdade, e nada fica guardado.
          </p>
          <Cartaz cartaz={previa.cartaz} funcao={previa.funcao} numero={previa.numero} className="-rotate-1" />
          <section className="flex flex-col gap-2">
            <h1 className="text-h2">{previa.titulo}</h1>
            <p className="text-body-lg">{previa.texto}</p>
          </section>
          <ResponderDesafio
            situacao={{ id: previa.id, titulo: previa.titulo, numero: previa.numero }}
            podeFalar={falaDisponivel()}
            resultadoEm="domingo, às 18h"
            guardada={null}
            previa
          />
        </>
      );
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
  const usuario = await obterUsuario();
  const [perfil, album, dicas, referencias] = usuario
    ? await Promise.all([obterMeuPerfil(), meuAlbum(), minhasDicas(), minhasReferencias()])
    : [null, null, [], []];
  const referencia = referencias.some((r) => r.funcao === s.funcao) ? nomeDaReferencia(s.funcao) : null;
  const minha = album?.find((a) => a.situacao_id === s.id) ?? null;
  const pessoa = perfil?.tipo === "pessoa";

  return (
    <>
      <Cartaz cartaz={s.cartaz} funcao={s.funcao} numero={s.numero} className="-rotate-1" />
      <section className="flex flex-col gap-2">
        <h1 className="text-h2">{s.titulo}</h1>
        <p className="text-body-lg">{s.texto}</p>
        <p className="text-body-sm text-ink-muted">Vale uma figurinha no álbum de {funcaoNaFrase(s.funcao)}.</p>
      </section>
      {!usuario ? (
        <div className="flex flex-col gap-2 rounded-lg bg-surface-200 p-5 shadow-card">
          <p className="text-body">Entre para responder e ver a sua nota na hora. É grátis.</p>
          <BotaoLink href={`/entrar?next=${encodeURIComponent(`/desafio/${s.id}`)}`} variante="primario">
            Entrar e responder
          </BotaoLink>
        </div>
      ) : !pessoa ? (
        <p className="rounded-md bg-surface-300 p-4 text-body-sm">
          O desafio é para quem procura trabalho. Quem ganha a dourada aparece com o selo nos seus candidatos e em Talentos.
        </p>
      ) : !s.aberto && !minha ? (
        <p className="rounded-md bg-surface-300 p-4 text-body-sm">
          As respostas desta semana fecharam. Volte na segunda, às 12h, para a próxima situação.
        </p>
      ) : (
        <ResponderDesafio
          situacao={{ id: s.id, titulo: s.titulo, numero: s.numero }}
          podeFalar={falaDisponivel()}
          resultadoEm="domingo, às 18h"
          referencia={referencia}
          guardada={
            minha
              ? {
                  respostaId: minha.resposta_id,
                  nota: Number(minha.nota),
                  bem: minha.bem,
                  faltou: minha.faltou,
                  texto: minha.texto,
                  empresasPodemVer: minha.empresas_podem_ver,
                  podeNasRedes: Boolean(minha.pode_nas_redes),
                  dicas: dicas.filter((d) => d.resposta_id === minha.resposta_id),
                }
              : null
          }
        />
      )}
    </>
  );
}
