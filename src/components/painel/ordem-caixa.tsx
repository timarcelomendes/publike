"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CLASSE_DA_LISTA_DOS_FILTROS } from "@/lib/filtros-da-mesa";
import { Seletor } from "../ui/campo";

/** A ordem da lista de Candidatos, na linha Ordem dos filtros (troca a URL, mantendo a etapa e a vaga). */
export function OrdemDaCaixa({
  ordens,
  ordem,
  base,
}: {
  ordens: readonly { valor: string; nome: string }[];
  ordem: string;
  /** a URL da página sem a ordem (com a etapa e a vaga) */
  base: string;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <Seletor
      id="ordem-caixa"
      value={ordem}
      disabled={pendente}
      onChange={(e) => {
        const url = new URL(base, location.origin);
        if (e.target.value) url.searchParams.set("ordem", e.target.value);
        else url.searchParams.delete("ordem");
        iniciar(() => router.push(`${url.pathname}${url.search}`, { scroll: false }));
      }}
      envoltorio="min-w-0 max-w-full self-start"
      className={CLASSE_DA_LISTA_DOS_FILTROS}
    >
      {ordens.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.nome}
        </option>
      ))}
    </Seletor>
  );
}
