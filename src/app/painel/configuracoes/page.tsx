import {
  Bell,
  CalendarClock,
  ClipboardList,
  Columns3,
  CreditCard,
  FileSignature,
  Globe,
  KeyRound,
  MessageSquareText,
  RotateCcw,
  Route,
  UsersRound,
  Workflow,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { CaixaConfig } from "@/components/configuracoes/comum";
import { ChavesDaApi, type ChaveDaApi } from "@/components/configuracoes/chaves-da-api";
import { FormularioCandidatura } from "@/components/configuracoes/formulario-candidatura";
import { FormularioContratacao } from "@/components/configuracoes/formulario-contratacao";
import { FormularioProcesso } from "@/components/configuracoes/formulario-processo";
import { ModelosDeMensagem } from "@/components/configuracoes/modelos-de-mensagem";
import { EditorEtapas, EditorHorarios } from "@/components/etapas/editores";
import { CabecalhoDaPagina } from "@/components/painel/cabecalho-da-pagina";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { FormRetorno } from "@/components/painel/retorno";
import { Segmentos } from "@/components/painel/segmentos";
import { SoComSupabase } from "@/components/so-com-supabase";
import { Aviso, Selo } from "@/components/ui/basicos";
import { MODO_DEMO } from "@/lib/config";
import { obterMeuPerfil } from "@/lib/dados";
import { primeiro } from "@/lib/formato";
import { etapasProprias, horariosLivres } from "@/lib/servidor/etapas-proprias";
import { padroesDaConta, processoDaConta } from "@/lib/servidor/processo";
import { modelosDaConta } from "@/lib/servidor/quadro";
import { retornoDaConta } from "@/lib/servidor/retorno";
import { exigirUsuario } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { agoraDaRequisicao } from "@/lib/tempo";
import { CAMINHO_DOCUMENTACAO } from "@/lib/api-publica";
import { formatarNumero } from "@/lib/formato";
import { lerPerguntas } from "@/lib/vaga-extra";

export const metadata: Metadata = { title: "Configurações" };

// Configurações de quem contrata (claude/plano-etapas-obrigatorias-e-configuracoes.md): o processo (os jeitos prontos,
// as regras, as etapas próprias e o retorno), o padrão das vagas novas, as entrevistas e mensagens, e a contratação.
// Antes, cada uma ficava num canto (o retorno, numa gaveta do quadro de uma vaga).

const ABAS = [
  { valor: "processo", nome: "Processo" },
  { valor: "candidatura", nome: "Candidatura" },
  { valor: "entrevistas", nome: "Entrevistas e mensagens" },
  { valor: "contratacao", nome: "Contratação" },
  // a API para o sistema da empresa (migração 20270713120000)
  { valor: "api", nome: "API" },
] as const;
type Aba = (typeof ABAS)[number]["valor"];

export default function Configuracoes({ searchParams }: PageProps<"/painel/configuracoes">) {
  return (
    <Suspense fallback={<EsqueletoLista />}>
      {searchParams.then((sp) => {
        const pedida = primeiro(sp.aba);
        const aba: Aba = ABAS.some((a) => a.valor === pedida) ? (pedida as Aba) : "processo";
        return <Conteudo aba={aba} />;
      })}
    </Suspense>
  );
}

const indisponivel = (
  <Aviso tipo="alerta" titulo="Ainda não disponível">
    Tente de novo em instantes.
  </Aviso>
);

async function Conteudo({ aba }: { aba: Aba }) {
  if (MODO_DEMO) return <SoComSupabase />;
  const usuario = await exigirUsuario(`/painel/configuracoes?aba=${aba}`);
  const perfil = await obterMeuPerfil();
  if (!perfil || perfil.tipo === "pessoa") {
    return <Aviso tipo="info" titulo="As configurações são para quem contrata" />;
  }
  const agencia = perfil.tipo === "agencia";
  const administra = usuario.papel === "dono" || usuario.papel === "admin";

  return (
    <div className="flex flex-col gap-6">
      <CabecalhoDaPagina
        titulo="Configurações"
        selo={<Selo variante="novo" desde="2026-11-18">Novo</Selo>}
        descricao={
          <>
            O jeito da sua {agencia ? "agência" : "empresa"} de contratar, em todas as vagas.
            {!administra && " Só quem administra a conta muda; você vê como está."}
          </>
        }
      >
        <Segmentos
          rotulo="Partes das configurações"
          opcoes={ABAS.map((a) => ({
            nome: a.nome,
            href: `/painel/configuracoes?aba=${a.valor}`,
            ativo: aba === a.valor,
          }))}
        />
      </CabecalhoDaPagina>

      {/* o formulário numa coluna de ler bem; no computador largo, os atalhos da conta ao lado */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 xl:grid-cols-[minmax(0,48rem)_minmax(0,20rem)] xl:gap-10">
        <div className="flex min-w-0 flex-col gap-5">
          {aba === "processo" && <AbaProcesso agencia={agencia} administra={administra} empresa={perfil.nome} />}
          {aba === "candidatura" && <AbaCandidatura />}
          {aba === "entrevistas" && <AbaEntrevistas />}
          {aba === "contratacao" && <AbaContratacao agencia={agencia} />}
          {aba === "api" && <AbaApi />}
        </div>

        <section
          aria-labelledby="atalhos"
          className="flex flex-col gap-2 border-t border-line pt-5 xl:sticky xl:top-24 xl:border-t-0 xl:pt-0"
        >
          <h3 id="atalhos" className="text-label text-ink-muted">
            Também da conta
          </h3>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            {[
              { href: "/painel/equipe", nome: "Equipe", texto: "Quem ajuda a contratar", icone: UsersRound },
              { href: "/painel/automacoes", nome: "Automações", texto: "Regras que agem sozinhas", icone: Workflow },
              { href: "/painel/links", nome: "Página de vagas", texto: "A página e os outros sites", icone: Globe },
              { href: "/perfil/preferencias", nome: "Avisos", texto: "E-mail e celular", icone: Bell },
              { href: "/painel/assinatura", nome: "Assinatura", texto: "Recursos e faturas", icone: CreditCard },
            ].map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="flex min-h-14 items-center gap-3 rounded-md border border-line bg-surface-200 px-4 py-3 hover:bg-surface-300"
                >
                  <l.icone aria-hidden className="size-5 shrink-0 text-ink-muted" />
                  <span>
                    <span className="block text-label">{l.nome}</span>
                    <span className="block text-body-sm text-ink-muted">{l.texto}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

async function AbaProcesso({ agencia, administra, empresa }: { agencia: boolean; administra: boolean; empresa: string }) {
  const [processo, etapas, retorno] = await Promise.all([processoDaConta(), etapasProprias(), retornoDaConta()]);
  return (
    <>
      <CaixaConfig
        id="processo"
        icone={<Route aria-hidden className="size-5 text-ink-muted" />}
        titulo="O caminho até contratar"
        texto="Escolha um jeito pronto ou ligue só as regras que quiser. Vale para todas as vagas."
      >
        {processo ? <FormularioProcesso inicial={processo} agencia={agencia} /> : indisponivel}
      </CaixaConfig>
      <CaixaConfig
        id="etapas"
        icone={<Columns3 aria-hidden className="size-5 text-ink-muted" />}
        titulo="Etapas do quadro"
        texto="Crie etapas suas, como “Entrevista RH” ou “Teste técnico”. Cada uma vira uma coluna no quadro, logo depois da etapa que você escolher. O candidato continua vendo a etapa de sempre."
      >
        {!etapas ? (
          indisponivel
        ) : administra ? (
          <EditorEtapas inicial={etapas} />
        ) : (
          <p className="text-body-sm">Só quem administra a conta muda as etapas.</p>
        )}
      </CaixaConfig>
      <CaixaConfig
        id="retorno"
        icone={<RotateCcw aria-hidden className="size-5 text-ink-muted" />}
        titulo="Retorno a quem não seguiu"
        texto="A mensagem que a pessoa recebe quando é dispensada ou sai do processo. Vem ligada no Publike."
      >
        {!retorno ? (
          indisponivel
        ) : administra ? (
          <FormRetorno retorno={retorno} exemplo={{ nome: "Ana", vaga: "Atendente", empresa }} />
        ) : (
          <p className="text-body-sm">{retorno.ligado ? "Ligado." : "Desligado."} Só quem administra a conta muda.</p>
        )}
      </CaixaConfig>
    </>
  );
}

async function AbaCandidatura() {
  const padroes = await padroesDaConta();
  const perguntas = padroes ? lerPerguntas(padroes.perguntas) : null;
  return (
    <CaixaConfig
      id="candidatura"
      icone={<ClipboardList aria-hidden className="size-5 text-ink-muted" />}
      titulo="Como as vagas novas começam"
      texto="O formulário de publicar já vem assim. Em cada vaga, dá para mudar."
    >
      {padroes ? (
        <FormularioCandidatura inicial={padroes} perguntas={perguntas?.ok ? perguntas.perguntas : []} />
      ) : (
        indisponivel
      )}
    </CaixaConfig>
  );
}

async function AbaEntrevistas() {
  const [faixas, modelos] = await Promise.all([horariosLivres(), modelosDaConta().catch(() => null)]);
  return (
    <>
      <CaixaConfig
        id="horarios"
        icone={<CalendarClock aria-hidden className="size-5 text-ink-muted" />}
        titulo="Horários livres para entrevista"
        texto="Quando você deixar o candidato escolher o horário, “Usar meus horários livres” preenche os próximos horários vagos daqui, sem os que já estão marcados."
      >
        {faixas ? <EditorHorarios inicial={faixas} /> : indisponivel}
      </CaixaConfig>
      <CaixaConfig
        id="mensagens"
        icone={<MessageSquareText aria-hidden className="size-5 text-ink-muted" />}
        titulo="Mensagens prontas"
        texto="Para mandar a um ou a vários candidatos de uma vez, no quadro e na ficha. As automações de cada vaga também usam."
      >
        {modelos ? <ModelosDeMensagem modelos={modelos} /> : indisponivel}
      </CaixaConfig>
      <p className="text-body-sm text-ink-muted">
        As perguntas que o chat faz no match, a entrevista em vídeo e as mensagens ao mudar de etapa ficam nas Automações
        de cada vaga.
      </p>
    </>
  );
}

async function AbaContratacao({ agencia }: { agencia: boolean }) {
  const padroes = await padroesDaConta();
  return (
    <CaixaConfig
      id="contratacao"
      icone={<FileSignature aria-hidden className="size-5 text-ink-muted" />}
      titulo="A proposta e os documentos"
      texto="Cada proposta nova começa assim, e você ajusta antes de mandar."
    >
      {padroes ? <FormularioContratacao inicial={padroes} agencia={agencia} /> : indisponivel}
    </CaixaConfig>
  );
}

type MinhaApi = {
  quem_contrata: boolean;
  pode_gerir?: boolean;
  ligada?: boolean;
  com_plano?: boolean;
  limite?: number;
  limite_plano?: number;
  chaves_por_conta?: number;
  usadas_hoje?: number;
  chaves?: ChaveDaApi[];
};

/**
 * A API para o sistema da empresa (17/11/2026, Marcelo: "preciso criar api publica para vagas, uma agencia pediu, tem
 * CRM e quer integrar"): o que ela faz, o uso de hoje e o limite, e as chaves (só o dono e os admins da equipe mexem).
 */
async function AbaApi() {
  const supabase = await criarClienteServidor();
  const [{ data, error }, agora] = await Promise.all([supabase.rpc("minha_api"), agoraDaRequisicao()]);
  if (error || !data) return indisponivel;
  const api = data as MinhaApi;
  if (!api.quem_contrata) return <Aviso tipo="info" titulo="A API é para quem contrata" />;
  return (
    <CaixaConfig
      id="api"
      icone={<KeyRound aria-hidden className="size-5 text-ink-muted" />}
      titulo="API para o seu sistema"
      texto="Com a API, o CRM ou o sistema de recrutamento da sua empresa recebe os candidatos das suas vagas e muda a etapa deles (aceitar, dispensar, Em análise, Entrevista, Contratado), sem digitar no Publike. O candidato recebe os mesmos avisos de quando você faz pelo site."
    >
      {api.ligada === false && (
        <Aviso tipo="alerta" titulo="A API está desligada agora">
          As chaves continuam guardadas e voltam a funcionar quando ela for ligada de novo.
        </Aviso>
      )}
      <div className="flex flex-col gap-1 text-body-sm">
        <p>
          Hoje: <strong>{formatarNumero(api.usadas_hoje ?? 0)}</strong> de {formatarNumero(api.limite ?? 0)} chamadas
          {api.com_plano ? ", o limite do seu plano." : ", o limite grátis."} O limite volta à meia-noite.
        </p>
        {!api.com_plano && api.limite_plano ? (
          <p className="text-ink-muted">
            Nos planos, são {formatarNumero(api.limite_plano)} chamadas por dia.{" "}
            <Link href="/painel/planos" className="text-ink underline underline-offset-2">
              Ver os planos
            </Link>
          </p>
        ) : null}
        <p>
          <Link href={CAMINHO_DOCUMENTACAO} className="text-ink underline underline-offset-2">
            Ver a documentação da API
          </Link>
          <span className="text-ink-muted">: como mandar a chave, os endereços e exemplos para quem cuida do seu sistema.</span>
        </p>
      </div>
      {api.pode_gerir ? (
        <ChavesDaApi chaves={api.chaves ?? []} maximo={api.chaves_por_conta ?? 5} agora={agora} />
      ) : (
        <p className="text-body-sm">Só o dono da conta ou um admin da equipe cria e apaga as chaves da API.</p>
      )}
    </CaixaConfig>
  );
}
