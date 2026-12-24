"use client";

import LinkDoNext from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * O link do site, no lugar do `next/link` (23/12/2026; Marcelo, da conta da Vercel: "Inadmissível esse gasto").
 *
 * O do Next pré-carrega a página assim que o link aparece na tela. Quem rolava até o rodapé pedia umas 55 páginas de uma
 * vez, e uma visita comum, umas 30, quase todas para um toque que não vinha: era a maior parte dos pedidos que a Vercel
 * cobra, e dados do celular de quem está no pré-pago. Aqui a página é pré-carregada quando a pessoa encosta o dedo,
 * passa o mouse ou chega pelo teclado: o pedido sai uns 100 milissegundos antes do clique terminar.
 *
 * `prefetch` continua valendo quando vem escrito: `null` pré-carrega ao aparecer (o jeito do Next) e `false`, nunca.
 */
export default function Link({ prefetch, onMouseEnter, onTouchStart, onFocus, ...resto }: ComponentProps<typeof LinkDoNext>) {
  const [vaiTocar, setVaiTocar] = useState(false);
  return (
    <LinkDoNext
      {...resto}
      prefetch={prefetch === undefined ? (vaiTocar ? null : false) : prefetch}
      onMouseEnter={(e) => {
        setVaiTocar(true);
        onMouseEnter?.(e);
      }}
      onTouchStart={(e) => {
        setVaiTocar(true);
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        setVaiTocar(true);
        onFocus?.(e);
      }}
    />
  );
}
