// O post que ficou só com o começo do modelo ("Procuro trabalho de"), 04/12/2026: o aviso para completar e o que a
// validação recusa. Rode: npx tsx scripts/testar-post-pela-metade.ts
import { COMECO_DICA, COMECO_PROCURO, postPelaMetade } from "../src/lib/modelos-do-post";
import { lerRecado } from "../src/lib/validacao";

// o texto e se ele está pela metade
const casos: [string, boolean][] = [
  [COMECO_PROCURO, true],
  [COMECO_DICA, true],
  ["Procuro trabalho de", true],
  ["procuro trabalho de.", true],
  ["  PROCURO TRABALHO DE  \n", true],
  ["Procuro trabalho de…", true],
  ["Dica para quem procura trabalho", true],
  ["Dica para quem procura trabalho:   ", true],
  ["Procuro trabalho de auxiliar de cozinha", false],
  ["Procuro trabalho de diarista, tenho experiência", false],
  ["Procuro trabalho", false],
  ["Dica para quem procura trabalho: chegue cedo", false],
  // o "contratando" sozinho é uma frase inteira (e o post leva a vaga junto)
  ["Estou contratando! ", false],
  ["Estamos contratando! ", false],
  ["Bom dia!", false],
];
let falhas = 0;
for (const [texto, esperado] of casos) {
  const obtido = postPelaMetade(texto) !== null;
  const ok = obtido === esperado;
  if (!ok) falhas++;
  console.log(`${ok ? "✓" : "✗"} ${JSON.stringify(texto)} → ${obtido ? "pela metade" : "completo"}`);
}

// a validação do post recusa com o aviso e aceita o texto completo
function ler(texto: string, modelo = "procuro") {
  const dados = new FormData();
  dados.set("texto", texto);
  dados.set("modelo", modelo);
  return lerRecado(dados);
}
const recusado = ler(COMECO_PROCURO);
const aviso = recusado.success ? null : recusado.error.issues[0]?.message;
const okRecusa = aviso === "Complete o post: escreva que trabalho você procura.";
if (!okRecusa) falhas++;
console.log(`${okRecusa ? "✓" : "✗"} a validação recusa "${COMECO_PROCURO.trim()}" → ${aviso ?? "aceitou"}`);
const dica = ler(COMECO_DICA, "dica");
const avisoDica = dica.success ? null : dica.error.issues[0]?.message;
const okDica = avisoDica === "Complete a dica: escreva o que você quer contar.";
if (!okDica) falhas++;
console.log(`${okDica ? "✓" : "✗"} a validação recusa "${COMECO_DICA.trim()}" → ${avisoDica ?? "aceitou"}`);
const aceito = ler("Procuro trabalho de auxiliar de cozinha no Setor Bueno");
if (!aceito.success) falhas++;
console.log(`${aceito.success ? "✓" : "✗"} a validação aceita o post completo`);

console.log(falhas ? `${falhas} falha(s)` : "tudo certo");
process.exit(falhas ? 1 : 0);
