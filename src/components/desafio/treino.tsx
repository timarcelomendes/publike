import { Check, ChevronRight } from "lucide-react";
import Link from "@/components/link";
import {
  FUNCOES_DESAFIO,
  funcaoDoDesafio,
  funcaoNaFrase,
  notaComVirgula,
  type FigurinhaDoAlbum,
  type SituacaoDoBanco,
} from "@/lib/desafio";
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

  const jogadasAqui = daArea.length - faltam;
  const proxima = ordem.find((s) => !feita(s));

  return (
    <section id="para-treinar" aria-labelledby="para-treinar-titulo" className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="para-treinar-titulo" className="text-h2">
            Desafios de {funcaoNaFrase(area)}
          </h2>
          {!empresa && daArea.length > 0 && (
            <span className="text-label text-ink-muted tabular-nums">
              {jogadasAqui} de {daArea.length} {daArea.length === 1 ? "jogado" : "jogados"}
            </span>
          )}
        </div>
        {!empresa && daArea.length > 0 && (
          <div
            role="progressbar"
            aria-label={`Desafios de ${nome} jogados`}
            aria-valuemin={0}
            aria-valuemax={daArea.length}
            aria-valuenow={jogadasAqui}
            className="h-1.5 overflow-hidden rounded-pill bg-surface-300"
          >
            <div className="h-full rounded-pill bg-ipe" style={{ width: `${(jogadasAqui / daArea.length) * 100}%` }} />
          </div>
        )}
        <p className="text-body-sm text-ink-muted">
          {empresa
            ? `As situações de ${nome.toLowerCase()} que quem procura trabalho pode jogar a qualquer hora.`
            : daArea.length
              ? faltam
                ? "Jogue quantos quiser, a qualquer hora. Cada um vale a figurinha, a nota e pontos no ranking; a dourada é da situação da semana."
                : "Você jogou todos desta área. Novos entram toda semana."
              : "Por enquanto, só a situação da semana. Novos entram toda semana."}
        </p>
        {!empresa && proxima && (
          <Link
            href={`/desafio/${proxima.id}`}
            className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-pill bg-ink px-6 font-display text-label text-surface-100 shadow-card transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.99] motion-reduce:transition-none"
          >
            Jogar a próxima: {proxima.titulo}
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        )}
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
