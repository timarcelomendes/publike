import { Check, PenLine } from "lucide-react";
import Link from "@/components/link";
import type { ComoAEmpresaVe } from "@/lib/curriculo-destaque";
import { linkDoCurriculoDaVaga } from "./passo-do-curriculo";

/**
 * Currículo que se destaca (09/12/2026; Marcelo: "as empresas não buscam apenas pessoas, escolhem bons candidatos";
 * "não ser mais um, mas ser o profissional para aquela vaga"): no quadro da vaga, antes de se candidatar, o que a
 * empresa vai ver da função no currículo e o caminho para contar o que falta, que volta para a vaga depois de salvar.
 * A empresa vê primeiro quem o currículo mostra que já fez o trabalho (a triagem pela nota e os "Prontos para
 * assumir"), e o "o que você fazia" é o que a IA compara com a vaga.
 */
export function ComoAEmpresaVeNaVaga({ como, anuncioId }: { como: ComoAEmpresaVe; anuncioId: string }) {
  if (como === "forte")
    return (
      <p className="flex items-start gap-2.5 rounded-md bg-cerrado/10 px-3.5 py-3 text-body-sm">
        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-pill bg-cerrado text-on-cerrado">
          <Check aria-hidden className="size-3.5" strokeWidth={3} />
        </span>
        <span>
          <strong className="font-semibold">Seu currículo mostra que você já fez esse trabalho.</strong> É o que a empresa
          procura primeiro.
        </span>
      </p>
    );
  return (
    <div className="flex flex-col gap-1 rounded-md border-l-4 border-ipe bg-surface-100 px-3.5 py-3 text-body-sm">
      <p>
        <strong className="font-semibold">A empresa escolhe quem o currículo mostra que já fez esse trabalho.</strong>{" "}
        {como === "parte"
          ? "O seu mostra só uma parte. Conte o que você fazia em cada emprego: é o que o Publike compara com a vaga."
          : "O seu ainda não mostra. Se você já fez, conte onde e o que fazia antes de se candidatar."}
      </p>
      <Link
        href={`${linkDoCurriculoDaVaga(anuncioId)}#experiencias`}
        className="inline-flex min-h-10 items-center gap-1.5 self-start font-semibold text-terra-text underline underline-offset-2"
      >
        <PenLine aria-hidden className="size-4" />
        {como === "parte" ? "Contar o que eu fazia" : "Contar no meu currículo"}
      </Link>
    </div>
  );
}
