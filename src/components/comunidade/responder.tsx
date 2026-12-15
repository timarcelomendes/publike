"use client";

import { useState } from "react";
import { Aviso } from "@/components/ui/basicos";
import { Botao } from "@/components/ui/botao";
import { Campo, classesEntrada, ligarCampo } from "@/components/ui/campo";
import { useAcao } from "@/components/ui/usar-acao";
import { responderPergunta } from "@/lib/acoes/comunidade";
import { RESPOSTA_MAXIMA, RESPOSTA_MINIMA } from "@/lib/comunidade";

/** Responder a pergunta (as Referências da área e a equipe). A IA revisa antes de aparecer. */
export function ResponderPergunta({ perguntaId, area }: { perguntaId: string; area: string }) {
  const { rodar, pendente, mensagem } = useAcao();
  const [texto, setTexto] = useState("");
  const [feito, setFeito] = useState(false);
  const tamanho = texto.replace(/\s+/g, " ").trim().length;
  const pode = tamanho >= RESPOSTA_MINIMA && tamanho <= RESPOSTA_MAXIMA && !pendente;

  if (feito) return mensagem ?? <Aviso tipo="sucesso">Resposta enviada.</Aviso>;

  return (
    <form
      id="responder"
      className="flex scroll-mt-24 flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pode) return;
        rodar(
          () => responderPergunta(perguntaId, texto),
          (r) => {
            if (r.ok) setFeito(true);
          },
        );
      }}
    >
      <Campo
        rotulo="Sua resposta"
        nome="resposta"
        ajuda={`Conte o que você sabe por experiência em ${area}. Aparece com o seu primeiro nome, sem telefone nem link.`}
      >
        <textarea
          {...ligarCampo("resposta", undefined, true)}
          className={`${classesEntrada} min-h-32`}
          value={texto}
          maxLength={RESPOSTA_MAXIMA}
          rows={5}
          onChange={(e) => setTexto(e.target.value)}
        />
      </Campo>
      <div className="flex flex-wrap items-center gap-3">
        <Botao type="submit" variante="primario" disabled={!pode}>
          {pendente ? "Enviando…" : "Enviar resposta"}
        </Botao>
        <span className="text-body-sm text-ink-muted tabular-nums">
          {tamanho}/{RESPOSTA_MAXIMA}
        </span>
      </div>
      {mensagem}
    </form>
  );
}
