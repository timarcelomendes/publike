import { connection } from "next/server";
import type { CurriculoMontado } from "@/lib/curriculo-pelo-whatsapp";
import { pdfDoCurriculo } from "@/lib/servidor/arquivos-do-curriculo";
import { nomeDoPdf } from "@/lib/servidor/curriculo-pelo-whatsapp";
import { criarClientePublico } from "@/lib/supabase/servidor";

// "Baixar o currículo (PDF)" da cópia mandada para uma vaga vista (migração 20280203120000): sem conta, pelo código do
// link. O PDF que a pessoa anexou (o link de 30 dias guardado na cópia) ou o de uma página, montado como no painel. A
// abertura já contou na página; baixar não conta de novo.

type Copia = {
  desligada: boolean;
  origem?: "vaga";
  curriculo?: {
    nome?: string;
    pdf?: { arquivo: string | null; telefone: string | null; montado: CurriculoMontado };
  };
};

export async function GET(_pedido: Request, { params }: { params: Promise<{ codigo: string }> }) {
  await connection();
  const { codigo } = await params;
  if (!/^[a-z0-9]{10}$/.test(codigo)) return new Response("Currículo não encontrado.", { status: 404 });
  const { data } = await criarClientePublico().rpc("abrir_copia_curriculo", { p_codigo: codigo, p_contar: false });
  const copia = data as unknown as Copia | null;
  const pdf = copia && !copia.desligada && copia.origem === "vaga" ? copia.curriculo?.pdf : null;
  if (!copia?.curriculo || !pdf) return new Response("Este currículo não está mais disponível.", { status: 404 });
  const nome = (copia.curriculo.nome ?? "").replace(/[^\p{L}\p{M} '.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const cabecalhos = {
    "content-type": "application/pdf",
    "content-disposition": `attachment; filename="${nomeDoPdf(nome)}"`,
    "cache-control": "private, no-store",
    "x-robots-tag": "noindex",
  };
  if (pdf.arquivo) {
    const arquivo = await fetch(pdf.arquivo).catch(() => null);
    if (arquivo?.ok) return new Response(await arquivo.arrayBuffer(), { headers: cabecalhos });
  }
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 7);
  const montado = await pdfDoCurriculo(pdf.montado, nome, pdf.telefone, hoje);
  return new Response(new Uint8Array(montado), { headers: cabecalhos });
}
