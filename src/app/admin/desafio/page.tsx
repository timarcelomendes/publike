import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AprovarSugeridas,
  DicasParaOlhar,
  EditorDeSituacao,
  LigarAvisosDoDesafio,
  NovaSituacao,
  PostDaSemana,
  SugestoesDoDesafio,
} from "@/components/admin/desafio";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { Secao } from "@/components/admin/ui";
import { Aviso } from "@/components/ui/basicos";
import type { SituacaoNoAdmin } from "@/lib/acoes/desafio";
import { FUNCOES_DESAFIO, funcaoDoDesafio } from "@/lib/desafio";
import { exigirAdminLocal } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Desafio Publike" };

// Admin › Desafio Publike (migração 20271214120000; claude/plano-desafio-resolve-ai.md), só no computador do dono. Nada vai
// ao ar sem a equipe aprovar, e os avisos (segunda 12h e domingo 18h) começam desligados. Desde 11/12/2026 (o banco de
// situações, migração 20280106120000), aprovar põe a situação no banco (o treino), e a da semana de cada área sai do
// sorteio de domingo, 18h, entre as que nunca foram a da semana; aqui dá para fixar uma até a semana abrir.

type Dados = {
  semana: string;
  avisos_ligados: boolean;
  situacoes: (SituacaoNoAdmin & { id: string; respostas: number; media: number | null; douradas: number; jogadas: number })[];
  /** por área: quantas aprovadas ainda podem ser sorteadas (migração 20280106120000) */
  ineditas?: Record<string, number>;
  votos_semana: number;
  avisados_semana: number;
};

export default function PaginaDesafioAdmin() {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const c = await exigirAdminLocal();
  const { data, error } = await c.rpc("admin_desafio");
  if (error) {
    return (
      <Aviso tipo="alerta" titulo="Rode a migração">
        Falta rodar a migração 20271214120000 no banco para usar o Desafio Publike.
      </Aviso>
    );
  }
  const d = data as unknown as Dados;
  const daSemana = d.situacoes.filter((s) => s.estado === "aprovada" && s.semana === d.semana);
  const proximos = Object.fromEntries(
    FUNCOES_DESAFIO.map((f) => [f.id, Math.max(0, ...d.situacoes.filter((s) => s.funcao === f.id).map((s) => s.numero)) + 1]),
  );
  // a segunda da próxima semana (a do sorteio de domingo)
  const proxima = new Date(`${d.semana}T12:00:00Z`);
  proxima.setUTCDate(proxima.getUTCDate() + 7);
  const proximaSemana = proxima.toISOString().slice(0, 10);
  const dataCurta = (x: string) => x.split("-").reverse().slice(0, 2).join("/");
  // a fase 2 (migração 20271215120000): sem ela, sem o post e sem as dicas
  const dicas = await c.rpc("admin_desafio_dicas");
  // as sugestões de quem usa (migração 20271218120000): sem ela, a seção não aparece
  const sugestoes = await c.rpc("admin_desafio_sugestoes");
  // o post: as situações que já foram ao ar (esta semana e as anteriores), da mais nova para a mais antiga
  const noAr = d.situacoes
    .filter((s) => s.estado === "aprovada" && s.semana && s.semana <= d.semana)
    .sort((a, b) => (b.semana ?? "").localeCompare(a.semana ?? "") || a.funcao.localeCompare(b.funcao))
    .map((s) => ({
      id: s.id,
      titulo: s.titulo,
      funcao: s.funcao,
      rotulo: `${s.semana} · ${funcaoDoDesafio(s.funcao).curto} · ${s.titulo} (${s.respostas} respostas)`,
    }));
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1">Desafio Publike</h1>
      <Secao
        titulo="Esta semana"
        descricao={`Semana de ${dataCurta(d.semana)}: ${daSemana.length} de ${FUNCOES_DESAFIO.length} áreas com a da semana, ${d.votos_semana} votos e ${d.avisados_semana} avisos mandados. A da semana de ${dataCurta(proximaSemana)} é sorteada no domingo, às 18h.`}
      >
        <p className="text-body-sm text-ink-muted">
          {d.avisos_ligados
            ? "Os avisos estão ligados: a semana sai na segunda às 12h (no sino, no celular e no e-mail de quem procura trabalho) e o resultado no domingo às 18h."
            : "Os avisos estão desligados. A página /desafio mostra as situações aprovadas da semana mesmo assim; ninguém é avisado."}
        </p>
        <LigarAvisosDoDesafio ligados={d.avisos_ligados} />
      </Secao>
      {!dicas.error && (
        <>
          <Secao
            titulo="Post da semana: #QuemVocêContrataria"
            descricao="Duas respostas reais, sem nome, só de quem marcou que pode usar nas redes (e que tem 18 anos ou mais). Baixe a imagem e poste com a legenda."
          >
            <PostDaSemana situacoes={noAr} />
          </Secao>
          <Secao
            titulo="Dicas das Referências para olhar"
            descricao="A IA revisa cada dica antes de aparecer para quem respondeu. Aqui ficam as que ela reteve ou não conseguiu revisar."
          >
            <DicasParaOlhar dicas={dicas.data ?? []} />
          </Secao>
        </>
      )}
      {!sugestoes.error && (
        <Secao
          titulo="Sugestões de quem usa"
          descricao="Áreas e situações que as pessoas pediram em /desafio, a área mais pedida primeiro. Use como ideia para as próximas situações."
        >
          <SugestoesDoDesafio sugestoes={sugestoes.data ?? []} />
        </Secao>
      )}
      <Secao
        titulo="Situação nova"
        descricao="Escreva ou peça à IA. Confira o texto e, nas de lei, a regra e a fonte antes de aprovar."
      >
        <NovaSituacao titulos={d.situacoes.map((s) => s.titulo)} proximos={proximos} />
      </Secao>
      {FUNCOES_DESAFIO.map((f) => {
        const daArea = d.situacoes
          .filter((s) => s.funcao === f.id)
          .sort(
            (a, b) =>
              Number(b.semana === proximaSemana) - Number(a.semana === proximaSemana) ||
              Number(b.semana === d.semana) - Number(a.semana === d.semana) ||
              Number(b.estado === "aprovada") - Number(a.estado === "aprovada") ||
              a.numero - b.numero,
          );
        if (!daArea.length) return null;
        const ineditas = d.ineditas?.[f.id] ?? 0;
        const agora = daArea.find((s) => s.estado === "aprovada" && s.semana === d.semana);
        const aSeguir = daArea.find((s) => s.estado === "aprovada" && s.semana === proximaSemana);
        const sugeridasCompletas = daArea.filter(
          (s) => s.estado === "sugerida" && (s.cartas?.length ?? 0) >= 3 && s.extra && s.extra_referencia,
        ).length;
        return (
          <Secao
            key={f.id}
            titulo={f.nome}
            descricao={[
              `Da semana: ${agora ? agora.titulo : "nenhuma"}.`,
              `De ${dataCurta(proximaSemana)}: ${aSeguir ? `${aSeguir.titulo}${aSeguir.sorteada ? " (sorteada)" : ""}` : "sai no sorteio de domingo"}.`,
              `${ineditas} no banco para sortear${ineditas < 3 ? " (escreva mais)" : ""}.`,
            ].join(" ")}
          >
            <div className="flex flex-col gap-2">
              <AprovarSugeridas funcao={f.id} quantas={sugeridasCompletas} />
              {daArea.map((s) => (
                <EditorDeSituacao key={s.id} inicial={s} proximaSemana={proximaSemana} />
              ))}
            </div>
          </Secao>
        );
      })}
    </div>
  );
}
