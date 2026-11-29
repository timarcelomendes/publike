import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ConfigDoCpf } from "@/components/admin/cpf";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import {
  horaDeBrasilia,
  NOME_DO_EVENTO,
  NOME_DO_RESULTADO,
  type RegistroDeAcesso,
} from "@/components/admin/identidade-da-conta";
import { Numero, Secao, Situacao } from "@/components/admin/ui";
import { classesEntrada } from "@/components/ui/campo";
import { classesBotao } from "@/components/ui/botao";
import { primeiro } from "@/lib/formato";
import { exigirAdminLocal } from "@/lib/supabase/admin";
import { UUID } from "@/lib/validacao";

export const metadata: Metadata = { title: "CPF e acessos" };

// Admin › CPF e acessos (migrações 20271028120000 e 20271029120000), só no computador do dono: ligar a conferência do
// CPF de quem contrata (sem CNPJ ou toda conta) e procurar os registros de acesso (o que se entrega numa ordem da Justiça).

type Config = {
  ligado: boolean;
  escopo: "pessoa" | "sem_cnpj" | "todas";
  ligado_em: string | null;
  conferidas: number;
  no_ar_pessoa: number;
  no_ar_sem_cnpj: number;
  /** migração 20271101120000: toda conta com vaga no ar e sem o CPF */
  no_ar_todas?: number;
  tentativas_7d: Record<string, number>;
  ultimas: { quando: string; resultado: string; conta_id: string; nome: string | null; motivo?: string | null }[];
};

export default function PaginaCpf({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      {searchParams.then((sp) => (
        <Conteudo
          conta={primeiro(sp.conta) ?? ""}
          ip={primeiro(sp.ip) ?? ""}
          desde={primeiro(sp.desde) ?? ""}
          ate={primeiro(sp.ate) ?? ""}
        />
      ))}
    </Suspense>
  );
}

/** "2026-11-29" do campo de data, como o começo (ou o fim) do dia em Brasília. */
const diaDeBrasilia = (dia: string, fim: boolean) =>
  /^\d{4}-\d{2}-\d{2}$/.test(dia) ? `${dia}T${fim ? "23:59:59" : "00:00:00"}-03:00` : undefined;

async function Conteudo({ conta, ip, desde, ate }: { conta: string; ip: string; desde: string; ate: string }) {
  const c = await exigirAdminLocal();
  const procurar = UUID.test(conta) || ip.trim() !== "";
  const [config, registros] = await Promise.all([
    c.rpc("admin_config_cpf"),
    procurar
      ? c.rpc("admin_registros_de_acesso", {
          ...(UUID.test(conta) ? { p_conta: conta } : {}),
          ...(ip.trim() ? { p_ip: ip.trim() } : {}),
          ...(diaDeBrasilia(desde, false) ? { p_desde: diaDeBrasilia(desde, false) } : {}),
          ...(diaDeBrasilia(ate, true) ? { p_ate: diaDeBrasilia(ate, true) } : {}),
          p_limite: 500,
        })
      : Promise.resolve(null),
  ]);
  if (config.error)
    return (
      <Secao titulo="CPF e acessos">
        <Situacao ok={false}>Falta rodar as migrações 20271028120000 e 20271029120000 no banco.</Situacao>
      </Secao>
    );
  const k = config.data as unknown as Config;
  const t = k.tentativas_7d ?? {};
  const lista = (registros?.data ?? []) as unknown as RegistroDeAcesso[];

  return (
    <div className="flex flex-col gap-6">
      <Secao
        titulo="Conferir o CPF de quem contrata"
        descricao={
          <>
            Com a conferência ligada, quem contrata (sem CNPJ, ou toda conta) só publica, muda a vaga e responde os
            candidatos depois do CPF, do nome e da data de nascimento conferidos na Receita (pela Didit). A vaga passa
            a mostrar “Publicado por” com o nome curto de quem publicou. As vagas no ar continuam. Antes de ligar,
            ponha na Vercel a{" "}
            <code>DIDIT_API_KEY</code> e a <code>CPF_CHAVE</code> (gere em{" "}
            <Link href="/admin/chaves" className="underline underline-offset-2">
              Admin › Chaves
            </Link>
            ; a mesma CPF_CHAVE vai no .env.local deste computador, para abrir o CPF de uma conta).
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <Situacao ok={k.ligado}>
            {k.ligado
              ? `Ligado${k.ligado_em ? ` desde ${horaDeBrasilia(k.ligado_em)}` : ""}: ${k.escopo === "pessoa" ? "só pessoa física" : k.escopo === "todas" ? "toda conta que contrata" : "toda conta sem CNPJ"}.`
              : "Desligado: as vagas saem sem o CPF."}
          </Situacao>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Numero rotulo="CPFs conferidos" valor={k.conferidas} />
            {k.no_ar_todas !== undefined && (
              <Numero rotulo="Contas com vaga no ar" valor={k.no_ar_todas} detalhe="sem o CPF, com ou sem CNPJ" />
            )}
            <Numero rotulo="Sem CNPJ com vaga no ar" valor={k.no_ar_sem_cnpj} detalhe="contas sem o CPF" />
            <Numero rotulo="Pessoas com vaga no ar" valor={k.no_ar_pessoa} detalhe="sem o CPF" />
            <Numero
              rotulo="Tentativas em 7 dias"
              valor={Object.values(t).reduce((a, b) => a + b, 0)}
              detalhe={Object.entries(t)
                .map(([r, n]) => `${NOME_DO_RESULTADO[r] ?? r}: ${n}`)
                .join(" · ")}
            />
          </div>
          <ConfigDoCpf ligado={k.ligado} escopo={k.escopo} />
          {k.ultimas.length > 0 && (
            <ul className="flex flex-col divide-y divide-line text-body-sm">
              {k.ultimas.map((u, i) => (
                <li key={`${u.quando}-${i}`} className="flex flex-wrap justify-between gap-2 py-2">
                  <Link href={`/admin/usuarios/${u.conta_id}`} className="underline underline-offset-2">
                    {u.nome ?? u.conta_id.slice(0, 8)}
                  </Link>
                  <span className="text-ink-muted">
                    {NOME_DO_RESULTADO[u.resultado] ?? u.resultado} · {horaDeBrasilia(u.quando)}
                  </span>
                  {u.motivo && <span className="w-full text-ink-muted">{u.motivo}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Secao>

      <Secao
        titulo="Registros de acesso"
        descricao="O IP, a data e a hora de cada uso da conta, de cada vaga publicada, entrevista marcada e CPF conferido. Ficam 6 meses (Marco Civil, art. 15) e só saem com ordem da Justiça."
      >
        <form className="grid gap-3 sm:grid-cols-4" action="/admin/cpf">
          <label className="flex flex-col gap-1.5 text-label">
            Conta (o código)
            <input name="conta" defaultValue={conta} className={classesEntrada} placeholder="c0000000-…" />
          </label>
          <label className="flex flex-col gap-1.5 text-label">
            Ou o IP
            <input name="ip" defaultValue={ip} className={classesEntrada} placeholder="200.1.2.3" />
          </label>
          <label className="flex flex-col gap-1.5 text-label">
            De
            <input type="date" name="desde" defaultValue={desde} className={classesEntrada} />
          </label>
          <label className="flex flex-col gap-1.5 text-label">
            Até
            <input type="date" name="ate" defaultValue={ate} className={classesEntrada} />
          </label>
          <button type="submit" className={classesBotao("primario", "md", "sm:col-span-4 sm:justify-self-start")}>
            Procurar
          </button>
        </form>
        {registros?.error && <p className="mt-3 text-body-sm text-danger">{registros.error.message}</p>}
        {procurar && !registros?.error && (
          <div className="mt-4 overflow-x-auto text-body-sm">
            {lista.length ? (
              <table className="w-full min-w-[44rem] text-left">
                <thead className="text-ink-muted">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Quando (Brasília)</th>
                    <th className="py-1 pr-3 font-medium">Conta</th>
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
                      <td className="py-1 pr-3">
                        <Link href={`/admin/usuarios/${r.conta_id}`} className="underline underline-offset-2">
                          {r.nome ?? r.conta_id.slice(0, 8)}
                        </Link>
                      </td>
                      <td className="py-1 pr-3">
                        {NOME_DO_EVENTO[r.evento] ?? r.evento}
                        {r.anuncio_id && (
                          <>
                            {" "}
                            <Link href={`/anuncio/${r.anuncio_id}`} className="underline underline-offset-2">
                              (vaga)
                            </Link>
                          </>
                        )}
                      </td>
                      <td className="py-1 pr-3 font-mono">{r.ip}</td>
                      <td className="max-w-[18rem] truncate py-1 text-ink-muted" title={r.navegador ?? ""}>
                        {r.navegador ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-ink-muted">Nenhum registro com essa busca.</p>
            )}
          </div>
        )}
      </Secao>
    </div>
  );
}
