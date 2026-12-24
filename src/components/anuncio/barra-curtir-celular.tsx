"use client";

import { ExternalLink, Heart, Lock, Mail, MessageCircle, PartyPopper } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * No celular, o "Quero esta vaga" fica sempre à vista: enquanto o botão do quadro "Quer se candidatar?" está fora
 * da tela, uma barra fixa aparece em cima da barra de baixo, e some quando o botão aparece. O botão
 * rola até o quadro (que tem a mensagem e as perguntas), em vez de curtir direto. No computador
 * (lg), o quadro já fica fixo na coluna ao lado: a barra não aparece.
 */
export function BarraCurtirCelular({
  alvo,
  titulo,
  valor,
  status,
  servico,
  noSite = false,
  whatsapp = false,
  email = false,
  interesse = false,
  soEstudantes = null,
}: {
  /**
   * a vaga de estágio e quem não estuda agora (migração 20271213120000): o botão aparece apagado, e o toque leva ao
   * aviso do estudo (o id dele), com o "Voltei a estudar"
   */
  soEstudantes?: string | null;
  /** o id do quadro do celular */
  alvo: string;
  titulo: string;
  valor: string;
  /** a curtida de quem vê (null: ainda não curtiu) */
  status: string | null;
  servico: boolean;
  /** a candidatura é no site da empresa: o botão leva ao quadro com o "Candidatar no site da empresa" */
  noSite?: boolean;
  /** a vaga vista no Instagram (migração 20280130120000): a candidatura é o WhatsApp do post */
  whatsapp?: boolean;
  /** a vaga vista só com o e-mail (migração 20280213120000) */
  email?: boolean;
  /** demonstrou interesse sem currículo: ainda não é candidatura (migração 20271212120000) */
  interesse?: boolean;
}) {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const quadro = document.getElementById(alvo);
    if (!quadro) return;
    // o botão do quadro, não o quadro (04/12/2026): ao abrir a página, o alto do quadro aparece e o botão fica embaixo
    // da tela; olhando o quadro, a barra não aparecia, e o botão de candidatura não estava à vista
    const botao = quadro.querySelector<HTMLElement>("[data-acao-principal]") ?? quadro;
    const observador = new IntersectionObserver(([e]) => setVisivel(!e.isIntersecting), {
      // a barra de baixo e a própria barra tapam o fim da tela
      rootMargin: "0px 0px -128px 0px",
    });
    observador.observe(botao);
    return () => observador.disconnect();
  }, [alvo]);

  // o botão do Chat sobe para não ficar por cima da barra
  useEffect(() => {
    const raiz = document.documentElement;
    if (visivel) raiz.dataset.barraCurtir = "1";
    else delete raiz.dataset.barraCurtir;
    return () => {
      delete raiz.dataset.barraCurtir;
    };
  }, [visivel]);

  // dispensada ou desfeita: o quadro explica, e não há o que fazer pela barra
  if (status !== null && status !== "pendente" && status !== "match") return null;

  function irAoQuadro() {
    const quadro = document.getElementById(soEstudantes ?? alvo);
    if (!quadro) return;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    quadro.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "center" });
  }

  const rotulo = noSite
    ? null
    : status === "match"
      ? "Deu match"
      : status === "pendente"
        ? servico
          ? "Pedido enviado"
          : interesse
            ? "Interesse enviado"
            : "Me candidatei"
        : null;

  return (
    <div
      aria-hidden={!visivel}
      inert={!visivel}
      className={`fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-surface-200/95 px-4 py-2.5 backdrop-blur-md transition-[transform,opacity] duration-200 motion-reduce:transition-none md:bottom-0 md:pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:hidden ${
        visivel ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <div className="mx-auto flex max-w-2xl items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-label">{titulo}</p>
          <p className={`truncate text-body-sm ${soEstudantes ? "font-semibold text-terra-text" : "text-ink-muted"}`}>
            {soEstudantes ? "Só para quem está estudando" : valor}
          </p>
        </div>
        {soEstudantes && !rotulo ? (
          // apagado, mas tocável: leva ao aviso, que explica e tem o "Voltei a estudar"
          <button
            type="button"
            onClick={irAoQuadro}
            aria-disabled="true"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-pill bg-surface-300 px-5 text-label text-ink-muted"
          >
            <Lock aria-hidden className="size-4" />
            {servico ? "Quero contratar" : "Quero esta vaga"}
            <span className="sr-only">: só para quem está estudando. Toque para ver o aviso.</span>
          </button>
        ) : rotulo ? (
          <button
            type="button"
            onClick={irAoQuadro}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-pill px-4 text-label ${
              status === "match"
                ? "bg-cerrado text-on-cerrado"
                : "border border-line-strong text-ink hover:bg-surface-300"
            }`}
          >
            {status === "match" ? (
              <PartyPopper aria-hidden className="size-4" />
            ) : (
              <Heart aria-hidden className="size-4 fill-current text-like" />
            )}
            {rotulo}
          </button>
        ) : noSite ? (
          <button
            type="button"
            onClick={irAoQuadro}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-pill bg-terra px-5 text-label text-on-terra hover:bg-terra-hover"
          >
            {whatsapp ? "Chamar no WhatsApp" : email ? "Mandar por e-mail" : "Candidatar no site"}
            {whatsapp ? (
              <MessageCircle aria-hidden className="size-4" />
            ) : email ? (
              <Mail aria-hidden className="size-4" />
            ) : (
              <ExternalLink aria-hidden className="size-4" />
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={irAoQuadro}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-pill bg-like px-5 text-label text-on-like hover:brightness-110"
          >
            <Heart aria-hidden className="size-4" />
            {servico ? "Quero contratar" : "Quero esta vaga"}
          </button>
        )}
      </div>
    </div>
  );
}
