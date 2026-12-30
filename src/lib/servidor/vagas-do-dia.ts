import "server-only";
import { possoVerTela } from "@/lib/servidor/telas-do-admin";
import { criarClienteAdmin, ehAdminLocal, type ClienteBanco } from "@/lib/supabase/admin";
import { criarClientePublico } from "@/lib/supabase/servidor";
import type { VagaDoDia } from "@/lib/vagas-do-dia";
import { fotosDosAutores } from "./fotos-autores";

// As vagas do carrossel do Instagram: em Admin › Vagas do dia (com a chave do admin, de todas as contas) e no kit de
// divulgação (as da própria conta). Só vaga no ar (ativa, sem "preenchida", dentro do prazo) de conta não suspensa.

const BASE =
  "id, autor_id, titulo, categoria, regime, pagamento_valor, pagamento_unidade, pagamento_ate, comissao, cidade, bairro, vagas, " +
  "beneficios_lista, criado_em, contratante, contratante_confidencial, fonte_link, fonte_handle, " +
  "autor:perfis!anuncios_autor_id_fkey(nome, tipo, verificado, suspenso_ate)";
// "Começa já" veio na migração 20261212120000_comeca_ja.sql: sem ela, a leitura segue sem o selo
const COM_COMECA_JA = `${BASE}, comeca_ja`;

type Autor = { nome: string; tipo: string; verificado: boolean; suspenso_ate: string | null };
type Linha = Omit<VagaDoDia, "quem" | "agencia" | "verificada" | "comeca_ja" | "foto"> & {
  autor_id: string;
  comeca_ja?: boolean | null;
  contratante: string | null;
  contratante_confidencial: boolean;
  fonte_link: string | null;
  fonte_handle: string | null;
  autor: Autor | Autor[] | null;
};

const autorDa = (l: Linha) => (Array.isArray(l.autor) ? l.autor[0] : l.autor) ?? null;

/**
 * A vaga confidencial de empresa ou comércio (migração 20271230120000): sem o nome e sem a logo. No kit de divulgação
 * da própria conta ela fica de fora (o kit leva a marca da empresa).
 */
const confidencialDaEmpresa = (l: Linha) => l.contratante_confidencial && autorDa(l)?.tipo !== "agencia";

/**
 * A vaga vista no Instagram sai pela conta do Publike, em nome da empresa do post: a arte leva as iniciais da empresa,
 * não a logo do Publike, e sem o nome da empresa vale o @ da página, como no cartão do site (Marcelo, 30/12/2026).
 */
const vistaNoInstagram = (l: Linha) => Boolean(l.fonte_link);

function paraVaga(l: Linha): VagaDoDia {
  const autor = autorDa(l);
  const vista = vistaNoInstagram(l);
  const agencia = autor?.tipo === "agencia" && !vista;
  // na vaga de agência, quem contrata é o cliente (ou "Empresa confidencial"); pessoa física fica sem nome
  const quem = l.contratante
    ? l.contratante
    : l.contratante_confidencial
      ? "Empresa confidencial"
      : vista
        ? `@${l.fonte_handle}`
        : autor && autor.tipo !== "pessoa"
          ? autor.nome
          : null;
  return {
    id: l.id,
    titulo: l.titulo.trim(),
    categoria: l.categoria ?? null,
    regime: l.regime,
    pagamento_valor: l.pagamento_valor,
    pagamento_unidade: l.pagamento_unidade,
    pagamento_ate: l.pagamento_ate,
    comissao: Boolean(l.comissao),
    cidade: l.cidade,
    bairro: l.bairro,
    vagas: l.vagas,
    beneficios_lista: l.beneficios_lista ?? [],
    comeca_ja: Boolean(l.comeca_ja),
    criado_em: l.criado_em,
    quem,
    agencia: agencia && quem !== autor?.nome ? (autor?.nome ?? null) : null,
    // o selo é da conta do Publike, não da empresa do post
    verificada: !vista && Boolean(autor?.verificado),
    publicou: autor?.nome ?? null,
  };
}

/** As curtidas de cada vaga (curtidas_das_vagas, de 200 em 200). Na falha, as vagas seguem sem o número. */
export async function comCurtidas<T extends { id: string }>(
  c: ClienteBanco,
  vagas: T[],
): Promise<(T & { curtidas?: number })[]> {
  const lotes: string[][] = [];
  for (let i = 0; i < vagas.length; i += 200) lotes.push(vagas.slice(i, i + 200).map((v) => v.id));
  const lidos = await Promise.all(lotes.map((ids) => c.rpc("curtidas_das_vagas", { p_ids: ids })));
  const erro = lidos.find((r) => r.error)?.error;
  if (erro) {
    console.error(`Publike: falha ao contar as curtidas das vagas do dia: ${erro.message}`);
    return vagas;
  }
  const porId = new Map(lidos.flatMap((r) => r.data ?? []).map((x) => [x.anuncio_id, x.curtidas ?? 0]));
  return vagas.map((v) => ({ ...v, curtidas: porId.get(v.id) ?? 0 }));
}

const noAr = (agora: string) => (l: Linha) => {
  const autor = autorDa(l);
  return Boolean(autor) && !(autor!.suspenso_ate && autor!.suspenso_ate > agora);
};

/** A mesma leitura com e sem o "Começa já" (para o banco que ainda não tem a coluna). */
async function ler(montar: (colunas: string) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>) {
  let { data, error } = await montar(COM_COMECA_JA);
  if (error?.code === "42703") ({ data, error } = await montar(BASE));
  if (error) {
    console.error(`Publike: falha ao ler as vagas do dia: ${error.message}`);
    return [];
  }
  return (data ?? []) as Linha[];
}

/**
 * Quem monta as Vagas do dia: o admin (no computador dele, com a chave do admin) ou um moderador logado, no site no
 * ar e pelo celular. O moderador lê com a chave pública: só vaga no ar, que já é pública. null: nenhum dos dois.
 */
export async function acessoVagasDoDia(): Promise<ClienteBanco | null> {
  if (await ehAdminLocal()) return criarClienteAdmin();
  if (await possoVerTela("/admin/vagas-do-dia")) return criarClientePublico();
  return null;
}

/**
 * As vagas no ar publicadas desde `desde` (e, nas datas escolhidas, antes de `antes`), as mais novas primeiro (até 300:
 * a página filtra por área, cidade e título).
 */
export async function vagasNovasNoAr(
  c: ClienteBanco,
  desde: string,
  agora: string,
  antes: string | null = null,
): Promise<VagaDoDia[]> {
  const linhas = await ler((colunas) => {
    const consulta = c
      .from("anuncios")
      .select(colunas)
      .eq("tipo", "vaga")
      .eq("status", "ativo")
      .is("preenchida_em", null)
      .gt("expira_em", agora)
      .gte("criado_em", desde);
    return (antes ? consulta.lt("criado_em", antes) : consulta).order("criado_em", { ascending: false }).limit(300);
  });
  return linhas.filter(noAr(agora)).map(paraVaga);
}

/** As vagas no ar de uma conta (o kit de divulgação), as mais novas primeiro (até 60). */
export async function vagasNoArDaConta(c: ClienteBanco, conta: string, agora: string): Promise<VagaDoDia[]> {
  const linhas = await ler((colunas) =>
    c
      .from("anuncios")
      .select(colunas)
      .eq("autor_id", conta)
      .eq("tipo", "vaga")
      .eq("status", "ativo")
      .is("preenchida_em", null)
      .gt("expira_em", agora)
      .order("criado_em", { ascending: false })
      .limit(60),
  );
  return linhas.filter((l) => noAr(agora)(l) && !confidencialDaEmpresa(l)).map(paraVaga);
}

/** As vagas escolhidas, na ordem pedida; as que saíram do ar ficam de fora. Com `conta`, só as dela. */
export async function vagasEscolhidas(
  c: ClienteBanco,
  ids: string[],
  agora: string,
  conta?: string,
): Promise<VagaDoDia[]> {
  if (!ids.length) return [];
  const linhas = await ler((colunas) => {
    const consulta = c.from("anuncios").select(colunas);
    return (conta ? consulta.eq("autor_id", conta) : consulta)
      .in("id", ids)
      .eq("tipo", "vaga")
      .eq("status", "ativo")
      .is("preenchida_em", null)
      .gt("expira_em", agora);
  });
  // a logo de quem publicou (para o story com três vagas); pessoa física fica sem
  const fotos = await fotosDosAutores(linhas.map((l) => l.autor_id));
  const porId = new Map(
    linhas
      .filter((l) => noAr(agora)(l) && !(conta && confidencialDaEmpresa(l)))
      .map((l) => [
        l.id,
        {
          ...paraVaga(l),
          foto:
            autorDa(l)?.tipo === "pessoa" || confidencialDaEmpresa(l) || vistaNoInstagram(l)
              ? null
              : (fotos[l.autor_id] ?? null),
        },
      ]),
  );
  return ids.flatMap((id) => porId.get(id) ?? []);
}
