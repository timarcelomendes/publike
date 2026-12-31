"use client";

import { RefreshCw, Send, Smartphone } from "lucide-react";
import { useState, useTransition } from "react";
import {
  conferirModelosAgora,
  conferirNumeroAgora,
  ligarConversoesAgora,
  ligarWebhookAgora,
  mandarTesteWhatsapp,
  mudarConversaWhatsapp,
  pedirAceiteDoWhatsapp,
  registrarNumeroAgora,
  responderConversaWhatsapp,
  salvarAtendimentoWhatsapp,
  salvarWhatsapp,
  testarMetaDoSite,
  type NumeroDaMeta,
} from "@/lib/acoes/whatsapp-admin";
import { classesBotao } from "../ui/botao";
import { classesEntrada, Seletor } from "../ui/campo";
import { formatarNumero, plural } from "@/lib/formato";
import {
  dolares,
  PARAMETROS_WHATSAPP,
  reservaDoMes,
  porQueSemJanela,
  TIPOS_WHATSAPP,
  type ParametrosWhatsapp,
  type ParametroWhatsapp,
} from "@/lib/whatsapp-tipos";

// As partes de Admin › WhatsApp que mexem (claude/plano-whatsapp-oficial.md).

function Resposta({ r }: { r: { ok: boolean; texto: string } | null }) {
  if (!r) return null;
  return (
    <p role={r.ok ? "status" : "alert"} className={`text-body-sm ${r.ok ? "text-cerrado-text" : "text-danger"}`}>
      {r.texto}
    </p>
  );
}

type Estimativa = Record<string, { todos: number; aceitaram: number }>;

export type ConfigInicial = {
  ativo: boolean;
  para_todos: boolean;
  numeros_teste: string[];
  limite_dia: number;
  limite_mes: number;
  tipos_desligados: string[];
  /** o horário, os limites por conta, os tempos de juntar e espaçar e a validade (migração 20270710120000) */
  parametros: ParametrosWhatsapp;
};

type Textos = Record<ParametroWhatsapp, string>;

const comoTexto = (p: ParametrosWhatsapp) =>
  Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])) as Textos;

/** Os tempos que o "Voltar ao padrão" refaz (os limites por conta ficam como estão). */
const TEMPOS: ParametroWhatsapp[] = [
  "hora_inicio",
  "hora_fim",
  "juntar_minutos",
  "intervalo_vaga_horas",
  "mensagem_minutos",
  "intervalo_conversa_horas",
  "validade_horas",
];

/** Uma frase com o número no meio: "Esperar [5] minutos para juntar…". */
function Frase({
  antes,
  depois,
  valor,
  mudar,
  faixa,
}: {
  antes: string;
  depois: string;
  valor: string;
  mudar: (v: string) => void;
  faixa: readonly [number, number];
}) {
  return (
    <label className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-ink">
      <span>{antes}</span>
      <span className="w-20 shrink-0">
        <input
          type="number"
          inputMode="numeric"
          required
          min={faixa[0]}
          max={faixa[1]}
          step={1}
          value={valor}
          onChange={(e) => mudar(e.target.value)}
          className={classesEntrada}
        />
      </span>
      <span>{depois}</span>
    </label>
  );
}

function Hora({
  rotulo,
  valor,
  mudar,
  horas,
}: {
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
  horas: number[];
}) {
  return (
    <Seletor
      envoltorio="w-32 shrink-0"
      aria-label={rotulo}
      value={valor}
      onChange={(e) => mudar(e.target.value)}
      className={classesEntrada}
    >
      {horas.map((h) => (
        <option key={h} value={h}>
          {h === 24 ? "24h (meia-noite)" : `${h}h`}
        </option>
      ))}
    </Seletor>
  );
}

const HORAS_DO_INICIO = Array.from({ length: 24 }, (_, h) => h);
const HORAS_DO_FIM = Array.from({ length: 24 }, (_, h) => h + 1);

export function ConfigWhatsapp({
  inicial,
  estimativa,
  enviadasNoMes,
  desligadosPorTipo = {},
  quemContrata = null,
}: {
  inicial: ConfigInicial;
  /** quantos de cada aviso o Publike gerou em 30 dias (de quem já aceitou e de todos) */
  estimativa: Estimativa;
  enviadasNoMes: number;
  /** quantas pessoas com o WhatsApp ligado desligaram cada aviso em Preferências */
  desligadosPorTipo?: Record<string, number>;
  /** as contas de quem contrata que receberam avisos neste mês e as que chegaram no limite (migração 20270714120000) */
  quemContrata?: { contas: number; no_limite: number } | null;
}) {
  const [ativo, setAtivo] = useState(inicial.ativo);
  const [paraTodos, setParaTodos] = useState(inicial.para_todos);
  const [numeros, setNumeros] = useState(inicial.numeros_teste.join("\n"));
  const [limite, setLimite] = useState(String(inicial.limite_dia));
  const [limiteMes, setLimiteMes] = useState(String(inicial.limite_mes));
  const [p, setP] = useState<Textos>(() => comoTexto(inicial.parametros));
  const [ligados, setLigados] = useState(
    () => new Set(TIPOS_WHATSAPP.map((t) => t.tipo).filter((t) => !inicial.tipos_desligados.includes(t))),
  );
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  // desligar o envio ou deixar só para os testes descarta os avisos de verdade: pede confirmação antes de salvar
  // (23/11/2026: o modo de teste ficou ligado um dia inteiro sem ninguém ver)
  const [confirmar, setConfirmar] = useState(false);
  const paraDeMandar = (inicial.ativo && !ativo) || (inicial.para_todos && !paraTodos && ativo);
  const mudar = (k: ParametroWhatsapp) => (v: string) => {
    setP((atual) => ({ ...atual, [k]: v }));
    setResposta(null);
  };

  const est = (t: string) => estimativa[t] ?? { todos: 0, aceitaram: 0 };
  const somaLigados = (campo: "todos" | "aceitaram") =>
    TIPOS_WHATSAPP.filter((t) => ligados.has(t.tipo)).reduce((n, t) => n + est(t.tipo)[campo], 0);
  const teto = Math.max(0, Math.round(Number(limiteMes) || 0));
  const hoje = Math.min(somaLigados("aceitaram"), teto);
  const todos = Math.min(somaLigados("todos"), teto);

  const inicio = Number(p.hora_inicio);
  const fimDoHorario = Number(p.hora_fim);
  const horarioRuim = !(inicio < fimDoHorario);
  // fora do horário o aviso espera; se a espera máxima for menor que a janela fechada, o da noite vence antes de sair
  const fechado = horarioRuim ? 0 : 24 - (fimDoHorario - inicio);
  const validade = Number(p.validade_horas);
  const juntar = Math.max(0, Math.round(Number(p.juntar_minutos) || 0));
  const venceAntes = !horarioRuim && Number.isFinite(validade) && validade > 0 && validade < fechado;
  const tempoNoPadrao = TEMPOS.every((k) => Number(p[k]) === PARAMETROS_WHATSAPP[k].padrao);
  const mesGratis = Math.max(0, Math.round(Number(p.limite_mes_gratis) || 0));
  const mesPlano = Math.max(0, Math.round(Number(p.limite_mes_plano) || 0));

  function predefinir(qual: "economico" | "tudo") {
    setLigados(new Set(TIPOS_WHATSAPP.filter((t) => qual === "tudo" || t.economico).map((t) => t.tipo)));
    if (qual === "economico") {
      setLimite("50");
      setLimiteMes("1500");
    }
    setResposta(null);
  }

  function voltarAoPadrao() {
    setP((atual) => ({ ...atual, ...Object.fromEntries(TEMPOS.map((k) => [k, String(PARAMETROS_WHATSAPP[k].padrao)])) }));
    setResposta(null);
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        setResposta(null);
        if (paraDeMandar && !confirmar) {
          setConfirmar(true);
          return;
        }
        setConfirmar(false);
        iniciar(async () => {
          const r = await salvarWhatsapp({
            ativo,
            paraTodos,
            numerosTeste: numeros,
            limiteDia: limite,
            limiteMes,
            tiposLigados: [...ligados],
            parametros: p,
          });
          setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro });
        });
      }}
    >
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={ativo}
          onChange={(e) => setAtivo(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
        />
        <span>
          <span className="block text-label text-ink">Ligar o envio pelo WhatsApp</span>
          <span className="block text-body-sm text-ink-muted">
            Desligado, nenhum aviso entra na fila nem sai. Ligado, sai só para quem marcou “Receber pelo WhatsApp”.
          </span>
        </span>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-label text-ink">Para quem</legend>
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            type="radio"
            name="para"
            checked={!paraTodos}
            onChange={() => setParaTodos(false)}
            className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
          />
          <span>
            <span className="block text-body text-ink">Só os números de teste</span>
            <span className="block text-body-sm text-ink-muted">
              Os avisos das outras pessoas são descartados (não ficam acumulados para depois).
            </span>
          </span>
        </label>
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            type="radio"
            name="para"
            checked={paraTodos}
            onChange={() => setParaTodos(true)}
            className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
          />
          <span>
            <span className="block text-body text-ink">Todos que aceitaram</span>
            <span className="block text-body-sm text-ink-muted">As telas deixam de dizer “começam em breve”.</span>
          </span>
        </label>
      </fieldset>

      {!paraTodos && (
        <label className="flex max-w-md flex-col gap-1.5">
          <span className="text-label text-ink">Números de teste</span>
          <textarea
            value={numeros}
            onChange={(e) => setNumeros(e.target.value)}
            rows={3}
            placeholder={"62 99999-0000\n62 98888-0000"}
            className={classesEntrada}
          />
          <span className="text-body-sm text-ink-muted">
            Um por linha, com DDD. A pessoa também precisa ter marcado “Receber pelo WhatsApp” no Publike.
          </span>
        </label>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-label text-ink">Limites (o teto do gasto)</legend>
        <div className="grid grid-cols-2 items-end gap-4 sm:flex sm:flex-wrap">
          <label className="flex flex-col gap-1.5 sm:w-40">
            <span className="text-body-sm text-ink">Por mês</span>
            <input
              type="number"
              inputMode="numeric"
              required
              min={0}
              max={1000000}
              value={limiteMes}
              onChange={(e) => setLimiteMes(e.target.value)}
              className={classesEntrada}
            />
          </label>
          <label className="flex flex-col gap-1.5 sm:w-40">
            <span className="text-body-sm text-ink">Por dia (todas)</span>
            <input
              type="number"
              inputMode="numeric"
              required
              min={0}
              max={100000}
              value={limite}
              onChange={(e) => setLimite(e.target.value)}
              className={classesEntrada}
            />
          </label>
          <label className="flex flex-col gap-1.5 sm:w-40">
            <span className="text-body-sm text-ink">Por pessoa por dia</span>
            <input
              type="number"
              inputMode="numeric"
              required
              min={PARAMETROS_WHATSAPP.por_conta_dia.faixa[0]}
              max={PARAMETROS_WHATSAPP.por_conta_dia.faixa[1]}
              value={p.por_conta_dia}
              onChange={(e) => mudar("por_conta_dia")(e.target.value)}
              className={classesEntrada}
            />
          </label>
          <label className="flex flex-col gap-1.5 sm:w-48">
            <span className="text-body-sm text-ink">Por quem contrata por dia</span>
            <input
              type="number"
              inputMode="numeric"
              required
              min={PARAMETROS_WHATSAPP.por_conta_dia_empresa.faixa[0]}
              max={PARAMETROS_WHATSAPP.por_conta_dia_empresa.faixa[1]}
              value={p.por_conta_dia_empresa}
              onChange={(e) => mudar("por_conta_dia_empresa")(e.target.value)}
              className={classesEntrada}
            />
          </label>
        </div>
        <p className="max-w-2xl text-body-sm text-ink-muted">
          No máximo {formatarNumero(teto)} mensagens por mês, {dolares(teto)} (US$ 0,0068 cada). Neste mês saíram{" "}
          {formatarNumero(enviadasNoMes)}. Chegando no teto, até o dia 1º só saem entrevista e match, até{" "}
          {formatarNumero(reservaDoMes(teto))} a mais ({dolares(reservaDoMes(teto))}). A equipe recebe um e-mail em 80% e no
          teto. O limite do dia conta as últimas 24 horas. Quem contrata tem o próprio limite por conta (os candidatos de várias vagas).
        </p>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-label text-ink">Por mês, para cada empresa ou agência</legend>
        <div className="grid grid-cols-2 items-end gap-4 sm:flex sm:flex-wrap">
          <label className="flex flex-col gap-1.5 sm:w-40">
            <span className="text-body-sm text-ink">No grátis</span>
            <input
              type="number"
              inputMode="numeric"
              required
              min={PARAMETROS_WHATSAPP.limite_mes_gratis.faixa[0]}
              max={PARAMETROS_WHATSAPP.limite_mes_gratis.faixa[1]}
              value={p.limite_mes_gratis}
              onChange={(e) => mudar("limite_mes_gratis")(e.target.value)}
              className={classesEntrada}
            />
          </label>
          <label className="flex flex-col gap-1.5 sm:w-40">
            <span className="text-body-sm text-ink">Com plano</span>
            <input
              type="number"
              inputMode="numeric"
              required
              min={PARAMETROS_WHATSAPP.limite_mes_plano.faixa[0]}
              max={PARAMETROS_WHATSAPP.limite_mes_plano.faixa[1]}
              value={p.limite_mes_plano}
              onChange={(e) => mudar("limite_mes_plano")(e.target.value)}
              className={classesEntrada}
            />
          </label>
        </div>
        <p className="max-w-2xl text-body-sm text-ink-muted">
          Contam os avisos que a conta de comércio, empresa ou agência recebe (candidatura nova, candidatos esperando,
          mensagem do chat…), do dia 1º ao fim do mês. Chegou no limite, o aviso fica no sino e no e-mail, e o sino avisa
          a conta uma vez. O candidato fica fora dessa conta. Por conta, no máximo {dolares(mesGratis)} no grátis e{" "}
          {dolares(mesPlano)} com plano.
          {quemContrata &&
            (quemContrata.contas === 0
              ? " Neste mês, nenhuma conta de quem contrata recebeu aviso ainda."
              : ` Neste mês, ${plural(quemContrata.contas, "conta recebeu", "contas receberam")} avisos, e ${
                  quemContrata.no_limite === 0
                    ? "nenhuma chegou no limite"
                    : `${plural(quemContrata.no_limite, "chegou", "chegaram")} no limite`
                }.`)}
        </p>
        {mesPlano < mesGratis && (
          <p role="alert" className="text-body-sm text-danger">
            O limite com plano precisa ser igual ou maior que o do grátis.
          </p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-label text-ink">Horário de envio</legend>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-ink">
          <span>Os avisos saem das</span>
          <Hora rotulo="Começo do horário" valor={p.hora_inicio} mudar={mudar("hora_inicio")} horas={HORAS_DO_INICIO} />
          <span>às</span>
          <Hora rotulo="Fim do horário" valor={p.hora_fim} mudar={mudar("hora_fim")} horas={HORAS_DO_FIM} />
          <span>(hora de Brasília).</span>
        </div>
        {horarioRuim ? (
          <p role="alert" className="text-body-sm text-danger">
            O horário precisa começar antes de terminar.
          </p>
        ) : (
          <p className="max-w-2xl text-body-sm text-ink-muted">
            Fora do horário, o aviso espera na fila e sai às {inicio}h (a fila fica fechada {fechado} horas por dia).
          </p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-label text-ink">Juntar e espaçar</legend>
        <div className="flex flex-col gap-2">
          <p className="text-body-sm font-semibold text-ink">Candidatura nova (para quem contrata)</p>
          <Frase
            antes="Esperar"
            depois="minutos para juntar as da mesma vaga numa mensagem só."
            valor={p.juntar_minutos}
            mudar={mudar("juntar_minutos")}
            faixa={PARAMETROS_WHATSAPP.juntar_minutos.faixa}
          />
          <Frase
            antes="Depois de um aviso de uma vaga, o próximo dela espera"
            depois="horas."
            valor={p.intervalo_vaga_horas}
            mudar={mudar("intervalo_vaga_horas")}
            faixa={PARAMETROS_WHATSAPP.intervalo_vaga_horas.faixa}
          />
          <p className="max-w-2xl text-body-sm text-ink-muted">
            As candidaturas desse tempo vão juntas (“Ana e mais 2 pessoas”). Se quem contrata vir no Publike antes, a
            mensagem não sai. O mesmo tempo junta os aceites do candidato (abaixo).
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-body-sm font-semibold text-ink">Aceites e perguntas (para o candidato)</p>
          <p className="max-w-2xl text-body-sm text-ink-muted">
            {juntar > 0
              ? `Os aceites que chegam com até ${plural(juntar, "minuto", "minutos")} de diferença vão numa mensagem só (“Você teve 3 candidaturas aceitas”).`
              : "Com 0 minuto para juntar, cada aceite sai na hora, numa mensagem."}{" "}
            “A empresa te respondeu?” e “Deu certo?” saem no máximo uma a cada 3 dias por pessoa, somando as duas, a
            mais antiga primeiro. As outras esperam a vez, com os mesmos botões, por até 7 dias; depois disso, ficam só
            no site. Quem deixou as 2 últimas sem resposta fica 14 dias sem pergunta pelo WhatsApp.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-body-sm font-semibold text-ink">Mensagem nova no chat</p>
          <Frase
            antes="Esperar"
            depois="minutos sem ler antes de avisar."
            valor={p.mensagem_minutos}
            mudar={mudar("mensagem_minutos")}
            faixa={PARAMETROS_WHATSAPP.mensagem_minutos.faixa}
          />
          <Frase
            antes="Depois de um aviso de uma conversa, o próximo dela espera"
            depois="horas."
            valor={p.intervalo_conversa_horas}
            mudar={mudar("intervalo_conversa_horas")}
            faixa={PARAMETROS_WHATSAPP.intervalo_conversa_horas.faixa}
          />
          <p className="max-w-2xl text-body-sm text-ink-muted">Se a pessoa ler no Publike nesse tempo, não sai.</p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-body-sm font-semibold text-ink">Na fila</p>
          <Frase
            antes="O aviso pode esperar na fila até"
            depois="horas."
            valor={p.validade_horas}
            mudar={mudar("validade_horas")}
            faixa={PARAMETROS_WHATSAPP.validade_horas.faixa}
          />
          <p className="max-w-2xl text-body-sm text-ink-muted">
            Passou disso (fora do horário, no limite do dia ou com o modelo em análise na Meta), o aviso é descartado:
            velho, ele já não ajuda. Continua no sino e no e-mail. As perguntas que esperam a vez valem 7 dias.
          </p>
          {venceAntes && (
            <p role="alert" className="max-w-2xl text-body-sm text-terra-text">
              Com {validade} horas, o aviso que chega logo depois das {fimDoHorario === 24 ? "24h" : `${fimDoHorario}h`}{" "}
              vence antes de a fila abrir, às {inicio}h (ela fica fechada {fechado} horas).
            </p>
          )}
        </div>
        {!tempoNoPadrao && (
          <button type="button" className={`${classesBotao("secundario")} self-start`} onClick={voltarAoPadrao}>
            Voltar os tempos ao padrão
          </button>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-label text-ink">Avisos que saem pelo WhatsApp</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={classesBotao("secundario")} onClick={() => predefinir("economico")}>
            Econômico (o que destrava a contratação)
          </button>
          <button type="button" className={classesBotao("secundario")} onClick={() => predefinir("tudo")}>
            Todos os avisos
          </button>
        </div>
        <p className="max-w-2xl text-body-sm text-ink-muted">
          Ao lado de cada aviso: quantos o Publike gerou nos últimos 30 dias para quem já aceitou o WhatsApp (sem os que a
          pessoa desligou em Preferências) e, entre parênteses, para todos. O aviso desligado continua no sino, no e-mail e
          no celular.
        </p>
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface-100">
          {TIPOS_WHATSAPP.map((t) => {
            const e = est(t.tipo);
            return (
              <li key={t.tipo}>
                <label className="flex min-h-12 cursor-pointer items-start gap-3 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={ligados.has(t.tipo)}
                    onChange={(ev) =>
                      setLigados((atual) => {
                        const novo = new Set(atual);
                        if (ev.target.checked) novo.add(t.tipo);
                        else novo.delete(t.tipo);
                        return novo;
                      })
                    }
                    className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-body text-ink">{t.nome}</span>
                    <span className="block text-body-sm text-ink-muted">
                      {t.para}
                      {!t.economico && " · fora do econômico"}
                      {(desligadosPorTipo[t.tipo] ?? 0) > 0 &&
                        ` · ${formatarNumero(desligadosPorTipo[t.tipo])} ${desligadosPorTipo[t.tipo] === 1 ? "pessoa desligou" : "pessoas desligaram"}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-body-sm tabular-nums text-ink-muted">
                    {formatarNumero(e.aceitaram)} ({formatarNumero(e.todos)})
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <p className="max-w-2xl text-body-sm text-ink">
          Com estes avisos, pelos últimos 30 dias: cerca de {formatarNumero(hoje)} mensagens por mês hoje ({dolares(hoje)}
          ) e até {formatarNumero(todos)} ({dolares(todos)}) se todo mundo aceitar, já com o teto do mês. É uma estimativa
          alta: o que a pessoa já viu no Publike e as candidaturas juntas por vaga não saem.
        </p>
      </fieldset>

      {confirmar && paraDeMandar && (
        <div role="alert" className="flex max-w-2xl flex-col gap-3 rounded-lg border border-danger bg-surface-300 p-4">
          <p className="text-label text-ink">
            {!ativo
              ? "Desligar o envio pelo WhatsApp? Ninguém recebe mais aviso nenhum."
              : "Deixar o envio só para os números de teste? Quem aceitou receber pelo WhatsApp deixa de receber."}
          </p>
          <p className="text-body-sm text-ink">
            Os avisos de quem aceitou são descartados e não saem depois. O Admin mostra uma faixa vermelha enquanto isso
            durar.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pendente} className={classesBotao("perigo", "sm")}>
              {!ativo ? "Sim, desligar o envio" : "Sim, só para os testes"}
            </button>
            <button type="button" onClick={() => setConfirmar(false)} className={classesBotao("secundario", "sm")}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pendente || horarioRuim || (confirmar && paraDeMandar)} className={classesBotao("primario")}>
          {pendente ? "Salvando…" : "Salvar a configuração"}
        </button>
        <Resposta r={resposta} />
      </div>
    </form>
  );
}

/**
 * O "Pedir" do aceite a quem contrata (migração 20270726120000): pergunta antes, porque o sino e o e-mail saem na hora
 * para as `quantas` contas e não dá para desfazer.
 */
export function PedirAceite({ quantas }: { quantas: number }) {
  const [pendente, iniciar] = useTransition();
  const [confirmar, setConfirmar] = useState(false);
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const contas = plural(quantas, "conta", "contas");
  if (!quantas && !resposta) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      {quantas > 0 && !confirmar && (
        <button
          type="button"
          className={classesBotao("primario")}
          onClick={() => {
            setResposta(null);
            setConfirmar(true);
          }}
        >
          <Send aria-hidden />
          Mandar o pedido para {contas}
        </button>
      )}
      {quantas > 0 && confirmar && (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-surface-100 p-4">
          <p className="text-body-sm">
            Mandar agora o pedido para {contas}, no sino e por e-mail? Cada conta recebe uma vez só.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pendente}
              className={classesBotao("primario", "sm")}
              onClick={() =>
                iniciar(async () => {
                  const r = await pedirAceiteDoWhatsapp();
                  setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Pronto." } : { ok: false, texto: r.erro });
                  setConfirmar(false);
                })
              }
            >
              {pendente ? "Mandando…" : "Sim, mandar"}
            </button>
            <button
              type="button"
              disabled={pendente}
              className={classesBotao("fantasma", "sm")}
              onClick={() => setConfirmar(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      <Resposta r={resposta} />
    </div>
  );
}

export function ConferirModelos() {
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={pendente}
        className={classesBotao("secundario")}
        onClick={() =>
          iniciar(async () => {
            const r = await conferirModelosAgora();
            setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Pronto." } : { ok: false, texto: r.erro });
          })
        }
      >
        <RefreshCw aria-hidden />
        {pendente ? "Conferindo…" : "Cadastrar e conferir na Meta"}
      </button>
      <Resposta r={resposta} />
    </div>
  );
}

const QUALIDADE: Record<string, string> = { GREEN: "alta", YELLOW: "média", RED: "baixa", UNKNOWN: "ainda sem nota" };
const LIMITE: Record<string, string> = {
  TIER_50: "50 pessoas por dia",
  TIER_250: "250 pessoas por dia",
  TIER_1K: "1.000 pessoas por dia",
  TIER_10K: "10.000 pessoas por dia",
  TIER_100K: "100.000 pessoas por dia",
  TIER_UNLIMITED: "sem limite",
};

export function ConferirNumero() {
  const [pendente, iniciar] = useTransition();
  const [numero, setNumero] = useState<NumeroDaMeta | null>(null);
  const conferir = () => iniciar(async () => setNumero(await conferirNumeroAgora()));
  const registrado = numero?.platform_type === "CLOUD_API";
  const webhook = numero?.webhook;
  const webhookLigado = Boolean(webhook && "apps" in webhook && webhook.apps.length);
  return (
    <div className="flex flex-col items-start gap-3">
      <button type="button" disabled={pendente} className={classesBotao("secundario")} onClick={conferir}>
        <Smartphone aria-hidden />
        {pendente ? "Conferindo…" : "Conferir o número na Meta"}
      </button>
      {numero &&
        (numero.ok ? (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body-sm">
              <dt className="text-ink-muted">Número</dt>
              <dd className="text-ink">{numero.display_phone_number ?? "—"}</dd>
              <dt className="text-ink-muted">Nome que aparece</dt>
              <dd className="text-ink">
                {numero.verified_name ?? "—"}
                {numero.name_status && numero.name_status !== "APPROVED" && ` (nome ${numero.name_status.toLowerCase()})`}
              </dd>
              <dt className="text-ink-muted">Na API de nuvem</dt>
              <dd className={registrado || !numero.platform_type ? "text-ink" : "text-danger"}>
                {!numero.platform_type ? "—" : registrado ? "Registrado" : "Falta registrar (abaixo)"}
              </dd>
              <dt className="text-ink-muted">Webhook da conta</dt>
              <dd className={webhookLigado ? "text-ink" : "text-danger"}>
                {!webhook
                  ? "—"
                  : "erro" in webhook
                    ? webhook.erro
                    : webhookLigado
                      ? `Ligado (${webhook.apps.join(", ")})`
                      : "Desligado (ligue abaixo)"}
              </dd>
              <dt className="text-ink-muted">Qualidade</dt>
              <dd className="text-ink">{QUALIDADE[numero.quality_rating ?? ""] ?? numero.quality_rating ?? "—"}</dd>
              <dt className="text-ink-muted">Limite</dt>
              <dd className="text-ink">{LIMITE[numero.messaging_limit_tier ?? ""] ?? numero.messaging_limit_tier ?? "—"}</dd>
            </dl>
            {webhook && "apps" in webhook && !webhookLigado && <LigarWebhook depois={conferir} />}
            {numero.platform_type && !registrado && <RegistrarNumero depois={conferir} />}
          </>
        ) : (
          <Resposta r={{ ok: false, texto: numero.erro ?? "A Meta não respondeu." }} />
        ))}
    </div>
  );
}

function LigarWebhook({ depois }: { depois: () => void }) {
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={pendente}
        className={classesBotao("primario")}
        onClick={() =>
          iniciar(async () => {
            const r = await ligarWebhookAgora();
            setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Pronto." } : { ok: false, texto: r.erro });
            if (r.ok) depois();
          })
        }
      >
        {pendente ? "Ligando…" : "Ligar o webhook nesta conta"}
      </button>
      <Resposta r={resposta} />
    </div>
  );
}

function RegistrarNumero({ depois }: { depois: () => void }) {
  const [pin, setPin] = useState("");
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <form
      className="flex max-w-md flex-col items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setResposta(null);
        iniciar(async () => {
          const r = await registrarNumeroAgora(pin);
          setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Registrado." } : { ok: false, texto: r.erro });
          if (r.ok) {
            setPin("");
            depois();
          }
        });
      }}
    >
      <label className="flex w-full flex-col gap-1.5">
        <span className="text-label text-ink">Registrar o número na API (PIN de 6 números)</span>
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          className={`${classesEntrada} w-40`}
        />
        <span className="text-body-sm text-ink-muted">
          Invente um PIN e guarde: ele vira a confirmação em duas etapas do número (se o número já tem uma, use a mesma).
          A Meta aceita 10 tentativas a cada 3 dias. O Publike não guarda o PIN.
        </span>
      </label>
      <button type="submit" disabled={pendente || pin.length !== 6} className={classesBotao("primario")}>
        {pendente ? "Registrando…" : "Registrar o número"}
      </button>
      <Resposta r={resposta} />
    </form>
  );
}

export function MandarTeste() {
  const [numero, setNumero] = useState("");
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <form
      className="flex flex-col items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setResposta(null);
        iniciar(async () => {
          const r = await mandarTesteWhatsapp(numero);
          setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Mandamos." } : { ok: false, texto: r.erro });
        });
      }}
    >
      <label className="flex w-full max-w-xs flex-col gap-1.5">
        <span className="text-label text-ink">Número (da lista de teste)</span>
        <input
          type="tel"
          inputMode="tel"
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
          placeholder="62 99999-0000"
          className={classesEntrada}
        />
      </label>
      <button type="submit" disabled={pendente || !numero.trim()} className={classesBotao("secundario")}>
        <Send aria-hidden />
        {pendente ? "Mandando…" : "Mandar a mensagem de teste"}
      </button>
      <Resposta r={resposta} />
    </form>
  );
}

// --- O atendimento (Admin › WhatsApp › Conversas; migração 20270801120000) -----------------------------------------

/** Ligar a IA nas conversas e quantas respostas ela dá a cada número por dia. */
export function AtendimentoWhatsapp({ ligado, porDia }: { ligado: boolean; porDia: number }) {
  const [pendente, iniciar] = useTransition();
  const [liga, setLiga] = useState(ligado);
  const [n, setN] = useState(String(porDia));
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        iniciar(async () => {
          const r = await salvarAtendimentoWhatsapp(liga, n);
          setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro });
        });
      }}
    >
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 size-5 accent-ink"
          checked={liga}
          onChange={(ev) => setLiga(ev.target.checked)}
        />
        <span className="text-body-sm">
          <span className="text-label">O Publike responde quem escreve para o número</span>
          <br />
          <span className="text-ink-muted">
            Com os textos prontos e a IA. Desligado, o número responde uma vez por dia que só manda avisos, como antes.
          </span>
        </span>
      </label>
      <label className="flex max-w-xs flex-col gap-1 text-body-sm">
        <span className="text-label">Respostas por número a cada 24 horas</span>
        <input
          inputMode="numeric"
          className={classesEntrada}
          value={n}
          onChange={(ev) => setN(ev.target.value)}
        />
        <span className="text-caption text-ink-muted">
          Contam as respostas prontas e as da IA. Depois disso, a conversa passa para a equipe.
        </span>
      </label>
      <div>
        <button type="submit" disabled={pendente} className={classesBotao("secundario", "sm")}>
          {pendente ? "Salvando…" : "Salvar"}
        </button>
      </div>
      <Resposta r={resposta} />
    </form>
  );
}

/**
 * Pegar a conversa (o automático fica quieto e a pessoa recebe o aviso de que agora é a equipe) ou devolver para o
 * automático (que avisa que voltou). Os avisos saem só na janela de 24 horas.
 */
export function SituacaoDaConversa({ conversa, situacao }: { conversa: string; situacao: "robo" | "equipe" }) {
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const para = situacao === "equipe" ? "robo" : "equipe";
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap gap-2">
        {[
          { rotulo: para === "robo" ? "Devolver para o automático" : "Pegar a conversa", comBotoes: false },
          ...(para === "robo" ? [{ rotulo: "Devolver com os botões", comBotoes: true }] : []),
        ].map((o) => (
          <button
            key={o.rotulo}
            type="button"
            disabled={pendente}
            className={classesBotao("secundario", "sm")}
            title={
              o.comBotoes
                ? "A pessoa recebe o aviso de que o automático voltou, com os botões do começo (Procuro emprego, Tenho currículo, Quero contratar)"
                : para === "robo"
                  ? "A pessoa recebe o aviso de que o automático voltou, e a resposta da última mensagem, se ficou sem resposta"
                  : "A pessoa recebe o aviso: “Agora quem fala com você por aqui é uma pessoa da equipe do Publike”"
            }
            onClick={() =>
              iniciar(async () => {
                const r = await mudarConversaWhatsapp(conversa, para, o.comBotoes);
                setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Pronto." } : { ok: false, texto: r.erro });
              })
            }
          >
            {pendente ? "Mudando…" : o.rotulo}
          </button>
        ))}
      </div>
      <Resposta r={resposta} />
    </div>
  );
}

/** As respostas prontas da equipe (um toque põe na caixa, para mudar antes de enviar). */
const RESPOSTAS_PRONTAS = (nome: string | null) => [
  { rotulo: "Já estou vendo", texto: `Oi${nome ? `, ${nome}` : ""}! Já estou vendo a sua mensagem e te respondo em seguida.` },
  {
    rotulo: "Segurança",
    texto:
      "Para a sua segurança: o Publike nunca cobra nada de quem procura trabalho. Não pague e não mande documento, senha ou código para ninguém, nem para quem diz ser da empresa.",
  },
  { rotulo: "Pedir detalhes", texto: "Pode me contar mais? O nome da empresa ou da pessoa, a vaga e o que pediram ou fizeram." },
  {
    rotulo: "Vagas no site",
    texto: "Todas as vagas no ar, perto de você, estão em publike.org. Para se candidatar, é só tocar em Curtir na vaga.",
  },
  { rotulo: "Encerrar", texto: "Obrigado pela conversa! Qualquer coisa, é só chamar por aqui." },
];

/**
 * A equipe responde pelo número do Publike (texto livre, na janela de 24 horas), com a assinatura "*Equipe do
 * Publike:*" no começo e as respostas prontas. Ctrl+Enter (ou ⌘+Enter) envia.
 */
export function ResponderConversa({
  conversa,
  aberta,
  escreveu = true,
  nome,
  rascunho = null,
}: {
  conversa: string;
  aberta: boolean;
  /** a pessoa já escreveu alguma vez (sem isso, a janela de 24 horas nunca abriu) */
  escreveu?: boolean;
  nome?: string | null;
  /** a resposta já escrita para a equipe conferir e enviar */
  rascunho?: string | null;
}) {
  const [pendente, iniciar] = useTransition();
  const [texto, setTexto] = useState(rascunho ?? "");
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const enviar = () =>
    iniciar(async () => {
      const r = await responderConversaWhatsapp(conversa, texto);
      setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Enviada." } : { ok: false, texto: r.erro });
      if (r.ok) setTexto("");
    });
  const primeiro = nome?.replace(/^[^A-Za-zÀ-ÿ]+/, "").split(/\s+/)[0] || null;
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (texto.trim()) enviar();
      }}
    >
      <div className="flex flex-wrap gap-1.5" aria-label="Respostas prontas">
        {RESPOSTAS_PRONTAS(primeiro).map((p) => (
          <button
            key={p.rotulo}
            type="button"
            title={p.texto}
            onClick={() => setTexto((t) => (t.trim() ? `${t.trimEnd()}\n\n${p.texto}` : p.texto))}
            className="rounded-pill border border-line bg-surface-200 px-3 py-1 text-caption text-ink hover:border-line-strong"
          >
            {p.rotulo}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1 text-body-sm">
        <span className="text-label">Responder como equipe do Publike</span>
        {rascunho && texto === rascunho && (
          <span className="text-caption text-ink">Resposta já escrita: confira e toque em enviar.</span>
        )}
        <textarea
          rows={rascunho ? 6 : 3}
          maxLength={3970}
          className={classesEntrada}
          value={texto}
          onChange={(ev) => setTexto(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey) && texto.trim() && !pendente) {
              ev.preventDefault();
              enviar();
            }
          }}
          placeholder="Escreva a resposta…"
        />
        <span className="text-caption text-ink-muted">
          Vai com “<strong>Equipe do Publike:</strong>” no começo, para a pessoa saber que é a equipe. Ctrl+Enter envia.
        </span>
        {!aberta && (
          <span className="text-caption text-ink">
            {porQueSemJanela(escreveu)} A resposta fica guardada e a pessoa recebe o aviso “a equipe do Publike te
            respondeu”; quando ela tocar em Ver a resposta (ou escrever), a sua resposta sai.
          </span>
        )}
      </label>
      <div>
        <button type="submit" disabled={pendente || !texto.trim()} className={classesBotao("primario", "sm")}>
          <Send aria-hidden />
          {pendente ? "Enviando…" : aberta ? "Enviar pelo WhatsApp" : "Guardar e avisar a pessoa"}
        </button>
      </div>
      <Resposta r={resposta} />
    </form>
  );
}

/**
 * Admin › WhatsApp › Ligação: o site avisa a Meta (src/lib/servidor/meta-site.ts). Manda um PageView de teste com o
 * código do "Testar eventos" do Gerenciador de Eventos, para conferir o conjunto de dados e o token.
 */
export function TestarMetaDoSite() {
  const [codigo, setCodigo] = useState("");
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <form
      className="flex flex-col items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setResposta(null);
        iniciar(async () => {
          const r = await testarMetaDoSite(codigo);
          setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "A Meta recebeu." } : { ok: false, texto: r.erro });
        });
      }}
    >
      <label className="flex w-full max-w-xs flex-col gap-1.5">
        <span className="text-label text-ink">Código de teste (Gerenciador de Eventos › Testar eventos)</span>
        <input
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="TEST12345"
          autoComplete="off"
          spellCheck={false}
          className={classesEntrada}
        />
      </label>
      <button type="submit" disabled={pendente || !codigo.trim()} className={classesBotao("secundario")}>
        <Send aria-hidden />
        {pendente ? "Mandando…" : "Mandar o evento de teste"}
      </button>
      <Resposta r={resposta} />
    </form>
  );
}

/** Admin › WhatsApp › Ligação: pede à Meta o conjunto de dados das conversões (migração 20270825120000). */
export function LigarConversoes() {
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={pendente}
        className={classesBotao("primario")}
        onClick={() =>
          iniciar(async () => {
            const r = await ligarConversoesAgora();
            setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Pronto." } : { ok: false, texto: r.erro });
          })
        }
      >
        {pendente ? "Ligando…" : "Ligar as conversões"}
      </button>
      <Resposta r={resposta} />
    </div>
  );
}
