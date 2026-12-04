"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { mensagemDeErro, precisaCompletarPerfil } from "@/lib/erros";
import { lerEstudando } from "@/lib/estagio";
import { caminhoSeguro } from "@/lib/formato";
import { avisarDepois } from "@/lib/servidor/aviso-depois";
import { iaConfigurada } from "@/lib/ia/openai";
import { limparCurriculos } from "@/lib/servidor/arquivos";
import { marcarConversao } from "@/lib/servidor/conversao";
import { registrarFalha, textoDoErro, vigiar, type Vigia } from "@/lib/servidor/falhas";
import { processarFilas } from "@/lib/servidor/filas";
import { mandarVagasDoCurriculo } from "@/lib/servidor/atendimento-whatsapp";
import { vagasQueCombinamComigo } from "@/lib/servidor/combinam-home";
import { lerArquivoDoCurriculo, type LeituraDoArquivo } from "@/lib/servidor/ler-curriculo";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { EstadoForm } from "@/lib/tipos";
import { lerBairro, lerCurriculo } from "@/lib/validacao";
import { arquivoEhPdf, NAO_EH_PDF } from "@/lib/pdf-de-verdade";

/**
 * Salva o currículo. Só a própria pessoa e quem anunciou uma vaga que ela
 * curtiu conseguem ver (o banco garante). O PDF já foi enviado pelo navegador
 * para a pasta privada da pessoa; os antigos saem do Storage. Nas vagas que já
 * aceitaram a pessoa e esperavam o currículo, dá match na hora (gatilho no banco):
 * sem um "next", ela volta para a vaga (ou para os matches, se forem várias).
 */
export async function salvarCurriculo(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  // qualquer falha fica registrada e chega à equipe (src/lib/servidor/falhas.ts)
  return vigiar("curriculo", (vigia) => salvar(formData, vigia));
}

async function salvar(formData: FormData, vigia: Vigia): Promise<EstadoForm> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const usuario = await obterUsuario();
  if (!usuario) redirect("/entrar?next=/perfil/curriculo");

  // currículo é de pessoa: comércio, empresa e agência não cadastram
  const perfil = await obterMeuPerfil();
  if (perfil && perfil.tipo !== "pessoa") {
    vigia.marcar("validacao", `conta do tipo ${perfil.tipo}`);
    return { ok: false, erro: "Currículo é só para conta de pessoa." };
  }

  const leitura = lerCurriculo(formData);
  // o bairro onde mora (obrigatório desde 16/11/2026; vai para o perfil). Só quando o formulário tem o campo: a página
  // aberta antes desta versão salva como antes.
  const bairro = formData.has("bairro") ? lerBairro(formData.get("bairro")) : null;
  if (bairro && !bairro.ok) {
    const erros = { ...(leitura.ok ? {} : leitura.erros), bairro: bairro.erro };
    return { ok: false, erro: `Confira os campos marcados: ${Object.values(erros)[0]}`, erros };
  }
  if (!leitura.ok) {
    // o primeiro problema já no aviso (alguns campos não têm lugar para a mensagem embaixo deles)
    const primeiro = Object.values(leitura.erros)[0];
    return {
      ok: false,
      erro: primeiro ? `Confira os campos marcados: ${primeiro}` : "Confira os campos marcados.",
      erros: leitura.erros,
    };
  }
  const d = leitura.dados;
  if (d.arquivo && !d.arquivo.startsWith(`${usuario.id}/`)) {
    vigia.marcar("arquivo", "o caminho do PDF não é da pasta da pessoa");
    return { ok: false, erro: "Envie o PDF de novo." };
  }

  const supabase = await criarClienteServidor();
  // PDF novo: o arquivo guardado precisa começar como PDF (o tipo vem do navegador e pode mentir; plano de
  // segurança, item 12). O que não é PDF sai do Storage e o currículo não salva com ele.
  if (d.arquivo) {
    const { data: salvo } = await supabase.from("curriculos").select("arquivo").eq("perfil_id", usuario.id).maybeSingle();
    if (salvo?.arquivo !== d.arquivo) {
      const { data: arquivo, error: erroArquivo } = await supabase.storage.from("curriculos").download(d.arquivo);
      if (erroArquivo || !arquivo) {
        vigia.marcar("arquivo", `não deu para conferir o PDF: ${erroArquivo?.message ?? "sem arquivo"}`);
        return { ok: false, erro: "Não deu para conferir o PDF agora. Envie o PDF de novo." };
      }
      if (!(await arquivoEhPdf(arquivo))) {
        vigia.marcar("arquivo", "o arquivo enviado como PDF não é PDF");
        await supabase.storage.from("curriculos").remove([d.arquivo]);
        return { ok: false, erro: NAO_EH_PDF };
      }
    }
  }
  // as vagas que já aceitaram e esperavam este currículo (sem a migração do aceite, nenhuma)
  const { data: aceitas } = await supabase
    .from("curtidas")
    .select("anuncio_id")
    .eq("perfil_id", usuario.id)
    .eq("status", "pendente")
    .not("aceita_em", "is", null);
  // o primeiro currículo vale para a campanha (Google Ads)
  const { count: jaTinha } = await supabase
    .from("curriculos")
    .select("perfil_id", { count: "exact", head: true })
    .eq("perfil_id", usuario.id);
  const { error } = await supabase.from("curriculos").upsert(
    {
      perfil_id: usuario.id,
      escolaridade: d.escolaridade,
      curso: d.curso,
      experiencias: d.experiencias,
      cursos: d.cursos,
      cnh: d.cnh,
      disponibilidade: d.disponibilidade,
      arquivo: d.arquivo,
      titulo: d.titulo,
      habilidades: d.habilidades,
      estudos: d.estudos,
      // o que estuda agora (o estágio; migração 20271120120000): só quando o formulário mandou
      ...(d.estudando !== undefined ? { estudando: d.estudando } : {}),
    },
    { onConflict: "perfil_id" },
  );
  if (error) {
    if (precisaCompletarPerfil(error)) redirect("/perfil?completar=1&next=/perfil/curriculo");
    vigia.banco(error);
    return { ok: false, erro: mensagemDeErro(error, "Não foi possível salvar seu currículo agora.") };
  }
  // o bairro no perfil (o cartão do currículo e o mapa dos talentos mostram este)
  if (bairro?.ok && bairro.bairro !== (perfil?.bairro ?? "")) {
    const { error: erroBairro } = await supabase.from("perfis").update({ bairro: bairro.bairro }).eq("id", usuario.id);
    if (erroBairro) console.error(`Publike: o currículo salvou, mas o bairro não: ${erroBairro.message}`);
  }
  // os PDFs antigos: o currículo já salvou, a sobra no Storage não muda nada para a pessoa
  try {
    await limparCurriculos(supabase, usuario.id, d.arquivo);
  } catch (e) {
    console.warn("Publike: não deu para apagar os PDFs antigos do currículo:", e);
  }
  if (jaTinha === 0) {
    await marcarConversao("curriculo");
    // o primeiro currículo de quem veio da conversa do WhatsApp: as vagas que combinam, lá também (21/11/2026), pela
    // conversa e pelo currículo juntos (04/12/2026: o que ela disse que procura vale; a conta do match só sem a IA)
    const lugar = { id: usuario.id, cidade: perfil?.cidade ?? null, bairro: bairro?.ok ? bairro.bairro : (perfil?.bairro ?? null) };
    after(async () => {
      const contato = await supabase.from("contatos").select("whatsapp").eq("perfil_id", usuario.id).maybeSingle();
      const numeros = [usuario.telefone, contato.data?.whatsapp];
      await mandarVagasDoCurriculo(numeros, d, lugar, () => vagasQueCombinamComigo(lugar));
    });
  }
  // os avisos do match (para a pessoa e para quem publicou) saem já
  if (aceitas?.length) after(processarFilas);

  revalidatePath("/perfil/curriculo");
  const proximo = caminhoSeguro(formData.get("next"), "");
  // fora da página do currículo (que já mostra "salvo"), o aviso vai junto para o destino
  if (proximo || aceitas?.length) await avisarDepois(aceitas?.length ? "curriculo_match" : "curriculo_salvo");
  redirect(
    proximo ||
      (aceitas?.length === 1
        ? `/anuncio/${aceitas[0].anuncio_id}`
        : aceitas?.length
          ? "/painel/curtidas?situacao=match"
          : "/perfil/curriculo?salvo=1"),
  );
}

/**
 * Só o que a pessoa estuda agora (02/12/2026; claude/plano-estagio-por-periodo.md): a pergunta da vaga de estágio,
 * para quem já tem currículo e não disse o período, ou disse e mudou. O resto do currículo fica como está.
 */
export async function salvarMeuEstudo(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  return vigiar("curriculo", async (vigia) => {
    if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
    const anuncio = String(formData.get("anuncio") ?? "");
    const volta = /^[0-9a-f-]{36}$/i.test(anuncio) ? `/anuncio/${anuncio}` : "/perfil/curriculo";
    const usuario = await obterUsuario();
    if (!usuario) redirect(`/entrar?next=${encodeURIComponent(volta)}`);
    const campo = formData.get("estudando");
    const lido = lerEstudando(typeof campo === "string" ? campo : null);
    if (!lido.ok || !lido.estudando) {
      const erro = lido.ok ? "Diga se você está estudando agora." : lido.erro;
      vigia.marcar("validacao", erro);
      return { ok: false, erro, erros: { estudando: erro } };
    }
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase
      .from("curriculos")
      .update({ estudando: lido.estudando })
      .eq("perfil_id", usuario.id)
      .select("perfil_id");
    if (error) {
      vigia.banco(error);
      return { ok: false, erro: mensagemDeErro(error, "Não foi possível salvar agora. Tente de novo.") };
    }
    if (!data?.length) return { ok: false, erro: "Monte seu currículo primeiro: o que você estuda vai nele." };
    revalidatePath(volta);
    revalidatePath("/perfil/curriculo");
    // a vaga de novo, com a nota e o aviso de agora (o "Pronto" vai junto)
    await avisarDepois("estudo_salvo");
    redirect(volta);
  });
}

/** Apaga o currículo inteiro (e o PDF). */
export async function apagarCurriculo(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (formData.get("confirmar") !== "on") return { ok: false, erro: "Marque a caixa para confirmar." };
  const usuario = await obterUsuario();
  if (!usuario) redirect("/entrar?next=/perfil/curriculo");
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("curriculos").delete().eq("perfil_id", usuario.id);
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não foi possível apagar seu currículo agora.") };
  await limparCurriculos(supabase, usuario.id, null);
  revalidatePath("/perfil/curriculo");
  redirect("/perfil/curriculo?apagado=1");
}

export type { LeituraDoArquivo } from "@/lib/servidor/ler-curriculo";

/**
 * "Já tem currículo pronto?": a IA lê o PDF (que o navegador já mandou para a pasta da pessoa)
 * ou as fotos da folha e devolve os campos do currículo. Nada é salvo aqui: a pessoa confere e
 * salva. Usa a cota da ajuda da IA (a mesma chave do admin e o mesmo limite por dia).
 */
export async function lerCurriculoEnviado(dados: FormData): Promise<LeituraDoArquivo> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!iaConfigurada()) return { ok: false, erro: "A leitura do currículo não está disponível agora." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para continuar." };
  let leitura: LeituraDoArquivo;
  try {
    leitura = await lerArquivoDoCurriculo(dados, usuario.id, await criarClienteServidor());
  } catch (e) {
    console.error("Publike: erro ao ler o currículo enviado:", e);
    leitura = { ok: false, erro: "Não deu para ler o arquivo agora. Preencha os campos ou tente de novo." };
    await registrarFalha({ onde: "curriculo", etapa: "leitura", mensagem: leitura.erro, detalhe: textoDoErro(e) });
    return leitura;
  }
  if (!leitura.ok && leitura.erro !== MENSAGEM_DEMO) {
    // a IA ou o arquivo falharam (aviso na hora); o resto é o arquivo que não serve (só registra)
    const doSistema = /^Não deu para (ler o currículo agora|abrir o PDF)/.test(leitura.erro);
    await registrarFalha({ onde: "curriculo", etapa: doSistema ? "leitura" : "validacao", mensagem: leitura.erro });
  }
  return leitura;
}
