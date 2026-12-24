"use client";

import { Heart, Mail, MessageCircle, MessagesSquare, X } from "lucide-react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import {
  curtirAnuncio,
  curtirDeNovo,
  descurtirAnuncio,
  type AvisoLigado,
  type ContatoDaCurtida,
  type ConversaDoMatch,
} from "@/lib/acoes/curtidas";
import { avisarDeuMatch, pedirConversa } from "@/lib/abrir-conversa";
import { caminhoConversa } from "@/lib/conversas";
import { linkWhatsApp } from "@/lib/formato";
import { linkDoDestaque, type LugarDoDestaque } from "@/lib/impulso";
import { contarVisitaDoQuadro } from "./anuncio/contar-impulso";
import { NuncaPague } from "./anuncio/nunca-pague";
import { LinhaDoAvisoLigado } from "./aviso-ligado";
import { EVENTO_BOAS_VINDAS, esperandoBoasVindas } from "./boas-vindas-parceiro";
import { ConviteNotificacoes } from "./convite-notificacoes";
import { PassoDoCurriculo } from "./curriculo/passo-do-curriculo";
import { pedirEntrar } from "./folha-de-entrar";

// A dica "Curtir é se candidatar" (curtir aqui não é reagir, como numa rede social): aparece uma
// vez por navegador, no primeiro botão de vaga que fica inteiro na tela, depois das boas-vindas.
const DICA = "publike_dica_curtir";
/** O botão que está mostrando a dica nesta página (um só). */
let donoDaDica: string | null = null;

function dicaJaVista() {
  try {
    return window.localStorage.getItem(DICA) === "1";
  } catch {
    // sem armazenamento, a dica voltaria em toda página: melhor não mostrar
    return true;
  }
}

function guardarDicaVista() {
  try {
    window.localStorage.setItem(DICA, "1");
  } catch {
    // sem armazenamento: nada a guardar
  }
}

/**
 * Botão de curtir do card (Design System: pill; "Curtido" com fundo like-soft
 * e coração vermelho). Na vaga, curtir é se candidatar: uma dica diz isso uma vez,
 * e o balão de depois de curtir repete. Curtir aqui é rápido; a mensagem opcional
 * fica na página do anúncio. Depois de curtir, o balão explica o que vem: quem
 * publicou decide se aceita, e só com o aceite vocês se conectam.
 */
export function BotaoCurtir({
  anuncioId,
  status,
  logado,
  servico = false,
  quem,
  className = "",
  impulso = null,
  lugar = "quadro",
}: {
  anuncioId: string;
  status: string | null;
  logado: boolean;
  /** No serviço, curtir é pedir para contratar. */
  servico?: boolean;
  /** quem decide se aceita (o nome de quem publicou) */
  quem?: string;
  className?: string;
  /**
   * No quadro das vagas impulsionadas, o código do impulso (migração 20270519120000): antes de curtir (ou de entrar
   * para curtir), a visita do quadro conta, e a curtida que vem em seguida conta para quem impulsionou.
   */
  impulso?: string | null;
  /** o quadro ou o espaço patrocinado no meio da lista (migração 20270521120000) */
  lugar?: LugarDoDestaque;
}) {
  const router = useRouter();
  const [otimista, setAtual] = useOptimistic(status);
  // o que o servidor respondeu ("Deu match!" no contato direto, ou o descurtir), até a lista trazer o status novo:
  // a lista nem sempre recarrega na hora, e o botão ficava "Curtido" com o balão dizendo "Deu match!"
  const [confirmado, setConfirmado] = useState<{ de: string | null; valor: string | null } | null>(null);
  const [pendente, iniciar] = useTransition();
  // durante a ação, o otimista; depois, a resposta do servidor (se a lista ainda não trouxe o status novo)
  const atual = !pendente && confirmado && confirmado.de === status ? confirmado.valor : otimista;
  const [erro, setErro] = useState<string | null>(null);
  const [explicar, setExplicar] = useState(false);
  // com o dedo ou o foco no balão (o convite das notificações está nele), ele não fecha sozinho
  const [segurar, setSegurar] = useState(false);
  const [dica, setDica] = useState(false);
  // o aviso de vaga nova que a primeira curtida ligou (e se a pessoa parou)
  const [aviso, setAviso] = useState<AvisoLigado | null>(null);
  // contato direto: deu match na hora; o balão sugere chamar quem publicou no WhatsApp, com a mensagem pronta
  const [contato, setContato] = useState<ContatoDaCurtida | null>(null);
  // quem curtiu não tem currículo: o balão pede, e fica aberto até a pessoa fechar (claude/plano-mais-curriculos.md)
  const [semCurriculo, setSemCurriculo] = useState(false);
  const eu = useId();
  const caixa = useRef<HTMLDivElement>(null);
  const balao = useRef<HTMLDivElement>(null);
  // a dica vale para a vaga ainda não curtida (no serviço, o botão já diz "Contratar")
  const podeDica = !servico && status === null;

  useEffect(() => {
    const el = caixa.current;
    if (!podeDica || !el || typeof IntersectionObserver === "undefined" || dicaJaVista()) return;
    let visivel = false;
    let espera: number | undefined;
    // um tempinho com o botão parado na tela (rolando, não aparece)
    const agendar = () => {
      window.clearTimeout(espera);
      if (!visivel) return;
      espera = window.setTimeout(() => {
        if (!visivel || donoDaDica || dicaJaVista() || esperandoBoasVindas(window.location.pathname)) return;
        donoDaDica = eu;
        guardarDicaVista();
        setDica(true);
      }, 1200);
    };
    // inteiro na tela, com espaço em cima para o balão (o cabeçalho) e embaixo (a barra do celular)
    const observador = new IntersectionObserver(
      ([e]) => {
        visivel = Boolean(e?.isIntersecting);
        agendar();
      },
      { threshold: 1, rootMargin: "-200px 0px -80px 0px" },
    );
    observador.observe(el);
    // as boas-vindas fecharam com o botão já na tela
    window.addEventListener(EVENTO_BOAS_VINDAS, agendar);
    return () => {
      window.clearTimeout(espera);
      observador.disconnect();
      window.removeEventListener(EVENTO_BOAS_VINDAS, agendar);
      if (donoDaDica === eu) donoDaDica = null;
    };
  }, [podeDica, eu]);

  useEffect(() => {
    if (!erro) return;
    const t = setTimeout(() => setErro(null), 6000);
    return () => clearTimeout(t);
  }, [erro]);

  // o balão abre em cima do botão: perto do topo, ficava embaixo do cabeçalho
  useEffect(() => {
    if (explicar) balao.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [explicar]);

  useEffect(() => {
    // com o contato liberado (ou o pedido do currículo), o balão fica até a pessoa chamar ou fechar
    if (!explicar || segurar || contato || semCurriculo) return;
    const t = setTimeout(() => setExplicar(false), 9000);
    return () => clearTimeout(t);
  }, [explicar, segurar, contato, semCurriculo]);

  // match desfeito: dá para curtir de novo (o servidor recusa se a outra pessoa bloqueou)
  const desfeito = atual === "desfeito";
  const curtido = atual !== null && !desfeito;
  const respondido = atual === "match" || atual === "dispensada";

  // a dica sai com qualquer toque fora dela (o toque segue para o que estiver embaixo) ou com o Esc
  useEffect(() => {
    if (!dica) return;
    const fechar = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Element && e.target.closest(`[id="${eu}-dica"]`)) return;
      setDica(false);
    };
    document.addEventListener("pointerdown", fechar, true);
    document.addEventListener("keydown", fechar);
    return () => {
      document.removeEventListener("pointerdown", fechar, true);
      document.removeEventListener("keydown", fechar);
    };
  }, [dica, eu]);

  function clicar() {
    setErro(null);
    setExplicar(false);
    setDica(false);
    if (!logado) {
      // a folha de entrar por cima da página (claude/plano-curtir-sem-pagina-de-entrar.md); sem ela, o /entrar (no
      // serviço, "Entre para pedir o serviço"). Depois de entrar, volta para a vaga e a curtida sai sozinha
      // (?curtir=auto; com perguntas da empresa, o quadro aparece com elas)
      const proximo = linkDoDestaque(anuncioId, impulso, `curtir=auto${servico ? "&servico=1" : ""}`, lugar);
      const abrir = () => {
        if (!pedirEntrar({ proximo })) router.push(`/entrar?next=${encodeURIComponent(proximo)}`);
      };
      // do quadro: a visita conta antes (a curtida que sai sozinha na volta acha a visita)
      if (impulso) void contarVisitaDoQuadro(impulso, anuncioId, lugar).finally(abrir);
      else abrir();
      return;
    }
    if (respondido) {
      router.push(`/anuncio/${anuncioId}`);
      return;
    }
    const curtindo = !curtido;
    iniciar(async () => {
      setAtual(curtido ? null : "pendente");
      // do quadro: a visita conta antes da curtida, para a curtida contar para quem impulsionou
      if (curtindo && impulso) await contarVisitaDoQuadro(impulso, anuncioId, lugar);
      // sem chegar ao servidor, volta { ok: false }: o coração desfaz e o erro aparece
      const r = await chamarAcao(() =>
        desfeito ? curtirDeNovo(anuncioId) : curtido ? descurtirAnuncio(anuncioId) : curtirAnuncio(anuncioId),
      );
      if (r.ok) {
        const virouMatch = curtindo && "mensagem" in r && typeof r.mensagem === "string" && r.mensagem.startsWith("Deu match");
        setConfirmado({ de: status, valor: curtindo ? (virouMatch ? "match" : "pendente") : null });
      }
      if (!r.ok) {
        if ("ir" in r && r.ir) router.push(r.ir);
        else setErro(r.erro);
      } else if (curtindo) {
        if ("aviso" in r && r.aviso) setAviso(r.aviso as AvisoLigado);
        const novo = "contato" in r && r.contato ? (r.contato as ContatoDaCurtida) : null;
        setContato(novo);
        const semCv = !servico && "semCurriculo" in r && r.semCurriculo === true;
        setSemCurriculo(semCv);
        setExplicar(true);
        // deu match (curtindo ou curtindo de novo): "Quer falar agora?" com o WhatsApp de quem publicou e, depois, a
        // conversa no Chat
        const conversa = "conversa" in r && r.conversa ? (r.conversa as ConversaDoMatch) : null;
        avisarDeuMatch(
          {
            conversa: conversa && { ...conversa, outroNome: conversa.outroNome || quem || "" },
            whatsapp: novo?.whatsapp ?? null,
            mensagem: novo?.mensagem ?? "",
            anuncioId,
            perfilId: novo?.perfilId ?? "",
            servico,
            semCurriculo: semCv,
          },
          (caminho) => router.push(caminho),
        );
      }
    });
  }

  const estilo =
    atual === "match"
      ? "border-transparent bg-cerrado text-on-cerrado"
      : curtido
        ? "border-like-soft bg-like-soft text-like-text"
        : "border-line-strong bg-surface-200 text-ink hover:bg-surface-300";

  return (
    <div ref={caixa} className={`relative ${className}`}>
      <button
        type="button"
        onClick={clicar}
        disabled={pendente}
        aria-pressed={curtido}
        // o funil de quem chega sem conta (ContarFunilDaVitrine)
        data-funil={logado ? undefined : "curtir"}
        title={!servico && !curtido ? "Quero esta vaga: é a sua candidatura" : undefined}
        aria-describedby={dica ? `${eu}-dica` : undefined}
        className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-pill border px-3.5 text-label whitespace-nowrap transition-colors disabled:opacity-70 ${estilo}`}
      >
        <Heart
          aria-hidden
          className={`size-4 ${curtido && atual !== "match" ? "text-like" : ""}`}
          fill={curtido ? "currentColor" : "none"}
        />
        {atual === "match"
          ? "Deu match"
          : desfeito
            ? servico
              ? "Pedir de novo"
              : "Quero de novo"
            : curtido
              ? servico
                ? "Pedido enviado"
                : "Me candidatei"
              : servico
                ? "Contratar"
                : "Quero esta vaga"}
      </button>
      {erro && (
        <p
          role="alert"
          className="absolute right-0 bottom-full z-20 mb-2 w-64 rounded-md border border-danger bg-surface-200 p-3 text-body-sm text-ink shadow-raised"
        >
          {erro}
        </p>
      )}
      {explicar && !erro && (
        <div
          ref={balao}
          role="status"
          onPointerEnter={() => setSegurar(true)}
          onFocus={() => setSegurar(true)}
          className="absolute right-0 bottom-full z-20 mb-2 flex w-64 scroll-mt-36 items-start gap-2 rounded-md border border-line-strong bg-surface-200 p-3 text-body-sm text-ink shadow-raised"
        >
          <div className="flex min-w-0 flex-col gap-2.5">
            {contato ? (
              <ChamarAgora contato={contato} anuncioId={anuncioId} quem={quem} servico={servico} />
            ) : (
              <p>
                <strong>{servico ? "Pedido enviado!" : "Curtido: você se candidatou!"}</strong> Agora{" "}
                {quem || "quem publicou"} decide se aceita. Se aceitar, vocês se conectam e o contato aparece no seu
                painel.
              </p>
            )}
            {semCurriculo && (
              <PassoDoCurriculo
                anuncioId={anuncioId}
                quem={quem}
                jeito="balao"
                className="border-t border-line pt-2.5"
              />
            )}
            {aviso && <LinhaDoAvisoLigado aviso={aviso} className="border-t border-line pt-2.5" />}
            {!servico && <NuncaPague />}
            <ConviteNotificacoes
              jeito="balao"
              titulo="Saiba na hora"
              texto={servico ? "Avisar no celular quando responder" : "Avisar no celular se aceitar"}
            />
          </div>
          <button
            type="button"
            onClick={() => setExplicar(false)}
            className="-m-1 flex size-8 shrink-0 items-center justify-center rounded-pill text-ink-muted hover:bg-surface-300 hover:text-ink"
          >
            <X aria-hidden className="size-4" />
            <span className="sr-only">Fechar</span>
          </button>
        </div>
      )}
      {dica && !explicar && !erro && (
        // a dica (uma vez): curtir é se candidatar, não um "gostei"
        <div
          id={`${eu}-dica`}
          role="status"
          data-pode-olhar
          // a dica de novidade (o balão "Novo") espera este fechar
          data-balao-dica
          // não segura o toque: o que está embaixo continua tocável (menos o Entendi)
          className="pointer-events-none absolute right-0 bottom-full z-30 mb-3 w-72 max-w-[calc(100vw-2rem)] rounded-md bg-ink p-3.5 text-left text-body-sm text-surface-100 shadow-raised"
        >
          <p className="flex items-center gap-1.5 text-label">
            <Heart aria-hidden className="size-4 shrink-0 text-like" fill="currentColor" />
            É a sua candidatura
          </p>
          <p className="mt-1 opacity-90">
            Não é só um “gostei”: {quem || "quem publicou"} recebe o seu perfil e decide se aceita. Se aceitar, vocês
            trocam o contato.
          </p>
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={() => setDica(false)}
              className="pointer-events-auto inline-flex min-h-9 items-center rounded-pill bg-surface-100 px-4 text-label text-ink hover:opacity-90"
            >
              Entendi
            </button>
          </div>
          <span aria-hidden className="absolute right-7 -bottom-1.5 size-3 rotate-45 bg-ink" />
        </div>
      )}
    </div>
  );
}

/**
 * Contato direto: a curtida virou match na hora. Sugere chamar quem publicou já, com a mensagem pronta (o WhatsApp;
 * sem ele, o e-mail). O toque fica no histórico da candidatura (Admin › Curtidas), como no painel.
 */
function ChamarAgora({
  contato,
  anuncioId,
  quem,
  servico,
}: {
  contato: ContatoDaCurtida;
  anuncioId: string;
  quem: string | null | undefined;
  servico: boolean;
}) {
  const contar = (canal: "whatsapp" | "email") => {
    try {
      const corpo = new Blob([JSON.stringify({ anuncio: anuncioId, perfil: contato.perfilId, canal })], {
        type: "application/json",
      });
      navigator.sendBeacon?.("/api/contato-candidato", corpo);
    } catch {
      // contar é o de menos: o WhatsApp abre do mesmo jeito
    }
  };
  const [primeira, ...resto] = contato.mensagem.split("\n");
  const conversar = contato.autorId && (
    // o Chat do canto abre com a conversa (sem o Chat na página, a conversa em tela cheia)
    <Link
      href={caminhoConversa(contato.autorId)}
      onClick={(e) => {
        if (
          contato.autorId &&
          pedirConversa({ outroId: contato.autorId, outroNome: contato.autorNome || quem || "", titulo: contato.titulo })
        )
          e.preventDefault();
      }}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-pill border border-line-strong bg-surface-200 px-4 text-label text-ink hover:bg-surface-300"
    >
      <MessagesSquare aria-hidden className="size-5 text-cerrado-text" />
      Conversar pelo chat
    </Link>
  );
  // a vaga só pelo chat do Publike (ou quem publicou sem contato): a conversa é no chat
  if (contato.soChat || (!contato.whatsapp && !contato.email)) {
    return (
      <div className="flex flex-col gap-2.5">
        <p>
          <strong>Deu match!</strong> A conversa com {contato.autorNome || quem || "quem publicou"} é pelo chat do
          Publike. Mande uma mensagem e se apresente.
        </p>
        {conversar}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5">
      <p>
        <strong>Deu match!</strong> {quem || "Quem publicou"} libera o contato para quem se{" "}
        {servico ? "interessa" : "candidata"}. Mande uma mensagem agora e se apresente:
      </p>
      <p className="rounded-md bg-surface-300 p-2.5 text-body-sm italic">“{primeira}”</p>
      {contato.whatsapp ? (
        <a
          href={linkWhatsApp(contato.whatsapp, contato.mensagem)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => contar("whatsapp")}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-pill bg-cerrado px-4 text-label text-on-cerrado hover:opacity-90"
        >
          <MessageCircle aria-hidden className="size-5" />
          Chamar no WhatsApp
        </a>
      ) : (
        contato.email && (
          <a
            href={`mailto:${contato.email}?subject=${encodeURIComponent("Pelo Publike")}&body=${encodeURIComponent(contato.mensagem)}`}
            onClick={() => contar("email")}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-pill bg-cerrado px-4 text-label text-on-cerrado hover:opacity-90"
          >
            <Mail aria-hidden className="size-5" />
            Mandar e-mail
          </a>
        )
      )}
      {conversar}
      <p className="text-caption font-normal text-ink-muted">
        A mensagem já vai pronta{resto.length ? ", com o link do anúncio" : ""}. Dá para mudar antes de enviar.
      </p>
    </div>
  );
}
