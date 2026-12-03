import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { VERSAO_TERMOS } from "@/lib/constantes";
import { COOKIE_NOME_INDICACAO, nomeParaPerfil } from "@/lib/indicacao-email";
import { COOKIE_INTENCAO, lerIntencao } from "@/lib/intencao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { temContato } from "@/lib/validacao";
import { marcarConversao } from "./conversao";
import { processarFilas } from "./filas";
import { emailValido } from "@/lib/email-valido";
import { nomeDePessoa } from "@/lib/nome-de-pessoa";

// O perfil que nasce sozinho (07/11/2026, pedido do Marcelo depois de medir: em 30 dias, 34 contas do Google e do
// LinkedIn entraram e pararam no "completar cadastro"; quem completa leva 1 minuto, quem desiste sai na hora e quase
// ninguém volta). Quem entra pelo Google, LinkedIn ou Facebook procurando trabalho já tem o nome e o e-mail na conta
// da rede: o perfil nasce com eles, como "pessoa" em Goiânia, sem bairro e sem WhatsApp (pedidos depois, quando
// fazem falta). O aceite das regras e da política é o "Ao entrar, você aceita…" do botão da rede (decidido com o
// Marcelo) e fica registrado como sempre. Quem vai contratar (publicar vaga, a página de empresas, a resposta
// "Procuro funcionário") e os caminhos com jornada própria (equipe, convites, serviços) seguem para o cadastro de
// sempre.
// Também nasce sozinho o perfil de quem entrou pelo link de uma vaga indicada por e-mail (/indicacao/<código>,
// 09/11/2026): com o link de entrar no e-mail, vale o nome que a pessoa escreveu na página da indicação (o aceite é
// o "Ao entrar, você aceita…" da mesma página).

const REDES = new Set(["google", "linkedin_oidc", "facebook"]);

/** Os caminhos de quem vai contratar ou tem uma jornada própria: passam pelo cadastro completo. */
const COM_CADASTRO = ["/publicar", "/empresas", "/painel/servicos", "/equipe", "/convite", "/finalistas", "/proposta"];

/** O nome que veio da rede, se der para usar como está (2 a 80 letras, sem telefone, e-mail ou link). */
function nomeDaRede(meta: Record<string, unknown>) {
  const juntos = [meta.given_name, meta.family_name].filter((x) => typeof x === "string" && x.trim()).join(" ");
  const nome = [meta.full_name, meta.name, juntos].find((x): x is string => typeof x === "string" && x.trim().length > 0);
  const limpo = nome?.replace(/\s+/g, " ").trim().slice(0, 80) ?? "";
  return limpo.length >= 2 && !temContato(limpo) ? limpo : null;
}

/** O nome guardado na página da indicação (o cookie vem codificado). */
function lerNome(valor: string | undefined) {
  try {
    return valor ? decodeURIComponent(valor) : null;
  } catch {
    return null;
  }
}

/**
 * Cria o perfil de quem acabou de entrar pela rede e ainda não tem um. true: criou (a pessoa segue direto para onde
 * ia); false: não deu ou não é o caso (segue para o "completar cadastro", como antes).
 */
export async function criarPerfilSozinho(destino: string): Promise<boolean> {
  if (comCadastro(destino)) return false;
  const pote = await cookies();
  const intencao = lerIntencao(pote.get(COOKIE_INTENCAO)?.value);
  if (intencao === "contratar_pessoa") return false;

  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const provedor = String(user.app_metadata?.provider ?? "");
  const pelaIndicacao = provedor === "email" && destino.startsWith("/indicacao/");
  if (!REDES.has(provedor) && !pelaIndicacao) return false;
  const nome = REDES.has(provedor)
    ? nomeDaRede(user.user_metadata ?? {})
    : nomeParaPerfil(lerNome(pote.get(COOKIE_NOME_INDICACAO)?.value));
  const email = user.email?.trim().toLowerCase() ?? "";
  if (!nome || !emailValido(email)) return false;

  const { error } = await supabase.rpc("salvar_perfil", {
    p_nome: nome,
    p_tipo: "pessoa",
    p_cidade: "Goiânia",
    p_bairro: null,
    p_sobre: null,
    p_servicos: [],
    p_foto: null,
    p_whatsapp: null,
    p_email: email,
    p_receber_emails: true,
    p_cnpj: null,
  });
  if (error) {
    console.error(`Publike: o perfil não nasceu sozinho (segue para o cadastro): ${error.message}`);
    return false;
  }
  await depoisDoPerfilNovo(supabase, intencao);
  return true;
}

/** O que vale para todo perfil que nasce sem o cadastro: o modo, o aceite, a conversão e o aviso à equipe. */
async function depoisDoPerfilNovo(
  supabase: Awaited<ReturnType<typeof criarClienteServidor>>,
  intencao: ReturnType<typeof lerIntencao>,
) {
  // o que a conta faz: procurar trabalho (ou oferecer serviços, para quem respondeu isso na página inicial)
  await supabase.rpc("salvar_meus_modos", { p_modos: [intencao === "oferecer_servico" ? "servicos" : "trabalhar"] });
  // o aceite das regras e da política (o "Ao entrar, você aceita…" do botão): o mesmo registro do cadastro
  let { error: erroAceite } = await supabase.rpc("registrar_aceite", { p_versao: VERSAO_TERMOS });
  if (erroAceite) ({ error: erroAceite } = await supabase.rpc("registrar_aceite", { p_versao: VERSAO_TERMOS }));
  // sem o registro, o site pede o aceite no próximo acesso (o mesmo das contas criadas pela equipe)
  if (erroAceite) console.error(`Publike: não deu para registrar o aceite do perfil que nasceu sozinho: ${erroAceite.message}`);
  // como no cadastro: a conta nova vale para a campanha e a equipe recebe o "Novo cadastro"
  await marcarConversao("cadastro");
  after(processarFilas);
}

/** O destino é de quem vai contratar ou tem jornada própria: passa pelo cadastro completo. */
function comCadastro(destino: string) {
  return COM_CADASTRO.some((c) => destino === c || destino.startsWith(`${c}/`) || destino.startsWith(`${c}?`));
}

/**
 * Quem entrou pelo WhatsApp (o código no celular) procurando trabalho e ainda não tem perfil: em vez do cadastro
 * inteiro, uma pergunta só, "Como você se chama?" (/perfil/nome; 03/12/2026, claude/achado-contas-que-se-perdem-no-
 * cadastro.md: em 30 dias, 33 contas pelo WhatsApp digitaram o código e pararam no "completar cadastro").
 */
export async function podeNascerPeloNome(destino: string): Promise<boolean> {
  if (comCadastro(destino)) return false;
  const pote = await cookies();
  if (lerIntencao(pote.get(COOKIE_INTENCAO)?.value) === "contratar_pessoa") return false;
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return Boolean(user && user.app_metadata?.provider === "phone" && user.phone);
}

/**
 * O perfil de quem entrou pelo WhatsApp, com o nome que a pessoa escreveu: pessoa, em Goiânia, com o número do login
 * como WhatsApp (o bairro e o resto ficam para quando fazem falta, como no perfil que nasce pela rede). O aceite das
 * regras é o "Ao entrar, você aceita…" da tela de entrar. Devolve o erro para a tela, ou null.
 */
export async function criarPerfilPeloNome(nomeDigitado: string): Promise<string | null> {
  // só letras, nome e sobrenome, maiúsculas no lugar (sem emoji nem apelido de WhatsApp)
  const lido = nomeDePessoa(nomeDigitado);
  if ("erro" in lido) return lido.erro;
  const nome = lido.nome;
  if (temContato(nome)) return "Escreva só o seu nome, sem número, e-mail ou link.";
  const pote = await cookies();
  const intencao = lerIntencao(pote.get(COOKIE_INTENCAO)?.value);
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return "Sua sessão acabou. Entre de novo.";
  const whatsapp = (user.phone ?? "").replace(/\D/g, "");
  if (user.app_metadata?.provider !== "phone" || whatsapp.length < 12) return "Este atalho é para quem entrou pelo WhatsApp.";
  const { error } = await supabase.rpc("salvar_perfil", {
    p_nome: nome,
    p_tipo: "pessoa",
    p_cidade: "Goiânia",
    p_bairro: null,
    p_sobre: null,
    p_servicos: [],
    p_foto: null,
    p_whatsapp: whatsapp,
    p_email: null,
    p_receber_emails: true,
    p_cnpj: null,
  });
  if (error) {
    console.error(`Publike: o perfil pelo nome não nasceu: ${error.message}`);
    return "Não deu para salvar agora. Tente de novo em instantes.";
  }
  await depoisDoPerfilNovo(supabase, intencao);
  return null;
}
