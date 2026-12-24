"use client";

import { Check, Clock, Handshake, Unlock, UserPlus } from "lucide-react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { TextoDoErro } from "@/components/ui/texto-do-erro";
import { chamarAcao } from "@/lib/acao-segura";
import { pedirConexao } from "@/lib/acoes/conexoes";
import { caminhoConexao, type EstadoConexao } from "@/lib/conexoes";
import { caminhoConversa } from "@/lib/conversas";

// "rodape": sem borda e discreto, como a Força e o Indicar no rodapé do post (acao-do-post.ts); "pilula": pequeno e
// com borda, numa lista apertada (Contratando, na home).
const JEITOS = {
  rodape: "min-h-9 px-2.5 text-[13px] leading-[18px] font-semibold hover:bg-surface-300",
  pilula: "h-8 border border-line-strong px-3 text-body-sm font-semibold hover:bg-surface-300",
  // só o ícone, numa linha com o nome (as listas dos lados da home)
  icone: "size-8 justify-center border border-line-strong hover:bg-surface-300",
};

/**
 * Conectar com uma conta num lugar apertado (rodapé do recado, lista de quem está contratando).
 * O pedido sai direto, sem recado; depois o botão diz como ficou: pedido enviado, para responder
 * ou conectados (leva à conversa). No rodapé, no celular bem estreito, fica só o ícone.
 */
export function BotaoConectarCompacto({
  outro,
  estado: inicial,
  voltar,
  jeito = "rodape",
}: {
  outro: { id: string; nome: string; tipo: string };
  estado: EstadoConexao | null;
  /** para onde voltar depois de entrar na conta */
  voltar: string;
  jeito?: keyof typeof JEITOS;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  // pessoa: o primeiro nome; empresa: o nome inteiro
  const nome = outro.tipo === "pessoa" ? outro.nome.split(" ")[0] : outro.nome;
  const base = `relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-pill whitespace-nowrap transition-colors disabled:opacity-60 ${JEITOS[jeito]}`;
  // no rodapé do post, só num celular bem estreito fica só o ícone (os botões pequenos cabem na linha com o nome)
  const texto = jeito === "rodape" ? "max-[359px]:sr-only" : jeito === "icone" ? "sr-only" : "";
  const icone = "size-4";
  const dica = jeito === "icone" ? `Conectar com ${nome}` : undefined;
  // depois do pedido, na pílula: só o texto (é um estado, não uma ação)
  const estadoBase =
    jeito === "pilula"
      ? "relative z-10 inline-flex h-8 shrink-0 items-center gap-1.5 px-1 text-body-sm font-semibold whitespace-nowrap"
      : jeito === "icone"
        ? "relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-pill"
        : base;

  if (estado?.status === "recusada") return null;

  if (estado?.status === "aceita") {
    return (
      <Link
        href={caminhoConversa(outro.id)}
        className={`${estadoBase} text-cerrado-text hover:underline hover:underline-offset-2`}
      >
        <Check aria-hidden className={icone} />
        <span className={texto}>Conectado</span>
        <span className="sr-only"> com {nome}: conversar</span>
      </Link>
    );
  }

  if (estado?.status === "pendente" && !estado.pedi) {
    return (
      <Link
        href={caminhoConexao(outro.id)}
        className={`${estadoBase} ${
          // só o ícone: a bolinha terra respira e as mãos se apertam (chama para responder)
          jeito === "icone"
            ? "pk-halo bg-terra text-on-terra transition-colors hover:bg-terra-hover"
            : "text-terra-text hover:underline hover:underline-offset-2"
        }`}
      >
        <Handshake aria-hidden className={`${icone} ${jeito === "icone" ? "pk-aperto" : ""}`} />
        <span className={texto}>Responder pedido</span>
        <span className="sr-only"> de {nome}</span>
      </Link>
    );
  }

  // o pedido saiu com o contato liberado (o plano de quem pediu): os contatos e a conversa ficam na conexão
  if (estado?.status === "pendente" && estado.contato) {
    return (
      <Link
        href={caminhoConexao(outro.id)}
        className={`${estadoBase} text-cerrado-text hover:underline hover:underline-offset-2`}
      >
        <Unlock aria-hidden className={icone} />
        <span className={texto}>Contato liberado</span>
        <span className="sr-only"> de {nome}: ver o WhatsApp, o e-mail e a conversa</span>
      </Link>
    );
  }

  if (estado?.status === "pendente") {
    return (
      <span role="status" className={`${estadoBase} pointer-events-none text-ink-muted`}>
        <Clock aria-hidden className={icone} />
        <span className={texto}>Pedido enviado</span>
      </span>
    );
  }

  return (
    <span className="relative z-10 flex flex-col items-start">
      <button
        type="button"
        disabled={pendente}
        title={dica}
        onClick={() =>
          iniciar(async () => {
            setErro(null);
            const r = await chamarAcao(() => pedirConexao(outro.id, null, voltar));
            if (r.ok) return setEstado(r.estado);
            if ("ir" in r && r.ir?.startsWith("/entrar")) return router.push(r.ir);
            setErro(r.erro);
          })
        }
        className={`${base} ${jeito === "rodape" ? "text-ink-muted hover:text-ink" : "text-ink"}`}
      >
        <UserPlus aria-hidden className={icone} />
        <span className={texto}>{pendente ? "Enviando…" : "Conectar"}</span>
        <span className="sr-only"> com {nome}</span>
      </button>
      {erro && (
        <span role="alert" className="mt-1 text-body-sm text-danger">
          <TextoDoErro texto={erro} />
        </span>
      )}
    </span>
  );
}
