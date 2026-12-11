"use client";

import { CalendarPlus, Check, MessageCircle, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { TextoDoErro } from "@/components/ui/texto-do-erro";
import { classesBotao, classesChip } from "@/components/ui/botao";
import { chamarAcao } from "@/lib/acao-segura";
import { marcarVagaPreenchida } from "@/lib/acoes/anuncios";
import { responderCurtida } from "@/lib/acoes/curtidas";
import { chamarNoWhatsapp } from "@/lib/acoes/painel-simples";
import { marcarEntrevista, moverCandidatos, type ResultadoEmMassa } from "@/lib/acoes/recrutamento";
import { marcaDeContato, registrarContato } from "@/lib/contato-candidato";
import { COOKIE_AVISO_SIMPLES } from "@/lib/painel-simples";
import { MOTIVOS_SAIDA } from "@/lib/processo";

// O painel simples (claude/plano-painel-simples-e-completo.md): os botões de cada pessoa e o aviso de baixo, com o
// Desfazer. Quem foi chamado, dispensado ou contratado some da lista na hora; o servidor manda a lista nova logo depois
// (as ações chamam refresh), e a pessoa aparece no lugar novo. O aviso de baixo fica no provedor, que não sai da tela
// quando a lista muda.

type AcaoDoAviso = { rotulo: string; fazer: () => Promise<unknown> | void; principal?: boolean };
type Aviso = {
  id: number;
  texto: string;
  /** os botões do aviso (Desfazer, "Fechar a vaga") */
  acoes?: AcaoDoAviso[];
  /** o WhatsApp que não abriu sozinho (o navegador bloqueou a janela), ou a conversa no Publike */
  link?: { href: string; rotulo: string; externo?: boolean; contato?: { anuncio: string; perfil: string } };
  /** uma pergunta: fica até a resposta */
  fica?: boolean;
  erro?: boolean;
};

type Api = {
  escondido: (chave: string) => boolean;
  esconder: (chave: string) => void;
  mostrar: (chave: string) => void;
  avisar: (a: Omit<Aviso, "id">) => void;
};

const Contexto = createContext<Api | null>(null);

/** O que não deu certo ao mover alguém (a ação inteira ou a pessoa), em uma forma só. */
function primeiraFalha(
  r: ResultadoEmMassa | { ok: false; erro: string },
): { erro: string; ir?: string; precisaMotivo?: boolean } | null {
  if (!r.ok) return { erro: r.erro, ir: "ir" in r ? r.ir : undefined };
  const f = r.falhas[0];
  return f ? { erro: f.erro, precisaMotivo: f.precisaMotivo } : null;
}

function useSimples() {
  const api = useContext(Contexto);
  if (!api) throw new Error("ProvedorDoSimples faltando");
  return api;
}

export function ProvedorDoSimples({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [escondidos, setEscondidos] = useState<ReadonlySet<string>>(() => new Set());
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [fazendo, iniciar] = useTransition();
  const ultimo = useRef(0);
  const api = useMemo<Api>(
    () => ({
      escondido: (chave) => escondidos.has(chave),
      esconder: (chave) => setEscondidos((s) => new Set(s).add(chave)),
      mostrar: (chave) =>
        setEscondidos((s) => {
          if (!s.has(chave)) return s;
          const n = new Set(s);
          n.delete(chave);
          return n;
        }),
      avisar: (a) => setAviso({ ...a, id: ++ultimo.current }),
    }),
    [escondidos],
  );

  // o aviso some sozinho (a pergunta fica até a resposta)
  useEffect(() => {
    if (!aviso || aviso.fica) return;
    const id = aviso.id;
    const t = window.setTimeout(() => setAviso((a) => (a?.id === id ? null : a)), 10_000);
    return () => window.clearTimeout(t);
  }, [aviso]);

  return (
    <Contexto.Provider value={api}>
      {children}
      {aviso && (
        <div
          role={aviso.erro ? "alert" : "status"}
          data-aviso-simples
          className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[46] flex flex-col gap-2 rounded-lg border border-line-strong bg-surface-200 py-3 pr-12 pl-4 shadow-raised md:inset-x-auto md:bottom-6 md:left-1/2 md:w-[30rem] md:-translate-x-1/2 print:hidden"
        >
          <p className={`text-body-sm ${aviso.erro ? "text-danger" : "text-ink"}`}>
            <TextoDoErro texto={aviso.texto} />
          </p>
          {(aviso.acoes?.length || aviso.link) && (
            <div className="flex flex-wrap items-center gap-2">
              {aviso.link && (
                <a
                  href={aviso.link.href}
                  {...(aviso.link.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  {...(aviso.link.contato
                    ? marcaDeContato(aviso.link.contato.anuncio, aviso.link.contato.perfil, "whatsapp")
                    : {})}
                  onClick={() => {
                    setAviso(null);
                    // o toque no WhatsApp é anotado pelo ouvinte do painel: a lista atualiza depois
                    if (aviso.link?.contato) window.setTimeout(() => router.refresh(), 1500);
                  }}
                  className={classesBotao("sucesso", "sm")}
                >
                  {aviso.link.externo && <MessageCircle aria-hidden />}
                  {aviso.link.rotulo}
                </a>
              )}
              {aviso.acoes?.map((a) => (
                <button
                  key={a.rotulo}
                  type="button"
                  disabled={fazendo}
                  onClick={() =>
                    iniciar(async () => {
                      await a.fazer();
                      setAviso((x) => (x?.id === aviso.id ? null : x));
                    })
                  }
                  className={classesBotao(a.principal ? "sucesso" : "secundario", "sm")}
                >
                  {a.rotulo === "Desfazer" && <Undo2 aria-hidden />}
                  {a.rotulo}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => setAviso(null)}
            aria-label="Fechar o aviso"
            className="absolute top-1.5 right-1.5 inline-flex size-10 items-center justify-center rounded-pill text-ink-muted hover:bg-surface-300 hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      )}
    </Contexto.Provider>
  );
}

/**
 * Uma pessoa numa lista do simples. Some na hora quando sai da lista (chamada, dispensada, contratada); fica montada
 * (escondida), para a resposta do servidor ainda poder mostrar de volta com o motivo que a conta pede. `destaque`: veio
 * por um link (o aviso de candidato novo, `?c=`): rola até ela e marca.
 */
export function PessoaNaLista({
  chave,
  destaque = false,
  className = "",
  children,
}: {
  chave: string;
  destaque?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { escondido } = useSimples();
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (destaque) ref.current?.scrollIntoView({ block: "center" });
  }, [destaque]);
  return (
    <li
      ref={ref}
      hidden={escondido(chave)}
      data-pessoa={chave}
      className={`${className} ${destaque ? "ring-2 ring-ink ring-offset-2 ring-offset-surface-100" : ""}`}
    >
      {children}
    </li>
  );
}

/** O motivo de quem sai, quando a conta pede (Configurações › Processo). */
function EscolherMotivo({ aoEscolher, aoCancelar }: { aoEscolher: (m: string) => void; aoCancelar: () => void }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2 rounded-md bg-surface-300 p-3">
      <p id={id} className="text-body-sm font-semibold">
        Sua conta pede o motivo. Por que não segue?
      </p>
      <div className="flex flex-wrap gap-1.5">
        {MOTIVOS_SAIDA.map((m) => (
          <button
            key={m.valor}
            type="button"
            onClick={() => aoEscolher(m.valor)}
            className="min-h-10 rounded-pill border border-line-strong bg-surface-200 px-3 text-body-sm font-semibold hover:bg-surface-100"
          >
            {m.nome}
          </button>
        ))}
        <button
          type="button"
          onClick={aoCancelar}
          className="min-h-10 px-2 text-body-sm text-ink-muted underline underline-offset-2"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

/**
 * Quem espera você: "Chamar no WhatsApp" (aceita e abre o WhatsApp com a mensagem pronta), "Não serve" (dispensa; a
 * pessoa recebe a resposta educada de sempre; dá para desfazer) e, para quem você aceitou e ainda não procurou,
 * "Não seguiu". `ver`: o "Ver currículo" (a janela vem pronta do servidor).
 */
export function AcoesDaEspera({
  chave,
  anuncioId,
  perfilId,
  primeiro,
  jeito,
  etapa,
  ver,
}: {
  chave: string;
  anuncioId: string;
  perfilId: string;
  primeiro: string;
  /** resposta: ainda não respondeu; retorno: aceitou e não procurou; interesse: sem currículo, não espera resposta */
  jeito: "resposta" | "retorno" | "interesse";
  /** a etapa de agora (o Desfazer do "Não seguiu" volta para ela) */
  etapa: string;
  ver?: ReactNode;
}) {
  const simples = useSimples();
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [motivo, setMotivo] = useState(false);

  function chamar() {
    setErro(null);
    iniciar(async () => {
      const r = await chamarAcao(() => chamarNoWhatsapp(anuncioId, perfilId));
      if (!r.ok) {
        if ("ir" in r && r.ir) router.push(r.ir);
        setErro(r.erro);
        return;
      }
      simples.esconder(chave);
      if (!r.whatsapp) {
        simples.avisar({
          texto: `Você chamou ${r.primeiro}, que não tem WhatsApp no cadastro. Mande uma mensagem pelo Publike.`,
          link: { href: r.conversa, rotulo: "Mandar mensagem" },
          fica: true,
        });
        return;
      }
      // o navegador pode bloquear a janela aberta depois da espera (no iPhone, quase sempre): aí, o botão no aviso
      const janela = window.open(r.whatsapp, "_blank");
      if (janela) {
        janela.opener = null;
        simples.avisar({ texto: `Você chamou ${r.primeiro}. A mensagem pronta abriu no WhatsApp.` });
        // o toque no WhatsApp conta como retorno: anotado, a lista nova já mostra a pessoa em "Você já chamou"
        await registrarContato(anuncioId, perfilId, "whatsapp");
        router.refresh();
      } else {
        simples.avisar({
          texto: `Você chamou ${r.primeiro}. Agora é só mandar a mensagem pronta:`,
          link: { href: r.whatsapp, rotulo: "Abrir o WhatsApp", externo: true, contato: { anuncio: anuncioId, perfil: perfilId } },
          fica: true,
        });
      }
    });
  }

  function naoServe() {
    setErro(null);
    simples.esconder(chave);
    iniciar(async () => {
      const r = await chamarAcao(() => responderCurtida(anuncioId, perfilId, "dispensada"));
      if (!r.ok) {
        simples.mostrar(chave);
        if ("precisaMotivo" in r && r.precisaMotivo) return setMotivo(true);
        return setErro(r.erro);
      }
      avisarDispensa();
    });
  }

  function dispensarCom(m: string) {
    setMotivo(false);
    setErro(null);
    simples.esconder(chave);
    iniciar(async () => {
      const falha =
        jeito === "retorno"
          ? primeiraFalha(await chamarAcao(() => moverCandidatos(anuncioId, [perfilId], "nao_seguiu", { motivo: m })))
          : await chamarAcao(() => responderCurtida(anuncioId, perfilId, "dispensada", m)).then((r) =>
              r.ok ? null : { erro: r.erro },
            );
      if (falha) {
        simples.mostrar(chave);
        return setErro(falha.erro);
      }
      if (jeito === "retorno") avisarNaoSeguiu();
      else avisarDispensa();
    });
  }

  function naoSeguiu() {
    setErro(null);
    simples.esconder(chave);
    iniciar(async () => {
      const falha = primeiraFalha(await chamarAcao(() => moverCandidatos(anuncioId, [perfilId], "nao_seguiu")));
      if (falha) {
        simples.mostrar(chave);
        if (falha.precisaMotivo) return setMotivo(true);
        return setErro(falha.erro);
      }
      avisarNaoSeguiu();
    });
  }

  function avisarDispensa() {
    simples.avisar({
      texto: `${primeiro} não serve para esta vaga. O Publike manda uma resposta educada, sem você escrever nada.`,
      acoes: [
        {
          rotulo: "Desfazer",
          fazer: async () => {
            const r = await chamarAcao(() => responderCurtida(anuncioId, perfilId, "pendente"));
            if (r.ok) simples.mostrar(chave);
            else simples.avisar({ texto: `Não deu para desfazer. ${r.erro}`, erro: true });
          },
        },
      ],
    });
  }

  function avisarNaoSeguiu() {
    simples.avisar({
      texto: `${primeiro} foi para “Não serviram”.`,
      acoes: [
        {
          rotulo: "Desfazer",
          fazer: async () => {
            const f = primeiraFalha(
              await chamarAcao(() => moverCandidatos(anuncioId, [perfilId], etapa, { semMensagem: true })),
            );
            if (!f) simples.mostrar(chave);
            else simples.avisar({ texto: `Não deu para desfazer. ${f.erro}`, erro: true });
          },
        },
      ],
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={chamar} disabled={pendente} className={classesBotao("sucesso", "md")}>
          <MessageCircle aria-hidden />
          {pendente ? "Chamando…" : "Chamar no WhatsApp"}
        </button>
        {ver}
        {jeito === "resposta" && (
          <button type="button" onClick={naoServe} disabled={pendente} className={classesBotao("fantasma", "md")}>
            Não serve
          </button>
        )}
        {jeito === "retorno" && (
          <button type="button" onClick={naoSeguiu} disabled={pendente} className={classesBotao("fantasma", "md")}>
            Não seguiu
          </button>
        )}
      </div>
      {motivo && <EscolherMotivo aoEscolher={dispensarCom} aoCancelar={() => setMotivo(false)} />}
      {erro && (
        <p role="alert" className="text-body-sm text-danger">
          <TextoDoErro texto={erro} />
        </p>
      )}
    </div>
  );
}

/** O dia e a hora para o campo (no horário de Brasília): amanhã às 9h, para começar. */
function amanhaAsNove() {
  const d = new Date(Date.now() + 24 * 3600e3 - 3 * 3600e3);
  return `${d.toISOString().slice(0, 10)}T09:00`;
}

/** Agora, para o mínimo do campo (no horário de Brasília). */
function agoraEmBrasilia() {
  return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 16);
}

const COMO = [
  { valor: "presencial", nome: "Presencial" },
  { valor: "telefone", nome: "Por telefone" },
  { valor: "video", nome: "Por vídeo" },
] as const;

/**
 * Quem você já chamou: "Contratei" (com as vagas completas, pergunta se fecha a vaga), "Não deu certo" e "Marcar
 * entrevista" (o dia, a hora e como; a pessoa recebe o aviso). Tudo com Desfazer, menos a entrevista, que se muda no
 * completo.
 */
export function AcoesDoChamado({
  chave,
  anuncioId,
  perfilId,
  primeiro,
  etapa,
  endereco,
  comEntrevista,
  podeContratar,
  completaAoContratar,
  vaga,
  contato,
}: {
  chave: string;
  anuncioId: string;
  perfilId: string;
  primeiro: string;
  etapa: string;
  /** o endereço da vaga (o presencial vem preenchido) */
  endereco: string;
  comEntrevista: boolean;
  /** a pessoa ainda não mandou o currículo que a vaga pede (sem match): só "Não deu certo" */
  podeContratar: boolean;
  /** contratar esta pessoa completa as vagas (e a vaga está no ar): pergunta se fecha */
  completaAoContratar: boolean;
  vaga: string;
  /** o WhatsApp (ou a mensagem) e o currículo, na mesma linha das ações, à direita */
  contato?: ReactNode;
}) {
  const simples = useSimples();
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [motivo, setMotivo] = useState(false);
  const [entrevista, setEntrevista] = useState(false);
  const [quando, setQuando] = useState("");
  const [como, setComo] = useState<(typeof COMO)[number]["valor"]>("presencial");
  const [local, setLocal] = useState(endereco);
  const idForm = useId();

  function contratei() {
    setErro(null);
    simples.esconder(chave);
    iniciar(async () => {
      const falha = primeiraFalha(await chamarAcao(() => moverCandidatos(anuncioId, [perfilId], "contratado")));
      if (falha) {
        simples.mostrar(chave);
        if (falha.ir) router.push(falha.ir);
        return setErro(falha.erro);
      }
      const desfazer: AcaoDoAviso = {
        rotulo: "Desfazer",
        fazer: async () => {
          const d = primeiraFalha(
            await chamarAcao(() => moverCandidatos(anuncioId, [perfilId], etapa, { semMensagem: true })),
          );
          if (!d) simples.mostrar(chave);
          else simples.avisar({ texto: `Não deu para desfazer. ${d.erro}`, erro: true });
        },
      };
      if (!completaAoContratar) {
        simples.avisar({ texto: `${primeiro} foi para “Contratados”. Parabéns pela contratação!`, acoes: [desfazer] });
        return;
      }
      simples.avisar({
        texto: `${primeiro} foi para “Contratados”, e a vaga de ${vaga} ficou completa. Fechar a vaga? Quem ainda espera recebe o aviso de que ela foi preenchida.`,
        fica: true,
        acoes: [
          {
            rotulo: "Fechar a vaga",
            principal: true,
            fazer: async () => {
              const f = await chamarAcao(() => marcarVagaPreenchida(anuncioId, true));
              simples.avisar(f.ok ? { texto: f.mensagem ?? "Vaga fechada." } : { texto: f.erro, erro: true });
            },
          },
          { rotulo: "Deixar no ar", fazer: () => undefined },
          desfazer,
        ],
      });
    });
  }

  function naoDeuCerto(m?: string) {
    setErro(null);
    setMotivo(false);
    simples.esconder(chave);
    iniciar(async () => {
      const falha = primeiraFalha(
        await chamarAcao(() =>
          moverCandidatos(anuncioId, [perfilId], "nao_seguiu", m === undefined ? {} : { motivo: m }),
        ),
      );
      if (falha) {
        simples.mostrar(chave);
        if (falha.precisaMotivo) return setMotivo(true);
        return setErro(falha.erro);
      }
      simples.avisar({
        texto: `${primeiro} foi para “Não serviram”.`,
        acoes: [
          {
            rotulo: "Desfazer",
            fazer: async () => {
              const d = primeiraFalha(
                await chamarAcao(() => moverCandidatos(anuncioId, [perfilId], etapa, { semMensagem: true })),
              );
              if (!d) simples.mostrar(chave);
              else simples.avisar({ texto: `Não deu para desfazer. ${d.erro}`, erro: true });
            },
          },
        ],
      });
    });
  }

  function marcar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    iniciar(async () => {
      const r = await chamarAcao(() =>
        marcarEntrevista({ anuncioId, perfilId, quando, formato: como, local, obs: "", duracao: 30 }),
      );
      if (!r.ok) return setErro(r.erro);
      setEntrevista(false);
      simples.avisar({ texto: `Entrevista marcada. ${primeiro} recebeu o aviso com o dia, a hora e o lugar.` });
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {/* numa linha só quando cabe: "Como foi?" com Contratei e Não deu certo; depois, leves, em pílulas, falar,
          currículo e entrevista. Sem espaço (o celular), as pílulas descem para a linha de baixo */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-full text-body-sm text-ink-muted sm:w-auto">Como foi com {primeiro}?</span>
          {podeContratar && (
            <button
              type="button"
              onClick={contratei}
              disabled={pendente}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-cerrado/40 bg-cerrado/10 px-4 text-label font-semibold text-cerrado-text transition-colors hover:bg-cerrado/20 disabled:opacity-60 [&_svg]:size-[18px]"
            >
              <Check aria-hidden />
              Contratei
            </button>
          )}
          <button
            type="button"
            onClick={() => naoDeuCerto()}
            disabled={pendente}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-line-strong bg-surface-200 px-4 text-label font-semibold text-ink transition-colors hover:bg-surface-300 disabled:opacity-60 [&_svg]:size-[18px]"
          >
            <X aria-hidden />
            Não deu certo
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {contato}
          {podeContratar && !comEntrevista && (
            <button
              type="button"
              aria-expanded={entrevista}
              aria-controls={idForm}
              onClick={() => {
                // o dia começa amanhã às 9h (lido só no toque: o relógio não entra na página do servidor)
                if (!quando) setQuando(amanhaAsNove());
                setEntrevista((v) => !v);
              }}
              disabled={pendente}
              aria-label="Marcar entrevista"
              className={classesChip}
            >
              <CalendarPlus aria-hidden />
              Entrevista
            </button>
          )}
        </div>
      </div>
      {entrevista && (
        <form id={idForm} onSubmit={marcar} className="flex flex-col gap-3 rounded-md bg-surface-300 p-3">
          <label className="flex flex-col gap-1 text-body-sm font-semibold">
            Dia e hora
            <input
              type="datetime-local"
              required
              value={quando}
              min={agoraEmBrasilia()}
              onChange={(e) => setQuando(e.target.value)}
              className="min-h-11 rounded-md border border-line-strong bg-surface-200 px-3 font-normal"
            />
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-body-sm font-semibold">Como</legend>
            <div className="flex flex-wrap gap-1.5">
              {COMO.map((c) => (
                <label
                  key={c.valor}
                  className={`inline-flex min-h-10 cursor-pointer items-center rounded-pill border px-3 text-body-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink ${
                    como === c.valor ? "border-ink bg-ink text-surface-100" : "border-line-strong bg-surface-200"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${idForm}-como`}
                    value={c.valor}
                    checked={como === c.valor}
                    onChange={() => setComo(c.valor)}
                    className="sr-only"
                  />
                  {c.nome}
                </label>
              ))}
            </div>
          </fieldset>
          {como !== "telefone" && (
            <label className="flex flex-col gap-1 text-body-sm font-semibold">
              {como === "presencial" ? "Endereço" : "Link da chamada"}
              <input
                type={como === "video" ? "url" : "text"}
                required={como === "presencial"}
                value={como === "presencial" ? local : local.startsWith("http") ? local : ""}
                onChange={(e) => setLocal(e.target.value)}
                placeholder={como === "presencial" ? "Rua, número, bairro" : "https://meet.google.com/..."}
                className="min-h-11 rounded-md border border-line-strong bg-surface-200 px-3 font-normal"
              />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pendente} className={classesBotao("sucesso", "sm")}>
              {pendente ? "Marcando…" : "Marcar e avisar"}
            </button>
            <button type="button" onClick={() => setEntrevista(false)} className={classesBotao("fantasma", "sm")}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {motivo && <EscolherMotivo aoEscolher={(m) => naoDeuCerto(m)} aoCancelar={() => setMotivo(false)} />}
      {erro && (
        <p role="alert" className="text-body-sm text-danger">
          <TextoDoErro texto={erro} />
        </p>
      )}
    </div>
  );
}

/** "Novo: o painel simples", na primeira vez: o "Entendi" guarda no cookie (o servidor decide, sem pular a tela). */
export function AvisoDoSimples() {
  const [fechado, setFechado] = useState(false);
  if (fechado) return null;
  return (
    <div
      role="note"
      className="flex flex-col gap-3 rounded-lg bg-surface-300 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
    >
      <p className="flex-1 text-body-sm">
        <span className="font-semibold">Novo: o painel simples.</span> Só o que você precisa para contratar. O que você
        fizer aqui vale também no painel completo. Para trocar, use Simples ou Completo,{" "}
        <span className="max-sm:hidden">no alto da página.</span>
        <span className="sm:hidden">no fim da página.</span>
      </p>
      <button
        type="button"
        onClick={() => {
          setFechado(true);
          document.cookie = `${COOKIE_AVISO_SIMPLES}=1; path=/; max-age=31536000; samesite=lax`;
        }}
        className={classesBotao("secundario", "sm", "self-start sm:self-center")}
      >
        Entendi
      </button>
    </div>
  );
}

/** Um link de WhatsApp de quem já foi chamado (o toque conta como contato, como na ficha). */
export function LinkDoWhatsapp({ href, anuncioId, perfilId }: { href: string; anuncioId: string; perfilId: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      {...marcaDeContato(anuncioId, perfilId, "whatsapp")}
      className={`${classesChip} [&_svg]:text-cerrado-text`}
    >
      <MessageCircle aria-hidden />
      WhatsApp
    </a>
  );
}
