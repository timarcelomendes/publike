import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NomeDoWhatsapp } from "@/components/nome-do-whatsapp";
import { SoComSupabase } from "@/components/so-com-supabase";
import { Container, Esqueleto } from "@/components/ui/basicos";
import { MODO_DEMO } from "@/lib/config";
import { obterMeuPerfil } from "@/lib/dados";
import { caminhoSeguro } from "@/lib/formato";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Como você se chama?", robots: { index: false } };

// Quem entrou pelo WhatsApp procurando trabalho e ainda não tem perfil (03/12/2026, claude/achado-contas-que-se-perdem-
// no-cadastro.md): uma pergunta só, no lugar do "completar cadastro" (em 30 dias, 33 contas pararam nele). O perfil
// nasce com o nome, como pessoa, com o número do login como WhatsApp; quem vai contratar faz o cadastro completo.

export default function PaginaNome({ searchParams }: PageProps<"/perfil/nome">) {
  return (
    <Container className="max-w-md py-10">
      <Suspense fallback={<Esqueleto className="h-64 w-full rounded-lg" />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/perfil/nome">["searchParams"] }) {
  if (MODO_DEMO) return <SoComSupabase />;
  const sp = await searchParams;
  const bruto = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const proximo = caminhoSeguro(bruto, "/");
  await exigirUsuario(`/perfil/nome?next=${encodeURIComponent(proximo)}`);
  // já tem perfil (voltou pelo histórico, abriu em outra aba): segue
  if (await obterMeuPerfil()) redirect(proximo);
  return <NomeDoWhatsapp proximo={proximo} />;
}
