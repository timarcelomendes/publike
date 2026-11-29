import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ConfigDoCpf } from "@/components/admin/cpf";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { horaDeBrasilia, NOME_DO_EVENTO, type RegistroDeAcesso } from "@/components/admin/identidade-da-conta";
import { Situacao } from "@/components/admin/ui";
import { classesBotao } from "@/components/ui/botao";
import { classesEntrada } from "@/components/ui/campo";
import { primeiro } from "@/lib/formato";
import { exigirAdminLocal } from "@/lib/supabase/admin";
import { agoraDaRequisicao } from "@/lib/tempo";
import { UUID } from "@/lib/validacao";

export const metadata: Metadata = { title: "CPF e acessos" };

// Admin › CPF e acessos (migrações 20271028120000, 20271029120000 e 20271103120000), só no computador do dono.
// Refeita em 29/11/2026 (Marcelo: "NAO GOSTEI DA TELA": poluída, a lista não ajudava, o visual e os registros no meio):
// abre no progresso e em quem falta confirmar, com o aviso pronto para mandar pelo WhatsApp ou pelo e-mail; os
// registros de acesso ficam na outra aba; para quem vale e o desligar, recolhidos no fim.

type Config = {
  ligado: boolean;
  escopo: "pessoa" | "sem_cnpj" | "todas";
  ligado_em: string | null;
  conferidas: number;
  no_ar_pessoa: number;
  no_ar_sem_cnpj: number;
  no_ar_todas?: number;
};

type Falta = {
  id: string;
  nome: string | null;
  tipo: string;
  tem_cnpj: boolean;
  whatsapp: string | null;
  email: string | null;
  vaga: string | null;
  vagas: number;
  esperando: number;
  avisada_em: string | null;
  leu: boolean | null;
  tentativas: number;
  ultimo_resultado: string | null;
};
type Confirmou = {
  id: string;
  nome: string | null;
  tipo: string | null;
  quando: string;
  nome_curto: string | null;
  final: string | null;
  vagas: number;
  desde_que_ligou: boolean;
};
type Pendentes = { faltam: Falta[]; com_cpf?: number; confirmaram?: Confirmou[] };

const NOME_DO_TIPO: Record<string, string> = { pessoa: "Pessoa", empresa: "Empresa", comercio: "Comércio", agencia: "Agência" };
const LINK_DO_CPF = "https://publike.org/perfil/conferir";

/** O aviso para a conta, pronto: o que ela ganha, os candidatos esperando e o link. Quem manda é a equipe. */
function avisoPara(f: Falta) {
  const nome = (f.tipo === "pessoa" ? f.nome?.trim().split(/\s+/)[0] : f.nome?.trim()) || "";
  const vaga = f.vaga ? `*${f.vaga}*` : "sua vaga";
  const esperando =
    f.esperando > 0
      ? `A ${vaga} tem ${f.esperando === 1 ? "1 candidato esperando" : `${f.esperando} candidatos esperando`} a sua resposta.`
      : `É sobre a ${vaga}.`;
  return `Oi${nome ? `, ${nome}` : ""}! Aqui é o Marcelo, do Publike. ${esperando} Para responder os candidatos, publicar e mudar vagas, agora o Publike pede o CPF de quem contrata, uma vez só: leva 1 minuto e o número não aparece para ninguém. A vaga passa a mostrar quem publicou, e os candidatos confiam mais. É só entrar aqui: ${LINK_DO_CPF}`;
}

const numeroDoWhatsapp = (n: string | null) => {
  const d = (n ?? "").replace(/\D/g, "");
  if (!d) return null;
  return d.length <= 11 ? `55${d}` : d;
};

function haQuanto(iso: string, agora: number) {
  const min = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 60_000));
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`;
}

type Aba = "falta" | "confirmaram" | "acessos";

export default function PaginaCpf({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      {searchParams.then((sp) => (
        <Conteudo
          aba={primeiro(sp.aba) === "acessos" ? "acessos" : primeiro(sp.aba) === "confirmaram" ? "confirmaram" : "falta"}
          todas={primeiro(sp.ver) === "todas"}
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

/** As duas abas, como pílulas. */
function Abas({ ativa, faltam, confirmaram }: { ativa: Aba; faltam: number | null; confirmaram: number | null }) {
  const aba = (id: Aba, nome: string, href: string, n?: number | null) => (
    <Link
      href={href}
      aria-current={ativa === id ? "page" : undefined}
      className={`inline-flex min-h-10 items-center gap-2 rounded-pill border px-4 text-label ${
        ativa === id ? "border-ink bg-ink text-surface-100" : "border-line bg-surface-200 text-ink hover:border-line-strong"
      }`}
    >
      {nome}
      {typeof n === "number" && <span className="tabular-nums opacity-75">{n}</span>}
    </Link>
  );
  return (
    <nav aria-label="CPF e acessos" className="flex flex-wrap gap-2">
      {aba("falta", "Quem falta confirmar", "/admin/cpf", faltam)}
      {aba("confirmaram", "Já confirmaram", "/admin/cpf?aba=confirmaram", confirmaram)}
      {aba("acessos", "Registros de acesso", "/admin/cpf?aba=acessos")}
    </nav>
  );
}

async function Conteudo({
  aba,
  todas,
  conta: pedida,
  ip,
  desde,
  ate,
}: {
  aba: Aba;
  todas: boolean;
  conta: string;
  ip: string;
  desde: string;
  ate: string;
}) {
  const c = await exigirAdminLocal();
  const [config, dPendentes, agora] = await Promise.all([
    c.rpc("admin_config_cpf"),
    // sem a migração 20271103120000, a lista não aparece
    c.rpc("admin_cpf_pendentes"),
    agoraDaRequisicao(),
  ]);
  if (config.error)
    return <Situacao ok={false}>Falta rodar as migrações 20271028120000 e 20271029120000 no banco.</Situacao>;
  const k = config.data as unknown as Config;
  const p = dPendentes.error || !dPendentes.data ? null : (dPendentes.data as unknown as Pendentes);
  const faltam = p?.faltam ?? [];
  const nomeDoEscopo =
    k.escopo === "pessoa" ? "só pessoa física" : k.escopo === "todas" ? "toda conta que contrata" : "toda conta sem CNPJ";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-h2">CPF de quem contrata</h2>
          <span
            className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-label ${
              k.ligado ? "bg-tom-servico text-cerrado-text" : "bg-surface-300 text-ink-muted"
            }`}
          >
            <span aria-hidden className={`size-2 rounded-pill ${k.ligado ? "bg-cerrado" : "bg-ink-muted"}`} />
            {k.ligado ? `Ligado · ${nomeDoEscopo}` : "Desligado"}
          </span>
        </div>
        <Abas ativa={aba} faltam={p ? faltam.length : null} confirmaram={p?.confirmaram ? p.confirmaram.length : null} />
      </header>

      {aba === "falta" ? (
        <QuemFalta k={k} p={p} todas={todas} agora={agora} />
      ) : aba === "confirmaram" ? (
        <JaConfirmaram lista={p?.confirmaram ?? []} agora={agora} />
      ) : (
        <Acessos c={c} pedida={pedida} ip={ip} desde={desde} ate={ate} />
      )}
    </div>
  );
}

function QuemFalta({ k, p, todas, agora }: { k: Config; p: Pendentes | null; todas: boolean; agora: number }) {
  const faltam = p?.faltam ?? [];
  const comCandidatos = faltam.filter((f) => f.esperando > 0);
  const esperando = comCandidatos.reduce((a, f) => a + f.esperando, 0);
  const lista = todas || comCandidatos.length === 0 ? faltam : comCandidatos;
  const comCpf = p?.com_cpf ?? 0;
  const total = comCpf + faltam.length;
  const parte = total ? Math.round((comCpf / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      {p && (
        <section aria-label="Progresso" className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-h1 tabular-nums">
              {comCpf} de {total}
            </span>
            <span className="text-body text-ink-muted">contas com vaga no ar já confirmaram o CPF</span>
          </p>
          <div className="h-3 overflow-hidden rounded-pill bg-surface-300" role="presentation">
            <div className="h-full rounded-pill bg-cerrado" style={{ width: `${Math.max(parte, comCpf ? 2 : 0)}%` }} />
          </div>
          {esperando > 0 && (
            <p className="text-body">
              <strong className="text-terra-text">
                {esperando} {esperando === 1 ? "candidato espera" : "candidatos esperam"} resposta
              </strong>{" "}
              {comCandidatos.length === 1 ? "em 1 conta: ela só responde" : `em ${comCandidatos.length} contas: elas só respondem`} depois
              do CPF.
            </p>
          )}
        </section>
      )}

      {p && faltam.length > 0 && (
        <section aria-labelledby="falta-titulo" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 id="falta-titulo" className="text-h3">
              {todas || comCandidatos.length === 0 ? "Todas as contas que faltam" : "Com candidatos esperando"}
            </h3>
            {comCandidatos.length > 0 && comCandidatos.length < faltam.length && (
              <Link href={todas ? "/admin/cpf" : "/admin/cpf?ver=todas"} className="text-body-sm underline underline-offset-2">
                {todas ? `Só as com candidatos esperando (${comCandidatos.length})` : `Ver todas as ${faltam.length}`}
              </Link>
            )}
          </div>
          <p className="text-body-sm text-ink-muted">
            O aviso já vai escrito, com o link de confirmar: confira e envie do seu WhatsApp ou do seu e-mail.
          </p>
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface-200">
            {lista.map((f) => {
              const zap = numeroDoWhatsapp(f.whatsapp);
              const texto = avisoPara(f);
              const detalhes = [
                `${NOME_DO_TIPO[f.tipo] ?? f.tipo}${f.tem_cnpj ? " com CNPJ" : ""}`,
                f.vagas === 1 ? "1 vaga no ar" : `${f.vagas} vagas no ar`,
                f.avisada_em ? `aviso no sino ${haQuanto(f.avisada_em, agora)}, ${f.leu ? "leu" : "não leu"}` : "sem aviso no sino",
                f.tentativas ? `tentou ${f.tentativas === 1 ? "1 vez" : `${f.tentativas} vezes`}` : null,
              ].filter(Boolean);
              return (
                <li key={f.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <span
                      className={`grid size-12 shrink-0 place-items-center rounded-lg text-h3 tabular-nums ${
                        f.esperando > 0 ? "bg-terra-soft text-terra-text" : "bg-surface-300 text-ink-muted"
                      }`}
                      title={`${f.esperando} candidatos esperando resposta`}
                    >
                      {f.esperando}
                    </span>
                    <div className="min-w-0">
                      <Link href={`/admin/usuarios/${f.id}`} className="text-label underline-offset-2 hover:underline">
                        {f.nome ?? f.id.slice(0, 8)}
                      </Link>
                      {f.vaga && <p className="truncate text-body-sm">{f.vaga}</p>}
                      <p className="text-caption text-ink-muted">{detalhes.join(" · ")}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                    {zap && (
                      <a
                        href={`https://wa.me/${zap}?text=${encodeURIComponent(texto)}`}
                        target="_blank"
                        rel="noreferrer"
                        className={classesBotao("primario", "sm")}
                      >
                        Avisar no WhatsApp
                      </a>
                    )}
                    {f.email && (
                      <a
                        href={`mailto:${f.email}?subject=${encodeURIComponent("Seus candidatos no Publike estão esperando")}&body=${encodeURIComponent(texto.replace(/\*/g, ""))}`}
                        className={classesBotao(zap ? "secundario" : "primario", "sm")}
                      >
                        E-mail
                      </a>
                    )}
                    {!zap && !f.email && <span className="text-body-sm text-ink-muted">Sem WhatsApp nem e-mail</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {p && k.ligado && faltam.length === 0 && <Situacao ok>Todas as contas com vaga no ar já confirmaram o CPF.</Situacao>}

      <details className="rounded-lg border border-line bg-surface-200 p-4 [&[open]>summary]:mb-4">
        <summary className="cursor-pointer text-label">
          {k.ligado ? "Para quem vale, e desligar" : "Ligar a conferência do CPF"}
        </summary>
        <ConfigDoCpf
          ligado={k.ligado}
          escopo={k.escopo}
          contas={{ todas: k.no_ar_todas, sem_cnpj: k.no_ar_sem_cnpj, pessoa: k.no_ar_pessoa }}
        />
        {k.conferidas === 0 && (
          <p className="mt-4 text-body-sm text-ink-muted">
            Antes de ligar: a <code>DIDIT_API_KEY</code> (com a primeira recarga na Didit) e a <code>CPF_CHAVE</code>{" "}
            (gere em{" "}
            <Link href="/admin/chaves" className="underline underline-offset-2">
              Admin › Chaves
            </Link>
            ) na Vercel e no .env.local deste computador.
          </p>
        )}
        {k.ligado_em && <p className="mt-4 text-caption text-ink-muted">Ligado em {horaDeBrasilia(k.ligado_em)}.</p>}
      </details>
    </div>
  );
}

/** Quem já confirmou o CPF (29/11/2026, Marcelo: "QUERO VER QUEM JÁ CONFIRMOU NA TELA"), da mais nova para a mais velha. */
function JaConfirmaram({ lista, agora }: { lista: Confirmou[]; agora: number }) {
  if (!lista.length)
    return <p className="text-body text-ink-muted">Ninguém confirmou o CPF ainda.</p>;
  return (
    <section className="flex flex-col gap-3">
      <p className="text-body-sm text-ink-muted">
        Como o nome aparece nas vagas (“Publicado por”) e o final do CPF. O número inteiro abre na página da conta, e fica
        anotado quando abriu.
      </p>
      <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface-200">
        {lista.map((x) => (
          <li key={x.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:gap-4">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-tom-servico text-cerrado-text">
              ✓
            </span>
            <div className="min-w-0 flex-1">
              <Link href={`/admin/usuarios/${x.id}`} className="text-label underline-offset-2 hover:underline">
                {x.nome ?? x.id.slice(0, 8)}
              </Link>
              <p className="text-body-sm">
                {x.nome_curto ? (
                  <>
                    Publicado por <strong>{x.nome_curto}</strong>
                  </>
                ) : (
                  "Sem o nome curto"
                )}
                {x.final ? <span className="text-ink-muted"> · CPF final {x.final}</span> : null}
              </p>
              <p className="text-caption text-ink-muted">
                {[
                  x.tipo ? (NOME_DO_TIPO[x.tipo] ?? x.tipo) : null,
                  x.vagas === 1 ? "1 vaga no ar" : `${x.vagas} vagas no ar`,
                  x.desde_que_ligou ? "confirmou depois do pedido" : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <span className="shrink-0 text-body-sm text-ink-muted" title={horaDeBrasilia(x.quando)}>
              {haQuanto(x.quando, agora)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Acessos({
  c,
  pedida,
  ip,
  desde,
  ate,
}: {
  c: Awaited<ReturnType<typeof exigirAdminLocal>>;
  pedida: string;
  ip: string;
  desde: string;
  ate: string;
}) {
  // a conta pelo nome: um nome só, a conta; vários, a escolha
  const nomeBuscado = pedida.trim() && !UUID.test(pedida.trim()) ? pedida.trim().slice(0, 60) : "";
  const achadas = nomeBuscado
    ? (((await c.from("perfis").select("id, nome, tipo").ilike("nome", `%${nomeBuscado.replace(/[%_\\]/g, "")}%`).limit(12)).data ??
        []) as { id: string; nome: string | null; tipo: string }[])
    : [];
  const conta = UUID.test(pedida.trim()) ? pedida.trim() : achadas.length === 1 ? achadas[0].id : "";
  const procurar = UUID.test(conta) || ip.trim() !== "";
  const registros = procurar
    ? await c.rpc("admin_registros_de_acesso", {
        ...(UUID.test(conta) ? { p_conta: conta } : {}),
        ...(ip.trim() ? { p_ip: ip.trim() } : {}),
        ...(diaDeBrasilia(desde, false) ? { p_desde: diaDeBrasilia(desde, false) } : {}),
        ...(diaDeBrasilia(ate, true) ? { p_ate: diaDeBrasilia(ate, true) } : {}),
        p_limite: 500,
      })
    : null;
  const lista = (registros?.data ?? []) as unknown as RegistroDeAcesso[];
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5">
      <p className="max-w-2xl text-body-sm text-ink-muted">
        O IP, a data e a hora de cada uso da conta, de cada vaga publicada, entrevista marcada e CPF conferido. Ficam 6
        meses (Marco Civil, art. 15) e só saem com ordem da Justiça.
      </p>
        <form className="grid gap-3 sm:grid-cols-4" action="/admin/cpf">
          <input type="hidden" name="aba" value="acessos" />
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
                    href={`/admin/cpf?${new URLSearchParams({ aba: "acessos", conta: a.id, ...(desde ? { desde } : {}), ...(ate ? { ate } : {}) })}`}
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
    </section>
  );
}
