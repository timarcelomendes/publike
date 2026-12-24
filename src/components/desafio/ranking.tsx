import Link from "@/components/link";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { funcaoDoDesafio, notaComVirgula } from "@/lib/desafio";
import { plural } from "@/lib/formato";
import {
  cidadesDoRanking,
  ligaDasCidades,
  meusPontos,
  rankingDoDesafio,
  type LinhaDoRanking,
} from "@/lib/servidor/desafio-dados";
import { MostrarNomeNoRanking } from "./mostrar-nome";

// O ranking (11/12/2026, claude/plano-desafio-banco-pontos-e-ranking.md; Marcelo: "o desafio é criar pontos, talvez e a
// gente cria um ranking"). A semana é por área (a do seletor, no alto da página) e vai de domingo 18h a domingo 18h, junto
// com a dourada; o mês junta todas as áreas. As cidades: a liga, que antes ficava sozinha no fim da página. Os nomes só de
// quem marca "Mostrar meu nome no ranking": tem jovem aprendiz a partir de 14 anos, e o Publike não sabe a idade.

export type AbaDoRanking = "semana" | "mes" | "cidades";

export const abaDoRanking = (v: string | undefined): AbaDoRanking =>
  v === "mes" || v === "cidades" ? v : "semana";

export async function RankingDoDesafio({
  aba,
  area,
  cidade,
  link,
}: {
  aba: AbaDoRanking;
  /** a área da semana (a do seletor no alto) */
  area: string;
  /** o filtro por cidade (só aparece com 5 pessoas ou mais na cidade) */
  cidade: string | null;
  /** o endereço com os parâmetros do ranking (mantém a área do alto) */
  link: (p: { ranking?: AbaDoRanking; cidade?: string | null }) => string;
}) {
  const nome = funcaoDoDesafio(area).nome;
  const abas: { id: AbaDoRanking; rotulo: string }[] = [
    { id: "semana", rotulo: "Semana" },
    { id: "mes", rotulo: "Mês" },
    { id: "cidades", rotulo: "Cidades" },
  ];

  return (
    <section id="ranking" aria-labelledby="ranking-titulo" className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="ranking-titulo" className="text-h2">
          Ranking
        </h2>
        <p className="text-body-sm text-ink-muted">
          Cada carta certa vale 10 pontos, e a carta extra, a nota × 10. A situação da semana vale o dobro, e jogar duas
          semanas seguidas dá +50.
        </p>
      </div>
      <nav aria-label="Ver o ranking" className="flex flex-wrap gap-2">
        {abas.map((a) => (
          <Link
            key={a.id}
            href={link({ ranking: a.id, cidade: null })}
            aria-current={a.id === aba ? "page" : undefined}
            className={`rounded-pill px-4 py-1.5 text-label transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
              a.id === aba ? "bg-ink text-surface-100" : "border border-line hover:bg-surface-300"
            }`}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>
      {aba === "cidades" ? (
        <LigaDasCidades />
      ) : (
        <Placar aba={aba} area={aba === "semana" ? area : null} nome={nome} cidade={cidade} link={link} />
      )}
    </section>
  );
}

async function Placar({
  aba,
  area,
  nome,
  cidade,
  link,
}: {
  aba: "semana" | "mes";
  area: string | null;
  nome: string;
  cidade: string | null;
  link: (p: { ranking?: AbaDoRanking; cidade?: string | null }) => string;
}) {
  const [linhas, cidades, usuario] = await Promise.all([
    rankingDoDesafio(aba, area, cidade),
    cidadesDoRanking(aba, area),
    obterUsuario(),
  ]);
  const [perfil, pontos] = usuario ? await Promise.all([obterMeuPerfil(), meusPontos()]) : [null, null];
  const pessoa = perfil?.tipo === "pessoa";
  const minha = linhas.find((l) => l.eu);
  const total = linhas[0]?.total ?? 0;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body-sm text-ink-muted">
        {aba === "semana"
          ? `${nome}, nesta semana (até domingo, às 18h)${total ? `: ${plural(total, "pessoa", "pessoas")} com pontos` : ""}.`
          : `Todas as áreas, neste mês${total ? `: ${plural(total, "pessoa", "pessoas")} com pontos` : ""}.`}
      </p>
      {cidades.length > 0 && (
        <nav aria-label="Filtrar por cidade" className="flex flex-wrap gap-2">
          {[null, ...cidades].map((c) => (
            <Link
              key={c ?? "todas"}
              href={link({ ranking: aba, cidade: c })}
              aria-current={c === cidade ? "page" : undefined}
              className={`rounded-pill px-3 py-1 text-body-sm transition-colors ${
                c === cidade ? "bg-surface-300 font-semibold" : "border border-line hover:bg-surface-300"
              }`}
            >
              {c ?? "Todas as cidades"}
            </Link>
          ))}
        </nav>
      )}
      {linhas.length ? (
        <ol className="flex flex-col divide-y divide-line rounded-lg bg-surface-200 shadow-card">
          {linhas.map((l, i) => (
            <LinhaDoPlacar key={`${l.posicao}-${i}`} l={l} separada={l.eu && l.posicao > 10} />
          ))}
        </ol>
      ) : (
        <p className="rounded-lg bg-surface-200 p-4 text-body-sm shadow-card">
          {aba === "semana"
            ? `Ninguém fez pontos em ${nome.toLowerCase()} nesta semana. Jogue uma situação e abra o ranking.`
            : "Ninguém fez pontos neste mês ainda. Jogue uma situação e abra o ranking."}
        </p>
      )}
      {pessoa && pontos && (
        <>
          {!minha && (pontos.semana > 0 || pontos.mes > 0) && (
            <p className="text-body-sm text-ink-muted">
              Você tem {plural(aba === "semana" ? pontos.semana : pontos.mes, "ponto", "pontos")}{" "}
              {aba === "semana" ? "nesta semana, em todas as áreas" : "neste mês"}.
            </p>
          )}
          <MostrarNomeNoRanking inicial={pontos.nome_no_ranking} />
        </>
      )}
    </div>
  );
}

function LinhaDoPlacar({ l, separada }: { l: LinhaDoRanking; separada: boolean }) {
  return (
    <li
      className={`flex items-center gap-3 px-4 py-3 ${l.eu ? "bg-ipe/15" : ""} ${separada ? "border-t-2 border-dashed border-line-strong/40" : ""}`}
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-pill font-display text-label tabular-nums ${
          l.posicao === 1 ? "bg-ipe text-on-ipe" : "bg-surface-300"
        }`}
      >
        {l.posicao}
      </span>
      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
        <span className="truncate text-label">
          {l.nome}
          {l.eu && <span className="font-normal text-ink-muted"> (você)</span>}
        </span>
        {l.cidade && <span className="text-body-sm text-ink-muted">{l.cidade}</span>}
      </span>
      <span className="shrink-0 text-label tabular-nums">{plural(l.pontos, "pt", "pts")}</span>
    </li>
  );
}

/** A liga das cidades: a média de cada cidade na semana (só com 3 respostas ou mais: ninguém aparece sozinho). */
async function LigaDasCidades() {
  const liga = await ligaDasCidades();
  if (!liga.length) {
    return (
      <p className="rounded-lg bg-surface-200 p-4 text-body-sm shadow-card">
        A liga mostra a média das notas de cada cidade, quando a cidade tem 3 respostas ou mais na semana.
      </p>
    );
  }
  const semana = liga[0].semana;
  const daSemana = liga.filter((c) => c.semana === semana).slice(0, 8);
  const fechada = daSemana[0].fechada;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body-sm text-ink-muted">
        {fechada ? "Resultado da semana" : "Nesta semana, até agora"}: a média das notas de cada cidade. Entram as cidades
        com 3 respostas ou mais.
      </p>
      <ol className="flex flex-col divide-y divide-line rounded-lg bg-surface-200 shadow-card">
        {daSemana.map((c, i) => (
          <li key={c.cidade} className="flex items-center gap-3 px-4 py-3">
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-pill font-display text-label ${
                i === 0 ? "bg-ipe text-on-ipe" : "bg-surface-300"
              }`}
            >
              {i + 1}
            </span>
            {/* no celular, as contas embaixo do nome (na mesma linha, o nome da cidade virava "Goiân…") */}
            <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
              <span className="truncate text-label">{c.cidade}</span>
              <span className="text-body-sm text-ink-muted tabular-nums">
                {plural(c.respostas, "resposta", "respostas")}
                {c.douradas ? ` · ${plural(c.douradas, "dourada", "douradas")}` : ""}
              </span>
            </span>
            <span className="w-12 text-right text-label tabular-nums">{notaComVirgula(c.media)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
