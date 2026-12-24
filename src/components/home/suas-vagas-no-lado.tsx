import { Plus } from "lucide-react";
import Link from "@/components/link";
import type { CSSProperties } from "react";
import { listaDeQuemEspera } from "@/lib/espera";
import { plural } from "@/lib/formato";
import { quemEsperaAEmpresa, type VagaQueEspera } from "@/lib/servidor/quem-espera";

const QUANTAS = 8;

// o tíquete de cada vaga, menor que o da linha do tempo: o canhoto com quantos se candidataram
const TIQUETE = { "--canhoto": "84px", "--furo": "7px" } as CSSProperties;

/** Como a vaga está: quem espera você (em terra, com o prazo), em dia (em verde) ou ainda sem ninguém. */
function Estado({ v }: { v: VagaQueEspera }) {
  const prazo = v.prazo?.estado === "suspensa" ? "Suspensa" : v.prazo?.estado === "devagar" ? "Responde devagar" : null;
  const [cor, ponto, texto] = v.esperam
    ? ["text-terra-text", "bg-terra", `${plural(v.esperam, "espera", "esperam")} você${prazo ? ` · ${prazo}` : ""}`]
    : v.candidatos
      ? ["text-cerrado-text", "bg-cerrado", "Em dia"]
      : ["text-ink-muted", "bg-line-strong", "Sem candidatos ainda"];
  return (
    <span className={`flex items-start gap-1.5 text-[12px] leading-4 font-semibold ${cor}`}>
      <span aria-hidden className={`mt-[5px] size-1.5 shrink-0 rounded-pill ${ponto}`} />
      {texto}
    </span>
  );
}

/**
 * À direita do Início da empresa, no lugar de "Contratando perto de você" e do mapa (as vagas das outras empresas: a
 * concorrência de quem contrata; 04/12/2026, Marcelo: o Início "carregado demais"): as vagas no ar, as que têm gente
 * esperando antes, com quantos esperam (somados, o número da saudação, do "Para fazer" e do menu Candidatos; por
 * isso entra também a vaga fora do ar com gente esperando). Tocar na vaga com gente esperando abre a lista dessas
 * pessoas. Cada vaga é um tíquete pequeno, como os da linha do tempo, com quantos se candidataram no canhoto
 * (04/12/2026, Marcelo: "está pobre").
 */
export async function SuasVagasNoLado() {
  const q = await quemEsperaAEmpresa();
  if (q.vagas.length === 0) {
    return (
      <section
        aria-labelledby="suas-vagas-no-lado"
        className="flex flex-col gap-2 rounded-lg border border-line bg-surface-200 p-4 shadow-card"
      >
        <h2 id="suas-vagas-no-lado" className="font-display text-[18px] leading-6 font-bold">
          Suas vagas
        </h2>
        <p className="text-body-sm text-ink-muted">Nenhuma vaga no ar agora.</p>
        <Link
          href="/publicar"
          className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-md bg-terra px-3.5 text-label text-on-terra hover:bg-terra-hover"
        >
          <Plus aria-hidden className="size-4" />
          Publicar vaga
        </Link>
      </section>
    );
  }
  return (
    <section aria-labelledby="suas-vagas-no-lado" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="suas-vagas-no-lado" className="flex items-center gap-2 font-display text-[18px] leading-6 font-bold">
          Suas vagas
          {q.noAr > 0 && (
            <span className="rounded-pill bg-tom-vaga px-2 font-sans text-[13px] leading-6 font-bold text-terra-text tabular-nums">
              {q.noAr}
              <span className="sr-only"> no ar</span>
            </span>
          )}
        </h2>
        <Link
          href="/painel/anuncios?tipo=vaga"
          className="text-label text-ink-muted underline underline-offset-2 hover:text-ink"
        >
          Gerenciar
        </Link>
      </div>
      <ul className="flex flex-col gap-2">
        {q.vagas.slice(0, QUANTAS).map((v) => (
          <li key={v.id}>
            <Link
              href={v.esperam ? listaDeQuemEspera(v.id) : `/painel/anuncio/${v.id}`}
              style={TIQUETE}
              className="tiquete tiquete-pequeno grid min-w-0 grid-cols-[minmax(0,1fr)_var(--canhoto)] rounded-[14px] transition-[filter] [--tom:var(--pk-tom-vaga)] hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <span aria-hidden className="tiquete-fundo" />
              <span aria-hidden className="tiquete-picote" />
              <span className="flex min-w-0 flex-col gap-1 py-2.5 pr-2.5 pl-3">
                <span className="line-clamp-2 text-body-sm leading-5 font-semibold text-ink">
                  {v.titulo}
                  {v.fora && <span className="ml-1.5 text-caption font-semibold text-ink-muted">{v.fora}</span>}
                </span>
                <Estado v={v} />
              </span>
              {/* o canhoto: quantos se candidataram */}
              <span className="flex flex-col items-center justify-center px-1.5 text-center">
                <span className="font-display text-[20px] leading-6 font-extrabold text-ink tabular-nums">
                  {v.candidatos}
                </span>
                <span className="text-[11px] leading-[14px] font-semibold text-ink-muted">
                  {v.candidatos === 1 ? "candidato" : "candidatos"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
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
