import "server-only";
import { cache } from "react";
import { MODO_DEMO } from "@/lib/config";
import { esperaResposta, STATUS_ANUNCIO } from "@/lib/constantes";
import { listarMeusAnuncios, listarMeusCandidatos, obterMeuPerfil, obterUsuario } from "@/lib/dados";
import type { MotivoDaEspera, QuemEspera } from "@/lib/espera";
import { minhasVagasNoPrazo, type VagaNoPrazo } from "@/lib/servidor/conquistas";
import { soOlharComoPessoa } from "@/lib/servidor/so-olhar";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { agoraDaRequisicao } from "@/lib/tempo";

/** Comércio, empresa ou agência, fora do "só olhar" (empresa vendo como pessoa). */
export const contaDeEmpresa = cache(async (): Promise<boolean> => {
  if (!(await obterUsuario().catch(() => null))) return false;
  const [perfil, soOlhar] = await Promise.all([
    obterMeuPerfil().catch(() => null),
    soOlharComoPessoa().catch(() => false),
  ]);
  return Boolean(perfil && perfil.tipo !== "pessoa" && !soOlhar);
});

export type { QuemEspera };

/**
 * Quem espera a conta, pessoa por pessoa, quem espera há mais tempo primeiro (migração 20271211120000; 04/12/2026,
 * Marcelo: o mesmo número no menu Candidatos, na saudação, no "Para fazer" e em "Suas vagas", e tocar nele mostra
 * essas pessoas): a candidatura sem decisão, em qualquer vaga, e quem foi aceito e espera o retorno há 5 dias ou mais
 * nas vagas no ar (a regra do "Responde devagar", mesmo antes do alerta). Cada pessoa conta uma vez por vaga. Sem a
 * migração, só as candidaturas sem decisão (o número de antes). null: não deu para ler.
 */
export const quemEsperaAConta = cache(async (): Promise<QuemEspera[] | null> => {
  if (MODO_DEMO) return [];
  try {
    const { data, error } = await (await criarClienteServidor()).rpc("quem_espera_a_conta");
    if (!error) {
      return (data ?? []).map((l) => ({
        anuncio_id: l.anuncio_id,
        perfil_id: l.perfil_id,
        motivo: l.motivo === "retorno" ? "retorno" : "resposta",
        desde: l.desde,
      }));
    }
    if (error.code !== "PGRST202") console.error(`Publike: falha ao ler quem espera a conta: ${error.message}`);
  } catch (e) {
    console.error("Publike: falha ao ler quem espera a conta:", e);
  }
  const candidatos = await listarMeusCandidatos().catch(() => null);
  if (!candidatos) return null;
  return candidatos
    .filter(esperaResposta)
    .map((c) => ({
      anuncio_id: c.anuncio_id,
      perfil_id: c.perfil_id,
      motivo: "resposta" as const,
      desde: c.curtido_em,
    }))
    .sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde));
});

/** De cada candidatura ("anúncio:perfil"), por que espera a conta. */
export async function esperaPorCandidatura(): Promise<Map<string, MotivoDaEspera>> {
  const lista = (await quemEsperaAConta()) ?? [];
  return new Map(lista.map((l) => [`${l.anuncio_id}:${l.perfil_id}`, l.motivo]));
}

export type VagaQueEspera = {
  id: string;
  titulo: string;
  /** quem espera a resposta ou o retorno nesta vaga */
  esperam: number;
  /** quantos se candidataram */
  candidatos: number;
  /** a resposta no prazo: com alerta, respondendo devagar ou suspensa (null: em dia) */
  prazo: VagaNoPrazo | null;
  /** fora do ar, com gente esperando: "Pausado", "Encerrado", "Expirado"... (no ar: null) */
  fora: string | null;
};

/**
 * Quem espera a empresa, em números (04/12/2026, Marcelo: o Início da empresa "carregado demais"; o menu dizia "1
 * candidato" e o "Para fazer" somava 5 pessoas): da mesma lista do menu (quemEsperaAConta), o total, as vagas e o
 * prazo. "Suas vagas" mostra as vagas no ar e, fora do ar, as que ainda têm gente esperando: os números delas somam o
 * da saudação.
 */
export const quemEsperaAEmpresa = cache(async () => {
  const [anuncios, espera, prazos, agora] = await Promise.all([
    listarMeusAnuncios().catch(() => []),
    quemEsperaAConta(),
    minhasVagasNoPrazo(),
    agoraDaRequisicao(),
  ]);
  const lista = espera ?? [];
  const vagas = anuncios.filter((a) => a.tipo === "vaga");
  const noAr = new Set(vagas.filter((a) => a.status === "ativo" && Date.parse(a.expira_em) > agora).map((a) => a.id));
  const prazoDe = new Map(prazos.map((p) => [p.anuncio_id, p]));
  const tituloDe = new Map(vagas.map((v) => [v.id, v.titulo]));
  const porVaga = new Map<string, number>();
  for (const l of lista) porVaga.set(l.anuncio_id, (porVaga.get(l.anuncio_id) ?? 0) + 1);
  const unica = porVaga.size === 1 ? [...porVaga.keys()][0] : null;

  // as vagas com gente esperando antes (e, entre elas, as atrasadas), depois as mais novas
  const atraso = (p: VagaNoPrazo | null) => (p?.estado === "suspensa" ? 3 : p?.estado === "devagar" ? 2 : p ? 1 : 0);
  // fora do ar: o nome do estado (a vaga "ativo" que passou do prazo ainda não virou "expirado")
  const fora = (v: (typeof vagas)[number]) =>
    noAr.has(v.id)
      ? null
      : v.status === "ativo"
        ? STATUS_ANUNCIO.expirado.nome
        : (STATUS_ANUNCIO[v.status as keyof typeof STATUS_ANUNCIO]?.nome ?? "Fora do ar");
  const suas: VagaQueEspera[] = vagas
    .filter((v) => noAr.has(v.id) || porVaga.has(v.id))
    .sort((a, b) => Date.parse(b.criado_em) - Date.parse(a.criado_em))
    .map((v) => ({
      id: v.id,
      titulo: v.titulo,
      esperam: porVaga.get(v.id) ?? 0,
      candidatos: v.curtidas_total ?? 0,
      prazo: prazoDe.get(v.id) ?? null,
      fora: fora(v),
    }))
    // estável: entre as iguais, a mais nova continua antes
    .sort((a, b) => atraso(b.prazo) - atraso(a.prazo) || b.esperam - a.esperam);

  return {
    noAr: noAr.size,
    /** o número do menu Candidatos, da saudação e do "Para fazer" */
    esperam: lista.length,
    /** entre eles, os aceitos que esperam o retorno */
    retorno: lista.filter((l) => l.motivo === "retorno").length,
    /** em quantas vagas há gente esperando, e a única quando é uma só */
    vagasQueEsperam: porVaga.size,
    unica: unica ? { id: unica, titulo: tituloDe.get(unica) ?? "" } : null,
    /** as vagas que respondem devagar (ou suspensas) e o prazo mais perto das que têm só o alerta */
    devagar: prazos.filter((p) => p.estado !== "alerta" && porVaga.has(p.anuncio_id)).length,
    prazoMaisPerto:
      prazos
        .filter((p) => p.estado === "alerta" && p.prazo_ate && porVaga.has(p.anuncio_id))
        .map((p) => p.prazo_ate!)
        .sort()[0] ?? null,
    /** desde quando espera quem espera há mais tempo */
    maisAntiga: lista.length ? Math.min(...lista.map((l) => Date.parse(l.desde))) : null,
    vagas: suas,
  };
});
