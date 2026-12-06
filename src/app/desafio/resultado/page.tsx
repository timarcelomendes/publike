import { Star } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Figurinha, SeloDourado } from "@/components/desafio/pecas";
import { PostarNoStatus } from "@/components/desafio/postar-no-status";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { obterUsuario } from "@/lib/dados";
import { funcaoDoDesafio, funcaoNaFrase, notaComVirgula } from "@/lib/desafio";
import { meuAlbum } from "@/lib/servidor/desafio-dados";

export const metadata: Metadata = { title: "Resultado do desafio", robots: { index: false } };

// O resultado do domingo (o aviso das 18h leva para cá): a posição em cada situação da última semana fechada e, para
// quem ganhou, a dourada com o "Postar no status" (o link do desafio; a imagem do status fica para a fase 2).

export default function PaginaResultado() {
  return (
    <Container className="py-6 sm:py-10">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <Suspense fallback={<Esqueleto className="h-96" />}>
          <Resultado />
        </Suspense>
      </div>
    </Container>
  );
}

async function Resultado() {
  if (!(await obterUsuario())) redirect("/entrar?next=/desafio/resultado");
  const album = (await meuAlbum()) ?? [];
  const fechadas = album.filter((a) => a.fechada);
  const semana = fechadas[0]?.semana;
  if (!semana) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-lg bg-surface-200 p-8 text-center shadow-card">
        <h1 className="text-h2">O resultado sai no domingo, às 18h</h1>
        <p className="text-body text-ink-muted">Responda as situações da semana para entrar na disputa da dourada.</p>
        <BotaoLink href="/desafio" variante="primario">
          Ver o desafio da semana
        </BotaoLink>
      </section>
    );
  }
  const daSemana = fechadas.filter((a) => a.semana === semana);
  const dourada = daSemana.find((a) => a.dourada);
  return (
    <>
      {dourada ? (
        <section className="flex flex-col items-center gap-4 rounded-lg bg-surface-200 p-6 text-center shadow-card">
          <div className="w-32 animate-[colar_.6s_ease-out_both] motion-reduce:animate-none">
            <Figurinha numero={dourada.numero} titulo={dourada.titulo} nota={notaComVirgula(dourada.nota_final)} dourada />
          </div>
          <h1 className="font-display text-h1">Você ganhou a dourada!</h1>
          <p className="text-body text-ink-muted">
            Sua resposta ficou entre as melhores de {funcaoNaFrase(dourada.funcao)} da semana. O selo
            já está no seu currículo, e as empresas veem.
          </p>
          <SeloDourado funcao={dourada.funcao} />
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <PostarNoStatus
              respostaId={dourada.resposta_id}
              texto={`Ganhei a figurinha dourada no Desafio Publike: fiquei entre as melhores respostas de ${funcaoNaFrase(dourada.funcao)} da semana. Topa resolver também?`}
              className="sm:flex-1"
            />
            <BotaoLink href="/perfil/curriculo" variante="secundario" className="sm:flex-1">
              Ver meu currículo
            </BotaoLink>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-2">
          <h1 className="font-display text-h1">O resultado da semana</h1>
          <p className="text-body text-ink-muted">
            Desta vez a dourada ficou com outras respostas. Veja o que faltou e tente de novo na segunda, às 12h.
          </p>
        </section>
      )}
      <ul className="flex flex-col gap-3">
        {daSemana.map((a) => (
          <li key={a.resposta_id} className="flex flex-col gap-2 rounded-lg bg-surface-200 p-4 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label">
                {a.titulo} · {funcaoDoDesafio(a.funcao).curto}
              </span>
              {a.dourada && <Star aria-label="Dourada" className="size-4 fill-ipe text-ipe" />}
            </div>
            <p className="text-body tabular-nums">
              Nota final {notaComVirgula(a.nota_final)}
              {a.posicao && a.total ? ` · ${a.posicao}º de ${a.total}` : ""}
            </p>
            {a.faltou && !a.dourada && <p className="text-body-sm text-ink-muted">O que faltou: {a.faltou}</p>}
          </li>
        ))}
      </ul>
      <BotaoLink href="/desafio/album" variante="secundario">
        Ver o meu álbum
      </BotaoLink>
    </>
  );
}
