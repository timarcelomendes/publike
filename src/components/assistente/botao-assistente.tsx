"use client";

import { useFalasDaIA } from "@/components/apelido-da-ia";
import { MessageCircleQuestion, MessagesSquare, RotateCcw, X } from "lucide-react";
import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from "react";
import {
  avisarNaoLidas,
  EVENTO_ABRIR_CHAT,
  EVENTO_ABRIR_CONVERSA,
  marcarChatNaPagina,
  type PedidoConversa,
} from "@/lib/abrir-conversa";
import { esperandoBoasVindas } from "../boas-vindas-parceiro";
import dynamic from "next/dynamic";
import { useConversasDoChat } from "../conversa/conversas-do-chat";

// a janela do chat (a Ajuda e as Conversas, com o Supabase ao vivo) só baixa quando a pessoa abre o chat (17/11/2026:
// ia no primeiro carregamento de todas as páginas e pesava no celular)
const Conversa = dynamic(() => import("./conversa").then((m) => m.Conversa), { ssr: false });
const PainelConversas = dynamic(() => import("../conversa/janela-mensagens").then((m) => m.PainelConversas), {
  ssr: false,
});
import { vagasVistasParaOChat } from "@/lib/acoes/assistente";
import { registrarFunilVisitante } from "@/lib/acoes/funil-visitante";
import type { CartaoChat } from "@/lib/assistente";
import {
  jaAgiu,
  jaUsouOChat,
  marcarQueAgiu,
  marcarQueUsouOChat,
  mudarConversa,
  useConversa,
} from "./conversa-estado";

// Onde o botão não aparece: o admin, a entrada pelo link e o Descobrir (os botões
// de curtir ficam embaixo).
const SEM_BOTAO = [/^\/admin/, /^\/auth\//, /^\/descobrir/];

// Para quem não entrou, no computador: o chat abre sozinho, uma vez a cada 7 dias, perguntando se a pessoa procura
// vaga ou quer publicar uma (grátis). Quem já usou o chat (abriu pelo botão ou perguntou) não recebe mais. Não abre nas páginas em que ela já sabe o que veio fazer (as mesmas das
// boas-vindas: entrar, publicar, as listas de vagas e as páginas para empresas, que são a entrada dos anúncios do
// Google), nem por cima de outra janela, nem com a pessoa digitando.
const CHAVE_CONVITE = "publike_chat_convite";
const CONVITE_A_CADA = 7 * 24 * 60 * 60 * 1000;
const ESPERA_DO_CONVITE = 12_000;
const SEM_CONVITE =
  /^\/(admin|auth|avisos|entrar|perfil|painel|publicar|email|versao|vagas\/|empresas|ajuda|descobrir|sugerir|candidatura|convite|acesso)/;

// O chat na saída ("Antes de ir…"): no computador, quando o mouse sai pelo alto da janela (o gesto de quem vai
// fechar a aba), para quem não entrou, não curtiu nem foi publicar, está há 20 s ou mais no site e não usou o chat.
// Conta junto com o convite dos 7 dias (um ou outro). Não aparece no meio de entrar, publicar ou da conta.
const SEM_SAIDA = /^\/(admin|auth|avisos|entrar|perfil|painel|publicar|email|versao|ajuda|candidatura|convite|acesso)/;
const CHAVE_CHEGOU = "publike_visita_desde";
const TEMPO_PARA_A_SAIDA = 20_000;

function chegouHa() {
  try {
    const desde = Number(window.sessionStorage.getItem(CHAVE_CHEGOU) ?? 0);
    if (desde) return Date.now() - desde;
    window.sessionStorage.setItem(CHAVE_CHEGOU, String(Date.now()));
  } catch {
    // sem armazenamento: conta desde esta página
  }
  return 0;
}

/** As vagas abertas neste aparelho (a lista de convite-das-vagas-vistas.tsx), da mais recente para a mais antiga. */
function idsDasVagasVistas(): string[] {
  try {
    const lista = JSON.parse(window.localStorage.getItem("publike_vagas_vistas") ?? "[]");
    return Array.isArray(lista)
      ? lista.flatMap((v) => (v && typeof v.id === "string" ? [v.id] : [])).slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

function podeConvidar() {
  // quem já usou o chat (abriu pelo botão ou perguntou) já sabe que ele existe: não abre mais sozinho
  if (jaUsouOChat()) return false;
  try {
    const ultima = Number(window.localStorage.getItem(CHAVE_CONVITE) ?? 0);
    return !ultima || Date.now() - ultima >= CONVITE_A_CADA;
  } catch {
    // sem armazenamento, abriria em toda página: melhor não abrir
    return false;
  }
}

function guardarConvite() {
  try {
    window.localStorage.setItem(CHAVE_CONVITE, String(Date.now()));
  } catch {
    // sem armazenamento: nada a guardar
  }
}

/** Marca no endereço enquanto a conversa está aberta: o "voltar" do celular fecha a conversa, não o site. */
const MARCA = "#assistente";

/**
 * No celular, a conversa ocupa a parte visível da tela (a área acima do
 * teclado, quando ele abre), deixando uma faixa da página no topo. Assim o
 * cabeçalho com o "Fechar" fica sempre à vista.
 */
function useAreaVisivel(ativo: boolean) {
  const [area, setArea] = useState<{ topo: number; altura: number } | null>(null);
  useEffect(() => {
    if (!ativo) return;
    const vv = window.visualViewport;
    const celular = window.matchMedia("(max-width: 767px)");
    const medir = () => {
      if (!celular.matches) return setArea(null);
      setArea({ topo: vv?.offsetTop ?? 0, altura: vv?.height ?? window.innerHeight });
    };
    medir();
    vv?.addEventListener("resize", medir);
    vv?.addEventListener("scroll", medir);
    celular.addEventListener("change", medir);
    return () => {
      vv?.removeEventListener("resize", medir);
      vv?.removeEventListener("scroll", medir);
      celular.removeEventListener("change", medir);
    };
  }, [ativo]);
  return area;
}

/**
 * No celular, o botão mostra "Chat" no topo da página e vira só o
 * ícone depois que a pessoa rola (assim tapa menos os cartões); volta a mostrar
 * o texto quando ela sobe de novo. Descendo a lista, ele sai da frente (fica no canto onde
 * passam os botões Curtir) e volta assim que ela sobe. No computador, o texto fica sempre.
 */
function useSoIcone() {
  const [soIcone, setSoIcone] = useState(false);
  const [escondido, setEscondido] = useState(false);
  useEffect(() => {
    const celular = window.matchMedia("(max-width: 639px)");
    let antes = window.scrollY;
    const medir = () => {
      const y = window.scrollY;
      setSoIcone(celular.matches && y > 120);
      // pequenas mexidas (o dedo parado) não escondem nem mostram
      if (Math.abs(y - antes) > 8) {
        setEscondido(celular.matches && y > 120 && y > antes);
        antes = y;
      }
    };
    medir();
    window.addEventListener("scroll", medir, { passive: true });
    celular.addEventListener("change", medir);
    return () => {
      window.removeEventListener("scroll", medir);
      celular.removeEventListener("change", medir);
    };
  }, []);
  return { soIcone, escondido };
}

/**
 * O "Chat" no canto da tela: um botão só, com duas abas dentro. Ajuda é a conversa
 * com o assistente do Publike; Conversas são os matches (a lista e a conversa aberta
 * ali mesmo). O número no botão são as mensagens não lidas.
 */
export function BotaoAssistente({ ajuda, usuarioId }: { ajuda: boolean; usuarioId: string | null }) {
  const caminho = usePathname() ?? "/";
  const [aberto, setAberto] = useState(false);
  const ia = useFalasDaIA();
  const botao = useRef<HTMLButtonElement>(null);
  const quemAbriu = useRef<HTMLElement | null>(null);
  const area = useAreaVisivel(aberto);
  const { soIcone, escondido } = useSoIcone();
  const conversa = useConversa();
  const { conversas, carregar, marcarLida, naoLidas } = useConversasDoChat(usuarioId);
  // abre na aba que tem novidade: mensagem não lida vai direto para Conversas
  const [aba, setAba] = useState<"ajuda" | "conversas">("ajuda");
  // conversa pedida de fora do chat (o "Deu match!" da vaga): abre direto nela
  const [pedida, setPedida] = useState<PedidoConversa | null>(null);
  // aberto sozinho (o convite de quem não entrou): sem pôr o cursor na caixa de texto
  const [sozinho, setSozinho] = useState(false);
  // por que abriu sozinho: o convite dos 7 dias ou a saída (o funil conta o "mostrou" e o "usou" de cada um)
  const [motivo, setMotivo] = useState<"convite" | "saida" | null>(null);
  const [vistas, setVistas] = useState<CartaoChat[]>([]);
  const usou = useRef(false);

  function abrir(conversaPedida: PedidoConversa | null = null, porConta = false) {
    setSozinho(porConta);
    // aberto pela pessoa (o botão, o ícone do cabeçalho): ela já conhece o chat
    if (!porConta) {
      marcarQueUsouOChat();
      setMotivo(null);
    }
    setPedida(conversaPedida);
    setAba(conversaPedida || naoLidas > 0 || !ajuda ? "conversas" : "ajuda");
    // um passo a mais no histórico: o "voltar" fecha a conversa
    if (window.location.hash !== MARCA) {
      window.history.pushState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}${MARCA}`,
      );
    }
    setAberto(true);
  }

  const aoPedirConversa = useEffectEvent((e: Event) => {
    // quem abriu (o ícone do cabeçalho, no celular) recebe o foco de volta ao fechar
    quemAbriu.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    abrir(e.type === EVENTO_ABRIR_CONVERSA ? (e as CustomEvent<PedidoConversa>).detail : null);
  });
  useEffect(() => {
    // só com conta: as conversas são dos matches
    if (!usuarioId) return;
    marcarChatNaPagina(true);
    const ouvir = (e: Event) => aoPedirConversa(e);
    window.addEventListener(EVENTO_ABRIR_CONVERSA, ouvir);
    window.addEventListener(EVENTO_ABRIR_CHAT, ouvir);
    return () => {
      marcarChatNaPagina(false);
      window.removeEventListener(EVENTO_ABRIR_CONVERSA, ouvir);
      window.removeEventListener(EVENTO_ABRIR_CHAT, ouvir);
    };
  }, [usuarioId]);

  // o convite de quem não entrou (ver CHAVE_CONVITE)
  const tentarConvite = useEffectEvent((): boolean => {
    if (aberto || conversa.length > 0) return true;
    const ocupado =
      document.hidden ||
      esperandoBoasVindas(window.location.pathname) ||
      document.querySelector('[aria-modal="true"], dialog[open]') !== null ||
      document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement ||
      document.activeElement instanceof HTMLSelectElement;
    if (ocupado) return false;
    guardarConvite();
    usou.current = false;
    setMotivo("convite");
    abrir(null, true);
    void registrarFunilVisitante("chat_mostrou").catch(() => {});
    return true;
  });
  useEffect(() => {
    if (usuarioId || !ajuda || SEM_CONVITE.test(caminho)) return;
    if (!window.matchMedia("(min-width: 768px)").matches || !podeConvidar()) return;
    let espera = window.setTimeout(function tentar() {
      if (!tentarConvite()) espera = window.setTimeout(tentar, 8_000);
    }, ESPERA_DO_CONVITE);
    return () => window.clearTimeout(espera);
  }, [usuarioId, ajuda, caminho]);

  // quem não entrou e tocou em Curtir ou foi publicar: já agiu (o chat da saída não aparece para ele)
  useEffect(() => {
    if (usuarioId) return;
    if (caminho.startsWith("/publicar")) marcarQueAgiu();
    chegouHa();
    const clicou = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      if (e.target.closest('[data-funil="curtir"]')) return marcarQueAgiu();
      const link = e.target.closest<HTMLAnchorElement>("a[href]");
      if (link && new URL(link.href, window.location.href).pathname === "/publicar") marcarQueAgiu();
    };
    document.addEventListener("click", clicou, true);
    return () => document.removeEventListener("click", clicou, true);
  }, [usuarioId, caminho]);

  // a saída: o mouse sai pelo alto da janela
  const tentarSaida = useEffectEvent(async () => {
    if (aberto || conversa.length > 0 || jaAgiu() || !podeConvidar() || chegouHa() < TEMPO_PARA_A_SAIDA) return;
    if (document.querySelector('[aria-modal="true"], dialog[open]') !== null) return;
    // marca antes de buscar as vagas: o mouse indo e voltando não abre duas vezes
    guardarConvite();
    const ids = idsDasVagasVistas();
    const cartoes = ids.length ? await vagasVistasParaOChat(ids).catch(() => []) : [];
    usou.current = false;
    setVistas(cartoes);
    setMotivo("saida");
    abrir(null, true);
    void registrarFunilVisitante("saida_mostrou").catch(() => {});
  });
  useEffect(() => {
    if (usuarioId || !ajuda || SEM_SAIDA.test(caminho)) return;
    if (!window.matchMedia("(min-width: 768px) and (pointer: fine)").matches || !podeConvidar()) return;
    const saiu = (e: MouseEvent) => {
      if (!e.relatedTarget && e.clientY <= 0) void tentarSaida();
    };
    document.documentElement.addEventListener("mouseleave", saiu);
    return () => document.documentElement.removeEventListener("mouseleave", saiu);
  }, [usuarioId, ajuda, caminho]);

  // a primeira vez que a pessoa usa o chat que abriu sozinho: o "usou" do funil
  function aoUsar() {
    if (!motivo || usou.current) return;
    usou.current = true;
    void registrarFunilVisitante(motivo === "saida" ? "saida_tocou" : "chat_tocou").catch(() => {});
  }

  // o ícone do cabeçalho mostra o mesmo número
  useEffect(() => {
    if (usuarioId) avisarNaoLidas(naoLidas);
  }, [usuarioId, naoLidas]);

  function fechar() {
    if (window.location.hash === MARCA) window.history.back();
    else setAberto(false);
    const volta = quemAbriu.current;
    quemAbriu.current = null;
    requestAnimationFrame(() => (volta?.isConnected ? volta : botao.current)?.focus());
  }

  const aoTeclar = useEffectEvent((e: globalThis.KeyboardEvent) => {
    if (e.key === "Escape") fechar();
  });

  useEffect(() => {
    if (!aberto) return;
    const aoVoltar = () => {
      if (window.location.hash !== MARCA) setAberto(false);
    };
    const tecla = (e: globalThis.KeyboardEvent) => aoTeclar(e);
    window.addEventListener("popstate", aoVoltar);
    window.addEventListener("keydown", tecla);
    // no celular, a página atrás não rola junto
    const raiz = document.documentElement;
    const antes = raiz.style.overflow;
    if (window.matchMedia("(max-width: 767px)").matches) raiz.style.overflow = "hidden";
    return () => {
      window.removeEventListener("popstate", aoVoltar);
      window.removeEventListener("keydown", tecla);
      raiz.style.overflow = antes;
    };
  }, [aberto]);

  // sem o botão (admin, Descobrir), o Chat ainda abre pelo ícone do cabeçalho
  const semBotao = SEM_BOTAO.some((r) => r.test(caminho));

  // no celular: a folha vai do topo da área visível (com uma folga) até o fim dela
  const folga = area ? Math.min(72, Math.max(16, area.altura * 0.08)) : 0;
  const estilo: CSSProperties | undefined = area
    ? { top: area.topo + folga, height: area.altura - folga, bottom: "auto" }
    : undefined;

  return (
    <>
      {!aberto && !semBotao && (
        <button
          ref={botao}
          type="button"
          onClick={() => abrir()}
          aria-haspopup="dialog"
          data-assistente="botao"
          // no celular, não aparece (cobria o Curtir dos cartões): quem tem conta tem as Mensagens na barra de
          // baixo, e o visitante, a Ajuda no cabeçalho. Com a barra do Curtir (página da vaga), sobe
          className={`max-md:hidden fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 [html[data-barra-curtir]_&]:max-lg:bottom-[calc(9.5rem+env(safe-area-inset-bottom))] inline-flex h-12 min-w-12 items-center justify-center rounded-pill bg-ink text-label text-surface-100 shadow-raised transition-[padding,transform,opacity] duration-200 hover:scale-[1.03] motion-reduce:transition-none md:right-6 md:bottom-6 ${
            soIcone ? "px-3.5" : "px-4"
          } ${escondido ? "pointer-events-none translate-y-24 opacity-0" : ""}`}
        >
          {/* quem não entrou não tem conversas (só nascem no match): o botão é a ajuda, "Quer ajuda?" */}
          {usuarioId ? (
            <MessagesSquare aria-hidden className="size-5 shrink-0" />
          ) : (
            <MessageCircleQuestion aria-hidden className="size-5 shrink-0" />
          )}
          {/* recolhido, o texto some da tela mas continua sendo o nome do botão */}
          <span
            className={`overflow-hidden whitespace-nowrap transition-[max-width,margin-left,opacity] duration-200 motion-reduce:transition-none ${
              soIcone ? "ml-0 max-w-0 opacity-0" : "ml-2 max-w-36 opacity-100"
            }`}
          >
            {usuarioId ? "Chat" : "Quer ajuda?"}
          </span>
          {naoLidas > 0 && (
            <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-pill bg-like px-1.5 text-caption text-surface-100 tabular-nums">
              {naoLidas > 99 ? "99+" : naoLidas}
              <span className="sr-only"> mensagens não lidas</span>
            </span>
          )}
        </button>
      )}
      {aberto && (
        <>
          {/* fundo escurecido: tocar fora fecha (só no celular) */}
          <div aria-hidden onClick={fechar} className="fixed inset-0 z-50 bg-veu md:hidden" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              usuarioId
                ? ia.apelido
                  ? `Chat do Publike, com ${ia.apelido}`
                  : "Chat do Publike"
                : ia.apelido
                  ? `Ajuda do Publike, com ${ia.apelido}`
                  : "Ajuda do Publike"
            }
            style={estilo}
            // um link da conversa leva para outra página: a conversa fecha
            onClickCapture={(e) => {
              if ((e.target as HTMLElement).closest("a")) setAberto(false);
            }}
            className="fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] flex-col overflow-hidden rounded-t-2xl bg-surface-100 shadow-raised md:inset-x-auto md:right-6 md:bottom-6 md:h-[min(38rem,calc(100dvh-6rem))] md:w-[25rem] md:rounded-2xl md:border md:border-line"
          >
            <div className="shrink-0 border-b border-line bg-surface-200">
              <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-pill bg-line-strong/60 md:hidden" />
              <div className="flex items-center gap-2 px-3 py-2">
                {/* sem conta, sem a aba Conversas (vazia até o primeiro match): só o nome da ajuda */}
                {!usuarioId ? (
                  <p className="inline-flex min-h-10 min-w-0 flex-1 items-center gap-1.5 px-1.5 text-label">
                    <MessageCircleQuestion aria-hidden className="size-4 shrink-0 text-terra-text" />
                    Ajuda do Publike
                  </p>
                ) : (
                <div role="tablist" aria-label="Chat" className="flex min-w-0 flex-1 gap-1">
                  {(
                    [
                      { id: "ajuda", nome: "Ajuda", icone: MessageCircleQuestion, numero: 0 },
                      { id: "conversas", nome: "Conversas", icone: MessagesSquare, numero: naoLidas },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={aba === t.id}
                      onClick={() => setAba(t.id)}
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-pill px-3.5 text-label transition-colors ${
                        aba === t.id ? "bg-ink text-surface-100" : "text-ink-muted hover:bg-surface-300 hover:text-ink"
                      }`}
                    >
                      <t.icone aria-hidden className="size-4 shrink-0" />
                      {t.nome}
                      {t.numero > 0 && (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-pill bg-like px-1.5 text-caption text-surface-100 tabular-nums">
                          {t.numero}
                          <span className="sr-only"> não lidas</span>
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                )}
                {aba === "ajuda" && conversa.length > 0 && (
                  <button
                    type="button"
                    onClick={() => mudarConversa([])}
                    title="Nova conversa"
                    className="flex size-10 shrink-0 items-center justify-center rounded-pill text-ink-muted hover:bg-surface-300 hover:text-ink"
                  >
                    <RotateCcw aria-hidden className="size-[18px]" />
                    <span className="sr-only">Nova conversa {ia.comOAssistente}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={fechar}
                  aria-label="Fechar o chat"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-pill border border-line-strong bg-surface-100 hover:bg-surface-300"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </div>
            </div>
            {aba === "ajuda" ? (
              ajuda ? (
                <Conversa
                  autoFoco={!sozinho}
                  visitante={!usuarioId}
                  saida={motivo === "saida"}
                  vistas={motivo === "saida" ? vistas : []}
                  aoUsar={aoUsar}
                  className="flex-1"
                />
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                  <p className="text-body-sm text-ink-muted">
                    Respostas para as dúvidas mais comuns sobre vagas, serviços, currículo e o match.
                  </p>
                  <Link href="/ajuda" className="text-label text-terra-text underline underline-offset-2">
                    Abrir a central de ajuda
                  </Link>
                </div>
              )
            ) : (
              <PainelConversas
                key={pedida ? pedida.outroId : "lista"}
                pedida={pedida}
                usuarioId={usuarioId}
                conversas={conversas}
                carregar={carregar}
                marcarLida={marcarLida}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}
