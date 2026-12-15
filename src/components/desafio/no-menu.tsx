"use client";

import { useEffect, useSyncExternalStore } from "react";

// O Desafio no menu (07/12/2026, Marcelo: "o menu diz novo [...] sempre que entrar um novo desafio, aparecer no menu um
// indicador"). Neste aparelho fica a semana do último desafio que a pessoa abriu: quem nunca abriu vê "Novo"; quem já
// abriu vê o ponto quando sai um desafio depois da última visita. Sem armazenamento no navegador, nenhum selo.

const CHAVE = "publike_desafio_visto";
const MUDOU = "publike-desafio-visto";
// no servidor e antes de o navegador ler: nenhum selo (sem piscar um selo errado)
const ANTES = "antes";

function lerVisto(): string | null {
  try {
    return window.localStorage.getItem(CHAVE);
  } catch {
    return ANTES;
  }
}

function acompanhar(aviso: () => void) {
  window.addEventListener(MUDOU, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(MUDOU, aviso);
    window.removeEventListener("storage", aviso);
  };
}

export type SeloDoMenu = "novo" | "ponto";

/** "novo": nunca abriu o Desafio; "ponto": saiu um desafio (`noAr`, a semana) depois da última visita. */
export function useSeloDoDesafio(noAr: string | null): SeloDoMenu | null {
  const visto = useSyncExternalStore(acompanhar, lerVisto, () => ANTES);
  if (visto === ANTES) return null;
  if (visto === null) return "novo";
  return noAr && visto < noAr ? "ponto" : null;
}

/** Na tela do desafio: guarda a visita (a semana no ar, ou "0" sem desafio no ar) e apaga o selo do menu. */
export function MarcarDesafioVisto({ semana }: { semana: string | null }) {
  useEffect(() => {
    try {
      const antes = window.localStorage.getItem(CHAVE);
      const agora = semana ?? "0";
      if (antes !== null && antes >= agora) return;
      window.localStorage.setItem(CHAVE, agora);
      window.dispatchEvent(new Event(MUDOU));
    } catch {}
  }, [semana]);
  return null;
}

// A Comunidade no menu (14/12/2026, claude/plano-comunidade.md): a aba entrou no lugar do Desafio, que fica dentro dela.
// Quem nunca abriu a comunidade vê "Novo"; depois, o ponto do desafio da semana, como antes.
const CHAVE_COMUNIDADE = "publike_comunidade_vista";

function lerComunidadeVista(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_COMUNIDADE);
  } catch {
    return ANTES;
  }
}

/** "novo": nunca abriu a comunidade; "ponto": saiu um desafio depois da última visita ao Desafio (ou à comunidade). */
export function useSeloDaComunidade(noAr: string | null): SeloDoMenu | null {
  const vista = useSyncExternalStore(acompanhar, lerComunidadeVista, () => ANTES);
  const desafio = useSeloDoDesafio(noAr);
  if (vista === ANTES) return null;
  if (vista === null) return "novo";
  return desafio === "ponto" ? "ponto" : null;
}

/** Na comunidade: guarda que a pessoa abriu (o "Novo" some) e apaga o selo do menu. */
export function MarcarComunidadeVista() {
  useEffect(() => {
    try {
      if (window.localStorage.getItem(CHAVE_COMUNIDADE) !== null) return;
      window.localStorage.setItem(CHAVE_COMUNIDADE, "1");
      window.dispatchEvent(new Event(MUDOU));
    } catch {}
  }, []);
  return null;
}
