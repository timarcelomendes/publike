// Roda logo depois do `next build` (o "postbuild" do package.json), na Vercel e no computador.
//
// A página pronta vale pelo tempo mais curto guardado nela, e vencida ela é montada, transferida e gravada de novo, três
// cobranças da Vercel. Em 07/12/2026, o aviso do Desafio no menu, guardado por um minuto, fez as 797 páginas do site
// vencerem a cada 60 segundos, até a de Privacidade; só apareceu na conta, duas semanas depois. Já tinha acontecido
// antes com o assistente. Este arquivo não deixa publicar assim de novo.
//
// Se parou aqui: alguma função com `cacheLife("minutes")` (ou "seconds") entrou na parte pronta das páginas listadas.
// Peça ela só depois do que depende da conta ou da visita (um `await` antes, e não um Promise.all junto), ou dê a ela um
// prazo maior. Exemplo: NavPrincipal, em src/components/cabecalho.tsx.
import { readFile } from "node:fs/promises";

/** 15 minutos, o "default" do Next: o menor prazo que uma página do site pode ter. */
const MINIMO = 900;

const manifesto = JSON.parse(await readFile(".next/prerender-manifest.json", "utf8"));
const curto = (s) => typeof s === "number" && s < MINIMO;
const curtas = [
  ...Object.entries(manifesto.routes).filter(([, r]) => curto(r.initialRevalidateSeconds)),
  ...Object.entries(manifesto.dynamicRoutes).filter(([, r]) => curto(r.fallbackRevalidate)),
].map(([caminho]) => caminho);

/** Com o banco fora do ar no build, as funções guardam a falha por um minuto de propósito: não é erro do código. */
async function bancoRespondeu() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chave) return true;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/config_publica`, {
      method: "POST",
      headers: { apikey: chave, "content-type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

if (!curtas.length) {
  console.log(`Validade das páginas: nenhuma vence em menos de ${MINIMO / 60} minutos.`);
} else {
  const lista = curtas.slice(0, 15).join(", ") + (curtas.length > 15 ? ` e mais ${curtas.length - 15}` : "");
  const texto = `${curtas.length} página(s) vencem em menos de ${MINIMO / 60} minutos e seriam regravadas o dia todo: ${lista}`;
  if (await bancoRespondeu()) {
    console.error(`Validade das páginas: ${texto}\nO que fazer está em scripts/vercel/validade-das-paginas.mjs.`);
    process.exit(1);
  }
  console.warn(`Validade das páginas (o banco não respondeu no build, elas se acertam sozinhas): ${texto}`);
}
