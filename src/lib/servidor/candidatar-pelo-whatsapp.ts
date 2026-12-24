import "server-only";
import type { ClienteBanco } from "@/lib/supabase/admin";
import { LIMITES_EXTRA, perguntasDoBanco, type Pergunta } from "@/lib/vaga-extra";
import { BOTAO_ENVIAR_CURRICULO, BOTAO_MONTAR_CURRICULO, DOIS_CAMINHOS_DO_CURRICULO } from "@/lib/curriculo-pelo-whatsapp";
import { avisoDoEstagio, compararComEstagio, estagioDoBanco, estudandoDoBanco, hojeEmBrasilia } from "@/lib/estagio";
import { estudosDoBanco } from "@/lib/estudos";
import { curriculoPeloWhatsappLigado } from "./curriculo-pelo-whatsapp";
import { caminhoDeEntrar } from "./entrar-pelo-whatsapp";
import { avisarMetaDaCandidatura } from "./meta-conversoes";

// Candidatar-se pelo WhatsApp (25/11/2026, migração 20270927120000; Marcelo, com o que o mercado já tem: a Gupy faz a
// inscrição em um toque, sem login, com a pré-entrevista na conversa). Depois das vagas da busca vai "Quer se
// candidatar a alguma?", com um botão por vaga (até 3). O toque começa a candidatura: as perguntas da vaga, uma de cada
// vez (sim ou não e as opções curtas em botões; o resto escrito ou falado), o nome (só quando o número não tem conta e
// o nome do WhatsApp não serve) e a curtida, feita no banco pela conta do número, com as regras do site.

export const PAYLOAD_QUERO = /^c:quero:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
/** A resposta em botão da pergunta da vez: sim, não, pular ou a opção (o índice). */
export const PAYLOAD_RESPOSTA = /^c:resp:(sim|nao|pular|\d{1,2})$/;
/** As marcas das mensagens: a resposta escrita seguinte é lida como a resposta da pergunta, ou o nome. */
export const MARCA_DA_PERGUNTA = "Pergunta da empresa";
export const MARCA_DO_NOME = "Para mandar a sua candidatura, qual é o seu nome completo?";
/** O nome depois do "Sim, quero" (o interesse sem currículo): a resposta escrita seguinte também é o nome. */
export const MARCA_DO_NOME_DO_INTERESSE = "Para anotar o seu interesse, qual é o seu nome completo?";

// A vaga que pede currículo, para quem não tem (04/12/2026, claude/plano-tenho-interesse.md; Marcelo: no WhatsApp,
// "Demonstrar interesse" confunde com o interesse no currículo). Antes da candidatura, uma pergunta por vez, sim ou
// não:
// "Você tem currículo?" (pode ser de papel) › "Vamos fazer o seu agora?" › "Quer demonstrar interesse mesmo assim?". O
// interesse só aparece depois de "Não tenho" e "Agora não". A curtida sem currículo vira interesse no banco (migração
// 20271212120000); com o currículo, vira candidatura sozinha.
export const PAYLOAD_CV = /^c:cv:(tem|nao|fazer|agora-nao|interesse|desistir)$/;
export const MARCA_CV_TEM = "Você tem currículo?";
export const MARCA_CV_FAZER = "Vamos fazer o seu agora?";
export const MARCA_CV_INTERESSE = "Quer demonstrar interesse na vaga";
/** O começo da resposta do interesse anotado (a pergunta "Qual o endereço" logo depois responde com a vaga). */
export const MARCA_DO_INTERESSE = "Anotei o seu interesse na vaga";
type JeitoSemCurriculo = "tem" | "interesse";
export const QUER_SE_CANDIDATAR =
  "Quer se candidatar a alguma? Toque na vaga que eu mando a sua candidatura daqui mesmo, sem precisar entrar no site. 😊";

export type Contexto = {
  banco: ClienteBanco;
  chave: string;
  conversa: string;
  numero: string;
  /** o nome do perfil do WhatsApp */
  nomeDoWhatsapp: string | null;
};
export type Resposta = {
  texto: string;
  botoes?: { id: string; titulo: string }[];
  botao?: { titulo: string; caminho: string } | null;
};

type Conta = { existe: boolean; tipo?: string | null; nome?: string | null; tem_curriculo?: boolean };
type Estado = { anuncio_id: string; vez: number; respostas: Record<string, string>; perguntas: unknown; titulo: string; conta: Conta };

const cortar = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

/** O botão de cada vaga (até 3), com o título curto e sem repetir. */
export function botoesDasVagas(vagas: { id: string; titulo: string }[]) {
  const usados = new Set<string>();
  return vagas.slice(0, 3).map((v, i) => {
    let titulo = cortar(v.titulo.replace(/\s+/g, " ").trim() || `Vaga ${i + 1}`, 20);
    if (usados.has(titulo)) titulo = cortar(`${i + 1}. ${titulo}`, 20);
    usados.add(titulo);
    return { id: `c:quero:${v.id}`, titulo };
  });
}

/** A mensagem depois das vagas da busca. null: nenhuma vaga para tocar. */
export function mensagemParaCandidatar(vagas: { id: string; titulo: string }[]): Resposta | null {
  const botoes = botoesDasVagas(vagas);
  if (!botoes.length) return null;
  const outras = vagas.length > botoes.length ? " Para as outras, toque no link de cada uma." : "";
  return { texto: `${QUER_SE_CANDIDATAR}${outras}`, botoes };
}

/** O nome do WhatsApp serve como o nome da pessoa? ("Maria Souza" sim; "🌸Ju🌸", "Loja do Zé", "." não) */
export function nomeServe(nome: string | null | undefined) {
  const n = (nome ?? "").replace(/\s+/g, " ").trim();
  return (
    /^[\p{L}][\p{L}'. -]{1,58}[\p{L}.]$/u.test(n) &&
    !/\b(loja|empresa|ltda|me|eireli|com[eé]rcio|vagas?|rh|recrutamento|consultoria|oficial)\b/i.test(n)
  );
}
const nomeLimpo = (nome: string) =>
  nome
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (_, s: string, l: string) => s + l.toUpperCase())
    .replace(/\s(D[aeo]s?|E)\s/g, (x) => x.toLowerCase());

/** A pergunta da vez, com os botões que cabem. */
export function textoDaPergunta(perguntas: Pergunta[], vez: number, antes = ""): Resposta {
  const p = perguntas[vez];
  const cabeca = `${antes}📝 *${MARCA_DA_PERGUNTA}* (${vez + 1} de ${perguntas.length}): ${p.nome}`;
  const pular = p.obrigatoria ? "" : " Se preferir não responder, escreva *pular*.";
  if (p.tipo === "sim_nao")
    return {
      texto: cabeca,
      botoes: [
        { id: "c:resp:sim", titulo: "Sim" },
        { id: "c:resp:nao", titulo: "Não" },
        ...(p.obrigatoria ? [] : [{ id: "c:resp:pular", titulo: "Pular" }]),
      ],
    };
  if (p.tipo === "opcoes") {
    const cabem = p.opcoes.length <= (p.obrigatoria ? 3 : 2) && p.opcoes.every((o) => o.length <= 20);
    if (cabem)
      return {
        texto: cabeca,
        botoes: [
          ...p.opcoes.map((o, i) => ({ id: `c:resp:${i}`, titulo: o })),
          ...(p.obrigatoria ? [] : [{ id: "c:resp:pular", titulo: "Pular" }]),
        ],
      };
    return {
      texto: `${cabeca}\n\n${p.opcoes.map((o, i) => `*${i + 1}.* ${o}`).join("\n")}\n\nResponda com o número da opção.${pular}`,
    };
  }
  if (p.tipo === "numero") return { texto: `${cabeca}\n\nResponda com um número.${pular}` };
  return { texto: `${cabeca}\n\nPode escrever ou mandar áudio.${pular}` };
}

const simples = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * O valor da resposta, pela pergunta: "sim"/"nao", a opção, o número ou o texto. "" é o pulo (só na opcional); null:
 * não deu para entender.
 */
export function valorDaResposta(p: Pergunta, payload: string | null, texto: string): string | null {
  const botao = payload ? PAYLOAD_RESPOSTA.exec(payload)?.[1] : null;
  const t = simples(texto);
  if (botao === "pular" || (!botao && /^(pular|pula|prefiro nao responder|nao quero responder)$/.test(t)))
    return p.obrigatoria ? null : "";
  if (p.tipo === "sim_nao") {
    if (botao === "sim" || /^(sim|s|tenho|posso|claro|com certeza|sim tenho|sim posso)\b/.test(t)) return "sim";
    if (botao === "nao" || /^(nao|n|nao tenho|nao posso)\b/.test(t)) return "nao";
    return null;
  }
  if (p.tipo === "opcoes") {
    const i = botao && /^\d+$/.test(botao) ? Number(botao) : /^\d{1,2}$/.test(t) ? Number(t) - 1 : -1;
    if (i >= 0 && i < p.opcoes.length) return p.opcoes[i];
    return p.opcoes.find((o) => simples(o) === t) ?? p.opcoes.find((o) => t.length >= 3 && simples(o).includes(t)) ?? null;
  }
  if (p.tipo === "numero") {
    const n = /(\d+(?:[.,]\d+)?)/.exec(texto)?.[1];
    if (n) return String(Number(n.replace(",", ".")));
    if (/^(nenhum|nenhuma|zero)\b/.test(t)) return "0";
    return null;
  }
  const livre = texto.replace(/\s+/g, " ").trim().slice(0, LIMITES_EXTRA.resposta);
  return livre.length >= 1 ? livre : null;
}

function estadoDe(data: unknown): Estado | null {
  if (!data || typeof data !== "object") return null;
  const e = data as Estado;
  return e.anuncio_id ? { ...e, respostas: e.respostas ?? {}, conta: e.conta ?? { existe: false } } : null;
}

/**
 * O próximo passo: a pergunta da vez, a pergunta do currículo (a vaga pede e a pessoa não tem), o nome ou a
 * candidatura. `jeito`: o que a pessoa respondeu na pergunta do currículo.
 */
async function proximoPasso(
  ctx: Contexto,
  e: Estado,
  antes = "",
  jeito: JeitoSemCurriculo | null = null,
): Promise<Resposta> {
  const perguntas = perguntasDoBanco(e.perguntas);
  if (e.vez < perguntas.length) return textoDaPergunta(perguntas, e.vez, antes);
  // a conta de quem contrata não se candidata (o banco responde): sem a pergunta
  const pessoa = !e.conta.existe || !e.conta.tipo || e.conta.tipo === "pessoa";
  if (!jeito && pessoa && !e.conta.tem_curriculo && (await vagaPedeCurriculo(ctx, e.anuncio_id)))
    return perguntaDoCurriculo(antes);
  // o nome só importa sem a conta (ou sem o perfil): o do WhatsApp, se serve; senão, a pergunta
  const precisaNome = !e.conta.existe || !e.conta.tipo;
  const nome = precisaNome && nomeServe(ctx.nomeDoWhatsapp) ? nomeLimpo(ctx.nomeDoWhatsapp!) : null;
  if (precisaNome && !nome)
    return { texto: `${antes}${jeito === "interesse" ? MARCA_DO_NOME_DO_INTERESSE : MARCA_DO_NOME} _Ex.: Maria da Silva._` };
  return candidatar(ctx, nome, jeito);
}

/** A primeira pergunta: tem currículo? (pode ser de papel) */
export function perguntaDoCurriculo(antes = ""): Resposta {
  return {
    texto: `${antes}📄 *Esta vaga pede currículo.* ${MARCA_CV_TEM} Pode ser de papel: você manda a foto.`,
    botoes: [
      { id: "c:cv:tem", titulo: "Tenho currículo" },
      { id: "c:cv:nao", titulo: "Não tenho" },
    ],
  };
}

/** "Não tenho": sem currículo, não dá para se candidatar; fazer agora? */
export function perguntaDeFazer(titulo: string, comBotoes: boolean): Resposta {
  return {
    texto: `Sem currículo, não dá para se candidatar a *${titulo}*. ${MARCA_CV_FAZER} Leva uns 3 minutos${comBotoes ? ", aqui mesmo, por áudio" : ", pelo celular"}. Ele vale para as próximas vagas.`,
    botoes: [
      // com o currículo pelo WhatsApp ligado, o "Fazer" começa a conversa do currículo (o mesmo botão de sempre)
      { id: comBotoes ? BOTAO_MONTAR_CURRICULO.id : "c:cv:fazer", titulo: "Fazer meu currículo" },
      { id: "c:cv:agora-nao", titulo: "Agora não" },
    ],
  };
}

/** "Agora não": o interesse, dito com todas as letras que ainda não é candidatura. */
export function perguntaDoInteresse(titulo: string): Resposta {
  return {
    texto: `Tudo bem. ${MARCA_CV_INTERESSE} de *${titulo}* mesmo assim? Ainda não é candidatura: falta o currículo. A empresa vê que você tem interesse e pode te chamar, se quiser.`,
    botoes: [
      { id: "c:cv:interesse", titulo: "Sim, quero" },
      { id: "c:cv:desistir", titulo: "Não" },
    ],
  };
}

const SIM = /^(sim|s|tenho|tenho sim|quero|quero sim|pode ser|pode|claro|ok|vamos|bora)\b/;
const NAO = /^(nao|n|nao tenho|agora nao|nao quero|depois)\b/;

/**
 * A resposta às perguntas do currículo: o botão ou o sim e o não escritos logo depois da pergunta. null: não é delas.
 */
async function respostaDoCurriculo(
  ctx: Contexto,
  m: { payload: string | null; escrito: string; minhaUltima: string },
): Promise<Resposta | null> {
  let passo = m.payload ? (PAYLOAD_CV.exec(m.payload)?.[1] ?? null) : null;
  if (!passo && !m.payload && m.escrito) {
    const t = simples(m.escrito);
    const sim = SIM.test(t) && !NAO.test(t);
    const nao = NAO.test(t);
    if (m.minhaUltima.includes(MARCA_CV_TEM)) passo = sim ? "tem" : nao ? "nao" : null;
    else if (m.minhaUltima.includes(MARCA_CV_FAZER)) passo = sim ? "fazer" : nao ? "agora-nao" : null;
    else if (m.minhaUltima.includes(MARCA_CV_INTERESSE)) passo = sim ? "interesse" : nao ? "desistir" : null;
  }
  if (!passo) return null;
  if (passo === "desistir") {
    await ctx.banco.rpc("servidor_whatsapp_candidatura_cancelar", { p_chave: ctx.chave, p_conversa: ctx.conversa });
    return {
      texto: "Tudo bem. Quando tiver o currículo, é só me chamar. Para ver outras vagas, escreva *mais vagas*. 😊",
    };
  }
  const { data, error } = await ctx.banco.rpc("servidor_whatsapp_candidatura_da_vez", {
    p_chave: ctx.chave,
    p_conversa: ctx.conversa,
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: a candidatura da vez não foi lida:", error.message);
    return null;
  }
  const e = estadoDe(data);
  if (!e)
    return { texto: "Essa candidatura não está mais aberta aqui. 😕 Para ver outras vagas, escreva *mais vagas*." };
  const titulo = e.titulo || "essa vaga";
  if (passo === "tem") return proximoPasso(ctx, e, "", "tem");
  if (passo === "interesse") return proximoPasso(ctx, e, "", "interesse");
  if (passo === "agora-nao") return perguntaDoInteresse(titulo);
  if (passo === "nao")
    return perguntaDeFazer(titulo, await curriculoPeloWhatsappLigado(ctx.banco, ctx.chave, ctx.numero));
  // "fazer" sem o currículo pelo WhatsApp (ou o "sim" escrito): o currículo no site, que volta para a vaga
  const destino = `/perfil/curriculo?next=${encodeURIComponent(`/anuncio/${e.anuncio_id}`)}`;
  if (await curriculoPeloWhatsappLigado(ctx.banco, ctx.chave, ctx.numero))
    return {
      texto: "Combinado! Toque em *Fazer meu currículo*, logo acima, que a gente faz junto, aqui mesmo, por áudio.",
      botoes: [{ id: BOTAO_MONTAR_CURRICULO.id, titulo: "Fazer meu currículo" }],
    };
  return {
    texto: "Combinado! Toque em *Fazer meu currículo* e faça pelo celular, em poucos minutos. Depois, volte à vaga e toque em *Quero esta vaga*.",
    botao: {
      titulo: "Fazer meu currículo",
      caminho: (await caminhoDeEntrar(ctx.numero, destino).catch(() => null)) ?? destino,
    },
  };
}

/**
 * O caminho para outras vagas, sem perguntar de novo a função e o bairro, que a conversa já tem (14/12/2026; a
 * enfermeira tocou numa vaga preenchida e ouviu "Me conta o que você faz e o bairro onde mora" um minuto depois de
 * dizer).
 */
export const OUTRAS_VAGAS = "Toque em outra vaga da lista ou escreva *mais vagas* que eu procuro outras.";

/** A mensagem do erro da candidatura (e da vaga que não dá para candidatar daqui). */
function respostaDoErro(erro: string | undefined, titulo: string | undefined, anuncioId: string | null, mensagem?: string): Resposta {
  const vaga = titulo ? `*${titulo}*` : "essa vaga";
  const verAVaga = anuncioId ? { titulo: "Ver a vaga", caminho: `/anuncio/${anuncioId}` } : null;
  switch (erro) {
    case "ja":
      return { texto: `Você já se candidatou a ${vaga}. ✅ Se a empresa aceitar, eu te aviso aqui.` };
    case "nao_achou":
      return { texto: `Essa vaga saiu do ar. 😕 ${OUTRAS_VAGAS}` };
    case "preenchida":
      return { texto: `A vaga de ${vaga} já foi preenchida. 😕 ${OUTRAS_VAGAS}` };
    case "site":
      return { texto: `A vaga de ${vaga} recebe os candidatos no site da empresa ou por e-mail. Toque em *Ver a vaga*: lá tem o caminho certo.`, botao: verAVaga };
    // a vaga vista no Instagram (migração 20280204130000): pelo WhatsApp da empresa, com o currículo junto pela vaga
    case "vista":
      return {
        texto: `A vaga de ${vaga} é de uma empresa que divulgou no Instagram: você fala direto com ela, no WhatsApp dela. Toque em *Ver a vaga* e depois em *Chamar a empresa no WhatsApp*. A mensagem já vai pronta, e dá para mandar o seu currículo junto.`,
        botao: verAVaga,
      };
    case "propria":
      return { texto: "Essa vaga é sua. 😊 Para ver quem se candidatou, entre no Publike." };
    case "tipo":
      return {
        texto: "Este WhatsApp está numa conta de quem contrata no Publike, e ela não se candidata a vagas. Para se candidatar, use o site com a sua conta pessoal.",
        botao: verAVaga,
      };
    case "suspensa":
      return { texto: "Não consegui mandar a sua candidatura. Para falar com a equipe, escreva *equipe*." };
    case "bloqueado":
    case "limite":
      return { texto: mensagem || "Não consegui mandar a sua candidatura agora. 😕", botao: null };
    case "estagio":
      return {
        texto: `A vaga de ${vaga} é de estágio, e pela Lei do Estágio só quem está estudando pode ser estagiário. O seu currículo não diz que você estuda agora. Se você voltou a estudar, toque em *Ver a vaga* e diga lá.`,
        botao: verAVaga,
      };
    case "preenchida_agora":
      return { texto: `A vaga de ${vaga} acabou de ser preenchida. 😕 ${OUTRAS_VAGAS}` };
    default:
      return {
        texto: `Não consegui mandar a sua candidatura agora. 😕 Toque em *Ver a vaga* para se candidatar pelo site.`,
        botao: verAVaga,
      };
  }
}

/** A vaga pede o currículo (o "Pedir currículo" de quem publicou)? Na dúvida, não. */
async function vagaPedeCurriculo(ctx: Contexto, anuncio: string | undefined) {
  if (!anuncio) return false;
  try {
    const { data } = await ctx.banco.from("anuncios").select("pede_curriculo").eq("id", anuncio).maybeSingle();
    return data?.pede_curriculo === true;
  } catch {
    return false;
  }
}

/** O pedido do currículo depois da candidatura: mandar o pronto aqui mesmo, ou fazer junto por áudio. Com os botões
 * (27/11/2026; Marcelo: "o ideal é ter dois botões"), o texto só explica; sem eles (a mensagem que já leva o botão do
 * site), diz o que escrever. */
export function pedidoDoCurriculo(pede: boolean, comBotoes: boolean) {
  const abertura = pede
    ? "📄 *Esta vaga pede o currículo.*"
    : "📄 *A empresa escolhe pelo currículo:* sem ele, ela vê só o seu nome.";
  return comBotoes
    ? `${abertura.replace("📄 ", "")} Ele vai junto com a sua candidatura.\n\n${DOIS_CAMINHOS_DO_CURRICULO}`
    : `${abertura} Já tem o seu pronto? Mande aqui o PDF ou uma foto de cada página, que ele vai junto com a sua candidatura. Não tem? Escreva *currículo* que a gente faz junto, aqui mesmo, por áudio.`;
}

/**
 * A candidatura que espera o currículo (a vaga pede, e a pessoa não tem): "Anotei", e não "Mandei", e o que acontece sem
 * ele (03/12/2026; Marcelo: "o candidato fica bem ciente de que a candidatura dele não será válida sem o currículo?". Em
 * 30 dias, 172 candidaturas a vagas que pedem currículo foram aceitas e esperavam o currículo; nenhuma pessoa mandou. A
 * mensagem dizia "Pronto! ✅ Mandei a sua candidatura" e "Eu te aviso quando a empresa responder").
 */
export function candidaturaSemCurriculo(titulo: string, comBotoes: boolean) {
  return interesseSemCurriculo(titulo, comBotoes);
}

/**
 * O interesse anotado (04/12/2026, claude/plano-tenho-interesse.md): ainda não é candidatura, a empresa pode chamar, e
 * com o currículo vira candidatura na hora.
 */
export function interesseSemCurriculo(titulo: string, comBotoes: boolean) {
  const como = comBotoes
    ? DOIS_CAMINHOS_DO_CURRICULO
    : "Já tem o seu pronto? Mande aqui o PDF ou uma foto de cada página. Não tem? Escreva *currículo* que a gente faz junto, aqui mesmo, por áudio, em poucos minutos.";
  return [
    `Pronto! ✅ ${MARCA_DO_INTERESSE} de ${titulo}. *Ainda não é candidatura*: falta o currículo. A empresa vê o seu interesse e pode te chamar, se quiser. Mandando o currículo, vira candidatura na hora.`,
    como,
    "Se a empresa te chamar ou quando virar candidatura, eu te aviso aqui no WhatsApp (para parar os avisos, é só escrever *PARAR*).",
  ].join("\n\n");
}

/** O lembrete do golpe na candidatura: a empresa pode chamar, e o Publike nunca cobra. */
export const SEGURANCA_DA_CANDIDATURA =
  "🔒 O Publike nunca cobra nada. Se alguém pedir dinheiro em nome da vaga, não pague e escreva *denunciar* aqui.";

/**
 * A pergunta do período depois da candidatura à vaga de estágio (02/12/2026; claude/plano-estagio-por-periodo.md):
 * quem tem currículo sem o período (ou só com o estudo pela metade, "Superior incompleto") fica sabendo que dizer põe a
 * candidatura na frente, com o botão para a vaga, onde a pergunta está. null: não é estágio, sem currículo, ou o
 * currículo já diz (combinando ou não: a empresa decide).
 */
export function perguntaDoEstagio(estagio: unknown, estudo: unknown, hoje: string) {
  const r = estagioDoBanco(estagio);
  if (!r || !estudo || typeof estudo !== "object" || Array.isArray(estudo)) return null;
  const e = estudo as Record<string, unknown>;
  const cv = {
    escolaridade: typeof e.escolaridade === "string" ? e.escolaridade : null,
    curso: typeof e.curso === "string" ? e.curso : null,
    estudos: estudosDoBanco(e.estudos),
    estudando: estudandoDoBanco(e.estudando),
  };
  const aviso = avisoDoEstagio(compararComEstagio(r, cv, hoje), r);
  if (aviso?.modo !== "pergunta") return null;
  return {
    texto: `🎓 *${aviso.titulo}* ${aviso.texto.replace(/^A vaga é/, "Essa vaga é")} Toque em *${aviso.botao}*.`,
    botao: aviso.botao,
  };
}

/** Os dois botões do pedido: fazer (o mesmo começo do currículo conversando) ou mandar o pronto. */
export const BOTOES_DO_CURRICULO = [
  { id: BOTAO_MONTAR_CURRICULO.id, titulo: "Fazer meu currículo" },
  BOTAO_ENVIAR_CURRICULO,
];

/** A curtida, no banco, pela conta do número (ou a nova); a resposta do fim. */
async function candidatar(
  ctx: Contexto,
  nome: string | null,
  jeito: JeitoSemCurriculo | null = null,
): Promise<Resposta> {
  const { data, error } = await ctx.banco.rpc("servidor_whatsapp_candidatar", {
    p_chave: ctx.chave,
    p_conversa: ctx.conversa,
    p_nome: nome,
  });
  if (error) {
    console.error("Publike: a candidatura pelo WhatsApp não saiu:", error.message);
    return respostaDoErro("falhou", undefined, null);
  }
  const r = (data ?? {}) as {
    ok?: boolean;
    erro?: string;
    mensagem?: string;
    status?: string;
    titulo?: string;
    anuncio_id?: string;
    conta_nova?: boolean;
    tem_curriculo?: boolean;
    /** a vaga de estágio (migração 20271120120000): o requisito e o estudo do currículo */
    estagio?: unknown;
    estudo?: unknown;
  };
  if (!r.ok) {
    if (r.erro === "falta_nome") return { texto: `${MARCA_DO_NOME} _Ex.: Maria da Silva._` };
    if (r.erro === "falhou" || r.erro === "perguntas" || r.erro === "sem_candidatura")
      console.error("Publike: a candidatura pelo WhatsApp foi recusada:", r.erro, r.mensagem);
    const dica = r.erro === "preenchida" ? "preenchida_agora" : r.erro === "contato_no_texto" ? "falhou" : r.erro;
    return respostaDoErro(dica, r.titulo, r.anuncio_id ?? null, r.mensagem);
  }
  // quem chegou pelo anúncio de clique para o WhatsApp: a candidatura volta para a Meta (migração 20271116120000)
  if (r.anuncio_id) await avisarMetaDaCandidatura(r.anuncio_id, null, ctx.conversa).catch(() => undefined);
  const titulo = r.titulo ? `*${r.titulo}*` : "a vaga";
  const avisos = "Eu te aviso aqui no WhatsApp quando a empresa responder (para parar os avisos, é só escrever *PARAR*).";
  // a hora em que a empresa pode chamar: o lembrete do golpe e o caminho da denúncia (29/11/2026, migração
  // 20271102120000)
  const seguranca = SEGURANCA_DA_CANDIDATURA;
  // sem currículo: o pedido claro (a vaga que pede diz que pede), com os dois caminhos, mandar o pronto ou fazer junto
  // (27/11/2026; Marcelo: "deixar claro que a vaga exige o currículo, já pedindo que envie... ou a gente faz junto")
  const semCurriculo = !r.tem_curriculo;
  const pede = semCurriculo && (await vagaPedeCurriculo(ctx, r.anuncio_id));
  // os botões só com o currículo pelo WhatsApp ligado (o "Fazer" e o "Enviar" acontecem na conversa)
  const comBotoes = semCurriculo && (await curriculoPeloWhatsappLigado(ctx.banco, ctx.chave, ctx.numero));
  if (r.status === "match") {
    // contato direto: a empresa já recebeu o contato; o dela fica no Publike (o link entra com um toque)
    const destino = `/anuncio/${r.anuncio_id}`;
    const caminho = (await caminhoDeEntrar(ctx.numero, destino).catch(() => null)) ?? destino;
    return {
      texto: `Pronto! ✅ Você se candidatou a ${titulo}. Essa vaga é de contato direto: a empresa já recebeu o seu WhatsApp e pode te chamar. Toque em *Ver o contato* para falar com ela também.\n\n${seguranca}${semCurriculo ? `\n\n${pedidoDoCurriculo(pede, false)}` : ""}`,
      botao: { titulo: "Ver o contato", caminho },
    };
  }
  // a vaga de estágio e o currículo sem o período: a pergunta, com o botão para a vaga (que entra com um toque)
  const estudo = semCurriculo ? null : perguntaDoEstagio(r.estagio, r.estudo, hojeEmBrasilia(Date.now()));
  const destinoDoEstudo = `/anuncio/${r.anuncio_id}`;
  const botaoDoEstudo = estudo
    ? {
        titulo: estudo.botao,
        caminho: (await caminhoDeEntrar(ctx.numero, destinoDoEstudo).catch(() => null)) ?? destinoDoEstudo,
      }
    : null;
  if (r.status === "reserva") {
    // a vaga sempre aberta (migração 20271017120000): a pessoa entra no banco de reserva; quando a empresa abrir a
    // vaga, o Publike pergunta se ainda tem interesse
    return {
      texto: `Pronto! ✅ Você entrou no *banco de reserva* de ${titulo}. Essa vaga fica sempre aberta: quando a empresa precisar contratar, o Publike te avisa e pergunta se você ainda tem interesse.${semCurriculo ? `\n\n${pedidoDoCurriculo(pede, comBotoes)}` : ""}${estudo ? `\n\n${estudo.texto}` : ""}`,
      ...(comBotoes ? { botoes: BOTOES_DO_CURRICULO } : {}),
      ...(botaoDoEstudo ? { botao: botaoDoEstudo } : {}),
    };
  }
  // a vaga que pede currículo, sem currículo: o banco anotou o interesse (migração 20271212120000); com o currículo,
  // vira candidatura sozinha. "Tenho currículo": manda agora; "Sim, quero": o interesse, com os dois caminhos
  if (pede && jeito === "tem") {
    const aqui = await curriculoPeloWhatsappLigado(ctx.banco, ctx.chave, ctx.numero);
    const destino = `/perfil/curriculo?next=${encodeURIComponent(`/anuncio/${r.anuncio_id}`)}`;
    return {
      texto: `Ótimo! ${MARCA_DO_INTERESSE} de ${titulo}. 📄 ${aqui ? "Mande aqui agora o PDF do currículo ou uma foto de cada página." : "Toque em *Enviar meu currículo* e mande o PDF ou uma foto pelo celular."} Assim que ele chegar, vira candidatura e vai para a empresa.\n\n${seguranca}`,
      ...(aqui
        ? {}
        : {
            botao: {
              titulo: "Enviar meu currículo",
              caminho: (await caminhoDeEntrar(ctx.numero, destino).catch(() => null)) ?? destino,
            },
          }),
    };
  }
  if (pede && jeito === "interesse")
    return {
      texto: `${interesseSemCurriculo(titulo, comBotoes)}\n\n${seguranca}`,
      ...(comBotoes ? { botoes: BOTOES_DO_CURRICULO } : {}),
    };
  // (sem a pergunta, como a candidatura que começou antes desta versão: a curtida também virou interesse)
  if (pede)
    return {
      texto: `${candidaturaSemCurriculo(titulo, comBotoes)}\n\n${seguranca}${estudo ? `\n\n${estudo.texto}` : ""}`,
      ...(comBotoes ? { botoes: BOTOES_DO_CURRICULO } : {}),
      ...(botaoDoEstudo ? { botao: botaoDoEstudo } : {}),
    };
  // com currículo e trabalhos sem o "o que você fazia": a empresa compara os candidatos pelo currículo, com o botão que
  // entra direto nele (o currículo que se destaca, 09/12/2026; migração 20271229120000). O botão do estudo vem antes.
  const contar = !semCurriculo && !botaoDoEstudo ? await paraContar(ctx) : null;
  return {
    texto: `Pronto! ✅ Mandei a sua candidatura para ${titulo}. ${avisos}\n\n${seguranca}${semCurriculo ? `\n\n${pedidoDoCurriculo(pede, comBotoes)}` : ""}${estudo ? `\n\n${estudo.texto}` : ""}${contar ? `\n\n${contar.texto}` : ""}`,
    ...(comBotoes ? { botoes: BOTOES_DO_CURRICULO } : {}),
    ...(botaoDoEstudo ? { botao: botaoDoEstudo } : contar ? { botao: contar.botao } : {}),
  };
}

/** O botão do aviso dos trabalhos sem o "o que você fazia" (entra direto no currículo, na parte das experiências). */
export const BOTAO_CONTAR_NO_CURRICULO = "Contar no currículo";

/**
 * O aviso dos trabalhos sem o "o que você fazia", para quem se candidatou com currículo: "A empresa escolhe pelo
 * currículo..." com o cargo (um) ou quantos (mais), e o botão. null: nenhum, sem a migração ou sem o link de entrar.
 */
export function textoDoQueFazia(n: number, cargo: string | null) {
  const qual = n === 1 && cargo ? `como *${cargo}*` : `em ${n} trabalhos`;
  return `💡 *A empresa escolhe pelo currículo:* quem mostra que já fez o trabalho aparece primeiro. O seu conta pouco do que você fazia ${qual}. Toque em *${BOTAO_CONTAR_NO_CURRICULO}*: as ideias da função estão lá, é só tocar.`;
}

async function paraContar(ctx: Contexto) {
  const { data, error } = await ctx.banco.rpc("servidor_curriculo_para_contar", { p_chave: ctx.chave, p_numero: ctx.numero });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: os trabalhos para contar não vieram:", error.message);
    return null;
  }
  const v = (data ?? null) as { para_contar?: number; cargo?: string | null } | null;
  const n = Number(v?.para_contar ?? 0);
  if (!n) return null;
  const destino = "/perfil/curriculo?ir=experiencias";
  const caminho = (await caminhoDeEntrar(ctx.numero, destino).catch(() => null)) ?? destino;
  return { texto: textoDoQueFazia(n, v?.cargo?.trim() || null), botao: { titulo: BOTAO_CONTAR_NO_CURRICULO, caminho } };
}

/**
 * O toque em "Quer se candidatar?": começa a candidatura. null: o recurso desligado ou sem a migração (o atendimento
 * segue como antes).
 */
export async function comecarCandidatura(ctx: Contexto, anuncioId: string): Promise<Resposta | null> {
  const { data, error } = await ctx.banco.rpc("servidor_whatsapp_vaga_para_candidatar", {
    p_chave: ctx.chave,
    p_conversa: ctx.conversa,
    p_anuncio: anuncioId,
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: a candidatura pelo WhatsApp não começou:", error.message);
    return null;
  }
  const r = (data ?? {}) as { ligado?: boolean; ok?: boolean; erro?: string; titulo?: string } & Partial<Estado>;
  if (!r.ligado) return null;
  if (!r.ok) return respostaDoErro(r.erro, r.titulo, anuncioId);
  const perguntas = perguntasDoBanco(r.perguntas);
  const antes = perguntas.length
    ? `Ótimo! Para se candidatar a *${r.titulo}*, a empresa quer saber ${perguntas.length === 1 ? "uma coisa" : `${perguntas.length} coisas`}.\n\n`
    : "";
  return proximoPasso(
    ctx,
    { anuncio_id: anuncioId, vez: 0, respostas: {}, perguntas: r.perguntas, titulo: r.titulo ?? "", conta: r.conta ?? { existe: false } },
    antes,
  );
}

/**
 * A resposta dentro da candidatura: o botão da pergunta, a resposta escrita (ou falada) depois da pergunta e o nome.
 * null: não é da candidatura (o atendimento segue).
 */
export async function respostaNaCandidatura(
  ctx: Contexto,
  m: { payload: string | null; texto: string; minhaUltima: string },
): Promise<Resposta | null> {
  const botao = m.payload && PAYLOAD_RESPOSTA.test(m.payload) ? m.payload : null;
  // o áudio chega transcrito, com o "🎤" na frente
  const escrito = m.texto.replace(/^\s*🎤\s*/u, "").replace(/\s+/g, " ").trim();
  // as perguntas do currículo (a vaga pede e a pessoa não tem)
  const doCurriculo = await respostaDoCurriculo(ctx, { payload: m.payload, escrito, minhaUltima: m.minhaUltima });
  if (doCurriculo) return doCurriculo;
  const respondeuAPergunta = Boolean(botao) || (!m.payload && Boolean(escrito) && m.minhaUltima.includes(MARCA_DA_PERGUNTA));
  const doInteresse = m.minhaUltima.includes(MARCA_DO_NOME_DO_INTERESSE);
  const respondeuONome =
    !m.payload && Boolean(escrito) && (m.minhaUltima.includes(MARCA_DO_NOME) || doInteresse);
  if (!respondeuAPergunta && !respondeuONome) return null;
  // a pergunta para o Publike, no meio: segue o atendimento (a candidatura continua esperando)
  if (!botao && escrito.includes("?")) return null;
  if (!botao && /^(cancelar|cancela|desisto|desistir|nao quero mais)$/.test(simples(escrito))) {
    await ctx.banco.rpc("servidor_whatsapp_candidatura_cancelar", { p_chave: ctx.chave, p_conversa: ctx.conversa });
    return { texto: "Tudo bem, cancelei essa candidatura. Quando quiser ver outras vagas, escreva *mais vagas*. 😊" };
  }
  const { data, error } = await ctx.banco.rpc("servidor_whatsapp_candidatura_da_vez", {
    p_chave: ctx.chave,
    p_conversa: ctx.conversa,
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: a candidatura da vez não foi lida:", error.message);
    return null;
  }
  const e = estadoDe(data);
  if (!e) return null;
  if (respondeuONome) {
    const marca = doInteresse ? MARCA_DO_NOME_DO_INTERESSE : MARCA_DO_NOME;
    if (!nomeServe(escrito)) return { texto: `Me diga só o seu nome completo, por favor. ${marca} _Ex.: Maria da Silva._` };
    // o nome depois da pergunta do currículo: o "Sim, quero" pergunta com a marca do interesse; o "Tenho currículo",
    // com a de sempre (na vaga que não pede currículo, o jeito não muda nada)
    return candidatar(ctx, nomeLimpo(escrito), doInteresse ? "interesse" : "tem");
  }
  const perguntas = perguntasDoBanco(e.perguntas);
  const p = perguntas[e.vez];
  if (!p) return proximoPasso(ctx, e);
  const valor = valorDaResposta(p, botao, escrito);
  if (valor === null)
    return textoDaPergunta(perguntas, e.vez, "Não entendi a resposta. 😅 Se quiser desistir da candidatura, escreva *cancelar*.\n\n");
  const { data: depois, error: erroResp } = await ctx.banco.rpc("servidor_whatsapp_candidatura_responder", {
    p_chave: ctx.chave,
    p_conversa: ctx.conversa,
    p_pergunta: p.id,
    p_valor: valor,
  });
  if (erroResp) {
    console.error("Publike: a resposta da candidatura não foi guardada:", erroResp.message);
    return respostaDoErro("falhou", e.titulo, e.anuncio_id);
  }
  const e2 = estadoDe(depois);
  return e2 ? proximoPasso(ctx, e2) : null;
}
