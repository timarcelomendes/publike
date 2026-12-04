/**
 * Os começos que os modelos do post põem no campo (escrever-recado.tsx). Dois deles são meia frase: "Procuro trabalho
 * de " pede o trabalho e "Dica para quem procura trabalho: " pede a dica. Postados sozinhos, o post fica pela metade
 * (em 04/12/2026, 5 dos 11 posts "Procuro trabalho" no ar eram só "Procuro trabalho de").
 */
export const COMECO_PROCURO = "Procuro trabalho de ";
export const COMECO_DICA = "Dica para quem procura trabalho: ";

/** Sem os espaços e a pontuação do fim, em minúsculas: "Procuro trabalho de." e "procuro trabalho de" são iguais. */
function semPontaSolta(texto: string) {
  return texto
    .trim()
    .replace(/[\s.,;:!?…-]+$/u, "")
    .toLocaleLowerCase("pt-BR");
}

/** O post que ficou só com o começo do modelo: o que falta escrever (o aviso), ou null quando está completo. */
export function postPelaMetade(texto: string): string | null {
  const t = semPontaSolta(texto);
  if (t === semPontaSolta(COMECO_PROCURO)) return "Complete o post: escreva que trabalho você procura.";
  if (t === semPontaSolta(COMECO_DICA)) return "Complete a dica: escreva o que você quer contar.";
  return null;
}
