import "server-only";
import { calcularAderencia, requisitosDaVaga } from "@/lib/aderencia";
import { nomeDisponibilidade, nomeEscolaridade } from "@/lib/constantes";
import {
  compararLeituras,
  contarLeitura,
  criteriosDoBanco,
  leituraDoBanco,
  normalizar,
  type AvaliacaoCopiloto,
  type CriterioCopiloto,
  type OrigemCopiloto,
} from "@/lib/copiloto";
import { listarCurriculosDosInteressados, talentosParaVaga } from "@/lib/dados";
import { lerGratis, type GratisDoMes } from "@/lib/recursos-pagos";
import { hojeEmBrasilia, textoDoEstudando } from "@/lib/estagio";
import { textosDosEstudos } from "@/lib/estudos";
import { textoDoPeriodo } from "@/lib/experiencia";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { AnuncioCompleto, Curriculo } from "@/lib/tipos";
import { comFuncaoDasVagas, comFuncoes } from "./funcoes-pelo-contexto";
import { montarQuadro } from "./quadro";

// O copiloto (teste): o que a tela e as ações leem do banco, o texto do currículo que a IA recebe
// (sem nome, foto, contato nem endereço) e a pré-seleção sem IA.

export type ConfigCopiloto = {
  /** a Triagem abre na vaga: paga (assinatura, 15 dias, Publike) ou no grátis do mês */
  liberado: boolean;
  /** a Triagem paga: sem o limite do mês e com a busca em Talentos */
  pago: boolean;
  /** o grátis do mês (migração 20270730120000): quantos candidatos a IA lê e já leu; null na paga */
  gratis: GratisDoMes | null;
  criterios: CriterioCopiloto[];
  versao: string;
  triagem: boolean;
  busca: boolean;
  padraoTriagem: boolean;
  padraoBusca: boolean;
  /** os critérios foram montados pela IA e a pessoa ainda não salvou os dela (migração 20261227120000) */
  automaticos: boolean;
  /** quantos candidatos a IA lê, pela pré-nota (migração 20261228120000; antes dela, todos) */
  teto: number;
};

/** A vaga usa a Triagem com IA (o aviso para quem se candidata). Sem a migração 20261226120000, não. */
export async function vagaUsaTriagem(anuncioId: string): Promise<boolean> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("vaga_usa_triagem", { p_anuncio: anuncioId });
  if (error && error.code !== "PGRST202") console.error(`Publike: falha ao ler a Triagem da vaga: ${error.message}`);
  return data === true;
}

/** A configuração do copiloto na vaga (null se a migração ainda não rodou). */
export async function configDoCopiloto(anuncioId: string): Promise<ConfigCopiloto | null> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("copiloto_da_vaga", { p_anuncio: anuncioId });
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: falha ao ler o copiloto: ${error.message}`);
    return null;
  }
  const o = (data ?? {}) as Record<string, unknown>;
  const pago = o.liberado === true;
  const gratis = pago ? null : lerGratis(o.gratis);
  return {
    liberado: pago || Boolean(gratis),
    pago,
    gratis,
    criterios: criteriosDoBanco(o.criterios),
    versao: typeof o.versao === "string" ? o.versao : "",
    triagem: o.triagem !== false,
    // buscar em Talentos é da Triagem paga (o banco também confere)
    busca: pago && o.busca !== false,
    padraoTriagem: o.padrao_triagem !== false,
    padraoBusca: pago && o.padrao_busca !== false,
    automaticos: o.automaticos === true,
    teto: typeof o.teto === "number" ? o.teto : Number.MAX_SAFE_INTEGER,
  };
}

/**
 * "Ordenar pelo Copiloto" na lista e no quadro da vaga (claude/plano-painel-simples.md, parte 3): a posição de
 * cada candidato já lido no ranking (1 é o primeiro), com a mesma ordem da aba Copiloto. null: a conta não tem o
 * recurso, a vaga não tem critérios ou ninguém foi lido ainda.
 */
export async function ordemDoCopiloto(anuncioId: string): Promise<Map<string, number> | null> {
  const config = await configDoCopiloto(anuncioId);
  if (!config?.liberado || !config.criterios.length) return null;
  const lidas = [...(await avaliacoesDoCopiloto(anuncioId)).values()]
    .filter((a) => a.origem === "candidato")
    .map((a) => ({ id: a.perfil_id, n: contarLeitura(config.criterios, a.leitura) }));
  if (!lidas.length) return null;
  lidas.sort((x, y) => compararLeituras({ ...x.n, preNota: 0 }, { ...y.n, preNota: 0 }));
  return new Map(lidas.map((l, i) => [l.id, i + 1]));
}

/**
 * A Triagem no cartão do quadro (item 1 do plano da Triagem): de cada candidato já lido com os critérios de agora,
 * quantos atende e se atende os obrigatórios. null: a conta não tem o recurso ou a vaga não tem critérios.
 */
export async function triagemDosCandidatos(anuncioId: string): Promise<Map<string, TriagemNoCartao> | null> {
  const config = await configDoCopiloto(anuncioId);
  if (!config?.liberado || !config.criterios.length) return null;
  const lidas = [...(await avaliacoesDoCopiloto(anuncioId)).values()].filter(
    (a) => a.origem === "candidato" && a.versao === config.versao,
  );
  return new Map(
    lidas.map((a) => {
      const n = contarLeitura(config.criterios, a.leitura);
      return [
        a.perfil_id,
        { atende: n.atende, total: config.criterios.length, obrigatoriosOk: n.obrigatoriosOk, grupo: n.grupo },
      ];
    }),
  );
}

export type TriagemNoCartao = { atende: number; total: number; obrigatoriosOk: boolean; grupo: 0 | 1 | 2 };

/** As leituras guardadas da vaga, por pessoa. */
export async function avaliacoesDoCopiloto(anuncioId: string): Promise<Map<string, AvaliacaoCopiloto>> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("copiloto_avaliacoes", { p_anuncio: anuncioId });
  if (error) console.error(`Publike: falha ao ler as leituras do copiloto: ${error.message}`);
  return new Map(
    (data ?? []).map((a) => [
      a.perfil_id,
      {
        perfil_id: a.perfil_id,
        origem: a.origem === "candidato" ? "candidato" : "talento",
        versao: a.versao,
        curriculo_em: a.curriculo_em,
        leitura: leituraDoBanco(a.resultado),
        atende: a.atende,
        obrigatorios_ok: a.obrigatorios_ok,
      },
    ]),
  );
}

export async function registroDoCopiloto(anuncioId: string) {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("copiloto_registro", { p_anuncio: anuncioId, p_limite: 30 });
  if (error) console.error(`Publike: falha ao ler o registro do copiloto: ${error.message}`);
  return data ?? [];
}

/** Troca as palavras do nome da pessoa (de 3 letras ou mais) por "a pessoa". */
export function semNome(texto: string, nome: string | null | undefined) {
  const palavras = (nome ?? "")
    .split(/\s+/)
    .map((p) => p.replace(/[^\p{L}]/gu, ""))
    .filter((p) => p.length >= 3);
  return palavras.reduce((t, p) => t.replace(new RegExp(`(?<![\\p{L}])${p}(?![\\p{L}])`, "giu"), "a pessoa"), texto);
}

/** O currículo em texto, como a IA lê (e como a prova é conferida). */
export function textoDoCurriculo(
  cv: Omit<Curriculo, "arquivo">,
  extra: {
    bairro: string | null;
    cidade: string;
    respostas?: { pergunta: string; resposta: string }[];
    recado?: string | null;
  },
) {
  const linhas = [
    cv.titulo ? `O que faz: ${cv.titulo}` : "",
    cv.habilidades?.length ? `Habilidades: ${cv.habilidades.join(", ")}` : "",
    `Escolaridade: ${textosDosEstudos({ escolaridade: cv.escolaridade, curso: cv.curso, estudos: cv.estudos }).join("; ") || nomeEscolaridade(cv.escolaridade) || "não informou"}`,
    // o que estuda agora (as vagas de estágio pedem o curso e o período; migração 20271120120000)
    cv.estudando ? `Estuda agora: ${textoDoEstudando(cv.estudando, hojeEmBrasilia(Date.now()))}` : "",
    `CNH: ${cv.cnh ?? "não informou"}`,
    `Pode trabalhar: ${cv.disponibilidade.map(nomeDisponibilidade).join(", ") || "não informou"}`,
    `Cursos: ${cv.cursos.join(", ") || "nenhum informado"}`,
    `Mora em: ${[extra.bairro, extra.cidade].filter(Boolean).join(", ")}`,
    "Experiências:",
    ...(cv.experiencias.length
      ? cv.experiencias.map(
          (e) =>
            `- ${e.cargo}${e.onde ? ` em ${e.onde}` : ""}${textoDoPeriodo(e) ? `, ${textoDoPeriodo(e)}` : ", sem datas"}${e.descricao ? `: ${e.descricao}` : ""}`,
        )
      : ["- nenhuma (primeiro emprego)"]),
  ];
  if (extra.respostas?.length) {
    linhas.push(
      "Respostas às perguntas da vaga:",
      ...extra.respostas.map((r) => `- ${r.pergunta}: ${r.resposta || "não respondeu"}`),
    );
  }
  if (extra.recado) linhas.push(`Recado para a vaga: ${extra.recado}`);
  return linhas.filter(Boolean).join("\n");
}

const COMUNS = new Set(
  "como para pelo pela pelos pelas com sem que uma uns umas pode poder trabalhar trabalho experiencia experiencias curso cursos ensino anos meses mes minimo desejavel saber sabe ter tem area funcao vaga bairro perto mora".split(
    " ",
  ),
);

/**
 * Sem IA: a nota de aderência da vaga e as palavras dos critérios achadas no currículo (até 100). As siglas de
 * 3 letras (SQL, UML, API) também contam: nas vagas de tecnologia, são boa parte do que a vaga pede.
 */
export function preNota(criterios: CriterioCopiloto[], texto: string, aderencia: number | null) {
  const cv = ` ${normalizar(texto)} `;
  const palavras = [
    ...new Set(
      criterios.flatMap((c) => [
        ...normalizar(c.texto)
          .split(" ")
          .filter((p) => p.length >= 4 && !COMUNS.has(p)),
        ...[...c.texto.matchAll(/(?<![\p{L}\d])([A-Z]{3})s?(?![\p{L}\d])/gu)].map((m) => m[1].toLowerCase()),
      ]),
    ),
  ];
  const achadas = palavras.filter((p) => cv.includes(` ${p}`)).length;
  return Math.round(0.6 * (aderencia ?? 0) + (palavras.length ? (40 * achadas) / palavras.length : 0));
}

export type PessoaDoCopiloto = {
  perfil_id: string;
  origem: OrigemCopiloto;
  nome: string;
  foto: string | null;
  cidade: string;
  bairro: string | null;
  curriculo: Omit<Curriculo, "arquivo"> | null;
  texto: string;
  preNota: number;
  /** talento: já foi convidado para a vaga */
  convidado: boolean;
  /** candidato: pendente, match, recusado... */
  status: string | null;
  /** candidato: ficou fora por uma pergunta eliminatória (a IA não lê) */
  eliminado: boolean;
  curtido_em: string | null;
  /**
   * talento: a leitura do currículo indicou como pronto para a função da vaga ("mesma" ocupação ou da "familia"); na
   * vaga de estágio, "estuda" o que a vaga pede (migração 20271120120000)
   */
  pronto?: "mesma" | "familia" | "estuda" | null;
};

/** Os prontos para a função da vaga, pela leitura do currículo (migração 20270828120000); sem a migração, nenhum. */
async function prontosDaTriagem(anuncioId: string): Promise<Map<string, "mesma" | "familia">> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("prontos_da_triagem", { p_anuncio: anuncioId });
  if (error) return new Map();
  return new Map((data ?? []).map((l) => [l.perfil_id, l.mesma ? "mesma" : "familia"] as const));
}
const pesoDoPronto = (p: PessoaDoCopiloto) =>
  p.pronto === "mesma" || p.pronto === "estuda" ? 2 : p.pronto === "familia" ? 1 : 0;

/**
 * Quem o copiloto pode ler na vaga: os talentos (até 500, os prontos para a função primeiro) ou os candidatos com
 * currículo.
 */
export async function pessoasDoCopiloto(
  anuncio: AnuncioCompleto,
  origem: OrigemCopiloto,
  criterios: CriterioCopiloto[],
  agora: number,
): Promise<PessoaDoCopiloto[]> {
  if (origem === "talento") {
    const [lista, prontos] = await Promise.all([
      talentosParaVaga(anuncio.id).catch(() => []),
      prontosDaTriagem(anuncio.id).catch(() => new Map<string, "mesma" | "familia">()),
    ]);
    // o % pelo contexto: a função que a IA leu da vaga e de cada experiência (claude/plano-match-pelo-contexto.md)
    const [[vagaComCbo], experiencias] = await Promise.all([
      comFuncaoDasVagas([anuncio]),
      comFuncoes(lista.map((t) => ({ experiencias: t.experiencias }))),
    ]);
    const requisitos = { ...requisitosDaVaga(vagaComCbo), perguntas: [] };
    return lista
      .map((t, i) => {
        const curriculo = {
          escolaridade: t.escolaridade,
          curso: t.curso,
          experiencias: t.experiencias,
          cursos: t.cursos,
          cnh: t.cnh,
          disponibilidade: t.disponibilidade,
          estudos: t.estudos,
          titulo: t.titulo,
          habilidades: t.habilidades,
          atualizado_em: t.atualizado_em,
          estudando: t.estudando,
        };
        const nota = calcularAderencia(
          requisitos,
          {
            curriculo: { ...curriculo, experiencias: experiencias[i].experiencias ?? t.experiencias },
            respostas: {},
            cidade: t.cidade,
            bairro: t.bairro,
          },
          agora,
        ).nota;
        const texto = semNome(textoDoCurriculo(curriculo, { bairro: t.bairro, cidade: t.cidade }), t.nome);
        return {
          perfil_id: t.perfil_id,
          origem,
          nome: t.nome,
          foto: t.foto,
          cidade: t.cidade,
          bairro: t.bairro,
          curriculo,
          texto,
          preNota: preNota(criterios, texto, nota),
          convidado: t.convidado,
          status: null,
          eliminado: false,
          curtido_em: null,
          // na vaga de estágio, quem a Triagem pôs na frente estuda o que a vaga pede
          pronto: (prontos.has(t.perfil_id) && anuncio.regime === "estagio"
            ? "estuda"
            : (prontos.get(t.perfil_id) ?? null)) as PessoaDoCopiloto["pronto"],
        };
      })
      // primeiro quem a leitura do currículo indicou como pronto para a função da vaga, depois pela pré-nota
      .sort((a, b) => pesoDoPronto(b) - pesoDoPronto(a) || b.preNota - a.preNota);
  }
  const [{ cartoes }, curriculos] = await Promise.all([
    montarQuadro(anuncio, agora),
    listarCurriculosDosInteressados(anuncio.id).catch(() => new Map()),
  ]);
  return cartoes.map((c) => {
    const cv = curriculos.get(c.perfil_id) ?? null;
    const texto = cv
      ? semNome(
          textoDoCurriculo(cv, { bairro: c.bairro, cidade: c.cidade, respostas: c.respostas, recado: c.mensagem }),
          c.nome,
        )
      : "";
    return {
      perfil_id: c.perfil_id,
      origem,
      nome: c.nome,
      foto: c.foto,
      cidade: c.cidade,
      bairro: c.bairro,
      curriculo: cv,
      texto,
      preNota: preNota(criterios, texto, c.aderencia.nota),
      convidado: false,
      status: c.status,
      eliminado: c.aderencia.eliminado,
      curtido_em: c.curtido_em,
    };
  });
}

/** A leitura vale para os critérios de agora e para este currículo? */
export function leituraAtual(a: AvaliacaoCopiloto | undefined, versao: string, p: PessoaDoCopiloto) {
  return Boolean(
    a &&
    a.versao === versao &&
    p.curriculo &&
    new Date(a.curriculo_em).getTime() === new Date(p.curriculo.atualizado_em).getTime(),
  );
}
