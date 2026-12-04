/**
 * Força, Indicar e Conectar no rodapé do post: pequenos e sem borda, como o Comentar e o Indicar embaixo da vaga
 * (acao-do-feed.ts), para o post conversar com o resto da linha do tempo (04/12/2026: com a borda, a Força parecia o
 * botão principal da tela). Um pouco mais altos que os da vaga: são os únicos botões do cartão.
 */
export const ACAO_DO_POST =
  "relative z-10 inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-[13px] leading-[18px] font-semibold whitespace-nowrap transition-colors";

/** A cor de quem ainda não tocou: apagada, acende ao passar o mouse. */
export const ACAO_DO_POST_SOLTA = "text-ink-muted hover:bg-surface-300 hover:text-ink";
