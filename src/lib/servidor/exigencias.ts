import "server-only";
import {
  acharExigencias,
  grupoAfirmativo,
  grupoResolvido,
  grupoSugerido,
  nomeDaExigencia,
  type Exigencia,
  type GrupoAfirmativo,
} from "@/lib/exigencias";
import { modeloDaFuncionalidade } from "@/lib/ia/funcionalidades";
import { USO_DESLIGADO } from "@/lib/ia/openai";
import { confirmarExigencias } from "@/lib/ia/tarefas";
import type { ClienteBanco } from "@/lib/supabase/admin";
import type { EstadoForm } from "@/lib/tipos";

// As exigências que a lei não deixa pôr na vaga, antes de gravar (lib/exigencias.ts; 02/12/2026, Marcelo). As regras
// acham o trecho no título e na descrição; a IA confirma que ele fala de quem vai trabalhar ("moda feminina" fala do
// produto). Sem a IA (o uso desligado no Admin › IA, sem chave, demorou ou falhou), vale o que as regras acharam: a
// tela pergunta, e quem publicou resolve.
//
// O trecho de sexo ou de grupo passa com a vaga afirmativa do mesmo grupo ou com a natureza da atividade, declaradas com
// o aceite (o banco guarda o aceite em privado.aceites_da_vaga, migração 20271121120000). A equipe, o admin em nome da
// conta, a importação da Gupy e o WhatsApp não declaram pela empresa: só tiram o trecho.

/** A vaga afirmativa e a natureza da atividade da vaga. */
export type DeclaracaoDaVaga = { afirmativa: string | null; natureza: string | null };

export const SEM_DECLARACAO: DeclaracaoDaVaga = { afirmativa: null, natureza: null };

/** O que as regras leem da vaga (o que `lerAnuncio` devolve). */
type VagaParaConferir = {
  tipo: string;
  titulo: string;
  descricao: string;
  regime: string | null;
  afirmativa?: string | null;
  natureza_da_atividade?: string | null;
};

/** A declaração gravada na vaga (ao editar): a que não mudou não pede o aceite de novo. Sem ler, nenhuma. */
export async function declaracaoGravada(banco: ClienteBanco, id: string): Promise<DeclaracaoDaVaga> {
  const { data, error } = await banco
    .from("anuncios")
    .select("afirmativa, natureza_da_atividade")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return SEM_DECLARACAO;
  return { afirmativa: data.afirmativa ?? null, natureza: data.natureza_da_atividade ?? null };
}

/** Os achados que a IA confirma (o que ela diz que não é exigência sai). Sem a IA, todos. */
async function confirmados(achados: Exigencia[], vaga: VagaParaConferir): Promise<Exigencia[]> {
  if (!achados.length) return achados;
  try {
    const modelo = await modeloDaFuncionalidade("revisao");
    const sao = await confirmarExigencias(`${vaga.titulo}\n\n${vaga.descricao}`, achados.map((e) => e.trecho), modelo);
    return achados.filter((_, i) => sao[i]);
  } catch (e) {
    const motivo = e instanceof Error ? e.message : String(e);
    if (motivo !== USO_DESLIGADO) console.warn(`Publike: a IA não conferiu as exigências da vaga (${motivo}); valem as regras.`);
    return achados;
  }
}

/** Os trechos, para a frase: “até 30 anos” e “boa aparência”. */
function listaDosTrechos(achados: Exigencia[]) {
  const t = [...new Set(achados.map((e) => `“${e.trecho}”`))];
  return t.length > 1 ? `${t.slice(0, -1).join(", ")} e ${t[t.length - 1]}` : (t[0] ?? "");
}

/** O porquê em poucas palavras: "por sexo e idade". */
function porQue(achados: Exigencia[]) {
  const nomes = [...new Set(achados.map(nomeDaExigencia))];
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}` : nomes[0];
}

/** O trecho e o porquê: "A vaga tem “até 30 anos”, e a lei não deixa a vaga escolher quem trabalha por idade." */
function fraseDasExigencias(achados: Exigencia[]) {
  return `A vaga tem ${listaDosTrechos(achados)}, e a lei não deixa a vaga escolher quem trabalha por ${porQue(achados)}.`;
}

/**
 * A frase para onde não tem a tela da escolha (a importação da Gupy, o WhatsApp, a falha de um dos outros cargos):
 * o trecho, o porquê e o que fazer.
 */
export function motivoDasExigencias(achados: Exigencia[], { equipe = false }: { equipe?: boolean } = {}) {
  const base = fraseDasExigencias(achados);
  if (equipe) return `${base} Tire o trecho para publicar (a vaga afirmativa só a própria empresa declara).`;
  return achados.some((e) => !e.barrada)
    ? `${base} Tire o trecho ou, se a vaga é afirmativa, publique pelo formulário do site, que pede a sua declaração.`
    : `${base} Tire o trecho para publicar.`;
}

/**
 * Antes de gravar a vaga: null quando pode gravar; senão, o estado do formulário com os trechos (nada foi gravado), e a
 * tela abre a escolha.
 * - `lerAntes`: ao editar, lê a declaração que a vaga já tem (só quando precisa: com achado ou com declaração). A nova
 *   só vale com o aceite marcado (`aceite_afirmativa`, `aceite_natureza`), e a que não mudou não pede de novo.
 * - `equipe`: a equipe ou o admin em nome da conta: a declaração de antes vale, mas não dá para declarar outra.
 */
export async function conferirExigencias(
  formData: FormData,
  vaga: VagaParaConferir,
  { lerAntes, equipe = false }: { lerAntes?: () => Promise<DeclaracaoDaVaga>; equipe?: boolean } = {},
): Promise<EstadoForm | null> {
  if (vaga.tipo !== "vaga") return null;
  const achados = acharExigencias({ titulo: vaga.titulo, descricao: vaga.descricao }, { regime: vaga.regime });
  const declarou = Boolean(vaga.afirmativa || vaga.natureza_da_atividade);
  if (!achados.length && !declarou) return null;
  const antes = lerAntes ? await lerAntes() : SEM_DECLARACAO;
  // o formulário que não mandou a escolha (a equipe, o de antes) fica com a de antes
  const afirmativa = equipe || vaga.afirmativa === undefined ? antes.afirmativa : vaga.afirmativa;
  const natureza = equipe || vaga.natureza_da_atividade === undefined ? antes.natureza : vaga.natureza_da_atividade;
  // a declaração nova sem o aceite marcado não vale (a tela só manda com ele; aqui é a garantia)
  const semAceite =
    (Boolean(afirmativa) && afirmativa !== antes.afirmativa && formData.get("aceite_afirmativa") !== "1") ||
    (Boolean(natureza) && natureza !== antes.natureza && formData.get("aceite_natureza") !== "1");
  const valendo = semAceite ? antes : { afirmativa, natureza };
  const pendentes = await confirmados(
    achados.filter((e) => !grupoResolvido(e, valendo.afirmativa, Boolean(valendo.natureza))),
    vaga,
  );
  if (!pendentes.length && !semAceite) return null;
  const grupo = grupoSugerido(pendentes) ?? (grupoAfirmativo(afirmativa)?.valor as GrupoAfirmativo | undefined) ?? null;
  const nada = lerAntes ? "Nada foi salvo ainda." : "Nada foi publicado ainda.";
  return {
    ok: false,
    erro: pendentes.length
      ? `${fraseDasExigencias(pendentes)} ${nada}`
      : `Marque a declaração da vaga afirmativa ou da natureza da atividade. ${nada}`,
    exigencias: { achados: pendentes, grupo, ...(equipe ? { soTirar: true } : {}) },
  };
}
