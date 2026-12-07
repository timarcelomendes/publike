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

/** A figurinha do álbum: com a nota, vazia (a semana que falta) ou dourada. */
export function Figurinha({
  numero,
  titulo,
  nota,
  dourada = false,
}: {
  numero: number;
  titulo?: string;
  nota?: string;
  dourada?: boolean;
}) {
  if (!titulo) {
    return (
      <div className="flex aspect-[3/4] flex-col items-center justify-center rounded-md border-2 border-dashed border-line-strong text-ink-muted">
        <span className="font-display text-h2 tabular-nums">{String(numero).padStart(2, "0")}</span>
      </div>
    );
  }
  return (
    <div
      className={`relative flex aspect-[3/4] flex-col justify-between rounded-md p-2.5 shadow-card ${
        dourada ? "bg-[linear-gradient(140deg,#f8d56b,#e0a100_55%,#f6cd52)] text-[#3a2a00]" : "bg-surface-200 text-ink"
      }`}
    >
      <span className="flex items-center justify-between text-[11px] font-bold tabular-nums">
        {String(numero).padStart(2, "0")}
        {dourada && <Star aria-label="Dourada" className="size-3.5 fill-current" />}
      </span>
      <span className="font-display text-[15px] leading-tight font-extrabold">{titulo}</span>
      {nota && <span className="text-label tabular-nums">{nota}</span>}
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
        "Toda segunda, às 12h, sai uma situação de trabalho de cada área. Arraste para a direita o que você faria e para a esquerda o que não faria.",
    },
    {
      icone: Sparkles,
      titulo: "Veja se acertou",
      texto:
        "Na hora, com o porquê de cada carta: o que um recrutador faria no seu lugar. A figurinha vai para o seu álbum, com os acertos.",
    },
    {
      icone: Star,
      titulo: "Carta extra, valendo a dourada",
      texto:
        "No fim, a situação complica. Conte, falando ou escrevendo, o que você faz e veja a sua nota na hora. No domingo, as melhores respostas ganham a figurinha dourada no currículo, que as empresas veem.",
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
      title="Tem 2 anos ou mais nesta função, pelo currículo. No Desafio Publike, o voto vale o dobro e dá dicas a quem começa."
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
        "O selo ★ Destaque em … quer dizer que a pessoa ficou entre as melhores respostas da semana (os 10% melhores, com nota 7 ou mais) numa situação real da função.",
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
