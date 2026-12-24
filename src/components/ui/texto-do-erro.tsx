"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";

/**
 * O texto do erro de uma ação. Quando o banco pediu o CPF de quem contrata (migração 20271031120000; a frase leva
 * "publike.org/perfil/conferir"), vem junto o link para confirmar e voltar para esta página.
 */
export function TextoDoErro({ texto }: { texto: string }) {
  const caminho = usePathname();
  if (!texto.includes("/perfil/conferir")) return <>{texto}</>;
  return (
    <>
      {texto}{" "}
      <Link
        href={`/perfil/conferir?next=${encodeURIComponent(caminho || "/painel")}`}
        className="font-medium underline underline-offset-2"
      >
        Confirmar o CPF
      </Link>
    </>
  );
}
