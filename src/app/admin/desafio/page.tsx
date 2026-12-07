import type { Metadata } from "next";
import { Suspense } from "react";
import {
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
// ao ar sem a equipe aprovar a situação com a semana, e os avisos (segunda 12h e domingo 18h) começam desligados.

type Dados = {
  semana: string;
  avisos_ligados: boolean;
  situacoes: (SituacaoNoAdmin & { id: string; respostas: number; media: number | null; douradas: number })[];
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
  const semanas = [...new Set(d.situacoes.map((s) => s.semana ?? "sem semana"))];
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
        descricao={`Semana de ${d.semana}: ${daSemana.length} de 4 funções no ar, ${d.votos_semana} votos e ${d.avisados_semana} avisos mandados.`}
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
      {semanas.map((semana) => (
        <Secao key={semana} titulo={semana === "sem semana" ? "Na reserva (sem semana)" : `Semana de ${semana}`}>
          <div className="flex flex-col gap-2">
            {d.situacoes
              .filter((s) => (s.semana ?? "sem semana") === semana)
              .map((s) => (
                <EditorDeSituacao key={s.id} inicial={s} />
              ))}
          </div>
        </Secao>
      ))}
    </div>
  );
}
