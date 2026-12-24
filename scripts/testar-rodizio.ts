// O rodízio do robô das filas (src/lib/rodizio.ts), sem banco: cada tarefa roda na frequência dela, as voltas ficam
// parecidas (nenhuma junta todas), a volta da reserva faz tudo e a rota pergunta sempre na mesma ordem.
// Roda com `npx tsx scripts/testar-rodizio.ts` (sai com erro se algo mudou).

import { readFileSync } from "node:fs";
import { rodizio } from "../src/lib/rodizio";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (ok) return;
  falhas++;
  console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
}

// os intervalos de verdade, na ordem em que a rota pergunta
const rota = readFileSync("src/app/api/filas/route.ts", "utf8");
const intervalos = [...rota.matchAll(/(?:aCada\(|daVez\()(\d+)/g)].map((m) => Number(m[1]));
conferir(intervalos.length > 50, "a rota põe as tarefas no rodízio", intervalos.length);
conferir(
  intervalos.every((n) => n >= 2 && 60 % n === 0),
  "todo intervalo divide a hora (a tarefa de 7 em 7 minutos mudaria de minuto sem ninguém ver)",
  intervalos.filter((n) => n < 2 || 60 % n !== 0),
);

// uma hora de voltas, a partir de um minuto qualquer
const COMECO = Date.parse("2026-12-24T11:07:13Z");
const vezes = intervalos.map(() => 0);
const porVolta: number[] = [];
for (let v = 0; v < 60; v++) {
  const daVez = rodizio(COMECO + v * 60_000);
  let feitas = 0;
  intervalos.forEach((cada, i) => {
    if (!daVez(cada)) return;
    vezes[i]++;
    feitas++;
  });
  porVolta.push(feitas);
}
conferir(
  vezes.every((n, i) => n === 60 / intervalos[i]),
  "em uma hora, cada tarefa roda 60 / intervalo vezes",
  vezes.map((n, i) => [intervalos[i], n]).filter(([c, n]) => n !== 60 / c),
);
const media = porVolta.reduce((a, b) => a + b, 0) / 60;
conferir(Math.max(...porVolta) <= media * 2.2, "nenhuma volta junta tarefas demais", { media, maior: Math.max(...porVolta) });
conferir(media < intervalos.length / 5, "a volta comum faz menos de um quinto das tarefas", { media, de: intervalos.length });

// a reserva do GitHub (?tudo=1) faz todas
const todas = rodizio(COMECO, true);
conferir(intervalos.every((n) => todas(n)), "com tudo, todas rodam");
// a mesma volta chamada duas vezes no mesmo minuto dá a mesma resposta
const a = rodizio(COMECO);
const b = rodizio(COMECO + 20_000);
conferir(intervalos.every((n) => a(n) === b(n)), "no mesmo minuto, a resposta é a mesma");
// o que tem gente esperando fica fora do rodízio
for (const f of ["revisarAnunciosPendentes(20)", "enviarEmailsPendentes(20)", "enviarPushPendentes(50)", "enviarWhatsappPendentes(30)"]) {
  const linha = rota.split("\n").find((l) => l.includes(f) && l.includes("await")) ?? "";
  conferir(Boolean(linha) && !/aCada|daVez/.test(linha), `${f} roda em toda volta`, linha);
}

console.log(falhas ? `${falhas} de ${total} conferências falharam` : `${total} conferências, tudo certo (média de ${media.toFixed(1)} de ${intervalos.length} tarefas por volta)`);
process.exit(falhas ? 1 : 0);
