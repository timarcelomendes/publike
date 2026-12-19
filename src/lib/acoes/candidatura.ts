"use server";

import { MODO_DEMO, SITE_URL } from "@/lib/config";
import { obterMeuCurriculo, obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { montadoDoCurriculo } from "@/lib/curriculo-pelo-whatsapp";
import { curriculoImpresso } from "@/lib/rota-curriculo";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { UUID } from "@/lib/validacao";

/**
 * O toque em "Candidatar no site da empresa" (migração 20270513120000): conta para quem publicou e, para quem tem
 * conta, a vaga fica em Minhas curtidas ("Fui para o site"). O banco não conta quem publicou nem a mesma pessoa de
 * novo em 30 minutos. Nunca atrapalha a ida ao site: sem a migração ou com erro, nada acontece.
 */
export async function registrarIdaAoSite(anuncioId: string): Promise<void> {
  if (MODO_DEMO || !UUID.test(anuncioId)) return;
  try {
    const supabase = await criarClienteServidor();
    const { error } = await supabase.rpc("registrar_ida_ao_site", { p_anuncio: anuncioId });
    if (error && error.code !== "PGRST202")
      console.error(`Publike: não deu para contar a ida ao site da vaga ${anuncioId}: ${error.message}`);
  } catch (e) {
    console.error("Publike: não deu para contar a ida ao site:", e);
  }
}

/**
 * O currículo junto na mensagem da vaga vista no Instagram (migração 20280203120000): o link do WhatsApp só leva texto,
 * então vai o link de uma cópia do currículo (/cv/<código>), guardada como está agora. A pessoa fica sabendo quando a
 * empresa abrir. Uma cópia por pessoa e vaga: chamar de novo atualiza a mesma.
 */
export async function linkDoCurriculoParaAVaga(
  anuncioId: string,
  funcao: string,
): Promise<{ ok: true; link: string } | { ok: false; erro: string }> {
  if (!UUID.test(anuncioId)) return { ok: false, erro: "Vaga não encontrada." };
  if (!(await obterUsuario())) return { ok: false, erro: "Entre para mandar o currículo." };
  const [perfil, curriculo] = await Promise.all([obterMeuPerfil(), obterMeuCurriculo()]);
  if (!perfil || !curriculo) return { ok: false, erro: "Faça o seu currículo antes de mandar." };
  const supabase = await criarClienteServidor();
  // o "Baixar o currículo (PDF)" da página: o PDF que a pessoa anexou (link de 30 dias) ou o de uma página, montado
  const { data: assinado } = curriculo.arquivo
    ? await supabase.storage.from("curriculos").createSignedUrl(curriculo.arquivo, 30 * 24 * 3600)
    : { data: null };
  const impresso = curriculoImpresso(perfil, curriculo, String(funcao ?? "").slice(0, 90));
  const montado = montadoDoCurriculo(curriculo);
  const pdf = {
    arquivo: assinado?.signedUrl ?? null,
    telefone: impresso.whatsapp,
    montado: {
      ...montado,
      resumo: montado.resumo.slice(0, 600),
      experiencias: montado.experiencias.slice(0, 8).map((x) => ({ ...x, descricao: x.descricao.slice(0, 400) })),
    },
  };
  const { data, error } = await supabase.rpc("curriculo_para_a_vaga", {
    p_anuncio: anuncioId,
    p_curriculo: { ...impresso, pdf },
  });
  if (error || !data) {
    if (error?.code === "54000" || error?.code === "22023") return { ok: false, erro: error.message };
    if (error) console.error(`Publike: não deu para preparar o currículo para a vaga ${anuncioId}: ${error.message}`);
    return { ok: false, erro: "Não deu para preparar o link do currículo agora." };
  }
  return { ok: true, link: `${SITE_URL}/cv/${data}` };
}
