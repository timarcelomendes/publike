// O nome que a pessoa digita no "Como você se chama?" de quem entra pelo WhatsApp (03/12/2026, Marcelo: "o nome do
// WhatsApp tem muitas loucuras" e "É importante"): só letras, sem emoji nem símbolo, com nome e sobrenome e as
// maiúsculas no lugar ("ANA PAULA souza" vira "Ana Paula Souza"; "da", "de", "do", "das", "dos" e "e" ficam minúsculos).

const PARTICULAS = new Set(["da", "de", "do", "das", "dos", "e", "di", "du"]);

/** O nome arrumado, ou o motivo de não servir. */
export function nomeDePessoa(valor: unknown): { nome: string } | { erro: string } {
  const bruto = typeof valor === "string" ? valor.normalize("NFC") : "";
  if (/[0-9@/:]/.test(bruto)) return { erro: "Escreva só o seu nome, sem número, e-mail ou link." };
  // fora o que não é letra, espaço, hífen ou apóstrofo (emoji, símbolo, pontuação)
  const limpo = bruto
    .replace(/[^\p{L}\p{M}\s'’-]/gu, " ")
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/(^[\s'-]+|[\s'-]+$)/g, "")
    .trim();
  const palavras = limpo.split(" ").filter(Boolean);
  const nomes = palavras.filter((p) => !PARTICULAS.has(p.toLowerCase()));
  if (nomes.length < 2 || nomes.some((p) => p.replace(/['-]/g, "").length < 2)) {
    return { erro: "Escreva o nome e o sobrenome, como nos documentos." };
  }
  if (limpo.length > 80) return { erro: "Use no máximo 80 letras." };
  // uma letra repetida ("Aaaa Bbbb") não é nome
  if (nomes.some((p) => /^(.)\1+$/iu.test(p))) return { erro: "Escreva o seu nome de verdade." };
  const arrumado = palavras
    .map((p, i) => {
      const minusculo = p.toLocaleLowerCase("pt-BR");
      if (i > 0 && PARTICULAS.has(minusculo)) return minusculo;
      return minusculo.replace(/(^|[-'])(\p{L})/gu, (_t, s: string, l: string) => s + l.toLocaleUpperCase("pt-BR"));
    })
    .join(" ");
  return { nome: arrumado };
}
