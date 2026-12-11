import { Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { FUNCOES_DESAFIO, funcaoDoDesafio, notaComVirgula, type FigurinhaDoAlbum, type SituacaoDoBanco } from "@/lib/desafio";
import { plural } from "@/lib/formato";
import type { CartasJogadas } from "@/lib/servidor/desafio-dados";

// O treino (11/12/2026, claude/plano-desafio-banco-pontos-e-ranking.md; Marcelo: "o usuario pode fazer quantas
// quiserem"): as outras situações do banco da área, para jogar a qualquer hora. Cada uma vale uma vez (a figurinha e a
// nota); a dourada é só da da semana. As que a pessoa ainda não jogou vêm primeiro.

export function ParaTreinar({
  banco,
  area,
  album,
  jogadas,
  empresa,
}: {
  banco: SituacaoDoBanco[];
  /** a área que a pessoa está vendo (a do seletor, ou a do currículo) */
  area: string;
  album: FigurinhaDoAlbum[] | null;
  jogadas: CartasJogadas[] | null;
  /** quem contrata: vê as situações, sem o convite a jogar */
  empresa: boolean;
}) {
  const daArea = banco.filter((s) => s.funcao === area && !s.da_semana);
  const outras = FUNCOES_DESAFIO.filter((f) => f.id !== area && banco.some((s) => s.funcao === f.id));
  if (!daArea.length && !outras.length) return null;
  const notas = new Map((album ?? []).map((a) => [a.situacao_id, Number(a.nota)]));
  const cartas = new Map((jogadas ?? []).map((j) => [j.situacao_id, j]));
  const feita = (s: SituacaoDoBanco) => notas.has(s.id) || cartas.has(s.id);
  const ordem = [...daArea].sort((a, b) => Number(feita(a)) - Number(feita(b)) || a.numero - b.numero);
  const nome = funcaoDoDesafio(area).nome;
  const faltam = daArea.filter((s) => !feita(s)).length;

  return (
    <section id="para-treinar" aria-labelledby="para-treinar-titulo" className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="para-treinar-titulo" className="text-h2">
          Para treinar
        </h2>
        <p className="text-body-sm text-ink-muted">
          {empresa
            ? `As situações de ${nome.toLowerCase()} que quem procura trabalho pode jogar a qualquer hora.`
            : `${nome}: ${
                daArea.length
                  ? faltam
                    ? `${plural(faltam, "situação", "situações")} para jogar quando quiser`
                    : "você jogou todas. Novas entram toda semana"
                  : "por enquanto, só a situação da semana. Novas entram toda semana"
              }. Cada uma vale a figurinha e a nota; a dourada é da situação da semana.`}
        </p>
      </div>

      {ordem.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {ordem.map((s) => {
            const nota = notas.get(s.id);
            const jogada = cartas.get(s.id);
            return (
              <li key={s.id}>
                <Link
                  href={`/desafio/${s.id}`}
                  className="flex h-full items-center gap-3 rounded-lg bg-surface-200 p-3 shadow-card transition-colors hover:bg-surface-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {/* o número da figurinha, no amarelo do cartaz (o cartaz inteiro não cabe na lista do celular) */}
                  <span
                    aria-hidden
                    className="flex size-12 shrink-0 -rotate-3 items-center justify-center rounded-md bg-ipe font-display text-h3 font-extrabold text-on-ipe tabular-nums"
                  >
                    {String(s.numero).padStart(2, "0")}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-label">{s.titulo}</span>
                    <span className="text-body-sm text-ink-muted">
                      {nota !== undefined || jogada ? (
                        <span className="inline-flex items-center gap-1 text-cerrado-text">
                          <Check aria-hidden className="size-3.5" />
                          {[
                            jogada ? `${jogada.acertos}/${jogada.total} cartas` : null,
                            nota !== undefined ? `nota ${notaComVirgula(nota)}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      ) : s.jogadas ? (
                        plural(s.jogadas, "pessoa jogou", "pessoas jogaram")
                      ) : (
                        "Ninguém jogou ainda"
                      )}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {outras.length > 0 && (
        <nav aria-label="Treinar em outra área" className="flex flex-wrap items-center gap-2">
          <span className="text-body-sm text-ink-muted">Outras áreas:</span>
          {outras.map((f) => (
            <Link
              key={f.id}
              href={`/desafio?area=${f.id}#para-treinar`}
              className="rounded-pill border border-line px-3 py-1.5 text-body-sm transition-colors hover:bg-surface-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {f.curto}
            </Link>
          ))}
        </nav>
      )}
    </section>
  );
}
