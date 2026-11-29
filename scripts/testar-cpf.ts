// A conferência do CPF de quem publica vaga sem CNPJ (migrações 20271029120000 e 20271030120000), sem a Didit e sem o
// banco: o CPF válido, a data, o nome que bate, a leitura da resposta da Didit, os erros dela, a cifra e o código. Roda com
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

  // a resposta da Didit (como ela manda: a lista dentro de database_validation, uma por serviço)
  const resposta = (v: Record<string, unknown>, status = "Approved") => ({
    request_id: "req_01",
    database_validation: { status, issuing_state: "BRA", validations: [{ service_id: "bra_cpf", ...v }] },
  });
  const casou = (dados: Record<string, unknown> = {}) =>
    resposta({
      outcome_code: "MATCH",
      validation: { date_of_birth: "full_match", identification_number: "full_match" },
      source_data: { first_name: "SUELI", last_name: "CAMARGO FERREIRA", minor_under_18: false, ...dados },
    });
  let r = s.lerRespostaDidit(casou(), "Sueli Camargo Ferreira");
  conferir(r.resultado === "conferido" && r.nome === "SUELI CAMARGO FERREIRA" && r.pedido === "req_01", "MATCH com o nome", r);
  r = s.lerRespostaDidit(casou(), "Maria Ferreira");
  conferir(r.resultado === "nao_bate" && r.motivo === "nome" && /nome/.test(r.detalhe ?? ""), "MATCH com outro nome: não bate", r);
  r = s.lerRespostaDidit(casou({ minor_under_18: true }), "Sueli Camargo Ferreira");
  conferir(r.resultado === "menor", "menor de 18", r);
  r = s.lerRespostaDidit(casou({ first_name: undefined, last_name: undefined }), "Sueli Camargo Ferreira");
  conferir(r.resultado === "conferido" && !r.nome, "MATCH sem o nome da Receita: vale o CPF e a data", r);
  r = s.lerRespostaDidit(casou({ first_name: undefined, last_name: undefined, full_name: "SUELI CAMARGO FERREIRA" }), "Sueli Ferreira");
  conferir(r.resultado === "conferido" && r.nome === "SUELI CAMARGO FERREIRA", "MATCH com o nome inteiro num campo só", r);
  r = s.lerRespostaDidit(
    {
      request_id: "req_02",
      database_validation: {
        status: "Approved",
        validations: [
          { service_id: "outro", outcome_code: "NO_MATCH" },
          { service_id: "bra_cpf", outcome_code: "MATCH", source_data: { first_name: "SUELI", last_name: "FERREIRA" } },
        ],
      },
    },
    "Sueli Ferreira",
  );
  conferir(r.resultado === "conferido" && r.pedido === "req_02", "lê a validação do bra_cpf, não a primeira da lista", r);
  r = s.lerRespostaDidit(
    resposta({ outcome_code: "PARTIAL_MATCH", validation: { date_of_birth: "no_match", identification_number: "full_match" } }, "Declined"),
    "Sueli Ferreira",
  );
  conferir(r.resultado === "nao_bate" && r.motivo === "nascimento" && r.detalhe === "PARTIAL_MATCH (Declined): a data de nascimento não bate", "a data não bate", r);
  r = s.lerRespostaDidit(
    resposta({ outcome_code: "NO_MATCH", validation: { date_of_birth: "no_match", identification_number: "no_match" } }, "Declined"),
    "Sueli Ferreira",
  );
  conferir(r.resultado === "nao_bate" && r.motivo === "cpf", "o CPF não existe", r);
  r = s.lerRespostaDidit(resposta({ outcome_code: "NO_MATCH" }, "Declined"), "Sueli Ferreira");
  conferir(r.resultado === "nao_bate" && r.motivo === "cpf", "NO_MATCH sem os campos: o CPF", r);
  r = s.lerRespostaDidit(resposta({ outcome_code: "REGISTRY_UNAVAILABLE", outcome_detail: "Serpro timeout" }, "In Review"), "Sueli Ferreira");
  conferir(r.resultado === "indisponivel" && r.falha === "receita" && /REGISTRY_UNAVAILABLE.*Serpro timeout/.test(r.detalhe ?? ""), "a Receita fora do ar", r);
  r = s.lerRespostaDidit(resposta({ outcome_code: "INCONCLUSIVE" }, "In Review"), "Sueli Ferreira");
  conferir(r.resultado === "indisponivel" && r.falha === "outra", "sem conclusão", r);
  r = s.lerRespostaDidit(resposta({ outcome_code: "INVALID_INPUT" }, "Declined"), "Sueli Ferreira");
  conferir(r.resultado === "invalido", "dado inválido", r);
  r = s.lerRespostaDidit(null, "Sueli Ferreira");
  conferir(r.resultado === "indisponivel" && r.falha === "outra", "sem resposta", r);
  r = s.lerRespostaDidit({ request_id: "req_03", database_validation: { status: "Approved", validations: [] } }, "Sueli Ferreira");
  conferir(r.resultado === "indisponivel" && r.pedido === "req_03", "sem a validação", r);
  // o formato de antes (a lista solta), que a Didit de mentira antiga usava
  r = s.lerRespostaDidit(
    { request_id: "req_04", validations: [{ outcome_code: "MATCH", source_data: { first_name: "SUELI", last_name: "FERREIRA" } }] },
    "Sueli Ferreira",
  );
  conferir(r.resultado === "conferido" && r.pedido === "req_04", "o formato de antes ainda é lido", r);

  // o porquê não leva o CPF, a data nem a chave
  const limpo = s.limparDetalhe("HTTP 400: tax_number 529.982.247-25 e 52998224725, nascido 1990-03-25 ou 25/03/1990, sk_live_abc123", "52998224725", "1990-03-25");
  conferir(!/\d{6}/.test(limpo) && !limpo.includes("sk_live") && !limpo.includes("1990"), "o porquê sem o CPF, a data e a chave", limpo);
  conferir(s.limparDetalhe("x".repeat(500)).length === 300, "o porquê cabe em 300 letras");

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
  let pedidos: { url: string; init: any }[] = [];
  const responder = (...respostas: (Response | Error)[]) => {
    pedidos = [];
    globalThis.fetch = (async (url: string, init: any) => {
      pedidos.push({ url, init });
      const a = respostas[Math.min(pedidos.length - 1, respostas.length - 1)];
      if (a instanceof Error) throw a;
      return a.clone();
    }) as any;
  };
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });
  const consultar = () => s.conferirNaReceita("52998224725", "1990-03-25", "Sueli Camargo Ferreira", "conta-1");

  responder(json(casou()));
  r = await consultar();
  let corpo: any = null;
  try {
    corpo = JSON.parse(pedidos[0]?.init?.body);
  } catch {
    corpo = null;
  }
  conferir(
    r.resultado === "conferido" &&
      pedidos[0]?.url === "https://verification.didit.me/v3/database-validation/" &&
      pedidos[0]?.init?.headers?.["x-api-key"] === "chave-falsa" &&
      pedidos[0]?.init?.headers?.["content-type"] === "application/json" &&
      corpo?.tax_number === "52998224725" &&
      corpo?.date_of_birth === "1990-03-25" &&
      JSON.stringify(corpo?.services) === '["bra_cpf"]' &&
      corpo?.issuing_state === "BRA" &&
      corpo?.vendor_data === "conta-1",
    "o pedido à Didit, em JSON",
    { r, corpo },
  );

  // sem saldo, a chave errada, o serviço fora da conta: é do Publike, não da Receita
  responder(json({ error: "Insufficient credits. Please top up your balance." }, 403));
  r = await consultar();
  conferir(
    r.resultado === "indisponivel" && r.falha === "conta" && r.detalhe === "HTTP 403: Insufficient credits. Please top up your balance." && pedidos.length === 1,
    "403 sem saldo: problema da conta, com o porquê",
    r,
  );
  responder(json({ detail: "Invalid API key" }, 401));
  r = await consultar();
  conferir(r.resultado === "indisponivel" && r.falha === "conta" && /401.*Invalid API key/.test(r.detalhe ?? ""), "401 a chave não vale", r);
  responder(json({ error: "Service bra_cpf is not enabled for this application" }, 400));
  r = await consultar();
  conferir(r.resultado === "indisponivel" && r.falha === "conta", "400 do serviço fora da conta", r);
  responder(json({ tax_number: ["52998224725 is not a valid CPF"] }, 400));
  r = await consultar();
  conferir(r.resultado === "invalido" && !(r.detalhe ?? "").includes("52998224725") && /tax_number/.test(r.detalhe ?? ""), "400 do CPF: inválido, sem o CPF no porquê", r);

  // a fonte que não respondeu: mais uma vez, e só uma
  responder(json({ error: "empty_provider_response" }, 502), json(casou()));
  r = await consultar();
  conferir(r.resultado === "conferido" && pedidos.length === 2, "502 e depois a resposta: confere na segunda", { r, vezes: pedidos.length });
  responder(json({ error: "empty_provider_response" }, 502));
  r = await consultar();
  conferir(r.resultado === "indisponivel" && r.falha === "receita" && pedidos.length === 2, "502 duas vezes: a Receita não respondeu", { r, vezes: pedidos.length });
  responder(new Response("{}", { status: 503 }));
  r = await consultar();
  conferir(r.resultado === "indisponivel" && r.falha === "outra" && pedidos.length === 2, "a Didit fora do ar", { r, vezes: pedidos.length });
  responder(json({ error: "rate limited" }, 429));
  r = await consultar();
  conferir(r.resultado === "indisponivel" && r.falha === "outra" && pedidos.length === 1, "429 não tenta de novo", { r, vezes: pedidos.length });
  responder(new Response("ok", { status: 200 }));
  r = await consultar();
  conferir(r.resultado === "indisponivel" && r.falha === "outra" && /sem JSON/.test(r.detalhe ?? ""), "200 sem JSON", r);
  responder(Object.assign(new Error("rede"), { cause: { code: "ECONNRESET" } }));
  r = await consultar();
  conferir(r.resultado === "indisponivel" && r.falha === "outra" && /ECONNRESET/.test(r.detalhe ?? ""), "sem rede", r);
  responder(Object.assign(new Error("demorou"), { name: "TimeoutError" }));
  r = await consultar();
  conferir(r.resultado === "indisponivel" && r.detalhe === "sem resposta em 12 s", "a Didit demorou demais", r);

  console.log(falhas ? `${falhas} de ${total} conferências falharam.` : `${total} conferências, todas certas.`);
  if (falhas) process.exit(1);
}

void main();
