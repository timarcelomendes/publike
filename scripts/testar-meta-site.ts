// A Meta pelo servidor, com o aceite (14/12/2026; claude/resultado-meta-no-site.md; Marcelo: "tinha que ter uma maneira
// de alcançar as empresas que publicam vagas por meio de patrocinados"), sem banco, sem a Meta e sem o Next: os
// momentos que viram evento (a conta nova só de quem contrata), as páginas para quem contrata, o que vai no endereço
// (nunca a busca nem os códigos dos links), os cookies _fbp e _fbc no formato da Meta, o que o servidor lê do pedido
// (sem o aceite, nada), o evento que vai para a Meta (só navegador, IP, _fbp e _fbc; nunca nome, telefone ou e-mail),
// qual conjunto de dados e qual token valem, as respostas da Meta, o `marcarConversao` das ações e a volta do aviso de
// cookies para quem tinha aceitado só o Google.
// Roda com `npx tsx scripts/testar-meta-site.ts`.

/* eslint-disable @typescript-eslint/no-explicit-any */

import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";

const exigir = createRequire(__filename);
function trocarModulo(nome: string, exports: unknown) {
  const caminho = exigir.resolve(nome);
  exigir.cache[caminho] = { id: caminho, filename: caminho, loaded: true, exports } as any;
}

// o pedido de mentira: os cookies e os cabeçalhos que a ação "recebe"
const biscoitos = new Map<string, string>();
let cabecalhos: Record<string, string> = {};
const depois: Promise<unknown>[] = [];
trocarModulo("server-only", {});
trocarModulo("next/headers", {
  cookies: async () => ({
    get: (nome: string) => (biscoitos.has(nome) ? { name: nome, value: biscoitos.get(nome) } : undefined),
    set: (nome: string, valor: string) => void biscoitos.set(nome, valor),
  }),
  headers: async () => new Headers(cabecalhos),
});
trocarModulo("next/server", { after: (fn: () => unknown) => void depois.push(Promise.resolve().then(fn)) });

// a Meta de mentira
type Chamada = { url: string; autorizacao: string | null; corpo: any };
let chamadas: Chamada[] = [];
let resposta: () => Response = () => Response.json({ events_received: 1, fbtrace_id: "teste" });
globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
  chamadas.push({
    url: String(url),
    autorizacao: new Headers(init?.headers).get("authorization"),
    corpo: JSON.parse(String(init?.body ?? "null")),
  });
  return resposta();
}) as typeof fetch;

// sem o Supabase: o banco não é consultado (o conjunto de dados vem do ambiente)
for (const nome of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "PUBLIKE_CHAVE_SERVIDOR", "META_DATASET_ID"])
  delete process.env[nome];
process.env.PUBLIKE_URL_PUBLICA = "https://publike.org";
process.env.WHATSAPP_GRAPH_URL = "http://meta.teste/";
process.env.WHATSAPP_GRAPH_VERSAO = "v24.0";
process.env.META_PIXEL_ID = "123456789012";
process.env.META_PIXEL_TOKEN = "token-do-site";
process.env.META_CONVERSOES_TOKEN = "token-das-conversoes";
process.env.WHATSAPP_TOKEN = "token-do-whatsapp";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

async function principal() {
  const m = await import("../src/lib/meta-site");
  const s = await import("../src/lib/servidor/meta-site");
  const { marcarConversao } = await import("../src/lib/servidor/conversao");
  const aviso = await import("../src/lib/aviso-cookies");

  // --- os momentos que viram evento ------------------------------------------------------------------------------
  conferir(m.eventoDoMomento("vaga") === "Lead", "vaga publicada vira Lead");
  conferir(m.eventoDoMomento("candidatura") === "SubmitApplication", "candidatura vira SubmitApplication");
  conferir(m.eventoDoMomento("cadastro", true) === "CompleteRegistration", "conta de quem contrata vira CompleteRegistration");
  conferir(m.eventoDoMomento("cadastro") === null, "conta de quem procura trabalho não vai");
  conferir(m.eventoDoMomento("curriculo", true) === null, "currículo não vai");

  // --- as páginas para quem contrata --------------------------------------------------------------------------------
  for (const c of ["/empresas", "/empresas/", "/empresas/fim-da-6x1", "/anunciar-vaga/goiania", "/anunciar-vaga/anapolis/", "/publicar", "/talentos"])
    conferir(m.paginaDeQuemContrata(c), `página para quem contrata: ${c}`);
  for (const c of [
    "/",
    "/empresas/resposta",
    "/empresas/resposta/codigo-secreto",
    "/publicar/whatsapp/codigo-secreto",
    "/talentos/00000000-0000-4000-8000-000000000001",
    "/vagas/goiania",
    "/anunciar-vaga",
    "/anunciar-vaga/goiania/frentista",
    "/Empresas",
    "/empresas?x=1",
    "/convite/codigo",
    "/painel",
  ])
    conferir(!m.paginaDeQuemContrata(c), `não é página para quem contrata: ${c}`);

  // --- o endereço que vai para a Meta ----------------------------------------------------------------------------
  const casos: [string, string][] = [
    ["/empresas/fim-da-6x1", "/empresas/fim-da-6x1"],
    ["/anunciar-vaga/goiania/", "/anunciar-vaga/goiania"],
    ["/publicar?rascunho=1", "/publicar"],
    ["/publicar/whatsapp/codigo-secreto?publicada=1", "/publicar"],
    ["/anuncio/00000000-0000-4000-8000-000000000001?publicado=1", "/anuncio"],
    ["/convite/codigo-secreto", "/convite"],
    ["/empresas/resposta/codigo-secreto", "/empresas"],
    ["/?tipo=vaga&utm_source=meta-ads", "/"],
    ["/perfil#onde-mora", "/perfil"],
    ["", "/"],
    ["https://outro.site/caminho", "/"],
    ["/Caminho/Estranho", "/"],
  ];
  for (const [entra, sai] of casos) conferir(m.paginaParaAMeta(entra) === sai, `endereço para a Meta: ${entra}`, m.paginaParaAMeta(entra));

  // --- os cookies no formato da Meta -------------------------------------------------------------------------------
  const quando = 1_765_700_000_123;
  const fbp = m.novoFbp(1, quando, 1_234_567_890);
  conferir(fbp === "fb.1.1765700000123.1234567890" && m.FBP_VALIDO.test(fbp), "o _fbp no formato da Meta", fbp);
  const fbclid = "IwZXh0bgNhZW0CMTEAAR2_teste-Do_Clique_aem_AbC123";
  const fbc = m.fbcDoClique(1, quando, fbclid);
  conferir(fbc === `fb.1.1765700000123.${fbclid}` && m.FBC_VALIDO.test(fbc), "o _fbc no formato da Meta, com o fbclid intacto", fbc);
  conferir(m.cliqueDoFbc(fbc) === fbclid, "o clique guardado no _fbc");
  conferir(m.cliqueDoFbc(`${fbc}.Bq`) === fbclid, "o clique do _fbc com o final da biblioteca da Meta");
  conferir(m.cliqueDoFbc("qualquer coisa") === null, "_fbc estranho: sem clique");
  for (const ruim of ["abc", "com espaço aqui", "x".repeat(501), "<script>alert(1)</script>"])
    conferir(!m.FBCLID_VALIDO.test(ruim), `fbclid recusado: ${ruim.slice(0, 20)}`);
  for (const ruim of ["fb.1.123.456", "fb.3.1765700000123.1", "fb.1.1765700000123.abc", "outro"])
    conferir(!m.FBP_VALIDO.test(ruim), `_fbp recusado: ${ruim}`);
  conferir(m.indiceDoDominio("publike.org") === 1, "publike.org é o índice 1");
  conferir(m.indiceDoDominio("www.publike.org") === 2, "www.publike.org é o índice 2");
  conferir(m.indiceDoDominio("localhost") === 0, "localhost é o índice 0");

  // --- o que o servidor lê do pedido ---------------------------------------------------------------------------------
  const ua = "Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile";
  const pedido = (c: Record<string, string>, h: Record<string, string>) =>
    s.navegadorDoPedido(
      (n) => c[n],
      (n) => h[n.toLowerCase()] ?? null,
    );
  const comAceite = { publike_meta: "sim", _fbp: fbp, _fbc: fbc };
  const cabecalhosBons = { "user-agent": ua, "x-forwarded-for": "177.10.20.30, 10.0.0.1", referer: "https://publike.org/publicar?x=1" };
  conferir(pedido({ _fbp: fbp, _fbc: fbc }, cabecalhosBons) === null, "sem o aceite, nada");
  conferir(pedido({ ...comAceite, publike_meta: "nao" }, cabecalhosBons) === null, "com o não, nada");
  conferir(pedido(comAceite, { ...cabecalhosBons, "user-agent": "Googlebot/2.1" }) === null, "robô, nada");
  conferir(pedido(comAceite, { ...cabecalhosBons, "user-agent": "" }) === null, "sem navegador, nada");
  const nav = pedido(comAceite, cabecalhosBons);
  conferir(
    igual(nav, { ip: "177.10.20.30", navegador: ua, fbp, fbc, pagina: "/publicar" }),
    "com o aceite: o primeiro IP, o navegador, os dois cookies e a página de onde veio",
    nav,
  );
  const semCookies = pedido({ publike_meta: "sim", _fbp: "inventado", _fbc: "fb.1.1.x" }, { "user-agent": ua, "x-forwarded-for": "não é ip" });
  conferir(
    igual(semCookies, { ip: null, navegador: ua, fbp: null, fbc: null, pagina: "/" }),
    "cookies e IP fora do formato ficam de fora",
    semCookies,
  );

  // --- o evento que vai para a Meta ----------------------------------------------------------------------------------
  const ev = s.eventoDoSite("Lead", nav!, { site: "https://publike.org/", agora: quando, id: "id-1" });
  conferir(
    igual(Object.keys(ev).sort(), ["action_source", "event_id", "event_name", "event_source_url", "event_time", "user_data"]),
    "o evento só com os campos do site",
    Object.keys(ev),
  );
  conferir(ev.action_source === "website" && ev.event_time === 1_765_700_000, "website e a hora em segundos", ev);
  conferir(ev.event_source_url === "https://publike.org/publicar", "a página de onde veio, sem a busca", ev.event_source_url);
  conferir(
    igual(Object.keys(ev.user_data).sort(), ["client_ip_address", "client_user_agent", "fbc", "fbp"]),
    "nos dados da pessoa, só o navegador, o IP e os dois cookies (nunca nome, telefone ou e-mail)",
    ev.user_data,
  );
  const evPagina = s.eventoDoSite("PageView", { ...nav!, pagina: "/convite/codigo" }, { site: "https://publike.org", agora: quando, id: "id-2", pagina: "/anunciar-vaga/goiania" });
  conferir(evPagina.event_source_url === "https://publike.org/anunciar-vaga/goiania", "a página dita vale mais que a de onde veio");
  const evSegredo = s.eventoDoSite("Lead", { ...nav!, pagina: "/publicar/whatsapp/codigo-secreto" }, { site: "https://publike.org", agora: quando, id: "id-3" });
  conferir(evSegredo.event_source_url === "https://publike.org/publicar", "o código do link nunca vai", evSegredo.event_source_url);
  const evMinimo = s.eventoDoSite("PageView", { ip: null, navegador: ua, fbp: null, fbc: null, pagina: "/" }, { site: "https://publike.org", agora: quando, id: "id-4" });
  conferir(igual(evMinimo.user_data, { client_user_agent: ua }), "sem IP nem cookies, só o navegador", evMinimo.user_data);

  // --- qual conjunto de dados e qual token ---------------------------------------------------------------------------
  chamadas = [];
  let r = await s.mandarParaAMeta([ev]);
  conferir(r.ok && r.recebidos === 1, "a Meta recebeu", r);
  conferir(chamadas[0]?.url === "http://meta.teste/v24.0/123456789012/events", "o endereço com o META_PIXEL_ID", chamadas[0]?.url);
  conferir(chamadas[0]?.autorizacao === "Bearer token-do-site", "o META_PIXEL_TOKEN vale primeiro", chamadas[0]?.autorizacao);
  conferir(igual(chamadas[0]?.corpo, { data: [ev] }), "o corpo só com os eventos (sem o código de teste)", chamadas[0]?.corpo);

  chamadas = [];
  await s.mandarParaAMeta([ev], { teste: "TEST12345" });
  conferir(chamadas[0]?.corpo?.test_event_code === "TEST12345", "o código de teste vai quando pedido");

  delete process.env.META_PIXEL_TOKEN;
  chamadas = [];
  await s.mandarParaAMeta([ev]);
  conferir(chamadas[0]?.autorizacao === "Bearer token-das-conversoes", "sem o do site, o META_CONVERSOES_TOKEN");
  delete process.env.META_CONVERSOES_TOKEN;
  chamadas = [];
  await s.mandarParaAMeta([ev]);
  conferir(chamadas[0]?.autorizacao === "Bearer token-do-whatsapp", "por último, o WHATSAPP_TOKEN");

  delete process.env.META_PIXEL_ID;
  process.env.META_DATASET_ID = "999888777";
  chamadas = [];
  await s.mandarParaAMeta([ev]);
  conferir(chamadas[0]?.url === "http://meta.teste/v24.0/999888777/events", "sem o META_PIXEL_ID, o conjunto de dados do WhatsApp", chamadas[0]?.url);
  process.env.META_PIXEL_ID = "não-é-número";
  chamadas = [];
  await s.mandarParaAMeta([ev]);
  conferir(chamadas[0]?.url === "http://meta.teste/v24.0/999888777/events", "META_PIXEL_ID que não é número fica de fora");
  conferir(s.situacaoDoSite().pixelInvalido && !s.situacaoDoSite().pixelProprio, "o Admin avisa do META_PIXEL_ID errado");

  delete process.env.META_DATASET_ID;
  delete process.env.META_PIXEL_ID;
  chamadas = [];
  r = await s.mandarParaAMeta([ev]);
  conferir(!r.ok && r.erro === s.SEM_CONFIGURACAO && chamadas.length === 0, "sem conjunto de dados, nada sai", r);
  process.env.META_PIXEL_ID = "123456789012";
  delete process.env.WHATSAPP_TOKEN;
  r = await s.mandarParaAMeta([ev]);
  conferir(!r.ok && r.erro === s.SEM_CONFIGURACAO, "sem token, nada sai", r);
  process.env.META_PIXEL_TOKEN = "token-do-site";

  // --- as respostas da Meta --------------------------------------------------------------------------------------------
  resposta = () =>
    Response.json(
      { error: { message: "Invalid OAuth access token.", code: 190, error_user_msg: "" } },
      { status: 400 },
    );
  r = await s.mandarParaAMeta([ev]);
  conferir(!r.ok && r.erro === "HTTP 400 (190): Invalid OAuth access token.", "a recusa da Meta vira frase", r);
  resposta = () => {
    throw new Error("sem internet");
  };
  r = await s.mandarParaAMeta([ev]);
  conferir(!r.ok && r.erro === "sem internet", "a falha de rede não lança", r);
  resposta = () => Response.json({ events_received: 1 });

  // --- o marcarConversao das ações ----------------------------------------------------------------------------------
  async function acao(nome: "vaga" | "cadastro" | "candidatura" | "curriculo", quem?: { contrata?: boolean }) {
    chamadas = [];
    depois.length = 0;
    await marcarConversao(nome, quem);
    await Promise.all(depois);
    return chamadas.map((c) => c.corpo.data[0]);
  }
  cabecalhos = { "user-agent": ua, "x-forwarded-for": "177.10.20.30", referer: "https://publike.org/publicar" };
  biscoitos.clear();
  biscoitos.set("publike_meta", "sim");
  biscoitos.set("_fbp", fbp);
  biscoitos.set("_fbc", fbc);
  let eventos = await acao("vaga");
  conferir(eventos.length === 1 && eventos[0].event_name === "Lead", "a vaga publicada vai para a Meta na hora", eventos);
  conferir(eventos[0]?.event_source_url === "https://publike.org/publicar", "com a página do publicar", eventos[0]?.event_source_url);
  conferir(eventos[0]?.user_data?.fbc === fbc && eventos[0]?.user_data?.fbp === fbp, "com os cookies do navegador");
  conferir(biscoitos.get("publike_conversao") === "vaga", "e o Google continua com o cookie curto", biscoitos.get("publike_conversao"));
  eventos = await acao("cadastro", { contrata: true });
  conferir(eventos.length === 1 && eventos[0].event_name === "CompleteRegistration", "a conta nova de quem contrata", eventos);
  eventos = await acao("cadastro", { contrata: false });
  conferir(eventos.length === 0, "a conta nova de quem procura trabalho não vai", eventos);
  eventos = await acao("curriculo");
  conferir(eventos.length === 0, "o currículo não vai", eventos);
  cabecalhos = { ...cabecalhos, referer: "https://publike.org/anuncio/00000000-0000-4000-8000-000000000001" };
  eventos = await acao("candidatura");
  conferir(
    eventos.length === 1 && eventos[0].event_name === "SubmitApplication" && eventos[0].event_source_url === "https://publike.org/anuncio",
    "a candidatura, com o começo do endereço da vaga",
    eventos,
  );
  biscoitos.set("publike_meta", "nao");
  eventos = await acao("vaga");
  conferir(eventos.length === 0, "sem o aceite da Meta, a ação não manda nada", eventos);
  conferir(
    (biscoitos.get("publike_conversao") ?? "").split(",").includes("vaga"),
    "sem o aceite da Meta, o cookie do Google segue igual (o navegador decide pelo aceite do Google)",
  );

  // --- o aviso de cookies volta para quem aceitou só o Google ------------------------------------------------------
  function scriptMarca(versao: string | null, propaganda: string | null) {
    const marcas = new Set<string>();
    const guardado: Record<string, string | null> = { publike_aviso_cookies: versao, publike_cookies_propaganda: propaganda };
    runInNewContext(aviso.SCRIPT_AVISO_COOKIES, {
      document: { documentElement: { setAttribute: (n: string) => marcas.add(n) } },
      localStorage: { getItem: (k: string) => guardado[k] ?? (k === "publike_boas_vindas" ? "1" : null) },
      sessionStorage: { getItem: () => null },
      location: { pathname: "/" },
    });
    return marcas.has("data-ck-visto");
  }
  const respostas: [string | null, string | null, boolean][] = [
    [null, null, false],
    ["2", "sim", true],
    ["2", "nao", true],
    ["1", "sim", false],
    ["1", "nao", true],
    ["1", null, true],
  ];
  for (const [versao, propaganda, respondido] of respostas) {
    conferir(aviso.avisoRespondido(versao, propaganda) === respondido, `aviso respondido? versão ${versao}, Google ${propaganda}`);
    conferir(scriptMarca(versao, propaganda) === respondido, `o script do <head> pensa igual: versão ${versao}, Google ${propaganda}`);
  }

  console.log(falhas ? `\n${falhas} de ${total} conferências falharam.` : `✓ ${total} conferências.`);
  process.exit(falhas ? 1 : 0);
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
