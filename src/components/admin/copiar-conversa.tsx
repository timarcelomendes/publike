"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { horaDaMensagem, separarBotoes } from "./conversa-whatsapp-visual";

type Mensagem = { de: "pessoa" | "robo" | "equipe"; texto: string; em: string };

const DATA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });

/**
 * A conversa inteira em texto, para colar no chat do Claude, num e-mail ou num relatório (Marcelo, 10/12/2026): o nome,
 * a data de cada dia, a hora, quem falou e os botões que foram junto.
 */
export function textoDaConversa(nome: string | null, final: string | null, mensagens: Mensagem[]) {
  const quem = (m: Mensagem) => (m.de === "pessoa" ? nome || "Pessoa" : m.de === "equipe" ? "Equipe" : "Publike (automático)");
  const linhas = [[nome || "Sem nome", final].filter(Boolean).join(" · ")];
  let diaAntes = "";
  for (const m of mensagens) {
    const dia = DATA.format(new Date(m.em));
    if (dia !== diaAntes) {
      linhas.push("", `— ${dia} —`);
      diaAntes = dia;
    }
    const { texto, botoes } = m.de === "pessoa" ? { texto: m.texto, botoes: [] as string[] } : separarBotoes(m.texto);
    linhas.push(`[${horaDaMensagem(m.em)}] ${quem(m)}: ${texto}`);
    if (botoes.length) linhas.push(`   Botões: ${botoes.join(" · ")}`);
  }
  return linhas.join("\n");
}

/** "Copiar conversa": todo o histórico, em texto, na área de transferência. */
export function CopiarConversa({
  nome,
  final,
  mensagens,
  compacto = false,
}: {
  nome: string | null;
  final: string | null;
  mensagens: Mensagem[];
  /** só o ícone (a janela flutuante, com pouco espaço) */
  compacto?: boolean;
}) {
  const [estado, setEstado] = useState<"pronto" | "copiado" | "falhou">("pronto");
  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoDaConversa(nome, final, mensagens));
      setEstado("copiado");
    } catch {
      setEstado("falhou");
    }
    window.setTimeout(() => setEstado("pronto"), 2500);
  }
  const rotulo = estado === "copiado" ? "Copiada" : estado === "falhou" ? "Não copiou" : "Copiar conversa";
  return (
    <button
      type="button"
      onClick={copiar}
      disabled={!mensagens.length}
      title="Copiar todo o histórico em texto"
      aria-label={compacto ? rotulo : undefined}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-pill border border-line-strong bg-surface-200 text-label hover:bg-surface-100 disabled:opacity-50 ${
        compacto ? "w-9 justify-center" : "px-3"
      }`}
    >
      {estado === "copiado" ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      {!compacto && <span aria-live="polite">{rotulo}</span>}
    </button>
  );
}
