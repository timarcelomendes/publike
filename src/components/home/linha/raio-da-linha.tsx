import { ChevronDown, MapPinned } from "lucide-react";
import Link from "@/components/link";
import type { ReactNode } from "react";
import { nomeDoTempo } from "@/lib/deslocamento";
import { hrefFiltros, RAIOS } from "@/lib/filtros";
import { plural } from "@/lib/formato";
import type { Filtros } from "@/lib/filtros";
import type { Local } from "@/lib/regioes";
import type { DadosDaLinha, MaisLonge } from "@/lib/servidor/linha";
import { DeOnde } from "../../explorar/de-onde";
import { BotaoLink } from "../../ui/botao";

/** "vaga"/"vagas" na aba Vagas, "serviço" em Serviços, "anúncio" em Tudo. */
function nomeDoItem(tipo: string | null): [string, string] {
  return tipo === "vaga" ? ["vaga", "vagas"] : tipo === "servico" ? ["serviço", "serviços"] : ["anúncio", "anúncios"];
}

/** O que a linha do raio precisa: os filtros (com o raio), os da URL (para os links), de onde e o que ficou longe. */
export type DadosDoRaio = {
  filtros: Filtros;
  base: Filtros;
  origem: string;
  maisLonge: MaisLonge | null;
  tipo: string | null;
  /** na linha do tempo, o recuo da coluna da hora e dos nós (no computador) */
  recuo?: boolean;
  /** para trocar de onde conta (`DeOnde`, de `dadosDoDeOnde`): o CEP de casa, o lugar, a cidade e a opção sem casa */
  deOnde?: { casa: boolean; local: Local | null; cidade: string; semOrigem: string };
};

const daLinha = (d: DadosDaLinha, recuo = true): DadosDoRaio => ({
  filtros: d.filtros,
  base: d.filtrosDaBusca,
  origem: d.origemDoRaio,
  maisLonge: d.maisLonge,
  tipo: d.aba,
  recuo,
  deOnde: d.deOnde,
});

function cidades(c: string[], total: number) {
  return c.length ? ` (${c.join(", ")}${total > c.length ? "…" : ""})` : "";
}

/**
 * Até onde a linha busca, à vista (03/11/2026): o raio ficava escondido em Filtros e a pessoa achava que via tudo.
 * Se ficou algo de fora: os raios em botões (o atual marcado), de onde conta, quantos ficaram e de onde. Se não,
 * só "Até 25 km da sua casa · Mudar" (o Mudar abre os botões). Fica na linha da ordem (Relevantes ou Recentes), no
 * topo da linha do tempo (12/11/2026, pedido do Marcelo), sem o recuo da coluna da hora.
 */
export function RaioDaLinha({ d }: { d: DadosDaLinha }) {
  return d.aba === "recado" ? null : <RaioDaBusca r={daLinha(d, false)} aoLado />;
}

/**
 * A linha do raio (a da linha do tempo e a da busca). Com `deOnde`, os botões de "De onde" vêm antes dos raios, na
 * mesma linha (quebram para baixo quando não cabem), e a linha diz "de onde você está agora" quando conta da localização
 * (o "Você" dos cartões e do mapa). O `id` "ate-onde" é o que o "Trocar" do mapa abre. `depois`: o que vem na
 * mesma linha do "Mudar" (ou do "Exibir mais"): na busca, o "Me avise" e o % de match. `aoLado`: numa linha com outra
 * coisa antes (a ordem da linha do tempo): fechado, fica ao lado dela; aberto (ou com os botões à mostra, quando há
 * mais longe), desce para a linha de baixo, na largura toda.
 */
export function RaioDaBusca({
  r: d,
  depois = null,
  aoLado = false,
}: {
  r: DadosDoRaio;
  depois?: ReactNode;
  aoLado?: boolean;
}) {
  const f = d.filtros;
  const [um, varios] = nomeDoItem(d.tipo);
  const longe = d.maisLonge;
  const proximo = longe?.faixas[0];
  const origem = f.origem === "gps" ? "de onde você está agora" : d.origem;
  const deOnde = d.deOnde && <DeOnde filtros={d.base} {...d.deOnde} />;
  const raios = (
    <nav aria-label="Até onde buscar" className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2">
      <span className="inline-flex items-center gap-1 text-body-sm font-semibold text-ink">
        <MapPinned aria-hidden className="size-4 shrink-0 text-ink-muted" />
        Até onde
      </span>
      {/* no celular, uma linha que rola de lado (16/11/2026: quebrando, o "100 km" ficava sozinho embaixo) */}
      <span className="flex gap-1 overflow-x-auto [scrollbar-width:none] max-sm:-ml-4 max-sm:w-screen max-sm:px-4 sm:flex-wrap [&>*]:shrink-0 [&>*]:whitespace-nowrap">
        {f.tempo && (
          <span
            aria-current="true"
            className="inline-flex min-h-9 items-center rounded-pill bg-ink px-3 text-body-sm font-semibold text-surface-100"
          >
            {nomeDoTempo(f.tempo)}
          </span>
        )}
        {RAIOS.map((r) => {
          const atual = !f.tempo && f.raio === r;
          return (
            <Link
              key={r}
              href={hrefFiltros(d.base, { raio: r, tempo: null })}
              scroll={false}
              aria-current={atual ? "true" : undefined}
              className={`inline-flex min-h-9 items-center rounded-pill border px-3 text-body-sm tabular-nums ${
                atual
                  ? "border-ink bg-ink font-semibold text-surface-100"
                  : "border-line-strong bg-surface-100 text-ink hover:bg-surface-300"
              }`}
            >
              {r} km
            </Link>
          );
        })}
      </span>
      {!deOnde && <span className="text-body-sm text-ink-muted">{origem}</span>}
    </nav>
  );
  // de onde primeiro, depois até onde: a distância conta a partir da origem (12/11/2026)
  const botoes = deOnde ? (
    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2">
      {deOnde}
      {raios}
    </div>
  ) : (
    raios
  );
  const distancia = f.tempo ? nomeDoTempo(f.tempo) : `Até ${f.raio} km`;
  // uma linha curta, e o Mudar abre os botões (sem script: <details>). Aberto, ele ocupa a linha toda, e o resto
  // desce. Com anúncios mais longe, o "Exibir mais" vem ao lado (16/11/2026: com os botões sempre abertos, no celular
  // o "De onde" e o "Até onde" ocupavam a tela inteira antes da primeira vaga)
  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-1 pb-1 ${d.recuo ? "sm:pl-[112px]" : ""} ${
        aoLado ? "has-[details[open]]:basis-full" : ""
      }`}
    >
      <details id="ate-onde" className="group min-w-0 scroll-mt-24 open:basis-full">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 text-body-sm text-ink-muted [&::-webkit-details-marker]:hidden">
          <MapPinned aria-hidden className="size-4 shrink-0" />
          <span>
            <span className="font-semibold text-ink">{distancia}</span> {origem} ·{" "}
            <span className="font-semibold text-ink underline underline-offset-2 group-open:hidden">Mudar</span>
            <span className="hidden font-semibold text-ink underline underline-offset-2 group-open:inline">Fechar</span>
          </span>
        </summary>
        <div className="pt-1.5">{botoes}</div>
      </details>
      {longe && proximo && (
        <p className="text-body-sm text-ink-muted">
          Há mais {plural(longe.total, um, varios)} mais longe{cidades(longe.cidades, longe.total)}.{" "}
          <Link
            href={hrefFiltros(d.base, { raio: proximo.raio })}
            scroll={false}
            className="font-semibold text-ink underline underline-offset-2 hover:text-terra-text"
          >
            Exibir mais
          </Link>
        </p>
      )}
      {depois}
    </div>
  );
}

/** No fim da linha: acabou o raio, mas há mais longe. O botão abre o próximo raio que traz mais. */
export function FimDoRaio({ d }: { d: DadosDaLinha }) {
  return d.aba === "recado" ? null : <FimDoRaioDaBusca r={daLinha(d)} />;
}

export function FimDoRaioDaBusca({ r: d }: { r: DadosDoRaio }) {
  const longe = d.maisLonge;
  const proximo = longe?.faixas[0];
  if (!longe || !proximo) return null;
  const [um, varios] = nomeDoItem(d.tipo);
  const ultimo = longe.faixas.length > 1 ? longe.faixas[longe.faixas.length - 1] : null;
  return (
    <div
      className={`col-span-full flex flex-col items-center gap-2 rounded-lg border border-line bg-surface-200 px-4 py-4 text-center ${d.recuo ? "sm:ml-[112px]" : ""}`}
    >
      <p className="text-body-sm">
        <span className="font-semibold">Isso é tudo até {d.filtros.raio} km.</span> Mais longe há{" "}
        {plural(longe.total, um, varios)}
        {cidades(longe.cidades, longe.total)}.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <BotaoLink href={hrefFiltros(d.base, { raio: proximo.raio })} variante="primario">
          Exibir mais: até {proximo.raio} km (+{proximo.quantos})
          <ChevronDown aria-hidden className="size-4" />
        </BotaoLink>
        {ultimo && (
          <Link
            href={hrefFiltros(d.base, { raio: ultimo.raio })}
            className="inline-flex min-h-9 items-center text-body-sm font-semibold text-ink underline underline-offset-2 hover:text-terra-text"
          >
            Até {ultimo.raio} km (+{ultimo.quantos})
          </Link>
        )}
      </div>
    </div>
  );
}
