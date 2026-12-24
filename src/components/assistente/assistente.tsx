import { Suspense } from "react";
import { MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { assistenteDisponivel } from "@/lib/servidor/assistente";
import { PerguntaDoMatch } from "../sob-demanda";
import { BotaoAssistente } from "./botao-assistente";

/**
 * O "Chat" do canto da tela: Ajuda (o assistente, quando ligado: chave da IA no servidor
 * e opção no admin) e Conversas (os matches de quem tem conta).
 */
export function Assistente() {
  return (
    <Suspense fallback={null}>
      <SeDisponivel />
    </Suspense>
  );
}

async function SeDisponivel() {
  // a conta primeiro: pedida junto, a validade de `assistenteDisponivel` virava a de todas as páginas (cabecalho.tsx)
  const usuario = MODO_DEMO ? null : await obterUsuario();
  const ajuda = await assistenteDisponivel();
  // sem assistente e sem conta, não há o que mostrar no chat
  if (!ajuda && !usuario) return null;
  return (
    <>
      <BotaoAssistente ajuda={ajuda} usuarioId={usuario?.id ?? null} />
      {/* deu match com o WhatsApp liberado: "Quer falar agora?" (antes da conversa abrir no Chat) */}
      {usuario && <PerguntaDoMatch />}
    </>
  );
}
