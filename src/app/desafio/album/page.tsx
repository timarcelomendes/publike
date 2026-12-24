import { ArrowRight, Check, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { EspacoDaFigurinha, Figurinha, MaisFigurinhas, SeloDourado } from "@/components/desafio/pecas";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { obterUsuario } from "@/lib/dados";
import {
  FUNCOES_DESAFIO,
  nomeDaReferencia,
  notaComVirgula,
  tempoNaFuncao,
  type SituacaoDaSemana,
} from "@/lib/desafio";
import { plural } from "@/lib/formato";
import {
  meuAlbum,
  minhasCartas,
  meusPontos,
  minhasDicas,
  proximoDesafio,
  situacoesDaSemana,
  situacoesDoBanco,
} from "@/lib/servidor/desafio-dados";

export const metadata: Metadata = { title: "Meu álbum do desafio", robots: { index: false } };

// O álbum: um por área. Desde 11/12/2026 (o banco de situações) não tem mais o limite de 12: a área tem tantas
// figurinhas quantas situações tem no banco, e as que faltam ficam numa pilha que leva ao treino. Antes: 12 figurinhas
// (uma por semana). Jogar as cartas cola a figurinha, com os acertos; a carta
// extra dá a nota e disputa a dourada, que fica no currículo por 6 meses. Refeito em 07/12/2026 (Marcelo, com o print do
// álbum: "achando fraco"): a figurinha de papel, a semana no ar no alto (o que falta colar), o espaço da semana para
// jogar dali mesmo, o dia da próxima, o que cada figurinha rendeu e as semanas que vêm numa pilha só (11 espaços vazios
// por área deixavam a página vazia).

export default function PaginaAlbum() {
  return (
    <Container className="py-6 sm:py-10">
      <div className="mx-auto flex max-w-4xl flex-col gap-7">
        <Suspense fallback={<Esqueleto className="h-96" />}>
          <Album />
        </Suspense>
      </div>
    </Container>
  );
}

/** Uma figurinha colada: o que a resposta e as cartas renderam. */
type Colada = {
  situacaoId: string;
  numero: number;
  titulo: string;
  nota: number | null;
  acertos: number | null;
  total: number | null;
  dourada: boolean;
  fechada: boolean;
  posicao: number | null;
  participantes: number | null;
};

// as figurinhas ficam levemente tortas, como coladas à mão (a mesma figurinha, sempre do mesmo jeito)
const GIROS = [-2, 1.5, -1, 2, -1.5, 1];

const diaCurto = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

async function Album() {
  if (!(await obterUsuario())) redirect("/entrar?next=/desafio/album");
  const [album, cartas, dicas, semana, proximo, banco, pontos] = await Promise.all([
    meuAlbum().then((a) => a ?? []),
    minhasCartas().then((c) => c ?? []),
    minhasDicas(),
    situacoesDaSemana().then((s) => s ?? []),
    proximoDesafio(),
    situacoesDoBanco().then((b) => b ?? []),
    meusPontos(),
  ]);

  // as coladas, por área e número: a resposta da carta extra e as cartas da mesma situação juntas
  const porArea = new Map<string, Map<number, Colada>>();
  const colar = (funcao: string, c: Colada) => {
    const area = porArea.get(funcao) ?? new Map<number, Colada>();
    const ja = area.get(c.numero);
    area.set(
      c.numero,
      ja && ja.situacaoId === c.situacaoId
        ? {
            ...ja,
            nota: ja.nota ?? c.nota,
            acertos: ja.acertos ?? c.acertos,
            total: ja.total ?? c.total,
            dourada: ja.dourada || c.dourada,
          }
        : (ja ?? c),
    );
    porArea.set(funcao, area);
  };
  for (const a of album) {
    colar(a.funcao, {
      situacaoId: a.situacao_id,
      numero: a.numero,
      titulo: a.titulo,
      nota: Number(a.nota_final ?? a.nota),
      acertos: null,
      total: null,
      dourada: a.dourada,
      fechada: a.fechada,
      posicao: a.posicao,
      participantes: a.total,
    });
  }
  for (const c of cartas) {
    colar(c.funcao, {
      situacaoId: c.situacao_id,
      numero: c.numero,
      titulo: c.titulo,
      nota: null,
      acertos: c.acertos,
      total: c.total,
      dourada: false,
      fechada: false,
      posicao: null,
      participantes: null,
    });
  }
  const coladas = [...porArea.values()].reduce((n, m) => n + m.size, 0);
  const douradas = album.filter((a) => a.dourada).length;
  const aberta = semana.some((s) => s.aberto);
  const daSemana = new Map<string, SituacaoDaSemana>(semana.map((s) => [s.funcao, s]));
  const colada = (s: SituacaoDaSemana) => {
    const c = porArea.get(s.funcao)?.get(s.numero);
    return c && c.situacaoId === s.id ? c : null;
  };
  const areas = FUNCOES_DESAFIO.filter((f) => porArea.has(f.id));

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-h1">Meu álbum</h1>
        <p className="max-w-[62ch] text-body text-ink-muted">
          Cada situação jogada vira uma figurinha. Jogar as cartas cola a figurinha; a carta extra dá a nota. Na
          situação da semana, ela também disputa a dourada, que vai para o currículo.
        </p>
        {coladas > 0 && (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label">
            <span>{plural(coladas, "figurinha colada", "figurinhas coladas")}</span>
            {pontos && pontos.total > 0 && (
              <Link href="/desafio#ranking" className="tabular-nums underline-offset-2 hover:underline">
                {plural(pontos.total, "ponto", "pontos")}
                {pontos.posicao_mes ? ` · ${pontos.posicao_mes}º no ranking do mês` : ""}
              </Link>
            )}
            <span className="inline-flex items-center gap-1">
              <Star aria-hidden className="size-4 fill-ipe text-ipe" />
              {plural(douradas, "dourada", "douradas")}
            </span>
          </p>
        )}
      </header>

      {aberta ? (
        <EstaSemana semana={semana} colada={colada} />
      ) : (
        <p className="rounded-lg bg-surface-200 p-4 text-body-sm shadow-card">
          {proximo
            ? `As próximas figurinhas saem segunda, ${diaCurto(proximo.abreEm)}, às 12h.`
            : "As próximas figurinhas saem na segunda, às 12h."}
        </p>
      )}

      {areas.length === 0 && (
        <section className="flex flex-col items-center gap-3 rounded-lg bg-surface-200 p-8 text-center shadow-card">
          <h2 className="text-h2">Seu álbum está vazio</h2>
          <p className="text-body text-ink-muted">Jogue as cartas de uma área para colar a primeira figurinha.</p>
          <BotaoLink href="/desafio" variante="primario">
            Ver o desafio da semana
          </BotaoLink>
        </section>
      )}

      {areas.map((f) => {
        const minhas = porArea.get(f.id) ?? new Map<number, Colada>();
        const doAgora = daSemana.get(f.id);
        const proximaAqui = proximo?.areas.includes(f.id) ? proximo.abreEm : null;
        const dourada = [...minhas.values()].some((c) => c.dourada);
        // o banco da área: as que dá para jogar; as que faltam ficam na pilha, que leva ao treino
        const daArea = banco.filter((b) => b.funcao === f.id);
        const coladasAqui = [...minhas.values()].sort((a, b) => a.numero - b.numero);
        const faltam = daArea.filter((b) => !coladasAqui.some((c) => c.situacaoId === b.id));
        const total = Math.max(coladasAqui.length + faltam.length, 1);
        const jogarDaSemana = doAgora?.aberto && !coladasAqui.some((c) => c.situacaoId === doAgora.id) ? doAgora : null;
        const naPilha = faltam.filter((b) => b.id !== jogarDaSemana?.id).length;
        return (
          <section key={f.id} aria-labelledby={`area-${f.id}`} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id={`area-${f.id}`} className="text-h2">
                  {f.nome}
                </h2>
                <span className="shrink-0 text-label text-ink-muted tabular-nums">
                  {coladasAqui.length} de {total}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`Figurinhas de ${f.nome}`}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={coladasAqui.length}
                className="h-1.5 overflow-hidden rounded-pill bg-surface-300"
              >
                <div className="h-full rounded-pill bg-ipe" style={{ width: `${(coladasAqui.length / total) * 100}%` }} />
              </div>
              {dourada && <SeloDourado funcao={f.id} className="self-start" />}
            </div>
            <ul className="grid grid-cols-3 items-start gap-x-3 gap-y-4 sm:grid-cols-6 sm:gap-x-4">
              {coladasAqui.map((c, i) => (
                <li key={c.situacaoId} className="flex flex-col gap-2">
                  <div
                    style={{ "--giro": `${GIROS[i % GIROS.length]}deg` } as CSSProperties}
                    className="rotate-(--giro) transition-transform duration-200 hover:rotate-0 motion-reduce:transition-none"
                  >
                    <Figurinha
                      numero={c.numero}
                      titulo={c.titulo}
                      nota={c.nota !== null ? notaComVirgula(c.nota) : undefined}
                      acertos={c.acertos !== null && c.total ? `${c.acertos}/${c.total}` : undefined}
                      dourada={c.dourada}
                    />
                  </div>
                  {legendaDa(c, doAgora, f.id)}
                </li>
              ))}
              {/* a da semana no ar, que ainda dá para colar: joga dali mesmo */}
              {jogarDaSemana && (
                <li>
                  <Link
                    href={`/desafio?area=${f.id}&topar=1`}
                    className="block rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <EspacoDaFigurinha numero={jogarDaSemana.numero} rotulo="Jogar agora" destaque />
                  </Link>
                </li>
              )}
              {naPilha > 0 ? (
                <li>
                  <Link
                    href={`/desafio?area=${f.id}#para-treinar`}
                    className="block rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <MaisFigurinhas de={1} ate={naPilha} topo={`+${naPilha}`} rotulo="Para jogar" />
                  </Link>
                </li>
              ) : (
                !jogarDaSemana && (
                  <li>
                    <MaisFigurinhas
                      de={1}
                      ate={1}
                      topo="+"
                      proxima={proximaAqui ? diaCurto(proximaAqui) : null}
                      rotulo={proximaAqui ? undefined : "Novas toda semana"}
                    />
                  </li>
                )
              )}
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
    </>
  );
}

/** O que a figurinha rendeu, embaixo dela: a dourada, a disputa da semana, a carta extra que falta ou a posição. */
function legendaDa(c: Colada, doAgora: SituacaoDaSemana | undefined, funcao: string) {
  const classe = "text-caption leading-snug";
  if (c.dourada)
    return (
      <p className={`${classe} inline-flex items-center gap-1 font-semibold`}>
        <Star aria-hidden className="size-3.5 shrink-0 fill-ipe text-ipe" />
        No currículo
      </p>
    );
  const daSemana = doAgora?.aberto && doAgora.id === c.situacaoId;
  if (daSemana && c.nota === null)
    return (
      <Link
        href={`/desafio?area=${funcao}&topar=1`}
        className={`${classe} font-semibold text-terra-text underline-offset-2 hover:underline`}
      >
        Falta a carta{" "}
        <span className="whitespace-nowrap">
          extra <ArrowRight aria-hidden className="inline size-3.5 align-[-2px]" />
        </span>
      </Link>
    );
  if (daSemana) return <p className={`${classe} text-ink-muted`}>Disputa a dourada até domingo, 18h</p>;
  // no treino: jogou as cartas e falta a carta extra
  if (c.nota === null)
    return (
      <Link
        href={`/desafio/${c.situacaoId}`}
        className={`${classe} font-semibold text-terra-text underline-offset-2 hover:underline`}
      >
        Falta a carta{" "}
        <span className="whitespace-nowrap">
          extra <ArrowRight aria-hidden className="inline size-3.5 align-[-2px]" />
        </span>
      </Link>
    );
  if (c.fechada && c.posicao && c.participantes)
    return (
      <p className={`${classe} text-ink-muted tabular-nums`}>
        Ficou em {c.posicao}º de {c.participantes}
      </p>
    );
  return null;
}

/** A semana no ar: uma figurinha por área, com o que já foi colado e o que falta (tocar joga). */
function EstaSemana({
  semana,
  colada,
}: {
  semana: SituacaoDaSemana[];
  colada: (s: SituacaoDaSemana) => Colada | null;
}) {
  const feitas = semana.filter((s) => colada(s)).length;
  const fim = semana[0]?.fim ? diaCurto(semana[0].fim) : null;
  return (
    <section
      aria-labelledby="esta-semana"
      className="flex flex-col gap-3 rounded-lg bg-surface-200 p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="esta-semana" className="font-display text-h3">
          Esta semana: {feitas} de {semana.length}
        </h2>
        {fim && <p className="text-body-sm text-ink-muted">Até domingo, {fim}, às 18h</p>}
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {semana.map((s) => {
          const c = colada(s);
          const area = FUNCOES_DESAFIO.find((f) => f.id === s.funcao);
          return (
            <li key={s.id}>
              <Link
                href={`/desafio?area=${s.funcao}&topar=1`}
                className={`flex min-h-14 items-center gap-2 rounded-md border-2 px-2.5 py-2 transition-colors ${
                  c
                    ? "border-transparent bg-surface-300 hover:bg-surface-300/70"
                    : "border-dashed border-terra hover:bg-surface-300"
                }`}
              >
                <span
                  aria-hidden
                  className={`flex size-7 shrink-0 items-center justify-center rounded-pill ${
                    c ? "bg-cerrado text-on-cerrado" : "bg-ipe text-on-ipe"
                  }`}
                >
                  {c ? <Check className="size-4" strokeWidth={3} /> : <Star className="size-4 fill-current" />}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-label">{area?.curto ?? s.funcao}</span>
                  {/* o próximo passo, curto: a nota, a carta extra que falta ou jogar */}
                  <span
                    className={`text-body-sm ${c && c.nota !== null ? "text-ink-muted" : "font-semibold text-terra-text"}`}
                  >
                    {!c ? "Jogar" : c.nota !== null ? `Nota ${notaComVirgula(c.nota)}` : "Falta a carta extra"}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
