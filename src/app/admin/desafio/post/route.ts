import { connection, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/config";
import { funcaoNaFrase } from "@/lib/desafio";
import { comOrigem } from "@/lib/origem";
import { imagemDoPost } from "@/lib/servidor/imagens-do-desafio";
import { clienteAdminOuNulo } from "@/lib/supabase/admin";
import { UUID } from "@/lib/validacao";

// O post #QuemVocêContrataria (Admin › Desafio Publike, fase 2): a situação e duas respostas de quem deixou usar, sem nome.
// Só no computador do dono.

export async function GET(request: NextRequest) {
  // desenhada a cada pedido (sem isso, o build guardava a resposta de quem não é admin)
  await connection();
  const c = await clienteAdminOuNulo();
  if (!c) return new Response("Não encontrado.", { status: 404 });
  const sp = request.nextUrl.searchParams;
  const [situacao, a, b] = ["situacao", "a", "b"].map((k) => sp.get(k) ?? "");
  if (![situacao, a, b].every((x) => UUID.test(x)) || a === b) return new Response("Pedido inválido.", { status: 400 });
  const [{ data: admin }, { data: respostas }] = await Promise.all([
    c.rpc("admin_desafio"),
    c.rpc("admin_desafio_post", { p_situacao: situacao }),
  ]);
  const s = (admin as { situacoes?: { id: string; funcao: string; cartaz: string; texto: string }[] } | null)?.situacoes?.find(
    (x) => x.id === situacao,
  );
  const ra = respostas?.find((r) => r.resposta_id === a);
  const rb = respostas?.find((r) => r.resposta_id === b);
  // só as respostas que a pessoa deixou usar (a função do banco já filtra)
  if (!s || !ra || !rb) return new Response("Não encontrado.", { status: 404 });
  return imagemDoPost({
    cartaz: s.cartaz,
    funcao: funcaoNaFrase(s.funcao),
    situacao: s.texto,
    a: { texto: ra.texto, falada: ra.falada },
    b: { texto: rb.texto, falada: rb.falada },
    link: comOrigem(`${SITE_URL}/desafio`, "instagram", "quem-voce-contrataria"),
  });
}
