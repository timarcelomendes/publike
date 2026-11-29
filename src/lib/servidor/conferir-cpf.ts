import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { nomeBate } from "@/lib/cpf";

// A conferência do CPF de quem publica vaga sem CNPJ (migração 20271029120000; claude/verificar-quem-publica-pessoa-
// fisica.md). Hoje pela Didit, que consulta a Receita pelo Serpro (docs.didit.me, "Brazil - CPF"); quando o CNPJ novo
// do Publike sair, o Serpro direto entra aqui, com a mesma resposta (`Conferencia`), sem mudar o site.
//
// O CPF é cifrado aqui (AES-256-GCM) com a CPF_CHAVE, que fica só na Vercel e no .env.local do admin; o banco guarda
// o cifrado, um código (HMAC) para achar o mesmo CPF em outra conta e os 2 últimos números. Nunca vai para o log.
//
// A Didit (29/11/2026): o pedido vai em JSON; a resposta traz `request_id` e `database_validation.validations[]`, uma
// por serviço, com o `outcome_code`. Ela só cobra (US$ 0,20) quando a fonte responde; o que ela recusa antes (a chave,
// o saldo, o pedido mal feito) não é cobrado. Quando não dá, o porquê vai para o admin (`detalhe`, migração
// 20271030120000), sem o CPF nem a data.

export type ResultadoDoCpf = "conferido" | "nao_bate" | "menor" | "invalido" | "indisponivel";

export type Conferencia = {
  resultado: ResultadoDoCpf;
  fonte: "didit" | "serpro";
  /** o identificador da consulta na fonte, para mostrar depois que ela foi feita */
  pedido: string | null;
  /** o nome que a Receita tem (quando veio) */
  nome?: string;
  /** o que não bateu */
  motivo?: "cpf" | "nascimento" | "nome";
  /** quando não deu para consultar, de quem é o problema: "conta" é do lado do Publike (a chave, o saldo, o serviço na
   * Didit), "receita" é a fonte que não respondeu, "outra" é a rede, o limite da Didit ou uma resposta estranha */
  falha?: "conta" | "receita" | "outra";
  /** o porquê, para o admin: o código HTTP e a mensagem da fonte, ou o código do resultado. Sem o CPF nem a data */
  detalhe?: string;
};

const URL_DIDIT = "https://verification.didit.me/v3/database-validation/";
// no teste local, uma Didit de mentira (nunca no site publicado: lá vale sempre a de verdade)
const urlDaDidit = () =>
  process.env.NODE_ENV !== "production" && process.env.DIDIT_URL_TESTE ? process.env.DIDIT_URL_TESTE : URL_DIDIT;
const TEMPO_MS = 12_000;

function chaveDidit() {
  return (process.env.DIDIT_API_KEY || "").trim();
}
function chaveDoCpf() {
  return (process.env.CPF_CHAVE || "").trim();
}

/** A conferência tem o que precisa no servidor: a chave da fonte e a chave que cifra o CPF. */
export function conferenciaPronta() {
  return Boolean(chaveDidit() && chaveDoCpf().length >= 32);
}

const subchave = (uso: string) => createHash("sha256").update(`${uso}:${chaveDoCpf()}`).digest();

export function cifrarCpf(cpf: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", subchave("cifrar"), iv);
  const texto = Buffer.concat([c.update(cpf, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), texto.toString("base64")].join(".");
}

export function decifrarCpf(cifrado: string): string | null {
  const [versao, iv, tag, texto] = (cifrado ?? "").split(".");
  if (versao !== "v1" || !iv || !tag || !texto || !chaveDoCpf()) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", subchave("cifrar"), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(texto, "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** O código do CPF: o mesmo CPF dá sempre o mesmo código, e o código não volta a ser o CPF sem a chave. */
export function codigoDoCpf(cpf: string) {
  return createHmac("sha256", subchave("codigo")).update(cpf).digest("hex");
}

/** O porquê de uma conferência que não deu, pronto para o log e para o banco: sem o CPF, a data e a chave. */
export function limparDetalhe(s: string, ...tirar: string[]) {
  let t = String(s ?? "");
  for (const x of tirar) if (x) t = t.split(x).join("…");
  return t
    .replace(/sk_(?:live|test)_[\w-]+/gi, "[chave]")
    .replace(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g, "[cpf]")
    .replace(/\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}/g, "[data]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

type Validacao = {
  service_id?: string;
  outcome_code?: string;
  outcome_detail?: string;
  validation?: Record<string, unknown>;
  source_data?: Record<string, unknown>;
};
export type RespostaDidit = {
  request_id?: string;
  database_validation?: { status?: string; match_type?: string; validations?: Validacao[] } | null;
  /** o formato de antes, sem o `database_validation` (só a Didit de mentira antiga) */
  validations?: Validacao[];
  outcome_code?: string;
  source_data?: Record<string, unknown>;
};

const texto = (x: unknown) => (typeof x === "string" ? x : "");

/** A resposta da Didit (ou a do teste) como a do Publike. */
export function lerRespostaDidit(j: RespostaDidit | null, nomeEscrito: string): Conferencia {
  const dv = j?.database_validation;
  const lista = Array.isArray(dv?.validations) ? dv.validations : Array.isArray(j?.validations) ? j.validations : [];
  const v = lista.find((x) => x?.service_id === "bra_cpf") ?? lista[0];
  const codigo = texto(v?.outcome_code ?? j?.outcome_code).toUpperCase();
  const campos = v?.validation ?? {};
  const dados = v?.source_data ?? j?.source_data ?? {};
  const pedido = texto(j?.request_id).slice(0, 200) || null;
  const base = { fonte: "didit" as const, pedido };
  const situacao = texto(dv?.status);
  const com = (porque: string) =>
    limparDetalhe(`${codigo || "sem resultado"}${situacao ? ` (${situacao})` : ""}${porque ? `: ${porque}` : ""}`);

  if (codigo === "MATCH") {
    if (dados.minor_under_18 === true || dados.lgpd_minor === true) return { ...base, resultado: "menor", detalhe: com("menor de 18") };
    const nome = (texto(dados.full_name) || [dados.first_name, dados.last_name].map(texto).join(" "))
      .replace(/\s+/g, " ")
      .trim();
    if (nome && !nomeBate(nomeEscrito, nome))
      return { ...base, resultado: "nao_bate", motivo: "nome", detalhe: com("o nome não bate") };
    return { ...base, resultado: "conferido", nome: nome || undefined };
  }
  if (codigo === "PARTIAL_MATCH" || codigo === "NO_MATCH") {
    const naoBate = (x: unknown) => x === "no_match" || x === "partial_match";
    const motivo =
      campos.identification_number === "no_match"
        ? "cpf"
        : naoBate(campos.date_of_birth)
          ? "nascimento"
          : codigo === "NO_MATCH"
            ? "cpf"
            : "nascimento";
    return {
      ...base,
      resultado: "nao_bate",
      motivo,
      detalhe: com(motivo === "cpf" ? "o CPF não foi achado" : "a data de nascimento não bate"),
    };
  }
  // o texto da Didit só nos códigos de erro (nos outros ele pode trazer dado da pessoa)
  const explicacao = texto(v?.outcome_detail);
  if (codigo === "INVALID_INPUT" || codigo === "INVALID_DOCUMENT_FORMAT")
    return { ...base, resultado: "invalido", detalhe: com(explicacao) };
  if (codigo === "REGISTRY_UNAVAILABLE" || codigo === "REGISTRY_ERROR")
    return { ...base, resultado: "indisponivel", falha: "receita", detalhe: com(explicacao) };
  return { ...base, resultado: "indisponivel", falha: "outra", detalhe: com(explicacao || (j ? "" : "resposta vazia")) };
}

/** A mensagem de um erro da Didit: o `error`, o `detail` ou o `message` do JSON, ou o texto. */
async function mensagemDoErro(r: Response) {
  const corpo = await r.text().catch(() => "");
  try {
    const j = JSON.parse(corpo) as Record<string, unknown> | null;
    const achada = ["error", "detail", "message", "code"].map((k) => j?.[k]).find((x) => typeof x === "string");
    return typeof achada === "string" ? achada : j && Object.keys(j).length ? JSON.stringify(j) : "";
  } catch {
    return corpo;
  }
}

/** Confere o CPF, a data de nascimento (aaaa-mm-dd) e o nome escrito na Receita. Nunca lança erro. */
export async function conferirNaReceita(cpf: string, nascimento: string, nomeEscrito: string, conta: string): Promise<Conferencia> {
  const naoDeu = (falha: NonNullable<Conferencia["falha"]>, detalhe: string): Conferencia => ({
    resultado: "indisponivel",
    fonte: "didit",
    pedido: null,
    falha,
    detalhe: limparDetalhe(detalhe, cpf, nascimento),
  });
  const chave = chaveDidit();
  if (!chave) return naoDeu("conta", "sem a DIDIT_API_KEY");
  // a Bra CPF não pede consentimento nem selfie; o nome é conferido aqui, com o que a Receita devolve
  const corpo = JSON.stringify({
    issuing_state: "BRA",
    services: ["bra_cpf"],
    tax_number: cpf,
    date_of_birth: nascimento,
    vendor_data: conta,
  });

  for (let vez = 1; ; vez++) {
    let r: Response;
    try {
      r = await fetch(urlDaDidit(), {
        method: "POST",
        headers: { "x-api-key": chave, "content-type": "application/json", accept: "application/json" },
        body: corpo,
        signal: AbortSignal.timeout(TEMPO_MS),
        cache: "no-store",
      });
    } catch (e) {
      const nome = e instanceof Error ? e.name : "erro";
      const causa = e instanceof Error ? texto((e.cause as { code?: unknown } | undefined)?.code) : "";
      const detalhe = nome === "TimeoutError" ? `sem resposta em ${TEMPO_MS / 1000} s` : `sem conexão (${[nome, causa].filter(Boolean).join(" ")})`;
      console.warn(`Publike: a conferência do CPF não chegou à Didit: ${detalhe}.`);
      return naoDeu("outra", detalhe);
    }

    if (r.ok) {
      const j = (await r.json().catch(() => null)) as RespostaDidit | null;
      if (!j || typeof j !== "object") return naoDeu("outra", `HTTP ${r.status} sem JSON`);
      const lida = lerRespostaDidit(j, nomeEscrito);
      if (lida.detalhe) lida.detalhe = limparDetalhe(lida.detalhe, cpf, nascimento);
      if (lida.falha === "outra") console.warn(`Publike: a Didit respondeu sem resultado do CPF: ${lida.detalhe}.`);
      return lida;
    }

    const mensagem = await mensagemDoErro(r);
    // a fonte não respondeu (a Didit diz que dá para tentar de novo, e não cobra): mais uma vez, logo em seguida
    if (vez === 1 && (r.status === 502 || r.status === 503 || r.status === 504)) {
      await new Promise((pronto) => setTimeout(pronto, 1_000));
      continue;
    }
    const detalhe = limparDetalhe(`HTTP ${r.status}${mensagem ? `: ${mensagem}` : ""}`, cpf, nascimento);
    if (r.status === 401 || r.status === 403 || r.status === 404) {
      // 401: a chave não vale; 403: sem a chave ou sem saldo; 404: o endereço mudou
      console.error(`Publike: a Didit recusou a conferência do CPF (${detalhe}). Confira a DIDIT_API_KEY e o saldo na Didit.`);
      return naoDeu("conta", detalhe);
    }
    if (r.status === 400 || r.status === 422) {
      // o CPF e a data já foram conferidos aqui; um 400 que fala deles é dado que a fonte não aceita, e o resto é o
      // pedido ou a conta (o serviço não liberado na Didit)
      if (/tax_number|date_of_birth|provider_rejected_input/i.test(mensagem))
        return { resultado: "invalido", fonte: "didit", pedido: null, detalhe };
      console.error(`Publike: a Didit não aceitou o pedido da conferência do CPF (${detalhe}).`);
      return naoDeu("conta", detalhe);
    }
    console.warn(`Publike: a Didit não respondeu a conferência do CPF (${detalhe}).`);
    return naoDeu(r.status === 502 || r.status === 504 ? "receita" : "outra", detalhe);
  }
}
