import "server-only";
import { LOGIN_CELULAR } from "@/lib/config";
import { plural } from "@/lib/formato";
import type { ClienteBanco } from "@/lib/supabase/admin";
import { caminhoDeEntrar } from "./entrar-pelo-whatsapp";

// "Quero assumir a vaga <código>" no WhatsApp do Publike (migração 20280130120000; claude/plano-vagas-vistas-no-
// instagram.md): a mensagem pronta do "Esta vaga é sua?" da vaga vista no Instagram. Do mesmo número que está na vaga,
// o botão entra com este WhatsApp e passa a vaga para a conta da empresa (/vaga-vista/assumir); de outro número, a
// equipe confere em Admin › Vagas vistas e responde pela conversa.

const PEDIDO = /assumir (a )?vaga\W*([0-9a-f]{6})\b/i;

export type RespostaDoAssumir = { texto: string; botao?: { titulo: string; caminho: string } };

/** null: a mensagem não é esse pedido (ou o banco ainda não tem a migração). */
export async function respostaDoPedidoDeAssumir(
  banco: ClienteBanco,
  chave: string,
  numero: string,
  texto: string,
): Promise<RespostaDoAssumir | null> {
  const achou = PEDIDO.exec(texto);
  if (!achou) return null;
  const { data, error } = await banco.rpc("servidor_vaga_vista_pedido", {
    p_chave: chave,
    p_numero: numero,
    p_codigo: achou[2],
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: o pedido de assumir a vaga não foi lido:", error.message);
    return null;
  }
  const r = (data ?? {}) as {
    achou?: boolean;
    no_ar?: boolean;
    titulo?: string;
    mesmo?: boolean;
    token?: string | null;
    chamadas?: number;
  };
  if (!r.achou)
    return { texto: "Não achei a vaga com esse código. Confira a mensagem pronta da vaga no Publike e mande de novo." };
  const chamaram = r.chamadas
    ? ` Até agora, ${plural(r.chamadas, "pessoa tocou", "pessoas tocaram")} para chamar vocês pelo Publike.`
    : "";
  if (!r.no_ar)
    return {
      texto: `A vaga *${r.titulo}* já saiu do ar.${chamaram} Para publicar de novo, é grátis: mande a vaga aqui.`,
    };
  if (!r.mesmo || !r.token)
    return {
      texto: `Recebi o pedido para assumir a vaga *${r.titulo}*. Esta mensagem veio de um número diferente do que está na vaga: a equipe do Publike confere e responde por aqui.`,
    };
  const destino = `/vaga-vista/assumir?t=${r.token}`;
  const entrar = LOGIN_CELULAR ? await caminhoDeEntrar(numero, destino).catch(() => null) : null;
  return {
    texto: `A vaga *${r.titulo}* é de vocês!${chamaram} Toque em *Assumir a vaga*: você entra com este WhatsApp, a vaga passa para a sua conta e quem se candidatar chega com a distância e o currículo. Grátis. O link vale 2 dias.`,
    botao: { titulo: "Assumir a vaga", caminho: entrar ?? destino },
  };
}
