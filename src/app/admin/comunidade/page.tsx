import { MessageCircleQuestion, MessagesSquare, ThumbsUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import {
  AprovarAsSugeridas,
  PerguntaParaDecidir,
  SemNada,
  type PerguntaNoAdmin,
} from "@/components/admin/comunidade";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { Numero, Secao } from "@/components/admin/ui";
import { Aviso } from "@/components/ui/basicos";
import { exigirAdminLocal } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Comunidade" };

// Admin › Comunidade (migração 20280114120000; claude/plano-comunidade.md), só no computador do dono. A IA revisa cada
// pergunta e cada resposta; aqui ficam as que ela reteve ou não revisou, as sugeridas da equipe (as dúvidas que aparecem
// no WhatsApp, com a resposta da equipe, que só vão ao ar com o seu OK), as que esperam resposta e as que estão no ar.

type Dados = { perguntas: PerguntaNoAdmin[]; perguntas_7d: number; respostas_7d: number; ajudou_7d: number };

export default function PaginaComunidadeAdmin() {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const c = await exigirAdminLocal();
  const { data, error } = await c.rpc("admin_comunidade");
  if (error) {
    return (
      <Aviso tipo="alerta" titulo="Rode a migração">
        Falta rodar a migração 20280114120000 no banco para usar a comunidade.
      </Aviso>
    );
  }
  const d = data as unknown as Dados;
  const perguntas = d.perguntas ?? [];
  // o que pede a equipe: as perguntas e as respostas que a IA reteve ou não revisou
  const paraOlhar = perguntas.filter(
    (p) =>
      p.estado === "retida" ||
      p.estado === "pendente" ||
      p.respostas.some((r) => r.estado === "retida" || r.estado === "pendente"),
  );
  const sugeridas = perguntas.filter((p) => p.estado === "sugerida");
  const esperando = perguntas.filter((p) => p.estado === "no_ar" && !p.respostas.some((r) => r.estado === "publicada"));
  const noAr = perguntas.filter((p) => p.estado === "no_ar" && p.respostas.some((r) => r.estado === "publicada"));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-h1">Comunidade</h1>
        <Link href="/comunidade" className="text-body-sm underline underline-offset-2">
          Ver a comunidade
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Numero rotulo="Perguntas em 7 dias" valor={Number(d.perguntas_7d ?? 0)} icone={MessageCircleQuestion} />
        <Numero rotulo="Respostas das Referências em 7 dias" valor={Number(d.respostas_7d ?? 0)} icone={MessagesSquare} />
        <Numero rotulo="“Ajudou” em 7 dias" valor={Number(d.ajudou_7d ?? 0)} icone={ThumbsUp} />
      </div>

      <Secao
        titulo="Para olhar"
        descricao="Perguntas e respostas que a IA reteve ou não conseguiu revisar. Pôr no ar avisa quem espera."
      >
        {paraOlhar.length ? (
          <ul className="flex flex-col gap-3">
            {paraOlhar.map((p) => (
              <PerguntaParaDecidir key={p.id} p={p} />
            ))}
          </ul>
        ) : (
          <SemNada>Nada para olhar.</SemNada>
        )}
      </Secao>

      {sugeridas.length > 0 && (
        <Secao
          titulo="Sugeridas pela equipe"
          descricao="As dúvidas que mais aparecem no WhatsApp, com a resposta da equipe. Confira o texto: cada uma vai ao ar com a resposta junto."
        >
          <AprovarAsSugeridas ids={sugeridas.map((p) => p.id)} />
          <ul className="flex flex-col gap-3">
            {sugeridas.map((p) => (
              <PerguntaParaDecidir key={p.id} p={p} />
            ))}
          </ul>
        </Secao>
      )}

      <Secao
        titulo="Esperando resposta"
        descricao="No ar para as Referências da área. Sem Referência na área, só a equipe responde; quem perguntou recebe o aviso na hora."
      >
        {esperando.length ? (
          <ul className="flex flex-col gap-3">
            {esperando.map((p) => (
              <PerguntaParaDecidir key={p.id} p={p} responder />
            ))}
          </ul>
        ) : (
          <SemNada>Nenhuma pergunta esperando.</SemNada>
        )}
      </Secao>

      <Secao titulo="No ar" descricao="As perguntas respondidas, a mais nova primeiro.">
        {noAr.length ? (
          <ul className="flex flex-col gap-3">
            {noAr.map((p) => (
              <PerguntaParaDecidir key={p.id} p={p} />
            ))}
          </ul>
        ) : (
          <SemNada>Ainda nenhuma pergunta respondida no ar.</SemNada>
        )}
      </Secao>
    </div>
  );
}
