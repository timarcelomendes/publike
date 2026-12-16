import { createServerClient } from "@supabase/ssr";
import { COOKIE_SAIU } from "@/lib/entrar-sozinho";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { abertoPeloApp } from "@/lib/android";
import { COOKIES_DA_SESSAO } from "@/lib/config";
import {
  chegadaDaPagina,
  COOKIE_CHEGADA,
  COOKIE_ENTRADA,
  COOKIE_ORIGEM,
  DURACAO_ORIGEM,
  origemDoLink,
} from "@/lib/origem";
import { codigoValido, COOKIE_INDICACAO, DURACAO_INDICACAO, valorDoCookie } from "@/lib/indicacao";
import {
  areaDoSlug,
  cidadeDoSlug,
  SLUG_BICOS,
  SLUG_CONTABIL,
  SLUG_HOJE,
  SLUG_PROGRAMAS,
  SLUG_RECENTES,
} from "@/lib/paginas-busca";
import { funcaoDaListaPeloSlug } from "@/lib/funcoes-das-paginas";

// Roda antes de cada página: renova a sessão do Supabase (cookies) e
// manda para /entrar quem tenta abrir uma página que exige login.
// As permissões de verdade ficam no banco (RLS) e nas ações do servidor.

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CHAVE =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// /publicar abre sem conta: a vaga é preenchida antes e publicada depois de entrar
const SO_COM_LOGIN = [/^\/painel/, /^\/perfil$/, /^\/admin/, /^\/anuncio\/[^/]+\/denunciar$/];

// O admin abre sem login no computador do dono (npm run dev com PUBLIKE_ADMIN=1
// e a chave secreta). A página confere tudo de novo; aqui só não pedimos login.
const ADMIN_LOCAL =
  process.env.NODE_ENV === "development" && process.env.PUBLIKE_ADMIN === "1" && Boolean(process.env.SUPABASE_SECRET_KEY);
const COOKIE_APARELHO = "publike_aparelho";
const ENDERECO_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{2,5})?$/i;

// Páginas de busca (/vagas/goiania/limpeza): cidade ou área que não existe responde 404
// de verdade (a página lê o endereço dentro de um Suspense e não consegue mudar o status).
const BUSCA = /^\/(?:vagas|servicos)\/([^/]+)(?:\/([^/]+))?\/?$/;

// Vendo como o dono, o pedido que grava parou aqui. Para o navegador (formulário), uma página com a saída: antes, só o
// texto, sem caminho de volta (02/12/2026, o Marcelo no admin do computador dele). Para a API, o texto de sempre.
const SO_OLHAR = "Só olhar: vendo como o dono, nada é salvo.";
const PAGINA_SO_OLHAR = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Só olhar | Publike</title></head>
<body style="font-family:system-ui,sans-serif;max-width:34rem;margin:3rem auto;padding:0 1rem;line-height:1.5;color:#1f1a14;background:#fbf7ef">
<h1 style="font-size:1.4rem;margin:0 0 .5rem">Você está vendo como o dono</h1>
<p style="margin:0 0 1.25rem">Enquanto você olha a conta como o dono, nada é salvo. Para fazer isso, pare de olhar e tente de novo.</p>
<form method="post" action="/admin/olhar/parar" style="margin:0 0 1rem"><button type="submit"
style="font:inherit;font-weight:600;padding:.7rem 1.2rem;border-radius:.5rem;border:0;background:#c2410c;color:#fff;cursor:pointer">Parar de olhar</button></form>
<p style="margin:0"><a href="/painel" style="color:#9a3412">Voltar ao painel da conta</a></p>
</body></html>`;
function buscaInexistente(pathname: string) {
  const m = BUSCA.exec(pathname);
  if (!m) return false;
  const area = m[2] ? areaDoSlug(m[2]) : null;
  // nas vagas, o nome também pode ser de uma função (/vagas/goiania/frentista: claude/plano-vagas-por-funcao.md)
  const funcao = m[2] && pathname.startsWith("/vagas/") ? funcaoDaListaPeloSlug(m[2]) : null;
  // e as vagas novas da cidade (/vagas/goiania/ultimos-3-dias: claude/plano-vagas-dos-ultimos-3-dias.md)
  const recentes =
    [SLUG_RECENTES, SLUG_PROGRAMAS, SLUG_HOJE, SLUG_CONTABIL, SLUG_BICOS].includes(m[2] ?? "") &&
    pathname.startsWith("/vagas/");
  return !cidadeDoSlug(m[1]) || (m[2] !== undefined && !funcao && !recentes && (!area || area.slug === "outros"));
}

// Chegou pelo link de uma campanha (?utm_source=google&utm_campaign=servicos): guarda só
// "google:servicos" por 7 dias; vale a primeira. /auth/continuar grava quando a conta é nova.
function marcarOrigem(request: NextRequest, resposta: NextResponse) {
  if (request.method !== "GET" || request.cookies.has(COOKIE_ORIGEM)) return;
  const origem = origemDoLink(request.nextUrl.searchParams);
  if (!origem) return;
  resposta.cookies.set(COOKIE_ORIGEM, origem, {
    maxAge: DURACAO_ORIGEM,
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIES_DA_SESSAO.secure,
    path: "/",
  });
}

// Chegou pelo link de quem indica (/anuncio/<id>?i=<código>): guarda a vaga e o código por 30 dias; vale o último
// link aberto. A curtida numa vaga daquela empresa grava quem indicou (src/lib/indicacao.ts).
const PAGINA_DA_VAGA = /^\/anuncio\/([0-9a-f-]{36})\/?$/i;
function marcarIndicacao(request: NextRequest, resposta: NextResponse) {
  if (request.method !== "GET") return;
  const vaga = PAGINA_DA_VAGA.exec(request.nextUrl.pathname)?.[1];
  const codigo = request.nextUrl.searchParams.get("i");
  if (!vaga || !codigoValido(codigo)) return;
  resposta.cookies.set(COOKIE_INDICACAO, valorDoCookie(vaga, codigo), {
    maxAge: DURACAO_INDICACAO,
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIES_DA_SESSAO.secure,
    path: "/",
  });
}

// Quantas pessoas abrem o site (o painel do admin mostra). Só página aberta por gente:
// sem robô, sem pré-carregamento, sem admin e sem as rotas internas. O banco não guarda o IP.
const ROBO =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|lighthouse|headless|curl|wget|python|axios|node-fetch|go-http|java\/|okhttp/i;
const FORA_DA_CONTA = /^\/(admin|api|auth|embed|email|versao|pagina-que-nao-existe)(\/|$)/;

function abriuPagina(request: NextRequest) {
  if (request.method !== "GET" || FORA_DA_CONTA.test(request.nextUrl.pathname)) return false;
  const h = request.headers;
  if (h.get("next-router-prefetch") || /prefetch/i.test(`${h.get("purpose") ?? ""}${h.get("sec-purpose") ?? ""}`))
    return false;
  // só a página aberta inteira (link, endereço digitado, recarregar). A navegação dentro do site
  // não passa: ela não se separa do pré-carregamento, e a pessoa já foi contada na entrada.
  const pagina = h.get("sec-fetch-mode") === "navigate" || (h.get("accept") ?? "").includes("text/html");
  return pagina && !ROBO.test(h.get("user-agent") ?? "");
}

// De onde chegou quem ainda não tem conta (claude/plano-organico.md): na página aberta inteira, o canal pelo referer
// ("busca:google", "ia:gemini", "direto"...) e o caminho da página de entrada, por 7 dias; a conta nova grava os dois
// (registrarOrigemDaConta). Quem já entrou na conta não precisa: não vai criar outra.
function marcarChegada(request: NextRequest, resposta: NextResponse, logado: boolean) {
  if (logado || !abriuPagina(request) || request.headers.has("next-url")) return;
  const guardar = chegadaDaPagina({
    campanha: origemDoLink(request.nextUrl.searchParams),
    temCampanha: request.cookies.has(COOKIE_ORIGEM),
    chegada: request.cookies.get(COOKIE_CHEGADA)?.value,
    temEntrada: request.cookies.has(COOKIE_ENTRADA),
    referer: request.headers.get("referer"),
    host: request.headers.get("host"),
    caminho: request.nextUrl.pathname,
  });
  const opcoes = {
    maxAge: DURACAO_ORIGEM,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: COOKIES_DA_SESSAO.secure,
    path: "/",
  };
  if (guardar.chegada) resposta.cookies.set(COOKIE_CHEGADA, guardar.chegada, opcoes);
  if (guardar.entrada) resposta.cookies.set(COOKIE_ENTRADA, guardar.entrada, opcoes);
}

// A troca de página dentro do site: o roteador do Next pede a página com o cabeçalho next-url (o proxy não
// vê o "rsc"). O pré-carregamento dos links também passa: ele só acontece com a página aberta, então a
// pessoa está on-line do mesmo jeito.
function trocouDePagina(request: NextRequest) {
  if (request.method !== "GET" || FORA_DA_CONTA.test(request.nextUrl.pathname)) return false;
  const h = request.headers;
  if (!h.has("next-url")) return false;
  return !ROBO.test(h.get("user-agent") ?? "");
}

// quem está on-line: o cookie segura a marcação por 2 minutos (o admin conta os últimos 5)
const COOKIE_ONLINE = "publike_online";
function marcarCookieOnline(resposta: NextResponse) {
  resposta.cookies.set(COOKIE_ONLINE, "1", {
    maxAge: 120,
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIES_DA_SESSAO.secure,
    path: "/",
  });
}

// A conta do dia: o primeiro pedido de cada dia com a conta (a página, a troca de página ou a ação que vem logo
// depois de entrar) marca a conta em contas_ativas, mesmo com a marcação de on-line (2 minutos) ainda valendo.
// Sem isso, quem criava a conta e saía em 2 ou 3 minutos não contava: depois do login, o site leva à página
// seguinte pela própria ação (sem pedir a página), e o /entrar já tinha marcado o on-line (30/10/2026).
const COOKIE_CONTA_DIA = "publike_conta_dia";
const DIA_EM_BRASILIA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
function marcaDaConta(conta: string) {
  return `${conta.slice(0, 8)}.${DIA_EM_BRASILIA.format(new Date())}`;
}
function marcarContaDoDia(resposta: NextResponse, marca: string) {
  resposta.cookies.set(COOKIE_CONTA_DIA, marca, {
    maxAge: 24 * 3600,
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIES_DA_SESSAO.secure,
    path: "/",
  });
}

/**
 * Conta o acesso (ou marca o on-line) com o caminho, para a porta de entrada (claude/plano-visitante-que-entra.md).
 * Sem a migração 20270226120000 o banco não conhece o p_caminho: conta do jeito antigo.
 */
async function contarNoBanco(
  supabase: ReturnType<typeof createServerClient>,
  qual: "contar_acesso" | "marcar_online",
  ip: string,
  request: NextRequest,
) {
  const base = { p_ip: ip, p_navegador: request.headers.get("user-agent") ?? "" };
  const r = await supabase.rpc(qual, { ...base, p_caminho: request.nextUrl.pathname.slice(0, 300) });
  if (r.error?.code === "PGRST202") return supabase.rpc(qual, base);
  return r;
}

// O registro de acesso da hora (migração 20271028120000): o cookie guarda uma marca curta do IP, não o IP
const COOKIE_REGISTRO = "publike_registro";
function marcaCurta(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
// a chave do servidor, como em chaveDoServidor() (src/lib/servidor/ambiente.ts, que é só do servidor e não entra aqui):
// também vale a linha inteira colada como valor na Vercel
function chaveDoServidorNoProxy() {
  return (process.env.PUBLIKE_CHAVE_SERVIDOR || "")
    .trim()
    .replace(/^(?:export\s+)?PUBLIKE_CHAVE_SERVIDOR\s*=\s*/, "")
    .replace(/^(["'])(.*)\1$/, "$2")
    .trim();
}

function ipDe(request: NextRequest) {
  const h = request.headers;
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
}

// O país do endereço de internet (na Vercel, o cabeçalho x-vercel-ip-country). Quem abre o site de fora do Brasil sem
// conta não conta como visitante: quase tudo é robô que se passa por navegador (15/12/2026: em 24 horas, 603 páginas
// abertas do Brasil e quase 900 de fora, de data centers dos EUA, da França e de Singapura, que varreram o Desafio).
// Sem o cabeçalho (fora da Vercel), conta.
function deForaDoBrasil(request: NextRequest) {
  const pais = request.headers.get("x-vercel-ip-country");
  return Boolean(pais) && pais !== "BR";
}

export async function proxy(request: NextRequest, evento: NextFetchEvent) {
  if (buscaInexistente(request.nextUrl.pathname)) {
    return NextResponse.rewrite(new URL("/pagina-que-nao-existe", request.url), { status: 404 });
  }
  if (!URL_SUPABASE || !CHAVE) return NextResponse.next(); // modo demonstração

  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(URL_SUPABASE, CHAVE, {
    cookieOptions: COOKIES_DA_SESSAO,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(lista, cabecalhos) {
        for (const { name, value } of lista) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of lista) resposta.cookies.set(name, value, options);
        for (const [chave, valor] of Object.entries(cabecalhos ?? {})) resposta.headers.set(chave, valor);
      },
    },
  });

  // Não coloque código entre createServerClient e getClaims (recomendação do Supabase).
  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims?.sub);
  // a equipe do Publike vendo como o dono (migração 20270919120000): só olhar. Os POST da API e dos formulários não
  // passam (só o "Parar de olhar"); as ações do servidor passam, porque as telas também leem por elas, e o que elas
  // tentam gravar o banco recusa (a transação fica somente leitura). As visitas não contam para a conta
  const olhando = logado && data?.claims?.papel === "olhar";
  if (
    olhando &&
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    !request.headers.has("next-action") &&
    request.nextUrl.pathname !== "/admin/olhar/parar" &&
    // olhar outra conta (ou a mesma de novo) sem parar antes: a rota para a de agora e começa a nova
    request.nextUrl.pathname !== "/admin/olhar"
  ) {
    const pagina = (request.headers.get("accept") ?? "").includes("text/html");
    return new NextResponse(pagina ? PAGINA_SO_OLHAR : SO_OLHAR, {
      status: 403,
      headers: {
        "Content-Type": `${pagina ? "text/html" : "text/plain"}; charset=utf-8`,
        "Cache-Control": "no-store",
      },
    });
  }

  marcarOrigem(request, resposta);
  marcarChegada(request, resposta, logado);
  marcarIndicacao(request, resposta);
  // entrou de novo (por qualquer jeito): o login automático do Google volta a valer
  if (logado && request.cookies.has(COOKIE_SAIU)) resposta.cookies.delete(COOKIE_SAIU);

  const ip = ipDe(request);
  const conta = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  const marca = conta ? marcaDaConta(conta) : null;
  const contaJaContada = !marca || request.cookies.get(COOKIE_CONTA_DIA)?.value === marca;
  if (olhando) {
    // vendo como o dono: nada conta (o banco está em somente leitura)
  } else if (!logado && deForaDoBrasil(request)) {
    // sem conta, de fora do Brasil: nem visitante nem on-line
  } else if (ip && abriuPagina(request)) {
    // depois da resposta: a página não espera a conta (contar_acesso também marca quem está on-line)
    marcarCookieOnline(resposta);
    if (marca) marcarContaDoDia(resposta, marca);
    evento.waitUntil(
      contarNoBanco(supabase, "contar_acesso", ip, request).then(({ error }) => {
        if (error) console.warn(`Publike: não deu para contar o acesso: ${error.message}`);
      }),
    );
  } else if (
    ip &&
    ((trocouDePagina(request) && !request.cookies.has(COOKIE_ONLINE)) ||
      // a conta que ainda não contou hoje (a ação logo depois do login, a aba aberta da véspera)
      (!contaJaContada &&
        !FORA_DA_CONTA.test(request.nextUrl.pathname) &&
        !ROBO.test(request.headers.get("user-agent") ?? "")))
  ) {
    // a troca de página dentro do site: só "está on-line" (no máximo a cada 2 minutos por pessoa)
    marcarCookieOnline(resposta);
    if (marca) marcarContaDoDia(resposta, marca);
    evento.waitUntil(
      contarNoBanco(supabase, "marcar_online", ip, request).then(({ error }) => {
        if (error) console.warn(`Publike: não deu para marcar quem está on-line: ${error.message}`);
      }),
    );
  }

  // quem entrou: o navegador deste acesso, para o admin ver o aparelho (no máximo a cada 6 horas por
  // aparelho; aberto pelo app Android, sempre). O app abre o site com o referer android-app://org.publike.app (ou
  // org.publike.android, o app novo); outros apps também mandam android-app:// (Gmail, app do Google, WhatsApp) e
  // não contam como o app (02/11/2026).
  const doApp = abertoPeloApp(request.headers.get("referer"));
  if (logado && !olhando && abriuPagina(request) && (doApp || !request.cookies.has(COOKIE_APARELHO))) {
    resposta.cookies.set(COOKIE_APARELHO, doApp ? "app" : "1", {
      maxAge: 6 * 3600,
      httpOnly: true,
      sameSite: "lax",
      secure: COOKIES_DA_SESSAO.secure,
      path: "/",
    });
    evento.waitUntil(
      Promise.resolve(
        supabase.rpc("marcar_aparelho", { p_navegador: request.headers.get("user-agent") ?? "", p_app: doApp }),
      ).then(({ error }) => {
        if (error) console.warn(`Publike: não deu para guardar o aparelho: ${error.message}`);
      }),
    );
  }

  // os registros de acesso (migração 20271028120000; Marco Civil da Internet, art. 15): o IP, a data e a hora de quem
  // entrou na conta, na primeira página de cada hora e em cada troca de IP. O cookie guarda só uma marca do IP
  const ua = request.headers.get("user-agent") ?? "";
  // a marca muda com o IP e com a conta (quem troca de conta no mesmo navegador ganha o registro na hora)
  const marcaDoIp = ip && conta ? marcaCurta(`${ip}|${conta}|${String(data?.claims?.conta ?? "")}`) : "";
  const chaveDoServidor = chaveDoServidorNoProxy();
  // (todo uso da conta conta, também o de navegador automatizado: é a conta que está sendo usada)
  if (logado && !olhando && marcaDoIp && chaveDoServidor && request.cookies.get(COOKIE_REGISTRO)?.value !== marcaDoIp) {
    resposta.cookies.set(COOKIE_REGISTRO, marcaDoIp, {
      maxAge: 3600,
      httpOnly: true,
      sameSite: "lax",
      secure: COOKIES_DA_SESSAO.secure,
      path: "/",
    });
    evento.waitUntil(
      Promise.resolve(
        supabase.rpc("servidor_registrar_acesso", {
          p_chave: chaveDoServidor,
          p_evento: "acesso",
          p_ip: ip,
          p_navegador: ua.slice(0, 400),
        }),
      ).then(({ error }) => {
        if (error && error.code !== "PGRST202") console.warn(`Publike: o registro de acesso não foi gravado: ${error.message}`);
      }),
    );
  }

  const { pathname, search } = request.nextUrl;
  const adminLocal =
    ADMIN_LOCAL && pathname.startsWith("/admin") && ENDERECO_LOCAL.test(request.headers.get("host") ?? "");
  // a vitrine sem conta: dá para preencher antes de entrar (o convite pede conta, e segue para o /entrar)
  if (
    !logado &&
    request.method === "GET" &&
    pathname === "/painel/servicos" &&
    !request.nextUrl.searchParams.has("convite")
  ) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/vitrine";
    destino.search = "";
    const redirecionar = NextResponse.redirect(destino);
    for (const cookie of resposta.cookies.getAll()) redirecionar.cookies.set(cookie);
    return redirecionar;
  }
  if (!logado && !adminLocal && request.method === "GET" && SO_COM_LOGIN.some((r) => r.test(pathname))) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/entrar";
    destino.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirecionar = NextResponse.redirect(destino);
    for (const cookie of resposta.cookies.getAll()) redirecionar.cookies.set(cookie);
    return redirecionar;
  }

  return resposta;
}

// Fora do proxy: os arquivos e os avisos que o navegador manda por sendBeacon (/api/tempo e /api/velocidade, a cada
// página; /api/meta, nas páginas para quem contrata, com o aceite), que não usam a sessão: sem o getClaims e a conta de
// acesso em cada aviso (17/11/2026). A API pública (/api/v1) também: ela entra pela chave da API, não pela sessão. E o
// servidor MCP das IAs (/api/mcp), público e sem sessão.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|versao$|api/tempo$|api/velocidade$|api/meta$|api/v1$|api/v1/|api/mcp$|favicon.ico|icon.svg|apple-icon.png|opengraph-image|manifest.webmanifest|sw.js|offline.html|googleb0f816f2a734c818.html|robots.txt|sitemap.xml|logo/|icons/|vendor/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mjs|woff2)$).*)",
  ],
};
