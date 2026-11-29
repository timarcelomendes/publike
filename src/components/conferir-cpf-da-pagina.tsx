"use client";

import { useRouter } from "next/navigation";
import { ConferirCpf } from "./conferir-cpf";

// A página /perfil/conferir: conferido, segue para de onde veio (ou para o Publicar) e atualiza a página.
export function ConferirCpfDaPagina({ destino, semCnpj }: { destino: string | null; semCnpj: boolean }) {
  const router = useRouter();
  return (
    <ConferirCpf
      semCnpj={semCnpj}
      titulo={destino ? "Confirme o seu CPF para continuar" : undefined}
      textoDoBotao={destino ? "Confirmar e continuar" : "Confirmar CPF"}
      aoConferir={() => (destino ? router.push(destino) : router.refresh())}
    />
  );
}
