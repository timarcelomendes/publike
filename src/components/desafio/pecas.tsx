import { Award, Mic, Sparkles, Star } from "lucide-react";
import { funcaoDoDesafio, linhasDoCartaz, nomeDaReferencia } from "@/lib/desafio";

// As peças do Resolve aí (versão clara, 06/12/2026): o cartaz amarelo do ipê, a figurinha e o selo dourado. O amarelo
// do cartaz e o dourado são as únicas cores fortes; o resto fica no creme do site.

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
          <span key={i} aria-hidden className="block">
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
      title="Ganhou a figurinha dourada do Resolve aí: ficou entre as melhores respostas da semana."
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
    { icone: Mic, titulo: "Responda falando", texto: "Toda segunda sai uma situação de trabalho. Conte em 1 minuto o que você faria." },
    { icone: Sparkles, titulo: "Veja sua nota", texto: "A IA dá a nota na hora, com o que você mandou bem e o que faltou." },
    { icone: Star, titulo: "Ganhe a dourada", texto: "No domingo, as melhores respostas ganham a figurinha dourada no currículo." },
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
      title="Tem 2 anos ou mais nesta função, pelo currículo. No Resolve aí, o voto vale o dobro e dá dicas a quem começa."
      className={`inline-flex shrink-0 items-center gap-1 rounded-pill border border-line-strong bg-surface-200 px-2.5 py-1 text-caption whitespace-nowrap text-ink uppercase ${className}`}
    >
      <Award aria-hidden className="size-3.5 text-terra-text" />
      {nomeDaReferencia(funcao)}
    </span>
  );
}
