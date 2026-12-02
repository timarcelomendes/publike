"use client";

import { useEffect, useRef } from "react";
import { ConferirCpf } from "../conferir-cpf";
import { Botao } from "../ui/botao";

/**
 * O pedido do CPF na hora de publicar ou salvar a vaga (02/12/2026; Marcelo, com 13 tentativas seguidas de uma agência
 * em Admin › Falhas, que nem chegou a tentar o CPF: "precisamos notificar o usuário no mesmo instante, sobre a razão e
 * segurança da verificação de CPF"). Antes, o pedido entrava no fim do passo 5, embaixo da barra do Publicar: quem
 * tocava em Publicar via o botão voltar e nada mais, e tocava de novo. Agora abre por cima do formulário na hora (no
 * celular, de baixo para cima), com o porquê e como o CPF fica protegido; conferido, a vaga sai sozinha. "Agora não"
 * fecha, e o aviso embaixo do formulário abre de novo.
 */
export function PedidoDoCpfNaVaga({
  aberta,
  editando,
  semCnpj,
  tambemComCnpj,
  aoConferir,
  aoFechar,
}: {
  aberta: boolean;
  /** salvando a vaga que já existe (mudar, reabrir, renovar) */
  editando: boolean;
  /** com o CNPJ no perfil, não precisa do CPF (a conferência não vale para toda conta) */
  semCnpj: boolean;
  /** a conferência vale para toda conta: empresa e agência com CNPJ também confirmam */
  tambemComCnpj: boolean;
  /** conferido: publicar (ou salvar) de novo */
  aoConferir: () => void;
  aoFechar: () => void;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = janela.current;
    if (!d) return;
    if (aberta && !d.open) {
      d.showModal();
      // o foco no quadro, não no campo do CPF: no celular, o teclado subiria por cima do porquê antes da leitura
      d.focus();
    }
    if (!aberta && d.open) d.close();
  }, [aberta]);

  return (
    <dialog
      ref={janela}
      tabIndex={-1}
      aria-label="Confirmar o CPF"
      onClose={() => {
        if (aberta) aoFechar();
      }}
      onClick={(e) => {
        // toque fora do quadro: volta ao formulário (o aviso embaixo abre de novo)
        if (e.target === e.currentTarget) aoFechar();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-lg border border-line-strong bg-surface-200 p-0 text-ink shadow-raised outline-none backdrop:bg-veu sm:m-auto sm:max-h-[88dvh] sm:max-w-lg sm:rounded-lg"
    >
      <div className="flex flex-col gap-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-7">
        {/* a cada vez que abre, o formulário do CPF volta limpo */}
        {aberta && (
          <ConferirCpf
            semMoldura
            titulo={editando ? "Confirme o seu CPF para salvar a vaga" : "Confirme o seu CPF para publicar a vaga"}
            porque={
              editando
                ? "As mudanças estão prontas: falta só o seu CPF, uma vez só. Nada foi salvo ainda."
                : "Sua vaga está pronta: falta só o seu CPF, uma vez só. Nada foi publicado ainda."
            }
            textoDoBotao={editando ? "Confirmar e salvar" : "Confirmar e publicar"}
            semCnpj={semCnpj}
            tambemComCnpj={tambemComCnpj}
            aoConferir={aoConferir}
          />
        )}
        <Botao variante="secundario" onClick={aoFechar} className="w-full">
          Agora não
        </Botao>
      </div>
    </dialog>
  );
}
