// Os filtros da tela Candidatos (lib/filtros-da-mesa.ts; Marcelo: "precisa melhorar o filtro de vagas" e "se tiver
// como mostrar e ocultar"): o `?curriculo=` que vale e a frase do que está na tela, que fica à vista com os filtros
// fechados. Roda com `npx tsx scripts/testar-filtros-da-mesa.ts`.

import { filtroDoCurriculo, fraseDosFiltros, textoDaFrase } from "../src/lib/filtros-da-mesa";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}
function frase(nome: string, f: Parameters<typeof fraseDosFiltros>[0], esperado: string) {
  const texto = textoDaFrase(fraseDosFiltros(f));
  conferir(texto === esperado, nome, { texto, esperado });
}

// o que vale no endereço
conferir(filtroDoCurriculo("com") === "com", "com");
conferir(filtroDoCurriculo("sem") === "sem", "sem");
conferir(filtroDoCurriculo("todos") === null, "outro valor é sem filtro");
conferir(filtroDoCurriculo(undefined) === null, "sem o parâmetro");

// sem filtro
frase("todos", { mostrando: 21, total: 21, vaga: null, curriculo: null }, "Mostrando todos os 21 candidatos.");
frase("um só", { mostrando: 1, total: 1, vaga: null, curriculo: null }, "Mostrando 1 candidato.");
frase("ninguém", { mostrando: 0, total: 0, vaga: null, curriculo: null }, "Ninguém se candidatou ainda.");

// com filtro: quantos de quantos e por quê
frase(
  "vaga e currículo (o exemplo do canvas)",
  { mostrando: 6, total: 21, vaga: "Assistente contábil", curriculo: "com" },
  "Mostrando 6 de 21 candidatos: da vaga Assistente contábil, só quem mandou currículo.",
);
frase(
  "só a vaga",
  { mostrando: 11, total: 21, vaga: "Assistente contábil", curriculo: null },
  "Mostrando 11 de 21 candidatos: da vaga Assistente contábil.",
);
frase(
  "na aba da vaga, só quem ainda não mandou",
  { mostrando: 5, total: 11, vaga: null, curriculo: "sem" },
  "Mostrando 5 de 11 candidatos: só quem ainda não mandou currículo.",
);
frase(
  "ninguém passa no filtro",
  { mostrando: 0, total: 1, vaga: null, curriculo: "com" },
  "Mostrando 0 de 1 candidato: só quem mandou currículo.",
);

// os números vão em negrito: ficam sozinhos no meio
const partes = fraseDosFiltros({ mostrando: 6, total: 21, vaga: "Secretária", curriculo: "com" });
conferir(partes.numeros === "6 de 21" && partes.antes === "Mostrando ", "o meio é só o número", partes);

console.log(`${total - falhas} de ${total} conferências passaram.`);
if (falhas) process.exit(1);
