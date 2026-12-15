"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { PAGINAS_DE_MENSAGENS, type ModoPainel } from "@/lib/modo-painel";
import { abasDaBarra, BarraInferiorBase, type AbaInferior, type NumerosDaBarra } from "./barra-inferior-base";
import { useSeloDaComunidade } from "./desafio/no-menu";
import { useMensagensNovas } from "./numero-do-chat";

/** A aba acesa pelo endereço (as mensagens juntam conversas, conexões e matches). */
export function abaDoCaminho(caminho: string, tipo: string | null, modo: ModoPainel | null): AbaInferior {
  if (caminho === "/") return "inicio";
  if (caminho.startsWith("/entrar")) return "entrar";
  if (caminho.startsWith("/publicar")) return "publicar";
  // o Currículo do visitante fica no lugar do Publicar
  if (modo === null && caminho.startsWith("/perfil/curriculo")) return "publicar";
  if (PAGINAS_DE_MENSAGENS.some((p) => caminho.startsWith(p))) return "mensagens";
  // a Comunidade, com o Desafio dentro dela
  if ((modo === null || modo === "trabalhar") && (caminho.startsWith("/comunidade") || caminho.startsWith("/desafio")))
    return "segunda";
  if (modo === "trabalhar" && caminho.startsWith("/painel/curtidas") && tipo !== "servico") return "terceira";
  if (modo === "contratar" && caminho.startsWith("/painel/caixa")) return "segunda";
  if (modo === "servicos" && caminho.startsWith("/painel/anuncios") && tipo === "servico") return "segunda";
  // quem presta serviço publica na vitrine
  if (modo === "servicos" && caminho.startsWith("/painel/servicos")) return "publicar";
  if (caminho.startsWith("/painel")) return "painel";
  return null;
}

export function BarraInferiorAtiva({
  modo,
  numeros = {},
  centroDoVisitante = "curriculo",
  desafioNoAr = null,
}: {
  modo: ModoPainel | null;
  numeros?: NumerosDaBarra;
  centroDoVisitante?: "curriculo" | "publicar";
  /** a semana do desafio no ar (o ponto na Comunidade quando saiu um desafio depois da última visita) */
  desafioNoAr?: string | null;
}) {
  const caminho = usePathname();
  const tipo = useSearchParams().get("tipo");
  // o número das mensagens acompanha o Chat (chega mensagem, a pessoa lê)
  const mensagens = useMensagensNovas(numeros.mensagens ?? 0);
  const selo = useSeloDaComunidade(desafioNoAr);
  const comDesafio = modo === null || modo === "trabalhar";
  return (
    <BarraInferiorBase
      ativo={abaDoCaminho(caminho, tipo, modo)}
      abas={abasDaBarra(modo, { ...numeros, mensagens }, centroDoVisitante).map((a) =>
        comDesafio && a.id === "segunda" ? { ...a, selo } : a,
      )}
    />
  );
}
