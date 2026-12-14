"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { aceitou, gravarCookie, lerCookie } from "@/lib/consentimento";
import { EVENTO_PROPAGANDA } from "@/lib/google-ads";
import {
  cliqueDoFbc,
  COOKIE_FBC,
  COOKIE_FBP,
  DIAS_DOS_COOKIES_DA_META,
  FBCLID_VALIDO,
  fbcDoClique,
  FBP_VALIDO,
  indiceDoDominio,
  novoFbp,
  paginaDeQuemContrata,
} from "@/lib/meta-site";

// A Meta pelo servidor (src/lib/meta-site.ts), só com o aceite: nenhum código da Meta carrega aqui. O navegador só
// guarda os dois cookies que vão junto com os eventos (_fbp, o número sorteado deste navegador, e _fbc, o código do
// clique no anúncio) e avisa o servidor quando abre uma página para quem contrata (/api/meta). As conversões (a vaga
// publicada, a conta de quem contrata, a candidatura) o servidor manda sozinho, na hora da ação.

// o endereço da primeira página da visita: o clique no anúncio chega com ?fbclid=..., e a pessoa pode aceitar os
// cookies já em outra página (como no Google Ads)
const PRIMEIRO_ENDERECO = typeof window === "undefined" ? "" : window.location.href;

// a página que está aberta e se a visita a ela já foi avisada (uma vez por visita, também no modo estrito do React)
let paginaAberta = "";
let avisada = false;

function cliqueDoAnuncio(): string | null {
  for (const endereco of [window.location.href, PRIMEIRO_ENDERECO]) {
    try {
      const fbclid = new URL(endereco).searchParams.get("fbclid");
      if (fbclid && FBCLID_VALIDO.test(fbclid)) return fbclid;
    } catch {
      // endereço estranho: sem clique
    }
  }
  return null;
}

function sorteio() {
  try {
    return 1_000_000_000 + crypto.getRandomValues(new Uint32Array(1))[0];
  } catch {
    return 1_000_000_000 + Math.floor(Math.random() * 4_000_000_000);
  }
}

/** Com o aceite: o número do navegador (se ainda não tem) e o código do clique (se chegou por um anúncio novo). */
function prepararCookies() {
  if (!aceitou("meta")) return;
  const agora = Date.now();
  const indice = indiceDoDominio(window.location.hostname);
  if (!FBP_VALIDO.test(lerCookie(COOKIE_FBP) ?? "")) {
    gravarCookie(COOKIE_FBP, novoFbp(indice, agora, sorteio()), DIAS_DOS_COOKIES_DA_META);
  }
  const fbclid = cliqueDoAnuncio();
  if (fbclid && cliqueDoFbc(lerCookie(COOKIE_FBC) ?? "") !== fbclid) {
    gravarCookie(COOKIE_FBC, fbcDoClique(indice, agora, fbclid), DIAS_DOS_COOKIES_DA_META);
  }
}

/** A visita a uma página para quem contrata vira PageView (o servidor confere tudo de novo). */
function avisarPagina() {
  if (avisada || !paginaDeQuemContrata(paginaAberta) || !aceitou("meta")) return;
  avisada = true;
  const corpo = JSON.stringify({ pagina: paginaAberta });
  try {
    if (navigator.sendBeacon?.("/api/meta", new Blob([corpo], { type: "application/json" }))) return;
  } catch {
    // segue para o fetch
  }
  void fetch("/api/meta", {
    method: "POST",
    body: corpo,
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  }).catch(() => {});
}

export function MetaNoSite() {
  const caminho = usePathname();

  // aceitou agora (no aviso de cookies ou na página Cookies): os cookies e a página aberta
  useEffect(() => {
    function mudou() {
      prepararCookies();
      avisarPagina();
    }
    window.addEventListener(EVENTO_PROPAGANDA, mudou);
    return () => window.removeEventListener(EVENTO_PROPAGANDA, mudou);
  }, []);

  // cada página nova
  useEffect(() => {
    if (caminho !== paginaAberta) {
      paginaAberta = caminho;
      avisada = false;
    }
    prepararCookies();
    avisarPagina();
  }, [caminho]);

  return null;
}
