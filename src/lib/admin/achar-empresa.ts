import "server-only";
import { cargoNaFrase } from "@/lib/email-empresas";
import { appParaQuemContrata } from "@/lib/servidor/vaga-pelo-whatsapp";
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

/** Onde a candidatura fica no site da empresa: a mensagem pede para publicar com o link dela. */
const COM_O_LINK = new Set(["na Gupy", "no site de vocês"]);

/**
 * A mensagem do WhatsApp para a empresa achada, com a vaga e onde ela foi vista, quando a equipe escreveu. Vaga com a
 * candidatura no site da empresa (a Gupy): pede o "sim" para publicar com o link dela, que a equipe puxa no Admin. Nos
 * outros lugares: o link que abre a conversa com o WhatsApp do Publike (a empresa manda a vaga, o robô prepara e manda
 * o botão para publicar) e o link do app.
 */
export function mensagemAcharEmpresa({ vaga, onde }: { vaga: string; onde: string }, site: string) {
  const base = site.replace(/\/+$/, "");
  const cargo = cargoNaFrase(vaga.trim());
  const lugar = onde.trim() ? ` ${onde.trim()}` : "";
  const viu = cargo ? `Vi a vaga de ${cargo} que vocês divulgaram${lugar}.` : `Vi que vocês estão contratando${lugar}.`;
  const quem = "Sou o Marcelo, do Publike, o site de vagas de Goiânia e Anápolis.";
  if (COM_O_LINK.has(onde.trim())) {
    return `Olá! ${viu} ${quem}

Podemos publicar as vagas de vocês no Publike, com o link da candidatura de vocês? É de graça, sem plano e sem limite de candidatos, e o processo continua o mesmo. Se puder, é só responder “sim”.`;
  }
  return `Olá! ${viu} ${quem}

Vocês podem publicar a vaga no Publike de graça, sem plano e sem limite de candidatos: toque no link e mande a foto ou o texto da vaga, que o Publike prepara tudo e manda o botão para conferir e publicar. ${base}/whatsapp?m=publicar

${appParaQuemContrata(base)}`;
}
