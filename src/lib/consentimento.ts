import { CHAVE_AVISO_COOKIES, EVENTO_AVISO_COOKIES, VERSAO_AVISO_COOKIES } from "./aviso-cookies";
import { CHAVE_PROPAGANDA, EVENTO_PROPAGANDA } from "./google-ads";
import { COOKIE_FBC, COOKIE_FBP, COOKIE_META, DIAS_DA_ESCOLHA_DA_META } from "./meta-site";

// A escolha dos cookies de propaganda, guardada neste navegador (o aviso de cookies e a página Cookies). Só roda no
// navegador.
//  * Google Ads: no armazenamento do navegador (publike_cookies_propaganda = "sim" ou "nao"), como desde o começo;
//  * Meta (Instagram e Facebook): no cookie publike_meta ("sim" ou "nao"), porque é o servidor do Publike que avisa a
//    Meta e ele precisa ler a escolha (src/lib/meta-site.ts). Desligar apaga os cookies _fbp e _fbc.
// Toda mudança avisa quem escuta pelo EVENTO_PROPAGANDA (o código do Google, o da Meta e os botões da página Cookies).

export type Propaganda = "google" | "meta";

export function lerCookie(nome: string): string | null {
  if (typeof document === "undefined") return null;
  const par = document.cookie.split("; ").find((c) => c.startsWith(`${nome}=`));
  return par ? decodeURIComponent(par.slice(nome.length + 1)) : null;
}

export function gravarCookie(nome: string, valor: string, dias: number) {
  const seguro = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${nome}=${encodeURIComponent(valor)}; path=/; max-age=${Math.round(dias * 86_400)}; samesite=lax${seguro}`;
}

export function apagarCookie(nome: string) {
  document.cookie = `${nome}=; path=/; max-age=0; samesite=lax`;
}

/** A pessoa permitiu? Sem escolha (ou sem como guardar), não. */
export function aceitou(quem: Propaganda): boolean {
  try {
    if (quem === "google") return window.localStorage.getItem(CHAVE_PROPAGANDA) === "sim";
    return lerCookie(COOKIE_META) === "sim";
  } catch {
    return false;
  }
}

/** Guarda a escolha (só o que veio) e avisa quem escuta. */
export function guardarPropaganda(escolha: Partial<Record<Propaganda, boolean>>) {
  if (escolha.google !== undefined) {
    try {
      window.localStorage.setItem(CHAVE_PROPAGANDA, escolha.google ? "sim" : "nao");
    } catch {
      // sem armazenamento: vale só nesta página
    }
  }
  if (escolha.meta !== undefined) {
    try {
      gravarCookie(COOKIE_META, escolha.meta ? "sim" : "nao", DIAS_DA_ESCOLHA_DA_META);
      if (!escolha.meta) {
        apagarCookie(COOKIE_FBP);
        apagarCookie(COOKIE_FBC);
      }
    } catch {
      // sem cookies: nada vai para a Meta
    }
  }
  window.dispatchEvent(new Event(EVENTO_PROPAGANDA));
}

/** A pessoa respondeu ao aviso de cookies (no próprio aviso ou na página Cookies): ele não aparece mais. */
export function marcarAvisoRespondido() {
  try {
    window.localStorage.setItem(CHAVE_AVISO_COOKIES, VERSAO_AVISO_COOKIES);
  } catch {
    // sem armazenamento: o aviso volta na próxima visita
  }
  window.dispatchEvent(new Event(EVENTO_AVISO_COOKIES));
}
