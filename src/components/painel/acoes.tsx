"use client";

import {
  CircleStop,
  CopyPlus,
  DoorOpen,
  Eye,
  FileText,
  Heart,
  Hourglass,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Trash,
  Undo2,
  UserCheck,
  X,
} from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { excluirAnuncio, marcarVagaPreenchida, mudarStatusAnuncio, renovarAnuncio } from "@/lib/acoes/anuncios";
import { responderCurtida } from "@/lib/acoes/curtidas";
import { quemPodeTerSidoContratado, registrarQuemContratou } from "@/lib/acoes/processo";
import { moverCandidatos } from "@/lib/acoes/recrutamento";
import { MOTIVOS_DO_TIPO, MOTIVOS_ENCERRAMENTO, type MotivoEncerramento } from "@/lib/encerramento";
import { CaminhoDoAceite } from "../caminho-curtida";
import { Botao, BotaoLink } from "../ui/botao";
import { useAcao } from "../ui/usar-acao";

/** Botões de cada anúncio em "Meus anúncios". */
export function AcoesAnuncio({
  id,
  tipo,
  status,
  podeRenovar,
  prazoDias = null,
  preenchida = false,
  compacto = false,
  inicio = null,
  fim = null,
  contratei = null,
  soSituacao = false,
  menu = false,
}: {
  id: string;
  tipo: string;
  status: string;
  podeRenovar: boolean;
  /** o prazo da vaga, em dias (null: sem prazo) */
  prazoDias?: number | null;
  /** a vaga foi marcada como preenchida */
  preenchida?: boolean;
  /**
   * o cartão em Vagas: tudo numa linha só, com o "Ver como o candidato vê". Os botões sem borda viram só o
   * ícone quando a linha não tem espaço (o nome fica no title e no leitor de tela)
   */
  compacto?: boolean;
  /** no começo da linha (o "Abrir a vaga") */
  inicio?: ReactNode;
  /** no fim da linha (o "⋯" do painel simples) */
  fim?: ReactNode;
  /** no lugar do "Vaga preenchida" (o "Contratei" do painel simples); a vaga já preenchida mostra o "Reabrir" */
  contratei?: ReactNode;
  /** só o que muda a situação, sem Editar e Publicar parecida (o painel simples os deixa no "⋯") */
  soSituacao?: boolean;
  /**
   * no menu "⋯" da vaga (as visões de Vagas, 11/11/2026): um embaixo do outro, sem borda, só o que muda a situação
   * (pausar, renovar, preenchida, encerrar, excluir); abrir, editar, publicar parecida e ver ficam no próprio menu
   */
  menu?: boolean;
}) {
  const { rodar, pendente, mensagem } = useAcao();
  const [confirmar, setConfirmar] = useState(false);
  // encerrar tira do ar na hora: pergunta antes (um toque sem querer encerrava a vaga)
  const [confirmarEncerrar, setConfirmarEncerrar] = useState(false);
  // por que encerrou (opcional): ajuda a saber quantas vagas o Publike preencheu
  const [motivo, setMotivo] = useState<MotivoEncerramento | null>(null);
  const [detalhe, setDetalhe] = useState("");
  // "Quem você contratou?" (migração 20270526120000): quem deu match e ainda não está em Contratados, ou "Ninguém daqui"
  const [quem, setQuem] = useState<QuemPode | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [ninguem, setNinguem] = useState(false);
  const [, iniciarCarga] = useTransition();
  const perguntarQuem = tipo === "vaga" && quem && quem.contratados === 0 && quem.candidatos.length > 0;
  const comModeracao = status === "em_analise" || status === "removido";
  const nome = (texto: string) => (compacto ? { "aria-label": texto, title: texto } : {});
  const rotulo = (texto: string) => (compacto ? <span className="hidden @[54rem]/acoes:inline">{texto}</span> : texto);
  const item = menu ? { variante: "fantasma" as const, className: "w-full justify-start" } : {};

  return (
    <div className={`flex flex-col gap-2 ${compacto ? "@container/acoes" : ""}`}>
      <div className={menu ? "flex flex-col gap-0.5" : "flex flex-wrap items-center gap-2"}>
        {!menu && inicio}
        {status === "ativo" && (
          <Botao tamanho="sm" {...item} disabled={pendente} onClick={() => rodar(() => mudarStatusAnuncio(id, "pausado"))}>
            <Pause aria-hidden />
            Pausar
          </Botao>
        )}
        {status === "pausado" && (
          <Botao tamanho="sm" {...item} disabled={pendente} onClick={() => rodar(() => mudarStatusAnuncio(id, "ativo"))}>
            <Play aria-hidden />
            Reativar
          </Botao>
        )}
        {podeRenovar && (
          <Botao tamanho="sm" {...item} disabled={pendente} onClick={() => rodar(() => renovarAnuncio(id))}>
            <RefreshCw aria-hidden />
            Renovar por {tipo === "servico" ? 90 : (prazoDias ?? 30)} dias
          </Botao>
        )}
        {tipo === "vaga" &&
          (status === "ativo" || status === "pausado") &&
          (contratei && !preenchida ? contratei : <BotaoVagaPreenchida id={id} preenchida={preenchida} menu={menu} />)}
        {(status === "ativo" || status === "pausado") &&
          (confirmarEncerrar ? (
            <div className="flex w-full flex-col gap-2 rounded-md bg-surface-300 px-3 py-2 text-body-sm">
              <p>
                {tipo === "servico"
                  ? "Encerrar o serviço? Ele sai do ar e para de receber pedidos."
                  : "Encerrar a vaga? Ela sai do ar e para de receber candidatos."}{" "}
                Para voltar ao ar, use Renovar.
              </p>
              {perguntarQuem && (
                <QuemVoceContratou
                  id={id}
                  candidatos={quem.candidatos}
                  marcados={marcados}
                  ninguem={ninguem}
                  onMarcar={(l) => {
                    setMarcados(l);
                    setNinguem(false);
                    if (l.length && !motivo) setMotivo("contratei_publike");
                  }}
                  onNinguem={() => {
                    setMarcados([]);
                    setNinguem(true);
                    if (motivo === "contratei_publike") setMotivo(null);
                  }}
                />
              )}
              <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1 text-label">
                  Por que está encerrando? <span className="font-normal text-ink-muted">(opcional)</span>
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {MOTIVOS_DO_TIPO[tipo === "servico" ? "servico" : "vaga"].map((m) => (
                    <label
                      key={m}
                      className="cursor-pointer rounded-pill border border-line-strong bg-surface-200 px-3 py-1.5 has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
                    >
                      <input
                        type="radio"
                        name={`motivo-${id}`}
                        value={m}
                        checked={motivo === m}
                        onChange={() => setMotivo(m)}
                        className="sr-only"
                      />
                      {MOTIVOS_ENCERRAMENTO[m]}
                    </label>
                  ))}
                </div>
                {motivo === "outro" && (
                  <input
                    aria-label="Conte o motivo"
                    placeholder="Conte o motivo (opcional)"
                    value={detalhe}
                    onChange={(e) => setDetalhe(e.target.value)}
                    maxLength={200}
                    className="mt-1 min-h-10 w-full rounded-md border border-line-strong bg-surface-200 px-3 text-body-sm"
                  />
                )}
              </fieldset>
              <div className="flex flex-wrap items-center gap-2">
                <Botao
                  tamanho="sm"
                  disabled={pendente}
                  onClick={() =>
                    rodar(
                      async () => {
                        if (marcados.length) {
                          const r = await moverCandidatos(id, marcados, "contratado");
                          if (!r.ok) return r;
                          if (r.falhas.length)
                            return {
                              ok: false as const,
                              erro: `${r.falhas.map((f) => `${f.perfil}: ${f.erro}`).join(" ")} Desmarque ou resolva na ficha.`,
                            };
                        }
                        const r = await mudarStatusAnuncio(id, "encerrado", motivo ? { motivo, detalhe } : null);
                        // "Contratei por outro lugar" sem ninguém tocado também é "Ninguém daqui"
                        if (r.ok && perguntarQuem)
                          await registrarQuemContratou(
                            id,
                            marcados,
                            ninguem || (!marcados.length && motivo === "contratei_fora"),
                            "encerrar",
                          ).catch(() => undefined);
                        return r;
                      },
                      () => setConfirmarEncerrar(false),
                    )
                  }
                >
                  Sim, encerrar
                </Botao>
                <Botao
                  tamanho="sm"
                  variante="fantasma"
                  onClick={() => {
                    setConfirmarEncerrar(false);
                    setMotivo(null);
                    setDetalhe("");
                    setMarcados([]);
                    setNinguem(false);
                  }}
                >
                  Cancelar
                </Botao>
              </div>
            </div>
          ) : (
            <Botao
              tamanho="sm"
              variante="fantasma"
              disabled={pendente}
              onClick={() => {
                setConfirmarEncerrar(true);
                if (tipo === "vaga")
                  iniciarCarga(async () => setQuem(await quemPodeTerSidoContratado(id).catch(() => null)));
              }}
              {...nome("Encerrar")}
              {...item}
            >
              <CircleStop aria-hidden />
              {rotulo("Encerrar")}
            </Botao>
          ))}
        {!comModeracao && !menu && !soSituacao && (
          <BotaoLink
            tamanho="sm"
            variante="fantasma"
            href={tipo === "servico" ? "/painel/servicos" : `/painel/anuncio/${id}/editar`}
            {...nome("Editar")}
          >
            <Pencil aria-hidden />
            {rotulo("Editar")}
          </BotaoLink>
        )}
        {!comModeracao && !menu && !soSituacao && tipo === "vaga" && (
          <BotaoLink tamanho="sm" variante="fantasma" href={`/publicar?copiar=${id}`} {...nome("Publicar parecida")}>
            <CopyPlus aria-hidden />
            {rotulo("Publicar parecida")}
          </BotaoLink>
        )}
        {compacto && (
          <BotaoLink tamanho="sm" variante="fantasma" href={`/anuncio/${id}`} {...nome("Ver como o candidato vê")}>
            <Eye aria-hidden />
            {rotulo("Ver como o candidato vê")}
          </BotaoLink>
        )}
        {comModeracao ? null : confirmar ? (
          <span className="flex flex-wrap items-center gap-2 text-body-sm">
            Excluir de vez, com as curtidas?
            <Botao tamanho="sm" variante="perigo" disabled={pendente} onClick={() => rodar(() => excluirAnuncio(id))}>
              Sim, excluir
            </Botao>
            <Botao tamanho="sm" variante="fantasma" onClick={() => setConfirmar(false)}>
              Cancelar
            </Botao>
          </span>
        ) : (
          <Botao
            tamanho="sm"
            variante="fantasma"
            onClick={() => setConfirmar(true)}
            {...nome("Excluir")}
            {...(menu ? { className: "w-full justify-start text-danger" } : {})}
          >
            <Trash aria-hidden />
            {rotulo("Excluir")}
          </Botao>
        )}
        {!menu && fim}
      </div>
      {mensagem}
    </div>
  );
}

/**
 * Marcar a vaga como preenchida (pergunta antes: quem curtiu recebe o aviso) ou reabrir. A vaga continua no site com
 * a marcação "Vaga preenchida". Sem ninguém em Contratados, pergunta quem foi contratado (opcional): o funil dos
 * Resultados conta certo (claude/plano-etapas-obrigatorias-e-configuracoes.md).
 */
export function BotaoVagaPreenchida({ id, preenchida, menu = false }: { id: string; preenchida: boolean; menu?: boolean }) {
  const item = menu ? { className: "w-full justify-start" } : {};
  const { rodar, pendente, mensagem } = useAcao();
  const [confirmar, setConfirmar] = useState(false);
  const [quem, setQuem] = useState<QuemPode | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [ninguem, setNinguem] = useState(false);
  const [carregando, iniciarCarga] = useTransition();
  if (preenchida) {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <Botao
          tamanho="sm"
          variante="fantasma"
          disabled={pendente}
          onClick={() => rodar(() => marcarVagaPreenchida(id, false))}
          {...item}
        >
          <DoorOpen aria-hidden />
          Reabrir a vaga
        </Botao>
        {mensagem}
      </span>
    );
  }
  const perguntar = quem && quem.contratados === 0 && quem.candidatos.length > 0;
  return confirmar ? (
    <span className="flex flex-col gap-2 rounded-md bg-surface-300 px-3 py-2 text-body-sm">
      {perguntar && (
        <QuemVoceContratou
          id={id}
          candidatos={quem.candidatos}
          marcados={marcados}
          ninguem={ninguem}
          onMarcar={(l) => {
            setMarcados(l);
            setNinguem(false);
          }}
          onNinguem={() => {
            setMarcados([]);
            setNinguem(true);
          }}
        />
      )}
      <span>
        Quem curtiu e ainda espera recebe o aviso de que a vaga foi preenchida. A vaga continua no site, com a marcação.
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <Botao
          tamanho="sm"
          variante="sucesso"
          disabled={pendente || carregando}
          onClick={() =>
            rodar(
              async () => {
                if (marcados.length) {
                  const r = await moverCandidatos(id, marcados, "contratado");
                  if (!r.ok) return r;
                  if (r.falhas.length)
                    return {
                      ok: false as const,
                      erro: `${r.falhas.map((f) => `${f.perfil}: ${f.erro}`).join(" ")} Desmarque ou resolva na ficha.`,
                    };
                }
                const r = await marcarVagaPreenchida(id, true);
                if (r.ok && perguntar)
                  await registrarQuemContratou(id, marcados, ninguem, "preenchida").catch(() => undefined);
                return r;
              },
              (r) => r.ok && setConfirmar(false),
            )
          }
        >
          Sim, foi preenchida
        </Botao>
        <Botao tamanho="sm" variante="fantasma" onClick={() => setConfirmar(false)}>
          Cancelar
        </Botao>
      </span>
      {mensagem}
    </span>
  ) : (
    <span className="flex flex-wrap items-center gap-2">
      <Botao
        tamanho="sm"
        disabled={pendente}
        {...(menu ? { variante: "fantasma" as const, ...item } : {})}
        onClick={() => {
          setConfirmar(true);
          iniciarCarga(async () => setQuem(await quemPodeTerSidoContratado(id).catch(() => null)));
        }}
      >
        <UserCheck aria-hidden />
        Vaga preenchida
      </Botao>
      {mensagem}
    </span>
  );
}

/**
 * Aceitar (dar match; na vaga, o mesmo que curtir de volta), dispensar ou desfazer. No serviço: aceitar ou recusar o pedido.
 * Na vaga que pede currículo, aceitar quem ainda não mandou abre a conversa na hora (migração 20271212120000). Quem
 * demonstrou interesse sem currículo (`interesse`) não espera resposta: dá para chamar, sem o "Dispensar".
 */
export function AcoesInteressado({
  anuncioId,
  perfilId,
  status,
  servico = false,
  semCurriculo = null,
  aceita = false,
  interesse = false,
  compacto = false,
}: {
  anuncioId: string;
  perfilId: string;
  status: string;
  servico?: boolean;
  /** vaga pede currículo e a pessoa ainda não mandou: o primeiro nome dela */
  semCurriculo?: string | null;
  /** você já aceitou e a pessoa recebeu o pedido do currículo */
  aceita?: boolean;
  /** demonstrou interesse sem currículo: ainda não é candidatura */
  interesse?: boolean;
  /** numa linha (tela Candidatos): o aceite que espera o currículo sem o caminho em passos */
  compacto?: boolean;
}) {
  const { rodar, pendente, mensagem } = useAcao();
  const esperando = aceita && semCurriculo !== null && status === "pendente";

  // aceito, esperando o currículo: agora é com a pessoa
  if (esperando && compacto) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="flex items-center gap-2 text-body-sm">
            <Hourglass aria-hidden className="size-4 shrink-0 text-terra-text" />
            Aceito. Quando {semCurriculo} mandar o currículo, dá match.
          </p>
          <Botao
            variante="fantasma"
            tamanho="sm"
            disabled={pendente}
            onClick={() => rodar(() => responderCurtida(anuncioId, perfilId, "pendente"))}
          >
            <Undo2 aria-hidden />
            Desfazer o aceite
          </Botao>
        </div>
        {mensagem}
      </div>
    );
  }
  if (esperando) {
    return (
      <div className="flex flex-col gap-3 rounded-md border border-line bg-surface-100 p-3">
        <p className="flex items-center gap-2 text-label">
          <Hourglass aria-hidden className="size-[18px] shrink-0 text-terra-text" />
          Aceito: esperando o currículo
        </p>
        <CaminhoDoAceite nome={semCurriculo} aceita />
        <p className="text-body-sm text-ink-muted">
          Quando {semCurriculo} mandar, dá match: o contato aparece aqui e você recebe um aviso.
        </p>
        <div>
          <Botao
            variante="fantasma"
            tamanho="sm"
            disabled={pendente}
            onClick={() => rodar(() => responderCurtida(anuncioId, perfilId, "pendente"))}
          >
            <Undo2 aria-hidden />
            Desfazer o aceite
          </Botao>
        </div>
        {mensagem}
      </div>
    );
  }

  const botaoAceitar = (texto: string) => (
    <button
      type="button"
      disabled={pendente}
      onClick={() => rodar(() => responderCurtida(anuncioId, perfilId, "match"))}
      className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-line-strong bg-surface-200 px-4 text-label text-ink transition-colors hover:bg-like-soft hover:text-like-text disabled:opacity-60"
    >
      <Heart aria-hidden className="size-[18px] text-like" />
      {texto}
    </button>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {status === "pendente" && interesse && botaoAceitar("Chamar")}
        {status === "pendente" && !interesse && (
          <>
            {botaoAceitar("Aceitar")}
            <Botao
              variante="fantasma"
              tamanho="sm"
              disabled={pendente}
              onClick={() => rodar(() => responderCurtida(anuncioId, perfilId, "dispensada"))}
            >
              <X aria-hidden />
              {servico ? "Recusar" : "Dispensar"}
            </Botao>
          </>
        )}
        {status === "desfeito" && botaoAceitar("Dar match de novo")}
        {status === "dispensada" && (
          <Botao
            variante="fantasma"
            tamanho="sm"
            disabled={pendente}
            onClick={() => rodar(() => responderCurtida(anuncioId, perfilId, "pendente"))}
          >
            <Undo2 aria-hidden />
            Desfazer
          </Botao>
        )}
      </div>
      {semCurriculo !== null && (status === "pendente" || status === "desfeito") && (
        <p className="flex items-start gap-2 text-body-sm text-ink-muted">
          <FileText aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            {interesse && status === "pendente" ? (
              <>
                {semCurriculo} demonstrou interesse, mas ainda não tem currículo: não é candidatura e não precisa de
                resposta. Chamando, o contato fica liberado para os dois.
              </>
            ) : (
              <>
                Esta vaga pede currículo e {semCurriculo} ainda não mandou. Aceitando, o contato fica liberado na hora.
              </>
            )}
          </span>
        </p>
      )}
      {mensagem}
    </div>
  );
}

type QuemPode = { contratados: number; candidatos: { id: string; nome: string }[] };

/**
 * "Quem você contratou?" (migração 20270526120000): os nomes para tocar (mais de um vale) e "Ninguém daqui". Opcional:
 * sem tocar em nada, a vaga encerra do mesmo jeito.
 */
export function QuemVoceContratou({
  id,
  candidatos,
  marcados,
  ninguem,
  onMarcar,
  onNinguem,
}: {
  id: string;
  candidatos: { id: string; nome: string }[];
  marcados: string[];
  ninguem: boolean;
  onMarcar: (l: string[]) => void;
  onNinguem: () => void;
}) {
  const chip =
    "inline-flex min-h-10 cursor-pointer items-center rounded-pill border border-line-strong bg-surface-200 px-3 py-1.5 has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus";
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-label">
        Quem você contratou? <span className="font-normal text-ink-muted">(opcional)</span>
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {candidatos.map((c) => (
          <label key={c.id} className={chip}>
            <input
              type="checkbox"
              name={`contratado-${id}`}
              checked={marcados.includes(c.id)}
              onChange={(e) => onMarcar(e.target.checked ? [...marcados, c.id] : marcados.filter((x) => x !== c.id))}
              className="sr-only"
            />
            {c.nome}
          </label>
        ))}
        <label className={chip}>
          <input type="checkbox" checked={ninguem} onChange={() => (ninguem ? onMarcar([]) : onNinguem())} className="sr-only" />
          Ninguém daqui
        </label>
      </div>
      {marcados.length > 0 && (
        <span className="text-body-sm text-ink-muted">
          {marcados.length === 1 ? "A pessoa vai" : "As pessoas vão"} para Contratado no quadro da vaga.
        </span>
      )}
    </fieldset>
  );
}
