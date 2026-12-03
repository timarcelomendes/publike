// O "Você quis dizer...?" do e-mail (03/12/2026): os erros de digitação das contas que nunca confirmaram o e-mail e os
// endereços certos, que nunca mudam. Rode: npx tsx scripts/testar-email-corrigido.ts
import { emailCorrigido } from "../src/lib/email-valido";

const casos: [string, string | null][] = [
  // os 6 endereços das contas que não confirmaram (03/12/2026), com o nome trocado
  ["maria@gamil.com", "maria@gmail.com"],
  ["maria@gmail.con", "maria@gmail.com"],
  ["maria@gmail.com.br", "maria@gmail.com"],
  ["maria@126gmail.com", "maria126@gmail.com"],
  ["rh@saccaria.gmail.com", "rh@gmail.com"],
  ["rh@casafina.con", "rh@casafina.com"],
  ["rh@casafina.con.br", "rh@casafina.com.br"],
  // outros erros
  ["joao@gmsil.com", "joao@gmail.com"],
  ["joao@hotmeil.com", "joao@hotmail.com"],
  ["joao@hotmail.con.br", "joao@hotmail.com.br"],
  ["joao@outlook.comm", "joao@outlook.com"],
  ["joao@icloud.con", "joao@icloud.com"],
  ["joao@yahoo.com.vr", "joao@yahoo.com.br"],
  ["joao@empresa.combr", "joao@empresa.com.br"],
  [" Joao@Gamil.com ", "joao@gmail.com"],
  // certos: não mudam (os domínios de verdade das contas do Publike em 03/12/2026)
  ["rh@discente.ufg.br", null],
  ["rh@crescereconsultoria.com", null],
  ["rh@planning.com.br", null],
  ["rh@simbiosadm.com.br", null],
  ["rh@qualifoco.com", null],
  ["rh@mac5.net.br", null],
  ["rh@servipromo.com.br", null],
  ["rh@focusdata.io", null],
  ["rh@checkupdf.com.br", null],
  ["rh@publike.org", null],
  ["rh@lavieconsultoria.com", null],
  ["rh@apoiarh.com.br", null],
  ["rh@yahoo.com", null],
  ["rh@sallo.com.br", null],
  ["rh@secria.me", null],
  ["rh@hidraulicabrasil.com.br", null],
  ["rh@uniterh.com", null],
  ["rh@saccaria.com.br", null],
  ["rh@cideestagio.com.br", null],
  ["rh@alloha.com", null],
  ["rh@kipaodocerrado.com.br", null],
  ["rh@unimedcerrado.coop.br", null],
  ["rh@adecco.com", null],
  ["rh@funcionalrh.com", null],
  ["rh@pirralhos.com.br", null],
  ["rh@atualcargas.com.br", null],
  ["rh@regralogistica.com.br", null],
  ["rh@meetrecruta.com", null],
  ["rh@eqgrupo.com.br", null],
  ["rh@omnihospitalar.com.br", null],
  ["rh@geoplas.com.br", null],
  ["rh@knap.com.br", null],
  ["rh@eticarh.com.br", null],
  ["rh@liveoficial.com.br", null],
  ["rh@azurepack.com.br", null],
  ["rh@gmail.com", null],
  ["rh@hotmail.com", null],
  ["rh@icloud.com", null],
  ["rh@outlook.com", null],
  ["rh@yahoo.com.br", null],
  ["maria@gmail.com", null],
  ["maria@hotmail.com.br", null],
  ["maria@yahoo.com.br", null],
  ["maria@uol.com.br", null],
  ["maria@bol.com.br", null],
  ["contato@publike.org", null],
  ["rh@construtorahorizonte.com.br", null],
  ["rh@unimedcerrado.coop.br", null],
  ["a@b.co", null],
  ["maria@gmail.co", "maria@gmail.com"],
  ["sem-arroba", null],
  ["maria@", null],
];
let falhas = 0;
for (const [entrada, esperado] of casos) {
  const obtido = emailCorrigido(entrada);
  const ok = obtido === esperado;
  if (!ok) falhas++;
  console.log(`${ok ? "✓" : "✗"} ${entrada.trim()} → ${obtido ?? "(fica como está)"}${ok ? "" : ` (esperado ${esperado ?? "nada"})`}`);
}
console.log(falhas ? `${falhas} falha(s)` : "tudo certo");
process.exit(falhas ? 1 : 0);
