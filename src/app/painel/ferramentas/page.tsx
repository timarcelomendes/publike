import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { CabecalhoDaPagina } from "@/components/painel/cabecalho-da-pagina";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { ICONES_DO_PAINEL } from "@/components/painel/icones-do-painel";
import { SoComSupabase } from "@/components/so-com-supabase";
import { MODO_DEMO } from "@/lib/config";
import { SELO_CORTESIA_CURTO } from "@/lib/cortesia";
import { copilotoLiberado, obterMeuPerfil, recursosPagos } from "@/lib/dados";
import { DESCRICAO_DAS_FERRAMENTAS, ferramentasDeContratar } from "@/lib/modo-painel";
import { marcaDoRecurso } from "@/lib/recursos-pagos";
import { contadoresDoPainel } from "@/lib/servidor/contadores-do-painel";
import { exigirUsuario } from "@/lib/sessao";
import { agoraDaRequisicao } from "@/lib/tempo";

export const metadata: Metadata = { title: "Ferramentas" };

// As ferramentas de quem contrata, pelo objetivo (10/12/2026, claude/plano-painel-simples-e-completo.md): até aqui,
// todas no menu (até 20 itens, quase sem uso: a Triagem com IA teve 16 visitas no mês, o Convite automático 17). O
// menu ficou com os principais e "Ferramentas"; aqui, cada uma com o que faz e os dias grátis.

export default function Ferramentas() {
  return (
    <Suspense fallback={<EsqueletoLista />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  if (MODO_DEMO) return <SoComSupabase />;
  await exigirUsuario("/painel/ferramentas");
  const [perfil, recursos, copiloto, contadores, agora] = await Promise.all([
    obterMeuPerfil().catch(() => null),
    recursosPagos(),
    copilotoLiberado(),
    contadoresDoPainel(),
    agoraDaRequisicao(),
  ]);
  // a pílula de cada recurso pago, como no menu: "15 dias grátis", "faltam N dias", o grátis do mês ou nada
  const pilulas = recursos
    ? {
        copiloto: marcaDoRecurso(recursos.copiloto, agora, "copiloto").curto,
        testes: marcaDoRecurso(recursos.testes, agora, "testes").curto,
        video: recursos.video.indisponivel ? undefined : marcaDoRecurso(recursos.video, agora, "video").curto,
        automacoes: recursos.automacoes.indisponivel
          ? undefined
          : marcaDoRecurso(recursos.automacoes, agora, "automacoes").curto,
      }
    : undefined;
  const grupos = ferramentasDeContratar(perfil?.tipo ?? null, { copiloto, pilulas });

  return (
    <div className="flex flex-col gap-8">
      <CabecalhoDaPagina
        titulo="Ferramentas"
        descricao="Para atrair mais gente, escolher melhor e ver os seus números. As que têm dias grátis dizem quanto falta."
      />
      {grupos.map((g) => (
        <section key={g.nome} aria-labelledby={`grupo-${g.nome}`} className="flex flex-col gap-3">
          <h3 id={`grupo-${g.nome}`} className="text-h3">
            {g.nome === "Conta" ? "Sua conta" : g.nome}
          </h3>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {g.secoes.map((s) => {
              const Icone = ICONES_DO_PAINEL[s.icone];
              const n = s.contador ? (contadores[s.contador] ?? 0) : 0;
              const cortesia = typeof s.cortesia === "string" ? s.cortesia : s.cortesia ? SELO_CORTESIA_CURTO : null;
              return (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    className="flex h-full min-h-20 items-start gap-3 rounded-lg border border-line bg-surface-200 p-4 transition-colors hover:bg-surface-300"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-md bg-surface-300 text-ink">
                      <Icone aria-hidden className="size-5" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label">
                        {s.nome}
                        {n > 0 && (
                          <span className="rounded-pill bg-terra-soft px-1.5 text-caption leading-6 text-terra-text tabular-nums">
                            {n > 99 ? "99+" : n}
                            <span className="sr-only"> {n === 1 ? "novo" : "novos"}</span>
                          </span>
                        )}
                      </span>
                      {DESCRICAO_DAS_FERRAMENTAS[s.href] && (
                        <span className="text-body-sm text-ink-muted">{DESCRICAO_DAS_FERRAMENTAS[s.href]}</span>
                      )}
                      {cortesia && (
                        <span className="text-body-sm font-semibold text-cerrado-text">
                          {cortesia.startsWith("falta") ? `${cortesia} grátis` : cortesia}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
