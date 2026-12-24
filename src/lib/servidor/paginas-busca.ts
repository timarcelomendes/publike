import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { logoNoCartao } from "@/lib/candidatura";
import { MODO_DEMO } from "@/lib/config";
import * as demo from "@/lib/demo";
import { FILTROS_PADRAO } from "@/lib/filtros";
import { PRACA_PADRAO, pracaDaCidade } from "@/lib/pracas";
import { criarClientePublico } from "@/lib/supabase/servidor";
import type { AnuncioResumo, TipoAnuncio } from "@/lib/tipos";
import { fotosDosAutores } from "./fotos-autores";

/** Um anúncio no ar, com o logo de quem publicou (a foto do perfil). */
export type AnuncioNoAr = AnuncioResumo & { autor_foto: string | null };

/**
 * As listas de vagas guardadas por 15 minutos (as da praça e as "Vagas que combinam"). A vaga que vira confidencial
 * limpa estas listas na hora (migração 20271230120000; 09/12/2026: a página de Senador Canedo ainda mostrava o nome
 * da empresa minutos depois de marcar "Empresa confidencial").
 */
export const TAG_VAGAS_NO_AR = "vagas-no-ar";

/**
 * Os anúncios no ar de um tipo na praça toda (até 200, os mais novos primeiro), para as
 * páginas de busca por cidade e área e as seções da home. A praça vem por uma cidade dela
 * (sem cidade, a praça principal). Sem sessão (o mesmo para todo mundo), guardado por
 * alguns minutos.
 */
export function anunciosNoAr(tipo: TipoAnuncio, cidade?: string | null): Promise<AnuncioNoAr[]> {
  // uma entrada no cache por praça: qualquer cidade dela vira a cidade que dá nome à praça. A falha não fica guardada
  // (ver anunciosDaPraca): sem lista nenhuma guardada, a página sai sem os anúncios e a próxima tenta de novo
  return anunciosDaPraca(tipo, (pracaDaCidade(cidade) ?? PRACA_PADRAO).cidade).catch(() => []);
}

/**
 * Os mesmos anúncios para as páginas prontas (a da cidade, da área, do bairro, da função…), guardados por uma hora
 * (23/12/2026). A página inteira vale pelo tempo mais curto guardado nela, e cada renovação grava a página de novo na
 * Vercel, que cobra por isso: com 15 minutos, só a de Goiânia eram 96 gravações por dia. A home, que é montada a cada
 * visita, continua com os de 15 minutos (`anunciosNoAr`).
 */
export function anunciosDaPagina(tipo: TipoAnuncio, cidade?: string | null): Promise<AnuncioNoAr[]> {
  return anunciosDaPracaPorUmaHora(tipo, (pracaDaCidade(cidade) ?? PRACA_PADRAO).cidade).catch(() => []);
}

async function anunciosDaPracaPorUmaHora(tipo: TipoAnuncio, cidadeDaPraca: string): Promise<AnuncioNoAr[]> {
  "use cache";
  cacheLife("pagina");
  cacheTag(TAG_VAGAS_NO_AR);
  return anunciosDaPraca(tipo, cidadeDaPraca);
}

async function anunciosDaPraca(tipo: TipoAnuncio, cidadeDaPraca: string): Promise<AnuncioNoAr[]> {
  "use cache";
  // 15 minutos ("default"): com "minutes", a página era regravada a cada minuto na Vercel
  cacheLife("default");
  cacheTag(TAG_VAGAS_NO_AR);
  const { centro } = pracaDaCidade(cidadeDaPraca) ?? PRACA_PADRAO;
  if (MODO_DEMO) {
    const lista = demo.buscarDemo({ ...FILTROS_PADRAO, tipo, raio: 100, ordem: "recentes" }, Date.now(), null);
    return lista.map((a) => ({ ...a, autor_foto: null }));
  }
  const { data, error } = await criarClientePublico().rpc("buscar_anuncios", {
    p_lat: centro.lat,
    p_lng: centro.lng,
    p_raio_km: 100,
    p_tipo: tipo,
    p_ordem: "recentes",
    p_limite: 200,
  });
  if (error) {
    console.error(`Publike: falha ao ler os anúncios da página de busca: ${error.message}`);
    // a falha não entra no cache (07/12/2026: no pico do lançamento do Desafio, às 12h, a busca passou dos 3 s do anon
    // várias vezes). Devolvendo [], a lista vazia ficava guardada por 15 minutos; com o erro, a última lista boa continua
    // valendo e a próxima requisição tenta de novo
    throw new Error(`anúncios da praça: ${error.message}`);
  }
  const lista = data ?? [];
  const logos = await fotosDosAutores(lista.map((a) => a.autor_id));
  return lista.map((a) => ({ ...a, autor_foto: logoNoCartao(a, logos) }));
}

/** Uma vaga do quadro: desde quando vale o impulso e o código dele (o cartão leva à vaga com ele). */
export type VagaImpulsionada = { desde: string; codigo: string | null };

/**
 * As vagas impulsionadas agora (o id, desde quando vale o impulso e o código), para o quadro "Vagas impulsionadas na
 * região" no alto das páginas de vagas da cidade (migração 20270506120000, 13/11/2026; o código, 20270519120000: a
 * visita e a curtida que vêm do quadro contam para quem impulsionou). Sem a migração, nenhuma. O mesmo para todo
 * mundo, guardado por alguns minutos, como as vagas da praça.
 */
export async function vagasImpulsionadas(): Promise<Record<string, VagaImpulsionada>> {
  "use cache";
  cacheLife("default");
  if (MODO_DEMO) return {};
  const { data, error } = await criarClientePublico().rpc("vagas_impulsionadas");
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: falha ao ler as vagas impulsionadas: ${error.message}`);
    return {};
  }
  return Object.fromEntries(
    (data ?? []).map((l) => [l.anuncio_id, { desde: l.desde, codigo: l.codigo ?? null }]),
  );
}

/** As mesmas, para as páginas prontas (como `anunciosDaPagina`). */
export async function vagasImpulsionadasDaPagina(): Promise<Record<string, VagaImpulsionada>> {
  "use cache";
  cacheLife("pagina");
  return vagasImpulsionadas();
}
