import { Award, Layers, Sparkles, Star } from "lucide-react";
import { funcaoDoDesafio, linhasDoCartaz, nomeDaReferencia } from "@/lib/desafio";

// As peças do Desafio Publike (versão clara, 06/12/2026): o cartaz amarelo do ipê, a figurinha e o selo dourado. O amarelo
// do cartaz e o dourado são as únicas cores fortes; o resto fica no creme do site.

// A largura de uma palavra do cartaz, em "em": a Bricolage extra-negrito em caixa alta, medida no navegador (06/12/2026)
// a 12px e arredondada para cima. A letra pequena é mais larga (o tamanho óptico da fonte), então a medida vale para os
// tamanhos maiores com folga. A palavra mais comprida tem de caber na largura do cartaz: "PRATELEIRA" vazava do cartaz
// pequeno, no celular.
function emsDaPalavra(palavra: string) {
  let w = 0;
  for (const c of palavra.toUpperCase()) {
    if ("'.,:".includes(c)) w += 0.25;
    else if ("IÍ!".includes(c)) w += 0.3;
    else if ("-1J;".includes(c)) w += 0.36;
    else if (c === "?") w += 0.42;
    else if (c === "L") w += 0.5;
    else if ("7ZFT523EÉÊ".includes(c)) w += 0.62;
    else if (c === "N") w += 0.78;
    else if ("MW%".includes(c)) w += 1.02;
    else w += 0.72;
  }
  return w;
}

// quantas "em" cabem numa linha, por tamanho: o pequeno tem 112px menos as margens (88px), com a letra de 18px; o médio,
// a coluna de 17rem menos as margens (224px), com a de 34px
const CABE_NA_LINHA = { grande: 7, medio: 6.5, mini: 4.85 } as const;

/** O cartaz da situação: as linhas grandes, em caixa alta, no amarelo do ipê. */
export function Cartaz({
  cartaz,
  funcao,
  numero,
  tamanho = "grande",
  className = "",
}: {
  cartaz: string;
  funcao: string;
  numero?: number;
  tamanho?: "grande" | "medio" | "mini";
  className?: string;
}) {
  const linhas = linhasDoCartaz(cartaz);
  // a letra diminui só o bastante para a palavra mais comprida caber (as linhas ainda quebram nos espaços)
  const maior = Math.max(1, ...linhas.flatMap((l) => l.split(/\s+/)).map(emsDaPalavra));
  const escala = Math.min(1, CABE_NA_LINHA[tamanho] / maior);
  const letra =
    tamanho === "grande"
      ? "text-[44px] sm:text-[56px]"
      : tamanho === "medio"
        ? "text-[30px] sm:text-[34px]"
        : "text-[18px]";
  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-ipe text-on-ipe shadow-card ${tamanho === "mini" ? "p-3" : "p-5 sm:p-6"} ${className}`}
    >
      {tamanho !== "mini" && (
        <p className="flex items-center justify-between gap-2 text-caption uppercase">
          <span>{funcaoDoDesafio(funcao).nome}</span>
          {numero ? <span className="tabular-nums">Nº {String(numero).padStart(2, "0")}</span> : null}
        </p>
      )}
      <p
        aria-label={linhas.join(" ")}
        className={`font-display leading-[0.92] font-extrabold tracking-[-0.02em] uppercase ${letra} ${tamanho === "mini" ? "" : "mt-4"}`}
      >
        {linhas.map((l, i) => (
          <span key={i} aria-hidden className="block" style={escala < 1 ? { fontSize: `${escala.toFixed(3)}em` } : undefined}>
            {l}
          </span>
        ))}
      </p>
    </div>
  );
}

/**
 * A figurinha do álbum (07/12/2026, Marcelo, com o print do álbum: "achando fraco"). Como a de papel: a borda branca, o
 * brilho e o amarelo do baralho do desafio, com o número no canto, o título grande e, embaixo, o que a pessoa fez: os
 * acertos nas cartas e a nota da carta extra. A dourada é de ouro, com a estrela. As letras acompanham a largura (a
 * figurinha aparece pequena na nota e maior no álbum).
 */
export function Figurinha({
  numero,
  titulo,
  nota,
  acertos,
  dourada = false,
}: {
  numero: number;
  titulo?: string;
  /** a nota da carta extra ("4,5") */
  nota?: string;
  /** os acertos nas cartas ("4/5") */
  acertos?: string;
  dourada?: boolean;
}) {
  const n = String(numero).padStart(2, "0");
  if (!titulo) return <EspacoDaFigurinha numero={numero} />;
  // a letra diminui só o bastante para a palavra mais comprida caber na largura ("ESTRANHO", "DEZEMBRO")
  const maior = Math.max(1, ...titulo.split(/\s+/).map(emsDaPalavra));
  const letra = Math.min(15, 78 / maior);
  return (
    <div className="@container relative aspect-[3/4] rounded-[14px] bg-surface-200 p-1.5 shadow-card">
      <div
        className={`relative flex h-full flex-col overflow-hidden rounded-[9px] border-2 border-ink ${
          dourada
            ? "bg-[linear-gradient(135deg,#fff1a8_0%,#f2c230_22%,#b97f00_48%,#ffe27a_66%,#a86f00_100%)] text-[#2b1f00]"
            : "bg-ipe text-on-ipe"
        }`}
      >
        {dourada && (
          // a estrela grande, gravada no ouro
          <Star aria-hidden className="absolute -right-[12cqw] -bottom-[4cqw] size-[70cqw] fill-current opacity-[0.13]" />
        )}
        <div className="relative flex items-start justify-between gap-1 p-[7cqw]">
          <span className="rounded-pill bg-ink px-[6cqw] py-[2cqw] font-display text-[11cqw] leading-none font-extrabold text-surface-100 tabular-nums">
            {n}
          </span>
          {dourada && <Star aria-label="Dourada" className="size-[15cqw] fill-current" />}
        </div>
        <p
          className="relative mt-auto px-[8cqw] pb-[7cqw] font-display leading-[0.95] font-extrabold tracking-[-0.01em] uppercase"
          style={{ fontSize: `${letra.toFixed(2)}cqw` }}
        >
          {titulo}
        </p>
        {(acertos || nota || dourada) && (
          <p
            className={`relative flex flex-wrap items-center gap-x-[7cqw] border-t-2 border-ink px-[8cqw] py-[5cqw] text-[11cqw] leading-tight font-semibold tabular-nums ${
              dourada ? "bg-ink text-[#f6cd52]" : "bg-surface-200 text-ink"
            }`}
          >
            {dourada && <span>Dourada</span>}
            {acertos && (
              <span className="inline-flex items-center gap-[2cqw]">
                <Layers aria-hidden className="size-[11cqw] shrink-0" />
                <span className="sr-only">Cartas: </span>
                {acertos}
              </span>
            )}
            {nota && <span>Nota {nota}</span>}
          </p>
        )}
      </div>
      {/* o brilho do papel */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[14px] bg-[linear-gradient(120deg,transparent_38%,rgb(255_255_255/0.5)_48%,transparent_58%)] opacity-60 mix-blend-soft-light"
      />
    </div>
  );
}

/**
 * O espaço vazio do álbum: o número impresso, como no álbum de papel. A semana no ar fica em destaque (a figurinha que
 * dá para colar agora); a próxima, com o dia.
 */
export function EspacoDaFigurinha({
  numero,
  rotulo,
  destaque = false,
}: {
  numero: number;
  rotulo?: string;
  destaque?: boolean;
}) {
  return (
    <div
      className={`@container flex aspect-[3/4] flex-col items-center justify-center gap-[5cqw] rounded-[14px] border-2 border-dashed ${
        destaque ? "border-terra bg-surface-200 text-terra-text" : "border-line-strong/40 text-ink-muted"
      }`}
    >
      <span
        className={`font-display text-[24cqw] leading-none font-extrabold tabular-nums ${destaque ? "" : "opacity-45"}`}
      >
        {String(numero).padStart(2, "0")}
      </span>
      {rotulo && <span className="px-[6cqw] text-center text-[11cqw] leading-tight font-semibold">{rotulo}</span>}
    </div>
  );
}

/**
 * As semanas que ainda vêm, numa pilha só: o álbum mostra o que foi colado e a semana no ar; a pilha diz quantas faltam
 * e, se já tem data, quando sai a próxima.
 */
export function MaisFigurinhas({
  de,
  ate,
  proxima,
  rotulo,
  topo,
}: {
  de: number;
  ate: number;
  proxima?: string | null;
  /** o número grande, no lugar do padrão ("+3") */
  topo?: string;
  /** o texto de baixo, no lugar do padrão ("Mais 3 para jogar") */
  rotulo?: string;
}) {
  const n = (x: number) => String(x).padStart(2, "0");
  return (
    <div className="@container relative aspect-[3/4]">
      <div
        aria-hidden
        className="absolute inset-0 translate-x-[6cqw] translate-y-[6cqw] rounded-[14px] border-2 border-dashed border-line-strong/25"
      />
      <div
        aria-hidden
        className="absolute inset-0 translate-x-[3cqw] translate-y-[3cqw] rounded-[14px] border-2 border-dashed border-line-strong/30"
      />
      <div className="relative flex h-full flex-col items-center justify-center gap-[4cqw] rounded-[14px] border-2 border-dashed border-line-strong/40 bg-surface-100 text-ink-muted">
        <span className="font-display text-[16cqw] leading-none font-extrabold tabular-nums opacity-60">
          {topo ?? (de === ate ? n(de) : `${n(de)} a ${n(ate)}`)}
        </span>
        <span className="px-[6cqw] text-center text-[11cqw] leading-tight font-semibold">
          {rotulo ?? (proxima ? `A próxima sai ${proxima}` : `Mais ${ate - de + 1} ${ate === de ? "semana" : "semanas"}`)}
        </span>
      </div>
    </div>
  );
}

/** O selo da dourada no currículo e nas listas das empresas ("Destaque em atendimento"). */
export function SeloDourado({ funcao, className = "" }: { funcao: string; className?: string }) {
  return (
    <span
      title="Ganhou a figurinha dourada do Desafio Publike: ficou entre as melhores respostas da semana."
      className={`inline-flex shrink-0 items-center gap-1 rounded-pill bg-[linear-gradient(140deg,#f8d56b,#e8ad0f)] px-2.5 py-1 text-caption whitespace-nowrap text-[#3a2a00] uppercase ${className}`}
    >
      <Star aria-hidden className="size-3.5 fill-current" />
      {funcaoDoDesafio(funcao).destaque}
    </span>
  );
}

/** Os 3 passos (o "Como funciona" da página). */
export function ComoFunciona() {
  const passos = [
    {
      icone: Layers,
      titulo: "Escolha as cartas",
      texto:
        "Toda segunda, às 12h, sai a situação da semana de cada área, e as outras ficam para treinar quando quiser. Arraste para a direita o que você faria e para a esquerda o que não faria.",
    },
    {
      icone: Sparkles,
      titulo: "Veja se acertou",
      texto:
        "Na hora, com o porquê de cada carta: o que um recrutador faria no seu lugar. A figurinha vai para o seu álbum, e cada carta certa vale 10 pontos no ranking.",
    },
    {
      icone: Star,
      titulo: "Carta extra, valendo a dourada",
      texto:
        "No fim, a situação complica. Conte, falando ou escrevendo, o que você faz e veja a sua nota na hora. Na situação da semana, os pontos valem o dobro e, no domingo, as melhores respostas ganham a figurinha dourada no currículo, que as empresas veem.",
    },
  ];
  return (
    <ol className="grid gap-3 sm:grid-cols-3">
      {passos.map((p, i) => (
        <li key={p.titulo} className="flex gap-3 rounded-md bg-surface-200 p-4 shadow-card">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-ipe font-display text-label text-on-ipe">
            {i + 1}
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1.5 text-label">
              <p.icone aria-hidden className="size-4 text-terra-text" />
              {p.titulo}
            </span>
            <span className="text-body-sm text-ink-muted">{p.texto}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** O selo de Referência (2 anos ou mais na função, pelo currículo): o voto vale o dobro e dá para deixar dicas. */
export function SeloReferencia({ funcao, className = "" }: { funcao: string; className?: string }) {
  return (
    <span
      title="Tem 2 anos ou mais nesta área de atuação, pelo currículo. No Desafio Publike, o voto vale o dobro e dá dicas a quem começa."
      className={`inline-flex shrink-0 items-center gap-1 rounded-pill border border-line-strong bg-surface-200 px-2.5 py-1 text-caption whitespace-nowrap text-ink uppercase ${className}`}
    >
      <Award aria-hidden className="size-3.5 text-terra-text" />
      {nomeDaReferencia(funcao)}
    </span>
  );
}

/**
 * O que aparece no currículo (07/12/2026, Marcelo: "tudo isso precisa ficar claro para pessoas, empresas e agências"):
 * para quem procura trabalho, o que as empresas veem; para empresas e agências, o que o selo quer dizer. O link "O que é
 * isso?" da ficha do candidato e do talento chega aqui (#para-quem-contrata).
 */
export function OQueApareceNoCurriculo() {
  const blocos = [
    {
      id: "para-quem-procura",
      titulo: "Para quem procura trabalho",
      itens: [
        "A dourada aparece no seu currículo como um selo (★ Destaque em …), para as empresas e agências que buscam talentos ou recebem a sua candidatura.",
        "A sua nota e a sua resposta só aparecem se você marcar “Deixar as empresas lerem”. Sem marcar, elas veem só a dourada.",
        "As cartas viram figurinha no seu álbum, com os acertos. O álbum é só seu: as empresas não veem.",
      ],
    },
    {
      id: "para-quem-contrata",
      titulo: "Para empresas e agências",
      itens: [
        "O selo ★ Destaque em … quer dizer que a pessoa ficou entre as melhores respostas da semana (os 10% melhores, com nota 7 ou mais) numa situação real da área de atuação.",
        "A nota vem da IA, que avalia a resposta da pessoa, com as palavras dela, à carta extra: a situação complica e ela conta o que faz. Com 10 votos ou mais, metade da nota vem dos votos de quem trabalha na área.",
        "Aparecem as douradas dos últimos 6 meses. Quando a pessoa deixa, você lê a resposta dela na ficha.",
      ],
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {blocos.map((b) => (
        <div key={b.id} id={b.id} className="flex scroll-mt-24 flex-col gap-2 rounded-md bg-surface-200 p-4 shadow-card">
          <h3 className="text-label">{b.titulo}</h3>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body-sm text-ink-muted">
            {b.itens.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
