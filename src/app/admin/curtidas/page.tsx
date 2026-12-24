import { Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { Busca, Filtros, linkCom, Numero, Secao } from "@/components/admin/ui";
import { Aviso, Vazio } from "@/components/ui/basicos";
import {
  curtidasDaModeracao,
  curtidasRecentes,
  inicioDeHoje,
  vistasNasCurtidas,
  type CurtidaAdmin,
  type WhatsappDaCurtida,
} from "@/lib/admin/dados";
import {
  ateQuando,
  formatarNumero,
  plural,
  primeiro,
  rotuloConta,
  semPrazo,
  tempoRelativo,
} from "@/lib/formato";
import { comoResponde } from "@/lib/resposta";
import { possoVerTela } from "@/lib/servidor/telas-do-admin";
import { explicarErro } from "@/lib/servidor/whatsapp";
import { criarClienteAdmin, ehAdminLocal } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { agoraDaRequisicao } from "@/lib/tempo";
import { nomeDoAvisoWhatsapp, porqueNaoSaiu, RESPOSTAS_WHATSAPP } from "@/lib/whatsapp-tipos";

export const metadata: Metadata = { title: "Curtidas" };

// Admin › Curtidas (05/11/2026): quem curtiu o quê, de quem, e como ficou (esperando o aceite, aceita e falta o
// currículo, deu match, não foi dessa vez, match desfeito). Só no admin, no computador do dono. Cada nome leva à
// ficha da conta ou do anúncio no admin. No site no ar, a moderação (com login) vê a mesma lista pela função
// moderacao_curtidas (migração 20270304120000); ali os nomes levam ao perfil público. Desde 18/11/2026, a linha do
// tempo mostra também os avisos do WhatsApp que quem publicou e a pessoa receberam (migração 20270719120000; só a
// equipe do Publike vê, como em Admin › WhatsApp).

const PERIODOS = [
  { valor: "hoje", nome: "Hoje" },
  { valor: "7", nome: "7 dias" },
  { valor: "30", nome: "30 dias" },
  { valor: "tudo", nome: "Tudo" },
];

const SITUACOES: Record<
  CurtidaAdmin["situacao"],
  { nome: string }
> = {
  pendente: { nome: "Esperando o aceite" },
  aceita: { nome: "Aceita, sem currículo" },
  match: { nome: "Deu match" },
  dispensada: { nome: "Não foi dessa vez" },
  desfeito: { nome: "Match desfeito" },
  // a vaga sempre aberta (migração 20271017120000): quem se candidata fica na fila, e a empresa chama quando precisa
  reserva: { nome: "Na reserva" },
  // não é curtida: quem chamou a empresa de uma vaga vista no Instagram pelo WhatsApp (migração 20280204120000)
  vista: { nome: "WhatsApp da vaga vista" },
};
/** Quem respondeu (migração 20270215120000; as antigas são uma estimativa pelo que ficou registrado). Humano: alguém
 * clicou; automático: ninguém clicou (a IA não responde curtidas). */
const POR: Record<string, { humano: boolean; texto: string }> = {
  empresa: { humano: true, texto: "a empresa (ou a equipe dela) respondeu" },
  pessoa: { humano: true, texto: "quem publicou respondeu" },
  direto: { humano: false, texto: "o anúncio tem contato direto: aceita na hora, sem ninguém responder" },
  automacao: { humano: false, texto: "uma automação da vaga respondeu" },
  regra: { humano: false, texto: "uma regra da empresa respondeu" },
  publike: { humano: false, texto: "o Publike fechou depois de 48 h sem resposta" },
};

/** O botão tocado: "no WhatsApp", "pelo telefone", "por e-mail". */
const CANAL: Record<string, string> = { whatsapp: "no WhatsApp", telefone: "pelo telefone", email: "por e-mail" };

const COR: Record<CurtidaAdmin["situacao"], string> = {
  pendente: "bg-like",
  aceita: "bg-terra",
  match: "bg-cerrado",
  dispensada: "bg-line-strong",
  desfeito: "bg-line-strong",
  reserva: "bg-ipe",
  vista: "bg-cerrado",
};
// Os filtros (08/11/2026): cada linha com o nome dela; o número de cada opção já conta os outros filtros escolhidos
// (o que aparece ao clicar); opção com 0 some; a linha "Depois do match" só aparece quando faz sentido; busca por
// nome ou anúncio; e "Limpar filtros" com o "Mostrando X de Y".
const FILTROS = [
  { valor: "todas", nome: "Todas" },
  ...(Object.keys(SITUACOES) as CurtidaAdmin["situacao"][]).map((s) => ({
    valor: s,
    nome: SITUACOES[s].nome,
  })),
];

/** Depois do match: o chat (migração 20270314120000; só conta mensagem escrita por gente) e os botões de contato. */
const FILTROS_CHAT = [
  { valor: "todos", nome: "Todos" },
  { valor: "conversaram", nome: "Os dois escreveram" },
  { valor: "empresa_nao", nome: "Quem publicou não escreveu" },
  { valor: "pessoa_nao", nome: "A pessoa não respondeu" },
  { valor: "contato", nome: "Tocaram no contato" },
];
type FiltroChat = "todos" | "conversaram" | "empresa_nao" | "pessoa_nao" | "contato";

// o "agora não" da pessoa não é contato
const chamou = (t: CurtidaAdmin["contatos"]["pessoa"]) => Boolean(t && t.canal !== "descartou");
const tocouNoContato = (x: CurtidaAdmin) => chamou(x.contatos.empresa) || chamou(x.contatos.pessoa);

const noFiltroDoChat = (x: CurtidaAdmin, f: FiltroChat) => {
  if (f === "todos") return true;
  if (x.situacao !== "match") return false;
  if (f === "contato") return tocouNoContato(x);
  const empresa = Boolean(x.chat?.empresaEscreveuEm);
  const pessoa = Boolean(x.chat?.pessoaRespondeuEm || x.chat?.pessoaEscreveuEm);
  if (f === "conversaram") return empresa && pessoa;
  if (f === "empresa_nao") return !empresa;
  return empresa && !x.chat?.pessoaRespondeuEm;
};

const FILTROS_RESPOSTA = [
  { valor: "todas", nome: "Todas" },
  { valor: "pessoa", nome: "Por uma pessoa" },
  { valor: "automatica", nome: "Automática" },
];
const FILTROS_TIPO = [
  { valor: "todos", nome: "Todos" },
  { valor: "vaga", nome: "Vagas" },
  { valor: "servico", nome: "Serviços" },
];

/** O que está escolhido (o período não entra: ele decide o que é lido do banco). */
type Escolha = { situacao: string; chat: FiltroChat; resposta: string; tipo: string; q: string };

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Se a curtida passa nos filtros escolhidos. */
function passa(x: CurtidaAdmin, e: Escolha) {
  if (e.situacao !== "todas" && x.situacao !== e.situacao) return false;
  if (!noFiltroDoChat(x, e.chat)) return false;
  if (e.resposta !== "todas") {
    const por = x.respondida_por ? POR[x.respondida_por] : null;
    if (!por || por.humano !== (e.resposta === "pessoa")) return false;
  }
  if (e.tipo !== "todos") {
    if (!x.anuncio || (x.anuncio.tipo === "servico") !== (e.tipo === "servico")) return false;
  }
  if (e.q) {
    const onde = semAcento([x.curtiu?.nome, x.anuncio?.titulo, x.publicou?.nome].filter(Boolean).join(" "));
    if (!semAcento(e.q).split(/\s+/).every((p) => onde.includes(p))) return false;
  }
  return true;
}

/** Uma linha de filtros com o nome na frente (no celular, em cima). */
function LinhaDeFiltro({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
      <span className="text-body-sm text-ink-muted sm:w-32 sm:shrink-0 sm:pt-1.5">{rotulo}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

const DIA = 24 * 60 * 60 * 1000;
const HORA = 60 * 60 * 1000;

/** "12 min", "3 h", "2 dias": o tempo entre dois passos da linha do tempo. */
function duracao(ms: number) {
  if (ms < HORA) return `${Math.max(1, Math.round(ms / 60_000))} min`;
  if (ms < DIA) return `${Math.round(ms / HORA)} h`;
  const dias = Math.round(ms / DIA);
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

/** "6 nov., 14:20", no horário de Goiânia. */
function quandoCurto(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

const entre = (de: string, ate: string) => new Date(ate).getTime() - new Date(de).getTime();

/** Como o anúncio saiu do ar (ou que ainda está no ar), para o fim da linha do tempo. */
function fimDoAnuncio(a: NonNullable<CurtidaAdmin["anuncio"]>, agora: number): { texto: string; em: string | null; fechou: boolean } {
  const nome = a.tipo === "servico" ? "Anúncio" : "Vaga";
  if (a.preenchida_em) return { texto: `${nome} preenchida`, em: a.preenchida_em, fechou: true };
  if (a.status === "encerrado") return { texto: `${nome} encerrada`, em: a.atualizado_em, fechou: true };
  if (a.status === "expirado" || (!semPrazo(a.expira_em) && new Date(a.expira_em).getTime() < agora))
    return { texto: `${nome} saiu do ar no prazo`, em: a.expira_em, fechou: true };
  if (a.status === "removido") return { texto: `${nome} removida`, em: a.atualizado_em, fechou: true };
  if (a.status === "pausado") return { texto: `${nome} pausada`, em: a.atualizado_em, fechou: true };
  if (a.status === "em_analise") return { texto: `${nome} em análise`, em: null, fechou: false };
  return { texto: `${nome} no ar, ${ateQuando(a.expira_em)}`, em: null, fechou: false };
}

/** A mediana de uma lista de números (vazia: null). */
function mediana(v: number[]) {
  if (!v.length) return null;
  const o = [...v].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

export default function Curtidas({
  searchParams,
}: PageProps<"/admin/curtidas">) {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({
  searchParams,
}: {
  searchParams: PageProps<"/admin/curtidas">["searchParams"];
}) {
  // o admin (no computador do dono) ou a moderação, com login, no site no ar
  const admin = await ehAdminLocal();
  if (!admin && !(await possoVerTela("/admin/curtidas"))) notFound();
  const sp = await searchParams;
  const pedido = primeiro(sp.periodo) ?? "7";
  const periodo = PERIODOS.some((p) => p.valor === pedido) ? pedido : "7";
  const valido = (lista: { valor: string }[], v: string | undefined, padrao: string) =>
    v && lista.some((o) => o.valor === v) ? v : padrao;
  const escolha: Escolha = {
    situacao: valido(FILTROS, primeiro(sp.situacao), "todas"),
    chat: valido(FILTROS_CHAT, primeiro(sp.chat), "todos") as FiltroChat,
    resposta: valido(FILTROS_RESPOSTA, primeiro(sp.resposta), "todas"),
    tipo: valido(FILTROS_TIPO, primeiro(sp.tipo), "todos"),
    q: (primeiro(sp.q) ?? "").trim().slice(0, 80),
  };
  const agora = await agoraDaRequisicao();
  const desde =
    periodo === "tudo"
      ? null
      : periodo === "hoje"
        ? inicioDeHoje(agora)
        : new Date(agora - Number(periodo) * DIA).toISOString();
  const banco = admin ? criarClienteAdmin() : await criarClienteServidor();
  const [lidas, vistas] = await Promise.all([
    admin ? curtidasRecentes(banco, desde) : curtidasDaModeracao(banco, desde),
    vistasNasCurtidas(banco, desde).catch(() => [] as CurtidaAdmin[]),
  ]);
  if (!lidas) {
    return (
      <Aviso tipo="alerta" titulo="Falta a migração das curtidas para a moderação">
        Rode no Supabase a migração 20270304120000_curtidas_para_moderador.sql para ver as curtidas no site no ar.
      </Aviso>
    );
  }
  // os números do alto contam só as curtidas; a lista e os filtros, também quem chamou no WhatsApp da vaga vista
  const todas = lidas;
  const comVistas = [...lidas, ...vistas].sort((a, b) => ms(b.quando) - ms(a.quando));
  const lista = comVistas.filter((x) => passa(x, escolha));
  const vistasComCurriculo = vistas.filter((x) => x.vista?.curriculo).length;

  // o link com uma mudança (os padrões não vão para o endereço)
  const PADRAO: Record<string, string> = { periodo: "7", situacao: "todas", chat: "todos", resposta: "todas", tipo: "todos", q: "" };
  const link = (mudanca: Partial<Record<keyof Escolha | "periodo", string>>) => {
    const tudo: Record<string, string> = { periodo, ...escolha, ...mudanca };
    // escolher outra situação que não o match tira o filtro do depois do match
    if (mudanca.situacao && mudanca.situacao !== "match" && mudanca.situacao !== "todas") tudo.chat = "todos";
    return linkCom(
      "/admin/curtidas",
      {},
      Object.fromEntries(Object.entries(tudo).map(([k, v]) => [k, v === PADRAO[k] ? null : v])),
    );
  };
  /** As opções de um filtro com o número de cada uma (contando os outros filtros); a com 0 some, menos a escolhida. */
  const opcoes = (chave: keyof Escolha, todasAsOpcoes: { valor: string; nome: string }[], padrao: string) =>
    todasAsOpcoes
      .map((o) => ({ ...o, numero: comVistas.filter((x) => passa(x, { ...escolha, [chave]: o.valor })).length }))
      .filter((o) => o.valor === padrao || o.numero > 0 || o.valor === escolha[chave]);
  const filtrando =
    escolha.situacao !== "todas" ||
    escolha.chat !== "todos" ||
    escolha.resposta !== "todas" ||
    escolha.tipo !== "todos" ||
    Boolean(escolha.q);
  const mostraChat = escolha.situacao === "todas" || escolha.situacao === "match";

  // o chat dos matches: quem escreveu de verdade (sem as mensagens automáticas)
  const matches = todas.filter((x) => x.situacao === "match");
  const empresaEscreveu = matches.filter((x) => x.chat?.empresaEscreveuEm).length;
  const pessoaRespondeu = matches.filter((x) => x.chat?.empresaEscreveuEm && x.chat?.pessoaRespondeuEm).length;
  const conversaram = matches.filter((x) => noFiltroDoChat(x, "conversaram")).length;
  const conta = (s: CurtidaAdmin["situacao"]) => todas.filter((x) => x.situacao === s).length;
  const respondidas = todas.filter((x) => x.situacao !== "pendente" && x.situacao !== "reserva").length;
  // os matches em que alguém tocou no WhatsApp, no telefone ou no e-mail
  const comContato = matches.filter(tocouNoContato).length;
  const humanas = todas.filter((x) => x.respondida_por && POR[x.respondida_por]?.humano).length;
  const automaticas = todas.filter((x) => x.respondida_por && POR[x.respondida_por] && !POR[x.respondida_por].humano).length;
  // os números do alto: o tempo até a resposta e os anúncios que já saíram do ar
  const tempoAteResponder = mediana(
    todas.filter((x) => x.situacao !== "pendente" && x.respondida_em).map((x) => entre(x.quando, x.respondida_em as string)),
  );
  const anunciosCurtidos = new Map(todas.flatMap((x) => (x.anuncio ? [[x.anuncio.id, x.anuncio] as const] : [])));
  const fechados = [...anunciosCurtidos.values()].filter((a) => fimDoAnuncio(a, agora).fechou).length;
  const noPeriodo =
    periodo === "tudo"
      ? ""
      : periodo === "hoje"
        ? " hoje"
        : ` em ${periodo} dias`;
  // os números do alto também filtram (só o período fica)
  const so = (m: Partial<Escolha>) =>
    link({ situacao: "todas", chat: "todos", resposta: "todas", tipo: "todos", q: "", ...m });

  return (
    <div className="flex flex-col gap-6">
      <Secao
        titulo="Curtidas"
        descricao="Quem curtiu, o anúncio, quem publicou e como ficou, da mais nova para a mais antiga. Curtir uma vaga é se candidatar; o match é quando quem publicou aceita (ou na hora, no contato direto)."
      >
        <div className="flex flex-col gap-1.5 border-y border-line py-3">
          <LinhaDeFiltro rotulo="Período">
            <Filtros discreto rotulo="Período" opcoes={PERIODOS} atual={periodo} link={(v) => link({ periodo: v })} />
          </LinhaDeFiltro>
          <LinhaDeFiltro rotulo="Como ficou">
            <Filtros
              discreto
              rotulo="Como ficou"
              opcoes={opcoes("situacao", FILTROS, "todas")}
              atual={escolha.situacao}
              link={(v) => link({ situacao: v })}
            />
          </LinhaDeFiltro>
          {mostraChat && matches.length > 0 && (
            <LinhaDeFiltro rotulo="Depois do match">
              <Filtros
              discreto
                rotulo="Depois do match"
                opcoes={opcoes("chat", FILTROS_CHAT, "todos").map((o) => (o.valor === "todos" ? { ...o, numero: undefined } : o))}
                atual={escolha.chat}
                link={(v) => link({ chat: v })}
              />
            </LinhaDeFiltro>
          )}
          <LinhaDeFiltro rotulo="Quem respondeu">
            <Filtros
              discreto
              rotulo="Quem respondeu"
              opcoes={opcoes("resposta", FILTROS_RESPOSTA, "todas")}
              atual={escolha.resposta}
              link={(v) => link({ resposta: v })}
            />
          </LinhaDeFiltro>
          <LinhaDeFiltro rotulo="Anúncio">
            <Filtros
              discreto
              rotulo="Anúncio"
              opcoes={opcoes("tipo", FILTROS_TIPO, "todos")}
              atual={escolha.tipo}
              link={(v) => link({ tipo: v })}
            />
          </LinhaDeFiltro>
          <LinhaDeFiltro rotulo="Buscar">
            <div className="max-w-md">
            <Busca
              discreto
              acao="/admin/curtidas"
              valor={escolha.q}
              placeholder="Nome ou anúncio, e Enter"
              ocultos={{
                periodo: periodo === "7" ? null : periodo,
                situacao: escolha.situacao === "todas" ? null : escolha.situacao,
                chat: escolha.chat === "todos" ? null : escolha.chat,
                resposta: escolha.resposta === "todas" ? null : escolha.resposta,
                tipo: escolha.tipo === "todos" ? null : escolha.tipo,
              }}
            />
            </div>
          </LinhaDeFiltro>
          {filtrando && (
            <p className="flex flex-wrap items-baseline gap-x-3 pt-1.5 text-body-sm">
              <span className="font-semibold">
                Mostrando {formatarNumero(lista.length)} de {formatarNumero(comVistas.length)}
              </span>
              <Link href={so({})} scroll={false} className="underline underline-offset-2 hover:text-terra-text">
                Limpar filtros
              </Link>
            </p>
          )}
        </div>
        {todas.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Numero
              rotulo="Curtidas"
              valor={todas.length}
              detalhe={`${conta("pendente")} esperando`}
              href={so({})}
            />
            <Numero
              rotulo="Respondidas"
              valor={respondidas}
              detalhe={`${Math.round((100 * respondidas) / todas.length)}%${
                tempoAteResponder !== null ? ` · ${duracao(tempoAteResponder)}` : ""
              }`}
            />
            <Numero
              rotulo="Matches"
              valor={conta("match")}
              detalhe={`${Math.round((100 * conta("match")) / todas.length)}% das curtidas`}
              href={so({ situacao: "match" })}
            />
            <Numero
              rotulo="No chat"
              valor={conversaram}
              detalhe="os dois escreveram"
              href={so({ situacao: "match", chat: "conversaram" })}
            />
            <Numero
              rotulo="Com contato"
              valor={comContato}
              detalhe="tocaram no botão"
              href={so({ situacao: "match", chat: "contato" })}
            />
            <Numero
              rotulo="Saíram do ar"
              valor={fechados}
              detalhe={`de ${plural(anunciosCurtidos.size, "anúncio", "anúncios")}`}
            />
          </div>
        )}
        {todas.length > 0 && (
          <p className="text-body-sm text-ink-muted">
            {plural(todas.length, "curtida", "curtidas")}
            {noPeriodo}
            {todas.length >= 500 ? " (as 500 mais novas)" : ""}:{" "}
            {formatarNumero(respondidas)} respondidas (
            {Math.round((100 * respondidas) / todas.length)}%: {formatarNumero(humanas)} por uma pessoa e{" "}
            {formatarNumero(automaticas)} automáticas),{" "}
            {plural(conta("match"), "match", "matches")} e{" "}
            {formatarNumero(conta("pendente"))} esperando o aceite.
            {conta("match") > 0 &&
              ` Em ${formatarNumero(comContato)} ${comContato === 1 ? "match" : "dos matches"}, alguém tocou no WhatsApp, no telefone ou no e-mail.`}
            {matches.length > 0 &&
              ` No chat (só mensagem escrita por gente): quem publicou escreveu em ${formatarNumero(empresaEscreveu)} e a pessoa respondeu em ${formatarNumero(pessoaRespondeu)}.`}
          </p>
        )}
        {vistas.length > 0 && (
          <p className="text-body-sm text-ink-muted">
            E {plural(vistas.length, "pessoa chamou", "pessoas chamaram")} a empresa de uma vaga vista no WhatsApp
            {noPeriodo} ({formatarNumero(vistasComCurriculo)} com o currículo junto):{" "}
            <Link href={so({ situacao: "vista" })} scroll={false} className="underline underline-offset-2">
              ver só essas
            </Link>
            .
          </p>
        )}
        {lista.length === 0 ? (
          <Vazio icone={Heart} titulo="Nenhuma curtida aqui">
            {filtrando ? "Nenhuma curtida com esses filtros. Tire um deles ou troque o período." : "Troque o período."}
          </Vazio>
        ) : (
          <Tabela linhas={lista} agora={agora} admin={admin} />
        )}
      </Secao>
    </div>
  );
}

function Conta({
  c,
  agora,
  admin,
}: {
  c: {
    id: string;
    nome: string;
    tipo: string;
    acesso: string | null;
    criado_em?: string | null;
    loginWhatsapp?: boolean;
    acessoWhatsapp?: string | null;
  } | null;
  agora: number;
  /** a ficha da conta só existe no admin; na moderação, o perfil público */
  admin: boolean;
}) {
  if (!c) return <span className="text-ink-muted">Conta excluída</span>;
  return (
    <span className="flex min-w-0 flex-col">
      <Link
        href={admin ? `/admin/usuarios/${c.id}` : `/perfil/${c.id}`}
        className="font-medium underline-offset-2 hover:underline"
      >
        {c.nome}
      </Link>
      <span className="text-caption text-ink-muted">{rotuloConta(c.tipo)}</span>
      {/* quando a conta entrou no Publike e o último acesso (o login ou a última página aberta) */}
      {c.criado_em && (
        <span className="text-caption text-ink-muted" title={new Date(c.criado_em).toLocaleString("pt-BR")}>
          entrou {tempoRelativo(c.criado_em, agora)}
        </span>
      )}
      <span
        className="text-caption text-ink-muted"
        title={
          c.acesso
            ? new Date(c.acesso).toLocaleString("pt-BR")
            : c.acessoWhatsapp
              ? new Date(c.acessoWhatsapp).toLocaleString("pt-BR")
              : undefined
        }
      >
        {/* sem acesso no site, a conta que entra só pelo WhatsApp (publicou ou se candidatou por lá): o último login
            pelo link ou a última mensagem no WhatsApp do Publike (migração 20271114120000) */}
        {c.acesso
          ? `último acesso ${tempoRelativo(c.acesso, agora)}`
          : c.loginWhatsapp
            ? c.acessoWhatsapp
              ? `login pelo WhatsApp, último acesso ${tempoRelativo(c.acessoWhatsapp, agora)}`
              : "login feito pelo WhatsApp"
            : "nunca acessou"}
      </span>
    </span>
  );
}

function Tabela({ linhas, agora, admin }: { linhas: CurtidaAdmin[]; agora: number; admin: boolean }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[44rem] text-left text-body-sm">
        <thead className="text-label text-ink-muted">
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-3 font-medium">
              Quando
            </th>
            <th scope="col" className="py-2 pr-3 font-medium">
              Quem curtiu
            </th>
            <th scope="col" className="py-2 pr-3 font-medium">
              Anúncio
            </th>
            <th scope="col" className="py-2 pr-3 font-medium">
              Quem publicou
            </th>
            <th scope="col" className="py-2 font-medium">
              Linha do tempo
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {linhas.map((m, i) => (
            <tr
              key={`${m.situacao === "vista" ? "v" : "c"}-${m.anuncio?.id ?? "x"}-${m.curtiu?.id ?? i}`}
              className="align-top"
            >
              <td
                className="py-2 pr-3 whitespace-nowrap text-ink-muted"
                title={new Date(m.quando).toLocaleString("pt-BR")}
              >
                {tempoRelativo(m.quando, agora)}
              </td>
              <td className="py-2 pr-3">
                {m.vista && !m.curtiu ? (
                  <span className="text-ink-muted">Alguém sem conta</span>
                ) : (
                  <Conta c={m.curtiu} agora={agora} admin={admin} />
                )}
                {m.vista && (
                  <span className="mt-1 inline-flex items-center rounded-pill bg-cerrado/10 px-2 py-0.5 text-caption font-semibold text-cerrado-text">
                    WhatsApp da vaga vista
                  </span>
                )}
              </td>
              <td className="py-2 pr-3">
                {m.anuncio ? (
                  <span className="flex min-w-0 flex-col">
                    <Link
                      href={`/admin/anuncios/${m.anuncio.id}`}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {m.anuncio.titulo}
                    </Link>
                    <span className="text-caption text-ink-muted">
                      {m.vista
                        ? `Vaga vista · ${plural(m.anuncio.curtidas, "toque", "toques")} no WhatsApp no total`
                        : `${m.anuncio.tipo === "servico" ? "Serviço" : "Vaga"} · ${plural(m.anuncio.curtidas, "curtida", "curtidas")} no total`}
                    </span>
                  </span>
                ) : (
                  <span className="text-ink-muted">Anúncio excluído</span>
                )}
              </td>
              <td className="py-2 pr-3">
                {m.vista ? (
                  <span className="flex flex-col">
                    <span className="font-medium">{m.vista.de}</span>
                    <span className="text-caption text-ink-muted">
                      vista em @{m.vista.handle} · publicada pelo Publike
                    </span>
                  </span>
                ) : (
                  <Conta c={m.publicou} agora={agora} admin={admin} />
                )}
                {/* o mesmo indicador do cartão da vaga */}
                {m.publicou?.resposta && (
                  <span
                    className={`mt-0.5 block text-caption ${
                      comoResponde(m.publicou.resposta, true).bom ? "text-cerrado-text" : "text-ink-muted"
                    }`}
                  >
                    {comoResponde(m.publicou.resposta, true).texto}
                  </span>
                )}
              </td>
              <td className="py-2">
                <LinhaDoTempo m={m} agora={agora} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Um passo da linha do tempo: a bolinha, o que aconteceu, quando e quanto depois do passo de antes. */
type Passo = { cor: string; titulo: string; detalhe?: string | null; em?: string | null; depois?: string | null; aberto?: boolean };

/**
 * Um passo com data, para pôr na ordem em que aconteceu: `ordem` desempata os da mesma hora (a curtida, a resposta,
 * o contato e o chat, o WhatsApp); `daCurtida`: o tempo conta da curtida, e não do passo de cima.
 */
type PassoDatado = Passo & { em: string; ordem: number; daCurtida?: boolean };

const ms = (iso: string) => new Date(iso).getTime();

const diaEmBrasilia = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

/** "às 08:15" no mesmo dia de `base`; "em 19 de nov., 09:00" em outro dia. */
function horaDepois(iso: string, base: string) {
  if (diaEmBrasilia(iso) !== diaEmBrasilia(base)) return `em ${quandoCurto(iso)}`;
  const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  return `às ${hora.format(new Date(iso))}`;
}

/**
 * Um aviso do WhatsApp na linha do tempo (18/11/2026, Marcelo: "quando a empresa ou o candidato recebeu WhatsApp" e
 * "exibir também na tela de curtidas, na linha do tempo"): quem recebeu e quando chegou no celular, se leu e se tocou
 * num botão; antes de chegar, se saiu, se está na fila, se não saiu (as regras do envio) ou se falhou.
 */
function passoDoWhatsapp(w: WhatsappDaCurtida, curtiuEm: string, agora: number): { datado?: PassoDatado; aberto?: Passo } {
  const quem = w.lado === "empresa" ? "quem publicou" : "a pessoa";
  const aviso = `${nomeDoAvisoWhatsapp(w.tipo, true)}${w.quantos > 1 ? ` (${w.quantos} juntas)` : ""}`;
  // a candidatura que entrou junto na mensagem de outra: a mensagem saiu depois dela
  const desde = (iso: string) => (w.junto && ms(iso) < ms(curtiuEm) ? curtiuEm : iso);
  const com = (...partes: (string | null | false)[]) => partes.filter(Boolean).join(" · ");
  // a Meta manda a entrega e a leitura; quem desligou a confirmação de leitura só manda a entrega
  const recebeu = w.entregue_em ?? w.lida_em;
  if (recebeu)
    return {
      datado: {
        cor: "bg-cerrado",
        titulo: `${w.lado === "empresa" ? "Quem publicou" : "A pessoa"} recebeu no WhatsApp`,
        detalhe: com(
          aviso,
          w.lida_em && `leu ${horaDepois(w.lida_em, recebeu)}`,
          w.resposta && `tocou em “${RESPOSTAS_WHATSAPP[w.resposta] ?? w.resposta}”`,
        ),
        em: desde(recebeu),
        ordem: 3,
      },
    };
  if (w.situacao === "enviada")
    return {
      datado: {
        cor: "bg-line-strong",
        titulo: `WhatsApp para ${quem} saiu`,
        detalhe: com(aviso, "a Meta ainda não confirmou a entrega"),
        em: desde(w.enviada_em ?? w.criado_em),
        ordem: 3,
      },
    };
  if (w.situacao === "falhou")
    return {
      datado: {
        cor: "bg-danger",
        titulo: `WhatsApp para ${quem} falhou`,
        detalhe: com(aviso, w.motivo && (/^\d+:/.test(w.motivo) ? explicarErro(w.motivo) : w.motivo)),
        em: desde(w.enviada_em ?? w.enviando_em ?? w.criado_em),
        ordem: 3,
      },
    };
  if (w.situacao === "descartada")
    return {
      datado: {
        cor: "bg-line-strong",
        titulo: `WhatsApp para ${quem} não saiu`,
        detalhe: com(aviso, w.motivo && porqueNaoSaiu(w.motivo)),
        // a regra decide na hora de sair
        em: desde(w.enviar_depois_de ?? w.criado_em),
        ordem: 3,
      },
    };
  // na fila: esperando juntar, o horário, o intervalo da vaga ou o modelo na Meta
  const espera = w.enviar_depois_de && ms(w.enviar_depois_de) > agora ? w.enviar_depois_de : null;
  return {
    aberto: {
      cor: "bg-line-strong",
      titulo: `WhatsApp para ${quem} na fila`,
      detalhe: com(
        aviso,
        w.motivo
          ? /^\d+:/.test(w.motivo)
            ? explicarErro(w.motivo)
            : w.motivo
          : espera
            ? `sai a partir de ${quandoCurto(espera)}`
            : "sai na próxima rodada",
      ),
      aberto: true,
    },
  };
}

/**
 * A linha do tempo de uma curtida: curtiu → respondida (humano ou automático) → o contato e o chat → o fim do anúncio
 * (preenchida, encerrada, saiu do ar no prazo, pausada, removida) ou "no ar". Com o tempo entre os passos e, desde
 * 18/11/2026, os avisos do WhatsApp para quem publicou e para a pessoa, na hora em que chegaram (o convite do pacote
 * vem antes da curtida). Os passos com data vão na ordem em que aconteceram; depois, o que ainda falta.
 */
function LinhaDoTempo({ m, agora }: { m: CurtidaAdmin; agora: number }) {
  if (m.vista) return <LinhaDaVista m={m} vista={m.vista} agora={agora} />;
  const datados: PassoDatado[] = [{ cor: "bg-like", titulo: "Curtiu", em: m.quando, ordem: 0 }];
  const abertos: Passo[] = [];

  if (m.situacao === "pendente" || !m.respondida_em) {
    abertos.push({
      cor: COR.pendente,
      titulo: SITUACOES[m.situacao].nome,
      detalhe: `há ${duracao(Math.max(0, agora - ms(m.quando)))}, sem resposta`,
      aberto: true,
    });
  } else {
    const por = m.respondida_por ? POR[m.respondida_por] : null;
    datados.push({
      cor: COR[m.situacao],
      titulo: `${SITUACOES[m.situacao].nome}${por ? ` · ${por.humano ? "humano" : "automático"}` : ""}`,
      detalhe: por?.texto ?? null,
      em: m.respondida_em,
      ordem: 1,
      // o tempo até a resposta conta da curtida, mesmo com o WhatsApp no meio
      daCurtida: true,
    });
  }

  // os toques nos botões de contato e as mensagens de gente no chat
  for (const lado of ["empresa", "pessoa"] as const) {
    const t = m.contatos[lado];
    if (!t) continue;
    datados.push({
      cor: "bg-cerrado",
      titulo:
        t.canal === "descartou"
          ? "A pessoa disse “agora não” ao WhatsApp"
          : `${lado === "empresa" ? "Quem publicou chamou" : "A pessoa chamou"} ${CANAL[t.canal]}`,
      detalhe: t.canal === "descartou" ? "o chat abriu com as perguntas" : null,
      em: t.em,
      ordem: 2,
    });
  }
  const chat = m.chat;
  const noChat = (em: string | null | undefined, titulo: string) => {
    if (em) datados.push({ cor: "bg-cerrado", titulo, em, ordem: 2 });
  };
  noChat(chat?.empresaEscreveuEm, "Quem publicou escreveu no chat");
  if (chat?.pessoaEscreveuEm !== chat?.pessoaRespondeuEm) noChat(chat?.pessoaEscreveuEm, "A pessoa escreveu no chat");
  noChat(chat?.pessoaRespondeuEm, "A pessoa respondeu no chat");
  if (chat?.empresaRespondeuEm !== chat?.empresaEscreveuEm) noChat(chat?.empresaRespondeuEm, "Quem publicou respondeu no chat");

  // os avisos do WhatsApp (migração 20270719120000; só a equipe do Publike vê)
  const naFila: Passo[] = [];
  for (const w of m.whatsapp ?? []) {
    const p = passoDoWhatsapp(w, m.quando, agora);
    if (p.datado) datados.push(p.datado);
    if (p.aberto) naFila.push(p.aberto);
  }

  datados.sort((a, b) => ms(a.em) - ms(b.em) || a.ordem - b.ordem);
  const passos: Passo[] = datados.map((p, i) => ({
    ...p,
    depois: p.daCurtida
      ? `${duracao(Math.max(0, entre(m.quando, p.em)))} depois da curtida`
      : i > 0
        ? duracao(Math.max(0, entre(datados[i - 1].em, p.em)))
        : null,
  }));
  // o que ainda falta: o WhatsApp na fila e a resposta
  passos.push(...naFila, ...abertos);
  // o match sem conversa de gente: quem ainda não escreveu (as automáticas não contam)
  if (m.situacao === "match") {
    const auto = chat?.automaticas ? ` (só ${plural(chat.automaticas, "mensagem automática", "mensagens automáticas")})` : "";
    if (!chat?.empresaEscreveuEm)
      passos.push({ cor: COR.pendente, titulo: "Quem publicou não escreveu no chat", detalhe: auto ? auto.trim().slice(1, -1) : null, aberto: true });
    else if (!chat.pessoaRespondeuEm)
      passos.push({ cor: COR.pendente, titulo: "A pessoa não respondeu no chat", aberto: true });
  }

  if (m.anuncio) {
    const fim = fimDoAnuncio(m.anuncio, agora);
    passos.push({
      cor: fim.fechou ? "bg-ink-muted" : "bg-line-strong",
      titulo: fim.texto,
      em: fim.em,
      // quanto tempo a vaga ficou no ar depois da curtida
      depois: fim.em ? `${duracao(Math.max(0, entre(m.quando, fim.em)))} depois da curtida` : null,
      aberto: !fim.fechou,
    });
  }

  return <Passos passos={passos} />;
}

/** A linha do tempo desenhada: as bolinhas e o fio (tracejado quando o passo ainda está aberto). */
function Passos({ passos }: { passos: Passo[] }) {
  return (
    <ol className="flex w-[15rem] flex-col xl:w-[18rem]">
      {passos.map((p, i) => (
        <li key={i} className="relative flex gap-2 pb-2 last:pb-0">
          {/* o fio entre as bolinhas (tracejado quando o passo ainda está aberto) */}
          {i < passos.length - 1 && (
            <span aria-hidden className={`absolute top-3 bottom-0 left-[4px] border-l ${passos[i + 1].aberto ? "border-dashed" : ""} border-line-strong`} />
          )}
          <span
            aria-hidden
            className={`relative mt-1.5 size-2.5 shrink-0 rounded-pill ${p.aberto ? "border border-line-strong bg-surface-100" : p.cor}`}
          />
          <span className="flex min-w-0 flex-col break-words">
            <span className="font-semibold">{p.titulo}</span>
            <span className="text-caption text-ink-muted">
              {p.em && <span title={new Date(p.em).toLocaleString("pt-BR")}>{quandoCurto(p.em)}</span>}
              {p.em && p.depois && " · "}
              {p.depois && (p.depois.includes("depois") ? p.depois : `${p.depois} depois`)}
            </span>
            {p.detalhe && <span className="text-caption text-ink-muted">{p.detalhe}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** A vaga vista: chamou no WhatsApp do post, o currículo junto (ou não) e se a empresa abriu. */
function LinhaDaVista({
  m,
  vista,
  agora,
}: {
  m: CurtidaAdmin;
  vista: NonNullable<CurtidaAdmin["vista"]>;
  agora: number;
}) {
  // a ida é a mais nova (chamar de novo conta outra vez); o currículo vai na primeira: na ordem em que aconteceu
  const datados: PassoDatado[] = [{ cor: COR.vista, titulo: "Chamou a empresa no WhatsApp", em: m.quando, ordem: 1 }];
  const passos: Passo[] = [];
  const cv = vista.curriculo;
  if (cv) {
    datados.push({ cor: COR.vista, titulo: "Mandou o currículo junto", em: cv.enviado_em, ordem: 0 });
    if (cv.aberta_em)
      datados.push({
        cor: COR.vista,
        titulo: "A empresa abriu o currículo",
        em: cv.aberta_em,
        ordem: 2,
        depois: `${duracao(Math.max(0, entre(cv.enviado_em, cv.aberta_em)))} depois do envio`,
        detalhe: cv.aberturas > 1 ? `${cv.aberturas} aberturas` : null,
      });
    else passos.push({ cor: COR.pendente, titulo: "A empresa ainda não abriu o currículo", aberto: true });
  } else {
    passos.push({
      cor: "bg-line-strong",
      titulo: "Sem o currículo",
      detalhe: m.curtiu ? "sem currículo no Publike ou desmarcou" : "sem conta no Publike",
      aberto: true,
    });
  }
  datados.sort((a, b) => ms(a.em) - ms(b.em) || a.ordem - b.ordem);
  passos.unshift(...datados);
  if (m.anuncio) {
    const fim = fimDoAnuncio(m.anuncio, agora);
    passos.push({
      cor: fim.fechou ? "bg-ink-muted" : "bg-line-strong",
      titulo: fim.texto,
      em: fim.em,
      aberto: !fim.fechou,
    });
  }
  return <Passos passos={passos} />;
}
