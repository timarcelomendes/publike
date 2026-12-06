import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Figurinha, SeloDourado } from "@/components/desafio/pecas";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { obterUsuario } from "@/lib/dados";
import { FIGURINHAS_POR_ALBUM, FUNCOES_DESAFIO, nomeDaReferencia, notaComVirgula, tempoNaFuncao } from "@/lib/desafio";
import { meuAlbum, minhasDicas } from "@/lib/servidor/desafio-dados";

export const metadata: Metadata = { title: "Meu álbum do desafio", robots: { index: false } };

// O álbum: um por função, com 12 figurinhas (uma por semana). A dourada fica no currículo por 6 meses.

export default function PaginaAlbum() {
  return (
    <Container className="py-6 sm:py-10">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <h1 className="font-display text-h1">Meu álbum</h1>
        <Suspense fallback={<Esqueleto className="h-96" />}>
          <Album />
        </Suspense>
      </div>
    </Container>
  );
}

async function Album() {
  if (!(await obterUsuario())) redirect("/entrar?next=/desafio/album");
  const [album, dicas] = await Promise.all([meuAlbum().then((a) => a ?? []), minhasDicas()]);
  if (!album.length) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-lg bg-surface-200 p-8 text-center shadow-card">
        <h2 className="text-h2">Seu álbum está vazio</h2>
        <p className="text-body text-ink-muted">Cada situação que você responde vira uma figurinha. Comece pela desta semana.</p>
        <BotaoLink href="/desafio" variante="primario">
          Ver o desafio da semana
        </BotaoLink>
      </section>
    );
  }
  const funcoes = FUNCOES_DESAFIO.filter((f) => album.some((a) => a.funcao === f.id));
  return (
    <div className="flex flex-col gap-8">
      {funcoes.map((f) => {
        const minhas = album.filter((a) => a.funcao === f.id);
        const porNumero = new Map(minhas.map((a) => [a.numero, a]));
        const dourada = minhas.some((a) => a.dourada);
        return (
          <section key={f.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-h2">{f.nome}</h2>
              <span className="text-label text-ink-muted tabular-nums">
                {Math.min(minhas.length, FIGURINHAS_POR_ALBUM)} de {FIGURINHAS_POR_ALBUM}
              </span>
            </div>
            {dourada && <SeloDourado funcao={f.id} className="self-start" />}
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {Array.from({ length: FIGURINHAS_POR_ALBUM }, (_, i) => {
                const a = porNumero.get(i + 1);
                return (
                  <li key={i}>
                    <Figurinha
                      numero={i + 1}
                      titulo={a?.titulo}
                      nota={a ? notaComVirgula(a.nota_final ?? a.nota) : undefined}
                      dourada={a?.dourada}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {dicas.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-h2">Dicas de quem é da área</h2>
          <ul className="flex flex-col gap-2">
            {dicas.map((d) => (
              <li key={d.criada_em + d.texto} className="flex flex-col gap-1 rounded-md bg-surface-200 p-4 shadow-card">
                <p className="text-body">“{d.texto}”</p>
                <p className="text-body-sm text-ink-muted">
                  Em {album.find((a) => a.resposta_id === d.resposta_id)?.titulo ?? "uma resposta sua"} ·{" "}
                  {nomeDaReferencia(d.funcao)}, {tempoNaFuncao(d.meses)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
