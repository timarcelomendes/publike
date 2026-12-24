import { ChevronRight, FileText, Settings } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { CpfDoPerfil } from "@/components/cpf-do-perfil";
import { ExcluirConta, FormPerfil } from "@/components/form-perfil";
import { SeloDaConta } from "@/components/selo-da-conta";
import { SoComSupabase } from "@/components/so-com-supabase";
import { DuasEtapasDoPerfil } from "@/components/duas-etapas";
import { SenhaDeAcesso } from "@/components/senha-de-acesso";
import { WhatsappDeAcesso } from "@/components/whatsapp-de-acesso";
import { TrocarEmail } from "@/components/trocar-email";
import { Aviso, Container, Esqueleto } from "@/components/ui/basicos";
import { LOGIN_CELULAR, MODO_DEMO } from "@/lib/config";
import { aceitePendente, ehModerador, minhaEquipe, obterMeuPerfil, possoVerPainelNoSite } from "@/lib/dados";
import { PAPEIS_EQUIPE } from "@/lib/equipe";
import { caminhoSeguro, formatarTelefone, primeiro } from "@/lib/formato";
import { contatoDasVagasPeloWhatsapp } from "@/lib/servidor/numero-do-publike";
import { conviteDoLink } from "@/lib/servidor/convite-do-link";
import { linkDoOi } from "@/lib/whatsapp-oficial";
import { lerModos, modoPadrao } from "@/lib/modo-painel";
import { obterIntencao } from "@/lib/servidor/intencao";
import { modosMarcados, modosNoBanco, tenhoVagaPublicada } from "@/lib/servidor/modo";
import { meuResponsavel } from "@/lib/servidor/responsavel";
import { vapidPublica } from "@/lib/servidor/ambiente";
import { AtivarNotificacoes } from "@/components/notificacoes-celular";
import { exigirUsuario } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { cidadeDaVisita } from "@/lib/servidor/cidade";

export const metadata: Metadata = {
  title: "Meu perfil",
  robots: { index: false },
};

export default function PaginaPerfil({ searchParams }: PageProps<"/perfil">) {
  return (
    <Container className="max-w-2xl py-8">
      <h1 className="text-h2 sm:text-h1">Meu perfil</h1>
      <p className="mt-2 mb-6 text-body text-ink-muted">
        É o que quem publica vê quando você curte um anúncio.
      </p>
      <Suspense fallback={<Esqueleto className="h-[48rem] w-full rounded-lg" />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/perfil">["searchParams"] }) {
  if (MODO_DEMO) return <SoComSupabase />;
  const sp = await searchParams;
  const usuario = await exigirUsuario("/perfil");
  const [perfil, pendente, contaAuth, marcados, comModos, intencao, visita, responsavel, comVaga, equipe] = await Promise.all([
    obterMeuPerfil(),
    aceitePendente(),
    // o e-mail novo que ainda espera confirmação (só o Supabase sabe)
    criarClienteServidor().then((c) => c.auth.getUser()),
    modosMarcados(),
    modosNoBanco(),
    obterIntencao().catch(() => null),
    // perfil novo: a cidade já vem marcada (a de onde a pessoa disse que mora ou a do endereço de internet)
    cidadeDaVisita(),
    // empresa, comércio e agência: quem responde pela conta (e se o nome vai nas conversas e nos recados)
    meuResponsavel(),
    // com vaga publicada, "Contratar" fica marcado e travado (migração 20270627120000)
    tenhoVagaPublicada(),
    // quem é da equipe (moderação ou números) e a verificação em duas etapas (migração 20271126120000)
    minhaEquipe(),
  ]);
  // "O que você quer fazer no Publike?": o que a conta marcou; conta nova, pelo tipo e pelo que
  // disse que quer fazer. Banco sem a migração: a pergunta não aparece (não teria onde guardar).
  const modos = comModos
    ? lerModos([...(marcados ?? [modoPadrao(perfil?.tipo, intencao)]), ...(comVaga ? ["contratar"] : [])])
    : undefined;
  const conta = contaAuth.data.user;
  const proximo = caminhoSeguro(primeiro(sp.next), "");
  // Entrar pelo WhatsApp (migração 20270818120000): só para a própria conta (quem age por uma agência liga o próprio
  // login lá na conta dele) e com o login pelo celular ligado
  // a conta da equipe do Publike ou da moderação entra só com o e-mail (o banco recusa; o cartão nem aparece)
  const comWhatsappDeAcesso =
    LOGIN_CELULAR &&
    Boolean(perfil) &&
    Boolean(conta) &&
    usuario.id === usuario.pessoaId &&
    !(conta?.email ?? "").toLowerCase().endsWith("@publike.org") &&
    // da equipe mesmo antes do código do app (migração 20271126120000); sem a migração, como antes
    !(equipe ? equipe.daEquipe : (await ehModerador()) || (await possoVerPainelNoSite()));
  // o "mande antes um oi": o número como a Meta mostra ou, sem o Publicar pelo WhatsApp no site, o oficial
  const linkDoOiDoPublike = comWhatsappDeAcesso ? linkDoOi((await contatoDasVagasPeloWhatsapp())?.numero) : null;

  // quem é da equipe de uma agência e age por ela: o perfil é o da agência
  if (usuario.papel !== "dono") {
    const papel = PAPEIS_EQUIPE[usuario.papel];
    return (
      <>
        <Aviso tipo="info" className="mb-6" titulo={`Você está agindo pela ${perfil?.nome ?? "agência"}`}>
          <p>
            Este é o perfil da agência. Você é {papel.nome.toLowerCase()} na equipe
            {usuario.papel === "recrutador" ? ": só quem administra muda o perfil da agência." : "."}
          </p>
          <p className="mt-2">
            Para mudar os seus dados (nome, celular, currículo), troque para a sua conta no menu do painel.
          </p>
          {perfil && (
            <p className="mt-2">
              <Link href={`/perfil/${perfil.id}`} className="text-label underline">
                Ver como o perfil da agência aparece
              </Link>
            </p>
          )}
        </Aviso>
        {usuario.papel === "admin" && perfil && (
          <FormPerfil
            perfil={perfil}
            usuarioId={usuario.id}
            telefone={null}
            email={null}
            completar={false}
            pedirAceite={pendente}
            proximo={proximo}
            modos={modos}
            contratarFixo={comVaga}
            responsavel={responsavel}
          />
        )}
        {/* o selo da agência: quem administra também pede (o e-mail de login é o da própria conta, não aqui) */}
        {usuario.papel === "admin" && perfil && (
          <Suspense fallback={null}>
            <SeloDaConta comTrocaDeEmail={false} />
          </Suspense>
        )}
      </>
    );
  }

  const completar = primeiro(sp.completar) === "1" || !perfil;
  // currículo é só de pessoa (comércio, empresa e agência contratam)
  const comCurriculo = Boolean(perfil && perfil.tipo === "pessoa" && (!marcados || marcados.includes("trabalhar")));
  // a página é longa: um atalho para cada parte (só no perfil já feito; no "completar", o formulário é curto)
  const partes = completar
    ? []
    : [
        { href: "#perfil-dados", nome: "Perfil" },
        { href: "#perfil-contato", nome: "Contato e avisos" },
        {
          href: "#perfil-sobre",
          nome:
            perfil?.tipo === "pessoa"
              ? "Sobre você"
              : perfil?.tipo === "agencia"
                ? "Sobre a agência"
                : "Sobre o negócio",
        },
        ...(comCurriculo ? [{ href: "#perfil-curriculo", nome: "Currículo" }] : []),
        { href: "#perfil-conta", nome: "Conta" },
      ];

  return (
    <>
      {partes.length > 0 && (
        <nav
          aria-label="Partes do perfil"
          className="sticky top-16 z-30 -mx-4 mb-6 border-b border-line bg-surface-100/95 px-4 py-2 backdrop-blur-md sm:mx-0 sm:rounded-pill sm:border sm:px-2"
        >
          <ul className="sem-barra flex gap-1 overflow-x-auto">
            {partes.map((p) => (
              <li key={p.href} className="shrink-0">
                <a
                  href={p.href}
                  className="inline-flex min-h-9 items-center rounded-pill px-3 text-label whitespace-nowrap text-ink-muted transition-colors hover:bg-surface-300 hover:text-ink"
                >
                  {p.nome}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <FormPerfil
        perfil={perfil}
        usuarioId={usuario.id}
        telefone={usuario.telefone}
        email={usuario.email}
        nomeSugerido={(await nomeDoConvite(proximo)) ?? usuario.nome}
        cidadePadrao={visita.cidade}
        completar={completar}
        pedirAceite={pendente}
        proximo={proximo}
        modos={modos}
        contratarFixo={comVaga}
        responsavel={responsavel}
      />
      {/* os avisos do sino também no celular (cada aparelho liga o seu) */}
      {!completar && vapidPublica() && (
        <div className="mt-8">
          <AtivarNotificacoes vapid={vapidPublica() ?? ""} jeito="cartao" />
        </div>
      )}
      {/* as preferências: os avisos, as notificações, as conversas e a aparência */}
      {!completar && (
        <Link
          href="/perfil/preferencias"
          className="mt-4 flex items-center gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card hover:border-line-strong"
        >
          <Settings aria-hidden className="size-6 shrink-0 text-terra-text" />
          <span className="min-w-0 flex-1">
            <span className="block text-h3">Preferências</span>
            <span className="block text-body-sm text-ink-muted">
              Avisos, notificações no celular e no WhatsApp, confirmação de leitura e aparência.
            </span>
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
        </Link>
      )}
      {/* o currículo: para quem procura trabalho (ou ainda não marcou o que faz) */}
      {comCurriculo && (
        <Link
          id="perfil-curriculo"
          href="/perfil/curriculo"
          className="mt-8 flex scroll-mt-32 items-center gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card hover:border-line-strong"
        >
          <FileText aria-hidden className="size-6 shrink-0 text-terra-text" />
          <span className="min-w-0 flex-1">
            <span className="block text-h3">Meu currículo</span>
            <span className="block text-body-sm text-ink-muted">
              Para vagas com carteira e estágio: é o que as empresas veem de você.
            </span>
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
        </Link>
      )}
      {perfil && (
        <h2 id="perfil-conta" className="mt-10 -mb-4 scroll-mt-32 text-h3">
          Conta
        </h2>
      )}
      {/* o CPF de quem contrata (migração 20271101120000): conferido ou o caminho para confirmar */}
      {perfil && (
        <Suspense fallback={null}>
          <CpfDoPerfil />
        </Suspense>
      )}
      {/* o selo de verificado da conta com CNPJ (migração 20271123120000): o pedido, com o CPF ou o e-mail da empresa */}
      {perfil && perfil.tipo !== "pessoa" && (
        <Suspense fallback={null}>
          <SeloDaConta />
        </Suspense>
      )}
      {perfil && (
        <TrocarEmail
          atual={conta?.email || usuario.email}
          pendente={conta?.new_email || null}
          confirmado={primeiro(sp.email) === "confirmado"}
        />
      )}
      {/* opcional: quem prefere entrar com e-mail e senha */}
      {perfil && <SenhaDeAcesso email={conta?.email || null} temSenha={conta?.user_metadata?.tem_senha === true} />}
      {/* a verificação em duas etapas da equipe (migração 20271126120000): o app autenticador do celular */}
      {perfil && equipe?.daEquipe && <DuasEtapasDoPerfil exigida={equipe.exigida} />}
      {comWhatsappDeAcesso && conta && (
        <WhatsappDeAcesso
          ligado={conta.phone ? formatarTelefone(conta.phone) : null}
          podeDesligar={Boolean(conta.email && conta.email_confirmed_at)}
          sugestao={perfil?.whatsapp ?? null}
          linkDoOi={linkDoOiDoPublike}
        />
      )}
      {perfil && <ExcluirConta />}
    </>
  );
}

/**
 * O nome da empresa do convite, quando a conta é criada para publicar a vaga dele (/publicar?convite=…). 21/12/2026:
 * a Tomã Pizza Enrolada veio pelo convite, o nome ficou vazio e o CNPJ (sem nome fantasia) pôs o da dona, como MEI.
 */
async function nomeDoConvite(proximo: string): Promise<string | null> {
  if (!proximo.startsWith("/publicar?")) return null;
  const token = new URLSearchParams(proximo.slice("/publicar?".length)).get("convite") ?? undefined;
  const c = await conviteDoLink(token).catch(() => null);
  return c?.tipo === "prestador" ? null : c?.nome?.trim() || null;
}
