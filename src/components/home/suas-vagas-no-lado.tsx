import { Plus } from "lucide-react";
import Link from "next/link";
import { listaDeQuemEspera } from "@/lib/espera";
import { plural } from "@/lib/formato";
import { quemEsperaAEmpresa } from "@/lib/servidor/quem-espera";

const QUANTAS = 8;

/**
 * À direita do Início da empresa, no lugar de "Contratando perto de você" e do mapa (as vagas das outras empresas: a
 * concorrência de quem contrata; 04/12/2026, Marcelo: o Início "carregado demais"): as vagas no ar, as que têm gente
 * esperando antes, com quantos esperam (somados, o número da saudação, do "Para fazer" e do menu Candidatos; por
 * isso entra também a vaga fora do ar com gente esperando). Tocar na vaga com gente esperando abre a lista dessas
 * pessoas.
 */
export async function SuasVagasNoLado() {
  const q = await quemEsperaAEmpresa();
  return (
    <section
      aria-labelledby="suas-vagas-no-lado"
      className="flex flex-col gap-2 rounded-lg border border-line bg-surface-200 p-4 shadow-card"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="suas-vagas-no-lado" className="font-display text-[18px] leading-6 font-bold">
          Suas vagas
        </h2>
        {q.vagas.length > 0 && (
          <Link
            href="/painel/anuncios?tipo=vaga"
            className="text-label text-ink-muted underline underline-offset-2 hover:text-ink"
          >
            Gerenciar
          </Link>
        )}
      </div>
      {q.vagas.length === 0 ? (
        <>
          <p className="text-body-sm text-ink-muted">Nenhuma vaga no ar agora.</p>
          <Link
            href="/publicar"
            className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-md bg-terra px-3.5 text-label text-on-terra hover:bg-terra-hover"
          >
            <Plus aria-hidden className="size-4" />
            Publicar vaga
          </Link>
        </>
      ) : (
        <ul className="flex flex-col">
          {q.vagas.slice(0, QUANTAS).map((v) => {
            const estado = v.prazo?.estado;
            const atraso = estado === "suspensa" ? " · Suspensa" : estado === "devagar" ? " · Responde devagar" : "";
            return (
              <li key={v.id} className="border-t border-line first:border-t-0">
                <Link
                  href={v.esperam ? listaDeQuemEspera(v.id) : `/painel/anuncio/${v.id}`}
                  className="-mx-2 flex flex-col gap-0.5 rounded-md px-2 py-2.5 transition-colors hover:bg-surface-300"
                >
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 truncate text-body-sm font-semibold text-ink">{v.titulo}</span>
                    {v.fora && <span className="shrink-0 text-caption text-ink-muted">{v.fora}</span>}
                  </span>
                  <span
                    className={`text-caption ${v.esperam ? "font-semibold text-terra-text" : "text-ink-muted"}`}
                  >
                    {v.esperam
                      ? `${plural(v.esperam, "pessoa espera", "pessoas esperam")}${atraso}`
                      : v.candidatos
                        ? `${plural(v.candidatos, "candidato", "candidatos")}, nenhum esperando`
                        : "Sem candidatos ainda"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {q.vagas.length > QUANTAS && (
        <Link
          href="/painel/anuncios?tipo=vaga"
          className="self-start text-label text-ink-muted underline underline-offset-2 hover:text-ink"
        >
          Ver as {q.vagas.length}
        </Link>
      )}
    </section>
  );
}
