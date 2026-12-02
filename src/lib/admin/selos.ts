import "server-only";
import type { ClienteBanco } from "@/lib/supabase/admin";
import type { PedidoDeSelo } from "@/lib/selo";

// O selo de verificado no Admin (migração 20271123120000): a base de cada conta (o CPF conferido ou o e-mail de
// domínio próprio), os pedidos, as contas com selo e duas vagas suspensas por falta de resposta em 90 dias e os selos
// sem base. Sem a migração, nada (a ficha e o menu continuam como antes).

export type BaseDoSelo = {
  cpf: { nome: string; final: string; conferido_em: string } | null;
  emails: { email: string; da_conta: boolean }[];
  /** tinha o selo antes de 02/12/2026: a equipe devolve sem a base */
  antigo: boolean;
  pedido: PedidoDeSelo | null;
  /** `antes_da_regra`: de antes de 02/12/2026, não conta para tirar o selo */
  suspensas: { titulo: string; quando: string; antes_da_regra?: boolean }[];
  avisado_em: string | null;
  mantido_em: string | null;
};

export type PedidoNoAdmin = {
  id: string;
  nome: string;
  tipo: string;
  cnpj: string | null;
  cidade: string | null;
  pedido_em: string;
  cpf: { nome: string; final: string } | null;
  emails: string[];
  suspensas: number;
};

export type Reincidente = {
  id: string;
  nome: string;
  tipo: string;
  mantido_em: string | null;
  vagas: { id: string; titulo: string; quando: string; esperando: number | null }[];
};

export type SeloSemBase = {
  id: string;
  nome: string;
  tipo: string;
  cnpj: string | null;
  avisado_em: string | null;
  vezes: number | null;
};

export type SelosNoAdmin = {
  pedidos: PedidoNoAdmin[];
  reincidentes: Reincidente[];
  sem_base: SeloSemBase[];
  /** pessoa física com o selo (de antes da regra "selo só com CNPJ"): fica fora do pedido */
  pessoas?: number;
  com_base: number;
  antigos_com_base: number;
  antigos: number;
};

export async function baseDoSelo(c: ClienteBanco, conta: string): Promise<BaseDoSelo | null> {
  const { data, error } = await c.rpc("admin_base_do_selo", { p_usuario: conta });
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: não deu para ler a base do selo: ${error.message}`);
    return null;
  }
  return (data as BaseDoSelo | null) ?? null;
}

export async function selosNoAdmin(c: ClienteBanco): Promise<SelosNoAdmin | null> {
  const { data, error } = await c.rpc("admin_selos");
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: não deu para ler os selos: ${error.message}`);
    return null;
  }
  return (data as SelosNoAdmin | null) ?? null;
}
