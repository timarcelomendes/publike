import type { NextConfig } from "next";
import { APP_NA_PLAY, PAGINA_DO_APP } from "./src/lib/android";

// Política de conteúdo (CSP): diz ao navegador de onde a página pode carregar scripts, estilos, imagens e conexões.
// Duas partes (02/12/2026, claude/seguranca-o-que-melhorar.md, item 7):
//  * POLITICA_QUE_VALE bloqueia de verdade: nada de <object>/<embed>, de <base> trocado, de formulário mandando para
//    outro site nem de página do Publike dentro de iframe de outro site. Nos avisos de 45 dias, nada do site esbarrou
//    nelas (o único frame-ancestors, de 17/11, o X-Frame-Options já bloqueava). Os formulários com JavaScript (as ações
//    do Next, a entrada pelo Google e o LinkedIn, o pagamento) não são envio de formulário para o navegador;
//  * POLITICA_DE_CONTEUDO só observa ("Report-Only"): o navegador avisa o que seria bloqueado, sem bloquear. Os
//    scripts precisam de 'unsafe-inline' (o Next põe scripts na página); o "eval" dos avisos é o Zod testando se pode
//    usar new Function (sem poder, ele segue sem).
// Os avisos das duas vão para /api/csp e aparecem em Admin › Falhas (claude/plano-seguranca.md, item 1).
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// o Google Ads (só carrega depois do aceite dos cookies, google-ads.tsx): imagens e conexões das conversões
const GOOGLE_ADS =
  "https://www.googletagmanager.com https://www.google.com https://www.google.com.br https://googleads.g.doubleclick.net https://www.googleadservices.com https://ad.doubleclick.net";
// o navegador do Instagram e do Facebook (quem chega pelos anúncios da Meta) põe scripts da Meta na página
const NAVEGADOR_DA_META = "https://connect.facebook.net";
// a barra da Vercel, que aparece para quem é do time na Vercel
const BARRA_DA_VERCEL = "https://vercel.live";
// a entrevista ao vivo (Daily): a chamada abre num iframe da conta da Daily
const DAILY = "https://*.daily.co";
const AVISOS = ["report-uri /api/csp", "report-to csp"];
const POLITICA_QUE_VALE = [
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...AVISOS,
].join("; ");
const POLITICA_DE_CONTEUDO = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://accounts.google.com https://challenges.cloudflare.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net ${NAVEGADOR_DA_META} ${BARRA_DA_VERCEL}`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  `img-src 'self' data: blob: ${SUPABASE} https://tiles.openfreemap.org https://*.googleusercontent.com https://live.staticflickr.com https://*.staticflickr.com https://upload.wikimedia.org https://pixabay.com https://cdn.pixabay.com ${GOOGLE_ADS}`,
  "font-src 'self'",
  `connect-src 'self' ${SUPABASE} ${SUPABASE.replace(/^http/, "ws")} https://tiles.openfreemap.org https://accounts.google.com https://challenges.cloudflare.com ${GOOGLE_ADS} ${BARRA_DA_VERCEL}`,
  `frame-src https://accounts.google.com https://challenges.cloudflare.com https://td.doubleclick.net https://www.googletagmanager.com ${DAILY} ${BARRA_DA_VERCEL}`,
  // os vídeos da entrevista gravada (a gravação na hora e o link assinado do Storage)
  `media-src 'self' blob: ${SUPABASE}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  ...AVISOS,
].join("; ");

// Versão desta publicação: muda a cada deploy na Vercel. A página guarda a dela e /versao diz a
// do servidor; quando ficam diferentes, aparece o aviso "Tem uma versão nova" (aviso-atualizacao.tsx).
const VERSAO = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || `local-${Date.now()}`;

const nextConfig: NextConfig = {
  // não conta para quem visita qual é o servidor
  poweredByHeader: false,
  // Os robôs que leem a página sem rodar JavaScript (ou que ficam só com o primeiro HTML) recebem o título, a descrição
  // e a canônica dentro do <head>, em vez de chegarem depois, no meio da página (o "streaming" do Next). A lista padrão
  // do Next deixa de fora o Googlebot e os robôs das buscas com IA (ChatGPT, Claude, Perplexity, Gemini): eles entram
  // aqui. Quem é gente continua recebendo a página no streaming, sem esperar.
  htmlLimitedBots:
    /Googlebot|Google-InspectionTool|Storebot-Google|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|bingbot|BingPreview|msnbot|Slurp|DuckDuckBot|DuckAssistBot|baiduspider|yandex|sogou|Applebot|PetalBot|SeznamBot|Qwantbot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|PerplexityBot|Perplexity-User|CCBot|Amazonbot|meta-externalagent|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|SkypeUriPreview|Pinterest|Yeti|googleweblight/i,
  // a hora do build: o selo "Novo" conta os 21 dias a partir dela (src/lib/novidade.ts), sem ler o relógio na
  // renderização (com os Cache Components, ler a hora numa página estática derruba o build)
  env: { NEXT_PUBLIC_VERSAO: VERSAO, NEXT_PUBLIC_HORA_DO_BUILD: String(Date.now()) },
  cacheComponents: true,
  // O prazo das páginas prontas que mostram listas (23/12/2026, a conta da Vercel): uma hora. A página inteira vale
  // pelo tempo mais curto guardado nela, e cada renovação roda a função, atravessa a rede e grava a página de novo,
  // três cobranças. Passada a hora, quem chega vê a pronta e a nova é feita por trás; só depois de uma semana sem
  // ninguém abrir é que a pessoa espera a página ser montada (o "hours" do Next faz esperar depois de um dia).
  cacheLife: { pagina: { stale: 300, revalidate: 3600, expire: 604_800 } },
  // sem o partialPrefetching (17/11/2026, "deixe a performance invejável"): ele punha uma segunda cópia do código da
  // página dentro do HTML (em bytes), e o HTML ficava com quase o dobro do tamanho (a página de Goiânia: ~330 KB a
  // mais). O site não tem nenhum <Link prefetch={true}>, então o pré-carregamento dos links continua o mesmo.
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    qualities: [75],
  },
  // A tela de entrar procura os logos das redes no disco (login-social-servidor.ts).
  // Na Vercel, a pasta public não vai junto com o servidor; isto leva os logos.
  outputFileTracingIncludes: {
    "/entrar": ["./public/marcas/**/*"],
  },
  async redirects() {
    return [
      // a moderação agora fica dentro do admin
      { source: "/moderacao", destination: "/admin/denuncias", permanent: true },
      // endereço curto das instruções para apagar os dados (pedido no app do Facebook)
      { source: "/apagar-dados", destination: "/privacidade#apagar-dados", permanent: false },
      // endereços curtos das páginas de busca
      { source: "/vagas", destination: "/vagas/goiania", permanent: false },
      { source: "/servicos", destination: "/servicos/goiania", permanent: false },
      // a conversa era uma por vaga (anúncio + pessoa); agora é uma por pessoa (links antigos e e-mails)
      { source: "/painel/conversas/:anuncio/:outro", destination: "/painel/conversas/:outro", permanent: false },
      // os Talentos do painel agora são o "Para a sua vaga" da aba Talentos (o ?vaga= vai junto)
      { source: "/painel/talentos", destination: "/talentos", permanent: false },
      // "Avisos e notificações" virou Preferências (os links dos e-mails já enviados)
      { source: "/perfil/avisos", destination: "/perfil/preferencias", permanent: true },
      // o recado da linha do tempo virou post (09/11/2026): os links já mandados no WhatsApp continuam abrindo
      { source: "/recado/:id", destination: "/post/:id", permanent: true },
      // a Rota do currículo virou "Quem contrata perto" (16/11/2026): os links dos avisos, dos e-mails e das cópias
      { source: "/rota-do-curriculo", destination: "/quem-contrata-perto", permanent: true },
      { source: "/rota-do-curriculo/:id", destination: "/quem-contrata-perto/:id", permanent: true },
      // o app no Google Play (15/12/2026): o endereço curto (o comunicado no sino só aceita caminho do site) e os
      // convites do teste fechado, que acabou. O <Link> do sino também chega lá: o Next sai do site pelo navegador.
      { source: PAGINA_DO_APP, destination: APP_NA_PLAY, permanent: false },
      { source: "/testar-app", destination: PAGINA_DO_APP, permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // tudo, menos o quadro de vagas que as empresas colocam no site delas (/embed/vagas/<id>):
        // ele manda os próprios cabeçalhos e pode ficar dentro de um iframe em outro site
        source: "/((?!embed/).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          // a câmera e o microfone só para o próprio site (o currículo falado e a entrevista gravada) e para a chamada
          // da Daily (a entrevista ao vivo abre num iframe de <conta>.daily.co, sala-da-entrevista.tsx)
          {
            key: "Permissions-Policy",
            value: `camera=(self "${DAILY}"), microphone=(self "${DAILY}"), display-capture=(self "${DAILY}"), geolocation=(self)`,
          },
          ...(process.env.NODE_ENV === "production"
            ? [
                { key: "Content-Security-Policy", value: POLITICA_QUE_VALE },
                { key: "Content-Security-Policy-Report-Only", value: POLITICA_DE_CONTEUDO },
                { key: "Reporting-Endpoints", value: 'csp="/api/csp"' },
              ]
            : []),
        ],
      },
      // links com segredo (claude/plano-seguranca.md, item 6): nada do endereço sai para outro site nem para a próxima
      // página (vem depois da regra geral, que também manda Referrer-Policy: esta vence)
      {
        source: "/:rota(acesso|cliente|candidatura|convite|equipe|finalistas|relatorio|garantia)/:segredo*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      {
        // o script que as empresas colam no site: muda pouco, mas não fica preso por dias
        source: "/embed.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        // os ícones do site: o navegador guarda (o endereço deles leva a versão, src/app/layout.tsx)
        source: "/:icone(favicon\\.ico|icon\\.svg|apple-icon\\.png)",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
      },
      {
        // os do app instalado e dos avisos no celular
        source: "/icons/:arquivo*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
      {
        // o navegador sempre confere se há versão nova do service worker
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
