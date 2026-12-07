"use client";

import { useEffect } from "react";
import { contarVisitaDeTela, type TelaContada } from "@/lib/acoes/visitas-de-tela";

/** Abrir a mesma tela de novo na mesma aba, em 10 minutos, não chama o servidor outra vez. */
const INTERVALO = 10 * 60 * 1000;

/** Conta a visita da tela depois que ela aparece (o prefetch do menu não conta). */
export function ContarVisitaDeTela({ tela }: { tela: TelaContada }) {
  useEffect(() => {
    const chave = `publike_visita_tela:${tela}`;
    try {
      if (Date.now() - Number(sessionStorage.getItem(chave) ?? 0) < INTERVALO) return;
      sessionStorage.setItem(chave, String(Date.now()));
    } catch {}
    contarVisitaDeTela(tela).catch(() => {});
  }, [tela]);
  return null;
}
