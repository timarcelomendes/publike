"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { VERSAO_TERMOS } from "@/lib/constantes";
import { aceitePendente, obterMeuPerfil, obterUsuario, perfilParaEntrar } from "@/lib/dados";
import { consultarCnpj } from "@/lib/servidor/brasilapi";
import { montarMotivo } from "@/lib/conta-apagada";
import { mensagemDeErro } from "@/lib/erros";
import { caminhoSeguro } from "@/lib/formato";
import { COOKIE_SAIU, DURACAO_SAIU } from "@/lib/entrar-sozinho";
import { COOKIE_INTENCAO } from "@/lib/intencao";
import { lerModos, modosDoTipo } from "@/lib/modo-painel";
import { COOKIE_CHEGADA, COOKIE_ENTRADA, COOKIE_ORIGEM } from "@/lib/origem";
import { COOKIE_LOCAL } from "@/lib/local";
import { apagarArquivosDaPessoa } from "@/lib/servidor/arquivos";
import { registrarOrigemDaConta } from "@/lib/servidor/origem";
import { marcarConversao } from "@/lib/servidor/conversao";
import { processarFilas } from "@/lib/servidor/filas";
import { criarPerfilPeloNome, criarPerfilSozinho, podeNascerPeloNome } from "@/lib/servidor/perfil-sozinho";
import { destinoParaJuntar } from "@/lib/servidor/juntar-whatsapp";
import { atualizarCabecalho } from "@/lib/servidor/atualizar-cabecalho";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { EstadoForm } from "@/lib/tipos";
import { errosPorCampo, lerPerfil } from "@/lib/validacao";
import { COOKIE_SO_OLHAR } from "@/lib/so-olhar";
import { avisarDepois } from "@/lib/servidor/aviso-depois";

export async function salvarPerfil(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const usuario = await obterUsuario();
  if (!usuario) redirect("/entrar?next=/perfil");

  // conta nova: precisa marcar que leu e aceita as regras e a política de privacidade
  // conta criada pela equipe: o primeiro acesso também pede o aceite
  const [perfilAntes, pendente] = await Promise.all([obterMeuPerfil(), aceitePendente()]);
  const pedeAceite = !perfilAntes || pendente;
  const faltaAceite = pedeAceite && formData.get("aceite") !== "on";
  const leitura = lerPerfil(formData);
  // "O que você quer fazer no Publike?": pelo menos um (procurar trabalho só para pessoa)
  const tipoEscolhido = leitura.success ? leitura.data.tipo : String(formData.get("tipo") ?? "pessoa");
  const modos = lerModos(formData.getAll("modos").map(String)).filter((m) => modosDoTipo(tipoEscolhido).includes(m));
  // as caixinhas desmarcadas não vão no formulário: "tem_modos" diz que a pergunta estava lá
  const semModo = formData.get("tem_modos") === "1" && modos.length === 0;
  if (!leitura.success || faltaAceite || semModo) {
    return {
      ok: false,
      erro: "Confira os campos marcados.",
      erros: {
        ...(leitura.success ? {} : errosPorCampo(leitura.error)),
        ...(faltaAceite
          ? {
              aceite: `Para ${perfilAntes ? "usar" : "criar"} a conta, marque que leu e aceita as regras e a política de privacidade.`,
            }
          : {}),
        ...(semModo ? { modos: "Marque pelo menos uma opção: procurar trabalho, oferecer serviços ou contratar." } : {}),
      },
    };
  }
  const d = leitura.data;
  // "Receber pelo WhatsApp" no cadastro: precisa do número
  const querWhatsapp = formData.get("receber_whatsapp") === "on";
  if (querWhatsapp && !d.whatsapp) {
    return {
      ok: false,
      erro: "Confira os campos marcados.",
      erros: { whatsapp: "Para receber pelo WhatsApp, ponha o seu número." },
    };
  }

  // A foto precisa estar na pasta da própria pessoa no Storage (o banco confere de novo).
  if (d.foto && !d.foto.startsWith(`${usuario.id}/`)) {
    return { ok: false, erro: "Envie a foto de novo.", erros: { foto: "Envie a foto de novo." } };
  }

  // CNPJ novo: confere na Receita (BrasilAPI). Baixado, inapto ou suspenso não entra.
  // Se não achar (empresa aberta há pouco) ou a consulta falhar, segue: a equipe confere.
  if (d.cnpj && d.cnpj !== perfilAntes?.cnpj) {
    const consulta = await consultarCnpj(d.cnpj);
    if (consulta.ok && !consulta.dados.ativa) {
      const erro = `Este CNPJ está com a situação ${consulta.dados.situacao.toLowerCase()} na Receita. Use um CNPJ ativo.`;
      return { ok: false, erro: "Confira os campos marcados.", erros: { cnpj: erro } };
    }
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("salvar_perfil", {
    p_nome: d.nome,
    p_tipo: d.tipo,
    p_cidade: d.cidade,
    p_bairro: d.bairro,
    p_sobre: d.sobre,
    p_servicos: d.servicos,
    p_foto: d.foto,
    p_whatsapp: d.whatsapp,
    p_email: d.email,
    p_receber_emails: d.receber_emails,
    p_cnpj: d.cnpj,
  });
  if (error?.hint === "cnpj") {
    return { ok: false, erro: "Confira os campos marcados.", erros: { cnpj: mensagemDeErro(error) } };
  }
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não foi possível salvar o perfil agora.") };
  // o aceite do WhatsApp oficial no cadastro (migração 20270711120000): vai com o número que acabou de salvar; se não
  // der, o perfil fica salvo e a pessoa liga em Preferências
  if (querWhatsapp) {
    const { error: erroWhatsapp } = await supabase.rpc("mudar_whatsapp", { p_aceito: true, p_origem: "cadastro" });
    if (erroWhatsapp) console.error("Publike: não deu para ligar o WhatsApp no cadastro:", erroWhatsapp.message);
  }
  // o que a conta faz: o painel e a home mostram só esses modos (banco sem a migração: segue)
  if (modos.length) {
    const { error: erroModos } = await supabase.rpc("salvar_meus_modos", { p_modos: modos });
    if (erroModos && erroModos.code !== "PGRST202") {
      return { ok: false, erro: mensagemDeErro(erroModos, "Não foi possível salvar o que você faz no Publike.") };
    }
  }
  // empresa, comércio e agência: quem responde pela conta e se o nome vai nas conversas e nos recados
  // (o campo só vem quando o banco já tem a migração; virar pessoa apaga)
  if (
    formData.get("tem_responsavel") === "1" ||
    (d.tipo === "pessoa" && perfilAntes && perfilAntes.tipo !== "pessoa")
  ) {
    const { error: erroResponsavel } = await supabase.rpc("salvar_meu_responsavel", {
      p_responsavel: d.tipo === "pessoa" ? "" : String(formData.get("responsavel") ?? "").slice(0, 80),
      p_mostrar: formData.get("responsavel_mostrar") === "1",
    });
    if (erroResponsavel?.hint === "responsavel") {
      return {
        ok: false,
        erro: "Confira os campos marcados.",
        erros: { responsavel: mensagemDeErro(erroResponsavel) },
      };
    }
    if (erroResponsavel && erroResponsavel.code !== "PGRST202") {
      return { ok: false, erro: mensagemDeErro(erroResponsavel, "Não foi possível salvar o responsável da conta.") };
    }
  }
  // conta nova (ou criada pela equipe): guarda qual versão das regras e da política foi aceita, e quando
  // (é registro legal: se não gravar, a pessoa sabe e salva de novo; o resto já está salvo e não muda)
  if (pedeAceite) {
    let { error: erroAceite } = await supabase.rpc("registrar_aceite", { p_versao: VERSAO_TERMOS });
    if (erroAceite) ({ error: erroAceite } = await supabase.rpc("registrar_aceite", { p_versao: VERSAO_TERMOS }));
    if (erroAceite) {
      console.error("Publike: não deu para guardar o aceite das regras:", erroAceite.message);
      refresh();
      return {
        ok: false,
        erro: "Seu perfil foi salvo, mas não conseguimos registrar que você aceitou as regras. Toque em salvar de novo.",
      };
    }
  }
  // conta nova que veio pela página de serviços: a jornada é a do prestador (montar a vitrine)
  const proximo = formData.get("next");
  if (!perfilAntes && d.tipo === "pessoa" && typeof proximo === "string" && proximo.startsWith("/painel/servicos")) {
    const { error: erroBoasVindas } = await supabase.rpc("quero_oferecer_servicos");
    if (erroBoasVindas) console.error("Publike: não deu para trocar as boas-vindas:", erroBoasVindas.message);
  }
  // perfil novo avisa a equipe por e-mail
  after(processarFilas);
  // conta nova vale para as campanhas (o Google Ads e, a de quem contrata, a Meta)
  if (!perfilAntes) await marcarConversao("cadastro", { contrata: d.tipo !== "pessoa" || modos.includes("contratar") });

  // Apaga fotos antigas que ficaram na pasta da pessoa
  const atual = d.foto?.split("/")[1] ?? null;
  const { data: arquivos } = await supabase.storage.from("avatars").list(usuario.id, { limit: 100 });
  const sobras = (arquivos ?? []).filter((a) => a.name !== atual).map((a) => `${usuario.id}/${a.name}`);
  if (sobras.length) await supabase.storage.from("avatars").remove(sobras);

  if (typeof proximo === "string" && proximo) {
    atualizarCabecalho();
    // conta nova segue o caminho dela (a página de destino recebe); perfil editado leva o "salvo" junto
    if (perfilAntes) await avisarDepois("perfil_salvo");
    redirect(caminhoSeguro(proximo, "/painel"));
  }
  refresh();
  return { ok: true, mensagem: "Perfil salvo." };
}

/** LGPD: apaga a conta e tudo o que é dela. */
export async function excluirConta(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (formData.get("confirmar") !== "on") {
    return { ok: false, erro: "Marque a caixa de confirmação para excluir a conta." };
  }
  const usuario = await obterUsuario();
  if (!usuario) redirect("/entrar");

  const supabase = await criarClienteServidor();
  // Conta suspensa não se exclui (não dá para fugir da suspensão); confere
  // antes de mexer na foto.
  const { data: suspensa } = await supabase.rpc("minha_conta_suspensa");
  if (suspensa) return { ok: false, erro: "Sua conta está suspensa. Se achar que é um engano, fale com a gente." };
  if (!(await apagarArquivosDaPessoa(supabase, usuario.id))) {
    return { ok: false, erro: "Não foi possível apagar suas fotos agora. Tente de novo." };
  }
  // o motivo (opcional) fica no rastro da conta apagada, sem nome nem contato (migração 20270113120000)
  const motivo = montarMotivo(formData.get("motivo"), formData.get("motivo_texto"));
  let { error } = await supabase.rpc("excluir_minha_conta", { p_motivo: motivo });
  // o banco ainda sem a migração: a de antes, sem o motivo
  if (error?.code === "PGRST202") ({ error } = await supabase.rpc("excluir_minha_conta"));
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não foi possível excluir agora. Tente de novo.") };

  await supabase.auth.signOut().catch(() => undefined);
  (await cookies()).delete(COOKIE_INTENCAO);
  // a conta não existe mais: o Google não tenta entrar sozinho com ela
  (await cookies()).set(COOKIE_SAIU, "1", { maxAge: DURACAO_SAIU, httpOnly: true, sameSite: "lax", path: "/" });
  atualizarCabecalho();
  redirect("/?conta=excluida");
}

export async function sair() {
  if (!MODO_DEMO) {
    const supabase = await criarClienteServidor();
    await supabase.auth.signOut();
  }
  // a resposta fica na conta; sem login, a pergunta volta. O CEP de casa guardado neste
  // navegador também sai: num celular dividido, quem vem depois não vê onde o outro mora.
  const loja = await cookies();
  loja.delete(COOKIE_INTENCAO);
  loja.delete(COOKIE_LOCAL);
  loja.delete(COOKIE_SO_OLHAR);
  // saiu: o Google não entra sozinho de novo neste navegador (até a pessoa entrar outra vez)
  loja.set(COOKIE_SAIU, "1", { maxAge: DURACAO_SAIU, httpOnly: true, sameSite: "lax", path: "/" });
  atualizarCabecalho();
  redirect("/");
}

/** Depois do login por celular: completa o perfil se faltar, senão segue. */
export async function irDepoisDoLogin(proximo: string, opcoes?: { semJuntar?: boolean }) {
  const destino = caminhoSeguro(proximo, "/");
  const usuario = await obterUsuario();
  if (!usuario) redirect(`/entrar?next=${encodeURIComponent(destino)}`);
  // entrou pelo celular (código por SMS) ou pelo Google num toque: se a conta é nova, anota de onde veio (a campanha,
  // a chegada e a página de entrada; os outros jeitos de entrar passam por /auth/continuar, que faz o mesmo)
  const jar = await cookies();
  const guardados = [COOKIE_ORIGEM, COOKIE_CHEGADA, COOKIE_ENTRADA].filter((nome) => jar.has(nome));
  if (guardados.length > 0) {
    await registrarOrigemDaConta({
      origem: jar.get(COOKIE_ORIGEM)?.value,
      chegada: jar.get(COOKIE_CHEGADA)?.value,
      entrada: jar.get(COOKIE_ENTRADA)?.value,
    });
    // já serviram: quem entra de novo depois não conta outra vez
    for (const nome of guardados) jar.delete(nome);
  }
  // conta nova pelo WhatsApp com um número que está no cadastro de outra conta: pergunta se a outra é dela antes de
  // seguir (src/lib/servidor/juntar-whatsapp.ts)
  const juntar = opcoes?.semJuntar ? null : await destinoParaJuntar(destino);
  if (juntar) redirect(juntar);
  const perfil = await obterMeuPerfil();
  atualizarCabecalho();
  // conta nova pela rede, procurando trabalho: o perfil nasce sozinho (lib/servidor/perfil-sozinho.ts)
  if (!perfil && (await criarPerfilSozinho(destino))) redirect(destino);
  // conta nova pelo WhatsApp, procurando trabalho: só o nome (03/12/2026)
  if (!perfil && (await podeNascerPeloNome(destino))) redirect(`/perfil/nome?next=${encodeURIComponent(destino)}`);
  if (!perfilParaEntrar(perfil)) redirect(`/perfil?completar=1&next=${encodeURIComponent(destino)}`);
  redirect(destino);
}

/**
 * "Como você se chama?" de quem entrou pelo WhatsApp (03/12/2026): o perfil nasce com o nome e a pessoa segue para
 * onde ia. O erro volta para a tela.
 */
export async function salvarNomeDoWhatsapp(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const nome = String(formData.get("nome") ?? "");
  const proximo = caminhoSeguro(formData.get("next"), "/");
  const erro = await criarPerfilPeloNome(nome);
  if (erro) return { ok: false, erros: { nome: erro } };
  redirect(proximo);
}
