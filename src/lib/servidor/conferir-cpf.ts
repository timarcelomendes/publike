import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { nomeBate } from "@/lib/cpf";

// A conferência do CPF de quem publica vaga sem CNPJ (migração 20271029120000; claude/verificar-quem-publica-pessoa-
// fisica.md). Hoje pela Didit, que consulta a Receita pelo Serpro (docs.didit.me, "Brazil - CPF status check"); quando
// o CNPJ novo do Publike sair, o Serpro direto entra aqui, com a mesma resposta (`Conferencia`), sem mudar o site.
//
// O CPF é cifrado aqui (AES-256-GCM) com a CPF_CHAVE, que fica só na Vercel e no .env.local do admin; o banco guarda
// o cifrado, um código (HMAC) para achar o mesmo CPF em outra conta e os 2 últimos números. Nunca vai para o log.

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
};

const URL_DIDIT = "https://verification.didit.me/v3/database-validation/";
// no teste local, uma Didit de mentira (nunca no site publicado: lá vale sempre a de verdade)
const urlDaDidit = () =>
  process.env.NODE_ENV !== "production" && process.env.DIDIT_URL_TESTE ? process.env.DIDIT_URL_TESTE : URL_DIDIT;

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

type RespostaDidit = {
  request_id?: string;
  outcome_code?: string;
  source_data?: Record<string, unknown>;
  validations?: {
    outcome_code?: string;
    validation?: Record<string, string>;
    source_data?: Record<string, unknown>;
  }[];
};

/** A resposta da Didit (ou a do teste) como a do Publike. */
export function lerRespostaDidit(j: RespostaDidit | null, nomeEscrito: string): Conferencia {
  const v = j?.validations?.[0];
  const codigo = String(v?.outcome_code ?? j?.outcome_code ?? "").toUpperCase();
  const campos = v?.validation ?? {};
  const dados = v?.source_data ?? j?.source_data ?? {};
  const pedido = typeof j?.request_id === "string" ? j.request_id.slice(0, 200) : null;
  const base = { fonte: "didit" as const, pedido };
  if (codigo === "MATCH") {
    if (dados.minor_under_18 === true || dados.lgpd_minor === true) return { ...base, resultado: "menor" };
    const nome = [dados.first_name, dados.last_name]
      .filter((x): x is string => typeof x === "string" && x.trim() !== "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (nome && !nomeBate(nomeEscrito, nome)) return { ...base, resultado: "nao_bate", motivo: "nome" };
    return { ...base, resultado: "conferido", nome: nome || undefined };
  }
  if (codigo === "PARTIAL_MATCH" || codigo === "NO_MATCH") {
    const cpfNaoBate = campos.identification_number === "no_match";
    return { ...base, resultado: "nao_bate", motivo: cpfNaoBate ? "cpf" : "nascimento" };
  }
  if (codigo === "INVALID_INPUT" || codigo === "INVALID_DOCUMENT_FORMAT") return { ...base, resultado: "invalido" };
  return { ...base, resultado: "indisponivel" };
}

/** Confere o CPF, a data de nascimento (aaaa-mm-dd) e o nome escrito na Receita. Nunca lança erro. */
export async function conferirNaReceita(cpf: string, nascimento: string, nomeEscrito: string, conta: string): Promise<Conferencia> {
  const chave = chaveDidit();
  if (!chave) return { resultado: "indisponivel", fonte: "didit", pedido: null };
  const corpo = new FormData();
  corpo.set("issuing_state", "BRA");
  corpo.set("services", "bra_cpf");
  corpo.set("tax_number", cpf);
  corpo.set("date_of_birth", nascimento);
  corpo.set("vendor_data", conta);
  try {
    const r = await fetch(urlDaDidit(), {
      method: "POST",
      headers: { "x-api-key": chave },
      body: corpo,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (r.status === 401 || r.status === 403) {
      console.error(`Publike: a Didit recusou a chave (HTTP ${r.status}). Confira a DIDIT_API_KEY.`);
      return { resultado: "indisponivel", fonte: "didit", pedido: null };
    }
    if (r.status === 400 || r.status === 422) return { resultado: "invalido", fonte: "didit", pedido: null };
    if (!r.ok) {
      console.warn(`Publike: a Didit não respondeu a conferência do CPF (HTTP ${r.status}).`);
      return { resultado: "indisponivel", fonte: "didit", pedido: null };
    }
    return lerRespostaDidit((await r.json().catch(() => null)) as RespostaDidit | null, nomeEscrito);
  } catch (e) {
    console.warn("Publike: a conferência do CPF não chegou à Didit:", e instanceof Error ? e.name : "erro");
    return { resultado: "indisponivel", fonte: "didit", pedido: null };
  }
}
