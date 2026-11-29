// A conferência do CPF de quem publica vaga sem CNPJ (migração 20271029120000), sem a Didit e sem o banco: o CPF
// válido, a data, o nome que bate, a leitura da resposta da Didit, a cifra e o código. Roda com
// `npx tsx scripts/testar-cpf.ts` (sai com erro se algo mudou).

/* eslint-disable @typescript-eslint/no-explicit-any */

import { createRequire } from "node:module";

const exigir = createRequire(__filename);
const servidorSo = exigir.resolve("server-only");
exigir.cache[servidorSo] = { id: servidorSo, filename: servidorSo, loaded: true, exports: {} } as any;
process.env.CPF_CHAVE = "uma-chave-de-teste-com-mais-de-trinta-e-dois-caracteres";
process.env.DIDIT_API_KEY = "chave-falsa";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}

async function main() {
  const c = await import("../src/lib/cpf");
  const s = await import("../src/lib/servidor/conferir-cpf");

  // o CPF
  conferir(c.cpfValido("529.982.247-25"), "CPF válido com pontos");
  conferir(c.cpfValido("52998224725"), "CPF válido só números");
  conferir(!c.cpfValido("529.982.247-26"), "dígito errado");
  conferir(!c.cpfValido("111.111.111-11"), "todos iguais");
  conferir(!c.cpfValido("5299822472"), "curto");
  conferir(c.formatarCpf("52998224725") === "529.982.247-25", "formata o CPF", c.formatarCpf("52998224725"));
  conferir(c.formatarCpf("5299") === "529.9", "formata enquanto digita", c.formatarCpf("5299"));

  // a data
  const hoje = new Date("2026-11-29T12:00:00Z");
  conferir(c.nascimentoDoCampo("25/03/1990", hoje) === "1990-03-25", "dd/mm/aaaa", c.nascimentoDoCampo("25/03/1990", hoje));
  conferir(c.nascimentoDoCampo("1990-03-25", hoje) === "1990-03-25", "aaaa-mm-dd");
  conferir(c.nascimentoDoCampo("31/02/1990", hoje) === null, "31 de fevereiro não existe");
  conferir(c.nascimentoDoCampo("25/03/2030", hoje) === null, "no futuro");
  conferir(c.nascimentoDoCampo("25/03/1850", hoje) === null, "antes de 1900");
  conferir(c.formatarData("25031990") === "25/03/1990", "formata a data");

  // o nome
  conferir(c.nomeBate("Sueli Camargo Ferreira", "SUELI CAMARGO FERREIRA"), "nome igual, maiúscula");
  conferir(c.nomeBate("Sueli Ferreira", "Sueli Camargo Ferreira"), "sem o nome do meio");
  conferir(c.nomeBate("José da Silva", "JOSE DA SILVA"), "sem acento e com o 'da'");
  conferir(!c.nomeBate("Sueli", "Sueli Camargo Ferreira"), "só o primeiro nome não basta");
  conferir(!c.nomeBate("Maria Ferreira", "Sueli Camargo Ferreira"), "outro primeiro nome");
  conferir(!c.nomeBate("Sueli Souza Ferreira", "Sueli Camargo Ferreira"), "nome do meio trocado");
  conferir(!c.nomeBate("Sueli Camargo", "Sueli Camargo Ferreira"), "sem o último nome");

  // a resposta da Didit
  const casou = (dados: Record<string, unknown> = {}) => ({
    request_id: "req_01",
    validations: [
      {
        outcome_code: "MATCH",
        validation: { date_of_birth: "full_match", identification_number: "full_match" },
        source_data: { first_name: "SUELI", last_name: "CAMARGO FERREIRA", minor_under_18: false, ...dados },
      },
    ],
  });
  let r = s.lerRespostaDidit(casou(), "Sueli Camargo Ferreira");
  conferir(r.resultado === "conferido" && r.nome === "SUELI CAMARGO FERREIRA" && r.pedido === "req_01", "MATCH com o nome", r);
  r = s.lerRespostaDidit(casou(), "Maria Ferreira");
  conferir(r.resultado === "nao_bate" && r.motivo === "nome", "MATCH com outro nome: não bate", r);
  r = s.lerRespostaDidit(casou({ minor_under_18: true }), "Sueli Camargo Ferreira");
  conferir(r.resultado === "menor", "menor de 18", r);
  r = s.lerRespostaDidit(casou({ first_name: undefined, last_name: undefined }), "Sueli Camargo Ferreira");
  conferir(r.resultado === "conferido" && !r.nome, "MATCH sem o nome da Receita: vale o CPF e a data", r);
  r = s.lerRespostaDidit(
    { validations: [{ outcome_code: "PARTIAL_MATCH", validation: { date_of_birth: "no_match", identification_number: "full_match" } }] },
    "Sueli Ferreira",
  );
  conferir(r.resultado === "nao_bate" && r.motivo === "nascimento", "a data não bate", r);
  r = s.lerRespostaDidit(
    { validations: [{ outcome_code: "NO_MATCH", validation: { date_of_birth: "no_match", identification_number: "no_match" } }] },
    "Sueli Ferreira",
  );
  conferir(r.resultado === "nao_bate" && r.motivo === "cpf", "o CPF não existe", r);
  r = s.lerRespostaDidit({ validations: [{ outcome_code: "REGISTRY_UNAVAILABLE" }] }, "Sueli Ferreira");
  conferir(r.resultado === "indisponivel", "a Receita fora do ar", r);
  r = s.lerRespostaDidit({ validations: [{ outcome_code: "INVALID_INPUT" }] }, "Sueli Ferreira");
  conferir(r.resultado === "invalido", "dado inválido", r);
  r = s.lerRespostaDidit(null, "Sueli Ferreira");
  conferir(r.resultado === "indisponivel", "sem resposta", r);

  // a cifra e o código
  const cifrado = s.cifrarCpf("52998224725");
  conferir(!cifrado.includes("52998224725") && cifrado.startsWith("v1.") && cifrado.length <= 400, "o cifrado não mostra o CPF", cifrado);
  conferir(s.decifrarCpf(cifrado) === "52998224725", "decifra de volta");
  conferir(s.cifrarCpf("52998224725") !== cifrado, "cada cifra é diferente (o iv muda)");
  conferir(s.decifrarCpf(cifrado.replace(/.$/, (x) => (x === "A" ? "B" : "A"))) === null, "cifrado mexido não decifra");
  conferir(s.codigoDoCpf("52998224725") === s.codigoDoCpf("52998224725"), "o código é sempre o mesmo");
  conferir(/^[0-9a-f]{64}$/.test(s.codigoDoCpf("52998224725")), "o código tem 64 letras");
  conferir(s.codigoDoCpf("52998224725") !== s.codigoDoCpf("11144477735"), "CPFs diferentes, códigos diferentes");
  conferir(s.conferenciaPronta(), "pronta com as duas chaves");

  // a consulta, com o fetch de mentira: o pedido vai como a Didit pede
  const pedidos: { url: string; init: any }[] = [];
  globalThis.fetch = (async (url: string, init: any) => {
    pedidos.push({ url, init });
    return new Response(JSON.stringify(casou()), { status: 200, headers: { "content-type": "application/json" } });
  }) as any;
  r = await s.conferirNaReceita("52998224725", "1990-03-25", "Sueli Camargo Ferreira", "conta-1");
  const corpo = pedidos[0]?.init?.body as FormData | undefined;
  conferir(
    r.resultado === "conferido" &&
      pedidos[0]?.url === "https://verification.didit.me/v3/database-validation/" &&
      pedidos[0]?.init?.headers?.["x-api-key"] === "chave-falsa" &&
      corpo?.get("tax_number") === "52998224725" &&
      corpo?.get("date_of_birth") === "1990-03-25" &&
      corpo?.get("services") === "bra_cpf" &&
      corpo?.get("issuing_state") === "BRA",
    "o pedido à Didit",
    r,
  );
  globalThis.fetch = (async () => new Response("{}", { status: 503 })) as any;
  r = await s.conferirNaReceita("52998224725", "1990-03-25", "Sueli Camargo Ferreira", "conta-1");
  conferir(r.resultado === "indisponivel", "a Didit fora do ar", r);
  globalThis.fetch = (async () => {
    throw new Error("rede");
  }) as any;
  r = await s.conferirNaReceita("52998224725", "1990-03-25", "Sueli Camargo Ferreira", "conta-1");
  conferir(r.resultado === "indisponivel", "sem rede", r);

  console.log(falhas ? `${falhas} de ${total} conferências falharam.` : `${total} conferências, todas certas.`);
  if (falhas) process.exit(1);
}

void main();
