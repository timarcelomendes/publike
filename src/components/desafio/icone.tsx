import { createLucideIcon } from "lucide-react";

/**
 * O ícone do Desafio Publike: duas cartas em leque, a da frente com a estrela. Desenhado na grade do lucide (24, traço
 * 2). Era um troféu (07/12/2026, Marcelo: "o ícone pode ser mais bonito?"); com o desafio virando jogo de cartas, virou
 * cartas (Marcelo: "talvez o troféu por cartas fique mais intuitivo no ícone"). A carta da frente tem o fundo da barra,
 * para cobrir a de trás; na aba aberta (`aria-current`), ela fica dourada, como a dourada que o desafio dá.
 */
export const IconeDoDesafio = createLucideIcon("cartas-do-desafio", [
  ["rect", { x: "3.5", y: "4", width: "11", height: "15", rx: "2", transform: "rotate(-10 9 11.5)", key: "de-tras" }],
  [
    "rect",
    {
      x: "9.5",
      y: "5",
      width: "11",
      height: "15",
      rx: "2",
      transform: "rotate(10 15 12.5)",
      className: "fill-surface-200 [[aria-current=page]_&]:fill-ipe",
      key: "da-frente",
    },
  ],
  [
    "path",
    {
      d: "M15 9.5l.79 1.91 2.06.16-1.57 1.35.48 2.01L15 13.85l-1.76 1.08.48-2.01-1.57-1.35 2.06-.16Z",
      fill: "currentColor",
      strokeWidth: "0.8",
      transform: "rotate(10 15 12.5)",
      key: "estrela",
    },
  ],
]);
