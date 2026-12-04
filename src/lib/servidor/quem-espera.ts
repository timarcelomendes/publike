import "server-only";
import { cache } from "react";
import { esperaResposta } from "@/lib/constantes";
import { listarMeusAnuncios, listarMeusCandidatos, obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { minhasVagasNoPrazo, type VagaNoPrazo } from "@/lib/servidor/conquistas";
import { soOlharComoPessoa } from "@/lib/servidor/so-olhar";
import { agoraDaRequisicao } from "@/lib/tempo";

const CINCO_DIAS = 5 * 24 * 3600e3;

/** Comércio, empresa ou agência, fora do "só olhar" (empresa vendo como pessoa). */
export const contaDeEmpresa = cache(async (): Promise<boolean> => {
  if (!(await obterUsuario().catch(() => null))) return false;
  const [perfil, soOlhar] = await Promise.all([
    obterMeuPerfil().catch(() => null),
    soOlharComoPessoa().catch(() => false),
  ]);
  return Boolean(perfil && perfil.tipo !== "pessoa" && !soOlhar);
});

export type VagaQueEspera = {
  id: string;
  titulo: string;
  /** quem espera a resposta ou o retorno nesta vaga */
  esperam: number;
  /** quantos se candidataram */
  candidatos: number;
  /** a resposta no prazo: com alerta, respondendo devagar ou suspensa (null: em dia) */
  prazo: VagaNoPrazo | null;
};

/**
 * Quem espera a empresa (04/12/2026, Marcelo: o Início da empresa "carregado demais"; o menu dizia "1 candidato" e o
 * "Para fazer" somava 5 pessoas): um número só, o mesmo na saudação, no "Para fazer" e em "Suas vagas". Conta quem
 * espera a resposta (a candidatura sem decisão) e quem espera o retorno há mais de 5 dias nas vagas com o alerta da
 * resposta no prazo (privado.esperando_retorno, que já inclui as candidaturas sem decisão dessa idade: essas não contam
 * duas vezes).
 */
export const quemEsperaAEmpresa = cache(async () => {
  const [anuncios, candidatos, prazos, agora] = await Promise.all([
    listarMeusAnuncios().catch(() => []),
    listarMeusCandidatos().catch(() => null),
    minhasVagasNoPrazo(),
    agoraDaRequisicao(),
  ]);
  const vagas = anuncios.filter((a) => a.tipo === "vaga");
  const noAr = vagas.filter((a) => a.status === "ativo" && Date.parse(a.expira_em) > agora);
  const pendentes = (candidatos ?? []).filter(esperaResposta);
  const prazoDe = new Map(prazos.map((p) => [p.anuncio_id, p]));
  const tituloDe = new Map(vagas.map((v) => [v.id, v.titulo]));

  const porVaga = new Map<string, number>();
  for (const id of new Set([...pendentes.map((c) => c.anuncio_id), ...prazos.map((p) => p.anuncio_id)])) {
    const daVaga = pendentes.filter((c) => c.anuncio_id === id);
    const antigas = daVaga.filter((c) => agora - Date.parse(c.curtido_em) > CINCO_DIAS).length;
    const n = daVaga.length + Math.max(0, (prazoDe.get(id)?.esperando ?? 0) - antigas);
    if (n > 0) porVaga.set(id, n);
  }
  const esperam = [...porVaga.values()].reduce((s, n) => s + n, 0);
  const unica = porVaga.size === 1 ? [...porVaga.keys()][0] : null;
  const maisAntiga = pendentes.length ? Math.min(...pendentes.map((c) => Date.parse(c.curtido_em))) : null;

  // as vagas no ar, as que têm gente esperando antes (e, entre elas, as atrasadas), depois as mais novas
  const atraso = (p: VagaNoPrazo | null) => (p?.estado === "suspensa" ? 3 : p?.estado === "devagar" ? 2 : p ? 1 : 0);
  const lista: VagaQueEspera[] = [...noAr]
    .sort((a, b) => Date.parse(b.criado_em) - Date.parse(a.criado_em))
    .map((v) => ({
      id: v.id,
      titulo: v.titulo,
      esperam: porVaga.get(v.id) ?? 0,
      candidatos: v.curtidas_total ?? 0,
      prazo: prazoDe.get(v.id) ?? null,
    }))
    // estável: entre as iguais, a mais nova continua antes
    .sort((a, b) => atraso(b.prazo) - atraso(a.prazo) || b.esperam - a.esperam);

  return {
    noAr: noAr.length,
    esperam,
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
    /** só as candidaturas sem decisão (sem o retorno atrasado): para onde o botão leva */
    soRespostas: prazos.every((p) => !porVaga.has(p.anuncio_id)),
    maisAntiga,
    vagas: lista,
  };
});
