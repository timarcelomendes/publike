import type { NextRequest } from "next/server";
import { MENSAGEM_DEMO, MODO_DEMO, SITE_URL } from "@/lib/config";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import type { RespostaDoDesafio } from "@/lib/desafio";
import { falaDisponivel } from "@/lib/ia/transcrever";
import { daEquipe } from "@/lib/servidor/desafio-dados";
import { responderDesafio, responderPrevia } from "@/lib/servidor/desafio";
import { dentroDoLimite } from "@/lib/servidor/limite";

// Desafio Publike: a resposta da semana (o áudio gravado no navegador ou o texto escrito). Rota, e não ação do servidor: a
// ação aceita só 1 MB, e a gravação do iPhone passa disso. O áudio não fica guardado.

// a transcrição (até 60 s) e a nota da IA (até 45 s), uma depois da outra
export const maxDuration = 120;

const responder = (r: RespostaDoDesafio, status = 200) =>
  Response.json(r, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: NextRequest) {
  if (MODO_DEMO) return responder({ ok: false, erro: MENSAGEM_DEMO });
  const origem = request.headers.get("origin");
  if (!origem || (origem !== request.nextUrl.origin && origem !== new URL(SITE_URL).origin)) {
    return responder({ ok: false, erro: "Pedido inválido." }, 403);
  }
  const usuario = await obterUsuario();
  if (!usuario) return responder({ ok: false, erro: "Entre na sua conta para responder." }, 401);
  // uma tentativa por situação (o banco garante); aqui, só contra cliques repetidos
  if (!dentroDoLimite(`desafio:${usuario.id}`, 10, 60 * 60_000)) {
    return responder({ ok: false, erro: "Muitas tentativas seguidas. Espere um pouco e tente de novo." }, 429);
  }

  let dados: FormData;
  try {
    dados = await request.formData();
  } catch {
    return responder({ ok: false, erro: "Não deu para enviar a resposta. Tente de novo." }, 400);
  }
  const situacao = String(dados.get("situacao") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(situacao)) return responder({ ok: false, erro: "Situação inválida." }, 400);
  // a prévia da equipe (migração 20271216120000): a nota de verdade, sem guardar; qualquer conta da equipe
  const previa = dados.get("previa") === "1";
  if (previa) {
    if (!(await daEquipe())) return responder({ ok: false, erro: "A prévia é da equipe do Publike." }, 403);
  } else {
    const perfil = await obterMeuPerfil().catch(() => null);
    if (perfil?.tipo !== "pessoa") return responder({ ok: false, erro: "O desafio é para quem procura trabalho." }, 403);
  }
  const audio = dados.get("audio");
  const texto = dados.get("texto");
  const segundos = Number(dados.get("segundos"));

  let r: RespostaDoDesafio;
  if (audio instanceof File) {
    if (!falaDisponivel()) return responder({ ok: false, erro: "Responder falando não está disponível agora. Escreva." });
    const entrada = { audio, segundos: Number.isFinite(segundos) ? Math.round(segundos) : null };
    r = previa ? await responderPrevia(situacao, entrada) : await responderDesafio(usuario.id, situacao, entrada);
  } else if (typeof texto === "string") {
    r = previa ? await responderPrevia(situacao, { texto }) : await responderDesafio(usuario.id, situacao, { texto });
  } else {
    return responder({ ok: false, erro: "Grave ou escreva a sua resposta." }, 400);
  }
  return responder(r);
}
