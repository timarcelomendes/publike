import { createLucideIcon } from "lucide-react";

/**
 * O troféu do Desafio Publike (07/12/2026, Marcelo: "o ícone pode ser mais bonito?"). Desenhado na grade do lucide
 * (24, traço 2, pontas redondas), mais leve que o Trophy: copa de fundo redondo, alças pequenas, haste e pedestal. Na
 * barra de baixo, com a aba aberta (`aria-current`), a copa fica dourada, como a dourada que o desafio dá.
 */
export const TrofeuDoDesafio = createLucideIcon("trofeu-do-desafio", [
  ["path", { d: "M6 2.5h12V9a6 6 0 0 1-12 0Z", className: "[[aria-current=page]_&]:fill-ipe", key: "copa" }],
  ["path", { d: "M6 5.5H4.5A1.5 1.5 0 0 0 3 7v.5a4.5 4.5 0 0 0 3.8 4.5", key: "alca-esquerda" }],
  ["path", { d: "M18 5.5h1.5A1.5 1.5 0 0 1 21 7v.5a4.5 4.5 0 0 1-3.8 4.5", key: "alca-direita" }],
  ["path", { d: "M12 15v2.5", key: "haste" }],
  ["rect", { x: "7.5", y: "17.5", width: "9", height: "4", rx: "1.2", key: "pedestal" }],
]);
