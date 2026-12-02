import type { ValoresAnuncio } from "@/components/form-anuncio";
import { estagioDoBanco } from "@/lib/estagio";
import type { AnuncioCompleto, TipoAnuncio } from "@/lib/tipos";
import {
  beneficiosAntigos,
  ganhosDoBanco,
  horarioDoBanco,
  juntarTriagem,
  perguntasDoBanco,
  type Triagem,
} from "@/lib/vaga-extra";

/**
 * O que o formulário de anúncio precisa a partir de um anúncio já publicado.
 * Editar leva o `id`; "Publicar parecida" (copiar) vem sem ele e vira um anúncio novo.
 */
export function valoresDoAnuncio(
  anuncio: AnuncioCompleto,
  { copiar = false, triagem = {} }: { copiar?: boolean; triagem?: Triagem } = {},
): ValoresAnuncio {
  return {
    ...(copiar ? {} : { id: anuncio.id }),
    tipo: anuncio.tipo as TipoAnuncio,
    titulo: anuncio.titulo,
    descricao: anuncio.descricao,
    categoria: anuncio.categoria,
    regime: anuncio.regime,
    pagamento_valor: anuncio.pagamento_valor,
    pagamento_unidade: anuncio.pagamento_unidade,
    beneficios: anuncio.beneficios,
    horario: anuncio.horario,
    perguntas: juntarTriagem(perguntasDoBanco(anuncio.perguntas), triagem),
    // vagas de antes tinham "Outros benefícios" escrito à mão: vira a lista
    beneficios_extras: anuncio.beneficios_extras.length
      ? anuncio.beneficios_extras
      : beneficiosAntigos(anuncio.beneficios),
    // vagas de antes tinham o horário escrito à mão: vira a observação
    horario_detalhe:
      horarioDoBanco(anuncio.horario_detalhe) ??
      (anuncio.horario ? { escala: null, dias: [], turnos: [], obs: anuncio.horario.slice(0, 120) } : null),
    vagas: anuncio.vagas,
    pede_curriculo: anuncio.pede_curriculo,
    contato_direto: anuncio.contato_direto,
    // no site da empresa: a parecida (copiar) pede o link da outra vaga
    ...(anuncio.candidatura === "site"
      ? { candidatura: "site" as const, link_candidatura: copiar ? null : (anuncio.link_candidatura ?? null) }
      : {}),
    prazo_dias: anuncio.prazo_dias,
    contratante: anuncio.contratante,
    contratante_confidencial: anuncio.contratante_confidencial,
    pagamento_ate: anuncio.pagamento_ate,
    comissao: anuncio.comissao,
    // vagas de antes só tinham "Mais comissão": vira o ganho "Comissão"
    ganhos_extras: ganhosDoBanco(anuncio.ganhos_extras, anuncio.comissao),
    beneficios_lista: anuncio.beneficios_lista,
    escolaridade_minima: anuncio.escolaridade_minima,
    // quem pode se candidatar ao estágio (migração 20271120120000; sem ela, nada)
    estagio: estagioDoBanco(anuncio.estagio),
    experiencia: anuncio.experiencia,
    cnh: anuncio.cnh,
    jornada: anuncio.jornada,
    modelo: anuncio.modelo,
    pcd: anuncio.pcd,
    // a vaga afirmativa e a natureza da atividade (migração 20271121120000): a parecida (copiar) declara de novo, com o
    // aceite dela
    ...(copiar
      ? {}
      : { afirmativa: anuncio.afirmativa ?? null, natureza_da_atividade: anuncio.natureza_da_atividade ?? null }),
    cidade: anuncio.cidade,
    bairro: anuncio.bairro,
    cep: anuncio.cep,
    endereco: anuncio.endereco,
    lat: anuncio.lat,
    lng: anuncio.lng,
  };
}
