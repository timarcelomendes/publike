"use client";

import { CalendarCheck, CalendarPlus, Plus, Send, Trash, Video, X } from "lucide-react";
import Link from "@/components/link";
import { useId, useRef, useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { proximosHorariosLivres } from "@/lib/acoes/etapas-proprias";
import {
  apagarModeloMensagem,
  mandarMensagemEmMassa,
  marcarEntrevista,
  mudarEntrevista,
  oferecerHorarios,
  salvarModeloMensagem,
} from "@/lib/acoes/recrutamento";
import {
  dataDaEntrevista,
  enderecoCompleto,
  ENTREVISTA_ABERTA,
  FORMATOS_ENTREVISTA,
  MAX_HORARIOS,
  preencherModelo,
  SITUACOES_ENTREVISTA,
  type FormatoEntrevista,
  type ModeloMensagem,
} from "@/lib/recrutamento";
import { eventoDaEntrevista } from "@/lib/agenda";
import type { Regra } from "@/lib/processo";
import { PularRegra } from "../processo/pular-regra";
import { BotoesAgenda } from "../agenda/botoes-agenda";
import { Selo } from "../ui/basicos";
import { VideoNaFicha } from "../video/video-na-ficha";
import type { VideoNoQuadro } from "@/lib/entrevista-video";
import { Botao } from "../ui/botao";
import { classesEntrada, Seletor } from "../ui/campo";
import { useAcao } from "../ui/usar-acao";

// Peças do recrutamento usadas no quadro e no cartão do candidato: marcar entrevista,
// o que fazer com uma entrevista marcada e o compositor de mensagem pronta.

type EntrevistaResumo = {
  id: string;
  quando: string;
  formato: string;
  local: string | null;
  obs: string | null;
  situacao: string;
  duracao_min?: number | null;
  atualizado_em?: string | null;
  /** os horários oferecidos (situação `escolher`) */
  opcoes?: string[] | null;
};

/** "2026-10-22T14:00" (Brasília) a partir da data guardada, para o campo de data e hora. */
function paraCampo(iso: string | null) {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 3600e3);
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
  const [dia, hora] = p.split(" ");
  return `${dia}T${iso ? hora : "09:00"}`;
}

/** Os horários que já vêm no "Deixar escolher": amanhã às 9h e às 14h, depois de amanhã às 9h. */
function horariosIniciais(atual: EntrevistaResumo | null) {
  if (atual?.opcoes?.length) return atual.opcoes.map((o) => paraCampo(o));
  const amanha = paraCampo(null).slice(0, 10);
  const depois = paraCampo(new Date(Date.now() + 48 * 3600e3).toISOString()).slice(0, 10);
  return [`${amanha}T09:00`, `${amanha}T14:00`, `${depois}T09:00`];
}

/** Formulário de marcar (ou remarcar) a entrevista. */
export function FormEntrevista({
  anuncioId,
  perfilId,
  nome,
  atual,
  endereco,
  aoTerminar,
  aoVivo = false,
  aoVivoNoMes = null,
  gravada = null,
  meet = false,
}: {
  anuncioId: string;
  perfilId: string;
  nome: string;
  atual: EntrevistaResumo | null;
  /** o endereço da vaga, para já vir preenchido no presencial */
  endereco: string;
  /** a chamada pelo Publike está disponível (Entrevista em vídeo, a Daily configurada e sobra entrevista no mês) */
  aoVivo?: boolean;
  /** as entrevistas ao vivo do mês e o limite do plano (migração 20270420120000); null: sem o número */
  aoVivoNoMes?: { usadas: number; limite: number } | null;
  /**
   * a Entrevista em vídeo gravada está liberada: entra como mais um jeito em "Como vai ser", com o pedido de agora
   * (pedir, acompanhar, cancelar, pedir de novo e assistir). null: sem o recurso.
   */
  gravada?: { video: VideoNoQuadro | null; agora: number } | null;
  /** o Google Meet está ligado no servidor: "Google Meet" cria a sala na hora */
  meet?: boolean;
  aoTerminar?: () => void;
}) {
  const base = useId();
  // "Gravada pelo celular": no lugar de marcar, pede as respostas gravadas (a Entrevista em vídeo)
  // já tem um pedido em andamento ou respondido: abre nele
  const [gravar, setGravar] = useState(
    () => Boolean(gravada?.video && !["cancelada", "vencida", "apagada"].includes(gravada.video.situacao)),
  );
  const [formato, setFormato] = useState<FormatoEntrevista>((atual?.formato as FormatoEntrevista) ?? "presencial");
  const [quando, setQuando] = useState(paraCampo(atual?.quando ?? null));
  const [local, setLocal] = useState(atual?.local ?? (formato === "presencial" ? endereco : ""));
  const [obs, setObs] = useState(atual?.obs ?? "");
  const [faltaEndereco, setFaltaEndereco] = useState(false);
  const [duracao, setDuracao] = useState("30");
  // "Deixar o candidato escolher": de 2 a 5 horários no lugar de um só
  const [escolher, setEscolher] = useState(atual?.situacao === "escolher");
  const [horarios, setHorarios] = useState<string[]>(() => horariosIniciais(atual));
  const { rodar, pendente, mensagem } = useAcao();
  // a regra do processo que travou (o teste antes da entrevista): quem administra pula, e o formulário tenta de novo
  const [regra, setRegra] = useState<Regra | null>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const info = FORMATOS_ENTREVISTA[formato];
  // "Usar meus horários livres": os próximos horários vagos das faixas da conta (migração 20270108120000)
  const [livres, setLivres] = useState<{ ok: boolean; texto: string } | null>(null);
  const [buscando, iniciarBusca] = useTransition();

  function usarHorariosLivres() {
    setLivres(null);
    iniciarBusca(async () => {
      const r = await chamarAcao(() => proximosHorariosLivres(Number(duracao)));
      if (!r.ok) return setLivres({ ok: false, texto: r.erro });
      if (!r.temFaixas) return setLivres({ ok: false, texto: "Você ainda não cadastrou os seus horários livres." });
      if (r.horarios.length < 2)
        return setLivres({ ok: false, texto: "Não sobrou horário livre nas próximas 3 semanas." });
      setHorarios(r.horarios.slice(0, MAX_HORARIOS));
      setLivres({ ok: true, texto: `${r.horarios.length} horários vagos preenchidos. Confira antes de enviar.` });
    });
  }

  function trocarFormato(f: FormatoEntrevista) {
    setGravar(false);
    setFormato(f);
    setLocal(f === "presencial" ? endereco : f === "video" ? "" : "");
  }

  const comoVaiSer = (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-label">Como vai ser</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(FORMATOS_ENTREVISTA) as FormatoEntrevista[])
            .filter((f) => (f !== "publike" || aoVivo || formato === "publike") && (f !== "meet" || meet))
            .map((f) => (
              <label
                key={f}
                className="inline-flex min-h-10 cursor-pointer items-center rounded-pill border border-line bg-surface-300 px-3.5 text-label has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
              >
                <input
                  type="radio"
                  name={`${base}-formato`}
                  checked={!gravar && formato === f}
                  onChange={() => trocarFormato(f)}
                  className="sr-only"
                />
                {FORMATOS_ENTREVISTA[f].nome}
                {(f === "publike" || f === "meet") && (
                  <Selo variante="novo" desde="2026-11-18" className="ml-1.5">
                    Novo
                  </Selo>
                )}
              </label>
            ))}
          {gravada && (
            <label className="inline-flex min-h-10 cursor-pointer items-center rounded-pill border border-line bg-surface-300 px-3.5 text-label has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus">
              <input
                type="radio"
                name={`${base}-formato`}
                checked={gravar}
                onChange={() => setGravar(true)}
                className="sr-only"
              />
              Entrevista em vídeo (gravada)
            </label>
          )}
        </div>
        {aoVivoNoMes && aoVivoNoMes.limite > 0 && aoVivoNoMes.usadas >= aoVivoNoMes.limite && formato !== "publike" ? (
          <p className="text-body-sm text-ink-muted">
            As {aoVivoNoMes.limite} entrevistas ao vivo pelo Publike deste mês já foram usadas: elas voltam no dia 1º.
            Marque por link de vídeo, telefone ou presencial.
          </p>
        ) : aoVivoNoMes && aoVivoNoMes.limite > 0 && !gravar && formato === "publike" ? (
          <p className="text-body-sm text-ink-muted">
            Ao vivo pelo Publike: {aoVivoNoMes.usadas} de {aoVivoNoMes.limite} neste mês.
          </p>
        ) : null}
      </fieldset>
  );

  if (gravar) {
    return (
      <div className="flex flex-col gap-3">
        {comoVaiSer}
        <VideoNaFicha
          anuncioId={anuncioId}
          perfilId={perfilId}
          nome={nome}
          video={gravada?.video ?? null}
          liberado
          agora={gravada?.agora ?? 0}
        />
      </div>
    );
  }

  return (
    <form
      ref={formulario}
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        // a entrevista presencial sem a rua e o número: a pessoa não acha o lugar
        if (formato === "presencial" && !enderecoCompleto(local)) {
          setFaltaEndereco(true);
          document.getElementById(`${base}-local`)?.focus();
          return;
        }
        const dados = { anuncioId, perfilId, formato, local, obs, duracao: Number(duracao) };
        setRegra(null);
        rodar(
          () => (escolher ? oferecerHorarios({ ...dados, opcoes: horarios }) : marcarEntrevista({ ...dados, quando })),
          (r) => (r.ok ? aoTerminar?.() : setRegra(r.regra ?? null)),
        );
      }}
    >
      {comoVaiSer}
      <p className="text-body-sm text-ink-muted">
        {escolher
          ? `${nome.split(" ")[0]} recebe os horários, escolhe um pelo Publike e você recebe o aviso. Na véspera, os dois recebem um lembrete.`
          : `${nome.split(" ")[0]} recebe o aviso e uma mensagem na conversa com os detalhes, e confirma a presença pelo Publike.`}{" "}
        {atual ? "Mudar a data remarca a entrevista." : "Se ainda não foi aceito, é aceito agora."}
      </p>
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 self-start text-label">
        <input
          type="checkbox"
          checked={escolher}
          onChange={(e) => setEscolher(e.target.checked)}
          className="size-5 accent-[var(--pk-ink)]"
        />
        Deixar {nome.split(" ")[0]} escolher o horário
        <Selo variante="novo" desde="2026-11-18">Novo</Selo>
      </label>
      {escolher && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-label">
            Horários que servem para você <span className="font-normal text-ink-muted">(de 2 a {MAX_HORARIOS})</span>
          </legend>
          {horarios.map((h, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="datetime-local"
                aria-label={`Horário ${i + 1}`}
                value={h}
                onChange={(e) => setHorarios((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
                required
                className={`${classesEntrada} sm:max-w-xs`}
              />
              {horarios.length > 2 && (
                <button
                  type="button"
                  onClick={() => setHorarios((l) => l.filter((_, j) => j !== i))}
                  aria-label={`Tirar o horário ${i + 1}`}
                  className="inline-flex size-10 items-center justify-center rounded-md text-ink-muted hover:bg-surface-300 hover:text-ink"
                >
                  <X aria-hidden className="size-4" />
                </button>
              )}
            </div>
          ))}
          {horarios.length < MAX_HORARIOS && (
            <Botao
              type="button"
              tamanho="sm"
              variante="fantasma"
              className="self-start"
              onClick={() => setHorarios((l) => [...l, l[l.length - 1] ?? paraCampo(null)])}
            >
              <Plus aria-hidden />
              Mais um horário
            </Botao>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Botao type="button" tamanho="sm" variante="secundario" disabled={buscando} onClick={usarHorariosLivres}>
              <CalendarCheck aria-hidden />
              {buscando ? "Buscando…" : "Usar meus horários livres"}
              <Selo variante="novo" desde="2026-11-18">Novo</Selo>
            </Botao>
            <Link href="/painel/configuracoes?aba=entrevistas#horarios" className="text-body-sm text-ink-muted underline underline-offset-2">
              Meus horários livres
            </Link>
          </div>
          {livres && (
            <p
              role={livres.ok ? "status" : "alert"}
              className={`text-body-sm ${livres.ok ? "text-cerrado-text" : "text-danger"}`}
            >
              {livres.texto}
            </p>
          )}
        </fieldset>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {!escolher && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${base}-quando`} className="text-label">
              Dia e hora
            </label>
            <input
              id={`${base}-quando`}
              type="datetime-local"
              value={quando}
              onChange={(e) => setQuando(e.target.value)}
              required
              className={classesEntrada}
            />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${base}-duracao`} className="text-label">
            Duração
          </label>
          <Seletor
            id={`${base}-duracao`}
            value={duracao}
            onChange={(e) => setDuracao(e.target.value)}
            className={classesEntrada}
          >
            {[15, 30, 45, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} minutos` : m === 60 ? "1 hora" : "1 hora e meia"}
              </option>
            ))}
          </Seletor>
        </div>
      </div>
      {formato === "meet" && !gravar && (
        <p className="rounded-md bg-surface-300 p-3 text-body-sm">
          O Publike cria a sala do Google Meet na hora e manda o link para {nome.split(" ")[0]}, com o aviso e o
          lembrete. Quem tem o link entra direto. <strong>Com 3 ou mais pessoas na chamada, ela vai até 60 minutos</strong>
          ; entre duas pessoas, sem esse limite.
        </p>
      )}
      {info.campo && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${base}-local`} className="text-label">
            {info.campo}
          </label>
          <input
            id={`${base}-local`}
            value={local}
            onChange={(e) => setLocal(e.target.value)}
            maxLength={300}
            placeholder={info.exemplo}
            inputMode={formato === "video" ? "url" : undefined}
            aria-invalid={faltaEndereco && formato === "presencial" && !enderecoCompleto(local) ? true : undefined}
            aria-describedby={formato === "presencial" ? `${base}-local-dica` : undefined}
            className={classesEntrada}
          />
          {formato === "presencial" && !enderecoCompleto(local) && (
            <p
              id={`${base}-local-dica`}
              role={faltaEndereco ? "alert" : undefined}
              className={`text-body-sm ${faltaEndereco ? "font-medium text-danger" : "text-ink-muted"}`}
            >
              Coloque a rua e o número: só com o bairro, {nome.split(" ")[0]} não acha o lugar.
            </p>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${base}-obs`} className="text-label">
          Recado <span className="font-normal text-ink-muted">(opcional)</span>
        </label>
        <input
          id={`${base}-obs`}
          value={obs}
          onChange={(e) => setObs(e.target.value)}
          maxLength={500}
          placeholder="Ex.: Traga RG e carteira de trabalho. Procure a Juliana na recepção."
          className={classesEntrada}
        />
      </div>
      <div>
        <Botao type="submit" variante="primario" tamanho="sm" disabled={pendente}>
          <CalendarPlus aria-hidden />
          {pendente
            ? "Enviando…"
            : escolher
              ? "Mandar os horários"
              : atual
                ? "Remarcar entrevista"
                : "Marcar entrevista"}
        </Botao>
      </div>
      {mensagem}
      {regra && (
        <PularRegra
          anuncioId={anuncioId}
          perfilId={perfilId}
          regra={regra}
          aoPular={() => {
            setRegra(null);
            formulario.current?.requestSubmit();
          }}
        />
      )}
    </form>
  );
}

/** A entrevista já marcada: quando, onde, a situação e o que dá para fazer. */
export function EntrevistaMarcada({
  entrevista,
  aoRemarcar,
  agenda = null,
}: {
  entrevista: EntrevistaResumo;
  aoRemarcar: () => void;
  /** para pôr na agenda de quem publicou: a vaga, o candidato e o link de volta */
  agenda?: { vaga: string; candidato: string; url: string } | null;
}) {
  const { rodar, pendente, mensagem } = useAcao();
  const situacao = SITUACOES_ENTREVISTA[entrevista.situacao] ?? SITUACOES_ENTREVISTA.marcada;
  const aberta = ENTREVISTA_ABERTA.includes(entrevista.situacao);
  const escolhendo = entrevista.situacao === "escolher";
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap items-center gap-2 text-label">
        {escolhendo ? "Horários enviados" : dataDaEntrevista(entrevista.quando)}
        <Selo variante={situacao.tom}>{situacao.nome}</Selo>
      </p>
      {escolhendo && entrevista.opcoes?.length ? (
        <ul className="flex flex-col gap-0.5 text-body-sm">
          {entrevista.opcoes.map((o) => (
            <li key={o}>{dataDaEntrevista(o)}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-body-sm text-ink-muted">
        {FORMATOS_ENTREVISTA[entrevista.formato as FormatoEntrevista]?.nome ?? ""}
        {entrevista.local ? `: ${entrevista.local}` : ""}
        {entrevista.obs ? ` · ${entrevista.obs}` : ""}
      </p>
      {aberta && entrevista.formato === "publike" && (
        <Link
          href={`/entrevista/${entrevista.id}`}
          className="inline-flex min-h-10 items-center gap-2 self-start rounded-md bg-cerrado px-3.5 text-label text-on-cerrado hover:brightness-110"
        >
          <Video aria-hidden className="size-[18px]" />
          {escolhendo ? "A sala da entrevista" : "Entrar na entrevista"}
        </Link>
      )}
      {aberta && !escolhendo && agenda && (
        <BotoesAgenda
          evento={eventoDaEntrevista(entrevista, {
            vaga: agenda.vaga,
            candidato: agenda.candidato,
            para: "empresa",
            url: agenda.url,
          })}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {aberta && (
          <>
            <Botao tamanho="sm" onClick={aoRemarcar}>
              {escolhendo ? "Mudar os horários" : "Remarcar"}
            </Botao>
            {!escolhendo && (
              <>
                <Botao
                  tamanho="sm"
                  variante="fantasma"
                  disabled={pendente}
                  onClick={() => rodar(() => mudarEntrevista(entrevista.id, "realizada"))}
                >
                  Foi realizada
                </Botao>
                <Botao
                  tamanho="sm"
                  variante="fantasma"
                  disabled={pendente}
                  onClick={() => rodar(() => mudarEntrevista(entrevista.id, "faltou"))}
                >
                  Não compareceu
                </Botao>
              </>
            )}
            <Botao
              tamanho="sm"
              variante="fantasma"
              disabled={pendente}
              onClick={() => rodar(() => mudarEntrevista(entrevista.id, "cancelada"))}
            >
              Cancelar
            </Botao>
          </>
        )}
        {!aberta && (
          <Botao tamanho="sm" onClick={aoRemarcar}>
            Marcar outra
          </Botao>
        )}
      </div>
      {mensagem}
    </div>
  );
}

/**
 * Mensagem para um ou vários candidatos: escolhe uma pronta ou escreve, vê como fica
 * para o primeiro e manda. Só vai para quem tem match (a conversa abre com o match).
 */
export function CompositorMensagem({
  anuncioId,
  perfis,
  vaga,
  empresa,
  modelos,
  aoTerminar,
}: {
  anuncioId: string;
  perfis: { id: string; nome: string; match: boolean }[];
  vaga: string;
  empresa: string;
  modelos: ModeloMensagem[];
  aoTerminar?: () => void;
}) {
  const base = useId();
  const [modeloId, setModeloId] = useState("");
  const [texto, setTexto] = useState("");
  const [nomeModelo, setNomeModelo] = useState("");
  const [pendente, iniciar] = useTransition();
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const comMatch = perfis.filter((p) => p.match);
  const semMatch = perfis.length - comMatch.length;
  const modelo = modelos.find((m) => m.id === modeloId);
  const exemplo = comMatch[0] ? preencherModelo(texto, { nome: comMatch[0].nome, vaga, empresa }) : "";

  function escolher(id: string) {
    setModeloId(id);
    const m = modelos.find((x) => x.id === id);
    if (m) setTexto(m.texto);
  }

  function mandar() {
    setAviso(null);
    iniciar(async () => {
      const r = await chamarAcao(() =>
        mandarMensagemEmMassa(
          anuncioId,
          comMatch.map((p) => p.id),
          texto,
        ),
      );
      if (!r.ok) setAviso({ ok: false, texto: r.erro });
      else {
        const falhas = r.falhas.length ? ` ${r.falhas.map((f) => `${f.perfil}: ${f.erro}`).join(" ")}` : "";
        setAviso({ ok: r.feitos > 0, texto: (r.mensagem || "Nada enviado.") + falhas });
        if (r.feitos && !r.falhas.length) {
          setTexto("");
          setModeloId("");
          aoTerminar?.();
        }
      }
    });
  }

  function salvarComoPronta() {
    setAviso(null);
    iniciar(async () => {
      const r = await chamarAcao(() => salvarModeloMensagem(nomeModelo, texto));
      setAviso(r.ok ? { ok: true, texto: r.mensagem ?? "Salva." } : { ok: false, texto: r.erro });
      if (r.ok) setNomeModelo("");
    });
  }

  function apagar(id: string) {
    iniciar(async () => {
      const r = await chamarAcao(() => apagarModeloMensagem(id));
      if (r.ok) {
        setModeloId("");
        setTexto("");
      } else setAviso({ ok: false, texto: r.erro });
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {semMatch > 0 && (
        <p className="rounded-md bg-terra-soft px-3 py-2 text-body-sm text-terra-text">
          {semMatch === perfis.length
            ? "Ninguém aqui tem match ainda: a conversa só abre com o match. Mova para Entrevista ou aceite antes."
            : `${semMatch} sem match ${semMatch === 1 ? "fica" : "ficam"} de fora: a conversa só abre com o match.`}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${base}-modelo`} className="text-label">
          Mensagem pronta
        </label>
        <div className="flex gap-2">
          <Seletor
            id={`${base}-modelo`}
            value={modeloId}
            onChange={(e) => escolher(e.target.value)}
            className={classesEntrada}
            envoltorio="min-w-0 flex-1"
          >
            <option value="">Escrever do zero</option>
            {modelos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
                {m.pronto ? "" : " (sua)"}
              </option>
            ))}
          </Seletor>
          {modelo && !modelo.pronto && (
            <button
              type="button"
              onClick={() => apagar(modelo.id)}
              aria-label={`Apagar a mensagem pronta ${modelo.nome}`}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-surface-300 hover:text-danger"
            >
              <Trash aria-hidden className="size-5" />
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${base}-texto`} className="text-label">
          Texto
        </label>
        <textarea
          id={`${base}-texto`}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={5}
          maxLength={1800}
          placeholder="Use {nome}, {vaga} e {empresa}: cada candidato recebe com os dados dele."
          className={`${classesEntrada} resize-y`}
        />
      </div>
      {exemplo.trim() && (
        <p className="rounded-md bg-surface-300 px-3 py-2 text-body-sm">
          <span className="text-ink-muted">Como {comMatch[0].nome.split(" ")[0]} recebe: </span>
          {exemplo}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Botao
          variante="primario"
          tamanho="sm"
          onClick={mandar}
          disabled={pendente || !comMatch.length || texto.trim().length < 5}
        >
          <Send aria-hidden />
          {pendente ? "Enviando…" : comMatch.length > 1 ? `Mandar para ${comMatch.length}` : "Mandar"}
        </Botao>
      </div>
      {texto.trim().length >= 5 && !modelo && (
        <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label htmlFor={`${base}-nome`} className="text-body-sm text-ink-muted">
              Guardar como mensagem pronta
            </label>
            <input
              id={`${base}-nome`}
              value={nomeModelo}
              onChange={(e) => setNomeModelo(e.target.value)}
              maxLength={60}
              placeholder="Nome. Ex.: Convite para o teste prático"
              className={classesEntrada}
            />
          </div>
          <Botao
            tamanho="sm"
            onClick={salvarComoPronta}
            disabled={pendente || nomeModelo.trim().length < 2}
            className="min-h-11"
          >
            Guardar
          </Botao>
        </div>
      )}
      {aviso && (
        <p role="status" className={`text-body-sm ${aviso.ok ? "text-cerrado-text" : "text-danger"}`}>
          {aviso.texto}
        </p>
      )}
    </div>
  );
}
