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
import { agoraDaRequisicao } from "@/lib/tempo";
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

/** Quem falta confirmar e quem confirmou desde que ligou (migração 20271103120000). */
type Pendentes = {
  escopo: string;
  faltam: {
    id: string;
    nome: string | null;
    tipo: string;
    tem_cnpj: boolean;
    vagas: number;
    esperando: number;
    avisada_em: string | null;
    leu: boolean | null;
    tentativas: number;
    ultimo_resultado: string | null;
    ultima_tentativa: string | null;
  }[];
  confirmaram: { id: string; nome: string | null; quando: string }[];
};

const NOME_DO_TIPO: Record<string, string> = { pessoa: "Pessoa", empresa: "Empresa", comercio: "Comércio", agencia: "Agência" };

/** O motivo da tentativa que não consultou, em português (o que veio da Didit vai embaixo, menor). */
function motivoExplicado(motivo: string) {
  if (/HTTP 401/.test(motivo)) return "A Didit recusou a chave (DIDIT_API_KEY errada ou faltando na Vercel).";
  if (/HTTP 403/.test(motivo) && /top-up|paid plan/i.test(motivo)) return "A Didit pedia a primeira recarga da conta.";
  if (/HTTP 402|saldo|balance|credits?/i.test(motivo)) return "Acabou o saldo na Didit.";
  if (/sem conex|ECONN|timeout|tempo/i.test(motivo)) return "A Didit não respondeu a tempo.";
  if (/HTTP 5\d\d/.test(motivo)) return "A Didit estava fora do ar.";
  return null;
}

/** "há 25 min", "há 3 h", "há 2 dias". */
function haQuanto(iso: string, agora: number) {
  const min = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 60_000));
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`;
}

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

async function Conteudo({ conta: pedida, ip, desde, ate }: { conta: string; ip: string; desde: string; ate: string }) {
  const c = await exigirAdminLocal();
  // a conta pelo nome (29/11/2026): um nome só, a conta; vários, a escolha
  const nomeBuscado = pedida.trim() && !UUID.test(pedida.trim()) ? pedida.trim().slice(0, 60) : "";
  const achadas = nomeBuscado
    ? (((await c.from("perfis").select("id, nome, tipo").ilike("nome", `%${nomeBuscado.replace(/[%_\\]/g, "")}%`).limit(12)).data ??
        []) as { id: string; nome: string | null; tipo: string }[])
    : [];
  const conta = UUID.test(pedida.trim()) ? pedida.trim() : achadas.length === 1 ? achadas[0].id : "";
  const procurar = UUID.test(conta) || ip.trim() !== "";
  const [config, registros, dPendentes, agora] = await Promise.all([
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
    // sem a migração 20271103120000, a lista de quem falta não aparece
    c.rpc("admin_cpf_pendentes"),
    agoraDaRequisicao(),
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
  const p = dPendentes.error || !dPendentes.data ? null : (dPendentes.data as unknown as Pendentes);
  const faltam = p?.faltam ?? [];
  const esperando = faltam.reduce((a, f) => a + f.esperando, 0);
  const semAviso = faltam.filter((f) => !f.avisada_em).length;
  // já conferiu alguém: a Didit e a chave estão certas, e o passo a passo fica recolhido
  const configurado = k.conferidas > 0;
  const tentativas = Object.values(t).reduce((a, b) => a + b, 0);
  const nomeDoEscopo = k.escopo === "pessoa" ? "só pessoa física" : k.escopo === "todas" ? "toda conta que contrata" : "toda conta sem CNPJ";

  return (
    <div className="flex flex-col gap-6">
      <Secao
        titulo="Conferir o CPF de quem contrata"
        descricao="Quem contrata só publica, muda a vaga e responde os candidatos depois de confirmar o CPF na Receita (pela Didit). A vaga mostra “Publicado por” com o nome curto. As vagas no ar continuam no ar."
      >
        <div className="flex flex-col gap-5">
          <Situacao ok={k.ligado}>
            {k.ligado ? (
              <>
                <strong>Ligado para {nomeDoEscopo}</strong>
                {k.ligado_em ? ` desde ${horaDeBrasilia(k.ligado_em)} (${haQuanto(k.ligado_em, agora)})` : ""}.
              </>
            ) : (
              <>
                <strong>Desligado:</strong> as vagas saem sem o CPF.
              </>
            )}
          </Situacao>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Numero
              rotulo="Já confirmaram"
              valor={k.conferidas}
              detalhe={p && k.ligado ? `${p.confirmaram.length} desde que ligou` : "CPFs conferidos"}
            />
            {p && (
              <Numero
                rotulo={k.ligado ? "Faltam confirmar" : "Precisariam confirmar"}
                valor={faltam.length}
                alerta={k.ligado && faltam.length > 0}
                detalhe="contas com vaga no ar"
              />
            )}
            {p && (
              <Numero
                rotulo="Candidatos esperando"
                valor={esperando}
                alerta={k.ligado && esperando > 0}
                detalhe="nas vagas de quem falta: a conta só responde depois do CPF"
              />
            )}
            <Numero
              rotulo="Tentativas em 7 dias"
              valor={tentativas}
              detalhe={
                Object.entries(t)
                  .map(([r, n]) => `${NOME_DO_RESULTADO[r] ?? r}: ${n}`)
                  .join(" · ") || "nenhuma"
              }
            />
          </div>

          {p && faltam.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-label">
                {k.ligado ? "Quem falta confirmar" : "Quem precisaria confirmar"}
                <span className="font-normal text-ink-muted">
                  {" "}
                  · quem tem candidatos esperando vem primeiro
                  {k.ligado && semAviso > 0 ? ` · ${semAviso} sem o pedido no sino (a conta é nova ou já tinha um pedido no mês)` : ""}
                </span>
              </h3>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[46rem] text-left text-body-sm">
                  <thead className="bg-surface-300 text-ink-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Conta</th>
                      <th className="px-3 py-2 text-right font-medium">Vagas no ar</th>
                      <th className="px-3 py-2 text-right font-medium">Candidatos esperando</th>
                      <th className="px-3 py-2 font-medium">Pedido no sino</th>
                      <th className="px-3 py-2 font-medium">Tentou confirmar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {faltam.slice(0, 40).map((f) => (
                      <tr key={f.id}>
                        <td className="px-3 py-2">
                          <Link href={`/admin/usuarios/${f.id}`} className="underline underline-offset-2">
                            {f.nome ?? f.id.slice(0, 8)}
                          </Link>
                          <span className="text-ink-muted">
                            {" "}
                            · {NOME_DO_TIPO[f.tipo] ?? f.tipo}
                            {f.tem_cnpj ? " com CNPJ" : ""}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{f.vagas}</td>
                        <td className={`px-3 py-2 text-right tabular-nums ${f.esperando > 0 ? "font-semibold text-terra-text" : "text-ink-muted"}`}>
                          {f.esperando}
                        </td>
                        <td className="px-3 py-2 text-ink-muted">
                          {f.avisada_em ? `${haQuanto(f.avisada_em, agora)}${f.leu ? ", leu" : ", não leu"}` : "—"}
                        </td>
                        <td className="px-3 py-2 text-ink-muted">
                          {f.tentativas
                            ? `${NOME_DO_RESULTADO[f.ultimo_resultado ?? ""] ?? f.ultimo_resultado}${f.ultima_tentativa ? `, ${haQuanto(f.ultima_tentativa, agora)}` : ""}${f.tentativas > 1 ? ` (${f.tentativas} vezes)` : ""}`
                            : "não tentou"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {faltam.length > 40 && <p className="text-body-sm text-ink-muted">E mais {faltam.length - 40} contas.</p>}
            </div>
          )}
          {p && k.ligado && faltam.length === 0 && (
            <Situacao ok>Todas as contas com vaga no ar já confirmaram o CPF.</Situacao>
          )}

          {p && k.ligado && p.confirmaram.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-label">Confirmaram desde que ligou</h3>
              <ul className="flex flex-wrap gap-2 text-body-sm">
                {p.confirmaram.map((x) => (
                  <li key={x.id} className="rounded-pill border border-line px-3 py-1">
                    <Link href={`/admin/usuarios/${x.id}`} className="underline underline-offset-2">
                      {x.nome ?? x.id.slice(0, 8)}
                    </Link>
                    <span className="text-ink-muted"> · {haQuanto(x.quando, agora)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <ConfigDoCpf
            ligado={k.ligado}
            escopo={k.escopo}
            contas={{ todas: k.no_ar_todas, sem_cnpj: k.no_ar_sem_cnpj, pessoa: k.no_ar_pessoa }}
          />

          {k.ultimas.length > 0 && (
            <details className="rounded-md border border-line p-3 [&[open]>summary]:mb-2">
              <summary className="cursor-pointer text-label">As últimas tentativas ({k.ultimas.length})</summary>
              <ul className="flex flex-col divide-y divide-line text-body-sm">
                {k.ultimas.map((u, i) => {
                  const explicado = u.motivo ? motivoExplicado(u.motivo) : null;
                  return (
                    <li key={`${u.quando}-${i}`} className="flex flex-col gap-0.5 py-2">
                      <span className="flex flex-wrap justify-between gap-2">
                        <Link href={`/admin/usuarios/${u.conta_id}`} className="underline underline-offset-2">
                          {u.nome ?? u.conta_id.slice(0, 8)}
                        </Link>
                        <span className={u.resultado === "conferido" ? "text-cerrado-text" : "text-ink-muted"}>
                          {NOME_DO_RESULTADO[u.resultado] ?? u.resultado} · {horaDeBrasilia(u.quando)}
                        </span>
                      </span>
                      {explicado && <span>{explicado}</span>}
                      {u.motivo && (
                        <span className="text-caption text-ink-muted [overflow-wrap:anywhere]">
                          {explicado ? `A Didit: ${u.motivo}` : u.motivo}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </details>
          )}

          <details open={!configurado} className="rounded-md border border-line p-3 text-body-sm [&[open]>summary]:mb-2">
            <summary className="cursor-pointer text-label">
              {configurado ? "A configuração (a Didit e a chave já funcionam)" : "Antes de ligar: a Didit e a chave"}
            </summary>
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-ink-muted">
              <li>
                Na Vercel, a <code>DIDIT_API_KEY</code> da conta da Didit (com a primeira recarga feita: sem ela, a Didit
                recusa a consulta).
              </li>
              <li>
                A <code>CPF_CHAVE</code>, gerada em{" "}
                <Link href="/admin/chaves" className="underline underline-offset-2">
                  Admin › Chaves
                </Link>
                , na Vercel e no .env.local deste computador (é o que abre o CPF de uma conta aqui).
              </li>
              <li>Cada consulta custa US$ 0,20 na Didit.</li>
            </ol>
          </details>
        </div>
      </Secao>

      <Secao
        titulo="Registros de acesso"
        descricao="O IP, a data e a hora de cada uso da conta, de cada vaga publicada, entrevista marcada e CPF conferido. Ficam 6 meses (Marco Civil, art. 15) e só saem com ordem da Justiça."
      >
        <form className="grid gap-3 sm:grid-cols-4" action="/admin/cpf">
          <label className="flex flex-col gap-1.5 text-label">
            Conta (o nome ou o código)
            <input name="conta" defaultValue={pedida} className={classesEntrada} placeholder="Padaria Pão Quente" />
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
        {nomeBuscado && achadas.length === 0 && (
          <p className="mt-3 text-body-sm text-ink-muted">Nenhuma conta com “{nomeBuscado}” no nome.</p>
        )}
        {nomeBuscado && achadas.length > 1 && (
          <div className="mt-3 flex flex-col gap-2 text-body-sm">
            <p className="text-ink-muted">{achadas.length >= 12 ? "Mais de 11 contas" : `${achadas.length} contas`} com “{nomeBuscado}”: escolha uma.</p>
            <ul className="flex flex-wrap gap-2">
              {achadas.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/admin/cpf?${new URLSearchParams({ conta: a.id, ...(desde ? { desde } : {}), ...(ate ? { ate } : {}) })}`}
                    className="inline-flex rounded-pill border border-line px-3 py-1 underline-offset-2 hover:underline"
                  >
                    {a.nome ?? a.id.slice(0, 8)} · {NOME_DO_TIPO[a.tipo] ?? a.tipo}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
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
