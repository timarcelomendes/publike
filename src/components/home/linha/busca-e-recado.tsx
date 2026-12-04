"use client";

import { PenLine, SlidersHorizontal } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useId, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { COOKIE_CONVITE_RECADO, conviteRecadoContadoHoje, valorConviteRecadoFechado } from "@/lib/convite-recado";
import { DicaDeNovidade } from "../../ui/dica-de-novidade";
import { ConviteRecado, type TextoDoConvite } from "../../recados/convite-recado";
import type { EscreverRecado as TipoEscreverRecado } from "../../recados/escrever-recado";
import { assinarFiltrosDaLinha, EVENTO_FILTROS, filtrosDaLinhaAbertos } from "./abas-da-linha";

// o campo do recado é de quem entrou: em pedaço à parte, quem está sem conta não baixa (17/11/2026)
const EscreverRecado = dynamic(() => import("../../recados/escrever-recado").then((m) => m.EscreverRecado));

// o "Postar" do alto do Início da empresa (BotaoPostar, ao lado da saudação) abre o campo daqui (04/12/2026)
const EVENTO_RECADO = "publike:abrir-recado";
const EVENTO_ESTADO_RECADO = "publike:estado-recado";
let recadoAberto = false;
function assinarRecado(avisar: () => void) {
  window.addEventListener(EVENTO_ESTADO_RECADO, avisar);
  return () => window.removeEventListener(EVENTO_ESTADO_RECADO, avisar);
}

/** "Postar", no computador, ao lado da saudação da empresa: o campo do post só abre ao tocar. */
export function BotaoPostar({ className = "" }: { className?: string }) {
  const aberto = useSyncExternalStore(assinarRecado, () => recadoAberto, () => false);
  return (
    <button
      type="button"
      aria-expanded={aberto}
      onClick={() => window.dispatchEvent(new Event(EVENTO_RECADO))}
      className={`min-h-11 shrink-0 items-center gap-1.5 rounded-pill border px-4 text-label transition-colors ${
        aberto ? "border-ink bg-ink text-surface-100" : "border-line-strong bg-surface-200 text-ink hover:bg-surface-300"
      } ${className}`}
    >
      <PenLine aria-hidden className="size-[18px]" />
      Postar
      <span className="sr-only">: escrever um post para quem está perto</span>
    </button>
  );
}

/**
 * No celular e no tablet, a busca, o Filtros (só no celular, um ícone: no tablet ele fica na linha das
 * abas) e o "Recado" numa linha só (a primeira vaga sobe na tela): o campo do recado abre ao tocar no
 * botão. No computador, a busca fica no cabeçalho e o campo do recado aparece sempre. Para a conta
 * que nunca deixou recado, um convite aponta para o campo (o "Escrever meu recado" abre e põe o cursor nele).
 */
export function BuscaERecado({
  busca,
  recado,
  mudados = 0,
  convite = null,
  soBotao = false,
}: {
  /** a empresa: o campo do post fica fechado também no computador, e abre pelo "Postar" */
  soBotao?: boolean;
  busca: ReactNode;
  /** sem conta (ou só olhando), sem o Recado */
  recado?: ComponentProps<typeof TipoEscreverRecado>;
  /** quantos filtros foram mudados (o número no ícone) */
  mudados?: number;
  /** a conta nunca deixou recado (e não fechou o convite há pouco): o convite em cima do campo */
  convite?: TextoDoConvite | null;
}) {
  const [aberto, setAberto] = useState(false);
  const [focar, setFocar] = useState(0);
  const [comConvite, setComConvite] = useState(Boolean(convite));
  // o painel dos filtros (em AbasDaLinha) aberto: o ícone fica marcado (tocar de novo fecha)
  const filtrosAbertos = useSyncExternalStore(assinarFiltrosDaLinha, filtrosDaLinhaAbertos, () => false);

  // conta uma vez por dia: volta em 7 dias, até 3 vezes (o servidor lê o cookie)
  function contarConvite() {
    const atual = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_CONVITE_RECADO}=([^;]*)`))?.[1];
    const lido = atual ? decodeURIComponent(atual) : null;
    if (conviteRecadoContadoHoje(lido, Date.now())) return;
    const valor = valorConviteRecadoFechado(lido, Date.now());
    document.cookie = `${COOKIE_CONVITE_RECADO}=${encodeURIComponent(valor)}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
  }
  // o convite aparece uma vez: mostrado, já conta (na próxima abertura da home, não volta)
  useEffect(() => {
    if (convite) contarConvite();
  }, [convite]);
  // "Agora não": some na hora
  function fecharConvite() {
    contarConvite();
    setComConvite(false);
  }
  // o "Postar" do alto (BotaoPostar) abre e fecha o campo; ao abrir, o cursor vai para ele
  useEffect(() => {
    const alternar = () => {
      if (!recadoAberto) setFocar((n) => n + 1);
      setAberto((a) => !a);
    };
    window.addEventListener(EVENTO_RECADO, alternar);
    return () => window.removeEventListener(EVENTO_RECADO, alternar);
  }, []);
  useEffect(() => {
    recadoAberto = aberto;
    window.dispatchEvent(new Event(EVENTO_ESTADO_RECADO));
  }, [aberto]);
  const id = useId();
  return (
    <>
      <div className="flex items-center gap-2 lg:hidden">
        <div className="min-w-0 flex-1">{busca}</div>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(EVENTO_FILTROS))}
          aria-expanded={filtrosAbertos}
          data-abre-filtros
          title={filtrosAbertos ? "Fechar os filtros" : "Filtros"}
          className={`relative grid size-12 shrink-0 place-items-center rounded-pill border text-ink sm:hidden ${
            filtrosAbertos ? "border-ink bg-surface-300" : "border-line bg-surface-200 hover:bg-surface-300"
          }`}
        >
          <SlidersHorizontal aria-hidden className="size-[18px]" />
          <span className="sr-only">Filtros</span>
          {mudados > 0 && (
            <span className="absolute -top-1 -right-1 min-w-5 rounded-pill bg-ink px-1.5 text-center text-caption leading-5 text-surface-100">
              {mudados}
              <span className="sr-only"> {mudados === 1 ? "mudado" : "mudados"}</span>
            </span>
          )}
        </button>
        {recado && (
          <button
            type="button"
            aria-expanded={aberto}
            aria-controls={id}
            onClick={() => {
              if (!aberto) setFocar((n) => n + 1);
              setAberto(!aberto);
            }}
            className={`inline-flex h-12 shrink-0 items-center gap-1.5 rounded-pill border px-3.5 text-label transition-colors ${
              aberto ? "border-ink bg-ink text-surface-100" : "border-line bg-surface-200 text-ink hover:bg-surface-300"
            }`}
          >
            <PenLine aria-hidden className="size-[18px]" />
            Postar
            <span className="sr-only">: escrever um post para quem está perto</span>
          </button>
        )}
      </div>
      {recado && convite && comConvite && (
        <ConviteRecado
          texto={convite}
          aoFechar={fecharConvite}
          aoEscrever={() => {
            setComConvite(false);
            setAberto(true);
            setFocar((n) => n + 1);
          }}
        />
      )}
      {recado && (
        <div id={id} className={aberto ? "" : soBotao ? "hidden" : "max-lg:hidden"}>
          {recado.autorTipo && recado.autorTipo !== "pessoa" ? (
            // quem contrata: a novidade dos modelos "Estamos contratando" e "Bastidores"
            <DicaDeNovidade chave="posts-empresa" logado>
              <EscreverRecado {...recado} focar={focar} aoEnviar={() => setComConvite(false)} />
            </DicaDeNovidade>
          ) : (
            <EscreverRecado {...recado} focar={focar} aoEnviar={() => setComConvite(false)} />
          )}
        </div>
      )}
    </>
  );
}
