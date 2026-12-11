"use client";

import { mostrarNomeNoRanking } from "@/lib/acoes/desafio";
import { Permissao } from "./responder";

/** "Mostrar meu nome no ranking" (sem marcar, a pessoa aparece como "Participante"). */
export function MostrarNomeNoRanking({ inicial }: { inicial: boolean }) {
  return (
    <div className="rounded-md border border-line">
      <Permissao
        rotulo="Mostrar meu nome no ranking"
        ajuda="Aparecem o seu primeiro nome e a inicial do sobrenome. Sem marcar, você aparece como Participante."
        inicial={inicial}
        salvar={mostrarNomeNoRanking}
      />
    </div>
  );
}
