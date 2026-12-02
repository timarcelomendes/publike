"use client";

import { FileText } from "lucide-react";
import { useEffect, useRef } from "react";
import { Botao } from "../ui/botao";

/**
 * A pergunta do currículo antes de publicar (02/12/2026; Marcelo: "ao finalizar uma publicação de vaga, onde o pedir
 * currículo não foi marcado, perguntar o anunciante da vaga, antes de salvar"). Abre por cima do formulário (no
 * celular, de baixo para cima): "Sim, pedir o currículo" marca a caixa e publica; "Publicar sem pedir" publica como está.
 * Tocar fora ou no Esc fecha sem publicar.
 */
export function PerguntaDoCurriculo({
  aberta,
  rotuloPublicar,
  aoPedir,
  aoSeguirSem,
  aoFechar,
}: {
  aberta: boolean;
  /** "Publicar", "Continuar"…: o que o botão de baixo do formulário diz */
  rotuloPublicar: string;
  aoPedir: () => void;
  aoSeguirSem: () => void;
  aoFechar: () => void;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = janela.current;
    if (!d) return;
    if (aberta && !d.open) d.showModal();
    if (!aberta && d.open) d.close();
  }, [aberta]);

  return (
    <dialog
      ref={janela}
      aria-labelledby="pergunta-curriculo-titulo"
      aria-describedby="pergunta-curriculo-texto"
      onClose={aoFechar}
      onClick={(e) => {
        // toque fora do quadro: volta ao formulário, sem publicar
        if (e.target === e.currentTarget) aoFechar();
      }}
      className="m-0 mt-auto w-full max-w-none rounded-t-lg border border-line-strong bg-surface-200 p-0 text-ink shadow-raised backdrop:bg-veu sm:m-auto sm:max-w-md sm:rounded-lg"
    >
      <div className="flex flex-col gap-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-7">
        <div className="flex flex-col gap-2">
          <FileText aria-hidden className="size-6 text-terra-text" />
          <h2 id="pergunta-curriculo-titulo" className="text-h2 text-balance">
            Pedir o currículo de quem se candidatar?
          </h2>
          <p id="pergunta-curriculo-texto" className="text-body text-ink-muted">
            Você não marcou “Pedir currículo”. Pedindo, quem curtir a vaga é convidado a mandar o currículo, com
            estudos, experiências e cursos, e você escolhe vendo a experiência de cada um.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <Botao variante="primario" onClick={aoPedir} className="w-full">
            Sim, pedir o currículo
          </Botao>
          <Botao variante="secundario" onClick={aoSeguirSem} className="w-full">
            Não pedir e {rotuloPublicar.toLowerCase()}
          </Botao>
        </div>
      </div>
    </dialog>
  );
}
