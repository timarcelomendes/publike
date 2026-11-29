import "server-only";
import { headers } from "next/headers";
import { chaveDoServidor } from "./ambiente";

// Os registros de acesso (migração 20271028120000; Marco Civil da Internet, art. 15): a data, a hora e o IP de quem
// entra na conta, publica vaga, marca entrevista ou confere o CPF, guardados 6 meses. O proxy grava o uso; as ações,
// o que importa num caso de golpe. Nunca trava quem usa: sem a chave do servidor, sem a migração ou com o banco fora,
// segue sem gravar (e avisa no log).

export type EventoDeAcesso = "acesso" | "publicar_vaga" | "marcar_entrevista" | "conferir_cpf";

type Cliente = {
  rpc: (
    nome: "servidor_registrar_acesso",
    args: { p_chave: string; p_evento: string; p_ip: string; p_navegador?: string; p_anuncio?: string },
  ) => PromiseLike<{ error: { code?: string; message: string } | null }>;
};

/** O IP de quem pediu (na Vercel, o primeiro de x-forwarded-for) e o navegador. */
export function origemDoPedido(h: Headers) {
  return {
    ip: (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim(),
    navegador: (h.get("user-agent") ?? "").slice(0, 400),
  };
}

/** Grava um registro com o cliente da pessoa (o banco tira a pessoa e a conta da sessão). */
export async function gravarRegistroDeAcesso(
  cliente: unknown,
  evento: EventoDeAcesso,
  origem: { ip: string; navegador: string },
  anuncio?: string | null,
) {
  const chave = chaveDoServidor();
  if (!chave || !origem.ip) return;
  try {
    const { error } = await (cliente as Cliente).rpc("servidor_registrar_acesso", {
      p_chave: chave,
      p_evento: evento,
      p_ip: origem.ip,
      p_navegador: origem.navegador || undefined,
      ...(anuncio ? { p_anuncio: anuncio } : {}),
    });
    if (error && error.code !== "PGRST202") console.warn(`Publike: o registro de acesso (${evento}) não foi gravado: ${error.message}`);
  } catch (e) {
    console.warn(`Publike: o registro de acesso (${evento}) não foi gravado:`, e instanceof Error ? e.message : e);
  }
}

/** Nas ações do servidor: o IP e o navegador do pedido que está sendo atendido. */
export async function registrarAcesso(cliente: unknown, evento: EventoDeAcesso, anuncio?: string | null) {
  const h = await headers();
  await gravarRegistroDeAcesso(cliente, evento, origemDoPedido(h), anuncio);
}
