import type { Metadata } from "next";
import { Suspense } from "react";
import { SoComSupabase } from "@/components/so-com-supabase";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { EmpregoNovo } from "@/components/vitrine/emprego-novo";
import { MODO_DEMO } from "@/lib/config";
import { exigirUsuario } from "@/lib/sessao";
import { minhaVitrine } from "@/lib/servidor/vitrine";

export const metadata: Metadata = { title: "Trabalho novo", robots: { index: false } };

// Depois do "Comecei!" (03/12/2026; migração 20271204120000): o trabalho novo entra no currículo com um toque e a pessoa
// escolhe ficar aberta a propostas melhores. Chega pelo botão do WhatsApp, pela pergunta da conquista e por Conexões.

export default function PaginaTrabalhoNovo() {
  return (
    <Container className="max-w-lg py-10">
      <Suspense fallback={<Esqueleto className="h-80 w-full rounded-lg" />}>
        <Conteudo />
      </Suspense>
    </Container>
  );
}

async function Conteudo() {
  if (MODO_DEMO) return <SoComSupabase />;
  await exigirUsuario("/perfil/trabalho-novo");
  const v = await minhaVitrine();
  if (!v?.comecei) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
        <h1 className="font-display text-h2">Trabalho novo</h1>
        <p className="text-body">
          Quando você começar a trabalhar numa vaga do Publike e contar pra gente, o trabalho entra no seu currículo daqui,
          com um toque.
        </p>
        <BotaoLink href="/perfil/curriculo" variante="primario">
          Abrir o meu currículo
        </BotaoLink>
      </div>
    );
  }
  return <EmpregoNovo emprego={v.comecei} temCurriculo={v.tem_curriculo} aberto={v.aberto} />;
}
