import type { NextRequest } from "next/server";
import { MODO_DEMO, SITE_URL } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { funcaoNaFrase, NOTA_PARA_O_STATUS } from "@/lib/desafio";
import { comOrigem } from "@/lib/origem";
import { imagemDoStatus } from "@/lib/servidor/imagens-do-desafio";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { UUID } from "@/lib/validacao";

// O cartão do Desafio Publike para o status do WhatsApp (fase 2): só da própria pessoa, da dourada ou da nota 7 ou mais.
// Sem a migração 20271215120000, 404.

export async function GET(_request: NextRequest, { params }: { params: Promise<{ resposta: string }> }) {
  const { resposta } = await params;
  if (MODO_DEMO || !UUID.test(resposta)) return new Response("Não encontrado.", { status: 404 });
  if (!(await obterUsuario())) return new Response("Entre na sua conta.", { status: 401 });
  const { data, error } = await (await criarClienteServidor()).rpc("desafio_meu_cartao", { p_resposta: resposta });
  const r = data?.[0];
  if (error || !r) return new Response("Não encontrado.", { status: 404 });
  const nota = Number(r.nota);
  if (!r.dourada && nota < NOTA_PARA_O_STATUS) return new Response("Não encontrado.", { status: 404 });
  return imagemDoStatus({
    dourada: r.dourada,
    nota,
    funcao: funcaoNaFrase(r.funcao),
    numero: r.numero,
    titulo: r.titulo,
    cartaz: r.cartaz,
    cidade: r.cidade,
    link: comOrigem(`${SITE_URL}/desafio`, "status", "desafio"),
  });
}
