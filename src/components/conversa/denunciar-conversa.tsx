"use client";

import { Flag } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { denunciarConversa } from "@/lib/acoes/moderacao";
import { MOTIVOS_DENUNCIA_CONVERSA, type MotivoDenunciaConversa } from "@/lib/constantes";
import { Aviso } from "../ui/basicos";
import { Botao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";

/**
 * Denunciar a pessoa da conversa (migração 20271102120000; 29/11/2026, Marcelo: "deixar um botão, opção para
 * denunciar, mas precisa deixar claro que deve ser usado para situações reais"). O quadro diz para que serve antes de
 * tudo, pede o que aconteceu e a confirmação de que é real; quem tem vaga em comum pode também parar de negociar com a
 * pessoa. O mesmo quadro do pedido de plano: embaixo no celular, no meio no computador.
 */
export function DenunciarConversa({
  outroId,
  outroNome,
  anuncioId,
  podeBloquear,
  comoLink = false,
}: {
  outroId: string;
  outroNome: string;
  /** a vaga da conversa, quando é da pessoa denunciada (a vaga recebe a denúncia também) */
  anuncioId: string | null;
  /** já houve curtida entre os dois: dá para parar de negociar */
  podeBloquear: boolean;
  /** no texto do rodapé ("Algo estranho? Denuncie"), no lugar do botão do alto */
  comoLink?: boolean;
}) {
  const [aberta, setAberta] = useState(false);
  const [motivo, setMotivo] = useState<MotivoDenunciaConversa | null>(null);
  const [detalhes, setDetalhes] = useState("");
  const [real, setReal] = useState(false);
  const [bloquear, setBloquear] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const janela = useRef<HTMLDialogElement>(null);
  const id = useId();
  const nome = outroNome.trim().split(/\s+/)[0] || "essa pessoa";

  useEffect(() => {
    if (aberta && !janela.current?.open) janela.current?.showModal();
    if (!aberta && janela.current?.open) janela.current.close();
  }, [aberta]);

  function fechar() {
    setAberta(false);
    // depois de enviada, a próxima abre limpa
    if (feito) {
      setFeito(null);
      setMotivo(null);
      setDetalhes("");
      setReal(false);
      setBloquear(false);
    }
    setErro(null);
  }

  function enviar() {
    setErro(null);
    if (!motivo) return setErro("Escolha o que aconteceu.");
    if (motivo === "outro" && detalhes.trim().length < 10) return setErro("Conte o que aconteceu, em poucas palavras.");
    if (!real) return setErro("Confirme que é uma situação real.");
    iniciar(async () => {
      const r = await chamarAcao(() => denunciarConversa({ outroId, motivo, detalhes, anuncioId, bloquear }));
      if (!r.ok) {
        if ("ir" in r && r.ir) window.location.assign(r.ir);
        return setErro(r.erro);
      }
      setFeito(r.mensagem ?? "Denúncia enviada.");
    });
  }

  return (
    <>
      {comoLink ? (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setAberta(true)}
          className="underline underline-offset-2 hover:text-ink"
        >
          Denuncie
        </button>
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setAberta(true)}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-pill border border-line px-3 text-body-sm text-ink-muted hover:border-line-strong hover:text-ink"
        >
          <Flag aria-hidden className="size-4" />
          Denunciar
        </button>
      )}
      <dialog
        ref={janela}
        aria-labelledby={`${id}-t`}
        onClose={fechar}
        onClick={(e) => {
          // toque fora do quadro: fecha
          if (e.target === e.currentTarget) fechar();
        }}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-lg border border-line-strong bg-surface-200 p-0 text-ink shadow-raised backdrop:bg-veu sm:m-auto sm:max-w-lg sm:rounded-lg"
      >
        <div className="flex flex-col gap-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-7">
          <h2 id={`${id}-t`} className="text-h2 text-balance">
            Denunciar {nome}
          </h2>
          {feito ? (
            <>
              <Aviso tipo="sucesso" titulo={feito}>
                Enquanto isso, não pague nada e não mande documento, senha ou código para ninguém.
              </Aviso>
              <div>
                <Botao onClick={fechar}>Fechar</Botao>
              </div>
            </>
          ) : (
            <form
              className="flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                enviar();
              }}
            >
              <div className="rounded-md border border-line-strong bg-surface-300 p-4 text-body-sm">
                <p className="text-label">A denúncia é para situações reais.</p>
                <p className="mt-1 text-ink-muted">
                  A equipe do Publike analisa cada uma e pode tirar a vaga do ar e suspender a conta. Para uma dúvida ou
                  um desentendimento, converse com {nome} ou fale com a equipe. Denúncia falsa atrapalha quem precisa de
                  ajuda.
                </p>
              </div>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-label">O que aconteceu?</legend>
                {MOTIVOS_DENUNCIA_CONVERSA.map((m) => (
                  <label
                    key={m.valor}
                    className="flex cursor-pointer gap-3 rounded-md border border-line bg-surface-100 p-3 has-[:checked]:border-danger has-[:checked]:bg-surface-300"
                  >
                    <input
                      type="radio"
                      name="motivo"
                      value={m.valor}
                      checked={motivo === m.valor}
                      onChange={() => setMotivo(m.valor)}
                      className="mt-1 size-4 accent-[var(--pk-danger)]"
                    />
                    <span>
                      <span className="block text-label">{m.nome}</span>
                      <span className="block text-body-sm text-ink-muted">{m.ajuda}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className="flex flex-col gap-1.5">
                <span className="text-label">
                  Conte o que aconteceu{" "}
                  {motivo !== "outro" && <span className="font-normal text-ink-muted">(opcional)</span>}
                </span>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={detalhes}
                  onChange={(e) => setDetalhes(e.target.value)}
                  placeholder="Ex.: pediu R$ 80 pelo uniforme antes da entrevista."
                  className={`${classesEntrada} resize-y`}
                />
              </label>
              {podeBloquear && (
                <label className="flex items-start gap-3 text-body-sm">
                  <input
                    type="checkbox"
                    checked={bloquear}
                    onChange={(e) => setBloquear(e.target.checked)}
                    className="mt-0.5 size-5 accent-ink"
                  />
                  <span>
                    Não quero mais negociar com {nome}
                    <span className="block text-ink-muted">
                      {nome} não consegue mais curtir seus anúncios nem dar match com você.
                    </span>
                  </span>
                </label>
              )}
              <label className="flex items-start gap-3 text-body-sm">
                <input
                  type="checkbox"
                  checked={real}
                  onChange={(e) => setReal(e.target.checked)}
                  className="mt-0.5 size-5 accent-[var(--pk-danger)]"
                />
                <span className="text-label">Confirmo que é uma situação real e que o que contei é verdade.</span>
              </label>
              {erro && <Aviso tipo="erro">{erro}</Aviso>}
              <div className="flex flex-col gap-3 sm:flex-row-reverse sm:justify-start">
                <Botao type="submit" variante="perigo" disabled={pendente}>
                  {pendente ? "Enviando…" : "Enviar denúncia"}
                </Botao>
                <Botao type="button" variante="fantasma" onClick={fechar} disabled={pendente}>
                  Cancelar
                </Botao>
              </div>
              <p className="text-body-sm text-ink-muted">A equipe não conta a {nome} quem denunciou.</p>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
