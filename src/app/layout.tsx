import { AtualizarLocalizacao } from "@/components/local/atualizar-localizacao";
import type { Metadata, Viewport } from "next";
import { ProvedorDoApelido } from "@/components/apelido-da-ia";
import { apelidoDaIA } from "@/lib/servidor/apelido-ia";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { Assistente } from "@/components/assistente/assistente";
import { AvisoCookies } from "@/components/aviso-cookies";
import { SCRIPT_AVISO_COOKIES } from "@/lib/aviso-cookies";
import { AvisoDepois } from "@/components/aviso-depois";
import { BannerDaVisita } from "@/components/banner-da-visita";
import { GoogleAds } from "@/components/google-ads";
import { MetaNoSite } from "@/components/meta-no-site";
import { BoasVindasParceiro } from "@/components/boas-vindas-parceiro";
import { AvisoAtualizacao } from "@/components/aviso-atualizacao";
import { AvisoVagaEncerrada } from "@/components/aviso-vaga-encerrada";
import { Cabecalho } from "@/components/cabecalho";
import { LarguraDaPagina } from "@/components/largura-da-pagina";
import { SCRIPT_LARGURA } from "@/lib/largura-da-pagina";
import { Voltar } from "@/components/voltar";
import { SCRIPT_VOLTAR } from "@/lib/voltar";
import { EntrarNumToque } from "@/components/entrar-num-toque";
import { FolhaDeEntrar } from "@/components/folha-de-entrar";
import { ContarTempo } from "@/components/contar-tempo";
import { MedirVelocidade } from "@/components/medir-velocidade";
import { ConviteInstalar } from "@/components/instalar-app";
import { AvisoDemo, BarraInferior, Rodape, RodapeCurto } from "@/components/navegacao";
import { RodapeDaPagina } from "@/components/rodape-da-pagina";
import { SoOlharDaConta } from "@/components/so-olhar-da-conta";
import { OlhandoComoDono } from "@/components/olhando-como-dono";
import { PedidoDoCpfNaAcao } from "@/components/pedido-do-cpf-na-acao";
import { GOOGLE_CLIENT_ID, MODO_DEMO, SITE_URL } from "@/lib/config";
import { COOKIE_SAIU } from "@/lib/entrar-sozinho";
import { obterUsuario } from "@/lib/dados";
import { SCRIPT_PEDIDO } from "@/lib/instalar";
import { redesParaEntrar } from "@/lib/login-social-servidor";
import { COR_BARRA, SCRIPT_TEMA } from "@/lib/tema";
import { SCRIPT_TOQUE_CEDO } from "@/lib/toque-cedo";
import "./globals.css";
import { CIDADES_DAS_PRACAS, ONDE_FUNCIONA } from "@/lib/pracas";

// Fontes da interface (Design System), servidas pelo próprio site.
const figtree = localFont({
  src: "./fonts/figtree-latin-wght-normal.woff2",
  variable: "--font-figtree",
  weight: "300 900",
  display: "swap",
});

const bricolage = localFont({
  src: "./fonts/bricolage-grotesque-latin-opsz-normal.woff2",
  variable: "--font-bricolage",
  weight: "200 800",
  display: "swap",
  // sem o "preload" (17/11/2026): são 77 KiB só para os títulos, e no 4G eles disputavam a banda com o HTML e o CSS
  // no começo da página; o título aparece na hora com a letra de reserva (com as medidas ajustadas) e troca depois
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `Publike · Vagas de emprego em ${CIDADES_DAS_PRACAS}, diárias, freelances e serviços perto de você`,
    template: "%s · Publike",
  },
  description: `Ferramenta gratuita para gerar emprego em ${ONDE_FUNCIONA}: vagas, diárias e freelances perto de casa, com a distância e o tempo de ônibus, e empresas de todos os tamanhos achando profissionais do bairro.`,
  applicationName: "Publike",
  // Os ícones ficam em public/, e não em src/app/: lá, o Next manda o navegador conferir o ícone a cada página (eram
  // 135 mil pedidos por semana), e aqui o next.config.ts manda guardar por 30 dias. Mudou o desenho, muda o `?v=`.
  icons: {
    icon: [
      { url: "/favicon.ico?v=1", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon.svg?v=1", sizes: "any", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-icon.png?v=1", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Publike",
  },
  twitter: { card: "summary_large_image" },
  // o fb:app_id do app do Publike na Meta (o do WhatsApp), que o Depurador de compartilhamento pede (21/12/2026)
  facebook: { appId: "1675793787422775" },
  appleWebApp: { capable: true, title: "Publike", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // claro por padrão; no escuro, o components/tema.tsx troca a cor
  themeColor: COR_BARRA.claro,
};

async function RodapeDaConta() {
  const usuario = MODO_DEMO ? null : await obterUsuario();
  return <RodapeDaPagina completo={<Rodape />} curto={<RodapeCurto />} logado={Boolean(usuario)} />;
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // o apelido da IA (Admin › IA), para as telas dizerem "Melhorar com Ipê" (guardado por horas)
  const apelido = await apelidoDaIA();
  return (
    // o SCRIPT_TEMA marca data-tema no <html> antes do React (por isso o suppressHydrationWarning)
    <html
      lang="pt-BR"
      className={`${figtree.variable} ${bricolage.variable}`}
      data-tema="claro"
      suppressHydrationWarning
    >
      <head>
        {/* claro, automático ou escuro: aplica a escolha antes de pintar a página */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_LARGURA }} />
        {/* guarda o "pode instalar" do navegador, que chega antes do React (instalar-app.tsx) */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_PEDIDO }} />
        {/* o toque num botão antes de a página ficar pronta não se perde (lib/toque-cedo.ts) */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TOQUE_CEDO }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_AVISO_COOKIES }} />
        {/* o lugar do "‹ Voltar para …", que só aparece depois do React (lib/voltar.ts) */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_VOLTAR }} />
      </head>
      <body className="flex min-h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0 [html[data-sem-barra]_&]:pb-0">
        <ProvedorDoApelido apelido={apelido}>
          <a
            href="#conteudo"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface-200 focus:px-4 focus:py-2 focus:shadow-raised"
          >
            Pular para o conteúdo
          </a>
          <Suspense fallback={null}>
            <LarguraDaPagina />
          </Suspense>
          <Cabecalho />
          {/* empresa, comércio ou agência vendo como pessoa: a faixa do "só olhar" (lê o cookie e a conta) */}
          <Suspense fallback={null}>
            <SoOlharDaConta />
          </Suspense>
          {/* a equipe do Publike vendo como o dono: a faixa com o "Parar de olhar" */}
          <Suspense fallback={null}>
            <OlhandoComoDono />
          </Suspense>
          {MODO_DEMO && <AvisoDemo />}
          <main id="conteudo" className="flex-1">
            {/* "‹ Voltar para …": a tela de onde a pessoa veio (lê o endereço: no build, num Suspense). O lugar dele fica
                guardado desde antes de pintar (SCRIPT_VOLTAR e globals.css): ele chega depois do React */}
            <div data-lugar-do-voltar="">
              <Suspense fallback={null}>
                <Voltar />
              </Suspense>
            </div>
            {/* veio de uma vaga que saiu do ar (?vaga=encerrada): o aviso em cima das parecidas */}
            <Suspense fallback={null}>
              <AvisoVagaEncerrada />
            </Suspense>
            {children}
          </main>
          {/* lê o endereço da página e a conta (quem entrou, painel e perfil: rodapé curto; entrar: sem rodapé) */}
          <Suspense fallback={null}>
            <RodapeDaConta />
          </Suspense>
          <BarraInferior />
          <Assistente />
          {/* quem está sem conta: o "Continuar como Fulano" do Google num toque e a folha de entrar (lê a conta) */}
          <Suspense fallback={null}>
            <ParaQuemEstaSemConta />
          </Suspense>
          {/* lê o endereço da página: no build, precisa estar num Suspense */}
          <Suspense fallback={null}>
            <BoasVindasParceiro />
            {/* só carrega o Google depois do "Aceitar" no aviso de cookies */}
            <GoogleAds />
            {/* a Meta pelo servidor, também só com o aceite: aqui, só os cookies dela e a visita às páginas de empresa */}
            <MetaNoSite />
          </Suspense>
          {/* fora de Suspense: vai no HTML na ordem, na primeira pintura (não lê o endereço no servidor) */}
          <AvisoCookies />
          <AvisoAtualizacao />
          {/* a localização já liberada: renova a posição a cada visita, sem perguntar (components/local) */}
          <AtualizarLocalizacao />
          {/* o "salvo" de uma ação que levou para outra página (lib/aviso-depois.ts); lê o endereço da página */}
          <Suspense fallback={null}>
            <AvisoDepois />
          </Suspense>
          {/* a ação de quem contrata parou no CPF: o quadro com o porquê e o formulário (lib/acao-segura.ts avisa) */}
          <Suspense fallback={null}>
            <PedidoDoCpfNaAcao />
          </Suspense>
          {/* lê o endereço da página: no build, precisa estar num Suspense */}
          <Suspense fallback={null}>
            <ConviteInstalar />
          </Suspense>
          {/* os banners do admin (Admin › Banners), nas páginas que cada um escolheu; lê a conta e o endereço */}
          <Suspense fallback={null}>
            <BannerDaVisita />
          </Suspense>
          {/* o tempo de cada página na tela, sem saber quem (lib/tempo-na-pagina.ts); lê o endereço da página */}
          <Suspense fallback={null}>
            <ContarTempo />
          </Suspense>
          {/* a velocidade de verdade de quem abre o site (Admin › Velocidade); baixa só depois de a página carregar */}
          <Suspense fallback={null}>
            <MedirVelocidade />
          </Suspense>
        </ProvedorDoApelido>
      </body>
    </html>
  );
}

/**
 * Só para quem está sem conta (claude/plano-visitante-que-entra.md e claude/plano-curtir-sem-pagina-de-entrar.md): o
 * "entrar num toque" do Google e a folha de entrar, que os botões (Curtir, Salvar, Me avise) abrem por cima da página.
 */
async function ParaQuemEstaSemConta() {
  if (MODO_DEMO || (await obterUsuario())) return null;
  const redes = await redesParaEntrar();
  // quem tocou em "Sair" neste navegador não entra sozinho: o quadro aparece, mas pede o toque
  const saiu = (await cookies()).has(COOKIE_SAIU);
  return (
    <>
      {GOOGLE_CLIENT_ID && <EntrarNumToque clientId={GOOGLE_CLIENT_ID} automatico={!saiu} />}
      {redes.length > 0 && <FolhaDeEntrar redes={redes} googleClientId={GOOGLE_CLIENT_ID} />}
    </>
  );
}
