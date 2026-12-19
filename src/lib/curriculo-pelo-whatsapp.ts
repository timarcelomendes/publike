import { AVISO_DA_IA_MONTAR } from "@/lib/aceite-da-ia";
import { nomeDisponibilidade, nomeEscolaridade } from "@/lib/constantes";
import { textoDoEstudando, type Estudando } from "@/lib/estagio";

// O currículo pelo WhatsApp (22/11/2026; claude/plano-curriculo-otimizado.md, fase 1; migração 20270902120000): os
// textos da conversa, os passos e a prévia. Sem nada do servidor (os testes e o admin usam). A IA e o envio ficam em
// src/lib/servidor/curriculo-pelo-whatsapp.ts.
//
// A conversa tem 3 passos e a prévia. O passo de agora sai da última mensagem do Publike (a marca no começo dela),
// como as 3 perguntas da vaga: nada a guardar fora da conversa.
//   1. o que a pessoa procura e onde já trabalhou (vale bico, diária, por conta própria, ajudar a família);
//   2. as perguntas que um recrutador faria sobre o que ela contou (a IA escreve; sem a IA, as de sempre);
//   3. estudo, cursos, carteira de motorista e horário (as de sempre);
//   e a prévia, com o botão "Conferir e salvar", que abre o formulário do site já preenchido.

export const MARCAS_DO_CURRICULO = {
  passo1: "📝 *Currículo 1 de 3:*",
  /** as 3 perguntas do passo 2 antes de 22/11/2026, numa mensagem só (as conversas que já estavam nele) */
  passo2: "📝 *Currículo 2 de 3:*",
  pergunta1: "📝 *Currículo 2 de 3 · pergunta 1 de 3:*",
  pergunta2: "📝 *Currículo 2 de 3 · pergunta 2 de 3:*",
  pergunta3: "📝 *Currículo 2 de 3 · pergunta 3 de 3:*",
  passo3: "📝 *Currículo 3 de 3:*",
  previa: "📝 *Seu currículo ficou assim:*",
  falha: "📝 *Não consegui terminar o currículo agora.*",
  /** depois do cartão ou do PDF: vale como a prévia (corrigir ainda refaz) */
  arquivos: "📎 *Seu currículo",
} as const;
export type PassoDoCurriculo = keyof typeof MARCAS_DO_CURRICULO;

/** O botão que começa (o nome vai até 20 letras). */
export const BOTAO_MONTAR_CURRICULO = { id: "a:cv-montar", titulo: "Montar meu currículo" } as const;
/**
 * Os dois caminhos, um por linha, com o nome de cada botão (10/12/2026; Marcelo sugeriu "Fazer meu currículo (escrevendo
 * ou falando)" e "Enviar meu currículo (PDF, foto)" nos botões, que só levam 20 letras: a explicação vai no texto).
 */
export const DOIS_CAMINHOS_DO_CURRICULO =
  "📄 *Fazer meu currículo*: a gente monta junto, aqui mesmo, escrevendo ou falando por áudio.\n📎 *Enviar meu currículo*: mande o PDF ou uma foto do que você já tem.";
/** Quem já tem o currículo pronto: o Publike pede o PDF ou a foto aqui mesmo (27/11/2026, depois da candidatura). */
export const BOTAO_ENVIAR_CURRICULO = { id: "a:cv-enviar", titulo: "Enviar meu currículo" } as const;
/** O id dos botões das opções de uma pergunta ("a:cv-op:1"): a resposta é o nome do botão. */
export const OPCAO_DO_CURRICULO = "a:cv-op:";
/** O "Agora não" da pergunta depois das vagas. */
export const BOTAO_AGORA_NAO = { id: "a:cv-nao", titulo: "Agora não" } as const;
/** O botão da prévia, que abre o formulário do site preenchido. */
export const TITULO_CONFERIR_E_SALVAR = "Conferir e salvar";

export const TEXTOS_DO_CURRICULO = {
  passo1: [
    `${MARCAS_DO_CURRICULO.passo1} vamos montar o seu currículo aqui mesmo. É grátis, leva uns 5 minutos e você pode responder escrevendo ou mandando áudio. 🎤`,
    "*Que trabalho você procura e onde você já trabalhou?* Conta tudo: emprego com carteira, bico, diária, freelance, trabalho por conta própria ou ajudando a família. Tudo isso conta.",
    "Por exemplo: _quero trabalhar de auxiliar de cozinha. Trabalhei 2 anos numa lanchonete em Campinas e faço salgado para vender_.",
    // o aceite da IA (migração 20271001120000): responder é o aceite
    AVISO_DA_IA_MONTAR,
  ].join("\n\n"),
  /** quando a pessoa só respondeu "ok" ou "sim" no passo 1 */
  passo1DeNovo: `${MARCAS_DO_CURRICULO.passo1} pode contar! 😊 *Que trabalho você procura e onde você já trabalhou?* Pode ser escrito ou em áudio.`,
  passo2: (perguntas: string[]) =>
    [
      `${MARCAS_DO_CURRICULO.passo2} boa! Agora umas perguntas que o recrutador faria. Responda do seu jeito, numa mensagem ou num áudio:`,
      perguntas.map((p, i) => `${i + 1}. ${p}`).join("\n"),
    ].join("\n\n"),
  /** uma pergunta do passo 2 por mensagem, com as opções em botões quando cabem */
  perguntaDoPasso2: (n: 1 | 2 | 3, texto: string, comOpcoes: boolean) =>
    [
      `${MARCAS_DO_CURRICULO[`pergunta${n}`]}${n === 1 ? " boa! Agora umas perguntas que o recrutador faria." : ""}`,
      texto,
      comOpcoes ? "_Toque numa opção ou responda do seu jeito, escrito ou em áudio._" : "_Responda do seu jeito, escrito ou em áudio._",
    ].join("\n\n"),
  passo3: [
    `${MARCAS_DO_CURRICULO.passo3} quase pronto! Por último, me conta:`,
    "• até que ano você estudou (se ainda estuda, o curso e o período);\n• se fez algum curso (de qualquer coisa);\n• se tem carteira de motorista, e qual;\n• e quando você pode trabalhar (manhã, tarde, noite, fim de semana).",
    "O que não tiver, é só pular.",
  ].join("\n\n"),
  /**
   * A prévia, com o nome no alto (27/11/2026: o Carlos achou que o nome tinha ficado de fora, porque a prévia não
   * mostrava). `nome.disse`: o nome completo que a pessoa escreveu na conversa; senão, o do WhatsApp (pode ser apelido).
   * `nome.pediu`: ela falou do nome e não disse qual, então a pergunta vem antes de tudo.
   */
  previa: (previa: string, nome?: { nome: string | null; disse: boolean; pediu: boolean }) =>
    [
      nome?.pediu
        ? `Claro! *Qual é o seu nome completo?* Escreva do jeito que vai no currículo.\n\n${MARCAS_DO_CURRICULO.previa}`
        : `${MARCAS_DO_CURRICULO.previa}`,
      nome?.nome ? `*Nome:* ${nome.nome}` : "",
      previa,
      nome && !nome.disse && !nome.pediu
        ? `${nome.nome ? `O nome veio do seu WhatsApp. Para mudar, escreva *meu nome é* e o nome completo.` : `Falta o seu nome: escreva *meu nome é* e o nome completo.`} Se quiser mudar ou acrescentar mais alguma coisa, é só me dizer aqui. Para mandar nos grupos ou imprimir, escreva *cartão* ou *PDF*.`
        : "Escrevi só o que você me contou. Se quiser mudar ou acrescentar alguma coisa, é só me dizer aqui. Para mandar nos grupos ou imprimir, escreva *cartão* ou *PDF*.",
      `Se estiver bom, toque em *${TITULO_CONFERIR_E_SALVAR}*: você entra com este WhatsApp, sem digitar código, confere e salva. Aí as empresas da região já te acham. 😊`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  falha: `${MARCAS_DO_CURRICULO.falha} 😕 Me manda qualquer mensagem daqui a pouco que eu tento de novo, com tudo o que você já me contou.`,
  /** o que a pessoa contou não deu um currículo (nada de trabalho, estudo nem do que sabe fazer) */
  semNada: `${MARCAS_DO_CURRICULO.passo1} não consegui montar o currículo com o que você me contou. 😕 Me conta de novo, com calma: *que trabalho você procura e o que você já fez?* Vale bico e trabalho sem carteira. Pode mandar áudio.`,
  semAudio: (passo: PassoDoCurriculo) =>
    `${MARCAS_DO_CURRICULO[passo === "previa" || passo === "falha" || passo === "arquivos" ? "passo3" : passo]} não consegui ouvir esse áudio. 😕 Pode mandar de novo ou escrever?`,
  parou: "Tudo bem! Quando quiser, é só escrever *currículo* que a gente monta junto. 😊",
  /** a pergunta separada, uns 10 minutos depois das vagas (uma vez por conversa), com Montar meu currículo e Agora não */
  pergunta:
    // o começo é a marca da pergunta (TEXTOS_DO_CURRICULO.pergunta.slice(0, 40)): não mudar
    "📝 Quer que eu monte o seu currículo agora, aqui no WhatsApp? Leva uns 5 minutos e pode ser por áudio. As empresas escolhem pelo currículo: quem conta o que já fez aparece primeiro para elas.",
  cartao: `${MARCAS_DO_CURRICULO.arquivos} em cartão* 📎 Mande nos grupos de vagas e no seu status. Quem se interessar fala com você.`,
  pdf: `${MARCAS_DO_CURRICULO.arquivos} em PDF* 📎 Para imprimir e entregar. Lembre de salvar também no Publike, pelo botão *${TITULO_CONFERIR_E_SALVAR}*.`,
  semArquivo: "Não achei o seu currículo montado nos últimos 7 dias. 😕 Escreva *currículo* que a gente monta de novo.",
  arquivoFalhou: "Não consegui mandar o arquivo agora. 😕 Tente de novo daqui a pouco.",
} as const;

/** A oferta de montar conversando, depois do arquivo que não deu currículo (o "sim" escrito vale como o botão). */
export const OFERTA_DE_MONTAR = "Se preferir, a gente monta o seu currículo agora, conversando";

/** O porquê de um arquivo não ter virado currículo (src/lib/servidor/curriculo-por-arquivo.ts, `ArquivoNaoLido`). */
export type ArquivoNaoLidoNaConversa = { tipo: string; oQueE?: string; tamanho?: string };

/** O que houve com o arquivo, numa frase sem ponto ("o arquivo é grande demais para eu abrir aqui (23,1 MB)"). */
function oQueHouve(r: ArquivoNaoLidoNaConversa) {
  if (r.tipo === "grande") return `o arquivo é grande demais para eu abrir aqui${r.tamanho ? ` (${r.tamanho})` : ""}`;
  if (r.tipo === "nao_e_curriculo")
    return r.oQueE ? `abri o arquivo, mas ele parece ser ${r.oQueE}, e não um currículo` : "abri o arquivo, mas não achei um currículo nele";
  if (r.tipo === "sem_campos") return "abri o seu currículo, mas não consegui ler o que está escrito";
  if (r.tipo === "limite") return "por hoje eu já li todos os arquivos que dava para ler deste número";
  if (r.tipo === "formato") return "esse tipo de arquivo eu não consigo abrir";
  return "não consegui abrir o seu arquivo agora";
}

/** O que a pessoa pode fazer, depois do que houve. */
function comoMandar(r: ArquivoNaoLidoNaConversa) {
  if (r.tipo === "grande") return "Se for o seu currículo, mande uma foto de cada página, que eu leio na hora.";
  if (r.tipo === "nao_e_curriculo") return "Se tiver o currículo, mande o PDF ou uma foto de cada página.";
  if (r.tipo === "sem_campos") return "Pode mandar uma foto de cada página, de perto, com a folha inteira e boa luz?";
  if (r.tipo === "limite") return "Amanhã eu leio de novo.";
  if (r.tipo === "formato") return "Se for o seu currículo, mande em PDF ou uma foto de cada página, que eu leio na hora.";
  return "Pode mandar de novo? Se for o currículo, também dá para mandar uma foto de cada página.";
}

const comMaiuscula = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;

/**
 * O arquivo de quem procura trabalho que não virou currículo (25/11/2026: a Arlete ouviu "por aqui eu não consigo
 * abrir" e foi mandada ao site): o que houve, o que fazer e, com o currículo pelo WhatsApp ligado, a oferta de montar
 * conversando (com os botões Montar meu currículo e Agora não).
 */
export function arquivoNaoLido(r: ArquivoNaoLidoNaConversa, comMontar: boolean) {
  return [
    `${comMaiuscula(oQueHouve(r))}. 😕 ${comoMandar(r)}`,
    comMontar
      ? `${OFERTA_DE_MONTAR}: leva uns 5 minutos e pode ser por áudio. 🎤`
      : "Se preferir, dá para fazer o currículo no site, com calma.",
  ].join("\n\n");
}

/**
 * O porquê de verdade para quem ouviu antes "por aqui eu não consigo abrir" (25/11/2026; Marcelo, da Arlete: "devolve
 * isso pra ela"): a correção, com o que houve e a oferta de montar conversando.
 */
export function arquivoNaoLidoDeNovo(r: ArquivoNaoLidoNaConversa, comMontar: boolean, nome: string | null) {
  const texto = arquivoNaoLido(r, comMontar);
  return `${nome ? `Oi, ${nome}!` : "Oi!"} Corrigindo o que eu disse mais cedo: ${texto.charAt(0).toLowerCase()}${texto.slice(1)}`;
}

/** Os porquês que a correção conta (os outros repetiriam o "não consegui abrir" de antes). */
export const PORQUES_DA_CORRECAO = ["nao_e_curriculo", "grande", "sem_campos"];

/** A pergunta de cada passo, quando a última mensagem do Publike não a traz inteira. */
const PERGUNTA_DE_SEMPRE: Partial<Record<PassoDoCurriculo, string>> = {
  passo1:
    "*Que trabalho você procura e onde você já trabalhou?* Vale emprego com carteira, bico, diária e trabalho por conta própria.",
  passo3:
    "• até que ano você estudou (se ainda estuda, o curso e o período);\n• se fez algum curso (de qualquer coisa);\n• se tem carteira de motorista, e qual;\n• e quando você pode trabalhar (manhã, tarde, noite, fim de semana).",
  falha: "Me manda qualquer mensagem que eu tento montar de novo, com tudo o que você já me contou.",
};
/** A pergunta do passo de agora, tirada da última mensagem do Publike (sem a marca nem a dica dos botões). */
export function perguntaDoPasso(passo: PassoDoCurriculo, minhaUltima: string) {
  const paragrafos = minhaUltima
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean);
  const i = paragrafos.findIndex((t) => t.includes(MARCAS_DO_CURRICULO[passo]));
  const depois = i >= 0 ? paragrafos.slice(i + 1).filter((t) => !/^_(Toque numa opção|Responda do seu jeito)/.test(t)) : [];
  if (depois.length) return depois.join("\n\n");
  return PERGUNTA_DE_SEMPRE[passo] ?? "É só responder a pergunta de cima, do seu jeito.";
}

/**
 * O arquivo que chegou no meio do currículo e não virou currículo: o porquê e a mesma pergunta, com a marca do passo
 * (a conversa continua de onde estava). `r` null: o formato que não é foto nem PDF.
 */
export function arquivoNoMeioDoCurriculo(r: ArquivoNaoLidoNaConversa | null, passo: PassoDoCurriculo, minhaUltima: string) {
  const motivo = r ?? { tipo: "formato" };
  const mandar = motivo.tipo === "limite" ? "" : " Se quiser, mande o currículo em PDF ou uma foto de cada página.";
  return [
    `${MARCAS_DO_CURRICULO[passo]} ${oQueHouve(motivo)}. 😕${mandar} Ou seguimos por aqui mesmo, escrevendo ou por áudio 🎤:`,
    perguntaDoPasso(passo, minhaUltima),
  ].join("\n\n");
}

/** Os passos do meio do currículo (uma pergunta esperando resposta). */
export const PASSOS_DO_MEIO: PassoDoCurriculo[] = ["passo1", "passo2", "pergunta1", "pergunta2", "pergunta3", "passo3"];

/**
 * A marca do lembrete do currículo pela metade (uma vez por parada; migração 20270929120000). Ele parou em 14/12/2026,
 * com a nota do número vermelha na Meta (12% responderam): o texto fica para a conversa seguir de onde estava.
 */
export const MARCA_DO_LEMBRETE = "seu currículo ficou pela metade";

/** O lembrete de quem parou no meio do currículo: a marca do passo (a conversa segue de onde estava) e a pergunta. */
export function lembreteDoCurriculo(passo: PassoDoCurriculo, ultima: string) {
  return [
    `${MARCAS_DO_CURRICULO[passo]} ${MARCA_DO_LEMBRETE}. 😊 Quer terminar? Falta pouco: a empresa escolhe pelo currículo, e com ele pronto ela vê o que você já fez. É só responder por aqui, escrevendo ou em áudio 🎤:`,
    perguntaDoPasso(passo, ultima),
  ].join("\n\n");
}

/** As perguntas de sempre do passo 2 (sem a IA, ou quando a resposta dela não serve). */
export const PERGUNTAS_DE_SEMPRE = [
  "O que você fazia no dia a dia nesses trabalhos? _Ex.: atendia no balcão, fechava o caixa, cuidava do estoque._",
  "Quanto tempo você ficou em cada um, mais ou menos? _Pode ser só o ano._",
  "Sabe usar alguma máquina, ferramenta ou programa? _Ex.: chapa, empilhadeira, maquininha de cartão, Excel._",
];

/** O passo da conversa pela última mensagem do Publike (null: fora do currículo). A marca pode vir depois do "Oi". */
export function passoDoCurriculo(minhaUltima: string): PassoDoCurriculo | null {
  for (const [passo, marca] of Object.entries(MARCAS_DO_CURRICULO) as [PassoDoCurriculo, string][])
    if (minhaUltima.includes(marca)) return passo;
  return null;
}

const simples = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Quem pede para montar o currículo: "currículo", "quero fazer meu currículo", "não tenho currículo", "me ajuda a
 * montar um currículo". Não: "tenho currículo" (vai para o envio do arquivo), "enviei meu currículo", "currículo para a
 * vaga de motorista?" (pergunta, vai para a IA).
 */
export function querMontarCurriculo(texto: string) {
  const t = simples(texto.replace(/^🎤\s*/, ""));
  if (!/\bcurriculo\b/.test(t) || t.length > 90) return false;
  if (/\bnao tenho( um| o)? curriculo\b/.test(t)) return true;
  if (texto.trim().endsWith("?") && !/\b(fazer|montar|criar)\b/.test(t)) return false;
  if (/\b(enviei|mandei|enviar|mandar|anexar|anexei|atualizar|editar|ja tenho|tenho meu|tenho um)\b/.test(t)) return false;
  if (/^(o )?curriculo( por favor)?$/.test(t)) return true;
  return /\b(fazer|montar|criar|preparar|ajuda[r]?( a)?|quero( um)?|preciso( de)?( um)?)\b.*\bcurriculo\b/.test(t);
}

/** Depois da prévia: o cartão em imagem ou o PDF. */
export function pedeArquivo(texto: string): "cartao" | "pdf" | null {
  const t = simples(texto.replace(/^🎤\s*/, ""));
  if (t.length > 40) return null;
  if (/\b(pdf|imprimir|impressao)\b/.test(t)) return "pdf";
  if (/\b(cartao|imagem|foto|figura|status|grupo|grupos)\b/.test(t)) return "cartao";
  return null;
}

/**
 * A mensagem no meio do currículo que não é resposta (27/11/2026; Marcelo testando: o "Ola" de 5 dias depois virou a
 * resposta do passo 1, e "Tem vagas para analista de sistemas" e "quero ver vagas" viraram as respostas das perguntas):
 * o cumprimento sozinho e o pedido de vagas. Ela sai do currículo e o atendimento segue normal; "continuar" ou
 * "currículo" retoma de onde parou (`passoPendente`).
 */
export function saiDoCurriculo(texto: string) {
  const t = simples(texto.replace(/^🎤\s*/, ""));
  if (!t) return false;
  if (
    /^(oi+e?|ola+|opa|ei|hey|hello|bom dia|boa tarde|boa noite|e ai|tudo bem|tudo bom)( (tudo bem|tudo bom|bom dia|boa tarde|boa noite|[a-z]{2,12}))?$/.test(t)
  )
    return true;
  if (t.length > 90) return false;
  if (/^(as |mais |outras )?vagas?( por favor)?$/.test(t)) return true;
  return /^(tem|teria|tens|ha|existe|existem|quais|qual|alguma|algum|quero ver|queria ver|quero|queria|ver|mostra|mostrar|me (mostra|manda|envia|passa)|manda|cade|onde)\b.{0,60}\bvagas?\b/.test(t);
}

/** Quem pede para seguir o currículo que ficou pela metade. */
export function querContinuar(texto: string) {
  return /^(continuar|continua|vamos continuar|quero continuar|seguir|voltar)( (o |meu |com o )?curriculo)?$/.test(simples(texto.replace(/^🎤\s*/, "")));
}

/**
 * O currículo que ficou pela metade: a última mensagem do Publike com a marca de um passo do currículo, se ela é de um
 * passo do meio (depois dela, a conversa foi para outro assunto). Null: não tem ou já acabou.
 */
export function passoPendente(historico: { de: "pessoa" | "robo" | "equipe"; texto: string }[]) {
  for (let i = historico.length - 1; i >= 0; i--) {
    const m = historico[i];
    if (m.de === "pessoa") continue;
    const passo = passoDoCurriculo(m.texto);
    if (!passo) continue;
    return PASSOS_DO_MEIO.includes(passo) ? { passo, texto: m.texto } : null;
  }
  return null;
}

/** A volta ao currículo pela metade: a marca do passo (a conversa segue de onde estava) e a mesma pergunta. */
export function retomarCurriculo(passo: PassoDoCurriculo, ultima: string) {
  return [
    `${MARCAS_DO_CURRICULO[passo]} vamos continuar de onde paramos. 😊 É só responder por aqui, escrevendo ou em áudio 🎤:`,
    perguntaDoPasso(passo, ultima),
  ].join("\n\n");
}

/** A pessoa quer parar no meio. */
export function querParar(texto: string) {
  const t = simples(texto.replace(/^🎤\s*/, ""));
  return /^(cancela[r]?|para[r]?|sair|desisto|desistir|depois|agora nao|deixa (pra|para) (la|depois)|nao quero( mais)?|outra hora)( obrigad[oa])?$/.test(t);
}

// --- A prévia --------------------------------------------------------------------------------------------------------

export type CurriculoMontado = {
  /** o nome completo que a pessoa disse na conversa ("meu nome é…"); "" ou ausente: não disse */
  nome?: string;
  titulo: string;
  resumo: string;
  habilidades: string[];
  escolaridade: string;
  curso: string;
  estudos: { nivel: string; curso: string }[];
  experiencias: { cargo: string; onde: string; inicio: string; fim: string; atual: boolean; descricao: string }[];
  cursos: string[];
  cnh: string;
  disponibilidade: string[];
  /** o que estuda agora, se disse (as vagas de estágio pedem o curso e o período) */
  estudando?: Estudando | null;
};

/** "cerca de 2 anos", "uns 8 meses", "desde 2023" (o tempo do jeito que a pessoa entende). */
export function tempoDoTrabalho(x: { inicio: string; fim: string; atual: boolean }, hoje: string) {
  if (!x.inicio) return "";
  const [ai, mi] = x.inicio.split("-").map(Number);
  const [af, mf] = (x.atual || !x.fim ? hoje : x.fim).split("-").map(Number);
  const meses = (af - ai) * 12 + (mf - mi) + 1;
  if (!Number.isFinite(meses) || meses <= 0) return "";
  const tempo =
    meses < 12
      ? `${meses} ${meses === 1 ? "mês" : "meses"}`
      : meses % 12 >= 6 && meses < 60
        ? `${Math.floor(meses / 12)} anos e meio`.replace(/^1 anos/, "1 ano")
        : `${Math.round(meses / 12)} ${Math.round(meses / 12) === 1 ? "ano" : "anos"}`;
  return x.atual ? `há ${tempo}, até hoje` : `${tempo}`;
}

const cortar = (t: string, max: number) => (t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);

/** A pessoa falou do nome ("esqueceu meu nome", "cadê o nome", "meu nome é…"). */
export const falaDoNome = (texto: string) => /\bnome\b/i.test(texto);

/** O nome que vai no currículo: letras, espaço, apóstrofo, ponto e hífen, até 60, com as iniciais maiúsculas. */
export function nomeDoCurriculo(nome: string | null | undefined) {
  const limpo = (nome ?? "")
    // "VivianeBernardes" (o nome do WhatsApp sem espaço) vira "Viviane Bernardes"
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .replace(/[\uFE00-\uFE0F\u200D]/g, "")
    .replace(/[^\p{L}\p{M} '.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60).trim();
  if (limpo.length < 2) return null;
  return limpo
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/ (Da|De|Do|Das|Dos|E)(?= )/g, (m) => m.toLowerCase());
}

/**
 * A prévia que vai na conversa (até ~560 letras: a mensagem com botão vai até 1.000). Não coube: saem as descrições,
 * as listas encurtam ("Sabe fazer" até 4, "Cursos" até 3, com "e mais N") e, só então, as experiências mais antigas,
 * ficando sempre a mais recente (02/12/2026, o currículo do Wilson: as muitas habilidades tiraram todas as experiências
 * e sobrou o título "Experiência" sozinho). O site mostra tudo.
 */
export function previaDoCurriculo(c: CurriculoMontado, hoje: string, max = 560) {
  const lista = (itens: string[], n: number) =>
    itens.length > n ? `${itens.slice(0, n).join(", ")} e mais ${itens.length - n}` : itens.join(", ");
  const montar = (o: { descricoes: boolean; experiencias: number; habilidades: number; cursos: number }) => {
    const partes: string[] = [];
    if (c.titulo) partes.push(`*${c.titulo}*`);
    if (c.resumo) partes.push(`_${c.resumo}_`);
    const experiencias = c.experiencias.slice(0, o.experiencias).map((x) => {
      const tempo = tempoDoTrabalho(x, hoje);
      const linha = `• ${x.cargo}${x.onde ? ` – ${x.onde}` : ""}${tempo ? ` (${tempo})` : ""}`;
      return o.descricoes && x.descricao ? `${linha}\n  ${cortar(x.descricao, 110)}` : linha;
    });
    if (experiencias.length) partes.push(`*Experiência*\n${experiencias.join("\n")}`);
    const estudo = [c.escolaridade ? nomeEscolaridade(c.escolaridade) : "", c.curso].filter(Boolean).join(": ");
    if (estudo) partes.push(`*Estudo:* ${estudo}`);
    // o que estuda agora (02/12/2026): "Direito · 5º período · aulas à noite"
    const agora = c.estudando?.situacao === "sim" ? textoDoEstudando(c.estudando, `${hoje}-15`) : null;
    if (agora) partes.push(`*Estuda agora:* ${agora}`);
    if (c.cursos.length) partes.push(`*Cursos:* ${lista(c.cursos, o.cursos)}`);
    if (c.habilidades.length) partes.push(`*Sabe fazer:* ${lista(c.habilidades, o.habilidades)}`);
    const extra = [
      c.cnh ? `CNH ${c.cnh}` : "",
      c.disponibilidade.length
        ? `pode trabalhar: ${c.disponibilidade.map((d) => nomeDisponibilidade(d).replace(/ \(.*\)$/, "").toLowerCase()).join(", ")}`
        : "",
    ].filter(Boolean);
    if (extra.length) {
      const linha = extra.join(" · ");
      partes.push(linha[0].toUpperCase() + linha.slice(1));
    }
    return partes.join("\n\n");
  };
  const o = {
    descricoes: true,
    experiencias: c.experiencias.length,
    habilidades: c.habilidades.length,
    cursos: c.cursos.length,
  };
  let texto = montar(o);
  if (texto.length > max) texto = montar(Object.assign(o, { descricoes: false }));
  while (texto.length > max && (o.habilidades > 4 || o.cursos > 3)) {
    if (o.habilidades > 4) o.habilidades--;
    else o.cursos--;
    texto = montar(o);
  }
  while (texto.length > max && o.experiencias > 1) {
    o.experiencias--;
    texto = montar(o);
  }
  return texto.length > max ? cortar(texto, max) : texto;
}

/** A conversa do currículo (da primeira pergunta até agora), para a IA: "Publike: …" e "Pessoa: …". */
export function conversaDoCurriculo(historico: { de: "pessoa" | "robo" | "equipe"; texto: string }[]) {
  const inicio = historico.findLastIndex((m) => m.de !== "pessoa" && m.texto.includes(MARCAS_DO_CURRICULO.passo1));
  if (inicio < 0) return "";
  return historico
    .slice(inicio)
    .map((m) => `${m.de === "pessoa" ? "Pessoa" : "Publike"}: ${m.texto.replace(/\s*\[Bot(ão|ões):[^\]]*\]\s*$/, "").trim()}`)
    .join("\n\n")
    .slice(-9000);
}

/** O que a pessoa contou no passo 1 (para as perguntas do passo 2), sem o "🎤". */
export function relatoDoPasso1(agora: string[]) {
  return agora.join("\n").replace(/^🎤\s*/gm, "").trim().slice(0, 3000);
}

/**
 * O currículo do site no jeito do PDF de uma página (o mesmo do currículo pelo WhatsApp): o "Baixar currículo em PDF"
 * do painel e a cópia mandada para a vaga vista (migração 20280203120000).
 */
export function montadoDoCurriculo(cv: {
  titulo?: string | null;
  resumo?: string | null;
  habilidades?: string[];
  escolaridade: string | null;
  curso: string | null;
  estudos?: { nivel: string; curso: string }[];
  experiencias: {
    cargo: string;
    onde: string;
    unidade?: string;
    inicio: string;
    fim: string | null;
    atual?: boolean;
    descricao: string;
  }[];
  cursos: string[];
  cnh: string | null;
  disponibilidade: string[];
}): CurriculoMontado {
  return {
    titulo: cv.titulo ?? "",
    resumo: cv.resumo ?? "",
    habilidades: cv.habilidades ?? [],
    escolaridade: cv.escolaridade ?? "",
    curso: cv.curso ?? "",
    estudos: cv.estudos ?? [],
    experiencias: cv.experiencias.map((x) => ({
      cargo: x.cargo,
      onde: [x.onde, x.unidade].filter(Boolean).join(", "),
      inicio: x.inicio ?? "",
      fim: x.fim ?? "",
      atual: Boolean(x.atual),
      descricao: x.descricao ?? "",
    })),
    cursos: cv.cursos ?? [],
    cnh: cv.cnh ?? "",
    disponibilidade: cv.disponibilidade ?? [],
  };
}
