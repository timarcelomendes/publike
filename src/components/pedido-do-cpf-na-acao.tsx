"use client";

import { ShieldCheck } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ConferirCpf } from "./conferir-cpf";
import { Botao } from "./ui/botao";
import { EVENTO_PEDIR_CPF } from "@/lib/cpf";

/**
 * O pedido do CPF em qualquer página (01/12/2026; Marcelo: "o usuário não sabe resolver, porque não explica"). Quando
 * uma ação de quem contrata para no CPF (aceitar candidato, mensagem, entrevista, convite, mudar a vaga; migração
 * 20271031120000), acao-segura.ts avisa e este quadro abre com o porquê e o próprio formulário do CPF: conferido, a
 * pessoa toca de novo no que ia fazer, sem sair da página. Embaixo no celular, no meio no computador.
 */
export function PedidoDoCpfNaAcao() {
  const router = useRouter();
  const caminho = usePathname() || "";
  const janela = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false);
  const [conferido, setConferido] = useState(false);
  // a cada vez que abre, o formulário volta limpo
  const [vez, setVez] = useState(0);

  useEffect(() => {
    const abrir = () => {
      // já aberto (outra ação parou no CPF junto): não apaga o que a pessoa está digitando
      if (janela.current?.open) return;
      setConferido(false);
      setVez((v) => v + 1);
      setAberta(true);
    };
    window.addEventListener(EVENTO_PEDIR_CPF, abrir);
    return () => window.removeEventListener(EVENTO_PEDIR_CPF, abrir);
  }, []);

  useEffect(() => {
    if (aberta && !janela.current?.open) {
      janela.current?.showModal();
      // o foco no quadro, não no campo do CPF: no celular, o teclado subiria por cima do porquê antes da leitura
      janela.current?.focus();
    }
    if (!aberta && janela.current?.open) janela.current.close();
  }, [aberta]);

  // na página do CPF, o formulário já está na tela
  if (caminho.startsWith("/perfil/conferir")) return null;

  return (
    <dialog
      ref={janela}
      tabIndex={-1}
      aria-label="Confirmar o CPF"
      onClose={() => setAberta(false)}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-lg border border-line-strong bg-surface-200 p-0 text-ink shadow-raised outline-none backdrop:bg-veu sm:m-auto sm:max-w-lg sm:rounded-lg"
    >
      {/* o conteúdo só com o quadro aberto (13/12/2026): fechado, ele ia no HTML de todas as páginas, e o Google lia
          "Para continuar, confirme o seu CPF" como um dos títulos da página de vagas */}
      {aberta && (
        <div className="flex flex-col gap-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-7">
          {conferido ? (
            <div role="status" className="flex gap-3">
              <ShieldCheck aria-hidden className="mt-1 size-6 shrink-0 text-cerrado-text" />
              <div>
                <h2 className="text-h2 text-balance">CPF confirmado</h2>
                <p className="mt-2 text-body text-ink-muted">
                  Pronto, é uma vez só. Agora toque de novo no que você ia fazer: aceitar o candidato, mandar a
                  mensagem ou marcar a entrevista.
                </p>
              </div>
            </div>
          ) : (
            <ConferirCpf
              key={vez}
              semMoldura
              titulo="Para continuar, confirme o seu CPF"
              porque="Para responder candidatos, mandar mensagem, marcar entrevista e mudar vagas, o Publike precisa do CPF de quem contrata. Leva 1 minuto."
              textoDoBotao="Confirmar o CPF"
              semCnpj={false}
              aoConferir={() => {
                setConferido(true);
                // o aviso do CPF no painel some e os botões da página voltam a valer
                router.refresh();
              }}
            />
          )}
          <Botao variante={conferido ? "primario" : "secundario"} onClick={() => setAberta(false)}>
            {conferido ? "Continuar" : "Agora não"}
          </Botao>
        </div>
      )}
    </dialog>
  );
}
