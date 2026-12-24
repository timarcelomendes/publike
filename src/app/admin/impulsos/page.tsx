import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import {
  AtualizarImpulsos,
  ConfigImpulsos,
  PararImpulso,
  TestarGoogleAds,
} from "@/components/admin/impulsos";
import { CorrendoAgora, type Cliente } from "@/components/admin/impulsos-correndo";
import { VisaoGlobal } from "@/components/admin/impulsos-global";
import { VisaoGlobalDosPacotes } from "@/components/admin/impulsos-global-pacotes";
import { ListaDeAjustes, type AjusteDoAdmin } from "@/components/admin/impulsos-ajustes";
import { HistoricoDeImpulsos } from "@/components/admin/impulsos-historico";
import { ehCorrendo, quemPediu } from "@/components/admin/impulsos-nomes";
import { NovoImpulso } from "@/components/admin/impulsos-novo";
import { ChaveDaGeral } from "@/components/admin/impulsos-chave-da-geral";
import { ChaveDoConvite, type PacoteComConvite } from "@/components/admin/impulsos-convite";
import { ConfigDoPacote } from "@/components/admin/impulsos-pacote";
import { GruposDaGeral, type LinhaDoGrupo } from "@/components/admin/impulsos-grupos";
import { RaiosDaGeral, type LinhaDoRaio } from "@/components/admin/impulsos-raios";
import type { PacoteComPonto, RaioGuardado } from "@/lib/raios-da-geral";
import { candidatosDosDados, planoDoDia } from "@/lib/servidor/grupos-da-geral";
import { TiposDeVaga } from "@/components/admin/impulsos-tipos";
import { Filtros, Numero, Secao, Situacao } from "@/components/admin/ui";
import { Aviso } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import type {
  CampanhaDoAdmin,
  ConfigImpulso,
  ImpulsoDoAdmin,
  PacoteAVenda,
  PrecoImpulso,
  ResultadoPorTipo,
  TipoDeVaga,
  VagaParaImpulso,
} from "@/lib/acoes/admin-impulsos";
import { formatarMoeda, formatarNumero, plural, primeiro, tempoRelativo } from "@/lib/formato";
import { contaDeAnuncios, situacaoGoogleAds } from "@/lib/servidor/google-ads-api";
import { possoVerTela } from "@/lib/servidor/telas-do-admin";
import { criarClienteAdmin, ehAdminLocal } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { agoraDaRequisicao } from "@/lib/tempo";
import { UUID } from "@/lib/validacao";

export const metadata: Metadata = { title: "Impulsos" };
// o "Atualizar" roda uma volta do robô dentro da ação (até uns 35 segundos)
export const maxDuration = 60;

// O impulso da vaga no Google (claude/plano-impulsionar-vaga.md; por cliente e por tipo de vaga desde 12/11/2026,
// claude/plano-impulsos-por-cliente.md). A tela em abas, na ordem do uso: Agora (o que precisa de atenção, os números
// do mês e o que corre, por cliente), Novo impulso (as vagas de um cliente numa campanha só), Histórico (com o
// resultado por tipo de vaga) e Regras (os tipos de vaga, os preços, o grátis, o automático e o raio). O robô
// (lib/servidor/impulsos.ts) faz o resto sozinho, pela fila.

type Dados = {
  precos: PrecoImpulso[];
  config: ConfigImpulso;
  mes: {
    entrou: number;
    verba: number;
    gasto: number;
    cliques?: number;
    curtidas?: number;
    impulsos: number;
    automatico_verba?: number;
    automaticos?: number;
    automaticos_no_ar?: number;
  };
  tipos?: { id: string; nome: string; dias: number | null; verba: number | null; raio: number | null }[];
  campanhas?: CampanhaDoAdmin[];
  impulsos: ImpulsoDoAdmin[];
  por_tipo?: ResultadoPorTipo[];
  /** o pacote de candidatos (migração 20270519120000; antes dela, não vem) */
  pacotes?: PacoteAVenda[];
  geral_alvo?: number | null;
  saldo_clientes?: number;
};

/** Novo impulso: o pacote de candidatos (desde 14/11/2026) ou a campanha no Google (o de antes). */
type Produto = "pacote" | "google";

const ABAS = [
  { valor: "agora", nome: "Agora" },
  { valor: "global", nome: "Visão global" },
  { valor: "novo", nome: "Novo impulso" },
  { valor: "historico", nome: "Histórico" },
  { valor: "regras", nome: "Regras" },
] as const;
type Aba = (typeof ABAS)[number]["valor"];

export default function Impulsos({ searchParams }: PageProps<"/admin/impulsos">) {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      {searchParams.then((sp) => {
        const pedida = primeiro(sp.aba);
        const aba: Aba = ABAS.some((a) => a.valor === pedida) ? (pedida as Aba) : "agora";
        const conta = primeiro(sp.conta);
        const produto: Produto = primeiro(sp.produto) === "google" ? "google" : "pacote";
        const pedido = primeiro(sp.periodo);
        const periodo: ChavePeriodo = PERIODOS_DOS_NUMEROS.some((x) => x.valor === pedido) ? (pedido as ChavePeriodo) : "30";
        return (
          <Conteudo aba={aba} conta={conta && UUID.test(conta) ? conta : null} produto={produto} periodo={periodo} />
        );
      })}
    </Suspense>
  );
}

const comTracos = (c: string) => c.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");
const reais = (v: number) => formatarMoeda(Math.round(v * 100) / 100);

function clientesCorrendo(d: Dados): Cliente[] {
  const m = new Map<string, Cliente>();
  const doCliente = (conta_id: string, nome: string) => {
    let c = m.get(conta_id);
    if (!c) {
      c = { conta_id, nome, campanha: null, vagas: [], avulsos: [], problema: false, recente: "" };
      m.set(conta_id, c);
    }
    return c;
  };
  for (const k of d.campanhas ?? []) {
    if (!ehCorrendo(k.situacao)) continue;
    const c = doCliente(k.conta_id, k.nome);
    c.campanha = k;
    c.problema ||= Boolean(k.erro);
    if (k.criado_em > c.recente) c.recente = k.criado_em;
  }
  for (const i of d.impulsos) {
    const daCampanha = i.campanha_cliente_id && m.get(i.conta_id)?.campanha?.id === i.campanha_cliente_id;
    if (!daCampanha && !ehCorrendo(i.situacao)) continue;
    const c = doCliente(i.conta_id, i.conta);
    if (daCampanha) c.vagas.push(i);
    else c.avulsos.push(i);
    c.problema ||= Boolean(i.erro) && ehCorrendo(i.situacao);
    if (i.criado_em > c.recente) c.recente = i.criado_em;
  }
  return [...m.values()].sort((a, b) => Number(b.problema) - Number(a.problema) || b.recente.localeCompare(a.recente));
}

async function Conteudo({
  aba,
  conta,
  produto,
  periodo,
}: {
  aba: Aba;
  conta: string | null;
  produto: Produto;
  periodo: ChavePeriodo;
}) {
  // o admin do computador do dono ou, no site no ar, a equipe publike.org (Admin › Quem vê cada tela)
  const admin = await ehAdminLocal();
  if (!admin && !(await possoVerTela("/admin/impulsos"))) notFound();
  const c = admin ? criarClienteAdmin() : await criarClienteServidor();
  const [{ data, error }, { data: dc }] = await Promise.all([
    c.rpc("admin_impulsos"),
    // o convite do pacote (migração 20270717120000; sem ela, a chave não aparece)
    c.rpc("admin_convite_do_pacote"),
  ]);
  const convite = dc as {
    ligado: boolean;
    maximo: number;
    hora_inicio: number;
    hora_fim: number;
    rodou_em: string | null;
    pacotes: PacoteComConvite[];
  } | null;
  if (error || !data) {
    return (
      <Aviso tipo="alerta" titulo="Rode a migração do impulso">
        Falta rodar no Supabase as migrações do impulso (de 20270423120000 a 20270430120000).
      </Aviso>
    );
  }
  const d = data as unknown as Dados;
  const agora = await agoraDaRequisicao();
  const g = situacaoGoogleAds();
  const contaGoogle = contaDeAnuncios();
  const algumAVenda = d.precos.some((p) => p.ligado);
  // o pacote de candidatos (migração 20270519120000): à venda só com a venda ligada e um pacote ligado
  const pacoteAVenda = Boolean(d.config.pacote_ligado) && (d.pacotes ?? []).some((p) => p.ligado);
  const pacotesNoAr = d.impulsos.filter((i) => i.produto === "candidatos" && i.situacao === "no_ar").length;
  const correndo = d.impulsos.filter((i) => ehCorrendo(i.situacao));
  // o produto de antes (a campanha no Google por vaga, com a venda desligada desde 14/11): as telas dele só aparecem
  // enquanto houver algo dele à venda ou correndo (14/11/2026, Marcelo: "porque aparece coisas das estratégias
  // anteriores, não deve")
  const antigo =
    algumAVenda ||
    Boolean(d.config.auto_ligado) ||
    correndo.some((i) => i.produto !== "candidatos") ||
    (d.campanhas ?? []).some((k) => ehCorrendo(k.situacao));
  const travados = [
    ...correndo.filter((i) => i.erro),
    ...(d.campanhas ?? []).filter((k) => ehCorrendo(k.situacao) && k.erro),
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-h2">Impulsos</h1>
            <p className="mt-1 max-w-2xl text-body-sm text-ink-muted">
              Desde 14/11, o pacote de candidatos: a vaga entra no quadro “Vagas impulsionadas na região” até chegarem os
              candidatos
              {Number(d.config.pacote_verba_dia ?? 0) > 0 &&
              Number(d.config.geral_maximo ?? 0) > Number(d.config.geral_base ?? 0)
                ? ", e cada pacote no ar soma verba à campanha geral."
                : ". A campanha geral fica na base: os pacotes não somam verba."}
            </p>
          </div>
          {g.ligado && <TestarGoogleAds />}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <Situacao ok={g.ligado}>
            {g.ligado ? `Google Ads ligado na conta ${comTracos(contaGoogle)}` : `Falta no servidor: ${g.falta.join(", ")}`}
          </Situacao>
          <Situacao ok={pacoteAVenda}>{pacoteAVenda ? "Pacote à venda" : "Pacote fora de venda"}</Situacao>
          {d.pacotes && (
            <Situacao ok={pacotesNoAr > 0}>
              {pacotesNoAr > 0 ? plural(pacotesNoAr, "pacote no destaque", "pacotes no destaque") : "Nenhum pacote no destaque"}
            </Situacao>
          )}
          {algumAVenda && <Situacao ok>Impulso no Google à venda</Situacao>}
          <Situacao ok={Boolean(d.config.auto_ligado)}>
            {d.config.auto_ligado
              ? `Automático: ${reais(Number(d.mes.automatico_verba ?? 0))} de ${reais(Number(d.config.auto_verba_mes))} no mês`
              : "Automático desligado"}
          </Situacao>
          <Situacao ok={travados.length === 0}>
            {travados.length === 0 ? "Nenhum travado" : plural(travados.length, "travado", "travados")}
          </Situacao>
        </div>
        {d.pacotes && (
          <ChaveDaGeral
            ligada={Boolean(d.config.geral_ligada)}
            pronta={Boolean(d.config.geral_conta && d.config.geral_campanha_id)}
            alvo={d.geral_alvo == null ? null : Number(d.geral_alvo)}
            base={Number(d.config.geral_base ?? 60)}
            maximo={Number(d.config.geral_maximo ?? 150)}
            porPacote={Number(d.config.pacote_verba_dia ?? 0)}
            noAr={pacotesNoAr}
            ultima={{
              em: d.config.geral_feita_em ?? null,
              valor: d.config.geral_valor == null ? null : Number(d.config.geral_valor),
              erro: d.config.geral_erro ?? null,
              erro_em: d.config.geral_erro_em ?? null,
            }}
            voltando={Boolean(d.config.geral_voltar)}
          />
        )}
        {d.pacotes && convite && (
          <ChaveDoConvite
            ligado={Boolean(convite.ligado)}
            maximo={Number(convite.maximo ?? 30)}
            horaInicio={Number(convite.hora_inicio ?? 8)}
            horaFim={Number(convite.hora_fim ?? 21)}
            rodouEm={convite.rodou_em ?? null}
            pacotes={(convite.pacotes ?? []).map((p) => ({
              ...p,
              alvo: Number(p.alvo),
              entregues: Number(p.entregues),
              convidados: Number(p.convidados),
              curtiram: Number(p.curtiram),
              whatsapp: Number(p.whatsapp ?? 0),
              whatsapp_curtiram: Number(p.whatsapp_curtiram ?? 0),
            }))}
          />
        )}
        {!g.ligado && (
          <ol className="flex max-w-2xl list-decimal flex-col gap-1 pl-5 text-body-sm text-ink-muted">
            <li>No Google Cloud do Publike, ative a Google Ads API e peça o acesso Explorer (vem na hora).</li>
            <li>
              Gere o refresh token com o escopo https://www.googleapis.com/auth/adwords, entrando com a conta dona do Google
              Ads.
            </li>
            <li>Na Vercel, ponha GOOGLE_ADS_CLIENT_ID, GOOGLE_ADS_CLIENT_SECRET, GOOGLE_ADS_REFRESH_TOKEN e GOOGLE_ADS_CONTA.</li>
          </ol>
        )}
      </header>

      <nav aria-label="Partes da tela de impulsos" className="sem-barra -mx-4 -mt-2 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {ABAS.map((a) => {
          const atual = a.valor === aba;
          return (
            <Link
              key={a.valor}
              href={a.valor === "agora" ? "/admin/impulsos" : `/admin/impulsos?aba=${a.valor}`}
              scroll={false}
              aria-current={atual ? "page" : undefined}
              className={`-mb-px inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-2 px-3 text-label transition-colors ${
                atual ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {a.nome}
              {a.valor === "agora" && correndo.length > 0 && (
                <span className="min-w-6 rounded-pill bg-surface-300 px-1.5 text-center text-caption leading-6 text-ink tabular-nums">
                  {correndo.length}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {aba === "agora" && (
        <>
          <Agora
            d={d}
            agora={agora}
            ligado={g.ligado}
            antigo={antigo}
            geral={antigo ? null : await numerosDaGeral(c, datasDoPeriodo(periodo, agora))}
            periodo={periodo}
          />
          {antigo && <AjustesDiarios ligado={d.config.motor_ligado} />}
          {antigo && <CaminhoDoAnuncio cliques={new Map(d.impulsos.map((i) => [i.id, i.totais.cliques]))} />}
        </>
      )}
      {aba === "global" && (
        <Secao
          titulo="Visão global"
          descricao={
            antigo
              ? "Cada cliente com impulso correndo: quanto gastou da verba, quantas vagas estão no ar e o que trouxe. Toque no nome da coluna para ordenar."
              : "Cada cliente com pacote correndo: quantos candidatos já chegaram dos contratados, quantos pacotes estão no ar, as visitas das vagas e as curtidas. Toque no nome da coluna para ordenar."
          }
        >
          {antigo ? (
            <VisaoGlobal clientes={clientesCorrendo(d)} />
          ) : (
            <VisaoGlobalDosPacotes clientes={clientesCorrendo(d)} />
          )}
        </Secao>
      )}
      {aba === "novo" && (
        <Novo d={d} conta={conta} ligado={g.ligado} produto={antigo ? produto : "pacote"} antigo={antigo} />
      )}
      {aba === "historico" && (
        <>
          {antigo && <ResultadoPorTipoDeVaga linhas={d.por_tipo ?? []} />}
          <Secao titulo="Todos os impulsos" descricao="Os 200 mais novos e os que estão correndo.">
            {d.impulsos.length === 0 ? (
              <p className="text-body-sm text-ink-muted">Nenhum impulso ainda.</p>
            ) : (
              <HistoricoDeImpulsos impulsos={d.impulsos} tipos={(d.tipos ?? []).map((t) => t.nome)} agora={agora} />
            )}
          </Secao>
        </>
      )}
      {aba === "regras" && <Regras d={d} antigo={antigo} />}
    </div>
  );
}

/** Os números da campanha geral no mês e o que os pacotes entregaram (migração 20270528120000; sem ela, null). */
type NumerosDaGeral = {
  tem_campanha: boolean;
  geral: { custo: number; cliques: number; vistas: number } | null;
  medido_em: string | null;
  candidaturas: number;
  pacotes_no_mes: number;
  pacotes_pagos: number;
};

/**
 * Os períodos dos números (15/11/2026, Marcelo: "ultimos 7 dias, 14dias, ultimos 30 dias (corrente) e ultimo mes de 1 a
 * 30"): os últimos N dias contam com hoje; o mês passado vai do dia 1 ao último dia dele. Em Brasília.
 */
const PERIODOS_DOS_NUMEROS = [
  { valor: "7", nome: "Últimos 7 dias" },
  { valor: "14", nome: "Últimos 14 dias" },
  { valor: "30", nome: "Últimos 30 dias" },
  { valor: "mes-passado", nome: "Mês passado" },
] as const;
type ChavePeriodo = (typeof PERIODOS_DOS_NUMEROS)[number]["valor"];

const diaEmBrasilia = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(ms),
  );

function datasDoPeriodo(p: ChavePeriodo, agora: number) {
  const hoje = diaEmBrasilia(agora);
  if (p === "mes-passado") {
    const [a, m] = hoje.split("-").map(Number);
    const ano = m === 1 ? a - 1 : a;
    const mes = m === 1 ? 12 : m - 1;
    const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    const mm = String(mes).padStart(2, "0");
    return { de: `${ano}-${mm}-01`, ate: `${ano}-${mm}-${String(ultimo).padStart(2, "0")}` };
  }
  const n = Number(p);
  const [a, m, d] = hoje.split("-").map(Number);
  const de = new Date(Date.UTC(a, m - 1, d - (n - 1))).toISOString().slice(0, 10);
  return { de, ate: hoje };
}

/** "1/11 a 15/11" ou "outubro (1 a 31)". */
function nomeDoPeriodo(p: ChavePeriodo, datas: { de: string; ate: string }) {
  const [, md, dd] = datas.de.split("-");
  const [, ma, da] = datas.ate.split("-");
  if (p === "mes-passado") {
    const nome = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(`${datas.de}T12:00:00Z`));
    return `${nome} (1 a ${Number(da)})`;
  }
  return `${Number(dd)}/${Number(md)} a ${Number(da)}/${Number(ma)}`;
}

async function numerosDaGeral(
  c: ReturnType<typeof criarClienteAdmin> | Awaited<ReturnType<typeof criarClienteServidor>>,
  datas: { de: string; ate: string },
) {
  const { data, error } = await c.rpc("admin_numeros_da_geral", { p_de: datas.de, p_ate: datas.ate });
  return error ? null : (data as unknown as NumerosDaGeral);
}

function Agora({
  d,
  agora,
  ligado,
  antigo,
  geral,
  periodo,
}: {
  d: Dados;
  agora: number;
  ligado: boolean;
  antigo: boolean;
  geral: NumerosDaGeral | null;
  periodo: ChavePeriodo;
}) {
  const clientes = clientesCorrendo(d);
  const correndo = d.impulsos.filter((i) => ehCorrendo(i.situacao));
  // o que precisa do admin: o que travou (o robô tenta de novo sozinho, mas é bom olhar) e o que o Google recusou
  const semana = agora - 7 * 86_400_000;
  const recusados = d.impulsos.filter(
    (i) => i.situacao === "devolvido" && i.motivo?.startsWith("O Google não aprovou") && Date.parse(i.criado_em) > semana,
  );
  const travados = correndo.filter((i) => i.erro);
  const campanhasTravadas = (d.campanhas ?? []).filter((k) => ehCorrendo(k.situacao) && k.erro);
  const gasto = Number(d.mes.gasto);
  const curtidas = Number(d.mes.curtidas ?? 0);
  const cliques = Number(d.mes.cliques ?? 0);

  return (
    <>
      {(travados.length > 0 || campanhasTravadas.length > 0 || recusados.length > 0) && (
        <Secao
          titulo="Precisa de você"
          descricao="O robô tenta de novo sozinho, com espera crescente. Se o erro continua, veja o motivo ou pare o impulso."
        >
          <ul className="flex flex-col divide-y divide-line">
            {campanhasTravadas.map((k) => (
              <li key={k.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="text-label">Campanha de {k.nome}</span>
                  <span className="mt-0.5 block max-w-2xl text-body-sm break-words text-danger">
                    {k.erro}
                    {k.erro_desde && ` (desde ${tempoRelativo(k.erro_desde, agora)})`}
                  </span>
                </span>
              </li>
            ))}
            {travados.map((i) => (
              <li key={i.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="text-label">{i.titulo}</span>
                  <span className="text-body-sm text-ink-muted">, de {i.conta}</span>
                  <span className="mt-0.5 block max-w-2xl text-body-sm break-words text-danger">
                    {i.erro}
                    {i.erro_desde && ` (desde ${tempoRelativo(i.erro_desde, agora)})`}
                  </span>
                </span>
                {!i.pausar && <PararImpulso id={i.id} noAr={i.situacao === "no_ar"} />}
              </li>
            ))}
            {recusados.map((i) => (
              <li key={i.id} className="py-3 first:pt-0 last:pb-0">
                <span className="text-label">{i.titulo}</span>
                <span className="text-body-sm text-ink-muted">, de {i.conta}</span>
                <span className="mt-0.5 block max-w-2xl text-body-sm text-ink-muted">{i.motivo}</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <div className="-mb-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <p className="max-w-xl pt-1.5 text-body-sm text-ink-muted">
          {antigo
            ? "Os números vêm do Google a cada 2 horas. Para ver os de agora, atualize."
            : "Os candidatos dos pacotes contam na hora. O gasto da campanha geral vem do Google a cada 2 horas; para ver o de agora, atualize."}
        </p>
        {ligado && <AtualizarImpulsos />}
      </div>
      {antigo || !geral ? (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Numero
          rotulo="Correndo agora"
          valor={correndo.length}
          detalhe={
            clientes.length
              ? `${quemPediu(correndo)}, de ${plural(clientes.length, "cliente", "clientes")}`
              : "Nenhum impulso correndo"
          }
        />
        <Numero
          rotulo="Gasto no mês"
          valor={Math.round(gasto * 100) / 100}
          moeda
          detalhe={`no Google, de ${reais(Number(d.mes.verba))} separados`}
        />
        <Numero
          rotulo="Curtidas no mês"
          valor={curtidas}
          detalhe={
            curtidas > 0
              ? `${reais(gasto / curtidas)} por curtida, ${plural(cliques, "clique", "cliques")}`
              : plural(cliques, "clique", "cliques")
          }
        />
        <Numero
          rotulo="Vendido no mês"
          valor={Math.round(Number(d.mes.entrou) * 100) / 100}
          moeda
          detalhe="Impulsos pagos pelos clientes"
        />
      </div>
      ) : (
        <NumerosDosPacotes d={d} geral={geral} clientes={clientes.length} agora={agora} periodo={periodo} />
      )}

      <Secao
        titulo="Correndo agora"
        descricao={antigo ? "Por cliente: no ar, em revisão ou nascendo no Google." : "Por cliente: os pacotes de candidatos no destaque."}
        acoes={
          ligado ? (
            <BotaoLink href="/admin/impulsos?aba=novo" tamanho="sm" variante="primario">
              <Plus aria-hidden />
              Novo impulso
            </BotaoLink>
          ) : null
        }
      >
        {clientes.length === 0 ? (
          <p className="text-body-sm text-ink-muted">
            Nenhum impulso correndo agora. Em Novo impulso, escolha as vagas de um cliente.
          </p>
        ) : (
          <CorrendoAgora clientes={clientes} agora={agora} />
        )}
      </Secao>
    </>
  );
}

/**
 * Os números do produto de agora (15/11/2026, Marcelo: "Quero que fique tudo aderente"): os pacotes no ar com os
 * candidatos que já chegaram, o gasto da campanha geral no mês (do Google), as candidaturas que os pacotes entregaram
 * no mês com o custo de cada uma e o que os clientes pagaram.
 */
function NumerosDosPacotes({
  d,
  geral,
  clientes,
  agora,
  periodo,
}: {
  d: Dados;
  geral: NumerosDaGeral;
  clientes: number;
  agora: number;
  periodo: ChavePeriodo;
}) {
  const datas = datasDoPeriodo(periodo, agora);
  const quando = nomeDoPeriodo(periodo, datas);
  const noAr = d.impulsos.filter((i) => i.produto === "candidatos" && i.situacao === "no_ar");
  const alvo = noAr.reduce((t, i) => t + Number(i.alvo ?? 0), 0);
  const chegaram = noAr.reduce((t, i) => t + Math.min(Number(i.entregues ?? 0), Number(i.alvo ?? 0)), 0);
  const custo = Number(geral.geral?.custo ?? 0);
  const cliques = Number(geral.geral?.cliques ?? 0);
  const candidaturas = Number(geral.candidaturas ?? 0);
  return (
    <div className="flex flex-col gap-3">
      <Filtros
        rotulo="Período"
        opcoes={PERIODOS_DOS_NUMEROS.map((x) => ({ valor: x.valor, nome: x.nome }))}
        atual={periodo}
        link={(v) => (v === "30" ? "/admin/impulsos" : `/admin/impulsos?periodo=${v}`)}
        discreto
      />
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Numero
        rotulo="Pacotes no ar"
        valor={noAr.length}
        detalhe={
          noAr.length
            ? `Agora: ${formatarNumero(chegaram)} de ${formatarNumero(alvo)} candidatos já chegaram, de ${plural(clientes, "cliente", "clientes")}`
            : "Nenhum pacote no ar"
        }
      />
      <Numero
        rotulo="Campanha geral"
        valor={Math.round(custo * 100) / 100}
        moeda
        detalhe={
          !geral.tem_campanha
            ? "Escolha a campanha geral em Regras"
            : geral.geral
              ? `${quando}: ${plural(cliques, "clique", "cliques")}${cliques > 0 ? ` a ${reais(custo / cliques)}` : ""}${geral.medido_em ? `; medido ${tempoRelativo(geral.medido_em, agora)}` : ""}`
              : "Ainda sem a medida do Google: atualize"
        }
      />
      {/* sem dividir o gasto da campanha geral pelos candidatos dos pacotes (17/11/2026): ela traz gente para todas as
          vagas, e os candidatos dos pacotes chegam pelo destaque no Publike; a conta dava "R$ 254,96 por candidato" */}
      <Numero
        rotulo="Candidatos dos pacotes"
        valor={candidaturas}
        detalhe={`${quando}, com os pacotes que já acabaram: as curtidas de quem chegou pelo destaque`}
      />
      <Numero
        rotulo="Vendido"
        valor={Math.round(Number(geral.pacotes_pagos ?? 0) * 100) / 100}
        moeda
        detalhe={`${quando}: pacotes pagos pelos clientes`}
      />
    </div>
    </div>
  );
}

async function Novo({
  d,
  conta,
  ligado,
  produto,
  antigo,
}: {
  d: Dados;
  conta: string | null;
  ligado: boolean;
  produto: Produto;
  /** o produto de antes ainda à venda ou correndo: dá para escolher a campanha no Google */
  antigo: boolean;
}) {
  const escolha = !antigo ? null : (
    <nav aria-label="O que dar" className="flex flex-wrap gap-2">
      {(
        [
          ["pacote", "Pacote de candidatos"],
          ["google", "Campanha no Google"],
        ] as const
      ).map(([valor, nome]) => (
        <Link
          key={valor}
          href={`/admin/impulsos?aba=novo${valor === "google" ? "&produto=google" : ""}${conta ? `&conta=${conta}` : ""}`}
          scroll={false}
          aria-current={produto === valor ? "page" : undefined}
          className={`inline-flex min-h-10 items-center rounded-pill border px-4 text-label transition-colors ${
            produto === valor ? "border-ink bg-ink text-surface-100" : "border-line text-ink hover:bg-surface-300"
          }`}
        >
          {nome}
        </Link>
      ))}
    </nav>
  );
  if (produto === "google" && !ligado) {
    return (
      <Secao titulo="Novo impulso">
        {escolha}
        <p className="text-body-sm text-ink-muted">Ligue o Google Ads primeiro (veja o alto da página).</p>
      </Secao>
    );
  }
  if (produto === "pacote" && !d.pacotes) {
    return (
      <Secao titulo="Novo impulso">
        {escolha}
        <p className="text-body-sm text-ink-muted">Rode a migração 20270519120000 para dar pacotes de candidatos.</p>
      </Secao>
    );
  }
  // aberto pelo "Mais vagas" de um cliente: as vagas dele já vêm prontas
  let vagasIniciais: VagaParaImpulso[] | null = null;
  if (conta) {
    const admin = await ehAdminLocal();
    const c = admin ? criarClienteAdmin() : await criarClienteServidor();
    const { data } = await c.rpc("admin_vagas_para_impulso", { p_busca: "", p_tipo: null, p_conta: conta });
    vagasIniciais = (data ?? []) as unknown as VagaParaImpulso[];
  }
  return (
    <Secao
      titulo="Novo impulso"
      descricao={
        produto === "pacote"
          ? "Presente do Publike no piloto: procure o cliente, o título ou o tipo de vaga e marque as vagas de um cliente. Cada uma entra no quadro “Vagas impulsionadas na região” até chegarem os candidatos ou acabar o prazo, e soma verba à campanha geral. O cliente não paga nada; o que não chegar não vira saldo."
          : "Procure o cliente, o título ou o tipo de vaga e marque as vagas de um cliente. Elas entram numa campanha só no Google, com uma verba para todas: o Google põe o dinheiro nas vagas que mais aparecem na busca. A verba é do Publike; o cliente não paga nada e não gasta o impulso grátis dele."
      }
    >
      {escolha}
      <NovoImpulso
        key={`${produto}:${conta ?? "busca"}`}
        modo={produto}
        pacoteDias={Number(d.config.pacote_dias ?? 30)}
        tipos={(d.tipos ?? []).map((t) => ({ id: t.id, nome: t.nome }))}
        contaInicial={conta}
        vagasIniciais={vagasIniciais}
      />
    </Secao>
  );
}

function ResultadoPorTipoDeVaga({ linhas }: { linhas: ResultadoPorTipo[] }) {
  const porClique = (l: ResultadoPorTipo) => (l.cliques > 0 ? reais(l.gasto / l.cliques) : "—");
  const porCurtida = (l: ResultadoPorTipo) => (l.curtidas > 0 ? reais(l.gasto / l.curtidas) : "—");
  return (
    <Secao
      titulo="Resultado por tipo de vaga"
      descricao="Os impulsos dos últimos 90 dias, pelo tipo de cada vaga hoje. O custo por curtida mostra onde a verba rende mais."
    >
      {linhas.length === 0 ? (
        <p className="text-body-sm text-ink-muted">Nenhum impulso nos últimos 90 dias.</p>
      ) : (
        <div className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full min-w-[44rem] text-left text-body-sm">
            <thead className="text-ink-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-2 font-normal sm:pl-6">Tipo</th>
                <th className="px-3 py-2 text-right font-normal">Impulsos</th>
                <th className="px-3 py-2 text-right font-normal">Gasto</th>
                <th className="px-3 py-2 text-right font-normal">Vistas</th>
                <th className="px-3 py-2 text-right font-normal">Cliques</th>
                <th className="px-3 py-2 text-right font-normal">Curtidas</th>
                <th className="px-3 py-2 text-right font-normal">Por clique</th>
                <th className="px-5 py-2 text-right font-normal sm:pr-6">Por curtida</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {linhas.map((l) => (
                <tr key={l.tipo} className="border-b border-line last:border-0">
                  <td className="px-5 py-2.5 text-label sm:pl-6">{l.tipo}</td>
                  <td className="px-3 py-2.5 text-right">{l.impulsos}</td>
                  <td className="px-3 py-2.5 text-right">{reais(Number(l.gasto))}</td>
                  <td className="px-3 py-2.5 text-right">{formatarNumero(Number(l.impressoes))}</td>
                  <td className="px-3 py-2.5 text-right">{formatarNumero(Number(l.cliques))}</td>
                  <td className="px-3 py-2.5 text-right">{formatarNumero(Number(l.curtidas))}</td>
                  <td className="px-3 py-2.5 text-right">{porClique(l)}</td>
                  <td className="px-5 py-2.5 text-right sm:pr-6">{porCurtida(l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Secao>
  );
}

// o ajuste diário, em beta (src/lib/servidor/impulso-ajuste.ts): o que o robô mudou em cada manhã, campanha por campanha
async function AjustesDiarios({ ligado }: { ligado?: boolean }) {
  if (ligado === undefined) return null;
  const admin = await ehAdminLocal();
  const c = admin ? criarClienteAdmin() : await criarClienteServidor();
  const { data, error } = await c.rpc("admin_impulso_ajustes");
  const linhas = ((data ?? []) as unknown as AjusteDoAdmin[]).slice(0, 40);
  const mudaram = linhas.filter((l) => l.mudancas.some((m) => m.tipo !== "nada")).length;
  return (
    <Secao
      titulo="O ajuste diário (beta)"
      descricao={
        ligado
          ? `Toda manhã, para cada campanha no ar, pelos números do dia anterior: a verba do dia, o lance, as buscas que não são da vaga (com a IA) e o raio. O cliente vê o mesmo na página do impulso. Nos últimos 14 dias, ${plural(mudaram, "manhã mudou", "manhãs mudaram")} alguma coisa. Liga, desliga e muda os limites em Regras.`
          : "Desligado em Regras: os impulsos seguem com a verba, o lance, as buscas e o raio com que nasceram."
      }
    >
      {error ? (
        <p className="text-body-sm text-ink-muted">Rode a migração 20270509120000_impulso_ajuste_diario.sql para ver o ajuste.</p>
      ) : (
        <ListaDeAjustes linhas={linhas} />
      )}
    </Secao>
  );
}

type Caminho = {
  id: string;
  codigo: string;
  titulo: string;
  situacao: string;
  conta: string;
  abriu: number;
  tocou: number;
  entrou: number;
  pedido: number;
  respondeu: number;
  curtiu: number;
};

type Passo = keyof Caminho | "cliques";

// a porcentagem de cada passo é sobre o passo de onde a pessoa vem (as perguntas e o WhatsApp só em algumas vagas: a
// curtida conta sobre quem entrou)
const PASSOS: { chave: Passo; nome: string; sobre?: Passo }[] = [
  { chave: "cliques", nome: "Clicou no Google" },
  { chave: "abriu", nome: "Abriu a vaga", sobre: "cliques" },
  { chave: "tocou", nome: "Tocou em Curtir", sobre: "abriu" },
  { chave: "entrou", nome: "Entrou ou criou a conta", sobre: "tocou" },
  { chave: "pedido", nome: "Viu perguntas ou WhatsApp" },
  { chave: "respondeu", nome: "Respondeu", sobre: "pedido" },
  { chave: "curtiu", nome: "Curtiu", sobre: "entrou" },
];

// o caminho de quem chega pelo anúncio (src/lib/impulso-passos.ts): onde a pessoa para entre o clique e a curtida
async function CaminhoDoAnuncio({ cliques }: { cliques: Map<string, number> }) {
  const admin = await ehAdminLocal();
  const c = admin ? criarClienteAdmin() : await criarClienteServidor();
  const { data, error } = await c.rpc("admin_impulso_caminho");
  const linhas = (data ?? []) as unknown as Caminho[];
  const valor = (l: Caminho, chave: Passo) =>
    chave === "cliques" ? Number(cliques.get(l.id) ?? 0) : Number(l[chave] ?? 0);
  return (
    <Secao
      titulo="O caminho de quem chega pelo anúncio"
      descricao="Quantas pessoas chegaram a cada passo, uma vez cada (os impulsos correndo e os dos últimos 30 dias). O passo com a queda maior é onde a pessoa desiste. As perguntas e o WhatsApp só aparecem nas vagas que pedem. O meio do caminho conta desde 12/11/2026."
    >
      {error ? (
        <p className="text-body-sm text-ink-muted">Rode a migração 20270505120000_impulso_caminho.sql para ver o caminho.</p>
      ) : linhas.length === 0 ? (
        <p className="text-body-sm text-ink-muted">Nenhum impulso nos últimos 30 dias.</p>
      ) : (
        <div className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full min-w-[52rem] text-left text-body-sm">
            <thead className="text-ink-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-2 font-normal sm:pl-6">Vaga</th>
                {PASSOS.map((p, n) => (
                  <th key={p.chave} className={`py-2 text-right font-normal ${n === PASSOS.length - 1 ? "px-5 sm:pr-6" : "px-3"}`}>
                    {p.nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {linhas.map((l) => (
                <tr key={l.id} className="border-b border-line align-top last:border-0">
                  <td className="px-5 py-2.5 sm:pl-6">
                    <span className="block text-label">{l.titulo}</span>
                    <span className="block text-caption text-ink-muted">
                      {l.conta}
                      {ehCorrendo(l.situacao) ? ", correndo" : ", encerrado"}
                    </span>
                  </td>
                  {PASSOS.map((p, n) => {
                    const v = valor(l, p.chave);
                    const antes = p.sobre ? valor(l, p.sobre) : 0;
                    const parte = antes > 0 ? Math.min(100, Math.round((100 * v) / antes)) : null;
                    return (
                      <td key={p.chave} className={`py-2.5 text-right ${n === PASSOS.length - 1 ? "px-5 sm:pr-6" : "px-3"}`}>
                        <span className={p.chave === "curtiu" ? "text-label" : undefined}>{formatarNumero(v)}</span>
                        {parte !== null && <span className="block text-caption text-ink-muted">{parte}%</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Secao>
  );
}

async function Regras({ d, antigo }: { d: Dados; antigo: boolean }) {
  const admin = await ehAdminLocal();
  const c = admin ? criarClienteAdmin() : await criarClienteServidor();
  const [{ data }, { data: dg }, { data: dr }] = await Promise.all([
    c.rpc("admin_tipos_de_vaga"),
    c.rpc("admin_grupos_da_geral"),
    c.rpc("admin_raios_da_geral"),
  ]);
  const t = (data ?? null) as { tipos: TipoDeVaga[]; outros: number } | null;
  const grupos = dg ? gruposParaOAdmin(dg as Parameters<typeof planoDoDia>[0] & GruposDoBanco) : null;
  const raios = dr ? raiosParaOAdmin(dr as RaiosDoBanco) : null;
  return (
    <>
      {grupos && (
        <Secao
          titulo="Grupos por função e cidade na campanha geral"
          descricao="Um grupo para cada função e cidade com vaga no ar, dentro da campanha geral: as palavras da IA, conferidas pelas regras, e o anúncio que leva à página da função ou da cidade. Quantos ficam ligados: a diferença que os pacotes põem no orçamento, dividida pela verba de cada grupo. O robô acerta uma vez por dia, depois das 6h, e logo depois de salvar aqui."
        >
          <GruposDaGeral {...grupos} />
        </Secao>
      )}
      {raios && (
        <Secao
          titulo="Raios das vagas impulsionadas na campanha geral"
          descricao="Cada pacote no ar ganha, na campanha geral, um raio em volta da vaga com o lance maior: quem está perto do estabelecimento vê o anúncio do Publike mais vezes. O dinheiro é o da campanha toda; o raio só dá preferência à região."
        >
          <RaiosDaGeral {...raios} />
        </Secao>
      )}
      {antigo && (
        <Secao
          titulo="Tipos de vaga"
          descricao="Cada vaga entra no primeiro tipo da lista que tiver uma das palavras no título (pelo começo da palavra e sem acento: “contab” pega contábil e contabilidade). Os dias e a verba do tipo são o ponto de partida do impulso pelo admin e do automático; o raio vale para todo impulso daquele tipo, também os que já estão no ar. Vazio segue a regra geral, logo abaixo."
        >
          {t ? (
            <TiposDeVaga tipos={t.tipos} outros={Number(t.outros)} />
          ) : (
            <p className="text-body-sm text-ink-muted">Rode a migração 20270430120000_impulso_por_cliente.sql para ver os tipos.</p>
          )}
        </Secao>
      )}
      {d.pacotes && (
        <Secao
          titulo="Pacote de candidatos"
          descricao="O cliente paga só pelos candidatos que chegarem pelo destaque; o que não chegar vira saldo dele. Os preços valem para as próximas compras."
        >
          <ConfigDoPacote
            pacotes={d.pacotes}
            config={{
              pacote_ligado: Boolean(d.config.pacote_ligado),
              pacote_dias: Number(d.config.pacote_dias ?? 30),
              pacote_verba_dia: Number(d.config.pacote_verba_dia ?? 0),
              geral_ligada: Boolean(d.config.geral_ligada),
              geral_conta: d.config.geral_conta ?? null,
              geral_campanha_id: d.config.geral_campanha_id ?? null,
              geral_base: Number(d.config.geral_base ?? 60),
              geral_maximo: Number(d.config.geral_maximo ?? 150),
            }}
          />
        </Secao>
      )}
      {antigo && (
        <Secao
          titulo="Impulso no Google: preços e regras gerais"
          descricao="O produto de antes, com a venda desligada desde 14/11. Os preços valem para as próximas compras; quem já pagou fica como comprou."
        >
          <ConfigImpulsos precos={d.precos} config={d.config} />
        </Secao>
      )}
    </>
  );
}

type RaiosDoBanco = {
  ligados?: boolean;
  km?: number | string;
  lance?: number;
  minimo?: number;
  feita_em?: string | null;
  erro?: string | null;
  erro_em?: string | null;
  raios?: (RaioGuardado & { medido_em?: string | null })[];
  pacotes?: PacoteComPonto[];
};

/** Os raios para a tela: um por pacote no ar (com o raio ou à espera dele) e os tirados nos últimos 7 dias. */
function raiosParaOAdmin(d: RaiosDoBanco) {
  const porImpulso = new Map((d.raios ?? []).map((r) => [r.impulso_id, r]));
  const noAr = new Set((d.pacotes ?? []).map((p) => p.impulso_id));
  const linha = (r: (typeof d.raios & object)[number] | undefined, p?: PacoteComPonto): LinhaDoRaio => ({
    impulso: r?.impulso_id ?? p!.impulso_id,
    titulo: r?.titulo ?? p?.titulo ?? "Vaga",
    cliente: r?.cliente ?? p?.cliente ?? null,
    situacao: !r || (r.situacao === "tirado" && p) ? "espera" : r.situacao === "ligado" ? "ligado" : r.situacao,
    lance: r?.lance ?? null,
    vistas: r?.vistas ?? null,
    cliques: r?.cliques ?? null,
    custo: r?.custo == null ? null : Number(r.custo),
    erro: r?.erro ?? null,
  });
  return {
    config: {
      ligados: Boolean(d.ligados),
      km: Number(d.km ?? 5),
      lance: Number(d.lance ?? 50),
      minimo: Number(d.minimo ?? 10),
    },
    linhas: [
      ...(d.pacotes ?? []).map((p) => linha(porImpulso.get(p.impulso_id), p)),
      ...(d.raios ?? []).filter((r) => !noAr.has(r.impulso_id)).map((r) => linha(r)),
    ],
    feitaEm: d.feita_em ?? null,
    erro: { texto: d.erro ?? null, em: d.erro_em ?? null },
  };
}

type GruposDoBanco = {
  ligados?: boolean;
  verba?: number | string;
  entrada?: number;
  alvo?: number | string;
  base?: number | string;
  feita_em?: string | null;
  erro?: string | null;
  erro_em?: string | null;
  grupos?: {
    tipo: "funcao" | "cidade";
    chave: string;
    nome: string;
    pagina: string;
    grupo_id: string | null;
    situacao: "fora" | "ligado" | "pausado";
    palavras?: string[];
    erro?: string | null;
  }[];
};

/** Os grupos da campanha geral para o Admin: as candidatas de agora, as que entram na conta e as que já estão no Google. */
function gruposParaOAdmin(d: Parameters<typeof planoDoDia>[0] & GruposDoBanco) {
  const plano = planoDoDia({ ...d, ligados: true });
  const entram = new Set(plano.escolhidos.map((x) => `${x.tipo}:${x.chave}`));
  const guardados = new Map((d.grupos ?? []).map((g) => [`${g.tipo}:${g.chave}`, g]));
  const linhas: LinhaDoGrupo[] = candidatosDosDados(d).map((x) => {
    const g = guardados.get(`${x.tipo}:${x.chave}`);
    return {
      chave: x.chave,
      tipo: x.tipo,
      nome: x.nome,
      pagina: x.pagina,
      vagas: x.vagas,
      impulsionadas: x.impulsionadas,
      entra: entram.has(`${x.tipo}:${x.chave}`),
      situacao: g?.situacao ?? "fora",
      palavras: g?.palavras ?? [],
      erro: g?.erro ?? null,
    };
  });
  // os grupos que estão no Google sem vaga no ar agora (o robô pausa na volta seguinte)
  for (const g of d.grupos ?? [])
    if (!linhas.some((l) => l.tipo === g.tipo && l.chave === g.chave) && g.situacao !== "fora")
      linhas.push({ ...g, vagas: 0, impulsionadas: 0, entra: false, palavras: g.palavras ?? [], erro: g.erro ?? null });
  linhas.sort((x, y) => Number(y.entra) - Number(x.entra) || y.impulsionadas - x.impulsionadas || y.vagas - x.vagas);
  return {
    config: { ligados: Boolean(d.ligados), verba: Number(d.verba ?? 10), entrada: Number(d.entrada ?? 2) },
    alvo: Number(d.alvo ?? 0),
    base: Number(d.base ?? 0),
    linhas,
    feitaEm: d.feita_em ?? null,
    erro: { texto: d.erro ?? null, em: d.erro_em ?? null },
  };
}
