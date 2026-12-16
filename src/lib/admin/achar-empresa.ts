import "server-only";
import type { ClienteBanco } from "@/lib/supabase/admin";

// Admin › Achar a empresa (16/12/2026; migração 20280121120000; Marcelo: "precisava de uma maneira de buscar o telefone
// de quem tem vaga mais facilmente, fora do instagram apenas"): o nome (ou o CNPJ) na Base da Receita, com o telefone,
// o e-mail e o endereço. A equipe chama pelo próprio WhatsApp, com a mensagem pronta, ou manda o e-mail de quem
// anunciou vaga (o E-mail às empresas).

/** A partir de quantas empresas o mesmo telefone ou e-mail é, quase sempre, o da contabilidade. */
export const CONTATO_DE_VARIAS = 3;

/** Os DDDs de Goiás (o 61 é o do DF e do Entorno). Telefone de outro DDD é, quase sempre, o da sede ou do contador. */
const DDDS_DE_GOIAS = new Set(["61", "62", "64"]);

/** O DDD do telefone da Receita ("(11) 3411-5000") quando é de fora de Goiás; null: de Goiás ou sem DDD. */
export function dddDeFora(telefone: string | null) {
  const ddd = telefone?.match(/^\((\d{2})\)/)?.[1];
  return ddd && !DDDS_DE_GOIAS.has(ddd) ? ddd : null;
}

export type EmpresaAchada = {
  cnpj: string;
  /** a raiz do CNPJ (os 8 primeiros): a mesma em todas as unidades da empresa */
  raiz: string;
  /** quantas unidades da mesma raiz há na base (na cidade escolhida), esta incluída */
  unidades: number;
  nome: string;
  razaoSocial: string | null;
  matriz: boolean;
  porte: string | null;
  ramo: string | null;
  abertura: string | null;
  endereco: string | null;
  bairro: string | null;
  cidade: string;
  telefone: string | null;
  /** quantas empresas (raízes de CNPJ) têm esse telefone, esta incluída */
  telefoneDe: number;
  email: string | null;
  emailDe: number;
  /** por que o e-mail não sai pelo E-mail às empresas; null: pode sair (o do gmail e do hotmail também sai) */
  emailBloqueio: "invalido" | "saiu" | "ruim" | null;
  /** o e-mail já foi para a fila do E-mail às empresas */
  emailEnvio: { situacao: string; em: string } | null;
  conta: { id: string; nome: string; noAr: number } | null;
  semConvite: boolean;
  chamadoEm: string | null;
  chamadoVaga: string | null;
};

type Linha = {
  cnpj: string;
  raiz: string;
  unidades: number;
  nome: string;
  razao_social: string | null;
  matriz: boolean;
  porte: string | null;
  ramo: string | null;
  abertura: string | null;
  endereco: string | null;
  bairro: string | null;
  cidade: string;
  telefone: string | null;
  telefone_de: number;
  email: string | null;
  email_de: number;
  email_bloqueio: EmpresaAchada["emailBloqueio"];
  email_envio: { situacao: string; em: string } | null;
  conta: { id: string; nome: string; no_ar: number } | null;
  sem_convite: boolean;
  chamado_em: string | null;
  chamado_vaga: string | null;
};

/** A busca. null: a função não existe neste banco (falta a migração). */
export async function acharEmpresas(
  c: ClienteBanco,
  busca: { texto: string; cidade: string | null },
): Promise<{ linhas: EmpresaAchada[]; curta: boolean } | null> {
  const { data, error } = await c.rpc("equipe_achar_empresa", {
    p_texto: busca.texto,
    p_cidade: busca.cidade,
    p_limite: 20,
  });
  if (error) {
    if (error.code === "PGRST202") return null;
    throw new Error(`Achar a empresa: ${error.code} ${error.message}`);
  }
  const r = (data ?? {}) as { linhas?: Linha[]; curta?: boolean };
  return {
    curta: Boolean(r.curta),
    linhas: (r.linhas ?? []).map((l) => ({
      cnpj: l.cnpj,
      raiz: l.raiz,
      unidades: l.unidades,
      nome: l.nome,
      razaoSocial: l.razao_social,
      matriz: l.matriz,
      porte: l.porte,
      ramo: l.ramo,
      abertura: l.abertura,
      endereco: l.endereco,
      bairro: l.bairro,
      cidade: l.cidade,
      telefone: l.telefone,
      telefoneDe: l.telefone_de,
      email: l.email,
      emailDe: l.email_de,
      emailBloqueio: l.email_bloqueio,
      emailEnvio: l.email_envio,
      conta: l.conta ? { id: l.conta.id, nome: l.conta.nome, noAr: l.conta.no_ar } : null,
      semConvite: l.sem_convite,
      chamadoEm: l.chamado_em,
      chamadoVaga: l.chamado_vaga,
    })),
  };
}
