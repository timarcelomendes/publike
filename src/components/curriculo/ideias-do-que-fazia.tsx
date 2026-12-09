"use client";

import { Check, Plus } from "lucide-react";
import { forcaDoQueFazia, ideiasDoQueFazia, jaTemAIdeia, MIN_O_QUE_FAZIA, porAIdeia } from "@/lib/curriculo-destaque";

/**
 * Embaixo do "O que você fazia" (o currículo que se destaca, 09/12/2026): o quanto o texto conta o trabalho e, para as
 * funções mais comuns, as ideias de quem faz esse trabalho, para tocar e pôr no texto (quem não gosta de escrever monta
 * em 3 toques; nada inventado: a pessoa escolhe o que fazia). O aviso muda enquanto a pessoa escreve.
 */
export function IdeiasDoQueFazia({
  cargo,
  texto,
  idAviso,
  max = 300,
  aoMudar,
}: {
  cargo: string;
  texto: string;
  /** o id do aviso (o campo aponta para ele com aria-describedby) */
  idAviso: string;
  max?: number;
  aoMudar: (texto: string) => void;
}) {
  const forca = forcaDoQueFazia(texto);
  const ideias = ideiasDoQueFazia(cargo)
    .filter((i) => !jaTemAIdeia(texto, i))
    .slice(0, 6);
  const faltam = MIN_O_QUE_FAZIA - texto.replace(/\s+/g, " ").trim().length;
  return (
    <div className="flex flex-col gap-2">
      <p id={idAviso} aria-live="polite" className="flex items-start gap-1.5 text-body-sm">
        {forca === "bom" ? (
          <>
            <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-pill bg-cerrado text-on-cerrado">
              <Check aria-hidden className="size-3" strokeWidth={3} />
            </span>
            <span className="text-cerrado-text">Bom: a empresa entende o que você fazia.</span>
          </>
        ) : forca === "curto" ? (
          <span className="text-ink-muted">
            <strong className="font-semibold text-ink">Conte mais</strong> (faltam {faltam}{" "}
            {faltam === 1 ? "letra" : "letras"}): o dia a dia, com o quê e quanto. É o que o Publike compara com a vaga.
          </span>
        ) : (
          <span className="text-ink-muted">
            É o que o Publike compara com o que a vaga pede: quem conta aparece primeiro para a empresa.
          </span>
        )}
      </p>
      {ideias.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-body-sm text-ink-muted">Fazia isso? Toque para pôr:</p>
          <ul className="flex flex-wrap gap-2" aria-label={`Ideias do que faz quem trabalha como ${cargo.trim()}`}>
            {ideias.map((i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => aoMudar(porAIdeia(texto, i, max))}
                  className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-line bg-surface-200 px-3.5 text-left text-label transition-colors hover:border-line-strong"
                >
                  <Plus aria-hidden className="size-4 shrink-0 text-ink-muted" />
                  {i}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
