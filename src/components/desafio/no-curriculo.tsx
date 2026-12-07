import Link from "next/link";
import { notaComVirgula } from "@/lib/desafio";
import { cartaExtraDaSituacao } from "@/lib/desafio-cartas";
import { formatarDataCurta } from "@/lib/formato";
import { destaquesDoDesafio, referenciasDoDesafio, respostasDoCandidato } from "@/lib/servidor/desafio-dados";
import { IconeDoDesafio } from "./icone";
import { SeloDourado, SeloReferencia } from "./pecas";

/**
 * O Desafio Publike na ficha da pessoa (Talentos e Candidatos): as douradas dos últimos 6 meses e, para quem contrata, as
 * respostas que a pessoa deixou as empresas lerem (a transcrição; o áudio não fica guardado). Sem nada, não aparece.
 */
export async function DesafioNoCurriculo({ perfilId, empresa }: { perfilId: string; empresa: boolean }) {
  const [destaques, respostas, referencias] = await Promise.all([
    destaquesDoDesafio([perfilId]).then((m) => m.get(perfilId) ?? []),
    empresa ? respostasDoCandidato(perfilId) : Promise.resolve([]),
    referenciasDoDesafio([perfilId]).then((m) => m.get(perfilId) ?? []),
  ]).catch(() => [[], [], []] as const);
  if (!destaques.length && !respostas.length && !referencias.length) return null;
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4">
      <h2 className="flex items-center gap-2 text-label">
        <IconeDoDesafio aria-hidden className="size-4 text-terra-text" />
        Desafio Publike: a situação de trabalho da semana
        <Link
          href="/desafio#para-quem-contrata"
          className="ml-auto text-body-sm font-normal text-terra-text underline underline-offset-2"
        >
          O que é isso?
        </Link>
      </h2>
      {destaques.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap gap-2">
            {destaques.map((d) => (
              <SeloDourado key={d.funcao} funcao={d.funcao} />
            ))}
          </div>
          <p className="text-body-sm text-ink-muted">
            Ficou entre as melhores respostas da semana
            {destaques[0].resolvidas > 1 ? ` e já resolveu ${destaques[0].resolvidas} situações` : ""}.
          </p>
        </div>
      )}
      {referencias.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {referencias.map((r) => (
            <SeloReferencia key={r.funcao} funcao={r.funcao} />
          ))}
        </div>
      )}
      {respostas.length > 0 && (
        <ul className="flex flex-col gap-3">
          {respostas.map((r) => (
            <li key={`${r.titulo}-${r.semana}`} className="flex flex-col gap-1 border-t border-line pt-3">
              <p className="flex flex-wrap items-baseline justify-between gap-2 text-label">
                <span>
                  {r.titulo} <span className="font-normal text-ink-muted">· {r.nome_da_funcao}</span>
                </span>
                <span className="tabular-nums">Nota {notaComVirgula(r.nota)}</span>
              </p>
              {/* a carta extra que a pessoa respondeu (a situação complicou): sem ela, a resposta perde o contexto */}
              {r.situacao_id && cartaExtraDaSituacao(r.situacao_id) && (
                <p className="text-body-sm text-ink-muted">
                  <span className="font-semibold text-ink">E se…?</span> {cartaExtraDaSituacao(r.situacao_id)}
                </p>
              )}
              <p className="text-body-sm whitespace-pre-line">{r.texto}</p>
              <p className="text-body-sm text-ink-muted">Semana de {formatarDataCurta(`${r.semana}T12:00:00Z`)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
