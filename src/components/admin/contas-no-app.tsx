import { Smartphone } from "lucide-react";
import Link from "@/components/link";
import { Secao } from "@/components/admin/ui";
import { contasNoApp } from "@/lib/admin/dados";
import { formatarDataCurta, formatarNumero } from "@/lib/formato";
import type { ClienteBanco } from "@/lib/supabase/admin";

/**
 * Quem já abriu o Publike pelo app Android da Play (a Play Console mostra só o total de instalações). Quem instalou e
 * ainda não abriu o app, ou abriu sem entrar na conta, não aparece.
 */
export async function ContasNoApp({ c }: { c: ClienteBanco }) {
  const contas = await contasNoApp(c);
  if (contas === null) return null;
  return (
    <Secao
      titulo={`Já abriram pelo app (${formatarNumero(contas.length)})`}
      descricao="Contas que abriram o Publike pelo app da Play. Quem instalou e ainda não abriu o app, ou abriu sem entrar na conta, não aparece."
    >
      {contas.length === 0 ? (
        <p className="text-body-sm text-ink-muted">Nenhuma conta abriu pelo app ainda.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {contas.map((x) => (
            <li key={x.conta_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-body-sm">
              <Smartphone aria-hidden className="size-4 shrink-0 text-ink-muted" />
              <Link href={`/admin/usuarios/${x.conta_id}`} className="font-semibold underline underline-offset-2">
                {x.nome ?? x.email ?? "Conta sem nome"}
              </Link>
              {x.email && x.nome && <span className="text-ink-muted">{x.email}</span>}
              <span className="ml-auto text-ink-muted tabular-nums">
                desde {formatarDataCurta(x.primeiro_em)} · última vez {formatarDataCurta(x.ultimo_em)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Secao>
  );
}
