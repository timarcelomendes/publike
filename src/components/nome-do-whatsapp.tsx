"use client";

import Link from "@/components/link";
import { useActionState } from "react";
import { protegerAcao } from "@/lib/acao-segura";
import { salvarNomeDoWhatsapp } from "@/lib/acoes/perfil";
import type { EstadoForm } from "@/lib/tipos";
import { Botao } from "./ui/botao";
import { Campo, classesEntrada, ligarCampo } from "./ui/campo";

const INICIAL: EstadoForm = { ok: false };
const salvar = protegerAcao(salvarNomeDoWhatsapp);

/** "Como você se chama?": o único passo de quem entrou pelo WhatsApp procurando trabalho (03/12/2026). */
export function NomeDoWhatsapp({ proximo }: { proximo: string }) {
  const [estado, acao, enviando] = useActionState(salvar, INICIAL);
  return (
    <form action={acao} className="flex flex-col gap-5">
      <div>
        <h1 className="text-h2">Como você se chama?</h1>
        <p className="mt-2 text-body text-ink-muted">
          Escreva como nos documentos: é o nome que as empresas veem quando você se candidata. O resto você completa
          quando quiser.
        </p>
      </div>
      <input type="hidden" name="next" value={proximo} />
      <Campo rotulo="Nome e sobrenome" nome="nome" erro={estado.erros?.nome}>
        <input
          {...ligarCampo("nome", estado.erros?.nome)}
          autoComplete="name"
          autoCapitalize="words"
          autoFocus
          required
          minLength={2}
          maxLength={80}
          className={classesEntrada}
        />
      </Campo>
      <Botao type="submit" variante="primario" disabled={enviando} className="min-h-12">
        {enviando ? "Salvando…" : "Continuar"}
      </Botao>
      <p className="text-body-sm text-ink-muted">
        Vai contratar ou é uma empresa?{" "}
        <Link href={`/perfil?completar=1&next=${encodeURIComponent(proximo)}`} className="underline">
          Faça o cadastro completo
        </Link>
      </p>
    </form>
  );
}
