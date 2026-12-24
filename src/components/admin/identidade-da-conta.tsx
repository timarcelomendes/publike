import Link from "@/components/link";
import type { ClienteBanco } from "@/lib/supabase/admin";
import { RevelarCpf } from "./cpf";
import { Secao } from "./ui";

// Admin › Usuários › a conta: o CPF conferido (migração 20271029120000) e os últimos registros de acesso (migração
// 20271028120000). Sem as migrações, a seção não aparece.

type CpfDaConta = {
  precisa?: boolean;
  conferido?: boolean;
  final?: string | null;
  nome?: string | null;
  fonte?: string | null;
  pedido_id?: string | null;
  conferido_em?: string | null;
  outras_contas?: { conta_id: string; nome: string | null }[];
  tentativas?: { quando: string; resultado: string; motivo?: string | null }[];
};
export type RegistroDeAcesso = {
  quando: string;
  evento: string;
  ip: string;
  navegador: string | null;
  pessoa_id: string;
  conta_id: string;
  anuncio_id: string | null;
  nome: string | null;
};

const HORA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "medium" });
/** A data e a hora com os segundos, no horário de Brasília (o que vai numa resposta à Justiça). */
export const horaDeBrasilia = (iso: string) => HORA.format(new Date(iso));

export const NOME_DO_EVENTO: Record<string, string> = {
  acesso: "Usou a conta",
  publicar_vaga: "Publicou vaga",
  marcar_entrevista: "Marcou entrevista",
  conferir_cpf: "Conferiu o CPF",
};
export const NOME_DO_RESULTADO: Record<string, string> = {
  conferido: "Conferido",
  nao_bate: "Não bateu",
  menor: "Menor de 18",
  invalido: "Dados inválidos",
  indisponivel: "Não deu para consultar",
};

export async function IdentidadeDaConta({ c, conta }: { c: ClienteBanco; conta: string }) {
  const [cpf, registros] = await Promise.all([
    c.rpc("admin_cpf_da_conta", { p_conta: conta }),
    c.rpc("admin_registros_de_acesso", { p_conta: conta, p_limite: 15 }),
  ]);
  if (cpf.error && registros.error) return null;
  const d = (cpf.data ?? {}) as CpfDaConta;
  const lista = ((registros.data ?? []) as unknown as RegistroDeAcesso[]) ?? [];
  return (
    <Secao
      titulo="CPF e registros de acesso"
      descricao="O CPF de quem contrata, conferido na Receita, e o IP de cada uso da conta (6 meses, Marco Civil, art. 15)."
    >
      <div className="flex flex-col gap-4 text-body-sm">
        {!cpf.error && (
          <dl className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-x-3">
              <dt className="text-label">CPF</dt>
              <dd>
                {d.conferido ? (
                  <span className="flex flex-col gap-1">
                    <span>
                      Conferido na Receita ({d.fonte === "serpro" ? "Serpro" : "Didit"}) em{" "}
                      {d.conferido_em ? horaDeBrasilia(d.conferido_em) : "—"} · {d.nome} · final {d.final}
                      {d.pedido_id ? ` · consulta ${d.pedido_id}` : ""}
                    </span>
                    <RevelarCpf conta={conta} />
                  </span>
                ) : d.precisa ? (
                  "Ainda não confirmou (precisa para publicar vaga)"
                ) : (
                  "Não confirmou"
                )}
              </dd>
            </div>
            {d.outras_contas && d.outras_contas.length > 0 && (
              <div className="flex flex-wrap gap-x-3">
                <dt className="text-label text-terra-text">O mesmo CPF em</dt>
                <dd className="flex flex-wrap gap-2">
                  {d.outras_contas.map((o) => (
                    <Link key={o.conta_id} href={`/admin/usuarios/${o.conta_id}`} className="underline underline-offset-2">
                      {o.nome ?? o.conta_id.slice(0, 8)}
                    </Link>
                  ))}
                </dd>
              </div>
            )}
            {d.tentativas && d.tentativas.length > 0 && (
              <div className="flex flex-wrap gap-x-3">
                <dt className="text-label">Tentativas</dt>
                <dd>
                  <ul className="flex flex-col gap-0.5">
                    {d.tentativas.map((t, i) => (
                      <li key={`${t.quando}-${i}`}>
                        {NOME_DO_RESULTADO[t.resultado] ?? t.resultado} ({horaDeBrasilia(t.quando)})
                        {t.motivo && <span className="text-ink-muted"> · {t.motivo}</span>}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
          </dl>
        )}
        {!registros.error &&
          (lista.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left">
                <thead className="text-ink-muted">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Quando (Brasília)</th>
                    <th className="py-1 pr-3 font-medium">O quê</th>
                    <th className="py-1 pr-3 font-medium">IP</th>
                    <th className="py-1 font-medium">Navegador</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {lista.map((r, i) => (
                    <tr key={`${r.quando}-${i}`}>
                      <td className="py-1 pr-3 whitespace-nowrap" title={r.quando}>
                        {horaDeBrasilia(r.quando)}
                      </td>
                      <td className="py-1 pr-3">{NOME_DO_EVENTO[r.evento] ?? r.evento}</td>
                      <td className="py-1 pr-3 font-mono">{r.ip}</td>
                      <td className="max-w-[16rem] truncate py-1 text-ink-muted" title={r.navegador ?? ""}>
                        {r.navegador ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Link href={`/admin/cpf?conta=${conta}`} className="mt-2 inline-block underline underline-offset-2">
                Ver todos os registros desta conta
              </Link>
            </div>
          ) : (
            <p className="text-ink-muted">Nenhum registro de acesso ainda.</p>
          ))}
      </div>
    </Secao>
  );
}
