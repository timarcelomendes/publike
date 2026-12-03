// O nome do "Como você se chama?" (03/12/2026). Rode: npx tsx scripts/testar-nome-de-pessoa.ts
import { nomeDePessoa } from "../src/lib/nome-de-pessoa";

const casos: [string, string | null][] = [
  ["Ana Paula Souza", "Ana Paula Souza"],
  ["ANA PAULA SOUZA", "Ana Paula Souza"],
  ["ana paula souza", "Ana Paula Souza"],
  ["⭐ Ana Souza ⭐", "Ana Souza"],
  ["Ana Souza 🙏🏽✨", "Ana Souza"],
  ["  joão   da silva  ", "João da Silva"],
  ["MARIA DOS SANTOS E SILVA", "Maria dos Santos e Silva"],
  ["Ana-Clara D'Ávila", "Ana-Clara D'Ávila"],
  ["Zé Maria", "Zé Maria"],
  ["~Aninha~ Lopes!!", "Aninha Lopes"],
  ["Aninha", null],
  ["⭐⭐⭐", null],
  ["Ana 62999990000", null],
  ["ana@gmail.com", null],
  ["A B", null],
  ["Aaaa Bbbb", null],
  ["Da Silva", null],
  ["", null],
];
let falhas = 0;
for (const [entrada, esperado] of casos) {
  const r = nomeDePessoa(entrada);
  const obtido = "nome" in r ? r.nome : null;
  const ok = obtido === esperado;
  if (!ok) falhas++;
  console.log(`${ok ? "✓" : "✗"} "${entrada}" → ${"nome" in r ? r.nome : `recusado: ${r.erro}`}${ok ? "" : ` (esperado ${esperado ?? "recusar"})`}`);
}
console.log(falhas ? `${falhas} falha(s)` : "tudo certo");
process.exit(falhas ? 1 : 0);
