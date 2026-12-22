import "server-only";
import { enderecoCompleto } from "@/lib/recrutamento";
import { fraseDaEntrevista } from "@/lib/whatsapp";
import { vagaDaAreaContabil } from "@/lib/paginas-busca";
import { textoDaAjuda } from "@/lib/ajuda";
import { temaDoTexto } from "@/lib/comunidade";
import { BAIRROS } from "@/lib/bairros";
import {
  CURSOS_DE_COMECO,
  cursoGratis,
  cursosDaTrilha,
  detalhesDoCurso,
  trilha as trilhaDoCurso,
  trilhaPeloTexto,
  type CursoGratis,
} from "@/lib/cursos-gratis";
import { PAGINA_DO_APP } from "@/lib/android";
import { CANAL_DE_VAGAS_NO_WHATSAPP, LOGIN_CELULAR, REDES_DO_PUBLIKE, SITE_URL } from "@/lib/config";
import { respostaAutomaticaDaEmpresa, semRespostasAutomaticas } from "@/lib/resposta-automatica";
import { CATEGORIAS, CIDADES, LIMITES_CONTA, REGIMES, type Cidade } from "@/lib/constantes";
import { formatarLugar, valorDoAnuncio } from "@/lib/formato";
import { modeloPara } from "@/lib/ia/funcionalidades";
import { chamarIA, iaConfigurada, lerJson } from "@/lib/ia/openai";
import { falaDisponivel, transcrever } from "@/lib/ia/transcrever";
import { pareceVaga } from "@/lib/leitura-de-vagas";
import { comOrigem } from "@/lib/origem";
import { ONDE_FUNCIONA } from "@/lib/pracas";
import { chaveBairro, chavesDaRegiao, criarLocal, pontoDoLocal, type Local } from "@/lib/regioes";
import { pontosDeResposta } from "@/lib/relevancia";
import { lerResposta } from "@/lib/resposta";
import type { ClienteBanco } from "@/lib/supabase/admin";
import { criarClientePublico } from "@/lib/supabase/servidor";
import type { Json } from "@/lib/supabase/tipos-banco";
import { urlDosEmails } from "./ambiente";
import { acessoFila } from "./filas";
import {
  enviarArquivo,
  baixarMidia,
  configMeta,
  enviarComBotoes,
  enviarComLink,
  enviarLista,
  enviarModelo,
  enviarTexto,
  marcarLidaDigitando,
  MODELOS,
  podeSair,
  RODAPE_WHATSAPP,
  type ConfigMeta,
  type SituacaoModelos,
} from "./whatsapp";
import {
  AVISO_DA_IA_ARQUIVO,
  avisoVisto,
  BOTOES_DO_ACEITE,
  jaAceitouALeitura,
  JA_FOI_LIDO,
  PAYLOAD_NAO_LER,
  PAYLOAD_PODE_LER,
  PERGUNTA_DO_ACEITE,
  perguntouOAceite,
  querTirarOAceite,
  respostaAoAceite,
  SEM_IA,
  SEM_LER,
} from "@/lib/aceite-da-ia";
import {
  arquivoNaoLido,
  arquivoNaoLidoDeNovo,
  BOTAO_AGORA_NAO,
  BOTAO_ENVIAR_CURRICULO,
  BOTAO_MONTAR_CURRICULO,
  MARCAS_DO_CURRICULO,
  DOIS_CAMINHOS_DO_CURRICULO,
  PASSOS_DO_MEIO,
  passoDoCurriculo,
  PORQUES_DA_CORRECAO,
  querParar,
  saiDoCurriculo,
  TEXTOS_DO_CURRICULO,
  TITULO_CONFERIR_E_SALVAR,
  type ArquivoNaoLidoNaConversa,
} from "@/lib/curriculo-pelo-whatsapp";
import { curriculoPeloWhatsappLigado, seguirCurriculoPeloWhatsapp } from "./curriculo-pelo-whatsapp";
import {
  baixarParaLer,
  lerCurriculoMandado,
  responderCurriculoDoArquivo,
  type ArquivoNaoLido,
  type LeituraDoArquivo,
  type Midia,
} from "./curriculo-por-arquivo";
import { emailCorrigido } from "@/lib/email-valido";
import { MARCA_DOS_HORARIOS, respostaDaAgenda } from "./agenda-entrevistas";
import {
  encaminharCurriculo,
  MARCA_DA_VAGA_DE_FORA,
  respostaDoEncaminhado,
  respostaDoPedidoDeConvite,
  vagasDaConta,
  type RespostaDoEncaminhado,
} from "./curriculo-encaminhado";
import { respostaDoPedidoDeAssumir } from "./assumir-vaga-vista";
import { caminhoDeEntrar, ultimoDestinoDeEntrar } from "./entrar-pelo-whatsapp";
import {
  configVagasWhatsapp,
  confirmarVagaPublicada,
  COMBINADO_DO_LUGAR,
  corrigirVagaPreparada,
  deveTentarVaga,
  lugarDoPontoRespondido,
  lugarRespondido,
  perguntaDoLugarDeNovo,
  proximoPassoDaVaga,
  respostaDaOferta,
  lembreteDaVagaPreparada,
  tentarVagaPeloWhatsapp,
  eAnuncioDeVaga,
  indicarVagaPeloWhatsapp,
  vagaPreparadaDeNovo,
  botoesDoEmailCorrigido,
  emailEscrito,
  MARCA_DO_EMAIL,
  PAYLOAD_EMAIL,
  pedidoDoEmail,
  registrarEmailDaConta,
  type VagaDoLugar,
  type VagaSemPublicar,
} from "./vaga-pelo-whatsapp";
import {
  caminhoDaVagaDoWhatsapp,
  MARCA_DO_LUGAR,
  ofereceuOLote,
  ofereceuPublicar,
  perguntaDoLugar,
  perguntouSePublica,
  recusaAVaga,
  respostaAOferta,
  vagaJaPreenchida,
} from "@/lib/vagas-pelo-whatsapp";
import { textoForaDaRegiao } from "@/lib/fora-da-regiao";
import {
  BOTOES_DO_CURRICULO,
  comecarCandidatura,
  MARCA_DO_INTERESSE,
  SEGURANCA_DA_CANDIDATURA,
  mensagemParaCandidatar,
  PAYLOAD_QUERO,
  QUER_SE_CANDIDATAR,
  respostaNaCandidatura,
} from "./candidatar-pelo-whatsapp";
import { pedeOsCandidatosAqui } from "@/lib/whatsapp-oficial";
import { avisarMetaDaVaga } from "./meta-conversoes";
import {
  MARCA_DA_PERGUNTA_DO_NOME,
  PAYLOAD_CONFERIR,
  PAYLOAD_CONFERIR_LOTE,
  PAYLOAD_LOTE,
  PAYLOAD_PUBLICAR,
  PAYLOAD_REGIME,
  MARCA_DO_REGIME,
  MARCA_DO_REGIME_E_LUGAR,
  PERGUNTA_DO_NOME,
  PERGUNTA_DO_NOME_DE_NOVO,
  PERGUNTA_DO_OUTRO_REGIME,
  PERGUNTA_DO_REGIME,
  PERGUNTA_DO_REGIME_E_LUGAR,
  botoesDoRegime,
  ehRegime,
  guardarRegime,
  motivoDoAcerto,
  publicarPeloWhatsapp,
  regimeDaResposta,
  tokensDoLote,
  vagaPendente,
  type VagaPendente,
} from "./publicar-no-whatsapp";

// O atendimento pelo WhatsApp (18/11/2026, claude/plano-whatsapp-atendimento.md; migrações 20270801120000,
// 20270803120000 e 20270805120000). Pedido do Marcelo: "Quero automatizar o atendimento do WhatsApp, explicar aos
// interessados sobre o Publike". Quem escreve para o número da API (quase sempre vindo de um anúncio de clique para o
// WhatsApp no Instagram) recebe a resposta do Publike. Quando a pessoa pede alguém, a IA não sabe ou o número passa das
// respostas do dia, a conversa passa para a equipe (Admin › WhatsApp › Conversas e o e-mail dos "Avisos para a
// equipe", com as últimas mensagens) e a IA fica quieta.
//
// O jeito de conversar (18/11/2026, à noite; Marcelo: "Tornar o diálogo mais simples mas completo, capricha e deixe ele
// melhor, não seja tão aficionado a levar o usuário a publicar ou procurar vagas, mas isso precisa ser evidente"):
//   * os momentos de sempre têm texto pronto, escrito com cuidado e sem IA: as boas-vindas (o "Oi" ou o "Posso ter mais
//     informações?" do anúncio), o "Procuro trabalho", o "Quero contratar", o "Oi" de novo, o "obrigado", a foto, o
//     arquivo e a localização (as vagas perto dela);
//   * o resto a IA responde, com o que está na Ajuda (src/lib/ajuda.ts): o que a pessoa perguntou, simples e completo,
//     sem terminar toda mensagem empurrando a publicar ou procurar vaga;
//   * o caminho fica à vista nos botões, e não no texto: os botões "Procuro trabalho", "Quero contratar" e "Falar com a
//     equipe" enquanto não se sabe o que a pessoa quer, e um botão que abre o site ("Ver vagas", "Publicar vaga
//     grátis") quando a conversa leva até ele;
//   * mensagens seguidas ("Oi", "Oi", "tudo bem?") recebem uma resposta só: espera uns segundos e só a mais nova
//     responde, com a conversa toda;
//   * "ok", "👍" e o código que a Meta manda ao ligar o número no Instagram não recebem resposta.
// De madrugada (19/11; Marcelo: "Melhore tudo que for possível nessa funcionalidade, vou dormir"):
//   * o áudio vira texto (a mesma transcrição do currículo falado) e a conversa segue como se fosse escrita ("🎤 …");
//   * as vagas saem perto de onde a pessoa disse que mora (o bairro ou a cidade) ou da localização que ela mandou;
//   * a passagem para a equipe diz quando alguém responde (agora, hoje cedo, amanhã cedo ou na segunda);
//   * as instruções da IA são sempre as mesmas e o que muda vai na mensagem: o Claude guarda as instruções (o cache).
// A IA usa o modelo do chat (Admin › IA › "IA do Publike").

// O automático se apresenta como o Publike, não como uma pessoa (20/12/2026, Marcelo: "deixar de dizer aqui é o
// Marcelo"; de 18/11 a 20/12 era "Aqui é o Marcelo, do Publike"). O robô que se diz pessoa quebra a confiança quando a
// pessoa percebe, e a Meta trata como enganar. O nome do WhatsApp que chega com a mensagem é o de quem escreve.
const APRESENTACAO = "Aqui é o Publike";

/**
 * A mensagem de boas-vindas dos anúncios de clique para o WhatsApp (19/11/2026; Marcelo: "isso não pode ocorrer, traz
 * desconfiança", sobre a boas-vindas do anúncio e a do robô, uma depois da outra). A Meta mostra esta mensagem quando a
 * pessoa toca no anúncio, antes de ela escrever, e o webhook não fica sabendo: quem chega por um anúncio (o `referral`)
 * já foi cumprimentado, e o robô responde direto, sem o "Oi" e sem se apresentar de novo. É o texto que vai em todo
 * anúncio (Gerenciador de Anúncios › Conversas › Mensagem de boas-vindas): mudou lá, mude aqui.
 */
export const BOAS_VINDAS_DO_ANUNCIO = `Oi! 👋 ${APRESENTACAO}.`;

/** A pessoa chegou por um anúncio de clique para o WhatsApp: já viu `BOAS_VINDAS_DO_ANUNCIO`. */
export const veioDoAnuncio = (o: { tipo?: string | null; link?: string | null; titulo?: string | null } | null) =>
  Boolean(o && (o.tipo || o.link || o.titulo));

/**
 * Os botões de quando ainda não se sabe o que a pessoa quer (o toque volta no webhook como `a:<id>`). O WhatsApp aceita
 * só 3 por mensagem (21/11/2026; Marcelo: "uma opção pra quem tem currículo e quer mostrar"): o "Falar com a equipe" foi
 * para a mensagem seguinte (`BOTAO_DA_EQUIPE`) e continua valendo quem escreve "equipe".
 */
const MENU = [
  { id: "a:trabalho", titulo: "Procuro emprego" },
  { id: "a:curriculo", titulo: "Tenho currículo" },
  { id: "a:contratar", titulo: "Quero contratar" },
];
const BOTAO_DA_EQUIPE = { id: "a:equipe", titulo: "Falar com a equipe" };
/** Os nomes de antes, para a conversa que a equipe devolve com o último toque (o histórico guarda o nome). */
const BOTOES_DE_ANTES = [
  { id: "a:trabalho", titulo: "Procuro trabalho" },
  { id: "a:contratar", titulo: "Quero contratar" },
  BOTAO_DA_EQUIPE,
];
/**
 * Quem escreve só "equipe", "atendente", "falar com alguém"...: a equipe, sem passar pela IA. "Atendente" e
 * "atendimento" sozinhos também são funções: logo depois de uma pergunta do Publike ("Me diz a função", o passo 1 do
 * currículo), são a resposta (29/11/2026: a Ju respondeu "Atendimento" e a Gabs "Atendente", e as duas conversas foram
 * para a equipe no meio da busca e do currículo).
 */
export function pedeAEquipe(texto: string, minhaUltima = "") {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  if (/^(atendente|atendimento)$/.test(t) && perguntouAlgo(minhaUltima)) return false;
  return /^(quero |queria |posso |pode |preciso )?(falar|conversar)? ?(com )?(a |o |uma |um |alguem da )?(equipe|atendente|atendimento|pessoa|humano|alguem)( do publike| de verdade)?( por favor)?$/.test(t);
}
/**
 * Quem pede cursos (claude/plano-cursos-gratis.md): "cursos", "curso grátis", "quero fazer um curso", "tem curso de
 * cozinha?". Respondendo a uma pergunta do Publike, não (pode ser o curso que a pessoa fez).
 */
export function pedeCursos(texto: string, minhaUltima = "") {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || perguntouAlgo(minhaUltima)) return false;
  return /^(oi |ola |bom dia |boa tarde |boa noite )?(tem |tem algum |voces tem |quero |queria |gostaria de |preciso de |quero fazer |queria fazer |como faco )?(um |uns |algum |os )?(curso|cursos)( gratis| gratuito| gratuitos| de graca| online| com certificado)*( de [a-z ]{2,30}| para [a-z ]{2,30}| na area de [a-z ]{2,30})?$/.test(
    t,
  );
}

/** A resposta a quem pede cursos: os 3 da área (pelo que escreveu) ou os 3 de começo, e o link da página. */
export function respostaDosCursos(texto: string): { texto: string; trilha: string | null } {
  const id = trilhaPeloTexto(texto);
  const deComeco = CURSOS_DE_COMECO.map(cursoGratis);
  const lista = (id ? cursosDaTrilha(id) : deComeco).filter((c): c is CursoGratis => Boolean(c)).slice(0, 3);
  const nome = id ? trilhaDoCurso(id)?.nome : null;
  return {
    trilha: id,
    texto: [
      nome
        ? `Cursos grátis, com certificado, para *${nome}*: 🎓`
        : "Cursos grátis, com certificado, para quem procura emprego: 🎓",
      "",
      ...lista.map((c) => `• *${c.nome}* (${c.instituicao}, ${detalhesDoCurso(c)})\n${c.url}`),
      "",
      "Tem mais, separados pela sua profissão, na página abaixo. Fez algum? Lá você põe no currículo com um toque, " +
        "e ele conta nas vagas que pedem.",
    ].join("\n"),
  };
}

/** A mensagem do Publike pede uma resposta ("?", "Me conta", "Me diz"). */
const perguntouAlgo = (t: string) => /\?|\b(me conta|me diz|me fala|conte|escreva)\b/i.test(semBotoes(t));
/** O lembrete da equipe nas mensagens com o botão do site (que não pode ter outro botão junto). */
const EQUIPE_POR_ESCRITO = "Se quiser falar com a equipe, é só escrever *equipe*.";

/** Os botões que abrem o site (o nome vai até 20 letras). A IA escolhe um pelo nome. */
const LINKS = {
  vagas: { titulo: "Ver vagas", caminho: "/?tipo=vaga" },
  publicar: { titulo: "Publicar vaga grátis", caminho: "/publicar" },
  curriculo: { titulo: "Fazer meu currículo", caminho: "/perfil/curriculo" },
  enviarCurriculo: { titulo: "Enviar meu currículo", caminho: "/perfil/curriculo" },
  empresas: { titulo: "Para empresas", caminho: "/empresas" },
  ajuda: { titulo: "Ver a Ajuda", caminho: "/ajuda" },
  entrar: { titulo: "Entrar no Publike", caminho: "/entrar" },
} as const;
type NomeDoLink = keyof typeof LINKS;

/**
 * Quem já tem o currículo pronto (disse "eu tenho", "já tenho", "tenho em PDF", ou a resposta pede o PDF ou a foto):
 * o botão é o de mandar o arquivo, e não o "Fazer meu currículo".
 */
export function vaiMandarOCurriculo(daPessoa: string, resposta: string) {
  const t = daPessoa.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  const disseQueTem =
    /^(sim |tenho sim |)?(eu )?(ja )?tenho( sim| ja| um| o meu| sim tenho)?( curriculo)?( pronto)?$/.test(t) ||
    /\b(ja tenho|tenho (o |um |meu )?curriculo|tenho (ele )?(em|no) (pdf|word|celular)|curriculo (ja )?pronto)\b/.test(t);
  const pedeOArquivo = /\b(o PDF|em PDF|PDF d[oe]|uma foto d[ao] (folha|curr[ií]culo|p[aá]gina)|foto de cada p[aá]gina)\b/i.test(resposta);
  return disseQueTem || pedeOArquivo;
}
type Botao = { titulo: string; caminho: string };

/**
 * Quanto esperar por outra mensagem antes de responder: quem digita manda em pedaços; o toque num botão é um só.
 * `metade`: a lista que responde só metade da pergunta da função e do bairro sai, no mínimo, esse tempo depois da
 * mensagem (14/12/2026: em 14 dias, 74 listas saíram dobradas, em 64 das 533 conversas com vaga; a outra metade chegou,
 * em 8 de cada 10, até 20 segundos depois da primeira).
 */
const ESPERA = { texto: 5000, botao: 800, metade: 20_000 };

type Mensagem = { de: "pessoa" | "robo" | "equipe"; texto: string };

/** Quantas vagas o atendimento manda por dia a cada pessoa (de Brasília); o resto fica no botão do site. */
// 3 por dia até 20/11/2026; com poucas vagas no ar, o limite cortava quem refinava a busca (Marcelo: "não sei se o
// limite de vagas está fazendo sentido, hoje que temos poucas"). O custo fica no teto do mês (o modo econômico).
export const VAGAS_POR_DIA = 12;

type Entrada = {
  chave: string;
  nova: boolean;
  nome: string | null;
  perfil: "trabalho" | "contratar" | null;
  situacao: "robo" | "equipe";
  pediu_equipe: boolean;
  respostas_hoje: number;
  limite: number;
  ligado: boolean;
  origem: {
    tipo?: string | null;
    link?: string | null;
    titulo?: string | null;
    texto?: string | null;
  } | null;
  conta: { nome: string | null; tipo: string } | null;
  historico: Mensagem[];
};

/** O que chegou pelo webhook (`tratarAvisoDaMeta`). */
export type MensagemDoAtendimento = {
  wamid: string;
  numero: string;
  texto: string;
  payload: string | null;
  nome: string | null;
  origem: Record<string, string | null> | null;
  /** o áudio, para virar texto */
  audio?: { id: string; tipo: string | null } | null;
  /** a localização que a pessoa mandou */
  local?: { lat: number; lng: number } | null;
};

type Busca = {
  texto: string;
  /** cada função que a pessoa disse, separada ("auxiliar de costura", "auxiliar de cozinha") */
  funcoes: string[];
  /** outras funções do mesmo ramo, para quando não há vaga da função */
  parecidas: string[];
  categoria: string;
  cidade: string;
  bairro: string;
  /** a cidade que a pessoa disse, quando fica fora de onde o Publike funciona ("Manaus"); senão vazio */
  fora: string;
  /** o jeito de trabalho que ela pediu: primeiro emprego, PCD, diária, home office... (`JEITOS`) */
  jeito?: string[];
};

type Plano = {
  resposta: string;
  perfil: "trabalho" | "contratar" | "indefinido";
  acao: "responder" | "buscar_vagas" | "equipe" | "silencio";
  link: NomeDoLink | "nenhum";
  busca: Busca;
  /** a pergunta da comunidade que a resposta usou (o número na lista que foi para a IA); 0: nenhuma */
  comunidade?: number;
};

const ESQUEMA = {
  nome: "atendimento_whatsapp",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["resposta", "perfil", "acao", "link", "busca", "comunidade"],
    properties: {
      resposta: { type: "string" },
      comunidade: { type: "integer" },
      perfil: { type: "string", enum: ["trabalho", "contratar", "indefinido"] },
      acao: {
        type: "string",
        enum: ["responder", "buscar_vagas", "equipe", "silencio"],
      },
      link: { type: "string", enum: [...Object.keys(LINKS), "nenhum"] },
      busca: {
        type: "object",
        additionalProperties: false,
        required: ["texto", "funcoes", "parecidas", "jeito", "categoria", "cidade", "bairro", "fora"],
        properties: {
          texto: { type: "string" },
          funcoes: { type: "array", items: { type: "string" } },
          parecidas: { type: "array", items: { type: "string" } },
          jeito: { type: "array", items: { type: "string", enum: ["sem_experiencia", "pcd", "diaria", "freelance", "remoto", "meio_periodo", "fim_de_semana", "sem_carteira", "qualquer"] } },
          categoria: {
            type: "string",
            enum: [...CATEGORIAS.map((c) => c.slug), "todas"],
          },
          cidade: { type: "string", enum: [...CIDADES, ""] },
          bairro: { type: "string" },
          fora: { type: "string" },
        },
      },
    },
  },
};

/** Os links do site, já com a origem (o Admin conta quem chegou pelo WhatsApp e as contas que vieram dele). */
// o endereço público (no computador, PUBLIKE_URL_PUBLICA; sem ele, a Meta de verdade nem recebe: `bloqueioDaMeta`)
const link = (caminho: string) => comOrigem(`${urlDosEmails() ?? SITE_URL}${caminho}`, "whatsapp", "atendimento");
const DO_ATENDIMENTO = "utm_source=whatsapp&utm_campaign=atendimento";
/**
 * O link curto da vaga (21/11/2026; Marcelo: "deixe os links das vagas encurtado"): publike.org/w/ e os 8 primeiros
 * caracteres do id (src/app/w/[codigo]/route.ts põe a origem do atendimento). `comCampanhaDoAnuncio` troca o /w/ pela
 * letra da campanha de quem veio do anúncio (/i/, /f/ ou /m/).
 */
/** O código da vaga no link curto e nas vagas que já foram: os 8 primeiros caracteres do id. */
export const codigoDaVaga = (id: string) => id.slice(0, 8).toLowerCase();
export const linkDaVaga = (id: string) => `${urlDosEmails() ?? SITE_URL}/w/${id.slice(0, 8).toLowerCase()}`;
const LETRA_DA_CAMPANHA: Record<string, string> = { "ig-whatsapp": "i", "fb-whatsapp": "f", "meta-whatsapp": "m" };

/**
 * A campanha dos links de quem chegou por um anúncio de clique para o WhatsApp (19/11/2026; Marcelo: "parece que as
 * campanhas do Instagram não apareceram aqui", no quadro De onde vêm as contas): "ig-whatsapp" (o anúncio do
 * Instagram), "fb-whatsapp" ou "meta-whatsapp", com utm_source=meta-ads, que conta em Anúncios pagos. Sem anúncio, null:
 * os links seguem com a do atendimento. A migração 20270811120000 faz o mesmo com as contas de antes.
 */
export function campanhaDoAnuncio(o: Entrada["origem"]) {
  if (!veioDoAnuncio(o)) return null;
  const l = (o?.link ?? "").toLowerCase();
  return `${l.includes("instagram") ? "ig" : l.includes("facebook") || l.includes("fb.") ? "fb" : "meta"}-whatsapp`;
}

/** Troca, no texto ou no link, a campanha do atendimento pela do anúncio. */
export const comCampanhaDoAnuncio = (t: string, campanha: string | null) =>
  campanha
    ? t
        .replaceAll(DO_ATENDIMENTO, `utm_source=meta-ads&utm_campaign=${campanha}`)
        .replace(/\/w\/([0-9a-f]{8})(?![0-9a-z])/g, `/${LETRA_DA_CAMPANHA[campanha] ?? "m"}/$1`)
    : t;

// --- Ler a mensagem ---------------------------------------------------------------------------------------------

/** Sem acento, sem pontuação, em minúsculas: "Olá! Tudo bem?" vira "ola tudo bem". */
export const simples = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const palavras = (t: string) => simples(t).split(" ").filter(Boolean);

const PALAVRAS_DE_OI = new Set(
  (
    "oi oii oiii oie ola olaa opa eai e ai bom boa dia tarde noite tudo bem td bm blz beleza tranquilo " +
    "joia hello hi hey alo salve como vai voce vc pessoal gente amigo amiga moco moca marcelo publike"
  ).split(" "),
);
/** O que faz da mensagem um cumprimento ("beleza" sozinho é confirmação; "oi, beleza?" é cumprimento). */
const OI_DE_VERDADE = /^(o+i+e*|ola+|opa|eai|hello|hi|hey|alo|salve)$/;

/** Só um "Oi", "Boa tarde", "Olá, tudo bem?". */
export function soCumprimento(t: string) {
  const p = palavras(t);
  if (!p.length || p.length > 6) return false;
  const temOi = p.some((x) => OI_DE_VERDADE.test(x)) || /\b(bom dia|boa (tarde|noite)|e ai)\b/.test(simples(t));
  return temOi && p.every((x) => PALAVRAS_DE_OI.has(x) || OI_DE_VERDADE.test(x));
}

const PALAVRAS_DE_OK = new Set(
  (
    "ok okay okk blz beleza certo entendi ta bom show top joia perfeito combinado otimo legal massa uhum " +
    "aham ah ata entao tranquilo de boa tudo pode ser vou ver olhar dar uma olhada depois fechado valeu"
  ).split(" "),
);

/** Só uma confirmação ("ok", "beleza", "entendi", "vou dar uma olhada"): depois de conversar, não pede resposta. */
export function soConfirmacao(t: string) {
  const p = palavras(t);
  return p.length > 0 && p.length <= 6 && p.every((x) => PALAVRAS_DE_OK.has(x)) && !soAgradecimento(t);
}

const OBRIGADO = /^(obrigad[oa]|obg|brigad[oa]|valeu|vlw|agradeco|grat[oa])$/;
const PALAVRAS_DO_OBRIGADO = new Set(
  (
    "muito mt mto muitissimo ok ta bom beleza blz certo entao de pela pelas informacao informacoes ajuda " +
    "atencao deus abencoe te lhe demais show top otimo por tudo ai viu moco moca marcelo"
  ).split(" "),
);

/** Só um "Obrigado!", "Valeu, muito obrigada pela ajuda". */
export function soAgradecimento(t: string) {
  const p = palavras(t);
  return (
    p.length > 0 &&
    p.length <= 8 &&
    p.some((x) => OBRIGADO.test(x)) &&
    p.every((x) => OBRIGADO.test(x) || PALAVRAS_DO_OBRIGADO.has(x))
  );
}

/** Só emoji ("👍", "🙏"): depois de conversar, não pede resposta. */
export const soEmoji = (t: string) => t.trim() !== "" && simples(t) === "" && t.trim().length <= 12;
/** "ok", "obrigada", "👍" ou figurinha: não traz nada para responder. */
export const semConteudo = (t: string) =>
  soConfirmacao(t) || soEmoji(t) || soAgradecimento(t) || midiaDaMensagem(t) === "figurinha";

/** O pedido geral, como o texto pronto do anúncio: "Olá! Posso ter mais informações sobre isso?". */
export function pedidoGeral(t: string) {
  const s = simples(t);
  if (s.split(" ").length > 10 || /\bvagas? (de|para|pra)\b/.test(s)) return false;
  return /(mais informac|informac(ao|oes) sobre|saber mais|tenho interesse|como funciona|quero entender|do que se trata|sobre isso|me explica|o que e o publike|que site e esse)/.test(
    s,
  );
}

/** O código que a Meta manda ao ligar o número no Instagram ou no Facebook ("79680 é seu código do Instagram"). */
export function codigoDaMeta(t: string) {
  const s = simples(t);
  return /\b\d{4,8}\b/.test(s) && /\b(codigo|code)\b/.test(s) && /\b(instagram|facebook|whatsapp|meta)\b/.test(s);
}

/** "[a pessoa mandou um áudio]": o que veio sem texto (o webhook escreve assim). */
export function midiaDaMensagem(t: string) {
  const m = t.match(/^\[a pessoa mandou (.+)\]$/);
  if (!m) return null;
  const o = m[1];
  if (o.includes("áudio")) return "audio" as const;
  if (o.includes("foto")) return "foto" as const;
  if (o.includes("vídeo")) return "video" as const;
  if (o.includes("figurinha")) return "figurinha" as const;
  if (o.includes("arquivo")) return "arquivo" as const;
  if (o.includes("localização")) return "localizacao" as const;
  return "outro" as const;
}

const NAO_E_NOME = new Set(
  (
    "loja centro studio estudio salao clinica academia mercado supermercado padaria restaurante bar " +
    "lanchonete empresa comercial distribuidora farmacia escola colegio igreja grupo agencia publike dr " +
    "dra sr sra pr pastor rh vagas emprego"
  ).split(" "),
);

/** O primeiro nome do perfil do WhatsApp, quando parece nome de gente ("~Raphael" vira "Raphael"; "Loja X", nada). */
/** A candidatura pelo WhatsApp vale agora? (sem a migração ou com falha, não; migração 20270927120000) */
async function candidatarLigado(banco: ClienteBanco, chave: string) {
  const { data, error } = await banco.rpc("servidor_whatsapp_candidatar_ligado", { p_chave: chave });
  return !error && data === true;
}

export function primeiroNome(nome: string | null) {
  if (!nome) return null;
  const p = nome.replace(/^[^A-Za-zÀ-ÿ]+/, "").split(/\s+/)[0] ?? "";
  if (!/^[A-Za-zÀ-ÿ]{2,20}$/.test(p) || NAO_E_NOME.has(simples(p))) return null;
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

/** As mensagens da pessoa desde a última resposta (o que ainda não teve resposta, junto). */
function semResposta(historico: Mensagem[]) {
  const ultima = historico.findLastIndex((x) => x.de !== "pessoa");
  return historico.slice(ultima + 1).filter((x) => x.de === "pessoa");
}

/** O texto sem os botões entre colchetes do fim ("[Botão: Ver vagas]"). */
const semBotoes = (t: string) => t.replace(/\s*\[Bot(ão|ões):[^\]]*\]\s*$/, "").trim();

/**
 * Quando a equipe responde: em breve, no horário (dias úteis, das 8h às 18h de Brasília); fora dele, quando ela volta
 * ("hoje de manhã", "amanhã de manhã" ou "na segunda de manhã").
 */
export function quandoAEquipeResponde(agora = new Date()) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(agora);
  const dia = partes.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hora = Number(partes.find((p) => p.type === "hour")?.value ?? 12);
  const util = dia !== "Sat" && dia !== "Sun";
  if (util && hora >= 8 && hora < 18) return "em breve";
  if (util && hora < 8) return "hoje de manhã";
  if (dia === "Mon" || dia === "Tue" || dia === "Wed" || dia === "Thu") return "amanhã de manhã";
  return "na segunda de manhã";
}

/** Quem procura trabalho e passou das respostas do dia: as vagas do site, sem a equipe. */
export const LIMITE_DE_QUEM_PROCURA =
  "Hoje já te mandei bastante coisa por aqui 😊 Para ver todas as vagas no ar, com filtro por bairro e função, toque em *Ver vagas*. Amanhã eu continuo te ajudando por aqui.";

/** "Certo! Vou pedir para alguém da equipe…", com quando a equipe responde. */
export function passarParaEquipe(
  comeco: "Certo!" | "Para continuar," | "Para te ajudar direitinho,",
  agora = new Date(),
) {
  const quando = quandoAEquipeResponde(agora);
  const vou = comeco.endsWith(",") ? "vou" : "Vou";
  return `${comeco} ${vou} pedir para alguém da equipe do Publike te responder por aqui. ${quandoAlguemFala(quando)}`;
}
const quandoAlguemFala = (quando: string) =>
  quando === "em breve"
    ? "Em breve alguém fala com você."
    : `Agora a equipe está fora do horário: alguém fala com você ${quando}.`;

// --- A equipe na conversa (29/11/2026; Marcelo: "quando o publike assumir uma conversa com a equipe, o usuario
// precisa saber") -----------------------------------------------------------------------------------------------------
// Nos 30 dias antes, 19 de 23 pessoas que ouviram "vou pedir para alguém da equipe te responder" não tiveram resposta,
// 9 delas quem procura emprego e tocou em "Falar com a equipe" logo na primeira pergunta. Agora:
//   * quem pede a equipe pode voltar ao automático com um toque (e denunciar, se foi para isso);
//   * quem escreve esperando a equipe recebe, uma vez, o recado de que a mensagem ficou para a equipe;
//   * a equipe que assume avisa ("Agora quem fala com você é uma pessoa da equipe"), assina cada mensagem e, ao
//     devolver, o automático avisa que voltou.

/** O botão do modelo publike_equipe_respondeu (a resposta da equipe depois das 24 horas). */
export const PAYLOAD_VER_RESPOSTA = "a:ver_resposta";

/** As respostas guardadas pela equipe saem, na ordem, e entram na conversa. true: saiu alguma. */
export async function entregarRespostasGuardadas(
  cfg: ConfigMeta,
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  numero: string,
) {
  const { data, error } = await banco.rpc("servidor_whatsapp_respostas_guardadas", {
    p_chave: chave,
    p_conversa: conversa,
  });
  if (error || !Array.isArray(data) || !data.length) return false;
  for (const r of data as { id: number; texto: string }[]) {
    const envio = await enviarTexto(cfg, numero, r.texto);
    if (!envio.ok) console.error("Publike: a resposta guardada da equipe não saiu:", envio.erro);
    await banco.rpc("servidor_whatsapp_resposta_entregue", {
      p_chave: chave,
      p_conversa: conversa,
      p_texto: envio.ok ? r.texto : `[Não saiu: ${envio.erro}] ${r.texto}`,
      p_wamid: envio.ok ? (envio.wamid ?? "") : "",
    });
  }
  return true;
}

/** O começo de toda mensagem da equipe (o automático fala como o Publike; a equipe, como a equipe). */
export const ASSINATURA_DA_EQUIPE = "*Equipe do Publike:*";
/** A mensagem da equipe, com a assinatura no começo (a que já começa com ela fica como está). */
export const assinadaPelaEquipe = (texto: string) =>
  /^\*?equipe do publike/i.test(texto.trim()) ? texto.trim() : `${ASSINATURA_DA_EQUIPE} ${texto.trim()}`;
/** O aviso de quando a equipe pega a conversa (e da primeira resposta da equipe numa conversa do automático). */
export function equipeAssumiu(nome: string | null) {
  const n = primeiroNome(nome);
  return `${ASSINATURA_DA_EQUIPE} Oi${n ? `, ${n}` : ""}! Agora quem fala com você por aqui é uma pessoa da equipe do Publike, e não mais o atendimento automático. 🙂`;
}
/** O aviso de quando a equipe devolve a conversa (com a janela de 24 horas aberta). */
export const AVISO_DA_VOLTA =
  "A partir de agora, quem te responde por aqui é de novo o atendimento automático do Publike, a qualquer hora. 😊 Se precisar falar com a equipe, é só escrever *equipe*.";

/** Quem pediu a equipe e prefere seguir com o automático (o toque volta como `a:automatico`). */
export const BOTAO_VOLTAR_AO_AUTOMATICO = { id: "a:automatico", titulo: "Voltar ao automático" };
/** O que vai junto do "Certo! Vou pedir para alguém da equipe…" quando a pessoa pede a equipe. */
export const ENQUANTO_ISSO =
  "Enquanto isso, se for sobre vagas ou currículo, eu resolvo agora: toque em *Voltar ao automático*. Se aconteceu algo grave, como pedirem dinheiro para contratar, toque em *Denunciar*.";
/** A resposta a quem pede a equipe: quando ela responde, e os botões de voltar ao automático e de denunciar. */
export const pedidoDaEquipe = (agora = new Date()) => `${passarParaEquipe("Certo!", agora)}\n\n${ENQUANTO_ISSO}`;

/**
 * A vaga recusada como golpe e a pessoa que explica (29/11/2026: a Priscila explicou o trabalho três vezes e ouviu três
 * vezes a mesma recusa, até pedir "melhor passar a conversa pq já expliquei e vc não está entendendo"). Depois da
 * recusa, a primeira explicação escrita vai para a equipe conferir, sem repetir a recusa.
 */
export function contestaARecusa(minhaUltima: string, textos: string[]) {
  if (!/golpe/i.test(minhaUltima) || !/n[aã]o publica/i.test(minhaUltima)) return false;
  const escrito = textos.filter((t) => !midiaDaMensagem(t)).join(" ").trim();
  return escrito.split(/\s+/).filter(Boolean).length >= 4;
}
/** A resposta a quem explicou a vaga recusada: a equipe confere com a pessoa. */
export const conferenciaDaEquipe = (nome: string | null, agora = new Date()) =>
  `Obrigado por explicar${nome ? `, ${nome}` : ""}! Quem confere esse tipo de vaga é uma pessoa da equipe do Publike, ` +
  `então passei a sua conversa para ela. ${quandoAlguemFala(quandoAEquipeResponde(agora))}`;

/** O recado, uma vez, a quem escreve com a conversa na equipe e sem resposta dela (a marca é o começo). */
export const MARCA_DA_ESPERA = "Sua mensagem ficou aqui para a equipe";
export function esperaDaEquipe(agora = new Date(), comVolta = true) {
  return `${MARCA_DA_ESPERA} do Publike. ⏳ ${quandoAlguemFala(quandoAEquipeResponde(agora))}${
    comVolta ? "\n\nSe for sobre vagas ou currículo, eu resolvo agora: toque em *Voltar ao automático*." : ""
  }`;
}
/**
 * A conversa passou para a equipe com o automático oferecendo mais vagas, e a pessoa aceitou (22/12/2026; o Matheus
 * reclamou da empresa que não responde, ouviu "posso te mandar mais vagas", disse "Tá bom pode sim" e ficou esperando a
 * equipe até o dia seguinte): a conversa volta ao automático, e as vagas vão.
 */
export function aceitouMaisVagas(minhaUltima: string, textos: string[]) {
  const dita = simples(minhaUltima);
  if (!/\b(mand\w*|envi\w*|busc\w*|mostr\w*)\b[^.!?\n]{0,30}\bvagas\b/.test(dita)) return false;
  if (falaDeGolpe(`${minhaUltima} ${textos.join(" ")}`)) return false;
  const t = simples(textos.join(" "));
  if (/\b(nao|equipe|atendente|pessoa)\b/.test(t)) return false;
  return /\b(sim|quero|queria|pode|manda|mande|claro|aceito|por favor)\b/.test(t);
}
/** A equipe assumiu sem conseguir avisar (a janela de 24 horas estava fechada): o recado a quem escreve depois. */
export function equipeAssumiuSemAviso(agora = new Date()) {
  return `Oi! 😊 ${MARCA_DA_ESPERA} do Publike: daqui em diante, quem te responde por aqui é uma pessoa da equipe, e não o atendimento automático. ${quandoAlguemFala(quandoAEquipeResponde(agora))}`;
}
/** A volta ao automático pelo botão. */
export function voltouAoAutomatico(perfil: "trabalho" | "contratar" | null) {
  return perfil === "trabalho"
    ? "Combinado! 😊 Voltei a te atender por aqui. *Me conta o que você faz e o bairro onde mora*, que eu te mando as vagas."
    : "Combinado! 😊 Voltei a te atender por aqui. Me conta como posso te ajudar.";
}

// --- A denúncia (29/11/2026; Marcelo: "deixar um botão, opção para denunciar, mas precisa deixar claro que deve ser
// usado para situações reais") --------------------------------------------------------------------------------------
// O botão "Denunciar" (ou escrever "denunciar"), o aviso de que é para situações reais, o relato e a denúncia para a
// equipe (migração 20271102120000): a conversa passa para a equipe e o aviso sai na hora.

export const BOTAO_DENUNCIAR = { id: "a:denunciar", titulo: "Denunciar" };
export const BOTOES_DA_DENUNCIA = [
  { id: "a:denuncia-sim", titulo: "Sim, é real" },
  { id: "a:denuncia-nao", titulo: "Não, voltar" },
];
export const AVISO_DA_DENUNCIA = [
  "⚠️ *A denúncia é para situações reais*, como:",
  "• pediram dinheiro, Pix ou pagamento para contratar;\n• pediram senha, código ou foto de documento;\n• a vaga ou a empresa parece falsa;\n• houve assédio, ofensa ou ameaça.",
  "A equipe do Publike lê cada denúncia e pode tirar a vaga do ar e bloquear a conta. Denúncia falsa atrapalha quem precisa de ajuda.",
  "É uma situação real?",
].join("\n\n");
export const MARCA_DO_RELATO = "Me conta numa mensagem o que aconteceu";
export const PEDIR_O_RELATO = `Obrigado por avisar. *${MARCA_DO_RELATO}:* quem foi (o nome da empresa ou da pessoa), qual era a vaga e o que pediram ou fizeram.\n\n🔒 Enquanto isso, não pague nada e não mande documento, senha ou código para ninguém.`;
export const MARCA_DO_RELATO_DE_NOVO = "Pode contar com um pouco mais de detalhe";
export const PEDIR_O_RELATO_DE_NOVO = `${MARCA_DO_RELATO_DE_NOVO}? Quem foi, qual era a vaga e o que pediram ou fizeram.`;
export const MARCA_DA_DENUNCIA = "Recebemos a sua denúncia";
export function denunciaRecebida(agora = new Date(), soFoto = false) {
  const quando = quandoAEquipeResponde(agora);
  return `${MARCA_DA_DENUNCIA}. ✅ Alguém da equipe do Publike vai olhar com cuidado e falar com você por aqui ${quando}.${
    soFoto
      ? " Se puder, conte também por escrito o que aconteceu: a equipe não consegue abrir fotos por aqui."
      : " Se lembrar de mais alguma coisa, pode mandar aqui mesmo."
  }\n\nAté lá, não pague nada e não mande documento, senha ou código para ninguém.`;
}
export const ANOTEI_NA_DENUNCIA = "Anotei junto da sua denúncia. ✅";
export const DENUNCIA_CANCELADA = "Tudo bem, não mandei nada para a equipe. 😊 Se precisar, é só escrever *denunciar*.";
export const DENUNCIA_NAO = "Tudo bem! 😊 Se precisar de outra coisa, é só me contar por aqui.";

/** "denunciar", "quero denunciar", "fazer uma denúncia", "como denuncio?" */
export function querDenunciar(texto: string) {
  const t = simples(texto);
  return (
    t.length <= 80 &&
    /^(eu )?(quero |queria |vou |preciso |gostaria de |posso |como |onde )?(fazer |registrar |abrir )?(uma )?(denunciar|denuncia|denuncio|reportar)\b/.test(t)
  );
}
/** Desistiu do relato: "não", "cancelar", "deixa pra lá". */
const desistiuDoRelato = (t: string) =>
  /^(nao|n|cancela|cancelar|desisto|deixa|deixa pra la|deixa para la|esquece|nada nao|nao quero|nao precisa)$/.test(simples(t));
/** Fala de golpe ou de dinheiro: a resposta da IA que passa para a equipe vai com o botão "Denunciar". */
export const falaDeGolpe = (t: string) =>
  /\b(golpe|golpista|pix|cobr(ou|aram|ando|am|a)|pediu dinheiro|pediram dinheiro|pagar|pague|paguei|taxa|deposit|fake|falsa|falso|enganad|assedi|ameac)/i.test(
    simples(t),
  );

/** O código de entrar digitado na conversa, logo depois de o Publike mandar (o código vai no site, e é só da pessoa). */
export const CODIGO_NA_CONVERSA =
  "Esse código é para digitar no site, na tela em que você pediu para entrar. 🔒 Ele é só seu: ninguém do Publike pede esse código, nem por aqui nem por telefone.";

// --- Onde procurar as vagas -------------------------------------------------------------------------------------

/** A cidade de um bairro, pelas listas de bairros (Goiânia primeiro, a maior); sem achar, Goiânia. */
function cidadeDoBairro(bairro: string): Cidade {
  const chave = chaveBairro(bairro);
  const ordem = ["Goiânia" as Cidade, ...CIDADES.filter((c) => c !== "Goiânia")];
  return ordem.find((c) => BAIRROS[c]?.some((b) => chaveBairro(b) === chave)) ?? "Goiânia";
}

/** Onde a pessoa disse que mora ou quer trabalhar (a cidade e o bairro que a IA tirou da conversa). */
export function lugarDaBusca(cidade: string, bairro: string): Local | null {
  const b = bairro.replace(/\s+/g, " ").trim().slice(0, 60);
  const c = CIDADES.find((x) => simples(x) === simples(cidade)) ?? (b ? cidadeDoBairro(b) : null);
  return c ? criarLocal(c, b, "busca") : null;
}

const REGRAS_DA_BUSCA =
  `Preencha "busca.texto" com o que ela faz, como ela falou ("vigilante patrimonial", "auxiliar de costura e de cozinha"); "busca.funcoes" com cada função que ela disse, separada, no singular e com o nome que os anúncios usam (até 3: ["auxiliar de costura", "auxiliar de cozinha"]); "busca.parecidas" com até 4 outras funções que essa pessoa consegue fazer com a experiência que tem, do mesmo ramo, as mais próximas primeiro (vigilante: vigia, porteiro, controlador de acesso; auxiliar de costura: costureira, auxiliar de produção têxtil, arrematadeira; auxiliar de cozinha: ajudante de cozinha, cozinheira, auxiliar de padaria; cargo de liderança: o mesmo cargo em outro nível da mesma área, como supervisor de logística: coordenador de logística, encarregado de logística, gerente de logística). O que ela estuda também conta (24/11/2026: a estudante de recursos humanos que foi supervisora de call center só recebeu vaga de supervisor): quem diz que estuda, faz faculdade ou curso técnico, ou se formou numa área ("estudante de recursos humanos", "cursando enfermagem", "técnico em logística") ganha em "busca.funcoes", além do trabalho que já fez, o estágio da área ("estágio em recursos humanos") e a função de entrada da área ("assistente de recursos humanos"); quem já se formou, só a função de entrada. Cuidado com as parecidas: elas aparecem quando não há vaga da função, como oportunidades que podem combinar com o perfil, então nunca ponha uma função só porque divide uma palavra (auxiliar de escritório não é parecida com auxiliar de costura) nem funções que pedem outra formação; na dúvida, deixe de fora; "busca.jeito" com o jeito de trabalho que ela pediu, se pediu: "sem_experiencia" (primeiro emprego, nunca trabalhou, sem experiência), "pcd" (pessoa com deficiência), "diaria", "freelance", "remoto" (home office), "meio_periodo", "fim_de_semana", "sem_carteira" (não quer carteira assinada, sem registro, sem CLT) e "qualquer" (topa o que tiver, outras áreas, o que aparecer); senão, []. O jeito não é função: "primeiro emprego", "PCD", "diária" e "home office" vão em "busca.jeito", nunca em "busca.funcoes" (em "atendimento home office", a função é "atendimento"); quem pede as vagas de uma área sem dizer o cargo ("Quero vagas de contábil e fiscal", da página e do anúncio da área) vai com as funções de entrada da área: contábil e fiscal = ["auxiliar fiscal", "auxiliar contábil", "auxiliar de departamento pessoal"], com as parecidas ["assistente fiscal", "assistente contábil", "analista fiscal", "auxiliar financeiro"];`;

// --- As vagas da função (19/11/2026; Marcelo: "privilegiar a função solicitada, mesmo que mais longe, cidade e região"
// e "se não tiver a profissão, exibir vagas semelhantes [...] deixar claro ao usuário [...] cuidado com essa lista") --
//
// A ordem: a função que a pessoa disse perto dela (o bairro, a região, a cidade); depois a mesma função nas cidades em
// volta (até 100 km, da mais perto para a mais longe); depois a função mais curta ("vigilante patrimonial" vira
// "vigilante"). Só sem nada da função entram as parecidas, que a IA escolhe do mesmo ramo, ditas como parecidas. A vaga
// só entra se o título for da função ou da parecida (a busca de texto também acha a palavra na descrição).

const PALAVRAS_VAZIAS = new Set("de da do das dos em e a o para com na no".split(" "));
/** Palavras que sozinhas não dizem a função ("auxiliar" de costura não é "auxiliar" de escritório). */
const PALAVRAS_GERAIS = new Set(
  "auxiliar ajudante assistente operador operadora tecnico tecnica analista agente encarregado encarregada profissional servente".split(
    " ",
  ),
);
/**
 * As siglas que dizem a função, como palavra inteira ou por extenso (04/12/2026: com as palavras de 3 letras ou mais,
 * "auxiliar de TI" virava só "auxiliar" e achava "Auxiliar de limpeza", e "TI" sozinho não achava nada).
 */
const SIGLAS: Record<string, RegExp> = {
  ti: /\b(ti|tecnologia da informacao|informatica)\b/,
  rh: /\b(rh|recursos humanos)\b/,
  dp: /\b(dp|departamento pessoal)\b/,
};
const palavrasDaFuncao = (f: string) =>
  simples(f)
    .split(" ")
    .filter((p) => (p.length >= 3 || p in SIGLAS) && !PALAVRAS_VAZIAS.has(p));

/**
 * O título é da função: cada palavra dela está no título, pelo começo, sem as últimas letras ("costureira" acha
 * "Costureiro(a)"; "cozinheira" não acha "Auxiliar de cozinha"); a sigla, inteira ou por extenso.
 */
export function tituloDaFuncao(titulo: string, funcao: string) {
  const t = simples(titulo);
  const ps = palavrasDaFuncao(funcao);
  return ps.length > 0 && ps.every((p) => (p in SIGLAS ? SIGLAS[p].test(t) : t.includes(p.slice(0, Math.max(5, p.length - 3)))));
}

/**
 * A função sem a última palavra, quando ela começa por uma palavra geral ("auxiliar de limpeza doméstica" vira
 * "auxiliar de limpeza"; 21/11/2026, Marcelo: "existe auxiliar de limpeza"). null quando sobraria só a palavra geral.
 */
export function funcaoSemComplemento(funcao: string) {
  const ps = palavrasDaFuncao(funcao);
  if (ps.length < 3 || !PALAVRAS_GERAIS.has(ps[0])) return null;
  const partes = funcao.trim().split(/\s+/).slice(0, -1);
  while (partes.length && PALAVRAS_VAZIAS.has(simples(partes.at(-1) ?? ""))) partes.pop();
  return partes.join(" ");
}

/** A função sem o complemento ("vigilante patrimonial" vira "vigilante"); null quando sobraria uma palavra geral. */
export function funcaoCurta(funcao: string) {
  const ps = palavrasDaFuncao(funcao);
  return ps.length > 1 && !PALAVRAS_GERAIS.has(ps[0]) ? ps[0] : null;
}

/**
 * O mesmo trabalho com outro nome: assistente, auxiliar e ajudante ("assistente administrativo" combina com "auxiliar
 * administrativo"; 20/11/2026, Marcelo: "tem auxiliar administrativo que é correlato de assistente").
 */
const MESMO_NIVEL = ["assistente", "auxiliar", "ajudante"];
/**
 * O mesmo trabalho com nomes diferentes no título das vagas (21/11/2026; Marcelo, com "diarista e cuidadora de
 * idosos" sem resposta e uma vaga "Empregada Doméstica" no ar: "tem o termo 'empregada' e não foi considerado").
 */
const MESMO_TRABALHO: { chave: RegExp; nomes: string[] }[] = [
  { chave: /^(diarista|domestica|empregada( domestica)?|faxineira|faxineiro|secretaria do lar|trabalhadora domestica)$/, nomes: ["diarista", "doméstica", "empregada", "faxineira", "secretária do lar"] },
  { chave: /^(cuidador|cuidadora)( de idosos?| de idosa)?$|^acompanhante de idos/, nomes: ["cuidador", "cuidadora", "acompanhante de idosos"] },
  { chave: /^(baba|baby ?sitter|bab[aá] folguista)$/, nomes: ["babá", "baby sitter"] },
  { chave: /^(garcom|garconete)$/, nomes: ["garçom", "garçonete"] },
  { chave: /^(motoboy|motofretista|entregador de moto)$/, nomes: ["motoboy", "motofretista", "entregador"] },
  // 21/11/2026, das conversas sem vaga com vaga parecida no ar ("estoquista" com "Auxiliar de estoque" no ar)
  { chave: /^(estoquista|auxiliar de estoque|almoxarife|auxiliar de almoxarifado)$/, nomes: ["estoquista", "auxiliar de estoque", "almoxarife", "auxiliar de almoxarifado"] },
  { chave: /^(porteiro|porteira|agente de portaria|controlador de acesso|controladora de acesso)( noturno| diurno)?$/, nomes: ["porteiro", "agente de portaria", "controlador de acesso"] },
  { chave: /^(coletor de lixo|coletor|gari|ajudante de coleta)$/, nomes: ["coletor", "gari", "ajudante de coleta"] },
  { chave: /^(operador de caixa|operadora de caixa|caixa|atendente de caixa|frente de caixa)$/, nomes: ["operador de caixa", "caixa", "atendente de caixa"] },
  // 21/11/2026 (Marcelo: "atendente é atendimento ao público"; "Agora não achei vaga de atendimento ao público" com
  // vagas de atendente no ar)
  { chave: /^(atendente|atendimento|atendimento ao (publico|cliente)|atendente de (loja|balcao|atendimento)|balconista)$/, nomes: ["atendente", "atendimento ao público", "atendente de loja", "atendente de balcão", "balconista"] },
];
export function funcoesEquivalentes(funcao: string) {
  const partes = funcao.trim().split(/\s+/);
  const primeira = simples(partes[0] ?? "");
  const f = simples(funcao.trim());
  const nomes = MESMO_TRABALHO.find((g) => g.chave.test(f))?.nomes;
  if (nomes) return nomes.filter((n) => simples(n) !== f);
  if (partes.length < 2 || !MESMO_NIVEL.includes(primeira)) return [];
  const resto = partes.slice(1).join(" ");
  // "ajudante administrativo" não existe: o ajudante só vale para o trabalho de mão (cozinha, obra, carga)
  const outras = MESMO_NIVEL.filter((n) => n !== primeira && (n !== "ajudante" || !/administrativ|financeir|escritori|contab|fiscal|rh|recursos humanos|comercial|vendas/i.test(simples(resto))));
  return outras.map((n) => `${n} ${resto}`);
}

/**
 * A mesma área, pela lista do Publike (20/11/2026; Marcelo: "seja assertivo, olhe bem essa feature e torne ela bem
 * poderosa, é o nosso maior funil de pessoas"): quem faz um trabalho da área vê as vagas da área, ditas como parecidas,
 * antes das parecidas da IA. A chave lê a função sem acento; os termos são buscados no título das vagas.
 */
const AREAS: { chave: RegExp; termos: string[] }[] = [
  { chave: /servicos gerais|\basg\b|limpeza|faxin|zelad|conservacao|copeir|diarista|camareir|higieniz/, termos: ["serviços gerais", "limpeza", "zelador", "copeira", "camareira", "faxineira"] },
  { chave: /cozinh|chapeir|pizzai|salgadeir|confeit|padari|padeir|churrasq|acougu|lanche/, termos: ["cozinha", "padaria", "chapeiro", "confeiteira", "salgadeira", "açougue"] },
  { chave: /garcom|garconete|bar\b|barman|cumim|recepcao de restaurante/, termos: ["garçom", "atendente", "cozinha", "copeira"] },
  { chave: /vendedor|vendas|loja|balconista|balcao|promotor|consultor|comercial|representante/, termos: ["vendedor", "vendas", "loja", "balcão", "promotor", "comercial"] },
  { chave: /\bcaixa\b|operador de caixa|frente de caixa/, termos: ["operador de caixa", "caixa", "atendente", "repositor"] },
  { chave: /estoqu|deposito|armazem|conferente|separador|repositor|carga|descarga|movimentador|logistica|almoxarif|expedicao/, termos: ["estoque", "depósito", "armazém", "conferente", "repositor", "movimentador", "logística"] },
  { chave: /porteir|portaria|vigia|vigilante|controlador de acesso|seguranca/, termos: ["portaria", "porteiro", "vigia", "controlador de acesso"] },
  { chave: /administrativ|escritorio|recepcion|secretari|financeir|faturamento|cobranca|\brh\b|recursos humanos|departamento pessoal/, termos: ["administrativo", "escritório", "recepcionista", "departamento pessoal", "financeiro", "recursos humanos"] },
  { chave: /contab|fiscal|contador/, termos: ["contábil", "fiscal", "departamento pessoal", "administrativo"] },
  { chave: /producao|montador|montagem|operador de maquina|industria|fabrica|linha de producao/, termos: ["produção", "montagem", "montador", "operador"] },
  { chave: /manutencao|eletricist|encanador|pedreiro|servente|obra|pintor|mecanic|instalador|marceneir|serralheir/, termos: ["manutenção", "eletricista", "instalador", "servente", "pedreiro", "obra"] },
  { chave: /manicure|pedicure|cabelei|estetic|maquiad|depilad|barbeir|nail|sobrancelh|lash/, termos: ["manicure", "esteticista", "cabeleireiro", "maquiador", "estética"] },
  { chave: /motorista|entregador|motoboy|condutor|frentista/, termos: ["motorista", "entregador", "motoboy", "frentista"] },
  { chave: /atendente|atendimento|recepc|telemarketing|sac\b/, termos: ["atendente", "recepcionista", "atendimento", "balcão"] },
  { chave: /baba|cuidador|cuidadora|acompanhante de idoso|domestic/, termos: ["babá", "cuidador", "doméstica", "serviços gerais"] },
  // a saúde (04/12/2026, o anúncio "Trabalha na saúde? Deixe seu currículo"): enfermagem, farmácia, clínica
  { chave: /\bsaude\b|enferm|farmac|drogaria|clinica|hospital|odonto|dentari|saude bucal|fisioterap|laborator|biomedic|maqueir|radiolog|nutricionist|socorrist/, termos: ["técnico de enfermagem", "enfermagem", "atendente de farmácia", "farmácia", "clínica", "maqueiro", "biomédico", "prótese dentária"] },
  // TI e o digital (04/12/2026; Marcelo, com quem disse "Trabalho com TI" e recebeu vagas de atendente: "o chat precisa
  // ser assertivo")
  { chave: /\bti\b|tecnologia da informacao|informatica|suporte tecnico|help ?desk|service desk|desenvolvedor|programador|analista de sistemas|\bdevops\b|software|ciencia da computacao|sistemas de informacao/, termos: ["suporte técnico", "TI", "informática", "help desk", "desenvolvedor", "analista de sistemas"] },
  { chave: /marketing digital|\bseo\b|social media|midias sociais|redes sociais|trafego pago|designer|design grafico|copywriter/, termos: ["marketing digital", "social media", "designer", "marketing"] },
];

/** Os termos da área de uma função ("faxineira" → serviços gerais, limpeza, zelador...). */
/**
 * Os programas de quem está começando (21/11/2026; Marcelo, com "Me interessei na vaga de jovem aprendiz" sem resposta
 * e vagas de estágio no ar: "não pode ter esse problema"): jovem aprendiz, estágio e trainee são o regime da vaga, nem
 * sempre o título. A busca vai pelo regime e, sem vaga do programa pedido, oferece os outros, ditos pelo nome.
 */
export type Programa = "aprendiz" | "estagio" | "trainee";
export const NOME_DO_PROGRAMA: Record<Programa, string> = { aprendiz: "jovem aprendiz", estagio: "estágio", trainee: "trainee" };
export function programaDe(funcao: string): Programa | null {
  const f = simples(funcao);
  if (/\baprendiz/.test(f)) return "aprendiz";
  if (/\bestagi/.test(f)) return "estagio";
  if (/\btrainee\b/.test(f)) return "trainee";
  return null;
}

export function termosDaArea(funcao: string) {
  const f = simples(funcao);
  return AREAS.filter((a) => a.chave.test(f)).flatMap((a) => a.termos);
}

/** Os níveis de liderança: "supervisor de logística" combina com "coordenador de logística" (19/11/2026). */
const NIVEIS = "gerente coordenador coordenadora supervisor supervisora encarregado encarregada lider chefe gestor gestora diretor diretora".split(
  " ",
);

/** A área de um cargo de liderança ("supervisor de logística" → "logística"); null quando não é de liderança. */
export function areaDaLideranca(funcao: string) {
  const ps = palavrasDaFuncao(funcao);
  if (ps.length < 2 || !NIVEIS.includes(ps[0])) return null;
  const area = funcao.trim().split(/\s+/).slice(1).join(" ").replace(/^(de|da|do|das|dos|em)\s+/i, "").trim();
  return area.length >= 3 ? area : null;
}

/** O título é de liderança na área ("Coordenador de Logística" para a área "logística"). */
export function tituloDeLideranca(titulo: string, area: string) {
  const palavras = simples(titulo).split(" ");
  return tituloDaFuncao(titulo, area) && NIVEIS.some((n) => palavras.some((w) => w.startsWith(n.slice(0, 5))));
}

/**
 * Palavras coladas por ponto, sublinhado ou barra ("diarista.domestica", "cozinheira/auxiliar"): separadas, para a
 * leitura achar cada função (21/11/2026). Endereços (publike.org, e-mail) ficam como estão.
 */
export function separarPalavrasColadas(texto: string) {
  return texto.replace(/(^|\s)([^\s@]+)(?=\s|$)/g, (tudo, antes: string, palavra: string) =>
    /^(https?:|www\.)/i.test(palavra) || /\.(com|org|net|br|gov|edu|io|app)(\.br)?\b/i.test(palavra)
      ? tudo
      : antes + palavra.replace(/(\p{L}{2,})[._/]+(?=\p{L}{2,})/gu, "$1 "),
  );
}

/** "a", "a e b", "a, b e c". */
const listaE = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}`);

const unicos = (xs: (string | null | undefined)[], max: number) => {
  const vistos = new Set<string>();
  const r: string[] = [];
  for (const x of xs) {
    const t = (x ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!t || vistos.has(simples(t))) continue;
    vistos.add(simples(t));
    r.push(t);
    if (r.length >= max) break;
  }
  return r;
};

// --- O jeito de trabalho (20/11/2026; Marcelo: "entender melhor as nuances de vagas e sugerir algo correlacionado"):
// nas conversas, "primeiro emprego", "sou PCD", "diária", "home office", "o que tiver" viravam a função buscada e davam
// "não achei". Agora são filtros: a vaga precisa aceitar sem experiência, ser para PCD, de diária, remota... e
// "qualquer" traz as vagas mais perto quando a função não tem.

export const JEITOS = {
  sem_experiencia: "que aceitam sem experiência",
  pcd: "para PCD",
  diaria: "de diária",
  freelance: "de freelance",
  remoto: "home office",
  meio_periodo: "de meio período",
  fim_de_semana: "de fim de semana",
  sem_carteira: "sem carteira assinada",
  qualquer: "",
} as const;
export type Jeito = keyof typeof JEITOS;
const ehJeito = (x: unknown): x is Jeito => typeof x === "string" && x in JEITOS;

const PALAVRAS_DO_JEITO: [Jeito, RegExp][] = [
  ["sem_experiencia", /\b(primeiro emprego|primeira vaga|primeiro trabalho|sem experiencia|nunca trabalhei)\b/g],
  ["pcd", /\b(pcd|pne|deficiencia|deficiente|cadeirante)\b/g],
  ["diaria", /\b(diarias?|bicos?)\b/g],
  ["freelance", /\b(freelancer|freelance|freela)\b/g],
  ["remoto", /\b(home ?office|remoto|remota|trabalhar de casa|de casa pela internet)\b/g],
  ["meio_periodo", /\b(meio periodo|meio expediente|part ?time)\b/g],
  ["fim_de_semana", /\b(fins? de semana|finais de semana|sabado e domingo)\b/g],
  // 10/12/2026: "Quero como ajudante / Não quero assinar carteira" recebeu três vagas CLT
  [
    "sem_carteira",
    /\b(sem (assinar a? ?)?(carteira|registro)|nao (quero|posso|gostaria de) (assinar|ter|trabalhar de|trabalhar com)? ?(a )?carteira|nao (quero|posso) (ser )?registrad[oa]|sem clt|nao quero clt)\b/g,
  ],
  ["qualquer", /\b(qualquer (coisa|area|vaga|servico|funcao|trabalho)|o que tiver|o que aparecer|o que der|outras areas|qualquer uma)\b/g],
];

/** O jeito de trabalho que o texto pede ("sou PCD em busca do primeiro emprego" → pcd, sem_experiencia). */
export function jeitoDoTexto(texto: string): Jeito[] {
  const t = simples(texto);
  return PALAVRAS_DO_JEITO.filter(([, r]) => new RegExp(r.source).test(t)).map(([j]) => j);
}

/** A função sem o jeito ("atendimento home office" → "atendimento"); null quando só sobra o jeito ("primeiro emprego"). */
export function funcaoSemJeito(funcao: string) {
  const original = simples(funcao);
  if (!PALAVRAS_DO_JEITO.some(([, r]) => new RegExp(r.source).test(original))) return funcao.trim() || null;
  let t = original;
  for (const [, r] of PALAVRAS_DO_JEITO) t = t.replace(new RegExp(r.source, "g"), " ");
  t = t
    .replace(/\b(exatamente|vaga|vagas|trabalho|emprego|busca|procuro|de|do|da|em|com|e|ou|para|no|na)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.length >= 3 ? t : null;
}

type Vinda = { experiencia?: string | null; pcd?: string | null; modelo?: string | null; jornada?: string | null; regime?: string | null };
/** A vaga aceita o jeito pedido. */
export function vagaDoJeito(a: Vinda, jeitos: readonly Jeito[]) {
  return jeitos.every((j) => {
    switch (j) {
      case "sem_experiencia":
        return !a.experiencia || a.experiencia === "sem";
      case "pcd":
        return a.pcd === "tambem" || a.pcd === "exclusiva";
      case "diaria":
        return a.regime === "diaria";
      case "freelance":
        return a.regime === "freelance";
      case "remoto":
        return a.modelo === "remoto" || a.modelo === "hibrido";
      case "meio_periodo":
        return a.jornada === "meio_periodo";
      case "fim_de_semana":
        return a.jornada === "fim_de_semana";
      case "sem_carteira":
        return Boolean(a.regime && REGIMES_SEM_CARTEIRA.has(a.regime));
      default:
        return true;
    }
  });
}

/** Os regimes sem carteira assinada (o "não quero assinar carteira"). */
const REGIMES_SEM_CARTEIRA = new Set(["diaria", "freelance", "produtividade", "autonomo", "pj"]);

/** "que aceitam sem experiência e para PCD" (sem o "qualquer"). */
const nomeDoJeito = (jeitos: readonly Jeito[]) => listaE(jeitos.map((j) => JEITOS[j]).filter(Boolean));

// Só o jeito, sem a função (21/11/2026; Marcelo, com "Freelancer conjunto Vera Cruz II" respondido com o anúncio de
// outra pessoa que também é freelancer: "tem que perguntar o que ela quer fazer como freelancer"): freelance, diária,
// home office, meio período e fim de semana dizem como, não o quê. Pergunta a função antes de buscar. O "primeiro
// emprego", o PCD e o "qualquer coisa" seguem com as vagas mais perto.
const JEITOS_QUE_PEDEM_A_FUNCAO: readonly Jeito[] = ["freelance", "diaria", "remoto", "meio_periodo", "fim_de_semana", "sem_carteira"];

/** A pergunta da função, com o jeito que ela pediu ("Que tipo de trabalho de freelance você procura?"). */
export function perguntaDaFuncao(jeitos: readonly Jeito[], comBairro: boolean) {
  const qual = JEITOS_QUE_PEDEM_A_FUNCAO.find((j) => jeitos.includes(j))!;
  return [
    `Que tipo de trabalho ${JEITOS[qual]} você procura? 😊`,
    `Me diz a função, como garçom, atendente, auxiliar de cozinha, diarista ou entregador${comBairro ? ", e o bairro onde mora" : ""}, que eu te mando as vagas ${JEITOS[qual]} perto de você.`,
  ].join("\n\n");
}
/** A última resposta foi essa pergunta: o jeito dela vale para a função que vier agora. */
export const PERGUNTOU_A_FUNCAO = /Que tipo de trabalho (de freelance|de diária|home office|de meio período|de fim de semana) você procura/;

/**
 * Quem escreveu como quem procura trabalho, não como quem contrata ("Sou freelancer, comunicativa…", "Procuro emprego
 * de…"): o anúncio fica fora das vagas mandadas pelo WhatsApp.
 */
export function pareceQuemProcura(titulo: string) {
  return /^(eu )?(sou|estou (procurando|em busca|a procura)|procuro (emprego|trabalho|vaga|servico|oportunidade)|busco (emprego|trabalho|vaga|oportunidade)|preciso de (emprego|trabalho)|faco (diarias?|freelas?|bicos?))\b/.test(
    simples(titulo).trim(),
  );
}

type BuscaDeVagas = {
  texto: string;
  funcoes?: string[];
  parecidas?: string[];
  categoria: string;
  jeito?: Jeito[];
  /** o que a pessoa contou na conversa (as mensagens dela): com ele, a IA escolhe as vagas (escolherVagasComIA) */
  relato?: string | null;
};

/** Até quando o Haiku escolhe junto, para comparar (migração 20270924120000). */
const COMPARAR_ESCOLHA_ATE = "2026-12-08T03:00:00Z";
const MODELO_COMPARADO = "claude-haiku-5-5";

const ESQUEMA_DA_ESCOLHA = {
  nome: "escolha_de_vagas",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["vagas", "abertura"],
    properties: {
      vagas: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["n", "exata"],
          properties: { n: { type: "integer" }, exata: { type: "boolean" } },
        },
      },
      abertura: { type: "string" },
    },
  },
};

/** Quem lidera, pelo que contou, e os cargos de liderança que entram na lista da escolha. */
const LIDERANCA = /(?<!\p{L})(gerente|subgerente|supervisor|supervisora|encarregad[oa]|coordenador|coordenadora|l[ií]der|chefe)(?!\p{L})/iu;
const TERMOS_DE_LIDERANCA = ["supervisor", "encarregado", "gerente", "líder", "coordenador"];

/**
 * O nível (10/12/2026; o Junior, gerente de restaurante, loja ou produção, recebeu primeiro "Auxiliar de produção de
 * padaria" porque era a mais perto; Marcelo: "foi ruim"): a quem lidera, só vagas de liderança.
 *
 * A IA escolhe as vagas (24/11/2026; Marcelo, com a estudante de recursos humanos que foi supervisora de call center e
 * só recebeu "supervisor comercial", com "Assistente de recursos humanos" no ar perto dela: "quero o máximo de
 * inteligência e resolução"). A busca pelas palavras junta as vagas no ar perto dela e das funções que ela disse (até
 * 50); a IA lê tudo o que ela contou e escolhe as que mais combinam, da melhor para a pior, com a frase que apresenta.
 * Em Admin › IA, o uso "Busca do WhatsApp: escolher as vagas" liga, desliga e tem o seu modelo. Sem resposta, null (vale
 * a busca pelas palavras).
 */
async function escolherVagasComIA<A extends { id: string; titulo: string; bairro: string | null; cidade: string | null; distancia_km?: number | null }>(
  relato: string,
  funcoes: string[],
  lista: A[],
  max: number,
  linha: (a: A) => string,
  /** as vagas desta busca que já foram nesta conversa (o título e o lugar): não estão na lista */
  jaForam: string[] = [],
): Promise<{ escolhidas: { a: A; exata: boolean }[]; abertura: string } | null> {
  if (!lista.length || !relato.trim()) return null;
  const modelo = await modeloDoAtendimento();
  if (!modelo) return null;
  const sistema = `Você escolhe vagas para uma pessoa que procura trabalho e conversa com o Publike pelo WhatsApp (vagas em ${ONDE_FUNCIONA}). Leia tudo o que ela contou: o que faz, o que já fez, o que estuda, onde mora e o jeito de trabalho que pediu. Escolha da lista de vagas no ar até ${max} que mais combinam com ela, da melhor para a pior, pelo número. Valem: a função que ela pediu ou faz; o que a experiência dela permite fazer de verdade (o mesmo cargo em outro nível, a mesma área); o que ela estuda (o estágio da área e o cargo de entrada da área, como assistente). Respeite o nível: a quem já é gerente, supervisor, encarregado, coordenador, líder ou chefe, não ofereça vaga de entrada (auxiliar, ajudante, operador, atendente, vendedor), nem perto de casa; para essa pessoa valem cargos de liderança da mesma área ou de áreas próximas (encarregado, supervisor, líder, subgerente, gerente, coordenador), mesmo mais longe. Não escolha vaga só porque divide uma palavra com o que ela disse, nem vaga que pede formação que ela não tem. Entre duas tão boas, a mais perto. Se nenhuma combinar de verdade, devolva "vagas" vazio. "exata": true quando a vaga é do que ela pediu ou faz; false quando é uma oportunidade parecida. "abertura": uma frase curta, simpática e honesta, em português do Brasil, sem emoji, que apresenta as vagas escolhidas; quando nenhuma é do que ela pediu, diga isso antes (por exemplo: "Agora não achei vaga de supervisor de call center, mas separei estas que combinam com a sua experiência e com o seu curso de RH:"). As vagas que já mandei antes nesta conversa, quando vierem na mensagem, não estão na lista e não vão de novo: nunca diga que não achou vaga de uma função que aparece entre elas; diga que estas são outras, além das que já mandei. Não diga o nome dela, não prometa nada e não cite vaga fora da lista.`;
  const queJaForam = jaForam.length
    ? `\n\nAs vagas que já mandei antes nesta conversa (não estão na lista):\n${jaForam.map((t) => `- ${t}`).join("\n")}`
    : "";
  const mensagem = `O que ela contou:\n${relato.slice(0, 1500)}\n\nO que ela procura, nas palavras da busca: ${funcoes.join(", ") || "não disse"}\n\nAs vagas no ar:\n${lista.map((a, i) => `${i + 1}. ${linha(a)}`).join("\n")}${queJaForam}`;
  const pedir = async (uso: "whatsapp_escolher_vagas" | "whatsapp_escolher_vagas_comparar", m: string, fixo: boolean) => {
    const inicio = Date.now();
    const r = await chamarIA({ uso, modelo: m, modeloFixo: fixo, sistema, mensagem, maxTokens: 400, esquema: ESQUEMA_DA_ESCOLHA, tempoLimite: 15_000 });
    const j = lerJson<{ vagas: { n: number; exata: boolean }[]; abertura: string }>(r.texto);
    const vistas = new Set<number>();
    const escolhidas: { a: A; exata: boolean }[] = [];
    for (const v of j.vagas ?? []) {
      const i = Math.trunc(Number(v.n)) - 1;
      if (i < 0 || i >= lista.length || vistas.has(i) || escolhidas.length >= max) continue;
      vistas.add(i);
      escolhidas.push({ a: lista[i], exata: v.exata === true });
    }
    const abertura = String(j.abertura ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
    return { escolhidas, abertura, modelo: r.modelo, ms: Date.now() - inicio };
  };
  // a comparação (migração 20270924120000): até COMPARAR_ESCOLHA_ATE, outro modelo escolhe junto, ao mesmo tempo, só
  // para guardar lado a lado (o Haiku, ou o escolhido em Admin › IA para a comparação); a pessoa recebe a do modelo de
  // Admin › IA para a escolha
  const comparar = Date.now() < Date.parse(COMPARAR_ESCOLHA_ATE);
  const [principal, outra] = await Promise.all([
    pedir("whatsapp_escolher_vagas", modelo, false).catch((erro) => {
      console.error("Publike: a IA não escolheu as vagas:", erro instanceof Error ? erro.message : erro);
      return null;
    }),
    comparar ? pedir("whatsapp_escolher_vagas_comparar", MODELO_COMPARADO, false).catch(() => null) : Promise.resolve(null),
  ]);
  if (comparar) {
    const acesso = acessoFila();
    const resumo = (x: typeof principal) => x?.escolhidas.map((e) => ({ titulo: e.a.titulo, exata: e.exata, lugar: [e.a.bairro, e.a.cidade].filter(Boolean).join(", ") })) ?? null;
    if (acesso && (principal || outra) && principal?.modelo !== outra?.modelo)
      await acesso.cliente
        .rpc("servidor_guardar_escolha_de_vagas", {
          p_chave: acesso.chave,
          p_dados: {
            relato: relato.slice(0, 2000),
            opcoes: lista.length,
            modelo: principal?.modelo ?? null,
            ms: principal?.ms ?? null,
            escolhidas: resumo(principal) ?? [],
            abertura: principal?.abertura ?? null,
            modelo_comparado: outra?.modelo ?? null,
            ms_comparado: outra?.ms ?? null,
            escolhidas_comparado: resumo(outra),
            abertura_comparada: outra?.abertura ?? null,
          } as unknown as Json,
        })
        .then(({ error }) => {
          if (error && error.code !== "PGRST202") console.error("Publike: a comparação da escolha não ficou guardada:", error.message);
        });
  }
  return principal ? { escolhidas: principal.escolhidas, abertura: principal.abertura } : null;
}

/**
 * As vagas no ar para o que a pessoa disse, em linhas com o link, e a frase que as apresenta. Sem função (a
 * localização que ela mandou), as mais perto. Sem nada, null.
 */
async function procurarVagas(
  busca: BuscaDeVagas,
  onde: {
    local?: Local | null;
    ponto?: { lat: number; lng: number } | null;
  } = {},
  /** quantas vagas cabem nesta resposta (o que sobra das do dia) */
  max = 4,
  /** as vagas já mandadas nesta conversa: não vão de novo ("Tem mais vagas", 20/11/2026) */
  jaMandadas: ReadonlySet<string> = new Set(),
  /** as funções que ela disse e não tinham vaga no ar (Admin › Procuradas sem vaga, migração 20270822120000) */
  anotarSemVaga?: (funcoes: string[]) => void,
  /**
   * Só as vagas que combinam (as do currículo salvo, mandarVagasDoCurriculo): sem as de outras funções do "ninguém
   * sai sem vaga", e a IA que diz que nenhuma combina vale (sem ela, ficam as da função e as parecidas)
   */
  soQueCombina = false,
) {
  const centro = onde.ponto ?? (onde.local ? pontoDoLocal(onde.local) : null);
  // o bairro que não reconhecemos: o ponto é o centro da cidade, e "a menos de 1 km" seria do Setor Central
  const centroDaCidade = !onde.ponto && Boolean(onde.local && !onde.local.ponto && !onde.local.centro && !onde.local.regiao);
  // perto: o ponto que ela mandou, ou o bairro primeiro, depois a região e a cidade (quem corta é o raio)
  const perto = onde.ponto
    ? { p_lat: onde.ponto.lat, p_lng: onde.ponto.lng, p_raio_km: 30, p_ordem: "perto", p_por_distancia: true }
    : onde.local && centro
      ? {
          p_lat: centro.lat,
          p_lng: centro.lng,
          p_raio_km: 40,
          p_ordem: "perto",
          p_cidade: onde.local.cidade,
          p_bairro: onde.local.bairro || null,
          p_bairros_regiao: onde.local.regiao ? chavesDaRegiao(onde.local.regiao) : null,
          p_regiao: onde.local.regiao,
        }
      : { p_raio_km: 60, p_ordem: "recentes" };
  // longe: as cidades em volta, da mais perto para a mais longe (sem lugar, em volta de Goiânia)
  const longe = { ...(centro ? { p_lat: centro.lat, p_lng: centro.lng } : {}), p_raio_km: 100, p_ordem: "perto", p_por_distancia: true };
  type Anuncio = {
    id: string;
    titulo: string;
    bairro: string | null;
    cidade: string | null;
    distancia_km?: number | null;
    /** a vaga confidencial vem sem ele */
    autor_id?: string | null;
  } & Parameters<typeof valorDoAnuncio>[0];
  // o jeito pedido; sem vaga nenhuma desse jeito, a busca solta o jeito e diz isso (20/11/2026; Marcelo, com "auxiliar
  // de serviços gerais de diária" sem resposta e duas vagas de auxiliar de serviços gerais com carteira no ar)
  const jeitosPedidos = (busca.jeito ?? []).filter((j) => j !== "qualquer");
  let jeitos = jeitosPedidos;
  let semOJeito = false;
  const semCarteira = jeitosPedidos.includes("sem_carteira");
  const soltarOJeito = () => {
    // "sem carteira" não se solta: as vagas de carteira assinada são as que ela recusou
    if (semOJeito || !jeitos.length || semCarteira) return false;
    jeitos = [];
    semOJeito = true;
    return true;
  };
  // as vagas marcadas como preenchidas: no site, continuam no ar com a marca "Vaga preenchida" (migração
  // 20261019150000); aqui não há marca, e o toque na vaga respondia "já foi preenchida" (14/12/2026: uma Recepcionista
  // preenchida em 19/10 ainda ia nas listas; em 30 dias, 31 toques ouviram isso). Lidas uma vez por busca
  let preenchidas: Promise<Set<string>> | null = null;
  const vagasPreenchidas = () =>
    (preenchidas ??= (async () => {
      const { data, error } = await criarClientePublico()
        .from("anuncios")
        .select("id")
        .eq("tipo", "vaga")
        .eq("status", "ativo")
        .not("preenchida_em", "is", null)
        .limit(1000);
      return new Set(error ? [] : (data ?? []).map((x) => x.id));
    })());
  // quem não responde (a régua do "Para você", pontosDeResposta): as vagas dessa conta vão para o fim da lista, sem
  // sair dela (15/12/2026, claude/plano-filtro-antes-do-whatsapp.md, Parte 3). Cada conta é lida uma vez por busca;
  // na falha, ninguém desce
  const naoResponde = new Map<string, boolean>();
  const quemRespondePrimeiro = async <T extends { autor_id?: string | null }>(lista: T[]) => {
    const faltam = [...new Set(lista.flatMap((a) => (a.autor_id && !naoResponde.has(a.autor_id) ? [a.autor_id] : [])))];
    if (faltam.length) {
      const { data, error } = await criarClientePublico().rpc("resposta_de_quem_publica", { p_autores: faltam });
      const descem = new Set(
        (error ? [] : (data ?? [])).filter((r) => pontosDeResposta(lerResposta(r)) < 0).map((r) => r.autor_id),
      );
      for (const id of faltam) naoResponde.set(id, descem.has(id));
    }
    const desce = (a: T) => Boolean(a.autor_id && naoResponde.get(a.autor_id));
    return lista.some(desce) ? [...lista.filter((a) => !desce(a)), ...lista.filter(desce)] : lista;
  };
  const tentar = async (
    texto: string | null,
    lugar: Record<string, unknown>,
    categoria: string | null = null,
    /** o programa (jovem aprendiz, estágio, trainee): a busca pelo regime da vaga */
    programa: Programa | null = null,
  ) => {
    const regime = programa ?? (jeitos.includes("diaria") ? "diaria" : jeitos.includes("freelance") ? "freelance" : null);
    const foraDaLista = vagasPreenchidas();
    const { data, error } = await criarClientePublico().rpc("buscar_anuncios", {
      ...lugar,
      p_tipo: "vaga",
      p_texto: texto,
      p_categoria: categoria,
      p_regime: regime,
      // as que já foram nesta conversa ocupam lugar na lista: ela cresce com elas, para o "Outras" achar as seguintes
      p_limite: jeitos.length || semCarteira ? 60 : Math.min(60, 20 + jaMandadas.size),
    } as never);
    const fora = await foraDaLista;
    const lista = ((error ? [] : (data ?? [])) as unknown as (Anuncio & Vinda)[]).filter(
      (a) => !pareceQuemProcura(a.titulo) && !fora.has(a.id),
    );
    // quem não quer carteira assinada não recebe vaga CLT nem quando a busca solta o jeito (10/12/2026: "Não quero
    // assinar carteira" recebeu três vagas CLT)
    const filtro = semCarteira && !jeitos.includes("sem_carteira") ? [...jeitos, "sem_carteira" as const] : jeitos;
    if (!filtro.length || !lista.length) return quemRespondePrimeiro(lista);
    // o que a busca não traz (a experiência, PCD, o modelo e a jornada), para o filtro do jeito
    const { data: mais } = await criarClientePublico()
      .from("anuncios")
      .select("id, experiencia, pcd, modelo, jornada, regime")
      .in(
        "id",
        lista.map((a) => a.id),
      );
    const porId = new Map(((mais ?? []) as ({ id: string } & Vinda)[]).map((x) => [x.id, x]));
    return quemRespondePrimeiro(lista.filter((a) => vagaDoJeito({ ...a, ...porId.get(a.id) }, filtro)));
  };

  /** `km`: das mais perto, de qualquer função (a distância vai na linha) */
  type Achada = { a: Anuncio; termo: string; parecida: boolean; longe: boolean; outras?: boolean; km?: boolean };
  const achadas: Achada[] = [];
  const ids = new Set<string>(jaMandadas);
  // as da função que ficaram de fora por já terem ido: "já te mandei as vagas de..."
  let repetidas = 0;
  // as funções (as que ela disse) que só tinham vagas que já foram
  const funcoesRepetidas = new Set<string>();
  // as parecidas (a mesma área, as da IA) que só tinham vagas que já foram: na busca de novo, não vira "outras funções"
  const parecidasQueForam = new Set<string>();
  // de cada termo, uma por vez (as duas funções que a pessoa disse aparecem), até caber
  const juntar = async (
    termos: string[],
    lugar: Record<string, unknown>,
    parecida: boolean,
    eLonge: boolean,
    combina: (titulo: string, termo: string) => boolean = tituloDaFuncao,
  ) => {
    if (achadas.length >= max || !termos.length) return;
    const listas = await Promise.all(
      termos.map(async (t) => ({ t, l: (await tentar(t, lugar)).filter((a) => combina(a.titulo, t)) })),
    );
    for (let i = 0; achadas.length < max && listas.some((x) => x.l.length > i); i++)
      for (const { t, l } of listas) {
        const a = l[i];
        if (a && !parecida && jaMandadas.has(codigoDaVaga(a.id))) {
          repetidas++;
          funcoesRepetidas.add(equivalentes.get(t) ?? t);
        }
        if (a && parecida && jaMandadas.has(codigoDaVaga(a.id))) parecidasQueForam.add(t);
        if (!a || ids.has(codigoDaVaga(a.id)) || achadas.length >= max) continue;
        ids.add(codigoDaVaga(a.id));
        achadas.push({ a, termo: t, parecida, longe: eLonge });
      }
  };

  const funcoes = unicos((busca.funcoes?.length ? busca.funcoes : [busca.texto]).map(funcaoSemJeito), 3);
  // sem função: as mais perto (ou as mais novas), do jeito pedido; com o jeito, também nas cidades em volta
  // sem função: as vagas mais perto dela, de qualquer função, aumentando o raio até caber (20/11/2026; Marcelo, com a
  // conversa em que a pessoa disse o bairro e "não sei qual vaga tá disponível" e o Publike perguntou a função duas
  // vezes: "precisa entender e enviar vagas genéricas mais próximas e ir aumentando o raio"). Sem lugar, as mais novas.
  const RAIOS_KM = [3, 8, 15, 30, 60, 100];
  const ehPrograma = (a: Anuncio & Vinda) =>
    ["aprendiz", "estagio", "trainee"].includes(a.regime ?? "") || /\b(estagi|aprendiz|trainee)/.test(simples(a.titulo));
  const semFuncao = async (semProgramas = false) => {
    const categoria = CATEGORIAS.some((c) => c.slug === busca.categoria) ? busca.categoria : null;
    const serve = (a: Anuncio & Vinda) => !semProgramas || !ehPrograma(a);
    const juntarPerto = async (cat: string | null) => {
      if (!centro) {
        // as que já foram saem antes do corte: cortadas depois, com poucas vagas sobrando no dia, elas ocupavam os
        // lugares, e cada "Outras" trazia menos, até o "não achei vaga no ar" com vagas no ar (17/12/2026, a Emy: as 4
        // vagas novas do dia, de quem desce na lista, nunca chegaram)
        for (const a of (await tentar(null, perto, cat)).filter(serve))
          if (!ids.has(codigoDaVaga(a.id)) && achadas.length < max) {
            ids.add(codigoDaVaga(a.id));
            achadas.push({ a, termo: "", parecida: false, longe: false });
          }
        return;
      }
      for (const raio of RAIOS_KM) {
        if (achadas.length >= max) return;
        const l = await tentar(null, { p_lat: centro.lat, p_lng: centro.lng, p_raio_km: raio, p_ordem: "perto", p_por_distancia: true }, cat);
        for (const a of l.filter(serve)) {
          if (achadas.length >= max) break;
          if (ids.has(codigoDaVaga(a.id))) continue;
          ids.add(codigoDaVaga(a.id));
          achadas.push({ a, termo: "", parecida: false, longe: (a.distancia_km ?? 0) > 15, km: true });
        }
      }
    };
    if (categoria) await juntarPerto(categoria);
    if (!achadas.length) await juntarPerto(null);
  };
  // o nome equivalente → a função que a pessoa disse
  const equivalentes = new Map<string, string>();
  // a função que ela disse, perto e nas cidades em volta, e o mesmo trabalho com outro nome (assistente, auxiliar,
  // ajudante), para as que não acharam nada
  const daFuncao = async () => {
    await juntar(funcoes, perto, false, false);
    await juntar(funcoes, longe, false, true);
    for (const f of funcoes.filter((f) => !achadas.some((x) => x.termo === f)))
      for (const e of funcoesEquivalentes(f))
        if (!funcoes.some((g) => simples(g) === simples(e)) && !equivalentes.has(e)) equivalentes.set(e, f);
    // até 8: duas funções com outros nomes cada ("diarista": doméstica, empregada...; "cuidadora": cuidador...)
    const eqs = [...equivalentes.keys()].slice(0, 8);
    await juntar(eqs, perto, false, false);
    await juntar(eqs, longe, false, true);
  };
  // sem a função: a função mais curta, o mesmo cargo em outro nível, a mesma área e as parecidas da IA
  const vizinhas = async () => {
    const semNada = funcoes.filter((f) => !achadas.some((x) => x.termo === f || equivalentes.get(x.termo) === f));
    const curtas = unicos(
      semNada.flatMap((f) => [funcaoSemComplemento(f), funcaoCurta(f)]).filter((c) => c && !funcoes.some((f) => simples(f) === simples(c))),
      3,
    );
    await juntar(curtas, perto, false, false);
    await juntar(curtas, longe, false, true);
    if (achadas.length) return;
    // o mesmo cargo em outro nível da mesma área ("supervisor de logística": coordenador, gerente, encarregado de
    // logística), antes das parecidas (19/11/2026; Marcelo: "Tem vaga pra coordenador de logística")
    const areas = unicos(funcoes.map(areaDaLideranca), 3);
    await juntar(areas, perto, true, false, tituloDeLideranca);
    await juntar(areas, longe, true, true, tituloDeLideranca);
    if (achadas.length) return;
    // a mesma área, pela lista do Publike (faxineira → serviços gerais, limpeza, zelador...), antes das da IA
    const ja = new Set([...funcoes, ...curtas, ...equivalentes.keys()].map(simples));
    const daArea = unicos(funcoes.flatMap(termosDaArea), 6).filter((t) => !ja.has(simples(t)));
    await juntar(daArea, perto, true, false);
    await juntar(daArea, longe, true, true);
    if (achadas.length) return;
    const parecidas = unicos(busca.parecidas ?? [], 4).filter((p) => !ja.has(simples(p)) && !daArea.some((t) => simples(t) === simples(p)));
    await juntar(parecidas, perto, true, false);
    await juntar(parecidas, longe, true, true);
  };
  // jovem aprendiz, estágio, trainee: pelo regime; sem vaga do programa pedido, os outros programas
  let outroPrograma: Programa | null = null;
  const programas = funcoes.map((f) => ({ f, p: programaDe(f) })).filter((x): x is { f: string; p: Programa } => Boolean(x.p));
  if (funcoes.length && programas.length === funcoes.length) {
    // o programa já é de quem está começando: o "sem experiência" não corta nada
    jeitos = jeitos.filter((j) => j !== "sem_experiencia");
    const doPrograma = async (p: Programa, termo: string, parecida: boolean) => {
      for (const [lugar, eLonge] of [[perto, false], [longe, true]] as const)
        for (const a of await tentar(null, lugar, null, p)) {
          if (achadas.length >= max) return;
          if (ids.has(codigoDaVaga(a.id))) {
            if (!parecida && jaMandadas.has(codigoDaVaga(a.id))) repetidas++;
            continue;
          }
          ids.add(codigoDaVaga(a.id));
          achadas.push({ a, termo, parecida, longe: eLonge });
        }
    };
    for (const { f, p } of programas) await doPrograma(p, f, false);
    if (!achadas.length && !repetidas)
      for (const p of (["aprendiz", "estagio", "trainee"] as const).filter((x) => !programas.some((y) => y.p === x))) {
        await doPrograma(p, NOME_DO_PROGRAMA[p], true);
        if (achadas.length) {
          outroPrograma = p;
          break;
        }
      }
  }
  if (achadas.length || (programas.length && repetidas)) {
    // achou pelo programa (ou as do programa já foram todas)
  } else if (!funcoes.length) {
    if (!soQueCombina) {
      await semFuncao();
      if (!achadas.length && soltarOJeito()) await semFuncao();
    }
  } else {
    // a função primeiro, com o jeito e depois sem ele: "auxiliar de serviços gerais" com carteira vem antes de uma
    // parecida de diária
    await daFuncao();
    if (!achadas.length && soltarOJeito()) await daFuncao();
    // a função não tem vaga nova (ou já foram todas) e ela pediu diária ou freelance: as outras vagas desse jeito, da
    // mesma área e depois de qualquer função, vêm antes das parecidas de carteira assinada (22/11/2026; Marcelo, com
    // "Não tem diária?" de uma diarista respondido com vagas de serviços gerais CLT e 4 vagas de diária no ar: "tem
    // diária sim")
    if (!achadas.length && semOJeito && jeitosPedidos.some((j) => j === "diaria" || j === "freelance")) {
      jeitos = jeitosPedidos;
      semOJeito = false;
      await vizinhas();
      if (!achadas.length && !soQueCombina) {
        await semFuncao(true);
        for (const x of achadas) {
          x.parecida = true;
          x.outras = true;
        }
      }
      if (!achadas.length) {
        jeitos = [];
        semOJeito = true;
      }
    }
    if (!achadas.length) await vizinhas();
    if (!achadas.length && soltarOJeito()) {
      await daFuncao();
      if (!achadas.length) await vizinhas();
    }
    // nada da função nem parecido: as vagas mais perto, de outras funções (é o nosso maior funil: ninguém sai sem vaga
    // quando tem vaga no ar), ditas assim
    // (21/11/2026; Marcelo, com "zelador" procurado de novo: as de serviços gerais e limpeza já tinham ido, e vieram
    // estágio de contábeis e assistente administrativo: "não faz sentido") as parecidas que já foram não abrem as
    // outras funções; e as outras não trazem estágio, aprendiz nem trainee, que ela não pediu
    if (!achadas.length && !repetidas && !parecidasQueForam.size && !soQueCombina) {
      await semFuncao(true);
      for (const x of achadas) {
        x.parecida = true;
        x.outras = !busca.jeito?.includes("qualquer");
      }
    }
  }
  // a IA escolhe entre as vagas no ar perto dela e das funções que ela disse (escolherVagasComIA); sem resposta, ou sem
  // nenhuma que combine, vale a busca pelas palavras
  let aberturaDaIA: string | null = null;
  if (busca.relato?.trim() && funcoes.length) {
    const termos = unicos([...funcoes, ...(busca.parecidas ?? []), ...funcoes.flatMap(termosDaArea)], 8);
    // as das funções e da área primeiro; as mais perto de qualquer função completam (a lista vai até 50: 04/12/2026, com
    // "TI" a busca de texto traz até "cortinas", e as de perto vinham antes e empurravam as de analista de sistemas)
    // quem lidera (gerente, supervisor, encarregado...): as vagas de liderança da região entram na lista, mesmo com outro
    // nome de cargo (10/12/2026; o Junior, gerente, recebeu auxiliar de produção, com "Supervisor comercial" e "Cozinheiro
    // líder" no ar, que a busca pelas palavras dele não trazia)
    const lidera = LIDERANCA.test(`${busca.relato} ${funcoes.join(" ")}`);
    const listas = await Promise.all([
      ...termos.map((t) => tentar(t, perto)),
      ...funcoes.map((t) => tentar(t, longe)),
      ...(lidera ? TERMOS_DE_LIDERANCA.map((t) => tentar(t, longe)) : []),
      tentar(null, perto),
    ]);
    const vistas = new Set<string>();
    const lista: Anuncio[] = [];
    // as que já foram e a busca achou de novo: a IA fica sabendo delas, para não dizer "não achei vaga de
    // recepcionista" logo depois de mandar duas (14/12/2026, a enfermeira)
    const queForam: string[] = [];
    for (const a of [...achadas.map((x) => x.a), ...listas.flat()]) {
      const c = codigoDaVaga(a.id);
      if (vistas.has(c)) continue;
      vistas.add(c);
      if (!jaMandadas.has(c)) {
        if (lista.length < 50) lista.push(a);
      } else if (queForam.length < 12)
        queForam.push([a.titulo, formatarLugar(a.bairro ?? "", a.cidade ?? "")].filter(Boolean).join(" · "));
    }
    const daCidade = (a: Anuncio) => !onde.local?.cidade || !a.cidade || simples(a.cidade) === simples(onde.local.cidade);
    const escolha = await escolherVagasComIA(
      busca.relato,
      funcoes,
      lista,
      Math.min(Math.max(1, max), 4),
      (a) =>
        [
          a.titulo,
          (a as Anuncio & Vinda).regime ? (REGIMES[(a as Anuncio & Vinda).regime as keyof typeof REGIMES]?.nome ?? (a as Anuncio & Vinda).regime) : null,
          valorDoAnuncio(a),
          [a.bairro, a.cidade].filter(Boolean).join(", "),
          centro && !centroDaCidade && a.distancia_km != null ? `a ${Math.max(1, Math.round(a.distancia_km))} km` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      queForam,
    );
    if (escolha?.escolhidas.length) {
      achadas.length = 0;
      for (const { a, exata } of escolha.escolhidas)
        achadas.push({
          a,
          termo: exata ? (funcoes.find((f) => tituloDaFuncao(a.titulo, f)) ?? a.titulo) : a.titulo,
          parecida: !exata,
          longe: !daCidade(a) || (a.distancia_km ?? 0) > 40,
        });
      aberturaDaIA = escolha.abertura || null;
      // as vagas da função que ela pediu já foram nesta conversa: a abertura diz isso, e as outras vêm como as que
      // combinam com a experiência dela (25/11/2026; Marcelo, com o Cleiton: "não pode repetir a sugestão de vaga, deve
      // informar que não tem e sugerir vagas correlacionadas")
      const jaForamTodas = funcoes.filter(
        (f) =>
          funcoesRepetidas.has(f) && !escolha.escolhidas.some((x) => x.exata && tituloDaFuncao(x.a.titulo, f)),
      );
      if (jaForamTodas.length)
        aberturaDaIA = escolha.escolhidas.some((x) => x.exata)
          ? `As vagas de ${listaE(jaForamTodas)} que estão no ar eu já te mandei. ${aberturaDaIA ?? ""}`.trim()
          : `As vagas de ${listaE(jaForamTodas)} que estão no ar eu já te mandei. Separei outras que combinam com a sua experiência: abra e veja se alguma te interessa.`;
    } else if (escolha && soQueCombina) {
      // a IA leu tudo e nenhuma combina: nada vai (as da busca pelas palavras seriam o chute que ela recusou)
      achadas.length = 0;
    }
  }
  if (!achadas.length && !repetidas && !parecidasQueForam.size) anotarSemVaga?.(funcoes);
  if (!achadas.length)
    return repetidas
      ? { jaForam: true as const, parecidas: [] as string[] }
      : parecidasQueForam.size
        ? { jaForam: true as const, parecidas: [...parecidasQueForam].slice(0, 3) }
        : null;

  // as de perto primeiro
  achadas.sort((x, y) => Number(x.longe) - Number(y.longe));
  const linha = ({ a, longe: eLonge, km: comKm }: Achada) => {
    const valor = valorDoAnuncio(a);
    const d = a.distancia_km;
    const km =
      (eLonge || comKm) && centro && !centroDaCidade && d != null
        ? d < 1
          ? comKm ? " (a menos de 1 km)" : ""
          : ` (a ${Math.round(d)} km)`
        : "";
    // longe, a cidade sempre aparece (Goiânia e Anápolis mostram só o bairro)
    const lugar = formatarLugar(a.bairro ?? "", a.cidade ?? "");
    const onde1 = eLonge && a.cidade && !lugar.includes(a.cidade) ? `${lugar}, ${a.cidade}` : lugar;
    return `• *${a.titulo}*${valor ? ` · ${valor}` : ""} · ${onde1}${km}\n${linkDaVaga(a.id)}`;
  };
  // a mensagem com botão vai até 1.024 letras: com links longos, cabem menos vagas. Uma de cada função primeiro (21/11/2026:
  // "caixa, repositor, auxiliar de padaria" voltou com caixa e repositor e "não achei vaga de auxiliar de padaria", com
  // ela no ar: a de padaria ficou de fora no corte do tamanho)
  const primeiras: Achada[] = [];
  for (const x of achadas) if (!primeiras.some((y) => y.termo === x.termo)) primeiras.push(x);
  const prioridade = [...primeiras, ...achadas.filter((x) => !primeiras.includes(x))];
  let n = Math.min(Math.max(1, max), 4, prioridade.length);
  while (n > 1 && prioridade.slice(0, n).map(linha).join("\n\n").length > 760) n--;
  const usadas = prioridade.slice(0, n).sort((x, y) => Number(x.longe) - Number(y.longe));
  const perto1 = usadas.filter((x) => !x.longe);
  const longe1 = usadas.filter((x) => x.longe);
  // a função que a pessoa disse, com vaga, de um jeito ou de outro (o termo, o outro nome ou o título da vaga)
  const daFuncaoDita = (f: string, x: Achada) =>
    x.termo === f || equivalentes.get(x.termo) === f || (!x.parecida && tituloDaFuncao(x.a.titulo, f));
  // as funções que têm vaga, mas não couberam nesta mensagem: ficam para o próximo pedido
  const naoCouberam = funcoes.filter((f) => !usadas.some((x) => daFuncaoDita(f, x)) && achadas.some((x) => daFuncaoDita(f, x)));
  const texto =
    (perto1.length && longe1.length
      ? `${perto1.map(linha).join("\n\n")}\n\nUm pouco mais longe:\n\n${longe1.map(linha).join("\n\n")}`
      : usadas.map(linha).join("\n\n")) +
    (naoCouberam.length ? `\n\nTambém tem vaga de ${listaE(naoCouberam)}: é só me pedir que eu mando.` : "");

  // a frase que apresenta
  const parecidas = usadas[0].parecida;
  const achados = unicos(usadas.map((x) => x.termo), 3);
  // sem vaga mesmo: nem nesta mensagem, nem entre as que não couberam
  const semNada = funcoes.filter(
    (f) =>
      !achadas.some((x) => daFuncaoDita(f, x)) &&
      !achados.some((t) => simples(t) === simples(f)) &&
      !funcoesRepetidas.has(f),
  );
  if (semNada.length) anotarSemVaga?.(semNada);
  // as da função que já foram, quando a função não aparece de novo agora
  const jaForam = funcoes.filter((f) => funcoesRepetidas.has(f) && !usadas.some((x) => x.termo === f || equivalentes.get(x.termo) === f));
  const aqui = onde.local ? " perto de você" : "";
  const doJeito = nomeDoJeito(jeitos);
  const jeito1 = doJeito ? ` ${doJeito}` : "";
  // o jeito que ela pediu e não tinha ("de diária"): entra no "não achei"
  const pedido = nomeDoJeito(jeitosPedidos);
  const jeitoNao = semOJeito && pedido ? ` ${pedido}` : jeito1;
  let abertura: string | null;
  const mais1 = jaMandadas.size ? "mais " : "";
  if (!funcoes.length && semOJeito && pedido)
    abertura = `Agora não achei vagas ${pedido}. Olha ${mais1 ? "mais " : "as "}vagas no ar${centro ? " mais perto de você, de todas as funções" : ""}:`;
  else if (!funcoes.length)
    abertura = doJeito
      ? !perto1.length && onde.local
        ? `Perto de você não achei vagas ${doJeito}, mas tem em outras cidades da região:`
        : `Olha as vagas ${doJeito}${aqui}:`
      : centro
        ? `Olha ${mais1 ? "mais " : "as "}vagas no ar mais perto de você, de todas as funções:`
        : `Olha ${mais1 ? "mais " : "as "}vagas que entraram no ar agora há pouco, de todas as funções:`;
  else if (outroPrograma)
    abertura = `Agora não tem vaga de ${listaE(funcoes)} no ar. Olha as de ${NOME_DO_PROGRAMA[outroPrograma]}, que também são para quem está começando:`;
  else if (usadas[0].outras && doJeito)
    // as do jeito pedido, de outras funções ("de diária")
    abertura = repetidas
      ? `As vagas de ${listaE(funcoes)}${jeito1} que estão no ar eu já te mandei. Olha as outras vagas${jeito1}${aqui}, de outras funções: abra e veja se alguma te interessa.`
      : `Agora não achei vaga de ${listaE(funcoes)}${jeito1}. Olha as vagas${jeito1}${aqui}, de outras funções: abra e veja se alguma te interessa.`;
  else if (usadas[0].outras)
    abertura = `Agora não achei vaga de ${listaE(funcoes)}${jeitoNao} nem parecida. Olha as vagas no ar mais perto de você, de outras funções: abra e veja se alguma te interessa.`;
  else if (parecidas)
    abertura = repetidas
      ? `As vagas de ${listaE(funcoes)}${jeito1} que estão no ar eu já te mandei. Separei outras que podem combinar com a sua experiência. Elas não são de ${listaE(funcoes)}: abra e veja se encaixam no seu perfil.`
      : `Agora não achei vaga de ${listaE(funcoes)}${jeitoNao} no ar. Separei outras vagas que podem combinar com a sua experiência. Elas não são de ${listaE(funcoes)}: abra e veja se encaixam no seu perfil.`;
  else {
    const nao = (jaForam.length ? `As vagas de ${listaE(jaForam)} eu já te mandei. ` : "") + (semNada.length
      ? `Agora não achei vaga de ${listaE(semNada)}${jeitoNao}. `
      : semOJeito && pedido
        ? `Agora não achei vaga de ${listaE(achados)} ${pedido}. `
        : "");
    abertura = !perto1.length
      ? `${nao}${onde.local ? `Perto de você não achei vaga de ${listaE(achados)}${jeito1}, mas tem em outras cidades da região:` : `Olha as vagas de ${listaE(achados)}${jeito1}:`}`
      : `${nao}Olha as vagas de ${listaE(achados)}${jeito1}${aqui}${achados.some((t) => equivalentes.has(t)) ? ", que é o mesmo tipo de trabalho" : ""}:`;
    // mais vagas, depois das que já foram
    if (repetidas && !semNada.length && !jaForam.length)
      abertura = !perto1.length && onde.local
        ? `Perto de você, as vagas de ${listaE(achados)}${jeito1} eu já te mandei. Olha mais nas cidades da região:`
        : `Olha mais vagas de ${listaE(achados)}${jeito1}${aqui}:`;
    // tudo perto, da função que ela disse e sem jeito: vale a frase da IA
    else if (!semNada.length && !longe1.length && !doJeito && !semOJeito && achados.every((t) => funcoes.includes(t))) abertura = null;
  }
  const p = new URLSearchParams({ tipo: "vaga" });
  if (aberturaDaIA ? funcoes[0] : achados[0]) p.set("q", aberturaDaIA ? funcoes[0] : achados[0]);
  return {
    texto,
    quantas: n,
    // a frase da IA, quando ela escolheu as vagas (já diz quando não é do que a pessoa pediu)
    // sem vaga do jeito pedido ("sem carteira assinada"), a frase da IA vem depois do aviso
    abertura: aberturaDaIA
      ? semOJeito && pedido
        ? `Agora não achei vaga ${pedido}${funcoes.length ? ` de ${listaE(funcoes)}` : ""}. ${aberturaDaIA}`
        : aberturaDaIA
      : abertura,
    /** só vagas de outras funções: o currículo vai junto */
    outras: Boolean(usadas[0].outras),
    mais: achadas.length > n || longe1.length ? { titulo: "Ver mais vagas", caminho: `/?${p}` } : null,
    /** as vagas da mensagem, na ordem (os botões do "Quer se candidatar?", migração 20270927120000) */
    vagas: usadas.map((x) => ({ id: x.a.id, titulo: x.a.titulo })),
  };
}

/**
 * A resposta da busca: `abertura` (a frase que apresenta; null quando vale a da IA) e `texto` (as vagas e o depois);
 * sem vaga nenhuma, só a abertura com o "não achei", e o botão das vagas.
 */
async function mensagemDaBusca(
  busca: Partial<Busca> | null | undefined,
  local: Local | null,
  restam: number,
  /** o que a pessoa escreveu: o jeito de trabalho que a IA não marcou ("primeiro emprego", "sou PCD") */
  textos: string[] = [],
  /** as vagas que já foram nesta conversa */
  jaMandadas: ReadonlySet<string> = new Set(),
  anotarSemVaga?: (funcoes: string[]) => void,
  /** toda função procurada, com vaga ou sem (Admin › Procuradas sem vaga, procura e oferta; migração 20270909120000) */
  anotarProcura?: (funcoes: string[]) => void,
  /** o que a pessoa contou (relatoDaPessoa): com ele, a IA escolhe as vagas */
  relato?: string,
  /** o aviso de vaga nova está ligado (migração 20271005120000): o "eu te aviso aqui" no lugar do "me chame de novo" */
  avisa = false,
) {
  const texto = busca?.texto?.trim().slice(0, 40) ?? "";
  const jeito = [...new Set([...(busca?.jeito ?? []).filter(ehJeito), ...jeitoDoTexto(`${texto} ${textos.join(" ")}`)])];
  const funcoes = unicos((busca?.funcoes?.length ? busca.funcoes : [texto]).map(funcaoSemJeito), 3);
  if (!funcoes.length && jeito.some((j) => JEITOS_QUE_PEDEM_A_FUNCAO.includes(j)))
    return { abertura: perguntaDaFuncao(jeito, !local), aberturaPadrao: "", texto: "", botao: null, quantas: 0 };
  if (funcoes.length) anotarProcura?.(funcoes);
  const vagas = await procurarVagas(
    { texto, funcoes, parecidas: busca?.parecidas ?? [], categoria: busca?.categoria ?? "todas", jeito, relato },
    { local },
    restam,
    jaMandadas,
    anotarSemVaga,
  );
  if (vagas && "jaForam" in vagas && vagas.parecidas?.length) {
    // as parecidas já foram (a busca de novo): diz isso, sem as vagas de outras funções
    const q = new URLSearchParams({ tipo: "vaga" });
    if (funcoes[0]) q.set("q", funcoes[0]);
    return {
      abertura: [
        `Agora não tem vaga de ${listaE(funcoes)} no ar, e as parecidas que estão no ar (de ${listaE(vagas.parecidas)}) eu já te mandei. ${
          avisa
            ? `Quando entrar vaga nova de ${listaE(funcoes)}${local ? " perto de você" : ""}, eu te aviso aqui.`
            : "Entram vagas novas todo dia: é só me chamar de novo."
        }`,
        "E se ainda não deixou o seu *currículo* no Publike, deixe: é grátis, leva uns 2 minutos, e você recebe o aviso quando entrar vaga que combina com você.",
      ].join("\n\n"),
      aberturaPadrao: "",
      texto: "",
      botao: LINKS.curriculo as Botao,
      quantas: 0,
    };
  }
  if (vagas && "jaForam" in vagas) {
    // "Tem mais vagas" (20/11/2026; Marcelo: "precisa responder melhor algumas perguntas"): todas as da função já foram,
    // e nem parecida tem. Diz isso, em vez do "não achei", e abre o caminho: outra função, o currículo e o site.
    const q = new URLSearchParams({ tipo: "vaga" });
    if (funcoes[0]) q.set("q", funcoes[0]);
    return {
      abertura: [
        `${ABERTURA_DAS_QUE_JA_FORAM} as vagas de ${listaE(funcoes)} no ar${local ? " perto de você e nas cidades em volta" : ""} agora. ${
          avisa && funcoes.length
            ? `Quando entrar vaga nova de ${listaE(funcoes)}, eu te aviso aqui.`
            : "Entram vagas novas todo dia: é só me chamar de novo."
        }`,
        "Quer ver de outra função? Me conta qual. 😊",
        "E se ainda não deixou o seu *currículo* no Publike, deixe: é grátis, leva uns 2 minutos, e você recebe o aviso quando entrar vaga que combina com você.",
      ].join("\n\n"),
      aberturaPadrao: "",
      texto: "",
      botao: LINKS.curriculo as Botao,
      quantas: 0,
    };
  }
  if (!vagas) {
    // sem vaga (20/11/2026; Marcelo: "a gente pode sugerir acessar a plataforma quando não tem vagas"): o currículo,
    // que as empresas acham por função e que faz o Publike avisar quando entrar vaga que combina, e as vagas do site
    const doJeito = nomeDoJeito(jeito.filter((j) => j !== "qualquer"));
    const qual = `${funcoes.length ? ` de ${listaE(funcoes)}` : ""}${doJeito ? `${funcoes.length ? "" : "s"} ${doJeito}` : ""}`;
    const q = new URLSearchParams({ tipo: "vaga" });
    if (funcoes[0]) q.set("q", funcoes[0]);
    return {
      abertura: [
        `Agora não achei vaga${qual} no ar${local ? ", nem perto de você nem nas cidades em volta" : ""}. ${
          avisa && funcoes.length
            ? `Quando entrar vaga de ${listaE(funcoes)}${local ? " perto de você" : ""}, eu te aviso aqui no WhatsApp.`
            : "Entram vagas novas todo dia."
        }`,
        "Enquanto isso, deixe o seu *currículo* no Publike: é grátis e leva uns 2 minutos. As empresas da região procuram candidatos por função e chamam direto, e você recebe o aviso quando entrar vaga que combina com você.",
        `Ver todas as vagas no ar: ${link(`/?${q}`)}`,
      ].join("\n\n"),
      aberturaPadrao: "",
      texto: "",
      botao: LINKS.curriculo as Botao,
      quantas: 0,
    };
  }
  // só de outras funções: o currículo, para as empresas acharem a função dela e para o aviso da vaga que combina
  const curriculo = vagas.outras
    ? "\n\nE deixe o seu *currículo* no Publike: é grátis, leva uns 2 minutos, e você recebe o aviso quando entrar vaga que combina com você."
    : !funcoes.length
      ? `\n\n${local ? PEDIR_A_FUNCAO_DEPOIS : PEDIR_FUNCAO_E_BAIRRO_DEPOIS}`
      : "";
  return {
    abertura: vagas.abertura,
    /** a frase quando não vale a da IA (a busca de novo) */
    aberturaPadrao: `Olha as vagas de ${listaE(funcoes)}${local ? " perto de você" : ""}:`,
    texto: `${vagas.texto}\n\n${depoisDasVagas(restam - vagas.quantas)}${curriculo}`,
    botao: (vagas.outras ? LINKS.curriculo : (vagas.mais ?? (restam - vagas.quantas <= 0 ? LINKS.vagas : null))) as Botao | null,
    quantas: vagas.quantas,
    vagas: vagas.vagas,
    /** as funções do aviso de vaga nova (o "eu te aviso aqui" depois das vagas, na primeira vez) */
    avisa: avisa && funcoes.length ? { funcoes, perto: Boolean(local) } : null,
  };
}

/**
 * O aviso de vaga nova vale para esta conversa? (migração 20271005120000): ligado, a conversa não disse PARAR e, no modo
 * de teste, o número está na lista. Sem a migração, não: o texto fica o de antes ("é só me chamar de novo").
 */
async function avisoDeVagaLigado(banco: ClienteBanco, chave: string, conversa: string) {
  const { data, error } = await banco.rpc("servidor_avisos_de_vaga_ligado", { p_chave: chave, p_conversa: conversa });
  return !error && data === true;
}

/** O "eu te aviso aqui" (o aviso de vaga nova), uma vez por conversa: a marca acha a promessa de antes. */
const MARCA_DA_PROMESSA = "Quando entrar vaga";
export function prometerAviso(funcoes: string[], perto = true) {
  return `🔔 ${MARCA_DA_PROMESSA} nova de ${listaE(funcoes)}${perto ? " perto de você" : ""}, eu te aviso aqui. Para não receber, é só escrever PARAR.`;
}
export const jaPrometeuAviso = (historico: { de: string; texto: string }[]) =>
  historico.some((m) => m.de !== "pessoa" && m.texto.includes(MARCA_DA_PROMESSA));

/** O parágrafo do currículo nas mensagens das vagas (o "deixe o seu currículo no Publike", com o botão do site). */
const PARAGRAFO_DO_CURRICULO =
  /(E se ainda não deixou o seu \*currículo\* no Publike|Enquanto isso, deixe o seu \*currículo\* no Publike|E deixe o seu \*currículo\* no Publike)[^\n]*/;
/**
 * Com o currículo pelo WhatsApp ligado, o convite diz que dá para montar aqui, falando (22/11/2026; Marcelo, com o "deixe
 * o seu currículo" e o botão do site: "não deveria deixar claro que pode ser falando?"), com o botão Montar meu currículo.
 */
export const CONVITE_CURRICULO_FALANDO =
  "Ainda não tem currículo? Eu monto com você aqui mesmo, *falando*: é só mandar áudio, sem precisar digitar. É grátis e leva uns 5 minutos. As empresas escolhem pelo currículo: quem conta o que já fez aparece primeiro. Toque em *Montar meu currículo*.";

/**
 * Quem é da área contábil, fiscal, DP ou financeiro (27/11/2026; Marcelo: "queria que os perfis mais qualificados também
 * chegassem"): em geral já tem o currículo em PDF. O convite pede o arquivo primeiro; montar conversando fica de opção.
 */
export const CONVITE_CURRICULO_PDF =
  "Tem o seu currículo em *PDF*? Mande aqui mesmo: eu leio e monto o seu perfil no Publike, para os escritórios e as empresas da região acharem você. Não tem o arquivo? Toque em *Montar meu currículo* e eu monto com você, conversando.";

/**
 * O currículo que acabou de ser lido do arquivo e ainda espera o *Conferir e salvar* (29/11/2026; Warley mandou o PDF,
 * recebeu a prévia e, na mensagem seguinte, ouviu "Ainda não tem currículo? Eu monto com você"). Em vez do convite de
 * montar, o lembrete de salvar.
 */
export const previaDoCurriculoPendente = (historico: { de: string; texto: string }[]) => {
  const i = historico.findLastIndex((x) => x.de !== "pessoa" && x.texto.includes("Li o seu currículo!"));
  return i >= 0 && historico.length - i <= 12;
};
export const ABERTURA_DAS_QUE_JA_FORAM = "Essas que te mandei são todas";
export const NAO_ENTENDI_DEPOIS_DAS_QUE_JA_FORAM =
  "Desculpe, acho que não entendi o que você precisa. 🙏 Se for sobre uma vaga, me diga o nome dela que eu te explico. Se quiser vagas de outra função, me conta qual. E se preferir falar com uma pessoa da equipe, é só escrever *equipe*.";
export const LEMBRETE_DE_SALVAR =
  "📄 O seu currículo já está lido: falta só tocar em *Conferir e salvar*, na mensagem em que eu mostrei o que entendi. Aí as empresas da região já te acham.";

/**
 * Quem já mandou ou montou o currículo nesta conversa, em qualquer dia (10/12/2026, a Neuzirene: mandou o PDF num dia e,
 * no outro, ouviu "Ainda não tem currículo?" e a pergunta "Quer que eu monte o seu currículo agora?"; respondeu "o que eu
 * enviei pra você não serve, não?"). Sem o convite de montar: o lembrete de salvar, que vale também para quem já salvou.
 */
export const curriculoJaVeio = (historico: { de: string; texto: string }[]) =>
  historico.some(
    (x) => x.de !== "pessoa" && (x.texto.includes("Li o seu currículo!") || x.texto.includes(MARCAS_DO_CURRICULO.previa)),
  );
export const LEMBRETE_SE_NAO_SALVOU =
  "📄 O seu currículo eu já tenho aqui. Se ainda não salvou, toque em *Conferir e salvar*, na mensagem em que eu mostrei o seu currículo: aí as empresas da região já te acham.";

/**
 * A pergunta sobre a vaga da candidatura que acabou de sair: "Qual o endereço", "Que vaga", "Qual a empresa" (29/11/2026;
 * Warley, depois de se candidatar pelo aviso, perguntou isso e ouviu duas vezes "Essas que te mandei são todas as
 * vagas…"; saiu dizendo que as vagas eram falsas). Só vale logo depois da candidatura e para mensagem curta.
 */
export const PERGUNTA_DA_VAGA =
  /(?<!\p{L})(endere[cç]o|localiza[cç][aã]o|onde (fica|é|e|que fica|vai ser|ela fica)|fica onde|que vaga|qual (é |e )?(a )?vaga|qual (é |e )?(a |o )?(empresa|lugar|local)|que empresa|nome da empresa|onde é a vaga)(?!\p{L})/iu;
export const MARCA_DA_CANDIDATURA = "Mandei a sua candidatura para";
/** A candidatura que espera o currículo (a vaga pede): "Anotei", e não "Mandei" (candidatar-pelo-whatsapp.ts). */
export const MARCA_DA_CANDIDATURA_SEM_CURRICULO = "Anotei a sua candidatura para";
export const perguntaDaVagaDaCandidatura = (texto: string, historico: { de: string; texto: string }[]) =>
  texto.trim().length <= 120 &&
  PERGUNTA_DA_VAGA.test(texto) &&
  historico
    .slice(-12)
    .some(
      (x) =>
        x.de !== "pessoa" &&
        (x.texto.includes(MARCA_DA_CANDIDATURA) ||
          x.texto.includes(MARCA_DA_CANDIDATURA_SEM_CURRICULO) ||
          x.texto.includes(MARCA_DO_INTERESSE)),
    );

export { enderecoCompleto };
export type VagaDaCandidatura = {
  id: string;
  titulo: string;
  bairro: string | null;
  cidade: string | null;
  aberta: boolean;
  status: string | null;
  entrevista?: { quando: string; formato: string; local: string | null; situacao: string } | null;
};
/**
 * A resposta pronta sobre a vaga: o título e o lugar; com a entrevista marcada, a entrevista; sem o endereço completo
 * da entrevista presencial, a equipe pede à empresa (`equipe`).
 */
export function respostaSobreAVaga(v: VagaDaCandidatura, link: string): { texto: string; equipe?: boolean } {
  const lugar = [v.bairro?.trim(), v.cidade?.trim()].filter(Boolean).join(", ");
  const qual = `A vaga em que você se candidatou é *${v.titulo.trim()}*${lugar ? `, em ${lugar}` : ""}.`;
  const e = v.entrevista;
  if (e && e.situacao === "escolher")
    return { texto: `${qual} A empresa quer te entrevistar! 🎉 Ela mandou os horários para você escolher: toque no aviso da entrevista ou abra a vaga: ${link}` };
  if (e) {
    const quando = fraseDaEntrevista({ ...e, local: e.formato === "presencial" && !enderecoCompleto(e.local) ? null : e.local });
    if (e.formato === "presencial" && !enderecoCompleto(e.local))
      return {
        texto: `${qual} A empresa marcou a sua entrevista para ${quando}, mas ainda não passou o endereço completo, só o bairro. 🙏 Já pedi para a equipe do Publike conseguir com ela a rua e o número, e a gente te manda aqui, antes da entrevista.`,
        equipe: true,
      };
    return { texto: `${qual} A sua entrevista está marcada para ${quando}. Qualquer dúvida, é só me chamar aqui.` };
  }
  if (!v.aberta)
    return { texto: `${qual} Essa vaga já fechou. Se quiser, me conta o que você faz e o bairro que eu te mando outras perto de você.` };
  if (v.status === "match")
    return { texto: `${qual} A empresa já aceitou a sua candidatura! 🎉 O contato dela está no Publike, no seu *Painel*: entre com este WhatsApp e combine o endereço com ela por lá.` };
  return { texto: `${qual} O endereço certinho e o contato da empresa chegam quando ela aceitar a sua candidatura: eu te aviso aqui no WhatsApp. Por enquanto, tudo o que a empresa contou está na vaga: ${link}` };
}

// --- Os textos prontos ------------------------------------------------------------------------------------------

/** "Bom dia", "Boa tarde" ou "Boa noite", quando a pessoa cumprimentou assim; senão, "Oi". */
export function cumprimentoDe(textos: string[]) {
  const s = simples(textos.join(" "));
  if (/\bbom dia\b/.test(s)) return "Bom dia";
  if (/\bboa tarde\b/.test(s)) return "Boa tarde";
  if (/\bboa noite\b/.test(s)) return "Boa noite";
  return "Oi";
}

const oi = (nome: string | null, comeco = "Oi") => `${comeco}${nome ? `, ${nome}` : ""}!`;

function boasVindas(nome: string | null, comeco: string, doAnuncio = false) {
  return [
    // quem veio do anúncio já recebeu o "Oi! 👋 Aqui é o Publike" da Meta (`BOAS_VINDAS_DO_ANUNCIO`)
    doAnuncio ? null : `${oi(nome, comeco)} 👋 ${APRESENTACAO}.`,
    // o que cada caminho ganha, na ordem dos botões (21/11/2026; Marcelo: "dar uma opção para o usuário entender que
    // vale a pena, isso leva ele pra plataforma")
    `O Publike é *grátis*, em ${ONDE_FUNCIONA}. Como posso te ajudar?`,
    "💼 *Procura emprego?* Eu te mando aqui as vagas perto da sua casa.\n📄 *Já tem currículo?* Deixe no Publike: as empresas da região procuram candidatos pela função e chamam direto, e você fica sabendo de cada vaga nova que combina com você.\n📢 *Vai contratar?* Me manda a foto do anúncio que eu deixo a vaga pronta, de graça.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * "Tenho currículo" com o currículo pelo WhatsApp ligado (25/11/2026): o PDF ou a foto vem aqui mesmo, e o Publike lê
 * na conversa (o site fica de alternativa, no botão).
 */
export const PARA_QUEM_TEM_CURRICULO_AQUI = [
  "Ótimo! 😊 Pode mandar aqui mesmo: o PDF do currículo ou uma foto de cada página. Eu leio e preencho tudo para você conferir.",
  "Com o currículo no Publike, as empresas da região te acham pela função, você recebe o aviso das vagas novas que combinam com você e se candidata com um toque.",
  "Se preferir, também dá para mandar pelo site, no botão abaixo.",
  EQUIPE_POR_ESCRITO,
  // o aceite da IA (migração 20271001120000): mandar o arquivo depois daqui é o aceite
  AVISO_DA_IA_ARQUIVO,
].join("\n\n");

/** O "Tenho currículo": o ganho e o botão do site, onde a pessoa entra pelo WhatsApp e manda o PDF ou a foto. */
export const PARA_QUEM_TEM_CURRICULO = [
  "Ótimo! Com o seu currículo no Publike:",
  "• as empresas da região te acham pela função e chamam direto;\n• você recebe o aviso de cada vaga nova que combina com você;\n• e se candidata com um toque, sem preencher nada de novo.",
  "É grátis e leva uns 2 minutos: toque no botão abaixo, entre com o seu WhatsApp e mande o PDF ou uma foto do currículo. O Publike preenche tudo para você conferir.",
  EQUIPE_POR_ESCRITO,
].join("\n\n");

// "Procuro trabalho" (19/11/2026; Marcelo: "As pessoas estão parando aqui"): antes, o passo a passo em três itens e a
// pergunta no fim, com o botão Ver vagas competindo com ela. Agora, curta: só a pergunta, com o exemplo, sem botão (as
// vagas vêm na resposta, com o link de cada uma e o "Curtir" para se candidatar).
const PARA_QUEM_PROCURA = [
  "Que bom! 😊 Eu te mando as vagas por aqui, de graça.",
  "*Me conta o que você faz e o bairro onde mora.*",
  "Por exemplo: _sou cozinheira e moro no Jardim América_.",
].join("\n\n");

/** Depois das vagas mais perto, de qualquer função: a função, para mandar só as dela (sem ser pergunta de novo). */
export const PEDIR_A_FUNCAO_DEPOIS = "Se me disser o que você faz, eu separo só as vagas da sua função. 😊";
/**
 * Mandou as vagas de todas as funções e a pessoa não disse o que faz (26/11/2026; Marcelo, com a conversa da Liz, que
 * disse só "Vila Brasília": "nesses casos, pergunte novamente"): uns 10 minutos depois, no lugar da pergunta do
 * currículo, a função de novo. Dita a função, vão as vagas dela e, 10 minutos depois, a pergunta do currículo.
 */
export const PERGUNTAR_A_FUNCAO_DE_NOVO =
  "Me diz em que você trabalha, que eu te ajudo a encontrar melhores oportunidades. 😊\n\nPor exemplo: _sou vendedora_, _trabalho com limpeza_ ou _já fui auxiliar de cozinha_. Pode mandar áudio.";

/** Desde a última mensagem da pessoa, o Publike mandou as vagas de todas as funções pedindo a função (ela não disse). */
export function vagasSemAFuncao(historico: { de: string; texto: string }[]) {
  const depois = historico.slice(historico.findLastIndex((m) => m.de === "pessoa") + 1);
  return depois.some(
    (m) => m.de === "robo" && (m.texto.includes(PEDIR_A_FUNCAO_DEPOIS) || m.texto.includes(PEDIR_FUNCAO_E_BAIRRO_DEPOIS)),
  );
}

/** O mesmo, sem saber onde ela mora (as vagas mais novas): a função e o bairro. */
export const PEDIR_FUNCAO_E_BAIRRO_DEPOIS =
  "Se me disser o que você faz e o bairro onde mora, eu separo as vagas da sua função mais perto de você. 😊";

/**
 * "Estou procurando emprego", sem dizer o quê (25/11/2026; Marcelo, com a resposta da IA "Por aqui eu cuido de quem
 * contrata, mas você pode ver as vagas em publike.org" para quem veio de um anúncio de empresas: "Está errado!"): a
 * frase escrita à mão vale o botão "Procuro emprego". Os cumprimentos antes ("Oi, bom dia") não contam; com a função
 * ("procuro emprego de motorista") segue para a IA, que busca as vagas.
 */
export function soProcuraEmprego(t: string) {
  const x = simples(t)
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^((oi+|ola|opa|eai|e ai|bom dia|boa tarde|boa noite|tudo bem|tudo bom|td bem|blz|beleza|gente|pessoal|publike)( |$))+/, "")
    .trim();
  return /^(eu )?((estou|to|tou|ando|tava|estava) )?((procurando|buscando|atras de|em busca de|a procura de|procuro|busco|quero|preciso de|preciso|gostaria de|queria) )(um |uma |algum |alguma )?(emprego|trabalho|servico|vaga|vagas|oportunidade|serviço)( de emprego| de trabalho)?( urgente)?( por favor| pfv| pf)?$/.test(
    x,
  ) || /^(eu )?((estou|to|tou) )?(desempregad[oa]|sem emprego|sem trabalho)( e (procurando|preciso de) (emprego|trabalho))?$/.test(x) ||
    /^(eu )?preciso (muito )?trabalhar$/.test(x);
}

/** Quem escreve que procura emprego sem dizer o quê: a pergunta pronta ("Pode deixar!": "Que bom!" soa mal para quem está desempregada). */
export const PARA_QUEM_ESCREVE_QUE_PROCURA = PARA_QUEM_PROCURA.replace(/^Que bom! 😊/, "Pode deixar! 😊");

/** A pergunta do nome, no lugar da do que faz, quando o nome do perfil do WhatsApp não serve (20/12/2026). */
export const PEDIR_O_NOME = "*Me conta seu nome, o que você faz e o bairro onde mora.*";
/**
 * A pergunta de quem procura, com o nome quando o robô não sabe (o perfil do WhatsApp com emoji, nome de loja ou
 * nada): "Me conta seu nome, o que você faz...", e o exemplo com o nome. A resposta é lida por `nomeDito`.
 */
export function comPedidoDoNome(texto: string, nome: string | null) {
  if (nome) return texto;
  return texto
    .replace("*Me conta o que você faz e o bairro onde mora.*", PEDIR_O_NOME)
    .replace("_sou cozinheira e moro no Jardim América_", "_sou a Maria, cozinheira, e moro no Jardim América_");
}

// o fim de nome de função ("cozinheira", "pedreiro", "recepcionista", "vendedor", "atendente"): não é nome de gente
const PARECE_FUNCAO = /(eira|eiro|ista|dor|dora|ente|ante|ico|ica|ar)$/i;

/**
 * O nome que a pessoa disse, depois de `PEDIR_O_NOME`: "sou a Maria, cozinheira...", "meu nome é Maria", "me chamo
 * Maria", ou só "Maria" (até 2 palavras). null quando não dá para ter certeza.
 */
export function nomeDito(texto: string): string | null {
  const t = texto.trim();
  const dito = t.match(/\b(?:meu nome (?:é|e)|me chamo|aqui (?:é|e) (?:a|o)|sou (?:a|o))\s+([A-Za-zÀ-ÿ]{2,20})/i);
  if (dito) return primeiroNome(dito[1]);
  const palavras = t.split(/\s+/).filter(Boolean);
  if (palavras.length > 2 || /\d/.test(t)) return null;
  const p = primeiroNome(palavras[0] ?? null);
  return p && !PARECE_FUNCAO.test(p) ? p : null;
}

/** O "ok" de quem procura trabalho: a pergunta, clara, com um exemplo. */
export const PEDIR_FUNCAO_E_BAIRRO =
  "Combinado! 😊 *Me conta o que você faz e o bairro onde mora*, que eu te mando as vagas. Por exemplo: _sou cozinheira e moro no Jardim América_.";

/**
 * O "Quero contratar". Com o Publicar pelo WhatsApp ligado (migração 20270806120000), o caminho mais curto vem
 * primeiro: mandar aqui mesmo a foto ou o texto da vaga.
 */
function paraQuemContrata(porAqui: boolean) {
  return [
    "Que bom! Para contratar pelo Publike:",
    porAqui
      ? "1. Você me manda aqui mesmo a foto do anúncio, o PDF ou o texto da vaga (o cargo, o salário, o horário e o bairro). Eu preparo a vaga e te mando o link para conferir e publicar, de graça.\n2. Os candidatos chegam no seu painel, mostrando o quanto cada um combina com a vaga.\n3. Você aceita quem quiser e conversa direto com a pessoa."
      : "1. Você publica a vaga de graça. Pode colar o texto ou mandar a foto do anúncio: o Publike preenche tudo para você conferir.\n2. Os candidatos chegam no seu painel, mostrando o quanto cada um combina com a vaga.\n3. Você aceita quem quiser e conversa direto com a pessoa.",
    `Dá para ter até ${LIMITES_CONTA.comum.noAr} vagas no ar de graça, sem limite de candidatos. Quem contrata muito tem planos com recursos a mais, como a triagem com IA. Se ficar alguma dúvida, é só me perguntar.`,
  ].join("\n\n");
}

// --- Quem chega para publicar vaga (20/11/2026; Marcelo: "percebi que as pessoas que entram para publicar vagas
// costumam nao seguir"). Nos 10 dias antes, 17 de 23 conversas que começaram com "Quero publicar uma vaga pelo
// WhatsApp" (a mensagem pronta do anúncio "Contratando") pararam na primeira resposta, que pedia de cara a foto, o PDF
// ou o texto com cargo, salário, horário e bairro. Agora: o texto curto com os 3 botões; "Montar a vaga comigo" faz 3
// perguntas, uma de cada vez, e o Publike lê as respostas como uma vaga; quem parou recebe 1 lembrete 2 horas depois.

/** Os botões da entrada de quem quer publicar ("Procuro emprego" é o mesmo do menu: a migração marca "trabalho"). */
const BOTOES_DA_VAGA = [
  { id: "a:vaga-mandar", titulo: "Mandar foto ou texto" },
  { id: "a:vaga-montar", titulo: "Montar a vaga comigo" },
  { id: "a:trabalho", titulo: "Procuro emprego" },
];
export const ENTRADA_DA_VAGA =
  "Vamos colocar sua vaga no ar, é grátis.\n\n📸 Se a vaga já está escrita (cartaz, print, PDF ou texto), é só mandar.\n✍️ Se não está, eu te faço 3 perguntas rápidas e monto com você.";
export const MANDAR_A_VAGA =
  "Pode mandar aqui a foto do cartaz, o print, o PDF ou o texto da vaga. O Publike lê, monta a vaga e eu te mando o link para conferir e publicar.";
export const PERGUNTAS_DA_VAGA = [
  "Vamos lá! *1 de 3:* qual é o cargo da vaga? Por exemplo: _auxiliar de cozinha_, _vendedora_, _motorista_.",
  "*2 de 3:* qual é o salário? Pode ser por mês, por dia ou _a combinar_.",
  "*3 de 3:* em que bairro e cidade é o trabalho?",
];
const MARCAS_DAS_PERGUNTAS = ["*1 de 3:*", "*2 de 3:*", "*3 de 3:*"];
// a resposta vaga ("por mês", só "Goiânia") ganha uma pergunta de novo, uma vez só, com o exemplo (20/11/2026: a Gardenia
// respondeu "Por mês" e "Goiânia", e a vaga veio com "Faltou dizer o salário, o bairro e o horário" logo depois)
export const DE_NOVO_SALARIO =
  "*2 de 3:* qual é o valor do salário? Por exemplo: _1.800 por mês_, _100 por dia_ ou _a combinar_.";
export const DE_NOVO_LUGAR = "*3 de 3:* e qual é o bairro ou setor do trabalho? Por exemplo: _Setor Bueno, Goiânia_.";
const CIDADES_DA_REGIAO =
  /\b(goi[aâ]nia|an[aá]polis|aparecida( de goi[aâ]nia)?|senador canedo|trindade|goianira|ner[oó]polis|bela vista( de goi[aâ]s)?|hidrol[aâ]ndia|inhumas|guap[oó]|abadia de goi[aâ]s|goi[aá]s|go)\b/gi;
/** "por mês", "mensal": sem o valor e sem "a combinar" */
export function salarioVago(texto: string) {
  return !/\d/.test(texto) && !/combin|negoci|definir|comiss/i.test(texto);
}
/** só a cidade ("Goiânia", "Sou de Goiânia"), sem o bairro */
export function lugarVago(texto: string) {
  const resto = texto
    .replace(CIDADES_DA_REGIAO, " ")
    .replace(/\b(sim|sou|de|da|do|em|na|no|[eé]|fica|cidade|onde|aqui|me|dizer|pode|p[oô]de|o|a|ok|trabalho|vaga|centro-oeste)\b/gi, " ")
    .replace(/[^\p{L}]/gu, "");
  return resto.length < 3;
}
/** Para quem parou na entrada, no "pode mandar" ou numa das 3 perguntas, 2 horas depois (uma vez), com os 2 botões. */
export const LEMBRETE_VAGA =
  "Ainda quer publicar a vaga? 😊 É grátis: mande a foto ou o texto dela, ou toque em *Montar a vaga comigo* que eu te faço 3 perguntas rápidas.";
/** Os pedaços das mensagens em que dá para parar (o lembrete procura na última mensagem do robô). */
// "manda aqui mesmo" e "mandar aqui mesmo": a resposta de antes (a IA e o `paraQuemContrata`), que pedia a vaga de cara
// (20/11/2026; Marcelo: "Pode", para o lembrete valer também a quem parou nela)
const MARCAS_DA_VAGA = [
  "Vamos colocar sua vaga no ar",
  MANDAR_A_VAGA.slice(0, 32),
  ...MARCAS_DAS_PERGUNTAS,
  "manda aqui mesmo",
  "mandar aqui mesmo",
];

/** A mensagem pronta do anúncio "Contratando" (ou parecida, curta): "Olá! Quero publicar uma vaga pelo WhatsApp." */
export function querPublicarVaga(texto: string) {
  return texto.trim().length <= 90 && /\bquero (publicar|anunciar|divulgar) (uma |a )?vaga\b/i.test(texto);
}

/** Em qual das 3 perguntas a conversa está (pela última resposta do robô): 0, 1, 2, ou -1 fora delas. */
export function perguntaDaVaga(minhaUltima: string) {
  return MARCAS_DAS_PERGUNTAS.findIndex((m) => minhaUltima.includes(m));
}

/** As 3 respostas (cargo, salário, lugar): o que a pessoa escreveu depois de cada pergunta; a última vem em `agora`. */
export function respostasDaVaga(historico: Mensagem[], agora: string[]) {
  const respostas: string[] = ["", "", ""];
  let i = -1;
  for (const m of historico) {
    if (m.de !== "pessoa") {
      const k = perguntaDaVaga(m.texto);
      // a pergunta 1 de novo (tocou em "Montar a vaga comigo" outra vez): recomeça
      if (k === 0) respostas.fill("");
      i = k;
      continue;
    }
    if (i >= 0) respostas[i] = [respostas[i], m.texto.trim()].filter(Boolean).join(" ");
  }
  if (!respostas[2]) respostas[2] = agora.join(" ").trim();
  return { cargo: respostas[0], salario: respostas[1], lugar: respostas[2] };
}

// a vaga preparada com o link (antes) ou com os botões "Sim, publicar" (migração 20270914120000)
const BOTAO_DA_VAGA_PREPARADA = /\[Botão: (Conferir e publicar|Ver as vagas)\]|\[Botões: Sim, publicar/;

/**
 * "Qual valor?", "quanto custa?", "é pago?", "tem taxa?": a pergunta do preço, curta e sem falar de salário (26/11/2026).
 * Só vale logo depois da oferta de montar o currículo.
 */
export function perguntaDePreco(texto: string) {
  const t = texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (!t || t.length > 80 || /salario|paga(m)? quanto|quanto paga|remunera|ganha/.test(t)) return false;
  return /\b(qual (e |o |seria )?(o )?(valor|preco)|quanto (custa|e|fica|sai|cobra|vou pagar|tenho que pagar)|tem (algum |alguma )?(custo|taxa|valor)|(e|vai ser) pago|(e|eh) (de )?gratis|(e|eh) de graca|e gratuito|precisa pagar|tem que pagar|vou ter que pagar|cobra(m)? (alguma coisa|algo)?|valor\??$|preco\??$)/.test(
    t,
  );
}

/** A resposta: o currículo e as candidaturas são de graça. */
export const RESPOSTA_DO_PRECO_DO_CURRICULO =
  "Montar o currículo é *grátis*, sem nenhum custo, e se candidatar às vagas também. Para quem procura trabalho, o Publike não cobra nada. Quer montar agora? É só mandar áudio, leva uns 5 minutos.";

/**
 * A vaga escrita que já virou o link (a última mensagem do robô é a vaga preparada): o texto lido, para ler de novo com
 * o que a pessoa contou depois. `null`: a última não é a vaga preparada, ou a vaga veio de foto ou arquivo.
 */
export function textosDaVagaPreparada(historico: Mensagem[]): { texto: string; jaDisse: string[] } | null {
  // a equipe pode ter escrito depois da vaga preparada ("me diz o bairro que eu completo"): conta a última do robô
  let ultimaDoRobo = -1;
  for (let i = historico.length - 1; i >= 0; i--)
    if (historico[i].de === "robo") {
      ultimaDoRobo = i;
      break;
    }
  if (ultimaDoRobo < 0 || !BOTAO_DA_VAGA_PREPARADA.test(historico[ultimaDoRobo].texto)) return null;
  // onde a vaga começou: a pergunta 1, o "pode mandar" ou a entrada
  let inicio = -1;
  for (let i = ultimaDoRobo - 1; i >= 0; i--) {
    const t = historico[i].texto;
    if (historico[i].de === "pessoa") continue;
    if (t.includes(MARCAS_DAS_PERGUNTAS[0]) || t.startsWith(MANDAR_A_VAGA.slice(0, 32)) || /vamos colocar sua vaga no ar/i.test(t)) {
      inicio = i;
      break;
    }
  }
  if (inicio < 0) return null;
  const trecho = historico.slice(inicio, ultimaDoRobo + 1);
  if (trecho.some((m) => m.de === "pessoa" && /^\[a pessoa mandou/.test(m.texto))) return null;
  // as mensagens depois da vaga preparada (já completando) também entram
  const depois = historico.slice(ultimaDoRobo + 1).filter((m) => m.de === "pessoa").map((m) => m.texto.trim());
  if (trecho.some((m) => m.de !== "pessoa" && m.texto.includes(MARCAS_DAS_PERGUNTAS[0]))) {
    const r = respostasDaVaga(trecho, []);
    return {
      texto: [textoDaVagaMontada(r), ...depois].join(" "),
      jaDisse: /combin|negoci|definir/i.test(r.salario) ? ["o salário"] : [],
    };
  }
  const botoes = new Set(BOTOES_DA_VAGA.map((b) => b.titulo));
  const escritos = trecho
    .filter((m) => m.de === "pessoa" && !botoes.has(m.texto.trim()) && !querPublicarVaga(m.texto))
    .map((m) => m.texto.trim());
  return escritos.length ? { texto: [...escritos, ...depois].join("\n"), jaDisse: [] } : null;
}

/** O texto que o Publike lê como a vaga (o mesmo leitor da foto e do texto). */
export function textoDaVagaMontada(r: { cargo: string; salario: string; lugar: string }) {
  return `Vaga de emprego para ${r.cargo}. Salário: ${r.salario || "a combinar"}. Local de trabalho: ${r.lugar}.`;
}

/** O modo econômico (o teto do mês): uma mensagem só por dia para quem procura trabalho, com o botão das vagas. */
export const ECONOMICO_TRABALHO =
  "As vagas perto de você estão no botão abaixo: escolha o bairro, veja o salário e se candidate com um toque, de graça.";
export const ECONOMICO_SEM_PERFIL =
  "Procura trabalho? As vagas perto de você estão no botão abaixo, de graça. Quer contratar? Mande aqui a foto ou o texto da vaga, que eu preparo para você publicar.";

/**
 * A equipe devolveu a conversa para o automático (19/11/2026; Marcelo: "eu devolvi pra IA porque ela procura
 * trabalho"): se a última mensagem é da pessoa e ficou sem resposta, o automático responde agora, como se ela tivesse
 * acabado de mandar (o botão que ela tocou vale de novo). O "Falar com a equipe" não volta para a equipe.
 */
/**
 * A equipe devolveu com os botões (19/11/2026; Marcelo: "dar uma opção pra voltar pra IA com botões novamente"): no lugar
 * de responder a última mensagem, o atendimento manda os botões do começo de novo.
 */
/**
 * Com o aviso de que o automático voltou (29/11/2026; Marcelo: "o usuario precisa saber"): a conversa com a equipe
 * terminou, e quem fala agora é o automático.
 */
export const VOLTEI_COM_BOTOES =
  "Pronto! 😊 A partir de agora, quem te responde por aqui é de novo o atendimento automático do Publike. Para continuar, é só tocar numa das opções abaixo. Se precisar falar com a equipe, é só escrever *equipe*.";

/** Uma mensagem do automático fora da resposta (o aviso da volta): sai e fica na conversa. */
async function avisarSozinho(cfg: ConfigMeta, banco: ClienteBanco, chave: string, conversa: string, numero: string, texto: string) {
  const r = await enviarTexto(cfg, numero, texto);
  if (!r.ok) {
    console.error("Publike: o aviso da conversa não saiu:", r.erro);
    return false;
  }
  await banco.rpc("servidor_whatsapp_conversa_saida", {
    p_chave: chave,
    p_conversa: conversa,
    p_texto: texto,
    p_wamid: r.wamid ?? null,
    p_perfil: null,
    p_equipe: false,
    p_motivo: null,
  });
  return true;
}

export async function retomarConversa(conversa: string, numero: string, opcoes: { comBotoes?: boolean } = {}) {
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return;
  const { cliente: banco, chave } = acesso;
  const { data, error } = await banco.rpc("servidor_whatsapp_conversa_ultima", { p_chave: chave, p_conversa: conversa });
  if (error || !data) return;
  const u = data as unknown as { wamid: string | null; situacao: "robo" | "equipe"; historico: Mensagem[] };
  const ultima = u.historico.at(-1);
  if (u.situacao !== "robo" || !ultima) return;
  // os botões do começo, com o aviso da volta no texto
  if (opcoes.comBotoes) {
    await atenderConversa(
      cfg,
      banco,
      chave,
      { wamid: u.wamid ?? "", numero, texto: "", payload: null, nome: null, origem: null },
      { retomada: true, comBotoes: true, espera: { texto: 0, botao: 0 } },
    );
    return;
  }
  // a pessoa avisada de que o automático voltou: antes da resposta à última mensagem dela, ou sozinho
  const aviso = { texto: AVISO_DA_VOLTA, enviado: false };
  const botao = [...MENU, ...BOTOES_DE_ANTES, ...BOTOES_DA_VAGA].find((b) => b.titulo === ultima.texto.trim());
  if (u.wamid && ultima.de === "pessoa" && botao?.id !== "a:equipe")
    await atenderConversa(
      cfg,
      banco,
      chave,
      { wamid: u.wamid, numero, texto: ultima.texto, payload: botao?.id ?? null, nome: null, origem: null },
      { retomada: true, espera: { texto: 0, botao: 0 }, aviso },
    );
  if (!aviso.enviado) await avisarSozinho(cfg, banco, chave, conversa, numero, AVISO_DA_VOLTA);
}

/**
 * As funções que a pessoa procurou e não tinham vaga no ar (migração 20270822120000): só a função, a cidade e a região;
 * a conversa vai só para o banco contar pessoas sem repetir (ele guarda uma impressão). Sem a migração, nada.
 */
async function anotarProcuraSemVaga(banco: ClienteBanco, chave: string, conversa: string, funcoes: string[], local: Local | null) {
  const fs = unicos(funcoes.map((f) => f.trim()).filter((f) => f.length >= 3), 3);
  if (!fs.length) return;
  const { error } = await banco.rpc("servidor_procura_sem_vaga", {
    p_chave: chave,
    p_funcoes: fs,
    p_cidade: local?.cidade ?? null,
    p_regiao: local?.regiao ?? null,
    p_quem: conversa,
    p_origem: "whatsapp",
  });
  if (error && error.code !== "PGRST202") console.error("Publike: não deu para anotar a procura sem vaga:", error.message);
}

/**
 * Toda função procurada, com vaga no ar ou sem (migração 20270909120000): a procura do "muita procura e pouca vaga".
 * Como a de cima, só a função, a cidade e a região; quem procurou vira uma impressão no banco. Sem a migração, nada.
 */
async function anotarProcura(banco: ClienteBanco, chave: string, conversa: string, funcoes: string[], local: Local | null) {
  const fs = unicos(funcoes.map((f) => f.trim()).filter((f) => f.length >= 3), 3);
  if (!fs.length) return;
  const { error } = await banco.rpc("servidor_registrar_procura", {
    p_chave: chave,
    p_funcoes: fs,
    p_cidade: local?.cidade ?? null,
    p_regiao: local?.regiao ?? null,
    p_quem: conversa,
    p_origem: "whatsapp",
  });
  if (error && error.code !== "PGRST202") console.error("Publike: não deu para anotar a procura:", error.message);
}

/**
 * A busca guardada para o aviso de vaga nova (migração 20271005120000): a função e o lugar, com a conversa. A vaga da
 * função que entrar depois (até 30 dias depois da busca), perto, vai para a pessoa uma vez por dia
 * (enviarAvisosDeVagaNova). Sem a migração, nada.
 */
async function guardarProcura(banco: ClienteBanco, chave: string, conversa: string, funcoes: string[], local: Local | null) {
  const fs = unicos(funcoes.map((f) => f.trim()).filter((f) => f.length >= 3), 3);
  if (!fs.length) return;
  const ponto = local ? pontoDoLocal(local) : null;
  const { error } = await banco.rpc("servidor_guardar_procura_whatsapp", {
    p_chave: chave,
    p_conversa: conversa,
    p_funcoes: fs,
    p_cidade: local?.cidade ?? null,
    p_regiao: local?.regiao ?? null,
    p_bairro: local?.bairro || null,
    p_lat: ponto?.lat ?? null,
    p_lng: ponto?.lng ?? null,
  });
  if (error && error.code !== "PGRST202") console.error("Publike: não deu para guardar a busca do aviso:", error.message);
}

/** Toda função procurada: a procura (a impressão, para o Admin) e a busca do aviso de vaga nova. */
function anotarEGuardar(banco: ClienteBanco, chave: string, conversa: string, funcoes: string[], local: Local | null) {
  void anotarProcura(banco, chave, conversa, funcoes, local);
  void guardarProcura(banco, chave, conversa, funcoes, local);
}

/** O teto do mês (migração 20270808120000); sem a migração ou com erro, null (segue normal). */
async function tetoDoMes(banco: ClienteBanco, chave: string, conversa: string) {
  const { data, error } = await banco.rpc("servidor_whatsapp_teto", { p_chave: chave, p_conversa: conversa });
  if (error || !data) return null;
  return data as unknown as { teto: number; enviadas: number; economico: boolean; respondida_hoje: boolean };
}

// Quem mora fora (20/11/2026, revendo as conversas): "auxiliar de cozinha e moro na Zn sp freguesia do ó" recebeu as
// vagas de Goiânia, porque a IA não marcou "busca.fora". Antes de mandar vagas, a conferência daqui: depois de "moro",
// "sou de", "estou em"..., um estado, uma capital de fora ou a sigla de outro estado ("Natal RN", "Lages SC", "zn sp").
const LUGARES_DE_FORA = [
  "Acre", "Alagoas", "Amapá", "Amazonas", "Bahia", "Ceará", "Distrito Federal", "Brasília", "Espírito Santo",
  "Maranhão", "Mato Grosso do Sul", "Mato Grosso", "Minas Gerais", "Minas", "Paraíba", "Paraná", "Pernambuco", "Piauí",
  "Rio de Janeiro", "Rio Grande do Norte", "Rio Grande do Sul", "Rondônia", "Roraima", "Santa Catarina", "São Paulo",
  "Sergipe", "Tocantins", "Rio Branco", "Maceió", "Macapá", "Manaus", "Salvador", "Fortaleza", "São Luís", "Cuiabá",
  "Campo Grande", "Belo Horizonte", "Belém", "João Pessoa", "Curitiba", "Recife", "Teresina", "Porto Alegre",
  "Porto Velho", "Boa Vista", "Florianópolis", "Aracaju", "Uberlândia", "Campinas", "Guarulhos", "Imperatriz",
  "Campina Grande", "Feira de Santana", "Joinville", "Londrina",
]
  .map((nome) => ({ nome, chave: simples(nome) }))
  .sort((a, b) => b.chave.length - a.chave.length);
// sem as que são palavras ("se", "pé", "cê", "má", "pá", "és")
const SIGLAS_DE_FORA = "ac al ap am ba df mt ms mg pb pr pi rj rn rs ro rr sc sp".split(" ");
const DEPOIS_DE = /\b(?:moro|morando|resido|vivo|sou de|sou do|sou da|estou em|estou no|estou na)\b/;

/** O lugar fora de onde o Publike funciona que a pessoa disse ("moro na zn sp" → "SP"); senão null. */
export function lugarDeFora(texto: string) {
  const t = simples(texto);
  const m = DEPOIS_DE.exec(t);
  if (!m) return null;
  const depois = ` ${t.slice(m.index + m[0].length).replace(/[^a-z0-9 ]/g, " ")} `;
  // mora numa cidade daqui: não é de fora ("sou de Minas, moro em Goiânia")
  if (CIDADES.some((c) => depois.includes(` ${simples(c)} `))) return null;
  const lugar = LUGARES_DE_FORA.find(({ chave }) => depois.includes(` ${chave} `));
  if (lugar) return lugar.nome;
  const sigla = SIGLAS_DE_FORA.find((s) => depois.includes(` ${s} `));
  return sigla ? sigla.toUpperCase() : null;
}

/** Fora de onde o Publike funciona (a cidade que a pessoa disse, ou a localização sem vaga perto). */
export function aindaNaoDisponivel(cidade: string | null) {
  return cidade
    ? `O Publike ainda não está disponível em ${cidade}. Por enquanto, as vagas são de ${ONDE_FUNCIONA}. Se você puder trabalhar por aqui, me diz o bairro que eu procuro para você.`
    : `Ainda não tenho vagas perto desse lugar. Por enquanto, o Publike está disponível em ${ONDE_FUNCIONA}: entram vagas novas todo dia, e as que estão no ar ficam no botão abaixo.`;
}

/** As vagas de hoje acabaram: amanhã tem mais, e o site tem todas. */
const ACABARAM_AS_DE_HOJE = "Hoje eu já te mandei bastante vaga por aqui. Amanhã eu mando mais! Enquanto isso, todas as vagas no ar estão no botão abaixo.";

/** Depois da lista: como se candidatar e, se as do dia acabaram, que amanhã tem mais. */
function depoisDasVagas(sobram: number) {
  return sobram > 0
    ? "Para se candidatar, abra a vaga e toque em *Curtir*."
    : "Para se candidatar, abra a vaga e toque em *Curtir*. Por hoje são essas: amanhã eu mando mais, e todas estão no botão abaixo.";
}

const POR_NADA = "Por nada! 😊 Qualquer coisa, é só chamar.";

// --- A comunidade (14/12/2026; claude/plano-comunidade.md) ------------------------------------------------------
// As perguntas já respondidas na comunidade do site: as que combinam com o que a pessoa escreveu vão junto para a IA,
// que responde com elas, e o botão leva à pergunta no site, com a resposta de quem é da área.

export type DaComunidade = { id: string; area: string; texto: string; resposta: string | null };

let comunidadeGuardada: { em: number; lista: DaComunidade[] } | null = null;

/** As respondidas (guardadas por 10 minutos neste servidor). Sem a migração ou com erro, as de antes ou nenhuma. */
async function respondidasDaComunidade(banco: ClienteBanco, chave: string): Promise<DaComunidade[]> {
  if (comunidadeGuardada && Date.now() - comunidadeGuardada.em < 10 * 60_000) return comunidadeGuardada.lista;
  const { data, error } = await banco.rpc("servidor_comunidade_respondidas", { p_chave: chave, p_limite: 60 });
  const lista = error ? (comunidadeGuardada?.lista ?? []) : ((data ?? []) as DaComunidade[]).filter((p) => p.resposta);
  comunidadeGuardada = { em: Date.now(), lista };
  return lista;
}

/** Para os testes: esquece as guardadas. */
export function esquecerComunidade() {
  comunidadeGuardada = null;
}

const PALAVRAS_QUE_NAO_CONTAM = new Set(
  (
    "para pela pelo como pode posso tenho tem qual quais esse essa isso este esta aqui mais muito muita sobre quero " +
    "queria saber trabalho trabalhar vaga vagas emprego empresa fazer preciso precisa normal quando onde porque " +
    "entao voce voces minha meus minhas obrigado obrigada tarde noite publike gente alguem alguma algum ainda " +
    "tambem depois antes agora hoje"
  ).split(" "),
);

/** As palavras que contam numa frase: sem acento, com 4 letras ou mais (ou números), fora as do dia a dia. */
function palavrasQueContam(t: string) {
  const conta = (w: string) => (w.length >= 4 || /^\d{2,}$/.test(w)) && !PALAVRAS_QUE_NAO_CONTAM.has(w);
  return new Set(simples(t).split(" ").filter(conta));
}

/**
 * Até 3 perguntas respondidas que combinam com o que a pessoa escreveu: 2 palavras em comum, ou o mesmo assunto
 * (golpe, direitos, escala...) e 1 palavra. As que mais combinam primeiro.
 */
export function perguntasParecidas(texto: string, lista: DaComunidade[]): DaComunidade[] {
  const daPessoa = palavrasQueContam(texto);
  if (!daPessoa.size) return [];
  const tema = temaDoTexto(texto);
  return lista
    .map((p) => {
      let comuns = 0;
      for (const w of palavrasQueContam(p.texto)) if (daPessoa.has(w)) comuns++;
      return { p, pontos: comuns + (tema && temaDoTexto(p.texto) === tema ? 1 : 0), comuns };
    })
    .filter((x) => x.comuns >= 1 && x.pontos >= 2)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, 3)
    .map((x) => x.p);
}

/** O bloco das perguntas da comunidade na mensagem para a IA (vazio sem nenhuma). */
function blocoDaComunidade(lista: DaComunidade[]) {
  if (!lista.length) return "";
  const itens = lista.map((p, i) => `${i + 1}. Pergunta: ${p.texto}\n   Resposta: ${(p.resposta ?? "").slice(0, 900)}`);
  const titulo = "Perguntas já respondidas na comunidade do Publike (por quem tem 2 anos ou mais na área, ou pela equipe):";
  return `\n\n${titulo}\n${itens.join("\n")}`;
}

// --- A IA -------------------------------------------------------------------------------------------------------

/** As instruções da IA: sempre as mesmas (o que muda vai em `contexto`), para o Claude guardar e cobrar menos. */
let instrucoesGuardadas: string | null = null;
function instrucoes() {
  instrucoesGuardadas ??= `Você responde o WhatsApp oficial do Publike, um site grátis de vagas de emprego, freelances e serviços perto de casa, em ${ONDE_FUNCIONA}. O que você sabe desta conversa vem em "Sobre esta conversa", no começo da mensagem.

Quem você é
- Você é o atendimento automático do Publike. Não diga que é uma pessoa e não use nome de pessoa para você.
- Na sua primeira mensagem para a pessoa (está dito em "Sobre esta conversa"), comece com "Oi, <primeiro nome>! ${APRESENTACAO}." (sem nome, só "Oi!"; se ela disse "bom dia", "boa tarde" ou "boa noite", comece igual) e diga numa frase o que é o Publike; depois responda. Nas outras, não se apresente de novo e não comece com "Oi". Se "Sobre esta conversa" diz que ela já foi cumprimentada pelo anúncio, também não: responda direto.
- O nome que vem em "Sobre esta conversa" é o da pessoa, não o seu: chame pelo nome no máximo uma vez, na saudação.
- Se a pessoa perguntar se está falando com um robô, diga com franqueza que é o atendimento automático do Publike e que alguém da equipe responde por aqui se ela quiser.

Como responder
- Responda o que a pessoa perguntou: simples, mas completo, com o que ela precisa saber para resolver. Se a pergunta tiver duas partes, responda as duas.
- Escreva como numa conversa de WhatsApp: frases curtas, palavras do dia a dia, gentil e direto, sem jargão de RH.
- Parágrafos curtos, com uma linha em branco entre eles. No máximo umas 5 frases; para um passo a passo, até 3 itens numerados ("1.", "2.", "3."), curtos.
- *negrito* do WhatsApp em no máximo duas palavras. No máximo um emoji, e só se combinar. Sem títulos, sem markdown, sem listas com hífen ou asterisco.
- Sem pressa de vender: não termine toda mensagem com uma pergunta nem convidando a publicar vaga, procurar vaga ou fazer currículo. Ofereça o próximo passo só quando ele ajudar a pessoa a resolver o que ela falou, e uma vez só.
- Não escreva links nem endereços de site. Quando a pessoa precisar abrir o site, escolha o botão no campo "link": ele vai junto da mensagem, e no texto você pode dizer "é só tocar no botão abaixo".
- Não repita o que você já disse na conversa. Não pergunte se a pessoa procura trabalho ou quer contratar: quando ainda não se sabe, a mensagem já vai com os botões "Procuro emprego", "Tenho currículo" e "Quero contratar".
- As mensagens que começam com 🎤 vieram em áudio e foram passadas para texto (pode haver palavra trocada): responda normalmente, por escrito.

O que nunca fazer
- Nunca invente vaga, empresa, salário, preço, prazo ou regra: use só o que está aqui. Não diga o preço dos planos: escolha o botão "empresas".
- Nunca peça documento, CPF, senha, código, dados de cartão ou dinheiro. O Publike nunca cobra de quem procura trabalho: se pediram dinheiro em nome de uma vaga, é golpe.
- Você não mexe na conta de ninguém, não publica vaga nem candidata a pessoa: diga como ela faz no site. (A exceção está em "Sobre esta conversa", quando o Publicar pelo WhatsApp está ligado.)

O essencial do Publike
- Para quem procura trabalho: é grátis, sempre. A pessoa faz o currículo pelo celular em poucos minutos (dá para mandar o PDF, uma foto ou contar falando), vê as vagas perto de casa e se candidata com um toque, no botão Curtir da vaga. Depois acompanha cada candidatura: se a empresa viu, se aceitou e quando é a entrevista. Quando a empresa aceita, as duas se conectam e conversam direto.
- Para quem contrata (empresa, comércio, agência ou família): publicar é grátis, até ${LIMITES_CONTA.comum.noAr} vagas no ar ao mesmo tempo, sem limite de candidatos. Dá para colar o texto da vaga ou mandar a foto do anúncio, e o Publike preenche tudo para conferir. Os candidatos chegam no painel com o quanto combinam com a vaga. Para quem contrata muito, há planos com recursos a mais (triagem com IA, teste prático, entrevista em vídeo e mais vagas no ar).
- Onde funciona: ${ONDE_FUNCIONA}.

O que fazer (campo "acao")
- responder: o normal.
- buscar_vagas: a pessoa procura trabalho e disse o que faz ou que vaga quer ("sou cozinheira", "tem vaga de motorista?"), agora ou antes na conversa. ${REGRAS_DA_BUSCA} "busca.categoria" só se tiver certeza (senão "todas"); "busca.cidade" com a cidade onde ela mora ou quer trabalhar, se ela disse (uma das cidades da lista; senão vazio); e "busca.bairro" com o bairro, como ela escreveu (senão vazio). Se a cidade que ela disse não está na lista (fica fora de onde o Publike funciona), deixe "busca.cidade" vazio e ponha o nome dela em "busca.fora", como ela escreveu; senão, "busca.fora" vazio. A "resposta" é só uma frase curta que apresenta as vagas, como "Olha as vagas de motorista perto do Jardim América:"; a lista vai logo depois.
- Sem a função: se ela procura trabalho e não disse o que faz, mas disse onde mora ou quer trabalhar, ou disse que não sabe, que topa o que tiver, perguntou que vagas tem, ou você já perguntou o que ela faz, use buscar_vagas com "busca.texto" e "busca.funcoes" vazios, "busca.jeito" com "qualquer" (mais o jeito que ela pediu), e a cidade e o bairro que ela disse: vão as vagas mais perto dela, de todas as funções, e o Publike pede a função depois, para filtrar. Só use responder para perguntar o que ela faz e onde mora quando ela ainda não disse nada disso; nunca pergunte a função duas vezes.
- equipe: a pessoa pede para falar com alguém, reclama do Publike, contesta a vaga que o Publike recusou como golpe (não repita a recusa: a equipe confere), fala de pagamento, cobrança ou golpe, de problema na conta, de parceria ou de imprensa, ou você não sabe a resposta. Responda o que der (no golpe: não pague nada) e diga que vai pedir para alguém da equipe responder por aqui, no prazo que está em "Sobre esta conversa". Quando passar para a equipe, não ofereça mais vagas na mesma mensagem.
- Se a queixa é só que a empresa não respondeu ou demora, não é equipe: use responder. Diga que entende, que a candidatura chegou à empresa e que o Publike não controla quando ela responde; nas vagas com o contato aberto, dá para chamar a empresa direto. Ofereça mais vagas da área dela. Se ela falar de cobrança, golpe ou desrespeito, aí é equipe.
- silencio: a mensagem não pede resposta, como "ok", "beleza", "👍" ou um "obrigado" depois que você já se despediu. Deixe "resposta" vazia. Mas "ok", "sim" e "pode ser" logo depois de uma pergunta sua são resposta: se você tinha perguntado o que ela faz ou oferecido as vagas, use buscar_vagas (sem a função, se ela não disse).
Fora de buscar_vagas, "busca" vai com texto, cidade, bairro e fora vazios, funcoes, parecidas e jeito vazios e categoria "todas".

O botão (campo "link")
- vagas: ver as vagas no ar. publicar: publicar uma vaga. curriculo: fazer o currículo do zero ou mudar o que já está no Publike. enviarCurriculo: a pessoa já tem o currículo pronto (PDF, foto, Word) e vai mandar o arquivo; use este, e nunca curriculo, quando ela disser que tem. empresas: o que o Publike oferece a quem contrata, com os planos. ajuda: as perguntas e respostas do site. entrar: entrar na conta. nenhum: sem botão.
- Escolha um só quando a pessoa precisar abrir o site para fazer o que vocês falaram. Na dúvida, nenhum. Não repita o botão que foi na sua mensagem anterior (o histórico mostra entre colchetes os botões que foram junto; não escreva colchetes).

"comunidade": quando a mensagem traz "Perguntas já respondidas na comunidade do Publike" e uma delas responde o que a pessoa perguntou, responda com o que a resposta de lá diz, nas suas palavras, e ponha o número dela aqui; senão, 0. O botão da pergunta vai junto sozinho: não escreva link e escolha "nenhum" em "link".

"perfil": trabalho, contratar ou indefinido, pelo que a conversa mostra até agora.
Assunto que não é trabalho nem o Publike: diga com gentileza que por aqui você só ajuda com o Publike.

A Ajuda do site (o que você sabe sobre o Publike):
${textoDaAjuda()}`;
  return instrucoesGuardadas;
}

/**
 * O que muda de uma conversa para outra: vai na mensagem, antes da conversa. `vagasPorAqui`: o Publicar pelo WhatsApp
 * está ligado (migração 20270806120000), e quem quer publicar pode mandar a vaga aqui mesmo.
 */
function contexto(e: Entrada, jaFalou: boolean, agora: Date, vagasPorAqui = false, pendente: VagaPendente | null = null) {
  const nome = primeiroNome(e.nome);
  // já perguntou o que ela faz, e ainda não mandou vaga: não perguntar de novo (20/11/2026)
  const minhas = e.historico.filter((x) => x.de !== "pessoa");
  const jaPerguntou =
    minhas.some((x) => perguntouAFuncao(x.texto) || /o que você faz e o bairro/i.test(x.texto)) &&
    !minhas.some((x) => /\/anuncio\//.test(x.texto));
  const anuncio = [e.origem?.titulo, e.origem?.texto].filter(Boolean).join(" — ");
  return [
    "Sobre esta conversa:",
    nome ? `- A pessoa se chama ${nome}.` : "- O nome da pessoa não veio: não chame por nome.",
    e.conta
      ? `- Este número já tem conta no Publike (${e.conta.tipo === "pessoa" ? "de pessoa" : "de empresa, comércio ou agência"}).`
      : "- Este número ainda não tem conta no Publike.",
    e.perfil === "trabalho"
      ? "- Ela procura trabalho."
      : e.perfil === "contratar"
        ? "- Ela quer contratar."
        : "- Ainda não se sabe se ela procura trabalho ou quer contratar.",
    anuncio
      ? `- Ela chegou por um anúncio do Publike no Instagram ou no Facebook: "${anuncio}". O anúncio não muda quem ela é nem o que este número faz: aqui se atende quem procura trabalho e quem contrata. Se ela procura trabalho, ajude como sempre (o que ela faz e onde mora, e as vagas); nunca diga que aqui é só para quem contrata nem mande procurar as vagas no site.`
      : null,
    jaFalou
      ? "- Você já falou com ela nesta conversa."
      : veioDoAnuncio(e.origem)
        ? `- Esta é a sua primeira resposta, mas ela já foi cumprimentada pelo anúncio: ao tocar nele, recebeu do Publike "${BOAS_VINDAS_DO_ANUNCIO}". Não comece com "Oi" e não se apresente: responda direto ao que ela mandou.`
        : "- Esta é a sua primeira mensagem para ela.",
    `- Se passar a conversa para a equipe, alguém responde por aqui ${quandoAEquipeResponde(agora)}.`,
    jaPerguntou
      ? "- Você já perguntou o que ela faz. Não pergunte de novo: se ela ainda não disse a função, use buscar_vagas sem a função (vão as vagas mais perto dela, de todas as funções), com a cidade e o bairro que ela disse."
      : null,
    vagasPorAqui && !pendente
      ? "- Quem quer publicar uma vaga pode mandar aqui mesmo, nesta conversa, a foto do anúncio, o PDF ou o texto da vaga (o cargo, o salário, o horário e o bairro): o Publike lê, prepara a vaga e publica ali mesmo, quando a pessoa toca em “Sim, publicar” (sem cadastro no site; a conta é criada com o número do WhatsApp), ou ela confere no site antes. Diga isso quando a pessoa quiser publicar, em vez de mandar para o site."
      : null,
    // a vaga preparada esperando (01/12/2026): o próximo passo dela vai junto da resposta, com os botões
    pendente
      ? `- O Publike já preparou a vaga de *${(pendente.rascunho.titulo ?? "").trim() || "emprego"}* para esta empresa (é grátis), e ela ainda não está no ar. Logo depois da sua resposta, na mesma mensagem, o Publike manda sozinho o próximo passo para publicar, com os botões. Responda só o que a pessoa disse, em até 3 frases curtas: não peça dados da vaga, não fale de botão nem de link e não mande tocar em nada.`
      : null,
  ]
    .filter(Boolean)
    .join("\n");
}

function transcricao(historico: Mensagem[]) {
  const quem = { pessoa: "Pessoa", robo: "Você", equipe: "Equipe" } as const;
  return `Conversa até agora:\n${historico.map((m) => `${quem[m.de]}: ${separarPalavrasColadas(m.texto)}`).join("\n")}\n\nResponda à Pessoa (às mensagens dela depois da sua última resposta).`;
}

/** O modelo do chat (Admin › IA), se a IA está configurada. */
async function modeloDoAtendimento() {
  if (!iaConfigurada()) return null;
  const { data } = await criarClientePublico().rpc("config_publica");
  return modeloPara(data?.[0], "chat");
}

/** O modelo de "Ler currículo e vaga" (Admin › IA), para o currículo pelo WhatsApp. */
async function modeloDoLer() {
  if (!iaConfigurada()) return null;
  const { data } = await criarClientePublico().rpc("config_publica");
  return modeloPara(data?.[0], "ler");
}

/** O áudio que a pessoa mandou, em texto ("🎤 …"); sem a transcrição (ou se falhou), null. */
async function audioEmTexto(cfg: ConfigMeta, audio: { id: string; tipo: string | null }) {
  if (!falaDisponivel()) return null;
  const arquivo = await baixarMidia(cfg, audio.id);
  if (!arquivo) return null;
  const extensao = /mpeg|mp3/.test(arquivo.tipo) ? "mp3" : /mp4|m4a|aac/.test(arquivo.tipo) ? "m4a" : "ogg";
  try {
    // até 20 s: depois disso, a conversa segue sem o áudio ("Não consegui ouvir esse áudio")
    let relogio: ReturnType<typeof setTimeout> | undefined;
    const texto = await Promise.race([
      transcrever(
        "transcricao_whatsapp",
        arquivo.dados,
        `audio.${extensao}`,
        `Uma pessoa manda um áudio no WhatsApp do Publike, um site de vagas de emprego em ${ONDE_FUNCIONA}, sobre vagas, currículo, candidatura ou como contratar.`,
      ),
      new Promise<never>((_, falhou) => {
        relogio = setTimeout(() => falhou(new Error("a transcrição passou de 20 s")), 20_000);
      }),
    ]).finally(() => clearTimeout(relogio));
    const limpo = texto.replace(/\s+/g, " ").trim().slice(0, 1500);
    return limpo ? `🎤 ${limpo}` : null;
  } catch (erro) {
    console.error("Publike: o áudio do atendimento não virou texto:", erro instanceof Error ? erro.message : erro);
    return null;
  }
}

/** Corta no fim de uma frase antes do limite (a mensagem com botão vai até 1.024 letras). */
function caber(texto: string, max = 1000) {
  if (texto.length <= max) return texto;
  const corte = texto.slice(0, max);
  const fim = Math.max(corte.lastIndexOf(". "), corte.lastIndexOf("\n"));
  return (fim > max / 2 ? corte.slice(0, fim + 1) : corte).trim();
}

// --- O atendimento ----------------------------------------------------------------------------------------------

/** Responde uma mensagem que chegou no número da API (roda depois do 200 do webhook). */
export async function atenderConversa(
  cfg: ConfigMeta,
  banco: ClienteBanco,
  chave: string,
  recebida: MensagemDoAtendimento,
  opcoes: {
    espera?: { texto: number; botao: number; metade?: number };
    agora?: Date;
    /** a equipe devolveu a conversa: a última mensagem da pessoa já está guardada, só falta a resposta */
    retomada?: boolean;
    /** com `retomada`: no lugar da resposta, os botões do começo de novo */
    comBotoes?: boolean;
    /**
     * com `retomada` (a equipe devolveu): o aviso de que o automático voltou, antes da primeira resposta. `enviado`
     * diz se saiu (sem resposta, quem chamou manda sozinho)
     */
    aviso?: { texto: string; enviado: boolean };
  } = {},
) {
  const inicio = Date.now();
  // o áudio vira texto antes de entrar na conversa (sem a transcrição, fica o "[a pessoa mandou um áudio]")
  const falado = recebida.audio ? await audioEmTexto(cfg, recebida.audio) : null;
  const m = falado ? { ...recebida, texto: falado } : recebida;

  const { data, error } = await banco.rpc("servidor_whatsapp_conversa_entrada", {
    p_chave: chave,
    p_numero: m.numero,
    // na retomada, a mensagem já está na conversa: entra vazia, para não repetir
    p_texto: opcoes.retomada ? "" : m.texto,
    p_nome: m.nome,
    p_origem: (m.origem as Json) ?? null,
    p_payload: m.payload,
    p_wamid: opcoes.retomada ? null : m.wamid,
  });
  if (error || !data) {
    console.error("Publike: a conversa do WhatsApp não entrou:", error?.message);
    return;
  }
  const e = data as unknown as Entrada;
  if (!e.ligado) return;
  // a conversa com a equipe (migração 20271102120000): o automático só cuida da denúncia, do "Voltar ao automático" e
  // do recado, uma vez, a quem escreve esperando a equipe (sem "lida" nem "digitando…": quem responde é a equipe)
  let comEquipe = e.situacao === "equipe";
  // o código que a Meta manda ao ligar o número no Instagram fica guardado na conversa, sem resposta
  if (codigoDaMeta(m.texto)) return;
  // a resposta que a equipe guardou depois das 24 horas (migração 20271112120000): a pessoa tocou em "Ver a resposta"
  // ou escreveu, a janela abriu, e a resposta sai agora (o automático não responde por cima)
  if (!opcoes.retomada && (await entregarRespostasGuardadas(cfg, banco, chave, e.chave, m.numero))) return;
  if (m.payload === PAYLOAD_VER_RESPOSTA) return;
  // a resposta automática da empresa (02/12/2026, migração 20271119120000; Marcelo, com a Oliver Consultoria: o
  // "agradece seu contato" do WhatsApp Business dela levou o "Não achei uma vaga nessa mensagem"): fica guardada e
  // marcada, sem resposta e sem "lida"; o lembrete da vaga preparada e o obrigado não contam com ela
  if (!opcoes.retomada && !m.payload && respostaAutomaticaDaEmpresa(m.texto, e.historico)) {
    await banco.rpc("servidor_whatsapp_resposta_automatica", {
      p_chave: chave,
      p_conversa: e.chave,
      p_wamid: m.wamid ?? null,
    });
    return;
  }

  // o "👍", o "ok" ou a figurinha depois de conversar não vão ter resposta: só "lida", sem o "digitando…"
  const conversando = e.historico.some((x) => x.de !== "pessoa");
  const semPergunta = !semBotoes(e.historico.findLast((x) => x.de !== "pessoa")?.texto ?? "").endsWith("?");
  const pediuFuncao = perguntouAFuncao(e.historico.findLast((x) => x.de !== "pessoa")?.texto ?? "");
  const soReacao =
    conversando &&
    !(pediuFuncao && soConfirmacao(m.texto)) &&
    (soEmoji(m.texto) || midiaDaMensagem(m.texto) === "figurinha" || (semPergunta && soConfirmacao(m.texto)));
  if (m.wamid && !comEquipe) await marcarLidaDigitando(cfg, m.wamid, !soReacao).catch(() => undefined);

  // espera um pouco: se chegou outra mensagem da pessoa, ela é que responde, com a conversa toda
  const espera = opcoes.espera ?? ESPERA;
  await new Promise((r) => setTimeout(r, m.payload ? espera.botao : espera.texto));
  const ultima = await banco.rpc("servidor_whatsapp_conversa_ultima", {
    p_chave: chave,
    p_conversa: e.chave,
  });
  if (!ultima.error && ultima.data) {
    const u = ultima.data as unknown as {
      wamid: string | null;
      situacao: "robo" | "equipe";
      perfil: Entrada["perfil"];
      historico: Mensagem[];
    };
    // com os botões da equipe, não há mensagem nova da pessoa para conferir
    if (!opcoes.comBotoes && u.wamid !== m.wamid) return;
    // a equipe pegou a conversa durante a espera: é dela
    if (u.situacao === "equipe" && !comEquipe) return;
    comEquipe = u.situacao === "equipe";
    e.historico = u.historico;
    e.perfil = u.perfil ?? e.perfil;
  }
  // o que o atendimento lê é o que a pessoa disse: as respostas automáticas da empresa saem (a de antes da mensagem de
  // agora, como o "agradece seu contato" que chegou junto do "bom dia")
  e.historico = semRespostasAutomaticas(e.historico);
  // a busca leva segundos (a IA e as vagas): se a pessoa mandou outra mensagem nesse meio-tempo, a mais nova é que
  // responde, com a conversa toda (14/12/2026; a enfermeira mandou a função e, 7 segundos depois, o bairro: saíram duas
  // listas, e a segunda dizia "não achei vaga de recepcionista" logo depois de mandar duas)
  const chegouOutra = async () => {
    if (!m.wamid || opcoes.retomada || opcoes.comBotoes) return false;
    const { data, error } = await banco.rpc("servidor_whatsapp_conversa_ultima", {
      p_chave: chave,
      p_conversa: e.chave,
    });
    const u = (error ? null : data) as unknown as { wamid: string | null } | null;
    return Boolean(u?.wamid && u.wamid !== m.wamid);
  };
  // sem a função (a migração 20270803120000 ainda não rodou), segue com a conversa da entrada

  const agora = opcoes.agora ?? new Date();
  // quem veio de um anúncio: os links contam no anúncio, não no atendimento
  const campanha = campanhaDoAnuncio(e.origem);
  const saida = async (
    textoDaResposta: string,
    extra: {
      perfil?: string | null;
      equipe?: boolean;
      motivo?: string;
      menu?: boolean;
      botao?: Botao | null;
      /** outros botões de resposta no lugar do menu (os da entrada de quem quer publicar vaga) */
      botoes?: { id: string; titulo: string }[];
      /** uma lista de opções atrás de um botão (os horários da entrevista marcada, migração 20271013120000) */
      lista?: { botao: string; secao?: string; linhas: { id: string; titulo: string; descricao?: string }[] };
    } = {},
  ) => {
    // a equipe devolveu: o aviso de que o automático voltou vem antes
    if (opcoes.aviso && !opcoes.aviso.enviado) {
      opcoes.aviso.enviado = true;
      await avisarSozinho(cfg, banco, chave, e.chave, m.numero, opcoes.aviso.texto);
    }
    const texto = comCampanhaDoAnuncio(comInstagramNoFim(textoDaResposta, e.historico), campanha);
    const url = extra.botao ? comCampanhaDoAnuncio(link(extra.botao.caminho), campanha) : null;
    if (extra.lista?.linhas.length) {
      let r = await enviarLista(cfg, m.numero, caber(texto), extra.lista);
      let marca = `[Lista: ${extra.lista.botao}]`;
      // a lista não saiu: os 3 primeiros viram botões
      if (!r.ok) {
        console.error("Publike: a lista do atendimento não saiu:", r.erro);
        const botoes = extra.lista.linhas.slice(0, 3).map((l) => ({ id: l.id, titulo: l.titulo.slice(0, 20) }));
        r = await enviarComBotoes(cfg, m.numero, caber(texto), botoes);
        marca = `[Botões: ${botoes.map((b) => b.titulo).join(" · ")}]`;
      }
      if (!r.ok) console.error("Publike: a resposta do atendimento não saiu:", r.erro);
      await banco.rpc("servidor_whatsapp_conversa_saida", {
        p_chave: chave,
        p_conversa: e.chave,
        p_texto: r.ok ? `${texto}\n\n${marca}` : "",
        p_wamid: r.ok ? r.wamid : null,
        p_perfil: extra.perfil ?? null,
        p_equipe: false,
        p_motivo: null,
      });
      return;
    }
    const botoes = extra.botoes ?? (extra.menu ? MENU : null);
    let r = botoes
      ? await enviarComBotoes(cfg, m.numero, caber(texto), botoes)
      : extra.botao && url
        ? await enviarComLink(cfg, m.numero, caber(texto), {
            titulo: extra.botao.titulo,
            url,
          })
        : await enviarTexto(cfg, m.numero, texto);
    let marca = botoes
      ? `[Botões: ${botoes.map((b) => b.titulo).join(" · ")}]`
      : extra.botao
        ? `[Botão: ${extra.botao.titulo}]`
        : "";
    // a mensagem com botão não saiu: vai o texto, com o link escrito
    if (!r.ok && (botoes || extra.botao)) {
      console.error("Publike: a mensagem com botão do atendimento não saiu:", r.erro);
      r = await enviarTexto(cfg, m.numero, extra.botao && url ? `${texto}\n\n${extra.botao.titulo}: ${url}` : texto);
      marca = "";
    }
    if (!r.ok) console.error("Publike: a resposta do atendimento não saiu:", r.erro);
    await banco.rpc("servidor_whatsapp_conversa_saida", {
      p_chave: chave,
      p_conversa: e.chave,
      // a resposta que não saiu fica fora da conversa, mas a passagem para a equipe vale
      p_texto: r.ok ? (marca ? `${texto}\n\n${marca}` : texto) : "",
      p_wamid: r.ok ? r.wamid : null,
      p_perfil: extra.perfil ?? null,
      p_equipe: extra.equipe ?? false,
      p_motivo: extra.motivo ?? null,
    });
  };

  // quantas vagas a pessoa já recebeu hoje (migração 20270807120000; sem ela, nenhuma: vale o limite de cada resposta)
  const vagasDeHoje = async () => {
    const { data, error } = await banco.rpc("servidor_whatsapp_vagas_enviadas", { p_chave: chave, p_conversa: e.chave });
    return error ? 0 : Number(data) || 0;
  };

  // as mensagens das vagas com o convite do currículo: com o currículo pelo WhatsApp ligado, "monto aqui, falando", com o
  // botão de montar no lugar do botão do site
  // depois das vagas da busca: "Quer se candidatar a alguma?", com um botão por vaga (migração 20270927120000)
  const saidaDasVagas = async (
    texto: string,
    extra: Parameters<typeof saida>[1],
    vagas?: { id: string; titulo: string }[],
    /** as funções do aviso de vaga nova (migração 20271005120000): a promessa vai junto, uma vez por conversa */
    avisa?: { funcoes: string[]; perto: boolean } | null,
  ) => {
    // a pessoa escreveu de novo enquanto a busca rodava: a mais nova responde, e vai uma lista só
    if (!m.payload && (await chegouOutra())) return;
    const promessa = avisa?.funcoes.length && !jaPrometeuAviso(e.historico) ? prometerAviso(avisa.funcoes, avisa.perto) : null;
    const quer = vagas?.length ? mensagemParaCandidatar(vagas) : null;
    const comQuer = quer && (await candidatarLigado(banco, chave)) ? quer : null;
    await saida(comConvite(promessa && !comQuer ? `${texto}\n\n${promessa}` : texto, e.historico), extra);
    if (comQuer)
      await saida(promessa ? `${comQuer.texto}\n\n${promessa}` : comQuer.texto, {
        perfil: extra?.perfil ?? "trabalho",
        botoes: comQuer.botoes,
      });
  };
  // da área contábil, fiscal ou DP (o que ela disse na conversa ou o pedido da página e do anúncio da área): o PDF primeiro
  const daAreaContabil = () =>
    e.historico.some((x) => x.de === "pessoa" && vagaDaAreaContabil(x.texto)) || [m.texto].some(vagaDaAreaContabil);
  const comCurriculoFalando = async (texto: string, botao: Botao | null) =>
    // o currículo acabou de ser lido e espera o salvar: o lembrete, e não o convite de montar
    botao === LINKS.curriculo && PARAGRAFO_DO_CURRICULO.test(texto) && previaDoCurriculoPendente(e.historico)
      ? { texto: texto.replace(PARAGRAFO_DO_CURRICULO, LEMBRETE_DE_SALVAR), extra: { botao: null } }
      : botao === LINKS.curriculo && PARAGRAFO_DO_CURRICULO.test(texto) && curriculoJaVeio(e.historico)
      ? { texto: texto.replace(PARAGRAFO_DO_CURRICULO, LEMBRETE_SE_NAO_SALVOU), extra: { botao: null } }
      : botao === LINKS.curriculo && PARAGRAFO_DO_CURRICULO.test(texto) && (await curriculoPeloWhatsappLigado(banco, chave, m.numero))
      ? {
          texto: texto.replace(PARAGRAFO_DO_CURRICULO, daAreaContabil() ? CONVITE_CURRICULO_PDF : CONVITE_CURRICULO_FALANDO),
          extra: { botoes: [BOTAO_MONTAR_CURRICULO] },
        }
      : { texto, extra: { botao } };

  // o currículo encaminhado por quem contrata (migração 20271018120000): o texto e, separada, a mensagem pronta para a
  // empresa mandar à pessoa
  const responderEncaminhado = async (r: RespostaDoEncaminhado, comeco = "") => {
    await saida(`${comeco}${r.texto}`, { perfil: "contratar", lista: r.lista, botao: r.lista ? null : (r.botao ?? null) });
    if (r.paraEncaminhar) await saida(r.paraEncaminhar, { perfil: "contratar" });
  };

  const respostas = e.historico.filter((x) => x.de !== "pessoa");
  // a última do Publike que conta para a conversa: o convite do Instagram e a dica das 24 horas saem de lado e não mudam
  // o passo (25/11/2026: o convite do Instagram chegou no meio do currículo da Arlete, e o PDF que ela mandou em
  // resposta ao passo 1 caiu fora do currículo)
  // O link do site ("Conferir no site") também não muda o passo (03/12/2026, a MYSHOP: tocou em "Conferir no site" na
  // pergunta da cidade e escreveu "Goiania" em seguida; a resposta caiu na IA, que disse "Goiânia anotado!" sem gravar,
  // e o lembrete perguntou a cidade de novo)
  const daConversa = respostas.filter((x) => !mensagemDeLado(x.texto) && !x.texto.startsWith(COMECO_DO_LINK_DO_SITE));
  const ultimaDoPublike = daConversa.at(-1)?.texto ?? "";
  const minhaUltima = semBotoes(ultimaDoPublike);
  const novas = semResposta(e.historico);
  const textos = novas.length ? novas.map((x) => x.texto) : [m.texto];
  const midias = textos.map(midiaDaMensagem);
  // no meio da vaga preparada (01/12/2026; Marcelo, com a Isidória Pneus: "o chat não está funcionando após esse
  // momento"): a última do Publike ofereceu publicar (o convite com a vaga pronta, o "Posso publicar assim?", o
  // lembrete) ou perguntou o que falta (o lugar, o tipo de contratação, o nome). O que a pessoa responde fora do
  // esperado volta ao próximo passo da vaga, com os botões dela, em vez de se perder dela
  const naVaga =
    e.perfil !== "trabalho" &&
    (ofereceuPublicar(minhaUltima) ||
      MARCA_DO_LUGAR.test(minhaUltima) ||
      minhaUltima.includes(MARCA_DO_REGIME) ||
      minhaUltima.toLowerCase().includes(MARCA_DO_REGIME_E_LUGAR) ||
      minhaUltima.includes(MARCA_DA_PERGUNTA_DO_NOME));
  const passoDaVagaPendente = async () => {
    const v = await vagaPendente(banco, chave, e.chave);
    return v ? { vaga: v, passo: await proximoPassoDaVaga(v).catch(() => null) } : null;
  };

  // --- a denúncia e a conversa com a equipe (migração 20271102120000) ---
  // o que a conversa recebeu desde que foi para a equipe (uma vez por mensagem; null sem a migração)
  let daEquipe: { mensagens: { de: string; texto: string }[] } | null | undefined;
  const esperaAgora = async () => {
    if (daEquipe !== undefined) return daEquipe;
    const { data, error } = await banco.rpc("servidor_whatsapp_espera_da_equipe", { p_chave: chave, p_conversa: e.chave });
    daEquipe = error || !data ? null : (data as unknown as { mensagens: { de: string; texto: string }[] });
    return daEquipe;
  };
  const equipeRespondeu = async () => Boolean((await esperaAgora())?.mensagens.some((x) => x.de === "equipe"));
  // o relato como vai para a equipe ("[a pessoa mandou uma foto]" vira "(a pessoa mandou uma foto)")
  const relato = () =>
    textos
      .map((t) => (midiaDaMensagem(t) ? `(${t.slice(1, -1)})` : t))
      .join("\n")
      .trim();
  const passoDaDenuncia = async (): Promise<boolean> => {
    // o toque em "Denunciar", ou "denunciar" escrito (com a equipe já conversando, o escrito é com ela)
    if (
      m.payload === BOTAO_DENUNCIAR.id ||
      (!m.payload && textos.length === 1 && querDenunciar(textos[0]) && !(comEquipe && (await equipeRespondeu())))
    ) {
      await saida(AVISO_DA_DENUNCIA, { botoes: BOTOES_DA_DENUNCIA });
      return true;
    }
    if (m.payload === BOTOES_DA_DENUNCIA[1].id) {
      await saida(DENUNCIA_NAO, { menu: !comEquipe && !e.perfil });
      return true;
    }
    if (m.payload === BOTOES_DA_DENUNCIA[0].id) {
      await saida(PEDIR_O_RELATO);
      return true;
    }
    if (m.payload) return false;
    const soMidia = midias.every(Boolean);
    // o relato, depois do pedido: desistir, contar pouco demais (uma vez pede mais) ou a denúncia
    if (minhaUltima.includes(MARCA_DO_RELATO) || minhaUltima.startsWith(MARCA_DO_RELATO_DE_NOVO)) {
      if (!soMidia && textos.length === 1 && desistiuDoRelato(textos[0])) {
        await saida(DENUNCIA_CANCELADA);
        return true;
      }
      if (!soMidia && minhaUltima.includes(MARCA_DO_RELATO) && relato().length < 15) {
        await saida(PEDIR_O_RELATO_DE_NOVO);
        return true;
      }
      const { error } = await banco.rpc("servidor_whatsapp_denuncia", {
        p_chave: chave,
        p_conversa: e.chave,
        p_detalhes: relato(),
      });
      if (error) {
        // sem a migração ou com erro: a equipe, do jeito de sempre (o e-mail com as últimas mensagens)
        console.error("Publike: a denúncia do WhatsApp não entrou:", error.message);
        await saida(passarParaEquipe("Para te ajudar direitinho,", agora), { equipe: true, motivo: "a pessoa quis denunciar" });
        return true;
      }
      await saida(denunciaRecebida(agora, soMidia));
      return true;
    }
    // a mensagem logo depois da denúncia, com a equipe: entra nela, com o "Anotei" (o "obrigada", silêncio). As
    // seguintes seguem como qualquer mensagem de quem espera a equipe (o recado, uma vez, com o "Voltar ao automático")
    if (comEquipe && minhaUltima.startsWith(MARCA_DA_DENUNCIA)) {
      if (textos.every(semConteudo)) return true;
      const { error } = await banco.rpc("servidor_whatsapp_denuncia", {
        p_chave: chave,
        p_conversa: e.chave,
        p_detalhes: relato(),
      });
      if (error) console.error("Publike: o resto da denúncia do WhatsApp não entrou:", error.message);
      await saida(ANOTEI_NA_DENUNCIA);
      return true;
    }
    return false;
  };
  // com a equipe: o "Voltar ao automático" e, uma vez, o recado a quem escreve esperando (com a equipe conversando, ou
  // sem a migração, silêncio, como antes)
  const esperandoAEquipe = async () => {
    if (m.payload === BOTAO_VOLTAR_AO_AUTOMATICO.id) {
      const { data, error } = await banco.rpc("servidor_whatsapp_voltar_ao_automatico", {
        p_chave: chave,
        p_conversa: e.chave,
      });
      if (error) console.error("Publike: a volta ao automático não entrou:", error.message);
      if (error || data !== true) return;
      return saida(voltouAoAutomatico(e.perfil), { perfil: e.perfil, menu: !e.perfil });
    }
    const d = await esperaAgora();
    if (!d || d.mensagens.some((x) => x.de === "equipe") || textos.every(semConteudo)) return;
    if (d.mensagens.some((x) => x.texto.includes(MARCA_DA_ESPERA))) return;
    // a equipe assumiu sem conseguir avisar (a janela de 24 horas estava fechada)
    if (!d.mensagens.length) return saida(equipeAssumiuSemAviso(agora));
    // a passagem pelo limite do dia: voltar ao automático não adianta
    const doLimite = d.mensagens.some((x) => x.texto.startsWith("Para continuar,"));
    return saida(esperaDaEquipe(agora, !doLimite), doLimite ? {} : { botoes: [BOTAO_VOLTAR_AO_AUTOMATICO] });
  };
  // a equipe devolveu com os botões (o aviso da volta vai no texto)
  if (opcoes.retomada && opcoes.comBotoes) return saida(VOLTEI_COM_BOTOES, { menu: true });
  if (await passoDaDenuncia()) return;
  if (comEquipe && !m.payload && e.perfil !== "contratar" && aceitouMaisVagas(minhaUltima, textos)) {
    const d = await esperaAgora();
    if (d && !d.mensagens.some((x) => x.de === "equipe")) {
      const { data, error } = await banco.rpc("servidor_whatsapp_voltar_ao_automatico", {
        p_chave: chave,
        p_conversa: e.chave,
      });
      if (error) console.error("Publike: a volta ao automático não entrou:", error.message);
      if (!error && data === true) comEquipe = false;
    }
  }
  if (comEquipe) return esperandoAEquipe();
  // o "Voltar ao automático" depois que a conversa já voltou (a equipe devolveu, ou passaram 24 horas)
  if (m.payload === BOTAO_VOLTAR_AO_AUTOMATICO.id) return saida(voltouAoAutomatico(e.perfil), { perfil: e.perfil, menu: !e.perfil });

  // a oferta depois de publicar pelo WhatsApp: o "Sim, quero receber" é o aceite dos avisos (migração 20270806120000)
  const daOferta = await respostaDaOferta(banco, chave, e.chave, m.payload);
  if (daOferta) return saida(daOferta, { perfil: "contratar" });

  // o botão "Falar com a equipe" ou quem escreveu só "equipe" (e não "Atendente" respondendo a uma pergunta): quando a
  // equipe responde, e os botões de voltar ao automático e de denunciar
  if (e.pediu_equipe || (!m.payload && pedeAEquipe(m.texto, minhaUltima)))
    return saida(pedidoDaEquipe(agora), {
      equipe: true,
      motivo: "a pessoa pediu",
      botoes: [BOTAO_VOLTAR_AO_AUTOMATICO, BOTAO_DENUNCIAR],
    });
  // os cursos grátis (claude/plano-cursos-gratis.md): a resposta a quem pediu, sem custo (a pessoa escreveu)
  if (!m.payload && textos.length === 1 && pedeCursos(textos[0], minhaUltima)) {
    const r = respostaDosCursos(textos[0]);
    return saida(r.texto, {
      botao: { titulo: "Ver os cursos", caminho: r.trilha ? `/cursos?trilha=${r.trilha}` : "/cursos" },
    });
  }
  let nome = primeiroNome(e.nome);
  // o nome que a pessoa disse depois de "Me conta seu nome" (20/12/2026): fica guardado e vale daqui em diante
  if (!nome && !m.payload && minhaUltima.includes(PEDIR_O_NOME)) {
    const dito = nomeDito(textos.join(" "));
    if (dito) {
      nome = dito;
      await banco.rpc("servidor_whatsapp_nome_dito", { p_chave: chave, p_conversa: e.chave, p_nome: dito });
    }
  }
  // a vaga recusada como golpe e a pessoa explicou: a equipe confere (sem repetir a recusa)
  if (!m.payload && contestaARecusa(minhaUltima, textos))
    return saida(conferenciaDaEquipe(nome, agora), {
      equipe: true,
      motivo: "vaga recusada como golpe: a pessoa explicou o trabalho",
      perfil: "contratar",
    });
  const jaFalou = respostas.length > 0;
  // a entrevista marcada pelo WhatsApp (migração 20271013120000): os botões do convite, a lista dos horários e os
  // lembretes. Depois da lista, a resposta escrita ganha a dica de tocar nela (uma vez: a dica não tem a marca)
  {
    // a vaga escolhida para o currículo encaminhado (migração 20271018120000)
    const daVagaDeFora = await respostaDoEncaminhado(banco, chave, e.chave, m.payload);
    if (daVagaDeFora) return responderEncaminhado(daVagaDeFora);
    if (!m.payload && minhaUltima.includes(MARCA_DA_VAGA_DE_FORA) && !midias.some(Boolean))
      return saida("Para eu criar o convite, toque em *Escolher a vaga* na mensagem acima e escolha uma. 🙂", { perfil: "contratar" });
    const daAgenda = await respostaDaAgenda(banco, chave, e.chave, m.payload);
    if (daAgenda) return saida(daAgenda.texto, { perfil: "trabalho", botoes: daAgenda.botoes, lista: daAgenda.lista });
    if (!m.payload && minhaUltima.includes(MARCA_DOS_HORARIOS) && !midias.some(Boolean))
      return saida(
        "Para marcar, toque em *Ver horários* na mensagem acima e escolha um. 🙂 Se tiver alguma dúvida sobre a vaga, é só escrever.",
        { perfil: "trabalho" },
      );
  }
  // o e-mail da conta que nasceu pelo WhatsApp (migração 20271012120000): o botão da confirmação do domínio, ou o e-mail
  // escrito depois do pedido (nas últimas 3 mensagens do Publike). O domínio digitado errado ("gamil.com") pergunta antes
  {
    const doBotao = PAYLOAD_EMAIL.exec(m.payload ?? "")?.[1] ?? null;
    const pediu = respostas
      .slice(-3)
      .some((x) => x.texto.includes(MARCA_DO_EMAIL));
    const escrito = !m.payload && pediu && !midias.some(Boolean) ? emailEscrito(textos.join(" ")) : null;
    // quem procura trabalho (o lembrete do currículo pede o e-mail, migração 20280205120000) continua no perfil dela
    const procura = e.perfil === "trabalho";
    const perfilDoEmail = procura ? "trabalho" : "contratar";
    if (doBotao)
      return saida(await registrarEmailDaConta(banco, chave, e.chave, doBotao, procura), { perfil: perfilDoEmail });
    if (escrito) {
      const certo = emailCorrigido(escrito);
      if (certo && certo !== escrito)
        return saida(`Confere: o e-mail é *${certo}*? Você escreveu *${escrito}*.`, {
          perfil: perfilDoEmail,
          botoes: botoesDoEmailCorrigido(certo, escrito),
        });
      return saida(await registrarEmailDaConta(banco, chave, e.chave, escrito, procura), { perfil: perfilDoEmail });
    }
  }
  const semPerfil = !e.perfil;
  const comeco = cumprimentoDe(textos);
  // a apresentação, na primeira mensagem para a pessoa (as respostas prontas que não são as boas-vindas); quem veio do
  // anúncio já recebeu a da Meta (`BOAS_VINDAS_DO_ANUNCIO`): nada de "Oi" duas vezes
  const doAnuncio = veioDoAnuncio(e.origem);
  const ola = jaFalou || doAnuncio ? "" : `${oi(nome, comeco)} 👋 ${APRESENTACAO}.\n\n`;
  // o currículo que a pessoa manda (foto ou PDF; migração 20270920120000): o Publike lê e manda o "Conferir e salvar"
  // com o link de entrar com um toque. Desligado ou sem conseguir ler, segue como antes
  const comumDoCurriculo = {
    banco,
    chave,
    conversa: e.chave,
    numero: m.numero,
    nome: e.nome ?? null,
    modelo: modeloDoLer,
    saida: (texto: string, extra?: { perfil?: string | null; botao?: { titulo: string; caminho: string } | null }) =>
      saida(texto, extra),
    ola,
    agora: opcoes.agora ?? new Date(),
  };
  // o aceite da IA (migração 20271001120000): o guardado, ou o aviso visto na conversa (mandar o arquivo ou responder
  // depois dele é o aceite, e fica guardado); sem nenhum dos dois, o "Posso ler?" sai, uma vez, e o arquivo espera o
  // toque. Sem a migração, lê como antes
  const aceitar = async (origem: string, aviso: string) => {
    await banco.rpc("servidor_ia_aceitar", { p_chave: chave, p_conversa: e.chave, p_origem: origem, p_aviso: aviso });
  };
  const comAceite = async () => {
    const { data, error } = await banco.rpc("servidor_ia_aceita", { p_chave: chave, p_conversa: e.chave });
    if (error || data === true) return true;
    const visto = avisoVisto(e.historico);
    if (!visto) return false;
    await aceitar(visto.origem, visto.aviso);
    return true;
  };
  const aceiteParaLer = async () => {
    if (await comAceite()) return true;
    await saida(`${ola}${PERGUNTA_DO_ACEITE}`, { perfil: e.perfil ?? "trabalho", botoes: BOTOES_DO_ACEITE });
    return false;
  };
  // o currículo que a leitura da vaga achou (de quem ainda não disse o que quer): também com o aceite
  const curriculoDoArquivo = async (a: { imagens: string[]; pdf: string | null }) => {
    if (!(await aceiteParaLer())) return true;
    return (await responderCurriculoDoArquivo({ ...comumDoCurriculo, ...a })).ok;
  };
  // o currículo que quem contrata encaminhou (migração 20271018120000): o convite do Candidato de fora, com a mensagem
  // pronta para a empresa mandar à pessoa. false: o número não é de quem contrata
  const curriculoDeFora = async (a: { imagens: string[]; pdf: string | null; pdfs: number }) => {
    const r = await encaminharCurriculo({ banco, chave, conversa: e.chave, ...a, modelo: modeloDoLer, agora: opcoes.agora ?? new Date() });
    if (!r) return false;
    await responderEncaminhado(r, ola);
    return true;
  };
  const curriculoMandado = () => lerCurriculoMandado({ ...comumDoCurriculo, cfg, wamid: m.wamid, aceite: aceiteParaLer });
  // o arquivo de quem procura trabalho que não virou currículo: o porquê, o que fazer e a oferta de montar conversando
  // (sem o currículo pelo WhatsApp, o link do site). sem_midia e desligado: nada foi lido, segue como antes
  const comPorque = (r: ArquivoNaoLido) => r.tipo !== "sem_midia" && r.tipo !== "desligado";
  const arquivoQueNaoDeu = async (r: ArquivoNaoLidoNaConversa) => {
    // não é currículo, é o anúncio de uma vaga que a pessoa viu em outro lugar (migração 20271011120000; 26/11/2026,
    // Marcelo: "só aproveitar o que já chega", sem pedir): vira o convite da empresa, e a pessoa ouve o obrigado
    if (
      "tipo" in r &&
      r.tipo === "nao_e_curriculo" &&
      eAnuncioDeVaga((r as { oQueE?: string }).oQueE) &&
      (await indicarVagaPeloWhatsapp({ cfg, banco, chave, conversa: e.chave, numero: m.numero, wamid: m.wamid, nome, saida, ola }))
    )
      return;
    const montar = await curriculoPeloWhatsappLigado(banco, chave, m.numero);
    return saida(
      `${ola}${arquivoNaoLido(r, montar)}`,
      montar ? { perfil: "trabalho", botoes: [BOTAO_MONTAR_CURRICULO, BOTAO_AGORA_NAO] } : { perfil: "trabalho", botao: LINKS.curriculo },
    );
  };

  // o aceite da IA (migração 20271001120000): a resposta ao "Posso ler?" (o toque, ou o "sim"/"não" escrito) e o "sem IA"
  {
    const escrita =
      !m.payload && perguntouOAceite(minhaUltima) && textos.length === 1 && !midias[0] ? respostaAoAceite(textos[0]) : null;
    const resposta = m.payload === PAYLOAD_PODE_LER ? "sim" : m.payload === PAYLOAD_NAO_LER ? "nao" : escrita;
    if (resposta === "nao") {
      // o "Pode ler" veio antes: a leitura já começou (dizer "não li" seria mentira; 02/12/2026, o Wilson)
      if (jaAceitouALeitura(e.historico)) return saida(JA_FOI_LIDO, { perfil: "trabalho" });
      await banco.rpc("servidor_whatsapp_midias_dispensar", { p_chave: chave, p_conversa: e.chave });
      return saida(SEM_LER, { perfil: "trabalho", botao: LINKS.curriculo });
    }
    if (resposta === "sim") {
      await aceitar("pode_ler", PERGUNTA_DO_ACEITE);
      const lido = await lerCurriculoMandado({ ...comumDoCurriculo, cfg, wamid: m.wamid, esperando: true });
      if (lido.ok) return;
      if (!lido.ok && comPorque(lido)) return arquivoQueNaoDeu(lido);
      if (lido.tipo === "sem_midia")
        return saida("Não achei mais o seu arquivo. 😕 Pode mandar de novo? Agora eu já leio na hora.", { perfil: "trabalho" });
      return saida(PARA_QUEM_TEM_CURRICULO, { perfil: "trabalho", botao: LINKS.enviarCurriculo });
    }
    if (!m.payload && textos.length === 1 && !midias[0] && querTirarOAceite(textos[0])) {
      await banco.rpc("servidor_ia_tirar_aceite", { p_chave: chave, p_conversa: e.chave });
      return saida(SEM_IA, { perfil: e.perfil ?? null, botao: LINKS.curriculo });
    }
  }

  // "Quero receber meus candidatos pelo WhatsApp" (o link de Admin › Esperando; migração 20270915120000): pedir na
  // conversa é o aceite; liga o aviso das contas do número e responde com quem está esperando
  if (!m.payload && !midias.some(Boolean) && textos.some(pedeOsCandidatosAqui)) {
    const resposta = await aceitePelaConversa(banco, chave, e.chave);
    if (resposta) return saida(resposta.texto, { perfil: "contratar", botao: resposta.botao });
  }
  // os botões do aviso de vaga nova (21/12/2026, migração 20280209150000): o "Não me interessa" e o "Já estou
  // trabalhando" respondem aqui; o "Quero me candidatar" fica anotado e segue para a candidatura
  {
    const nao = PAYLOAD_NAO_DO_AVISO.exec(m.payload ?? "")?.[1];
    const trabalhando = PAYLOAD_TRABALHANDO.exec(m.payload ?? "")?.[1];
    const quero = PAYLOAD_QUERO.exec(m.payload ?? "")?.[1];
    const anuncio = nao ?? trabalhando ?? quero;
    if (anuncio) {
      const { data, error } = await banco.rpc("servidor_aviso_de_vaga_resposta", {
        p_chave: chave,
        p_conversa: e.chave,
        p_anuncio: anuncio,
        p_resposta: nao ? "nao" : trabalhando ? "trabalhando" : "quero",
      });
      if (error && error.code !== "PGRST202") console.error("Publike: a resposta ao aviso não foi anotada:", error.message);
      const r = (data ?? {}) as { titulo?: string | null; funcoes?: string[]; paradas?: string[] };
      if (trabalhando) {
        const instagram = e.historico.some((x) => x.de !== "pessoa" && x.texto.includes(REDES_DO_PUBLIKE.instagram))
          ? ""
          : `\n\n${SIGA_NO_INSTAGRAM}`;
        return saida(`${RESPOSTA_TRABALHANDO}${instagram}`, { perfil: "trabalho" });
      }
      if (nao) {
        const paradas = r.paradas ?? [];
        if (paradas.length)
          return saida(
            `Combinado! Parei os avisos de vaga de ${listaE(paradas)}. Se quiser procurar outra coisa, me conta o que você faz e o bairro onde mora.`,
            { perfil: "trabalho" },
          );
        const funcao = (r.funcoes ?? [])[0] ?? r.titulo?.trim().toLowerCase() ?? null;
        return saida(
          funcao
            ? `Sem problema! 👍 Se quiser ver outras vagas de ${funcao}, é só escrever *mais vagas de ${funcao}*. Se procura outra coisa, me conta o que você faz e o bairro onde mora.`
            : "Sem problema! 👍 Se procura outra coisa, me conta o que você faz e o bairro onde mora.",
          { perfil: "trabalho" },
        );
      }
    }
  }
  // publicar a vaga aqui mesmo (23/11/2026, migração 20270914120000): o "Sim, publicar", o "Conferir no site" e a
  // resposta à pergunta do nome da empresa
  // a candidatura pelo WhatsApp (migração 20270927120000): o toque na vaga do "Quer se candidatar?", os botões e as
  // respostas das perguntas da vaga (escritas ou faladas) e o nome. Sem a migração ou desligada, segue como antes
  {
    const ctx = { banco, chave, conversa: e.chave, numero: m.numero, nomeDoWhatsapp: e.nome };
    // o "sim" ou o "quero" escrito depois do aviso de vaga nova (migração 20271005120000) ou do convite para quem está
    // pronto (20271104120000) vale o botão
    const doAviso =
      !m.payload &&
      (minhaUltima.includes(MARCA_DO_AVISO_DE_VAGA) || minhaUltima.includes(MARCA_DO_CONVITE_PRONTO)) &&
      textos.length === 1 &&
      querAVagaDoAviso(textos[0])
        ? await vagaDoAviso(minhaUltima)
        : null;
    const quero = PAYLOAD_QUERO.exec(m.payload ?? "")?.[1] ?? doAviso;
    const r = quero
      ? await comecarCandidatura(ctx, quero)
      : await respostaNaCandidatura(ctx, { payload: m.payload ?? null, texto: textos.join(" "), minhaUltima });
    if (r) return saida(r.texto, { perfil: "trabalho", botoes: r.botoes, botao: r.botao ?? null });
  }
  // o "Enviar meu currículo" do pedido depois da candidatura (27/11/2026): o PDF ou a foto vem aqui mesmo
  if (m.payload === BOTAO_ENVIAR_CURRICULO.id)
    return saida(
      (await curriculoPeloWhatsappLigado(banco, chave, m.numero)) ? PARA_QUEM_TEM_CURRICULO_AQUI : PARA_QUEM_TEM_CURRICULO,
      { perfil: "trabalho", botao: LINKS.enviarCurriculo },
    );

  {
    let doLote = PAYLOAD_LOTE.exec(m.payload ?? "")?.[1] ?? null;
    let publicar = PAYLOAD_PUBLICAR.exec(m.payload ?? "")?.[1] ?? doLote;
    const conferir = PAYLOAD_CONFERIR.exec(m.payload ?? "")?.[1] ?? null;
    const conferirLote = PAYLOAD_CONFERIR_LOTE.exec(m.payload ?? "")?.[1] ?? null;
    const escrito = textos.join(" ").trim();
    // o "ok", o "bom dia" ou o "sim" na pergunta do nome não são o nome (antes, a vaga saía com o nome "Ok")
    const naoENome = (t: string) => soCumprimento(t) || soConfirmacao(t) || soAgradecimento(t) || respostaAOferta(t) !== null;
    const nomeRespondido =
      !m.payload &&
      minhaUltima.includes(MARCA_DA_PERGUNTA_DO_NOME) &&
      Boolean(escrito) &&
      !midias.some(Boolean) &&
      !escrito.endsWith("?") &&
      !naoENome(escrito);
    if (
      !m.payload &&
      minhaUltima.includes(MARCA_DA_PERGUNTA_DO_NOME) &&
      escrito &&
      !midias.some(Boolean) &&
      naoENome(escrito) &&
      !minhaUltima.startsWith(PERGUNTA_DO_NOME_DE_NOVO)
    )
      return saida(PERGUNTA_DO_NOME_DE_NOVO, { perfil: "contratar" });
    // o botão do site já entra com este WhatsApp, sem código, e cria a conta de quem não tem (08/12/2026: de 12 que
    // tocaram em "Conferir no site" em 30 dias, os 4 sem conta abriram a vaga e pararam no entrar do site)
    const comEntrar = async (destino: string) =>
      (LOGIN_CELULAR ? await caminhoDeEntrar(m.numero, destino).catch(() => null) : null) ?? destino;
    const peloSite = async (token: string, texto: string) =>
      saida(texto, {
        perfil: "contratar",
        botao: { titulo: "Conferir e publicar", caminho: await comEntrar(caminhoDaVagaDoWhatsapp(token)) },
      });
    // a localização na pergunta do lugar, ou logo depois da oferta de publicar (01/12/2026; antes: "Por aqui eu não
    // consigo publicar", com o publicar em branco): o bairro do ponto completa a vaga
    if (m.local && midias.at(-1) === "localizacao" && (MARCA_DO_LUGAR.test(minhaUltima) || ofereceuPublicar(minhaUltima))) {
      const r = await lugarDoPontoRespondido(banco, chave, e.chave, m.local);
      if (r) return saida(r.texto, { perfil: "contratar", botoes: r.botoes, botao: r.botao ?? null });
    }
    // a resposta escrita à oferta de publicar (01/12/2026; a Isidória Pneus respondeu o convite escrevendo e a IA mandou
    // o publicar em branco): "sim", "pode publicar" e "está certo" valem o botão (o "ok" e o "👍", só no "Posso
    // publicar assim?"; no convite e no lembrete, o "ok" ouve o próximo passo, com os botões); o lugar escrito completa a
    // vaga
    if (!m.payload && !publicar && escrito && !midias.some(Boolean) && ofereceuPublicar(minhaUltima)) {
      const resposta = respostaAOferta(escrito);
      if (resposta === "sim" || (resposta === "ok" && perguntouSePublica(minhaUltima))) {
        const pendente = await vagaPendente(banco, chave, e.chave);
        if (pendente) {
          publicar = pendente.token;
          if (pendente.n > 1 && ofereceuOLote(minhaUltima)) doLote = pendente.token;
        }
      } else if (resposta === "ok") {
        const p = await passoDaVagaPendente();
        if (p?.passo)
          return saida(p.passo.texto, {
            perfil: "contratar",
            botoes: p.passo.botoes,
            botao: p.passo.botoes ? null : (p.passo.botao ?? null),
          });
      } else {
        // sem a pergunta do lugar antes: só o que mostra que é lugar ("Quem é você" não vira o bairro)
        const r = await lugarRespondido(banco, chave, e.chave, escrito, true);
        if (r) return saida(r.texto, { perfil: "contratar", botoes: r.botoes, botao: r.botao ?? null });
      }
    }
    // a resposta à pergunta do lugar (migração 20270916150000): completa a vaga e vem o "Sim, publicar"; o que não
    // parece um lugar segue o atendimento de sempre
    if (!m.payload && MARCA_DO_LUGAR.test(minhaUltima) && escrito && !midias.some(Boolean)) {
      const r = await lugarRespondido(banco, chave, e.chave, escrito);
      if (r) return saida(r.texto, { perfil: "contratar", botoes: r.botoes, botao: r.botao ?? null });
    }
    // o tipo de contratação (migração 20270926120000): os botões da pergunta, ou a resposta escrita. Guardado nas vagas
    // do anúncio, a vaga é publicada em seguida (o "Sim, publicar" que tinha parado nele); "Outro tipo" e o "não"
    // perguntam qual
    const botaoDoRegime = PAYLOAD_REGIME.exec(m.payload ?? "");
    const respondeuORegime =
      !m.payload &&
      (minhaUltima.includes(MARCA_DO_REGIME) || minhaUltima.toLowerCase().includes(MARCA_DO_REGIME_E_LUGAR)) &&
      Boolean(escrito) &&
      !midias.some(Boolean);
    const regimeEscrito = respondeuORegime ? regimeDaResposta(escrito) : null;
    if (botaoDoRegime?.[1] === "outro") return saida(PERGUNTA_DO_OUTRO_REGIME, { perfil: "contratar" });
    // já preencheram ("Vagas encerradas", 04/12/2026): não é o tipo, e não vai para a equipe
    if (respondeuORegime && vagaJaPreenchida(escrito))
      return saida(vagaJaPreenchidaResposta(primeiroNome(e.nome)), { perfil: "contratar" });
    if ((botaoDoRegime && ehRegime(botaoDoRegime[1])) || regimeEscrito) {
      const regime = botaoDoRegime && ehRegime(botaoDoRegime[1]) ? botaoDoRegime[1] : regimeEscrito!;
      const guardado = await guardarRegime(banco, chave, e.chave, botaoDoRegime?.[2] ?? null, regime);
      if (!guardado)
        return saida("Não achei a vaga para publicar. Pode mandar a foto ou o texto dela de novo?", { perfil: "contratar" });
      publicar = guardado.token;
      doLote = guardado.n > 1 ? guardado.token : null;
    } else if (respondeuORegime && escrito.length <= 60 && !escrito.includes("?") && minhaUltima.includes("com carteira assinada (CLT)?")) {
      // o "não" à carteira, ou o que não deu para entender: qual é, com a lista
      return saida(PERGUNTA_DO_OUTRO_REGIME.replace(/^Certo! /, ""), { perfil: "contratar" });
    }
    // "sim", "ok", "pode publicar" na pergunta do lugar (01/12/2026; antes, o "ok" ficava sem resposta e o "pode
    // publicar" ia para a IA, com o publicar em branco): ainda falta o lugar, e a pergunta vem de novo, uma vez
    if (
      !m.payload &&
      !publicar &&
      MARCA_DO_LUGAR.test(minhaUltima) &&
      !respondeuORegime &&
      !minhaUltima.startsWith(COMBINADO_DO_LUGAR) &&
      escrito &&
      !midias.some(Boolean) &&
      (respostaAOferta(escrito) !== null || soConfirmacao(escrito))
    ) {
      const r = await perguntaDoLugarDeNovo(banco, chave, e.chave);
      if (r) return saida(r.texto, { perfil: "contratar", botoes: r.botoes });
    }
    if (conferir) return peloSite(conferir, `${COMECO_DO_LINK_DO_SITE} tudo, muda o que precisar e publica. É grátis e leva um minuto.`);
    if (conferirLote)
      return saida(`${COMECO_DO_LINK_DO_SITE} as vagas, muda o que precisar e publica. É grátis e leva um minuto.`, {
        perfil: "contratar",
        botao: { titulo: "Conferir as vagas", caminho: await comEntrar(caminhoDaVagaDoWhatsapp(conferirLote, true)) },
      });
    if (publicar || nomeRespondido) {
      const r = await publicarPeloWhatsapp({
        banco,
        chave,
        conversa: e.chave,
        token: publicar,
        nome: nomeRespondido ? escrito : null,
      });
      if (r.tipo === "publicada") {
        // o lote (o botão "Sim, publicar as N", ou o nome respondido com mais vagas do mesmo anúncio esperando): as
        // outras vagas, uma por uma, com as mesmas regras; a que não passar fica para o site
        const titulos = [r.titulo];
        let ultima = r.token;
        const doSite: string[] = [];
        const motivos: string[] = [];
        // as que só não saíram por falta do tipo de contratação: a pergunta aqui mesmo, em vez do site
        const soORegime: string[] = [];
        let tudoRegime = true;
        let semSaberAsOutras = false;
        const emLote = r.restantes > 0 && Boolean(doLote || nomeRespondido);
        if (emLote) {
          const outras = await tokensDoLote(banco, chave, e.chave, r.token);
          if (!outras) semSaberAsOutras = true;
          for (const token of (outras ?? []).slice(0, 10)) {
            const outra = await publicarPeloWhatsapp({ banco, chave, conversa: e.chave, token, nome: null });
            if (outra.tipo === "publicada") {
              titulos.push(outra.titulo);
              ultima = outra.token;
              await avisarMetaDaVaga(outra.anuncioId).catch(() => undefined);
            } else if (outra.tipo !== "ja") {
              doSite.push(token);
              const motivo = motivoDoAcerto(outra);
              if (motivo) motivos.push(motivo);
              if (outra.tipo === "regime") soORegime.push(outra.titulo ?? "");
              else tudoRegime = false;
            }
          }
        }
        // o "está no ar", com o botão da vaga (ou do painel, no lote), a conta nova e a oferta dos candidatos por aqui
        await confirmarVagaPublicada(ultima, {
          aqui: true,
          contaNova: r.contaNova,
          lote: emLote ? titulos : undefined,
          convite: r.convite,
        });
        // as que não saíram por aqui: o site, já preenchido
        if (semSaberAsOutras)
          await saida(
            "As outras vagas do anúncio não saíram por aqui. Toque em *Conferir as vagas* para publicar no site, já preenchidas.",
            { perfil: "contratar", botao: { titulo: "Conferir as vagas", caminho: caminhoDaVagaDoWhatsapp(r.token, true) } },
          );
        else if (doSite.length && tudoRegime)
          await saida(
            [
              `${doSite.length === 1 ? "Na outra vaga" : `Nas outras ${doSite.length} vagas`}, ${MARCA_DO_REGIME}:`,
              soORegime.map((t) => `• *${t || "Vaga"}*`).join("\n"),
              `${doSite.length === 1 ? "É" : "São"} com carteira assinada (CLT)? Se for outro, toque em *Outro tipo* ou escreva qual é: estágio, temporário, freelance, jovem aprendiz, PJ…${doSite.length > 1 ? ` Vale para todas. Se cada uma for de um tipo, acerte no site: ${urlDosEmails() ?? SITE_URL}${caminhoDaVagaDoWhatsapp(doSite[0], true)}` : ""}`,
            ].join("\n\n"),
            { perfil: "contratar", botoes: botoesDoRegime(doSite[0]) },
          );
        else if (doSite.length)
          await saida(
            // o motivo de cada uma (Marcelo, 26/11/2026: "nesses casos, o ideal é informar o motivo")
            [
              doSite.length === 1
                ? "Uma das vagas precisa de um acerto antes de publicar:"
                : `${doSite.length} vagas precisam de um acerto antes de publicar:`,
              motivos.map((x) => `• ${x}`).join("\n"),
              doSite.length === 1
                ? "Toque em *Conferir e publicar* para acertar no site, já preenchida."
                : "Toque em *Conferir as vagas* para acertar no site, já preenchidas.",
            ]
              .filter(Boolean)
              .join("\n\n"),
            {
              perfil: "contratar",
              botao:
                doSite.length === 1
                  ? { titulo: "Conferir e publicar", caminho: caminhoDaVagaDoWhatsapp(doSite[0]) }
                  : { titulo: "Conferir as vagas", caminho: caminhoDaVagaDoWhatsapp(doSite[0], true) },
            },
          );
        // outra vaga mandada na conversa que ficou esperando (21/12/2026: a Toma Pizza mandou duas fotos seguidas,
        // tocou no "Sim, publicar" da primeira e a do Buriti Shopping ficou sem resposta): o próximo passo dela
        else if (!emLote) {
          const outra = await vagaPendente(banco, chave, e.chave);
          const passo = outra && outra.token !== r.token ? await proximoPassoDaVaga(outra) : null;
          if (outra && passo) {
            const onde = outra.rascunho.bairro?.trim();
            await saida(`Você também mandou ${outra.n > 1 ? "outras vagas" : `a vaga${onde ? ` do *${onde}*` : ""}`}. ${passo.texto}`, {
              perfil: "contratar",
              botoes: passo.botoes,
              botao: passo.botoes ? null : (passo.botao ?? null),
            });
          }
        }
        // chegou por um anúncio de clique para o WhatsApp: a Meta fica sabendo que o clique publicou vaga
        await avisarMetaDaVaga(r.anuncioId).catch(() => undefined);
        return;
      }
      if (r.tipo === "ja")
        return saida(
          "Essa vaga já está no ar! 🎉",
          r.anuncioId ? { perfil: "contratar", botao: { titulo: "Ver a vaga", caminho: `/anuncio/${r.anuncioId}` } } : { perfil: "contratar" },
        );
      if (r.tipo === "pedir_nome") return saida(PERGUNTA_DO_NOME, { perfil: "contratar" });
      // só falta o tipo de contratação: a pergunta, com os botões
      if (r.tipo === "regime")
        return saida(r.tambemLugar ? PERGUNTA_DO_REGIME_E_LUGAR : PERGUNTA_DO_REGIME, {
          perfil: "contratar",
          botoes: botoesDoRegime(r.token),
        });
      // só falta o lugar (30/11/2026, Marcelo: "deveria na conversa"): a pergunta do lugar, que a resposta seguinte completa
      // (lugarRespondido) e volta com o "Sim, publicar"
      if (r.tipo === "lugar")
        return saida(perguntaDoLugar([r.rascunho]), {
          perfil: "contratar",
          botoes: [{ id: `a:conferir:${r.token}`, titulo: "Conferir no site" }],
        });
      // a vaga de fora de onde o Publike funciona: a explicação (a resposta seguinte é lida como o lugar)
      if (r.tipo === "fora") return saida(textoForaDaRegiao(r.lugar), { perfil: "contratar" });
      if (r.tipo === "nome_ruim")
        return saida(
          "Não consegui usar esse nome. Pode mandar de novo: qual é o nome da empresa? Só o nome, sem telefone nem link (por exemplo: _Padaria Pão Quente_).",
          { perfil: "contratar" },
        );
      // quem publica sem CNPJ confirma o CPF antes (migração 20271029120000): no site, com a vaga já preenchida. O botão
      // já entra com este WhatsApp, sem o código (01/12/2026: antes a pessoa parava no entrar do site, antes do CPF). A
      // mensagem não pede o CPF pelo nome (17/12/2026, Marcelo: "falar que precisa do CPF dá uma ideia de golpe"): fala
      // em mostrar quem está contratando; o site explica o CPF
      if (r.tipo === "cpf") {
        const entrar = await caminhoDeEntrar(m.numero, caminhoDaVagaDoWhatsapp(r.token)).catch(() => null);
        return saida(
          `Falta só um passo: mostrar quem está contratando de verdade. É rápido e uma vez só: quem se candidata vê que há uma pessoa real por trás da vaga. Os seus dados não aparecem para ninguém, nem para quem se candidata. Toque em *Conferir e publicar*: ${entrar ? "você entra com este WhatsApp, sem código, confirma quem você é e a vaga vai ao ar, já preenchida." : "no site você confirma quem você é e a vaga vai ao ar, já preenchida."}`,
          { perfil: "contratar", botao: { titulo: "Conferir e publicar", caminho: entrar ?? caminhoDaVagaDoWhatsapp(r.token) } },
        );
      }
      if (r.tipo === "site")
        return peloSite(
          r.token,
          `Para publicar, falta acertar uma coisa na vaga${r.erros.length ? `: ${r.erros.join(" ")}` : "."} Toque em *Conferir e publicar* para completar no site.`,
        );
      if (r.tipo === "nao_achou")
        return saida("Não achei a vaga para publicar. Pode mandar a foto ou o texto dela de novo?", { perfil: "contratar" });
      if (r.tipo === "erro")
        return r.token
          ? peloSite(r.token, `Não consegui publicar por aqui: ${r.mensagem} Dá para publicar pelo site, já preenchido:`)
          : saida(`Não consegui publicar por aqui: ${r.mensagem}`, { perfil: "contratar", botao: LINKS.publicar });
      // desligado no Admin: o botão leva ao site, como antes; a resposta do nome segue o atendimento normal
      if (publicar) return peloSite(publicar, `${COMECO_DO_LINK_DO_SITE} tudo e publica. É grátis e leva um minuto.`);
    }
  }

  // "Quero assumir a vaga <código>" (migração 20280130120000): a empresa da vaga vista no Instagram. Do mesmo número
  // que está na vaga, o botão entra com este WhatsApp e passa a vaga para a conta dela
  if (!m.payload && textos.length === 1) {
    const assumir = await respostaDoPedidoDeAssumir(banco, chave, m.numero, textos[0]);
    if (assumir) return saida(`${ola}${assumir.texto}`, { perfil: "contratar", botao: assumir.botao ?? null });
  }

  // "Quero ver meu convite <código>" (migração 20271024120000): a pessoa do currículo encaminhado pela empresa envia a
  // mensagem já escrita e recebe o link de entrar com um toque, que cai no convite
  if (!m.payload && textos.length === 1) {
    const doConvite = await respostaDoPedidoDeConvite(banco, chave, m.numero, textos[0]);
    if (doConvite) return saida(`${ola}${doConvite.texto}`, { perfil: "trabalho", botao: doConvite.botao ?? null });
  }

  // "entrar" na conversa (migração 20270920120000): o link de entrar com um toque, sem código (24 horas, uma vez). É
  // também o pedido de outro link da página do link vencido (o do aviso): o novo leva ao mesmo lugar (migração
  // 20271002120000), e a mensagem da pessoa abre a conversa, fora das 24 horas da Meta
  if (!m.payload && textos.length === 1 && /^(entrar|acessar|login|logar|link para entrar|quero entrar)[!. ]*$/i.test(textos[0].trim())) {
    const destino =
      (await ultimoDestinoDeEntrar(m.numero).catch(() => null)) ??
      (e.perfil === "contratar" ? "/painel" : "/perfil/curriculo");
    const entrar = await caminhoDeEntrar(m.numero, destino);
    // a conta de quem contrata ainda sem e-mail (migração 20271012120000): o lembrete do pedido, junto
    const semEmail =
      e.perfil === "contratar" &&
      (await banco
        .rpc("servidor_whatsapp_conta_sem_email", { p_chave: chave, p_conversa: e.chave })
        .then((x) => !x.error && x.data === true));
    if (entrar)
      return saida(
        `${ola}Toque em *Entrar no Publike*: você entra com este WhatsApp, sem digitar código. O link vale uma vez, por 24 horas, e só para este número.${semEmail ? `\n\n${pedidoDoEmail(false)}` : ""}`,
        { botao: { titulo: "Entrar no Publike", caminho: entrar } },
      );
  }

  // o código de entrar digitado aqui, logo depois de o Publike mandar (29/11/2026: duas pessoas em 30 dias; uma ouviu
  // sobre as vagas de cozinha): o código vai no site, e é só da pessoa
  if (
    !m.payload &&
    textos.length === 1 &&
    /^\d{4,8}$/.test(textos[0].replace(/[\s.-]/g, "")) &&
    (respostas.at(-1)?.texto ?? "").startsWith("[Código")
  )
    return saida(CODIGO_NA_CONVERSA, { perfil: e.perfil ?? null });

  // responder a um passo do currículo depois do aviso (o passo 1 traz) é o aceite da IA (migração 20271001120000)
  {
    const passoAgora = passoDoCurriculo(minhaUltima);
    if (
      passoAgora &&
      PASSOS_DO_MEIO.includes(passoAgora) &&
      textos.some((_, i) => !midias[i]) &&
      !textos.some(querParar) &&
      !textos.every(saiDoCurriculo)
    ) {
      const visto = avisoVisto(e.historico);
      if (visto?.origem === "montar") await aceitar("montar", visto.aviso);
    }
  }

  // "Qual valor?" logo depois da oferta de montar o currículo: é o preço do currículo, não o salário das vagas
  // (26/11/2026; a Cecilia perguntou e a IA respondeu sobre o valor das vagas): é grátis, com os botões de novo
  {
    const ultimaCrua = respostas.filter((x) => !mensagemDeLado(x.texto)).at(-1)?.texto ?? "";
    if (/Montar meu currículo/i.test(ultimaCrua) && !midias.some(Boolean) && perguntaDePreco(textos.join(" "))) {
      const montar = await curriculoPeloWhatsappLigado(banco, chave, m.numero);
      return saida(
        `${ola}${RESPOSTA_DO_PRECO_DO_CURRICULO}`,
        montar
          ? { perfil: "trabalho", botoes: [BOTAO_MONTAR_CURRICULO, BOTAO_AGORA_NAO] }
          : { perfil: "trabalho", botao: LINKS.curriculo },
      );
    }
  }

  // o currículo pelo WhatsApp (migração 20270902120000): o botão "Montar meu currículo", quem escreve "currículo" e os
  // passos da conversa; desligado (Admin › Qualificados), segue tudo como antes
  if (
    await seguirCurriculoPeloWhatsapp({
      banco,
      chave,
      conversa: e.chave,
      numero: m.numero,
      nome: e.nome ?? null,
      // sem as mensagens de lado (o convite do Instagram), que não são da conversa do currículo
      historico: e.historico.filter((x) => x.de === "pessoa" || !mensagemDeLado(x.texto)),
      minhaUltima,
      payload: m.payload,
      textos,
      midias,
      semConteudo,
      modelo: modeloDoLer,
      saida,
      ola,
      agora: opcoes.agora ?? new Date(),
      lerArquivo: curriculoMandado,
      // o cartão e o PDF: a Meta busca pelo link; a legenda fica na conversa (o passo sai dela)
      enviarArquivo: async (a) => {
        const r = await enviarArquivo(cfg, m.numero, {
          tipo: a.tipo,
          url: `${urlDosEmails() ?? SITE_URL}${a.caminho}`,
          legenda: a.legenda,
          nome: a.nome,
        });
        if (!r.ok) {
          console.error("Publike: o arquivo do currículo não saiu:", r.erro);
          return false;
        }
        await banco.rpc("servidor_whatsapp_conversa_saida", {
          p_chave: chave,
          p_conversa: e.chave,
          p_texto: a.legenda,
          p_wamid: r.wamid,
          p_perfil: "trabalho",
          p_equipe: false,
          p_motivo: null,
        });
        return true;
      },
    })
  )
    return;

  // o teto do mês (migração 20270808120000): no modo econômico, quem procura trabalho recebe uma mensagem só por dia,
  // com o link das vagas, sem a IA; quem contrata segue normal (é quem traz vaga nova)
  const teto = await tetoDoMes(banco, chave, e.chave);
  // o arquivo de quem contrata, numa conversa que ficou como "procuro trabalho" (o mesmo número já se candidatou, por
  // exemplo): com a conta que contrata e vaga no ar, o arquivo vai para a leitura das vagas, que acha o currículo
  // encaminhado (migração 20271018120000); sem isso, ele virava o currículo da própria pessoa
  const perfilDaLeitura =
    e.perfil === "trabalho" &&
    midias.some((x) => x === "foto" || x === "arquivo") &&
    ((await vagasDaConta(banco, chave, e.chave).catch(() => null))?.vagas.length ?? 0) > 0
      ? null
      : e.perfil;
  // quem chega para publicar vaga (a mensagem pronta, os botões dela ou as 3 perguntas) segue normal, como quem contrata
  const daVaga =
    Boolean(m.payload?.startsWith("a:vaga-")) ||
    (!jaFalou && textos.some(querPublicarVaga)) ||
    perguntaDaVaga(minhaUltima) >= 0;
  if (teto?.economico && e.perfil !== "contratar" && m.payload !== "a:contratar" && m.payload !== "a:curriculo" && !daVaga) {
    // a foto ou o texto de uma vaga é de quem contrata: o Publicar pelo WhatsApp responde normal
    if (
      deveTentarVaga(textos, perfilDaLeitura) &&
      (await tentarVagaPeloWhatsapp({ cfg, banco, chave, conversa: e.chave, numero: m.numero, wamid: m.wamid, perfil: perfilDaLeitura, textos, saida, comeco: ola, curriculo: curriculoDoArquivo, deFora: curriculoDeFora }))
    )
      return;
    // o currículo em foto ou PDF de quem procura trabalho: lê mesmo no modo econômico (é o que mais traz gente); o que
    // não deu ouve o porquê
    if (midias.some((x) => x === "foto" || x === "arquivo")) {
      const lido = await curriculoMandado();
      if (lido.ok) return;
      if (!lido.ok && comPorque(lido) && e.perfil === "trabalho") return arquivoQueNaoDeu(lido);
    }
    if (teto.respondida_hoje) return;
    return saida(
      `${ola}${e.perfil === "trabalho" || m.payload === "a:trabalho" ? ECONOMICO_TRABALHO : ECONOMICO_SEM_PERFIL}`,
      { perfil: e.perfil ?? (m.payload === "a:trabalho" ? "trabalho" : null), botao: LINKS.vagas },
    );
  }

  // os botões do começo, com texto pronto
  // a pergunta, e a equipe num botão (o menu tem só 3; a conversa continua aqui mesmo)
  if (novas.length <= 1 && m.payload === "a:trabalho")
    return saida(comPedidoDoNome(PARA_QUEM_PROCURA, nome), { perfil: "trabalho", botoes: [BOTAO_DA_EQUIPE] });
  if (novas.length <= 1 && m.payload === "a:curriculo")
    return saida(
      (await curriculoPeloWhatsappLigado(banco, chave, m.numero)) ? PARA_QUEM_TEM_CURRICULO_AQUI : PARA_QUEM_TEM_CURRICULO,
      { perfil: "trabalho", botao: LINKS.enviarCurriculo },
    );
  if (novas.length <= 1 && m.payload === "a:contratar") {
    const porAqui = Boolean(await configVagasWhatsapp(banco, chave));
    return saida(`${paraQuemContrata(porAqui)}\n\n${EQUIPE_POR_ESCRITO}`, {
      perfil: "contratar",
      // pelo WhatsApp, o caminho é mandar a vaga aqui mesmo: o botão do site fica para quem prefere
      botao: LINKS.publicar,
    });
  }

  // quem chega para publicar vaga (20/11/2026): a entrada com os 3 botões, o "pode mandar" e as 3 perguntas
  if (!jaFalou && !midias.some(Boolean) && textos.some(querPublicarVaga))
    return saida(
      // quem veio do anúncio já recebeu o "Oi! 👋 Aqui é o Publike" da Meta: sem o Oi de novo
      doAnuncio
        ? `${nome ? `${nome}, v` : "V"}${ENTRADA_DA_VAGA.slice(1)}`
        : `${oi(nome, comeco)} 👋 ${APRESENTACAO}. ${ENTRADA_DA_VAGA}`,
      { botoes: BOTOES_DA_VAGA },
    );
  if (m.payload === "a:vaga-mandar") return saida(MANDAR_A_VAGA, { perfil: "contratar" });
  if (m.payload === "a:vaga-montar") return saida(PERGUNTAS_DA_VAGA[0], { perfil: "contratar" });
  {
    const passo = perguntaDaVaga(minhaUltima);
    // respondeu a pergunta com o texto: a foto, o arquivo ou a vaga inteira escrita seguem pelo caminho normal (a
    // leitura), e a dúvida ("é pago?") vai para a IA
    const escrito = textos.join("\n").trim();
    // depois do "pode mandar", o texto que vier é a vaga (mesmo curto: "auxiliar de cozinha, 1.800, Setor Bueno")
    const depoisDoMandar = minhaUltima.startsWith(MANDAR_A_VAGA.slice(0, 32));
    if (
      (passo >= 0 || depoisDoMandar) &&
      escrito &&
      !midias.some(Boolean) &&
      !escrito.endsWith("?") &&
      (depoisDoMandar || !pareceVaga(escrito))
    ) {
      if (passo === 1 && minhaUltima !== DE_NOVO_SALARIO && salarioVago(escrito))
        return saida(DE_NOVO_SALARIO, { perfil: "contratar" });
      if (passo === 2 && minhaUltima !== DE_NOVO_LUGAR && lugarVago(escrito))
        return saida(DE_NOVO_LUGAR, { perfil: "contratar" });
      if (passo >= 0 && passo < 2) return saida(PERGUNTAS_DA_VAGA[passo + 1], { perfil: "contratar" });
      const respostas = respostasDaVaga(e.historico.slice(0, e.historico.length - novas.length), textos);
      const montada = depoisDoMandar ? escrito : textoDaVagaMontada(respostas);
      if (
        await tentarVagaPeloWhatsapp({
          cfg,
          banco,
          chave,
          conversa: e.chave,
          numero: m.numero,
          wamid: m.wamid,
          perfil: "contratar",
          textos: [montada],
          saida,
          montada: true,
          jaDisse: !depoisDoMandar && /combin|negoci|definir/i.test(respostas.salario) ? ["o salário"] : [],
        })
      )
        return;
      return saida(
        "Anotei! Para terminar, é só publicar pelo site: toque em *Publicar vaga grátis* e cole o cargo, o salário e o bairro. Leva 1 minutinho.",
        { perfil: "contratar", botao: LINKS.publicar },
      );
    }
  }

  // o que a pessoa conta ou corrige depois da vaga preparada ("Setor Urias Magalhães", "a escala é 6x1", "essa parte
  // aqui está errada"): o Publike lê de novo com a vaga como ficou, as fotos do anúncio e o que ela escreveu, e manda a
  // vaga corrigida no lugar da outra (20/11/2026: a Gardenia completou a vaga escrita e a IA só respondeu "Anotado";
  // 09 e 15/12/2026: a correção da vaga lida da foto foi lida sozinha, como anúncio novo, e ouviu "Não achei uma vaga
  // nessa mensagem"). O que não muda a vaga segue para a IA, sem a leitura de anúncio novo.
  let semAnuncioNovo = false;
  {
    const escrito = textos.join("\n").trim();
    if (
      (naVaga || (e.perfil !== "trabalho" && BOTAO_DA_VAGA_PREPARADA.test(ultimaDoPublike))) &&
      !m.payload &&
      escrito.length >= 3 &&
      !midias.some(Boolean) &&
      !escrito.endsWith("?") &&
      respostaAOferta(escrito) === null &&
      !textos.every((t) => soConfirmacao(t) || soAgradecimento(t) || soCumprimento(t) || soEmoji(t)) &&
      !recusaAVaga(escrito)
    ) {
      // a vaga escrita: o anúncio como a pessoa escreveu vai junto
      const anuncio = textosDaVagaPreparada(e.historico.slice(0, e.historico.length - novas.length));
      const r = await corrigirVagaPreparada({
        cfg,
        banco,
        chave,
        conversa: e.chave,
        numero: m.numero,
        wamid: m.wamid,
        correcao: escrito,
        anuncio: anuncio?.texto ?? null,
        jaDisse: anuncio?.jaDisse ?? [],
        saida,
      });
      if (r === "respondeu") return;
      semAnuncioNovo = r === "nao_e_correcao";
    }
  }

  // a foto, o PDF ou o texto de uma vaga (Publicar pelo WhatsApp, migração 20270806120000): o Publike lê, prepara a
  // vaga e devolve o link para conferir e publicar
  if (
    !semAnuncioNovo &&
    deveTentarVaga(textos, perfilDaLeitura) &&
    (await tentarVagaPeloWhatsapp({
      cfg,
      banco,
      chave,
      conversa: e.chave,
      numero: m.numero,
      wamid: m.wamid,
      perfil: perfilDaLeitura,
      textos,
      saida,
      comeco: ola,
      // o texto no meio da vaga preparada que não é vaga vai para a conversa (a foto que não é vaga ouve o porquê)
      naVaga: naVaga && !midias.some(Boolean),
      curriculo: curriculoDoArquivo,
      deFora: curriculoDeFora,
    }))
  )
    return;

  // "ok" depois do "me conta o que você faz e o bairro": as vagas que entraram no ar, de todas as funções, e o pedido
  // claro da função e do bairro depois (20/11/2026; Marcelo: "precisa entender e enviar vagas genéricas mais próximas
  // e ir aumentando o raio"; antes, a pergunta de novo, de 19/11: "quando demonstrar confirmação, deve perguntar
  // claramente")
  if (
    jaFalou &&
    /o que você faz e o bairro/i.test(minhaUltima) &&
    textos.every((t) => soConfirmacao(t) || soEmoji(t))
  ) {
    const restam = VAGAS_POR_DIA - (await vagasDeHoje());
    if (restam <= 0) return saida(PEDIR_FUNCAO_E_BAIRRO, { perfil: e.perfil ?? "trabalho" });
    const r = await mensagemDaBusca(
      { texto: "", funcoes: [], parecidas: [], categoria: "todas", jeito: ["qualquer"] } as Partial<Busca>,
      null,
      restam,
      [],
      await vagasQueJaForam(banco, chave, e.chave, e.historico),
    );
    if (!r.quantas) return saida(PEDIR_FUNCAO_E_BAIRRO, { perfil: e.perfil ?? "trabalho" });
    const c = await comCurriculoFalando(`${r.abertura ?? r.aberturaPadrao}\n\n${r.texto}`, r.botao);
    return saidaDasVagas(c.texto, { perfil: e.perfil ?? "trabalho", ...c.extra }, r.vagas);
  }

  // "ok", "beleza", "👍" ou figurinha depois de conversar: não pedem resposta. Depois de pedir a função (antes de mandar
  // vaga), o "ok" é resposta: vai para a IA, que manda as vagas mais perto (a regra "Sem a função")
  if (
    jaFalou &&
    !minhaUltima.endsWith("?") &&
    !perguntouAFuncao(minhaUltima) &&
    textos.every((t) => soConfirmacao(t) || soEmoji(t) || midiaDaMensagem(t) === "figurinha")
  )
    return;

  // "obrigado": a despedida pronta, uma vez
  if (jaFalou && textos.every((t) => soAgradecimento(t) || soEmoji(t))) {
    if (minhaUltima.startsWith("Por nada")) return;
    return saida(POR_NADA);
  }

  // "Estou procurando emprego", sem a função, venha de onde vier (até de anúncio para empresas): a pergunta pronta,
  // sem passar pela IA (soProcuraEmprego). Com a função, ou se já perguntamos, segue para a IA
  if (
    textos.some((t) => soProcuraEmprego(t)) &&
    textos.every((t) => soProcuraEmprego(t) || soCumprimento(t) || soEmoji(t)) &&
    !/o que você faz e o bairro/i.test(minhaUltima)
  )
    return saida(`${ola}${comPedidoDoNome(PARA_QUEM_ESCREVE_QUE_PROCURA, nome)}`, { perfil: "trabalho" });

  // quem já procurou trabalho aqui (o perfil, ou as vagas que foram)
  const voltaProcurando = e.perfil === "trabalho" || (!e.perfil && vagasJaMandadas(e.historico).size > 0);
  // só "Oi", "Posso ter mais informações sobre isso?" ou uma figurinha. O texto pronto do anúncio ("Olá! Tenho
  // interesse nas vagas.") de quem volta procurando trabalho vale o "Oi": as vagas do que ela já disse, sem perguntar
  // de novo (14/12/2026; a enfermeira voltou pelo anúncio e ouviu de novo "qual função você quer e em qual bairro")
  const soOi = textos.every(
    (t) =>
      soCumprimento(t) ||
      soEmoji(t) ||
      midiaDaMensagem(t) === "figurinha" ||
      (pedidoGeral(t) && (!jaFalou || voltaProcurando)),
  );
  if (soOi) {
    // veio do anúncio para quem procura emprego (o texto do anúncio diz): a pergunta direto, sem o menu (20/11/2026;
    // nas conversas, 1 em cada 7 parava no menu)
    if (!jaFalou && doAnuncio && anuncioDeVagas(e.origem))
      return saida(`${oi(nome, comeco)} ${comPedidoDoNome(PARA_QUEM_PROCURA.replace(/^Que bom! 😊 /, ""), nome)}`, {
        perfil: "trabalho",
      });
    if (!jaFalou) return saida(boasVindas(nome, comeco, doAnuncio), { menu: semPerfil });
    // o "Bom dia" depois do convite com a vaga pronta, ou no meio dela (01/12/2026; ouvia "Estou por aqui!", e a vaga
    // ficava para trás): o próximo passo da vaga, com os botões dela
    if (naVaga) {
      const p = await passoDaVagaPendente();
      if (p?.passo)
        return saida(`${oi(nome, comeco)} 😊 ${p.passo.texto}`, {
          perfil: "contratar",
          botoes: p.passo.botoes,
          botao: p.passo.botoes ? null : (p.passo.botao ?? null),
        });
    }
    const deNovo = /^(Oi|Bom dia|Boa tarde|Boa noite|Estou por aqui)\b/.test(minhaUltima);
    // quem procura trabalho e volta com "Oi" (22/11/2026; Marcelo, com "Oi, Raimundo! Em que posso te ajudar?": "certamente
    // quer vagas"): as vagas novas do que ela já disse (a função e o bairro, lidos da conversa); sem a função, a pergunta
    if (!deNovo && voltaProcurando) {
      const ola1 = `${oi(nome, comeco)} 😊 `;
      const restam = VAGAS_POR_DIA - (await vagasDeHoje());
      if (restam <= 0) return saida(`${ola1}${ACABARAM_AS_DE_HOJE}`, { perfil: "trabalho", botao: LINKS.vagas });
      const modelo = await modeloDoAtendimento();
      const busca = modelo ? await buscaDaConversa(e.historico, modelo) : null;
      if (!busca || (!busca.funcoes?.length && !busca.texto?.trim()))
        return saida(`${ola1}Quer ver as vagas? ${PARA_QUEM_PROCURA.replace(/^Que bom! 😊 /, "")}`, { perfil: "trabalho" });
      const local = lugarDaBusca(busca.cidade ?? "", busca.bairro ?? "");
      const r = await mensagemDaBusca(
        busca,
        local,
        restam,
        [],
        await vagasQueJaForam(banco, chave, e.chave, e.historico),
        (fs) => void anotarProcuraSemVaga(banco, chave, e.chave, fs, local),
        (fs) => anotarEGuardar(banco, chave, e.chave, fs, local),
        relatoDaPessoa(e.historico),
        await avisoDeVagaLigado(banco, chave, e.chave),
      );
      const abertura = r.abertura ?? r.aberturaPadrao;
      const c = await comCurriculoFalando(`${ola1}${abertura}${r.texto ? `\n\n${r.texto}` : ""}`, r.botao);
      return saidaDasVagas(c.texto, { perfil: "trabalho", ...c.extra }, r.vagas, r.avisa);
    }
    return saida(
      deNovo
        ? semPerfil
          ? "Estou por aqui! 😊 É só me contar como posso te ajudar, ou tocar num dos botões abaixo."
          : "Estou por aqui! 😊 É só me contar como posso te ajudar."
        : `${oi(nome, comeco)} ${semPerfil ? "Como posso te ajudar?" : "Em que posso te ajudar?"}`,
      { menu: semPerfil },
    );
  }

  // a localização: as vagas perto dela (para quem contrata, o endereço vai no Publicar)
  if (m.local && midias.at(-1) === "localizacao") {
    if (e.perfil === "contratar")
      return saida(
        `${ola}Recebi a localização! Por aqui eu não consigo publicar, mas no site o endereço da vaga entra no passo *Onde*, e a vaga aparece para quem mora perto.`,
        { botao: LINKS.publicar },
      );
    const restam = VAGAS_POR_DIA - (await vagasDeHoje());
    if (restam <= 0) return saida(`${ola}${ACABARAM_AS_DE_HOJE}`, { perfil: e.perfil ?? "trabalho", botao: LINKS.vagas });
    const vagas = await procurarVagas({ texto: "", categoria: "todas" }, { ponto: m.local }, restam);
    if (!vagas || "jaForam" in vagas)
      return saida(
        `${ola}${aindaNaoDisponivel(null)}`,
        { perfil: e.perfil ?? "trabalho", botao: LINKS.vagas },
      );
    return saida(
      `${ola}Olha as vagas no ar mais perto desse lugar:\n\n${vagas.texto}\n\n${depoisDasVagas(restam - vagas.quantas)}`,
      { perfil: e.perfil ?? "trabalho", botao: vagas.mais ?? (restam - vagas.quantas <= 0 ? LINKS.vagas : null) },
    );
  }

  // só áudio (que não virou texto), foto, vídeo ou arquivo: por aqui, só texto
  if (midias.every(Boolean)) {
    const tipo = midias.at(-1);
    // quem procura trabalho (ou ainda não disse) mandou foto ou PDF: o currículo, lido aqui mesmo; quem procura trabalho
    // e o arquivo não deu currículo ouve o porquê (e não mais "por aqui eu não consigo abrir"); o formato que não é foto
    // nem PDF (Word, por exemplo) ouve que não abre e como mandar
    if ((tipo === "foto" || tipo === "arquivo") && e.perfil !== "contratar") {
      const lido = await curriculoMandado();
      if (lido.ok) return;
      if (e.perfil === "trabalho" && !lido.ok && comPorque(lido)) return arquivoQueNaoDeu(lido);
      if (e.perfil === "trabalho" && tipo === "arquivo" && lido.tipo === "sem_midia")
        return arquivoQueNaoDeu({ tipo: "formato" });
    }
    if (tipo === "foto" && e.perfil === "contratar")
      return saida(
        `${ola}Recebi a foto! Por aqui eu não consigo publicar, mas no site é rapidinho: toque em *Publicar vaga grátis* e envie a foto do anúncio lá. O Publike lê e preenche tudo para você conferir.`,
        { botao: LINKS.publicar },
      );
    // a foto de quem ainda não disse o que quer pode ser o currículo ou o anúncio de uma vaga: os botões do começo
    // levam a cada caminho
    if (tipo === "foto" && semPerfil)
      return saida(
        `${ola}Recebi a foto, mas por aqui eu não consigo abrir. No site dá: o Publike lê o currículo e também o anúncio de uma vaga, e preenche tudo para você conferir. Toque num botão abaixo que eu te mostro o caminho.`,
        { menu: true },
      );
    if (tipo === "arquivo" || tipo === "foto")
      return saida(
        `${ola}Recebi ${tipo === "foto" ? "a foto" : "o arquivo"}, mas por aqui eu não consigo abrir. Se for o seu currículo, é só enviar no site: dá para mandar o PDF ou uma foto, e o Publike preenche tudo para você conferir.`,
        { botao: LINKS.curriculo },
      );
    return saida(
      `${ola}${
        tipo === "audio"
          ? "Não consegui ouvir esse áudio. Pode me escrever? Assim eu já te respondo."
          : "Por aqui eu só consigo ler mensagens escritas. Pode me contar por escrito?"
      }`,
      { menu: !jaFalou && semPerfil },
    );
  }

  // "Qual o endereço", "Que vaga" logo depois da candidatura: a vaga dela, sem passar pela IA (migração 20271026120000)
  if (!m.payload && e.perfil !== "contratar" && perguntaDaVagaDaCandidatura(textos.join(" "), e.historico)) {
    const { data, error } = await banco.rpc("servidor_whatsapp_vaga_da_candidatura", {
      p_chave: chave,
      p_conversa: e.chave,
    });
    if (error) console.error("Publike: a vaga da candidatura não veio:", error.message);
    const v = !error && data && typeof data === "object" ? (data as unknown as VagaDaCandidatura) : null;
    if (v?.id && v.titulo) {
      const r = respostaSobreAVaga(v, linkDaVaga(v.id));
      return saida(previaDoCurriculoPendente(e.historico) ? `${r.texto}\n\n${LEMBRETE_DE_SALVAR}` : r.texto, {
        perfil: "trabalho",
        ...(r.equipe ? { equipe: true, motivo: "o endereço da entrevista presencial está incompleto" } : {}),
      });
    }
  }

  // passou das respostas do dia: vale só para a IA, depois dos caminhos prontos (o currículo pelo WhatsApp, as perguntas
  // da vaga, os botões), que não são cortados no meio (23/11/2026: uma pessoa parou no meio do currículo). Quem procura
  // trabalho não vai para a equipe (Marcelo: "ela quer vaga, não falar com a equipe"): o botão das vagas do site, uma
  // vez, e o resto do dia em silêncio. Quem contrata (ou ainda não disse), a equipe continua
  if (e.respostas_hoje >= e.limite) {
    if (e.perfil === "trabalho") {
      if (minhaUltima === LIMITE_DE_QUEM_PROCURA) return;
      return saida(LIMITE_DE_QUEM_PROCURA, { perfil: "trabalho", botao: LINKS.vagas });
    }
    return saida(passarParaEquipe("Para continuar,", agora), {
      equipe: true,
      motivo: "o número passou das respostas do dia",
    });
  }

  // a vaga preparada e a empresa já contratou ("Vagas encerradas", 04/12/2026): a resposta pronta, sem a equipe
  if (naVaga && vagaJaPreenchida(textos.join(" ")))
    return saida(vagaJaPreenchidaResposta(primeiroNome(e.nome)), { perfil: "contratar" });

  // o resto, a IA
  const modelo = await modeloDoAtendimento();
  if (!modelo)
    return saida(passarParaEquipe("Para te ajudar direitinho,", agora), {
      equipe: true,
      motivo: "a IA está desligada",
    });

  let plano: Plano;
  const vagasPorAqui = Boolean(await configVagasWhatsapp(banco, chave).catch(() => null));
  // no meio da vaga preparada (01/12/2026; a Isidória Pneus respondeu o convite e a IA mandou o botão do publicar em
  // branco, longe da vaga pronta): a IA responde o que a pessoa disse, e o próximo passo da vaga vai junto, com os botões
  // dela. Quem não quer a vaga ("não, obrigado", "já contratamos") ouve só a resposta
  const vagaEsperando = naVaga && !recusaAVaga(textos.join(" ")) ? await passoDaVagaPendente() : null;
  const passoDaVaga = vagaEsperando?.passo ?? null;
  // as perguntas da comunidade que combinam com o que a pessoa escreveu (quem contrata, não)
  const daComunidade =
    e.perfil === "contratar" ? [] : perguntasParecidas(textos.join(" "), await respondidasDaComunidade(banco, chave));
  try {
    const { texto } = await chamarIA({
      uso: "whatsapp_atendimento",
      modelo,
      sistema: instrucoes(),
      mensagem: `${contexto(e, jaFalou, agora, vagasPorAqui, passoDaVaga ? vagaEsperando!.vaga : null)}${blocoDaComunidade(daComunidade)}\n\n${transcricao(e.historico.length ? e.historico : [{ de: "pessoa", texto: m.texto }])}`,
      maxTokens: 600,
      esquema: ESQUEMA,
      tempoLimite: 20_000,
      guardarSistema: true,
    });
    plano = lerJson<Plano>(texto);
  } catch (erro) {
    console.error("Publike: a IA do atendimento falhou:", erro instanceof Error ? erro.message : erro);
    return saida(passarParaEquipe("Para te ajudar direitinho,", agora), {
      equipe: true,
      motivo: "a IA não respondeu",
    });
  }

  const perfil = plano.perfil === "trabalho" || plano.perfil === "contratar" ? plano.perfil : null;
  // o que a IA não deve escrever: os colchetes dos botões
  let resposta = (plano.resposta ?? "")
    .replace(/\[bot(ão|ões)[^\]]*\]/gi, "")
    .trim()
    .slice(0, 1500);

  // a função já foi perguntada, nenhuma vaga foi ainda, e a IA ia perguntar de novo (ou ficar quieta depois do "ok"):
  // as vagas mais perto, de todas as funções, com o lugar que a conversa diz (20/11/2026; Marcelo, com a conversa em que
  // a pessoa disse o bairro e "não sei qual vaga tá disponível": "precisa entender e enviar vagas genéricas mais
  // próximas e ir aumentando o raio"; a regra "Sem a função" nem sempre basta)
  const jaPerguntou = respostas.some((x) => perguntouAFuncao(x.texto) || /o que você faz e o bairro/i.test(x.texto));
  if (
    (perfil ?? e.perfil) === "trabalho" &&
    jaPerguntou &&
    !respostas.some((x) => /\/anuncio\//.test(x.texto)) &&
    ((plano.acao === "responder" && perguntouAFuncao(resposta)) || (plano.acao === "silencio" && perguntouAFuncao(minhaUltima)))
  ) {
    const lida = await buscaDaConversa(e.historico, modelo);
    const busca: Busca = lida ?? {
      texto: "",
      funcoes: [],
      parecidas: [],
      categoria: "todas",
      jeito: [],
      cidade: "",
      bairro: "",
      fora: "",
    };
    plano = { ...plano, acao: "buscar_vagas", perfil: "trabalho", busca: { ...busca, jeito: [...new Set([...(busca.jeito ?? []), "qualquer" as const])] } };
    resposta = "";
  }

  if (plano.acao === "silencio") {
    // sem responder, guarda o que a IA entendeu da pessoa
    if (perfil && !e.perfil)
      await banco.rpc("servidor_whatsapp_conversa_saida", {
        p_chave: chave,
        p_conversa: e.chave,
        p_texto: "",
        p_perfil: perfil,
      });
    return;
  }
  // a busca sem a frase da IA (a rede de segurança) segue com a nossa
  if (!resposta && plano.acao !== "buscar_vagas")
    return saida(passarParaEquipe("Para te ajudar direitinho,", agora), {
      equipe: true,
      motivo: "a IA não soube responder",
    });
  if (plano.acao === "equipe")
    return saida(resposta, {
      perfil,
      equipe: true,
      motivo: "a IA passou a conversa",
      // golpe, Pix, cobrança: o caminho da denúncia, num toque (migração 20271102120000)
      ...(falaDeGolpe(`${textos.join(" ")} ${resposta}`) ? { botoes: [BOTAO_DENUNCIAR] } : {}),
    });

  if (plano.acao === "buscar_vagas") {
    // a cidade fora de onde o Publike funciona: ainda não está disponível lá (sem as vagas daqui, que enganariam)
    const jaDisseFora = respostas.some((x) => /ainda não está disponível|funciona só em/i.test(x.texto));
    const fora = (plano.busca?.fora?.trim() || (jaDisseFora ? "" : lugarDeFora(textos.join(" "))) || "").slice(0, 40);
    if (fora && !plano.busca?.cidade) return saida(`${ola}${aindaNaoDisponivel(fora)}`, { perfil: perfil ?? "trabalho" });
    const local = lugarDaBusca(plano.busca?.cidade ?? "", plano.busca?.bairro ?? "");
    const restam = VAGAS_POR_DIA - (await vagasDeHoje());
    if (restam <= 0) {
      // no site, já na busca do que ela pediu
      const funcao = funcaoSemJeito(plano.busca?.funcoes?.[0] ?? plano.busca?.texto ?? "");
      const q = new URLSearchParams({ tipo: "vaga" });
      if (funcao) q.set("q", funcao);
      return saida(`${ola}${ACABARAM_AS_DE_HOJE}`, {
        perfil: perfil ?? "trabalho",
        botao: funcao ? { titulo: "Ver as vagas no site", caminho: `/?${q}` } : LINKS.vagas,
      });
    }
    // respondeu a pergunta da função ("Que tipo de trabalho de freelance…?"): o jeito dela continua valendo
    const jeitoDaPergunta = PERGUNTOU_A_FUNCAO.exec(minhaUltima)?.[1];
    const r = await mensagemDaBusca(
      plano.busca,
      local,
      restam,
      jeitoDaPergunta ? [...textos, jeitoDaPergunta] : textos,
      await vagasQueJaForam(banco, chave, e.chave, e.historico),
      (fs) => void anotarProcuraSemVaga(banco, chave, e.chave, fs, local),
      (fs) => anotarEGuardar(banco, chave, e.chave, fs, local),
      relatoDaPessoa(e.historico),
      await avisoDeVagaLigado(banco, chave, e.chave),
    );
    // o "Essas que te mandei são todas…" duas vezes seguidas: a pessoa não está pedindo vaga, e repetir soa como robô
    // quebrado (29/11/2026; Warley, depois de perguntar do endereço e da vaga, escreveu "Essas vagas são Fake")
    if (r.abertura?.startsWith(ABERTURA_DAS_QUE_JA_FORAM) && minhaUltima.startsWith(ABERTURA_DAS_QUE_JA_FORAM))
      return saida(NAO_ENTENDI_DEPOIS_DAS_QUE_JA_FORAM, { perfil: perfil ?? "trabalho" });
    // só metade da pergunta da função e do bairro (a função sem o lugar, ou o lugar sem a função): a outra metade
    // costuma vir logo depois, noutra mensagem. A lista espera um pouco, e a mensagem nova, se chegar, responde as duas
    const semFuncao = !plano.busca?.funcoes?.length && !plano.busca?.texto?.trim();
    if (pediuFuncaoEBairro(minhaUltima) && (!local || semFuncao))
      await new Promise((ok) => setTimeout(ok, Math.max(0, inicio + (espera.metade ?? 0) - Date.now())));
    // a frase da IA só quando as vagas são da função, perto; senão, a nossa (com a apresentação, na primeira mensagem)
    const c = await comCurriculoFalando(
      r.abertura === null ? `${resposta || r.aberturaPadrao}\n\n${r.texto}` : `${ola}${r.abertura}${r.texto ? `\n\n${r.texto}` : ""}`,
      r.botao,
    );
    return saidaDasVagas(c.texto, { perfil: perfil ?? "trabalho", ...c.extra }, r.vagas, r.avisa);
  }

  // a vaga preparada esperando: a resposta da IA e, junto, o próximo passo da vaga com os botões dela (no lugar do
  // publicar em branco); comprido demais para uma mensagem, vão as duas, uma depois da outra
  if (passoDaVaga && (perfil ?? e.perfil) !== "trabalho") {
    const extra = {
      perfil: "contratar",
      botoes: passoDaVaga.botoes,
      botao: passoDaVaga.botoes ? null : (passoDaVaga.botao ?? null),
    };
    const junto = `${resposta}\n\n${passoDaVaga.texto}`;
    if (junto.length <= 1000) return saida(junto, extra);
    await saida(resposta, { perfil: "contratar" });
    return saida(passoDaVaga.texto, extra);
  }

  // o botão que abre o site, quando a conversa leva até ele; senão, os botões do começo, uma vez, enquanto não se sabe
  // o que a pessoa quer
  const escolhido = plano.link && plano.link !== "nenhum" && plano.link in LINKS ? LINKS[plano.link] : null;
  // quem já tem o currículo pronto manda o arquivo: "Fazer meu currículo" dá a ideia de criar de novo (27/11/2026;
  // Marcelo: "que o usuário entenda que é como se fosse um anexo do currículo")
  const botao =
    (await conferirESalvar(banco, chave, e.chave, m.numero, resposta, escolhido)) ??
    (escolhido === LINKS.curriculo && vaiMandarOCurriculo(textos.join(" "), resposta)
      ? LINKS.enviarCurriculo
      : escolhido);
  const menuJaFoi = respostas.some((x) => x.texto.includes("[Botões:"));
  // a resposta veio de uma pergunta da comunidade: o botão leva a ela, com a resposta de quem é da área (no lugar do
  // da Ajuda; outro botão que a conversa pediu fica)
  const daPergunta = plano.comunidade ? daComunidade[plano.comunidade - 1] : undefined;
  if (daPergunta && (!botao || botao === LINKS.ajuda))
    return saida(`${resposta}\n\nEssa dúvida já foi respondida na comunidade do Publike, por quem é da área.`, {
      perfil,
      botao: { titulo: "Ver na comunidade", caminho: `/comunidade/${daPergunta.id}` },
    });
  return saida(resposta, {
    perfil,
    botao,
    menu: !botao && !perfil && semPerfil && !menuJaFoi,
  });
}

/**
 * O currículo lido ou montado na conversa, ainda esperando o "Conferir e salvar" (até 7 dias): quando a resposta fala
 * dele, o botão é o dele, com o link de entrar com um toque, e não o "Entrar no Publike" em branco (18/12/2026, a
 * Emilly: "Eu enviei meu currículo ontem" e a IA mandou tocar em *Conferir e salvar* aqui embaixo, com o botão do
 * entrar; na véspera, a mesma frase saiu sem botão nenhum. Marcelo: "deveria mostrar os botoes pra ela para
 * confirmar").
 */
async function conferirESalvar(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  numero: string,
  resposta: string,
  escolhido: (typeof LINKS)[NomeDoLink] | null,
) {
  const falaDele =
    resposta.includes(TITULO_CONFERIR_E_SALVAR) ||
    escolhido === LINKS.curriculo ||
    escolhido === LINKS.enviarCurriculo ||
    (escolhido === LINKS.entrar && /curr[ií]culo/i.test(resposta));
  if (!falaDele) return null;
  const { data: token } = await banco.rpc("servidor_ultimo_curriculo_preparado", {
    p_chave: chave,
    p_conversa: conversa,
  });
  if (typeof token !== "string" || !token) return null;
  const destino = `/perfil/curriculo?preparado=${token}`;
  const entrar = LOGIN_CELULAR ? await caminhoDeEntrar(numero, destino).catch(() => null) : null;
  return { titulo: TITULO_CONFERIR_E_SALVAR, caminho: entrar ?? destino };
}

// --- Procurar de novo (19/11/2026; Marcelo: "revisite as conversas e veja se há possibilidade de enviar pra conversas
// iniciadas") ----------------------------------------------------------------------------------------------------------
// As conversas em que a última resposta foi "não achei vaga" (ou as parecidas da busca antiga) e a janela de 24 horas
// está aberta: a busca nova roda de novo com o que a pessoa já disse. Admin › WhatsApp › Conversas mostra a mensagem de
// cada uma antes, e só vai a que a equipe mandar.

/** A última resposta foi a do "não achei" (ou as parecidas da busca antiga). */
export const RESPOSTA_SEM_VAGA = /Agora não achei vaga|Olha as que mais se parecem/;

const ESQUEMA_DA_BUSCA = {
  nome: "busca_de_novo",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["busca"],
    properties: { busca: ESQUEMA.schema.properties.busca },
  },
};

async function conversaSemVaga(banco: ClienteBanco, chave: string, conversa: string) {
  const { data, error } = await banco.rpc("servidor_whatsapp_conversa_ultima", { p_chave: chave, p_conversa: conversa });
  if (error || !data) return null;
  const u = data as unknown as { situacao: "robo" | "equipe"; historico: Mensagem[] };
  const ultima = u.historico.at(-1);
  return u.situacao === "robo" && ultima?.de === "robo" && (RESPOSTA_SEM_VAGA.test(ultima.texto) || repetiuVagas(u.historico))
    ? u.historico
    : null;
}

/**
 * A última resposta mandou de novo só vagas que já tinham ido (antes de 20/11/2026, o "Tem mais vagas" repetia a
 * busca): a conversa entra no "Procurar de novo", e a busca nova pula as que já foram.
 */
export function repetiuVagas(historico: { de: string; texto: string }[]) {
  const ultima = historico.at(-1);
  if (!ultima || ultima.de === "pessoa") return false;
  const agora = vagasJaMandadas([ultima]);
  const antes = vagasJaMandadas(historico.slice(0, -1));
  return agora.size > 0 && [...agora].every((id) => antes.has(id));
}

/** Das conversas da lista, as que entram no "Procurar de novo" (pela conversa inteira). */
export async function conversasParaProcurarDeNovo(chaves: string[]) {
  const acesso = acessoFila();
  if (!acesso) return new Set<string>();
  const ok = await Promise.all(chaves.map(async (c) => ((await conversaSemVaga(acesso.cliente, acesso.chave, c)) ? c : null)));
  return new Set(ok.filter((x): x is string => x !== null));
}

/** A busca que a conversa pede (a função, a cidade e o bairro que a pessoa disse), pela IA; null se a IA falhar. */
/** O que a pessoa contou na conversa (as últimas 8 mensagens dela), para a IA escolher as vagas. */
function relatoDaPessoa(historico: Mensagem[]) {
  return historico
    .filter((x) => x.de === "pessoa" && !x.texto.startsWith("[a pessoa mandou"))
    .slice(-8)
    .map((x) => x.texto.trim())
    .filter(Boolean)
    .join("\n");
}

async function buscaDaConversa(historico: Mensagem[], modelo: string): Promise<Busca | null> {
  try {
    const { texto } = await chamarIA({
      uso: "whatsapp_busca",
      modelo,
      sistema: `Você lê uma conversa do WhatsApp do Publike (vagas de emprego em ${ONDE_FUNCIONA}) com alguém que procura trabalho, e diz o que procurar para ela. ${REGRAS_DA_BUSCA} "busca.categoria" só se tiver certeza (senão "todas"); "busca.cidade" com a cidade onde ela mora ou quer trabalhar, se ela disse (uma das cidades da lista; senão vazio); "busca.bairro" com o bairro, como ela escreveu (senão vazio); "busca.fora" com a cidade que ela disse quando fica fora de onde o Publike funciona (senão vazio). Se ela não disse a função, "busca.texto" e "busca.funcoes" ficam vazios.`,
      mensagem: transcricao(historico),
      maxTokens: 300,
      esquema: ESQUEMA_DA_BUSCA,
      tempoLimite: 20_000,
    });
    return lerJson<{ busca: Busca }>(texto).busca ?? null;
  } catch (erro) {
    console.error("Publike: a IA não leu a busca da conversa:", erro instanceof Error ? erro.message : erro);
    return null;
  }
}

export type BuscaDeNovo = { ok: true; texto: string; botao: Botao | null } | { ok: false; motivo: string };

/** A mensagem da busca nova para a conversa (sem enviar). */
export async function buscaDeNovo(conversa: string, nome: string | null): Promise<BuscaDeNovo> {
  const acesso = acessoFila();
  if (!acesso) return { ok: false, motivo: "Falta a chave do servidor." };
  const { cliente: banco, chave } = acesso;
  const historico = await conversaSemVaga(banco, chave, conversa);
  if (!historico)
    return { ok: false, motivo: "A conversa andou: a última resposta já não é a do “não achei” nem a das vagas repetidas." };
  const teto = await tetoDoMes(banco, chave, conversa);
  if (teto?.economico) return { ok: false, motivo: "O atendimento está no modo econômico (o teto do mês)." };
  const enviadas = await banco.rpc("servidor_whatsapp_vagas_enviadas", { p_chave: chave, p_conversa: conversa });
  const restam = VAGAS_POR_DIA - (enviadas.error ? 0 : Number(enviadas.data) || 0);
  if (restam <= 0) return { ok: false, motivo: `A pessoa já recebeu as ${VAGAS_POR_DIA} vagas de hoje.` };
  const modelo = await modeloDoAtendimento();
  if (!modelo) return { ok: false, motivo: "A IA do atendimento está desligada." };
  const busca = await buscaDaConversa(historico, modelo);
  if (!busca) return { ok: false, motivo: "A IA não respondeu." };
  if (busca?.fora && !busca.cidade) return { ok: false, motivo: `A pessoa mora fora de onde o Publike funciona (${busca.fora}).` };
  const local = lugarDaBusca(busca?.cidade ?? "", busca?.bairro ?? "");
  const jaForam = await vagasQueJaForam(banco, chave, conversa, historico);
  const r = await mensagemDaBusca(busca, local, restam, [], jaForam, undefined, undefined, relatoDaPessoa(historico));
  // todas as da função já foram (a resposta que repetiu): diz isso, com a pergunta de outra função
  if (!r.quantas && jaForam.size && repetiuVagas(historico))
    return { ok: true, texto: `${oi(primeiroNome(nome))} ${r.abertura}`, botao: r.botao };
  if (!r.quantas)
    return {
      ok: false,
      motivo: r.abertura?.includes("já te mandei")
        ? "Nada novo: as vagas parecidas que estão no ar já foram para esta pessoa."
        : "Ainda não há vaga da função nem parecida.",
    };
  return {
    ok: true,
    texto: `${oi(primeiroNome(nome))} Procurei de novo as vagas para você, com mais cuidado.\n\n${r.abertura ?? r.aberturaPadrao}\n\n${r.texto}`,
    botao: r.botao,
  };
}

/**
 * A última resposta pediu a função, antes de mandar vaga (o "ok" e o "sim" depois dela são resposta, e não só um "ok";
 * 20/11/2026: "Beleza! Então me diz qual trabalho você faz ou procura..." e o "Ok" da pessoa ficou sem resposta).
 */
export function perguntouAFuncao(texto: string) {
  return (
    !/\/anuncio\//.test(texto) &&
    /o que (você|vc) faz|qual (trabalho|função|funcao|vaga|serviço|servico) (você|vc) (faz|procura|quer)|que (trabalho|tipo de vaga) (você|vc) (faz|procura|quer)|(me )?(diz|diga|fala|fale|conta|conte) (qual|o que|que)/i.test(
      texto,
    )
  );
}

/** A pergunta pediu a função e o bairro juntos: muita gente responde em duas mensagens, uma para cada. */
export function pediuFuncaoEBairro(texto: string) {
  return /\bbairro\b/i.test(texto) && perguntouAFuncao(texto);
}

/**
 * As vagas que o Publike já mandou nesta conversa, pelo código (os 8 primeiros caracteres do id): os links /anuncio/<id>
 * de antes e os curtos /w/<código> (21/11/2026).
 */
export function vagasJaMandadas(historico: { de: string; texto: string }[]) {
  const ids = new Set<string>();
  for (const m of historico)
    if (m.de !== "pessoa")
      for (const x of m.texto.matchAll(/\/(?:anuncio\/([0-9a-f]{8})[0-9a-f-]{28}|[wifm]\/([0-9a-f]{8}))/g)) ids.add(x[1] ?? x[2]);
  return ids;
}

/**
 * As vagas que já foram para esta conversa: as das mensagens que vieram com ela e as do banco (migração 20271005120000:
 * os links dos últimos 60 dias, os avisos de vaga nova e as vagas em que a conta do número se candidatou). Antes, só as
 * das 12 últimas mensagens: com as 4 perguntas da candidatura no meio, a vaga do Cleiton voltou 4 minutos depois, já
 * candidatada (25/11/2026). Sem a migração, só as das mensagens.
 */
async function vagasQueJaForam(banco: ClienteBanco, chave: string, conversa: string, historico: Mensagem[]) {
  const ids = vagasJaMandadas(historico);
  const { data, error } = await banco.rpc("servidor_whatsapp_vagas_da_conversa", { p_chave: chave, p_conversa: conversa });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: não deu para ler as vagas que já foram:", error.message);
  } else if (Array.isArray(data)) for (const c of data) if (typeof c === "string" && /^[0-9a-f]{8}$/.test(c)) ids.add(c);
  return ids;
}

/** Envia a mensagem que a equipe viu (se a conversa não andou nesse meio-tempo). */
/** O anúncio de clique para o WhatsApp é para quem procura emprego (o título ou o texto dele), e não para quem contrata. */
export function anuncioDeVagas(o: Entrada["origem"]) {
  const t = simples(`${o?.titulo ?? ""} ${o?.texto ?? ""}`);
  return /\b(emprego|procurando trabalho|procura trabalho|pede vaga|vaga pra voce|vagas pra voce|vagas perto)\b/.test(t) && !/\bcontrat/.test(t);
}

// --- O Instagram e as mensagens de lado de antes ---------------------------------------------------------------------

/**
 * O convite do Instagram e a dica do fim das 24 horas saíam sozinhos, horas depois de a pessoa parar de responder
 * (migrações 20270911120000 e 20270813120000). Pararam em 14/12/2026, com a nota do número vermelha na Meta (Marcelo:
 * "tudo que estiver baixando a nota, pode cortar"; 17% e 13% respondiam). Os textos ficam para reconhecer as que já
 * foram: o passo de agora sai da mensagem de antes delas (25/11/2026).
 */
export const CONVITE_INSTAGRAM =
  "Enquanto isso, segue o Publike no Instagram 📲 Lá tem vagas novas, dicas de currículo e de entrevista e os golpes de vaga para fugir.";
export const LEMBRETE_SEMPRE =
  "Uma dica: sempre que quiser ver vagas, é só me chamar aqui no WhatsApp e dizer o que você procura. Entram vagas novas todo dia. 😊";
const marca = (t: string) => t.slice(0, 24);

/**
 * Os convites do fim das mensagens de vagas (14/12/2026; Marcelo: "poderia ir junto com as vagas, no final"), e não
 * sozinhos, horas depois. Um por mensagem, cada um uma vez por conversa, nesta ordem:
 *   1. o app do Publike para Android (15/12/2026; Marcelo: "adicione o link do app às mensagens que enviamos, onde for
 *      possível"). No iPhone, o link abre a página da Play, por isso o texto diz Android;
 *   2. o canal de vagas do Publike no WhatsApp, quando existe (CANAL_DE_VAGAS_NO_WHATSAPP), ou o Instagram.
 * Só vai na mensagem que tem vaga (o link curto dela): nada na pergunta da função que falta, que antes levava o do
 * Instagram. Também não vai depois de uma pergunta nem quando a mensagem passaria de 1.000 letras (a mensagem com
 * botão vai até 1.024). Sem "?" no texto: a mensagem das vagas não pode parecer uma pergunta.
 */
export const LINK_DO_APP = `${SITE_URL}${PAGINA_DO_APP}`;
export const BAIXE_O_APP = `📲 Baixe o app do Publike no Android e veja as vagas perto de casa direto da tela inicial: ${LINK_DO_APP}`;
export const SIGA_NO_INSTAGRAM =
  "📲 Siga o Publike no Instagram: vagas novas todo dia, dicas de entrevista e os golpes de vaga para fugir. " +
  REDES_DO_PUBLIKE.instagram;
export const SIGA_O_CANAL = CANAL_DE_VAGAS_NO_WHATSAPP
  ? `📲 Siga o canal de vagas do Publike aqui no WhatsApp e veja as vagas novas de Goiânia todo dia: ${CANAL_DE_VAGAS_NO_WHATSAPP}`
  : null;
export const SIGA_DEPOIS = SIGA_O_CANAL ?? SIGA_NO_INSTAGRAM;
/** O convite da primeira mensagem de vagas da conversa. */
export const CONVITE_DO_FIM = BAIXE_O_APP;

/** O convite já foi nesta conversa: o link dele numa mensagem do Publike (o Instagram, também o convite de antes). */
function conviteJaFoi(convite: string, historico: { de: string; texto: string }[]) {
  const link = convite === BAIXE_O_APP ? LINK_DO_APP : (CANAL_DE_VAGAS_NO_WHATSAPP ?? REDES_DO_PUBLIKE.instagram);
  return historico.some(
    (x) =>
      x.de !== "pessoa" &&
      (x.texto.includes(link) ||
        (convite === SIGA_NO_INSTAGRAM && x.texto.startsWith(marca(CONVITE_INSTAGRAM)))),
  );
}

export function comConvite(texto: string, historico: { de: string; texto: string }[]) {
  const temVaga = MARCAS_DOS_LINKS_DAS_VAGAS.some((m) => texto.includes(m));
  if (!temVaga || semBotoes(texto).trimEnd().endsWith("?")) return texto;
  const convite = [BAIXE_O_APP, SIGA_DEPOIS].find((c) => !conviteJaFoi(c, historico));
  const junto = convite ? `${texto}\n\n${convite}` : texto;
  return junto.length > 1000 ? texto : junto;
}

/**
 * O Instagram no fim de quando a conversa não tem como seguir (21/12/2026; Marcelo, com o Veridiano de Rio Verde:
 * "em todas situações que o usuário ou a gente não puder continuar, sugira seguir nosso insta"): a cidade fora de
 * onde o Publike funciona, a vaga de fora, nenhuma vaga no ar, as vagas do dia que acabaram, o limite de leituras, a
 * vaga que já foi preenchida e o "Agora não" (do currículo, da denúncia). Uma vez por conversa (o link já foi numa mensagem do Publike: não repete), e só se a
 * mensagem não passar de 1.000 letras.
 */
const SEM_COMO_SEGUIR = [
  /ainda não está disponível em/i,
  /Ainda não tenho vagas perto desse lugar/,
  /o Publike funciona só em/,
  /Agora não achei vaga[^\n]* no ar/,
  /Hoje eu já te mandei bastante vaga/,
  /Por hoje eu já li/,
  /Que bom que já preencheram/,
  // o "Agora não" do currículo e da denúncia (21/12/2026, o José Avelando: "cadê a sugestão para seguir o Insta")
  /Quando quiser, é só escrever \*currículo\*/,
  /^Tudo bem! 😊 Se precisar de outra coisa, é só me contar por aqui\./,
];

export function comInstagramNoFim(texto: string, historico: { de: string; texto: string }[]) {
  // a mensagem com vagas segue (e leva o convite dela, comConvite)
  if (MARCAS_DOS_LINKS_DAS_VAGAS.some((m) => texto.includes(m))) return texto;
  if (!SEM_COMO_SEGUIR.some((r) => r.test(texto)) || texto.includes(REDES_DO_PUBLIKE.instagram)) return texto;
  if (historico.some((x) => x.de !== "pessoa" && x.texto.includes(REDES_DO_PUBLIKE.instagram))) return texto;
  const junto = `${texto}\n\n${SIGA_NO_INSTAGRAM}`;
  return junto.length > 1000 ? texto : junto;
}

/**
 * O lembrete de quem parou no "me conta o que você faz e o bairro", 2 horas depois (uma vez; migração 20270813120000).
 * Ficou: nos 14 dias até 14/12/2026, 44% responderam em 24 horas.
 */
export const LEMBRETE_PERGUNTA =
  "Ainda procurando trabalho? 😊 *Me conta o que você faz e o bairro onde mora*, que eu te mando as vagas. Por exemplo: _sou cozinheira e moro no Jardim América_.";

/** O começo da resposta ao "Conferir no site": o link da vaga, sem mudar o passo da conversa. */
const COMECO_DO_LINK_DO_SITE = "Aqui você confere";

export function mensagemDeLado(texto: string) {
  return texto.startsWith(marca(CONVITE_INSTAGRAM)) || texto.startsWith(marca(LEMBRETE_SEMPRE));
}

/** Manda, da parte do atendimento, uma mensagem numa conversa e guarda (com o botão, se for). */
async function mandarDoRobo(
  cfg: ConfigMeta,
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  numero: string,
  texto: string,
  botao: Botao | null,
  botoes?: { id: string; titulo: string }[],
): Promise<{ ok: true } | { ok: false; erro: string }> {
  // o endereço de fora (o Instagram) vai como está; os do site levam a origem do atendimento
  const url = botao ? (botao.caminho.startsWith("https://") ? botao.caminho : link(botao.caminho)) : null;
  let r = botoes?.length
    ? await enviarComBotoes(cfg, numero, caber(texto), botoes)
    : botao && url
      ? await enviarComLink(cfg, numero, caber(texto), { titulo: botao.titulo, url })
      : await enviarTexto(cfg, numero, texto);
  let marcaDoBotao = botoes?.length ? `[Botões: ${botoes.map((b) => b.titulo).join(" · ")}]` : botao ? `[Botão: ${botao.titulo}]` : "";
  if (!r.ok && (botao || botoes?.length)) {
    r = await enviarTexto(cfg, numero, botao && url ? `${texto}\n\n${botao.titulo}: ${url}` : texto);
    marcaDoBotao = "";
  }
  if (!r.ok) return { ok: false, erro: `A Meta recusou: ${r.erro}` };
  await banco.rpc("servidor_whatsapp_conversa_saida", {
    p_chave: chave,
    p_conversa: conversa,
    p_texto: marcaDoBotao ? `${texto}\n\n${marcaDoBotao}` : texto,
    p_wamid: r.wamid,
  });
  return { ok: true };
}

/** Os links curtos das vagas na mensagem da busca: /w/, ou a letra da campanha de quem veio do anúncio. */
const MARCAS_DOS_LINKS_DAS_VAGAS = ["/w/", "/i/", "/f/", "/m/"];
/**
 * A última mensagem depois das vagas: a dos links ou, desde a candidatura pelo WhatsApp (migração 20270927120000), o
 * "Quer se candidatar a alguma?" que vem logo depois (sem ele aqui, a pergunta do currículo parava de sair).
 */
const MARCAS_DEPOIS_DAS_VAGAS = [...MARCAS_DOS_LINKS_DAS_VAGAS, QUER_SE_CANDIDATAR.slice(0, 40)];
/** O /api/filas: os lembretes que estão na hora (até 30 por vez). */
export async function enviarLembretesWhatsapp(): Promise<{ enviados: number; falhas: number }> {
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return { enviados: 0, falhas: 0 };
  const { cliente: banco, chave } = acesso;
  let enviados = 0;
  let falhas = 0;
  // os currículos que ficaram sem abrir antes da leitura pelo WhatsApp (migração 20270921120000; sem ela, nada; um por
  // rodada, pelo tempo da IA): o
  // arquivo que a pessoa mandou é lido agora e vai o currículo pronto, uma vez por conversa, dentro da janela
  const { data: semAbrir, error: erroSemAbrir } = await banco.rpc("servidor_curriculos_sem_abrir", { p_chave: chave, p_limite: 1 });
  if (!erroSemAbrir)
    for (const c of (semAbrir ?? []) as unknown as {
      conversa: string;
      numero: string;
      nome: string | null;
      /** desde a migração 20270930120000 */
      perfil?: string | null;
      midias: Midia[] | null;
    }[]) {
      const feito = (resultado: string) =>
        banco.rpc("servidor_curriculo_relido", { p_chave: chave, p_conversa: c.conversa, p_resultado: resultado });
      const midias = c.midias ?? [];
      const pdf = midias.find((x) => x.tipo === "pdf");
      if (!midias.length) {
        await feito("sem arquivo guardado");
        continue;
      }
      // sem o aceite da IA (migração 20271001120000), não relê
      const { data: aceita, error: erroAceite } = await banco.rpc("servidor_ia_aceita", { p_chave: chave, p_conversa: c.conversa });
      if (!erroAceite && aceita !== true) {
        await feito("sem o aceite da IA");
        continue;
      }
      // marca antes: se a leitura demorar e o robô rodar de novo, não manda duas vezes
      await feito("lendo");
      const baixado = await baixarParaLer(cfg, pdf ? [pdf] : midias.filter((x) => x.tipo === "imagem"));
      const nome = primeiroNome(c.nome);
      let saiu = false;
      const lido = await responderCurriculoDoArquivo({
        banco,
        chave,
        conversa: c.conversa,
        numero: c.numero,
        nome: c.nome,
        modelo: modeloDoLer,
        saida: async (texto, extra) => {
          const r = await mandarDoRobo(cfg, banco, chave, c.conversa, c.numero, texto, extra?.botao ?? null);
          saiu = r.ok;
          if (!r.ok) console.error("Publike: o currículo relido não saiu:", r.erro);
        },
        ola: `${nome ? `Oi, ${nome}!` : "Oi!"} Mais cedo eu não consegui abrir o currículo que você mandou, mas agora já consigo. 😊\n\n`,
        agora: new Date(),
        ...baixado,
      }).catch((e): LeituraDoArquivo => ({ ok: false, tipo: "falha", motivo: e instanceof Error ? e.message : String(e) }));
      // não virou currículo, de quem procura trabalho: o porquê de verdade, no lugar do "não consigo abrir" de antes,
      // com Montar meu currículo e Agora não (25/11/2026; Marcelo, da Arlete: "devolve isso pra ela")
      if (!lido.ok && c.perfil === "trabalho" && PORQUES_DA_CORRECAO.includes(lido.tipo)) {
        const montar = await curriculoPeloWhatsappLigado(banco, chave, c.numero);
        const r = await mandarDoRobo(
          cfg,
          banco,
          chave,
          c.conversa,
          c.numero,
          arquivoNaoLidoDeNovo(lido, montar, nome),
          montar ? null : LINKS.curriculo,
          montar ? [BOTAO_MONTAR_CURRICULO, BOTAO_AGORA_NAO] : undefined,
        );
        await feito(r.ok ? `porquê mandado: ${lido.motivo}` : `porquê não saiu: ${r.erro}`);
        if (r.ok) enviados++;
        else falhas++;
        continue;
      }
      await feito(lido.ok ? (saiu ? "mandado" : "não saiu") : `não deu: ${lido.motivo}`);
      if (lido.ok && saiu) enviados++;
      else if (lido.ok) falhas++;
    }
  // a vaga preparada mandada de novo pela equipe (Admin › Publicar pelo WhatsApp; migração 20270916160000; sem ela, nada)
  const { data: deNovo, error: erroDeNovo } = await banco.rpc("servidor_whatsapp_reenvios", { p_chave: chave });
  if (!erroDeNovo)
    for (const p of (deNovo ?? []) as unknown as { lote: string; conversa: string; numero: string; janela: boolean; vagas: VagaDoLugar[] }[]) {
      const feito = (resultado: string) =>
        banco.rpc("servidor_whatsapp_reenvio_feito", { p_chave: chave, p_lote: p.lote, p_resultado: resultado });
      if (!p.janela || !p.vagas?.length) {
        await feito(!p.janela ? "não saiu: a janela de 24 horas fechou ou a equipe pegou a conversa" : "não saiu: as vagas já foram publicadas");
        continue;
      }
      const m = await vagaPreparadaDeNovo(banco, chave, p.conversa, p.vagas);
      const r = await mandarDoRobo(cfg, banco, chave, p.conversa, p.numero, m.texto, m.botao ?? null, m.botoes);
      await feito(r.ok ? "mandada" : `não saiu: ${r.erro}`);
      if (r.ok) enviados++;
      else {
        falhas++;
        console.error("Publike: a vaga mandada de novo não saiu:", r.erro);
      }
    }
  // a vaga preparada que não foi ao ar (migração 20270926120000; sem ela, nada): 45 minutos depois, uma vez por conversa,
  // com o que falta para publicar aqui (o "Conseguiu publicar?" com o "Sim, publicar", a pergunta do tipo de contratação
  // ou do lugar, o link do site) ou, na vaga de fora que tinha saído como daqui, a correção
  const { data: semPublicar, error: erroSemPublicar } = await banco.rpc("servidor_vagas_sem_publicar", { p_chave: chave, p_limite: 5 });
  if (!erroSemPublicar)
    for (const v of (semPublicar ?? []) as unknown as VagaSemPublicar[]) {
      // marca antes: se o envio demorar e o robô rodar de novo, não manda duas vezes
      await banco.rpc("servidor_vaga_lembrada", { p_chave: chave, p_conversa: v.conversa });
      const nome = primeiroNome(v.nome);
      const m = await lembreteDaVagaPreparada(v, nome ? `Oi, ${nome}!` : "Oi!").catch((e) => {
        console.error("Publike: o lembrete da vaga preparada não foi montado:", e instanceof Error ? e.message : e);
        return null;
      });
      if (!m) continue;
      const r = await mandarDoRobo(cfg, banco, chave, v.conversa, v.numero, m.texto, m.botao ?? null, m.botoes);
      if (r.ok) enviados++;
      else {
        falhas++;
        console.error("Publike: o lembrete da vaga preparada não saiu:", r.erro);
      }
    }
  // quem chegou para publicar vaga e parou (migração 20270816120000; sem ela, nada)
  const { data: daVaga, error: erroDaVaga } = await banco.rpc("servidor_whatsapp_lembrete_vaga", {
    p_chave: chave,
    p_marcas: MARCAS_DA_VAGA,
    p_marca_lembrete: marca(LEMBRETE_VAGA),
  });
  if (!erroDaVaga)
    for (const l of (daVaga ?? []) as unknown as { chave: string; numero: string }[]) {
      const r = await mandarDoRobo(cfg, banco, chave, l.chave, l.numero, LEMBRETE_VAGA, null, BOTOES_DA_VAGA.slice(0, 2));
      if (r.ok) enviados++;
      else {
        falhas++;
        console.error("Publike: o lembrete do WhatsApp (vaga) não saiu:", r.erro);
      }
    }
  // o currículo pelo WhatsApp (migração 20270903120000): a pergunta separada, uns 10 minutos depois das vagas, para quem
  // não tem currículo; com o recurso desligado (Admin › Qualificados), o banco não devolve ninguém
  const { data: semCurriculo, error: erroDoCurriculo } = await banco.rpc("servidor_whatsapp_pergunta_curriculo", {
    p_chave: chave,
    p_marcas_vagas: MARCAS_DEPOIS_DAS_VAGAS,
    p_marca_pergunta: TEXTOS_DO_CURRICULO.pergunta.slice(0, 40),
  });
  if (!erroDoCurriculo)
    for (const l of (semCurriculo ?? []) as unknown as { chave: string; numero: string }[]) {
      // as vagas foram de todas as funções e ela não disse o que faz: a função de novo, antes do currículo
      const { data: conversa } = await banco.rpc("servidor_whatsapp_conversa_ultima", { p_chave: chave, p_conversa: l.chave });
      const historico = ((conversa as unknown as { historico?: Mensagem[] } | null)?.historico ?? []) as Mensagem[];
      // já mandou ou montou o currículo nesta conversa: a pergunta de montar não sai
      if (curriculoJaVeio(historico)) continue;
      const r = vagasSemAFuncao(historico)
        ? await mandarDoRobo(cfg, banco, chave, l.chave, l.numero, PERGUNTAR_A_FUNCAO_DE_NOVO, null)
        : await mandarDoRobo(cfg, banco, chave, l.chave, l.numero, TEXTOS_DO_CURRICULO.pergunta, null, [
            BOTAO_MONTAR_CURRICULO,
            BOTAO_AGORA_NAO,
          ]);
      if (r.ok) enviados++;
      else {
        falhas++;
        console.error("Publike: a pergunta do currículo no WhatsApp não saiu:", r.erro);
      }
    }
  // quem parou no "me conta o que você faz e o bairro": a pergunta de novo, 2 horas depois (migração 20280113120000).
  // Em 14/12/2026, com a nota do número vermelha na Meta, pararam os lembretes que quase ninguém respondia: o currículo
  // pela metade (12%), a dica do fim das 24 horas e o convite do Instagram
  const { data: naPergunta, error: erroDaPergunta } = await banco.rpc("servidor_whatsapp_lembretes", {
    p_chave: chave,
    p_marca_pergunta: marca(LEMBRETE_PERGUNTA),
  });
  if (!erroDaPergunta)
    for (const l of (naPergunta ?? []) as unknown as { chave: string; numero: string }[]) {
      const r = await mandarDoRobo(cfg, banco, chave, l.chave, l.numero, LEMBRETE_PERGUNTA, null);
      if (r.ok) enviados++;
      else {
        falhas++;
        console.error("Publike: o lembrete do WhatsApp (pergunta) não saiu:", r.erro);
      }
    }
  return { enviados, falhas };
}

export async function enviarBuscaDeNovo(
  conversa: string,
  numero: string,
  texto: string,
  botao: Botao | null,
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return { ok: false, erro: "Faltam as chaves do WhatsApp ou do servidor." };
  const { cliente: banco, chave } = acesso;
  if (!(await conversaSemVaga(banco, chave, conversa)))
    return { ok: false, erro: "A conversa andou: a última resposta já não é a do “não achei”." };
  return mandarDoRobo(cfg, banco, chave, conversa, numero, texto, botao);
}

// --- O aviso de vaga nova (25/11/2026; migração 20271005120000) ------------------------------------------------------
//
// Marcelo: "preciso avisar todos os usuários pelo whatsapp, quando entrar uma vaga que ele já procurou". Toda busca com
// função fica guardada com a conversa (guardarProcura; as de antes vieram das procuras desde 22/11). O robô das filas, a
// cada 5 minutos, das 8h às 20h, acha a vaga da função que entrou depois da busca (a busca dos últimos 30 dias, a vaga
// de até 3 dias), a até 30 km do lugar (ou na mesma cidade), que ainda não foi para a conversa, e manda uma por dia para
// cada pessoa, até o teto do dia (Admin › Procuradas sem vaga › Aviso de vaga nova). Dentro das 24 horas da última
// mensagem da pessoa vai a mensagem de sempre, de graça, com o botão "Quero me candidatar" (a candidatura pela
// conversa); fora delas, o modelo publike_vaga_que_procurou (marketing, US$ 0,0625 cada), só depois de a Meta aprovar.
// PARAR desliga; liga e desliga como os outros avisos, em Admin › WhatsApp › Parâmetros.

/** O modelo do aviso de vaga nova, fora das 24 horas. */
export const MODELO_DO_AVISO_DE_VAGA = "publike_vaga_que_procurou";
/** O de três botões (21/12/2026): sai no lugar do de antes quando a Meta aprovar. */
export const MODELO_DO_AVISO_DE_VAGA_V2 = "publike_vaga_que_procurou_v2";
/** Os botões "Não me interessa" e "Já estou trabalhando" do aviso (migração 20280209150000). */
export const PAYLOAD_NAO_DO_AVISO = /^c:nao:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
export const PAYLOAD_TRABALHANDO = /^c:trabalhando:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
/** Os três botões do aviso dentro das 24 horas (os mesmos do modelo novo). */
export const botoesDoAvisoDeVaga = (anuncio: string) => [
  { id: `c:quero:${anuncio}`, titulo: "Quero me candidatar" },
  { id: `c:nao:${anuncio}`, titulo: "Não me interessa" },
  { id: `c:trabalhando:${anuncio}`, titulo: "Já estou trabalhando" },
];
/** A resposta ao "Já estou trabalhando": os avisos param. */
export const RESPOSTA_TRABALHANDO =
  "Que notícia boa, parabéns pelo trabalho! 🎉 Parei os avisos de vaga por aqui. Quando quiser procurar de novo, é só me chamar e dizer o que você procura.";
/** O começo do aviso, na mensagem e no modelo: o "sim" ou o "quero" escrito depois dele começa a candidatura. */
export const MARCA_DO_AVISO_DE_VAGA = "Você procurou vaga";

/** O que o robô das filas devolve: a conversa, a vaga e se a janela das 24 horas está aberta. */
export type AvisoDeVaga = {
  conversa: string;
  numero: string;
  nome: string | null;
  anuncio_id: string;
  titulo: string;
  funcao: string;
  bairro: string | null;
  cidade: string | null;
  /** as outras vagas novas da busca, que ficam para outro dia (ou para ela pedir) */
  outras: number;
  na_janela: boolean;
};

/** A mensagem do aviso dentro das 24 horas: a vaga, o link e, com a candidatura ligada, a pergunta do botão. */
export function textoDoAvisoDeVaga(a: AvisoDeVaga, valor: string | null, comBotao: boolean) {
  const nome = primeiroNome(a.nome);
  const lugar = a.cidade ? formatarLugar(a.bairro ?? "", a.cidade) : (a.bairro ?? "");
  const linha = `• *${a.titulo}*${valor ? ` · ${valor}` : ""}${lugar ? ` · ${lugar}` : ""}\n${linkDaVaga(a.anuncio_id)}`;
  const mais =
    a.outras > 0
      ? `\n\nEntrou também mais ${a.outras === 1 ? "uma" : String(a.outras)} de ${a.funcao}: é só me pedir que eu mando.`
      : "";
  const quer = comBotao
    ? "\n\nQuer se candidatar? Toque em *Quero me candidatar* que eu mando a sua candidatura daqui mesmo. 😊"
    : "";
  return `${nome ? `Oi, ${nome}!` : "Oi!"} 🔔 ${MARCA_DO_AVISO_DE_VAGA} de ${a.funcao} aqui, e acabou de entrar uma nova:\n\n${linha}${mais}${quer}\n\n_Para não receber estes avisos, é só escrever PARAR._`;
}

/** A vaga do modelo ("Motorista de caminhão (Jardim Goiás)"): o título e o lugar, curtos. */
export function vagaDoModelo(a: Pick<AvisoDeVaga, "titulo" | "bairro" | "cidade">) {
  const titulo = a.titulo.replace(/\s+/g, " ").trim().slice(0, 60);
  const lugar = (a.cidade ? formatarLugar(a.bairro ?? "", a.cidade) : (a.bairro ?? "")).replace(/\s+/g, " ").trim();
  return lugar ? `${titulo} (${lugar.slice(0, 40)})` : titulo;
}

/** O texto do modelo, para a conversa guardar o que a pessoa recebeu (com o link e os botões). */
export function textoDoModeloDoAviso(nome: string, vaga: string, anuncioId: string, qual = MODELO_DO_AVISO_DE_VAGA) {
  const m = MODELOS.find((x) => x.nome === qual);
  const link = linkDaVaga(anuncioId);
  const corpo = (m?.corpo ?? "").replace("{{nome}}", nome).replace("{{vaga}}", vaga).replace("{{link}}", link);
  const botoes = m?.botoes.map((b) => b.texto).join(" · ") ?? "";
  const ver = corpo.includes(link) ? "" : `\n\nVer a vaga: ${link}`;
  return `${corpo}${ver}\n\n_${RODAPE_WHATSAPP}_${botoes ? `\n\n[Botões: ${botoes}]` : ""}`;
}

/** O "sim" ou o "quero" escrito depois do aviso de vaga nova (sem tocar no botão). */
export function querAVagaDoAviso(texto: string) {
  return /^(sim|quero|sim quero|quero sim|eu quero|quero muito|tenho interesse|me interessa|interessa|interesse|claro|bora|quero me candidatar|quero candidatar|candidatar|me candidatar|pode mandar|manda|pode ser sim)$/.test(
    simples(texto).replace(/[!.]+$/, "").trim(),
  );
}

/** A vaga do aviso de vaga nova (o link curto da mensagem), pelo começo do id; o mais novo, se houver dois. */
async function vagaDoAviso(texto: string) {
  const codigo = /\/[wifm]\/([0-9a-f]{8})\b/.exec(texto)?.[1];
  if (!codigo) return null;
  const { data } = await criarClientePublico()
    .from("anuncios")
    .select("id")
    .gte("id", `${codigo}-0000-0000-0000-000000000000`)
    .lte("id", `${codigo}-ffff-ffff-ffff-ffffffffffff`)
    .order("criado_em", { ascending: false })
    .limit(1);
  return (data?.[0]?.id as string | undefined) ?? null;
}

/** O que saiu numa rodada: `esperando`, os de fora das 24 horas com o modelo ainda na Meta. */
export type AvisosDeVagaNova = { enviados: number; pelo_modelo: number; falhas: number; esperando: number; motivo?: string };

/** O /api/filas (o banco faz uma rodada a cada 5 minutos): os avisos de vaga nova que estão na hora (até `limite`). */
export async function enviarAvisosDeVagaNova(limite = 30): Promise<AvisosDeVagaNova> {
  const r: AvisosDeVagaNova = { enviados: 0, pelo_modelo: 0, falhas: 0, esperando: 0 };
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return r;
  const { cliente: banco, chave } = acesso;
  const { data, error } = await banco.rpc("servidor_avisos_de_vaga_para_mandar", { p_chave: chave, p_limite: limite });
  if (error) {
    // sem a migração, nada
    if (error.code !== "PGRST202") r.motivo = `Não deu para ler os avisos de vaga nova: ${error.message}`;
    return r;
  }
  const avisos = (data ?? []) as unknown as AvisoDeVaga[];
  if (!avisos.length) return r;
  // o modelo (fora das 24 horas) e o pagamento das vagas (o valor na linha da vaga)
  const [{ data: conf }, { data: pagamentos }, comBotao] = await Promise.all([
    banco.rpc("servidor_whatsapp_config", { p_chave: chave }),
    criarClientePublico()
      .from("anuncios")
      .select("id, tipo, pagamento_valor, pagamento_unidade, beneficios, pagamento_ate, comissao, ganhos_extras")
      .in("id", [...new Set(avisos.map((a) => a.anuncio_id))]),
    candidatarLigado(banco, chave),
  ]);
  const modelos = ((conf ?? {}) as { modelos?: SituacaoModelos }).modelos ?? {};
  // o de três botões, quando a Meta aprovar; antes, o de sempre
  const comTres = podeSair(modelos, MODELO_DO_AVISO_DE_VAGA_V2);
  const modeloPode = comTres || podeSair(modelos, MODELO_DO_AVISO_DE_VAGA);
  const modelo = MODELOS.find((m) => m.nome === (comTres ? MODELO_DO_AVISO_DE_VAGA_V2 : MODELO_DO_AVISO_DE_VAGA))!;
  type Pagamento = Parameters<typeof valorDoAnuncio>[0] & { id: string };
  const valores = new Map(((pagamentos ?? []) as unknown as Pagamento[]).map((p) => [p.id, valorDoAnuncio(p)]));
  const anotar = (a: AvisoDeVaga, peloModelo: boolean, wamid: string | null, falhou: string | null = null) =>
    banco.rpc("servidor_aviso_de_vaga_mandado", {
      p_chave: chave,
      p_conversa: a.conversa,
      p_anuncio: a.anuncio_id,
      p_pelo_modelo: peloModelo,
      p_wamid: wamid,
      p_falhou: falhou,
    });

  for (const a of avisos) {
    // dentro das 24 horas: a mensagem de sempre (de graça), com o botão da candidatura
    if (a.na_janela) {
      const texto = textoDoAvisoDeVaga(a, valores.get(a.anuncio_id) || null, comBotao);
      const s = await mandarDoRobo(
        cfg,
        banco,
        chave,
        a.conversa,
        a.numero,
        texto,
        comBotao ? null : { titulo: "Ver a vaga", caminho: `/w/${codigoDaVaga(a.anuncio_id)}` },
        comBotao ? botoesDoAvisoDeVaga(a.anuncio_id) : undefined,
      );
      if (s.ok) {
        await anotar(a, false, null);
        r.enviados++;
        continue;
      }
      // a janela fechou nesse meio-tempo: vai pelo modelo, se puder
      if (!modeloPode) {
        await anotar(a, false, null, s.erro);
        r.falhas++;
        continue;
      }
    }
    if (!modeloPode) {
      // o modelo ainda na Meta (em análise, ou na categoria errada): espera, a pessoa continua na fila (não é problema
      // da fila: o resumo do /api/filas só conta)
      r.esperando++;
      continue;
    }
    const nome = primeiroNome(a.nome) ?? "tudo bem";
    const vaga = vagaDoModelo(a);
    const envio = comTres
      ? await enviarModelo(cfg, a.numero, modelo, { nome, vaga, link: linkDaVaga(a.anuncio_id) }, {
          respostas: botoesDoAvisoDeVaga(a.anuncio_id).map((b) => b.id),
        })
      : await enviarModelo(cfg, a.numero, modelo, { nome, vaga }, {
          link: `w/${codigoDaVaga(a.anuncio_id)}`,
          respostas: [`c:quero:${a.anuncio_id}`],
        });
    if (envio.ok) {
      await banco.rpc("servidor_whatsapp_conversa_saida", {
        p_chave: chave,
        p_conversa: a.conversa,
        p_texto: textoDoModeloDoAviso(nome, vaga, a.anuncio_id, modelo.nome),
        p_wamid: envio.wamid,
      });
      await anotar(a, true, envio.wamid);
      r.enviados++;
      r.pelo_modelo++;
    } else if (envio.configuracao) {
      // o token ou o número com problema: para tudo, e tenta de novo na próxima rodada
      r.falhas++;
      r.motivo = `Os avisos de vaga nova pararam: a Meta recusou o envio (${envio.erro.slice(0, 160)}).`;
      break;
    } else if (envio.passageiro) {
      // fora do ar por um instante: fica para a próxima rodada
      r.falhas++;
    } else {
      // o número fora do WhatsApp, o limite de marketing da pessoa: amanhã
      await anotar(a, true, null, envio.erro.slice(0, 300));
      r.falhas++;
    }
  }
  return r;
}

// --- O convite para quem está pronto (29/11/2026; migração 20271104120000) ---------------------------------------------
//
// Marcelo: "Quero atrair mais pessoas qualificadas a entrar e curtir as vagas" (e "Só dentro das 24 h, grátis"). O banco
// escolhe, a cada 5 minutos, a vaga da função de quem a leitura do currículo marcou como pronto (a até 30 km, uma por
// dia por pessoa) e já manda pelo sino, pelo celular e pelo e-mail quem está fora da janela. Aqui saem só os da
// conversa com a janela grátis aberta, com o botão "Quero me candidatar"; se não sair, o banco manda pelo sino.

/** O começo do convite: o "sim" ou o "quero" escrito depois dele começa a candidatura, como no aviso de vaga nova. */
export const MARCA_DO_CONVITE_PRONTO = "você tem a experiência que esta vaga pede";

export type ConvitePronto = {
  perfil_id: string;
  nome: string | null;
  anuncio_id: string;
  titulo: string;
  bairro: string | null;
  cidade: string | null;
  km: number | null;
  conversa: string;
  numero: string;
};

/** A mensagem do convite na conversa: a vaga, o lugar, o link e, com a candidatura ligada, a pergunta do botão. */
export function textoDoConvitePronto(c: ConvitePronto, valor: string | null, comBotao: boolean) {
  const nome = primeiroNome(c.nome);
  const lugar = c.cidade ? formatarLugar(c.bairro ?? "", c.cidade) : (c.bairro ?? "");
  const perto = c.km == null ? "" : c.km < 1 ? " (perto de você)" : ` (a ${Math.round(c.km)} km de você)`;
  const linha = `• *${c.titulo}*${valor ? ` · ${valor}` : ""}${lugar ? ` · ${lugar}${perto}` : ""}\n${linkDaVaga(c.anuncio_id)}`;
  const quer = comBotao
    ? "\n\nQuer se candidatar? Toque em *Quero me candidatar* que eu mando a sua candidatura daqui mesmo. 😊"
    : "\n\nSe tiver interesse, abra a vaga e curta: quem contrata vê o seu currículo na hora.";
  return `${nome ? `Oi, ${nome}!` : "Oi!"} 🔔 Pelo seu currículo no Publike, ${MARCA_DO_CONVITE_PRONTO}:\n\n${linha}${quer}\n\n_Para não receber estes avisos, é só escrever PARAR._`;
}

export type ConvitesProntos = { pela_conversa: number; falhas: number; motivo?: string };

/** O /api/filas: a rodada do convite para quem está pronto (o banco faz uma a cada 5 minutos, das 8h às 20h). */
export async function enviarConvitesProntos(limite = 40): Promise<ConvitesProntos> {
  const r: ConvitesProntos = { pela_conversa: 0, falhas: 0 };
  const acesso = acessoFila();
  if (!acesso) return r;
  const { cliente: banco, chave } = acesso;
  const { data, error } = await banco.rpc("servidor_convidar_prontos", { p_chave: chave, p_limite: limite });
  if (error) {
    if (error.code !== "PGRST202") r.motivo = `Não deu para fazer os convites de quem está pronto: ${error.message}`;
    return r;
  }
  const convites = (data ?? []) as unknown as ConvitePronto[];
  if (!convites.length) return r;
  const cfg = configMeta();
  const anotar = (c: ConvitePronto, ok: boolean) =>
    banco.rpc("servidor_convite_pronto_mandado", {
      p_chave: chave,
      p_perfil: c.perfil_id,
      p_anuncio: c.anuncio_id,
      p_ok: ok,
    });
  if (!cfg) {
    // sem a Meta: todos vão pelo sino
    for (const c of convites) await anotar(c, false);
    return r;
  }
  const [{ data: pagamentos }, comBotao] = await Promise.all([
    criarClientePublico()
      .from("anuncios")
      .select("id, tipo, pagamento_valor, pagamento_unidade, beneficios, pagamento_ate, comissao, ganhos_extras")
      .in("id", [...new Set(convites.map((c) => c.anuncio_id))]),
    candidatarLigado(banco, chave),
  ]);
  type Pagamento = Parameters<typeof valorDoAnuncio>[0] & { id: string };
  const valores = new Map(((pagamentos ?? []) as unknown as Pagamento[]).map((p) => [p.id, valorDoAnuncio(p)]));
  for (const c of convites) {
    const s = await mandarDoRobo(
      cfg,
      banco,
      chave,
      c.conversa,
      c.numero,
      textoDoConvitePronto(c, valores.get(c.anuncio_id) || null, comBotao),
      comBotao ? null : { titulo: "Ver a vaga", caminho: `/w/${codigoDaVaga(c.anuncio_id)}` },
      comBotao ? [{ id: `c:quero:${c.anuncio_id}`, titulo: "Quero me candidatar" }] : undefined,
    );
    await anotar(c, s.ok);
    if (s.ok) r.pela_conversa++;
    else r.falhas++;
  }
  return r;
}

/** O botão que pode ir junto: um dos links do atendimento ou "Ver mais vagas" de uma busca. */
export function botaoValido(b: unknown): Botao | null {
  if (!b || typeof b !== "object") return null;
  const { titulo, caminho } = b as Botao;
  if (typeof titulo !== "string" || typeof caminho !== "string") return null;
  if (Object.values(LINKS).some((l) => l.titulo === titulo && l.caminho === caminho)) return { titulo, caminho };
  return titulo === "Ver mais vagas" && /^\/\?tipo=vaga(&q=[^&#]{1,80})?$/.test(caminho) ? { titulo, caminho } : null;
}

/** O currículo salvo, do jeito que a IA lê junto com a conversa (mandarVagasDoCurriculo). */
export type CurriculoParaAsVagas = {
  titulo?: string | null;
  experiencias?: { cargo: string; onde?: string | null; fim?: string | null }[];
  curso?: string | null;
  estudos?: { curso?: string | null }[];
  estudando?: { situacao: string; curso?: string | null } | null;
  cursos?: string[];
  habilidades?: string[];
};

/** O currículo em poucas linhas: o que faz, onde trabalhou, o que estuda, os cursos e o que sabe fazer. */
export function resumoDoCurriculo(cv: CurriculoParaAsVagas) {
  const trabalhos = (cv.experiencias ?? [])
    .filter((e) => e.cargo?.trim())
    .slice(0, 4)
    .map((e) => {
      const onde = e.onde?.trim();
      return `${e.cargo.trim()}${onde ? ` (${onde}${e.fim ? "" : ", atual"})` : e.fim ? "" : " (atual)"}`;
    });
  const estuda = cv.estudando?.situacao === "sim" && cv.estudando.curso?.trim() ? cv.estudando.curso.trim() : null;
  const estudou = unicos([cv.curso, ...(cv.estudos ?? []).map((e) => e.curso)], 3).filter((c) => c !== estuda);
  return [
    cv.titulo?.trim() ? `Profissão: ${cv.titulo.trim()}` : null,
    trabalhos.length ? `Trabalhou como: ${trabalhos.join("; ")}` : "Ainda não trabalhou",
    estuda ? `Estuda agora: ${estuda}` : null,
    estudou.length ? `Estudou: ${estudou.join("; ")}` : null,
    cv.cursos?.length ? `Cursos: ${cv.cursos.slice(0, 6).join("; ")}` : null,
    cv.habilidades?.length ? `Sabe fazer: ${cv.habilidades.slice(0, 10).join("; ")}` : null,
  ]
    .filter(Boolean)
    .join(". ")
    .slice(0, 900);
}

export const PRONTO_O_CURRICULO = "Pronto, seu currículo está no Publike! 🎉";
/** Sem a IA (desligada ou sem resposta) e sem vaga pela conta do match. */
export const SEM_VAGA_DO_CURRICULO =
  `${PRONTO_O_CURRICULO} Agora não achei vaga no ar que combine de verdade com ele. As empresas da região já podem ` +
  "te achar, e se me disser a função que você procura, eu busco agora.";

/**
 * O interesse que esperava o currículo virou candidatura: a pessoa ouve qual foi e, no contato direto, chega ao contato
 * da empresa (22/12/2026, migração 20280210120000). Fica na conversa, e o automático sabe dela depois.
 */
export function candidaturasDoCurriculo(cs: { titulo: string; status: string }[]) {
  const nomes = listaE(cs.map((c) => `*${c.titulo.trim()}*`));
  const quais = cs.length === 1 ? `a sua candidatura para ${nomes} foi enviada` : `as suas candidaturas foram enviadas: ${nomes}`;
  const diretas = cs.filter((c) => c.status === "match").length;
  const depois = !diretas
    ? "Eu te aviso aqui no WhatsApp quando a empresa responder."
    : cs.length === 1
      ? "Essa vaga é de contato direto: a empresa já recebeu o seu WhatsApp. Toque em *Ver o contato* para falar com ela também."
      : "Toque em *Ver candidaturas* para acompanhar e falar com as empresas de contato direto.";
  return `Com o seu currículo, ${quais}! ✅ ${depois}\n\n${SEGURANCA_DA_CANDIDATURA}`;
}

/** As vagas pela conta do match (combinam-home), quando a IA não escolhe. */
type VagaDoCurriculo = {
  id: string;
  titulo: string;
  quem: string;
  bairro: string | null;
  cidade: string;
  nota: number;
};

/**
 * Logo depois do primeiro currículo salvo (21/11/2026; Marcelo: "quando o currículo subir, já olha o perfil do
 * candidato e sugira as vagas também"): quem conversou com o Publike nas últimas 23 horas (a janela em que a Meta deixa
 * mandar mensagem livre) recebe no WhatsApp as vagas que combinam com ela, até 3, com o link de cada uma.
 *
 * Desde 04/12/2026 (Marcelo, com o analista de SEO e suporte técnico que escreveu "Trabalho com TI e quero vagas" e
 * recebeu três vagas de atendente, 72% pela habilidade "Atendimento ao público": "o chat precisa ser assertivo em quase
 * tudo, senão perdemos a credibilidade"), as vagas vêm da conversa e do currículo juntos: a IA lê o que a pessoa disse
 * que procura e o currículo (buscaDaConversa), a busca junta as vagas no ar dessas funções, da área e perto dela, e a
 * IA escolhe só as que combinam de verdade (procurarVagas, só o que combina). Nenhuma: a mensagem diz isso, a busca fica
 * guardada para o aviso de vaga nova e não vai vaga de outra função. Sem a IA, as da conta do match (`reserva`).
 * Fora da janela, no modo econômico do mês, com as vagas do dia já mandadas ou sem a Meta: nada sai. Nunca lança (vai
 * no `after`).
 */
export async function mandarVagasDoCurriculo(
  numeros: (string | null | undefined)[],
  curriculo: CurriculoParaAsVagas,
  /** onde mora (o perfil): vale quando ela não disse o lugar na conversa */
  lugar: { id?: string; cidade: string | null; bairro: string | null },
  /** as vagas pela conta do match, só quando a IA não escolhe */
  reserva: () => Promise<VagaDoCurriculo[]>,
  /** só nos testes: a Meta e o banco de mentira */
  teste?: { cfg: ConfigMeta; banco: ClienteBanco; chave: string },
): Promise<"enviada" | "sem_vaga" | "fora_da_janela" | "economico" | "limite" | "desligado" | "falhou"> {
  try {
    const cfg = teste?.cfg ?? configMeta();
    const acesso = teste ? { cliente: teste.banco, chave: teste.chave } : acessoFila();
    if (!cfg || !acesso) return "desligado";
    const { cliente: banco, chave } = acesso;
    let alvo: { conversa: string; numero: string } | null = null;
    for (const n of [...new Set(numeros.map((x) => (x ?? "").replace(/\D/g, "")).filter(Boolean))]) {
      const { data, error } = await banco.rpc("servidor_whatsapp_codigo", { p_chave: chave, p_numero: n });
      const c = (error ? null : data) as { conversa: string | null; numero: string | null; na_janela: boolean } | null;
      if (c?.conversa && c.numero && c.na_janela) {
        alvo = { conversa: c.conversa, numero: c.numero };
        break;
      }
    }
    if (!alvo) return "fora_da_janela";
    const { conversa, numero } = alvo;
    // antes dos limites das vagas: a candidatura que saiu com o currículo
    if (lugar.id) {
      const { data: feitas, error } = await banco.rpc("servidor_candidaturas_do_curriculo", {
        p_chave: chave,
        p_perfil: lugar.id,
      });
      if (error && error.code !== "PGRST202")
        console.error("Publike: as candidaturas do currículo não vieram:", error.message);
      const cs = (error || !Array.isArray(feitas) ? [] : feitas) as { id: string; titulo: string; status: string }[];
      if (cs.length) {
        const direta = cs.length === 1 && cs[0].status === "match";
        const destino = cs.length === 1 ? `/anuncio/${cs[0].id}` : "/painel/curtidas";
        const caminho = (await caminhoDeEntrar(numero, destino).catch(() => null)) ?? destino;
        const botao = { titulo: direta ? "Ver o contato" : cs.length === 1 ? "Ver a vaga" : "Ver candidaturas", caminho };
        const r = await mandarDoRobo(cfg, banco, chave, conversa, numero, candidaturasDoCurriculo(cs), botao);
        if (!r.ok) console.error("Publike: a candidatura do currículo não foi contada pelo WhatsApp:", r.erro);
      }
    }
    if ((await tetoDoMes(banco, chave, conversa))?.economico) return "economico";
    // o limite do dia, o mesmo da busca
    const enviadas = await banco.rpc("servidor_whatsapp_vagas_enviadas", { p_chave: chave, p_conversa: conversa });
    const restam = Math.min(3, VAGAS_POR_DIA - (enviadas.error ? 0 : Number(enviadas.data) || 0));
    if (restam <= 0) return "limite";
    const enviar = async (texto: string, botoes?: { id: string; titulo: string }[]) => {
      const r = await mandarDoRobo(cfg, banco, chave, conversa, numero, texto, null, botoes);
      if (!r.ok) console.error("Publike: as vagas do currículo não saíram pelo WhatsApp:", r.erro);
      return r.ok;
    };

    const { data: ultima } = await banco.rpc("servidor_whatsapp_conversa_ultima", {
      p_chave: chave,
      p_conversa: conversa,
    });
    const historico = ((ultima as { historico?: Mensagem[] } | null)?.historico ?? []).filter(
      (x): x is Mensagem => Boolean(x && typeof x.texto === "string"),
    );
    const resumo = resumoDoCurriculo(curriculo);
    const modelo = await modeloDoAtendimento();
    // o currículo entra como se ela tivesse contado: a IA junta o que ela disse que procura (vale primeiro) com o que
    // ela já fez e estuda
    const doCurriculo: Mensagem = {
      de: "pessoa",
      texto:
        "Acabei de salvar o meu currículo no Publike. Quero as vagas do que eu disse nesta conversa; o currículo mostra " +
        `o que já fiz e estudo: ${resumo}`,
    };
    const busca = modelo ? await buscaDaConversa([...historico, doCurriculo], modelo) : null;
    const funcoes = busca ? unicos((busca.funcoes?.length ? busca.funcoes : [busca.texto]).map(funcaoSemJeito), 3) : [];

    // sem a IA (ou sem função): as da conta do match, que já deixa de fora as de outra área e as só pela habilidade
    if (!busca || !funcoes.length) {
      const vagas = (await reserva().catch(() => [] as VagaDoCurriculo[])).slice(0, restam);
      if (!vagas.length) return (await enviar(SEM_VAGA_DO_CURRICULO)) ? "sem_vaga" : "falhou";
      const lista = vagas.map(
        (v) => `*${v.titulo}* · ${v.quem}\n📍 ${formatarLugar(v.bairro ?? "", v.cidade)} · ${v.nota}% de match\n${linkDaVaga(v.id)}`,
      );
      const texto = [
        `${PRONTO_O_CURRICULO} Olha as vagas que combinam com o seu currículo:`,
        ...lista,
        depoisDasVagas(restam - vagas.length),
      ];
      return (await enviar(texto.join("\n\n"))) ? "enviada" : "falhou";
    }

    // o lugar: o que ela disse na conversa; senão, onde mora (o bairro do perfil, se for a mesma cidade)
    const cidade = busca.cidade?.trim() || lugar.cidade || "";
    const mesmaCidade = simples(cidade) === simples(lugar.cidade ?? "");
    const local = lugarDaBusca(cidade, busca.bairro?.trim() || (mesmaCidade ? (lugar.bairro ?? "") : ""));
    anotarEGuardar(banco, chave, conversa, funcoes, local);
    const jaForam = await vagasQueJaForam(banco, chave, conversa, historico);
    const relato = [relatoDaPessoa(historico), `O currículo dela: ${resumo}`].filter(Boolean).join("\n");
    const jeito = (busca.jeito ?? []).filter(ehJeito);
    const achou = await procurarVagas(
      {
        texto: busca.texto ?? "",
        funcoes,
        parecidas: busca.parecidas ?? [],
        categoria: busca.categoria || "todas",
        jeito,
        relato,
      },
      { local },
      restam,
      jaForam,
      (fs) => void anotarProcuraSemVaga(banco, chave, conversa, fs, local),
      true,
    );
    const avisa = await avisoDeVagaLigado(banco, chave, conversa);
    const aqui = local ? " perto de você" : "";
    const promessa = !avisa
      ? null
      : jaPrometeuAviso(historico)
        ? `Quando entrar vaga nova de ${listaE(funcoes)}${aqui}, eu te aviso aqui.`
        : prometerAviso(funcoes, Boolean(local));

    if (achou && "texto" in achou && achou.quantas) {
      const abertura = achou.abertura ?? "Olha as vagas que combinam com o seu currículo:";
      const texto = `${PRONTO_O_CURRICULO} ${abertura}\n\n${achou.texto}\n\n${depoisDasVagas(restam - achou.quantas)}`;
      // o "Quer se candidatar?" com os botões, como na busca (a promessa vai nele)
      const quer = (await candidatarLigado(banco, chave)) ? mensagemParaCandidatar(achou.vagas) : null;
      if (!(await enviar(quer || !promessa ? texto : `${texto}\n\n${promessa}`))) return "falhou";
      if (quer) await enviar(promessa ? `${quer.texto}\n\n${promessa}` : quer.texto, quer.botoes);
      return "enviada";
    }

    // nenhuma que combine de verdade: diz isso, sem vaga de outra função, e o caminho enquanto não entra
    const trilhaId = trilhaPeloTexto(`${funcoes.join(" ")} ${curriculo.titulo ?? ""}`);
    const daTrilha = trilhaId ? trilhaDoCurso(trilhaId) : null;
    const nenhuma =
      achou && "jaForam" in achou
        ? `As vagas de ${listaE(funcoes)} que estão no ar${aqui} eu já te mandei.`
        : promessa
          ? "Agora não tem vaga no ar que combine de verdade com você."
          : `Procurei vaga de ${listaE(funcoes)}${aqui}, e agora não tem nenhuma no ar que combine de verdade com você.`;
    const texto = [
      `${PRONTO_O_CURRICULO} ${nenhuma}`,
      promessa ?? "Entram vagas novas todo dia: é só me chamar aqui.",
      "As empresas da região já podem achar o seu currículo e te chamar.",
      daTrilha
        ? `Enquanto isso, dá para turbinar o currículo com um curso grátis e com certificado de ` +
          `${daTrilha.nome.toLowerCase()}: ${link(`/cursos?trilha=${daTrilha.id}`)}`
        : null,
    ]
      .filter(Boolean)
      .join("\n\n");
    return (await enviar(texto)) ? "sem_vaga" : "falhou";
  } catch (e) {
    console.error("Publike: as vagas do currículo pelo WhatsApp falharam:", e instanceof Error ? e.message : e);
    return "falhou";
  }
}

// --- A correção das vagas do currículo salvo (04/12/2026; Marcelo: "Quero que as pessoas que receberam mensagens
// equivocadas sejam respondidas, que o próprio chat reconheça o erro e envie a informação correta") ------------------
// Até 04/12, a mensagem depois do currículo salvo vinha só da conta do match ("Olha as vagas que mais combinam com você
// agora"), e mandou vagas de outra área (o analista de TI com três de atendente). A conversa que recebeu essa mensagem e
// ainda está na janela das 24 horas passa pela escolha nova (a conversa e o currículo, mandarVagasDoCurriculo); as vagas
// de antes que a IA não escolhe agora eram o erro. A mensagem reconhece o erro, diz quais não combinam e manda as que
// combinam (ou que não tem, com o aviso de vaga nova). Admin › WhatsApp mostra cada uma antes; só vai a que a equipe
// mandar.

/** A empresa já preencheu a vaga preparada: que bom, a vaga não vai ao ar, e o caminho para a próxima. */
export const vagaJaPreenchidaResposta = (nome: string | null) =>
  `Que bom que já preencheram${nome ? `, ${nome}` : ""}! 😊 Então não publico a vaga. Quando precisarem contratar de novo, ` +
  "é só me chamar aqui: eu deixo a vaga pronta em poucos minutos, grátis, e ela aparece para quem mora perto.";

/** O começo da mensagem de antes, a que pode ter vindo errada. */
export const MARCA_DAS_VAGAS_DO_CURRICULO_ANTIGAS = "Olha as vagas que mais combinam com você agora";
/** O começo da correção (uma por conversa). */
export const MARCA_DA_CORRECAO = "Uma correção sobre as vagas";

export type CorrecaoDoCurriculo = { ok: true; texto: string } | { ok: false; motivo: string };

/** A correção para a conversa (sem enviar): o que estava errado e as vagas certas. */
export async function correcaoDasVagasDoCurriculo(
  conversa: string,
  nome: string | null,
  /** só nos testes: o banco de mentira */
  teste?: { banco: ClienteBanco; chave: string },
): Promise<CorrecaoDoCurriculo> {
  const acesso = teste ? { cliente: teste.banco, chave: teste.chave } : acessoFila();
  if (!acesso) return { ok: false, motivo: "Falta a chave do servidor." };
  const { cliente: banco, chave } = acesso;
  const { data: ultima } = await banco.rpc("servidor_whatsapp_conversa_ultima", { p_chave: chave, p_conversa: conversa });
  const historico = ((ultima as { historico?: Mensagem[] } | null)?.historico ?? []).filter(
    (x): x is Mensagem => Boolean(x && typeof x.texto === "string"),
  );
  const i = historico.findLastIndex((x) => x.de === "robo" && x.texto.includes(MARCA_DAS_VAGAS_DO_CURRICULO_ANTIGAS));
  if (i < 0) return { ok: false, motivo: "A conversa andou: a mensagem das vagas do currículo já saiu das últimas." };
  if (historico.slice(i).some((x) => x.de !== "pessoa" && x.texto.includes(MARCA_DA_CORRECAO)))
    return { ok: false, motivo: "A correção já foi." };
  // as vagas de antes: o título (a linha com *) e o código do link
  const antigas = [...historico[i].texto.matchAll(/\*([^*\n]+)\*[^\n]*\n[^\n]*\n[^\n]*\/[wifm]\/([0-9a-f]{8})/g)].map((m) => ({
    titulo: m[1].trim(),
    codigo: m[2],
  }));
  if (!antigas.length) return { ok: false, motivo: "Não achei as vagas na mensagem de antes." };
  const modelo = await modeloDoAtendimento();
  if (!modelo) return { ok: false, motivo: "A IA do atendimento está desligada." };
  // a conversa sem a mensagem errada (a IA não se guia pelo que mandamos de errado)
  const semAErrada = historico.filter((_, k) => k !== i);
  const busca = await buscaDaConversa(semAErrada, modelo);
  const funcoes = busca ? unicos((busca.funcoes?.length ? busca.funcoes : [busca.texto]).map(funcaoSemJeito), 3) : [];
  if (!busca || !funcoes.length) return { ok: false, motivo: "A IA não achou na conversa o que a pessoa procura." };
  const local = lugarDaBusca(busca.cidade ?? "", busca.bairro ?? "");
  // as de antes podem ser escolhidas de novo (as que combinam continuam valendo); as outras que já foram, não
  const codigosAntigos = new Set(antigas.map((x) => x.codigo));
  const jaForam = new Set([...(await vagasQueJaForam(banco, chave, conversa, historico))].filter((c) => !codigosAntigos.has(c)));
  const achou = await procurarVagas(
    {
      texto: busca.texto ?? "",
      funcoes,
      parecidas: busca.parecidas ?? [],
      categoria: busca.categoria || "todas",
      jeito: (busca.jeito ?? []).filter(ehJeito),
      relato: relatoDaPessoa(semAErrada),
    },
    { local },
    3,
    jaForam,
    undefined,
    true,
  );
  const escolhidas = (achou && "texto" in achou ? achou.vagas : null) ?? [];
  const certas = antigas.filter((x) => escolhidas.some((v) => codigoDaVaga(v.id) === x.codigo));
  const erradas = antigas.filter((x) => !certas.includes(x));
  if (!erradas.length) return { ok: false, motivo: "As vagas de antes combinam: não tem o que corrigir." };
  const novas = escolhidas.filter((v) => !codigosAntigos.has(codigoDaVaga(v.id)));
  const aqui = local ? " perto de você" : "";
  const avisa = await avisoDeVagaLigado(banco, chave, conversa);
  if (avisa) anotarEGuardar(banco, chave, conversa, funcoes, local);
  const linhas = novas.length && achou && "texto" in achou
    ? (achou.texto ?? "")
        .split("\n\n")
        .filter((bloco) => novas.some((v) => bloco.includes(codigoDaVaga(v.id))))
        .join("\n\n")
    : "";
  const texto = [
    `${oi(primeiroNome(nome))} ${MARCA_DA_CORRECAO} que te mandei depois do seu currículo: ${
      erradas.length === antigas.length ? "elas não combinam" : `${listaE(erradas.map((x) => x.titulo))} não combina${erradas.length > 1 ? "m" : ""}`
    } com o que você procura. Desculpe pelo erro. 🙏`,
    certas.length ? `${listaE(certas.map((x) => x.titulo))} continua${certas.length > 1 ? "m" : ""} valendo.` : null,
    linhas
      ? `Estas combinam com você:\n\n${linhas}\n\nPara se candidatar, abra a vaga e toque em *Curtir*.`
      : `Agora não tem vaga no ar de ${listaE(funcoes)}${aqui}.`,
    avisa
      ? jaPrometeuAviso(historico)
        ? `Quando entrar vaga nova de ${listaE(funcoes)}${aqui}, eu te aviso aqui.`
        : prometerAviso(funcoes, Boolean(local))
      : null,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { ok: true, texto };
}

/** Envia a correção que a equipe viu (se ainda não foi). */
export async function enviarCorrecaoDoCurriculo(
  conversa: string,
  numero: string,
  texto: string,
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return { ok: false, erro: "Faltam as chaves do WhatsApp ou do servidor." };
  if (!texto.includes(MARCA_DA_CORRECAO)) return { ok: false, erro: "Esta não é a mensagem da correção." };
  const { cliente: banco, chave } = acesso;
  const { data: ultima } = await banco.rpc("servidor_whatsapp_conversa_ultima", { p_chave: chave, p_conversa: conversa });
  const historico = (ultima as { historico?: Mensagem[] } | null)?.historico ?? [];
  if (historico.some((x) => x.de !== "pessoa" && typeof x.texto === "string" && x.texto.includes(MARCA_DA_CORRECAO)))
    return { ok: false, erro: "A correção já foi para esta conversa." };
  return mandarDoRobo(cfg, banco, chave, conversa, numero, texto, null);
}

type ContaDoAceite = { id: string; nome: string; esperando: number; vagas: { titulo: string; n: number }[] };

/**
 * O aceite pela conversa (migração 20270915120000): as contas que contratam com o número passam a receber pelo
 * WhatsApp, e a resposta diz quem está esperando. `null`: sem a migração (segue o atendimento de sempre).
 */
export async function aceitePelaConversa(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
): Promise<{ texto: string; botao: Botao | null } | null> {
  const { data, error } = await banco.rpc("servidor_whatsapp_aceite_pela_conversa", { p_chave: chave, p_conversa: conversa });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: o aceite pela conversa não foi gravado:", error.message);
    return null;
  }
  const r = (data ?? {}) as { ok?: boolean; contas?: ContaDoAceite[] };
  if (!r.ok) return null;
  const contas = r.contas ?? [];
  if (!contas.length)
    return {
      texto:
        "Não achei uma conta de quem contrata com este WhatsApp. Para receber os candidatos aqui, entre no Publike com este número (o código chega aqui) ou ponha este WhatsApp no perfil da empresa, e me mande a mensagem de novo.",
      botao: LINKS.entrar,
    };
  const nomes = contas.map((c) => c.nome).join(" e ");
  const partes = [`Pronto! Os candidatos de ${nomes} agora chegam aqui pelo WhatsApp ✅`];
  const esperando = contas.reduce((t, c) => t + (Number(c.esperando) || 0), 0);
  if (esperando > 0) {
    const linhas = contas
      .flatMap((c) => c.vagas ?? [])
      .slice(0, 5)
      .map((v) => `• ${v.titulo}: ${v.n === 1 ? "1 pessoa" : `${v.n} pessoas`}`);
    partes.push(
      `${esperando === 1 ? "Tem 1 pessoa esperando" : `Tem ${esperando} pessoas esperando`} a resposta de vocês:\n${linhas.join("\n")}`,
    );
    partes.push("Toque em *Ver os candidatos* para ver os currículos e responder.");
  } else {
    partes.push("Quando alguém se candidatar, eu aviso por aqui.");
  }
  partes.push("Para parar de receber, é só responder PARAR.");
  return {
    texto: partes.join("\n\n"),
    botao: esperando > 0 ? { titulo: "Ver os candidatos", caminho: "/painel/caixa?aba=novos" } : null,
  };
}

// --- O lembrete do currículo (01/12/2026; migração 20271116120000) ----------------------------------------------------
//
// Marcelo: "Dá pra melhorar a conversao das campanhas?". Quem se candidata pela conversa recebe o pedido do currículo na
// hora; 76% não manda. De 2 a 20 horas depois, um lembrete só, de graça (dentro das 24 horas), com os dois caminhos.

/**
 * O texto do lembrete: a candidatura já está com a empresa, e o currículo faz ela decidir mais rápido. Na vaga que pede
 * currículo (`pede`), a candidatura está parada: sem ele, a empresa não recebe o contato (03/12/2026; Marcelo: "o
 * candidato fica bem ciente de que a candidatura dele não será válida sem o currículo?". Em 30 dias, 172 candidaturas
 * aceitas esperavam o currículo, e nenhuma pessoa mandou; o lembrete dizia "já está com a empresa").
 */
export function textoDoLembreteDeCurriculo(
  nome: string | null,
  vaga: string | null,
  comBotoes: boolean,
  pede = false,
  /**
   * migração 20280205120000: `candidatou` false é quem só procurou vagas (sem candidatura); `pedirEmail`, a conta sem
   * e-mail (a pergunta vai no fim, com o "escrever seu e-mail aqui" que o atendimento reconhece)
   */
  extra: { candidatou?: boolean; pedirEmail?: boolean } = {},
) {
  const oi = primeiroNome(nome) ? `Oi, ${primeiroNome(nome)}! 😊` : "Oi! 😊";
  const qual = vaga ? ` para *${vaga}*` : "";
  const como = comBotoes
    ? DOIS_CAMINHOS_DO_CURRICULO
    : "Já tem o seu pronto? Mande aqui o PDF ou uma foto de cada página. Ainda não tem? Toque em *Enviar meu currículo* para fazer pelo site, em poucos minutos.";
  const email = extra.pedirEmail
    ? `\n\n📧 E quer receber as vagas também por e-mail? É só ${MARCA_DO_EMAIL} (por exemplo, maria@gmail.com).`
    : "";
  if (extra.candidatou === false)
    return `${oi} Para as empresas te chamarem, falta o seu currículo: com ele, elas veem o que você já fez, e você se candidata às vagas com um toque.\n\n${comBotoes ? como : `📄 ${como}`}${email}`;
  if (pede)
    // o interesse sem currículo (04/12/2026, migração 20271212120000): ainda não é candidatura
    return `${oi} O seu interesse${vaga ? ` na vaga de *${vaga}*` : ""} *ainda não é candidatura*: essa vaga pede currículo. A empresa pode te chamar, mas com o currículo vira candidatura na hora.\n\n${comBotoes ? como : `📄 ${como}`}${email}`;
  return `${oi} A sua candidatura${qual} já está com a empresa.\n\n*A empresa escolhe pelo currículo:* sem ele, ela vê só o seu nome, e quem mostra que já fez o trabalho é chamado primeiro.\n\n${comBotoes ? como : `📄 ${como}`}${email}`;
}

export type LembretesDeCurriculo = { enviados: number; falhas: number; motivo?: string };

/** O /api/filas: os lembretes do currículo que estão na hora (o banco escolhe e reserva; um por conversa, para sempre). */
export async function enviarLembretesDeCurriculo(limite = 20): Promise<LembretesDeCurriculo> {
  const r: LembretesDeCurriculo = { enviados: 0, falhas: 0 };
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return r;
  const { cliente: banco, chave } = acesso;
  const { data, error } = await banco.rpc("servidor_lembretes_de_curriculo", { p_chave: chave, p_limite: limite });
  if (error) {
    // sem a migração, nada
    if (error.code !== "PGRST202") r.motivo = `Não deu para ler os lembretes do currículo: ${error.message}`;
    return r;
  }
  const lembretes = (data ?? []) as {
    conversa: string;
    numero: string;
    nome: string | null;
    anuncio_id: string | null;
    titulo: string | null;
    /** migração 20280205120000 (sem ela, não vem: a candidatura de sempre, sem o e-mail) */
    candidatou?: boolean;
    sem_email?: boolean;
  }[];
  // as vagas que pedem currículo: o lembrete diz que a candidatura está parada
  const ids = [...new Set(lembretes.map((l) => l.anuncio_id).filter((x): x is string => Boolean(x)))];
  const pedem = new Set<string>();
  if (ids.length) {
    const { data: vagas } = await banco.from("anuncios").select("id").in("id", ids).eq("pede_curriculo", true);
    for (const v of vagas ?? []) pedem.add(v.id);
  }
  for (const l of lembretes) {
    const comBotoes = await curriculoPeloWhatsappLigado(banco, chave, l.numero).catch(() => false);
    const s = await mandarDoRobo(
      cfg,
      banco,
      chave,
      l.conversa,
      l.numero,
      textoDoLembreteDeCurriculo(l.nome, l.titulo, comBotoes, Boolean(l.anuncio_id && pedem.has(l.anuncio_id)), {
        candidatou: l.candidatou !== false,
        pedirEmail: l.sem_email === true,
      }),
      comBotoes ? null : LINKS.enviarCurriculo,
      comBotoes ? BOTOES_DO_CURRICULO : undefined,
    );
    await banco.rpc("servidor_lembrete_de_curriculo_mandado", {
      p_chave: chave,
      p_conversa: l.conversa,
      p_falhou: s.ok ? null : s.erro.slice(0, 300),
    });
    if (s.ok) r.enviados++;
    else r.falhas++;
  }
  return r;
}

// --- O obrigado depois de publicar (02/12/2026; migração 20271119120000) ---------------------------------------------
//
// Marcelo: "depois de umas 2h do contato ver se houve publicação e agradecer e deixar o canal aberto". Na conversa em que
// a conta do número publicou vaga, umas 2 horas depois do contato e com a conversa parada há 1 hora: o obrigado, os
// candidatos de até agora e o convite para mandar a próxima vaga por aqui. De graça (dentro das 24 horas), no máximo um
// a cada 30 dias por conversa.

/** O texto do obrigado: a vaga (ou quantas), os candidatos e o canal aberto. */
export function textoDoAgradecimento(nome: string | null, titulo: string | null, vagas: number, candidatos: number) {
  const oi = primeiroNome(nome) ? `Oi, ${primeiroNome(nome)}!` : "Oi!";
  const varias = vagas > 1;
  const qual = varias ? `as ${vagas} vagas` : titulo ? `a vaga de *${titulo}*` : "a sua vaga";
  const agora =
    candidatos > 0
      ? `${candidatos === 1 ? "1 pessoa já se candidatou" : `${candidatos} pessoas já se candidataram`}. Toque em *Ver os candidatos* para ver os currículos.`
      : `${varias ? "Elas já aparecem" : "Ela já aparece"} para quem procura trabalho perto. Quando alguém se candidatar, os currículos chegam no seu painel do Publike.`;
  return `${oi} Obrigado por publicar ${qual} no Publike 🙏\n\n${agora}\n\nQuando tiver outra vaga, é só mandar a foto do anúncio aqui que eu preparo para você. E se precisar de qualquer coisa, é só chamar por aqui.`;
}

export type AgradecimentosDePublicacao = { enviados: number; falhas: number; motivo?: string };

/** O /api/filas: os obrigados que estão na hora (o banco escolhe e reserva). */
export async function enviarAgradecimentosDePublicacao(limite = 20): Promise<AgradecimentosDePublicacao> {
  const r: AgradecimentosDePublicacao = { enviados: 0, falhas: 0 };
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return r;
  const { cliente: banco, chave } = acesso;
  const { data, error } = await banco.rpc("servidor_agradecimentos_de_publicacao", { p_chave: chave, p_limite: limite });
  if (error) {
    // sem a migração, nada
    if (error.code !== "PGRST202") r.motivo = `Não deu para ler os obrigados das vagas: ${error.message}`;
    return r;
  }
  const lista = (data ?? []) as {
    id: string;
    conversa: string;
    numero: string;
    nome: string | null;
    anuncio_id: string | null;
    titulo: string | null;
    vagas: number;
    candidatos: number;
  }[];
  for (const g of lista) {
    const candidatos = Number(g.candidatos) || 0;
    // com candidatos, o quadro da vaga (com o entrar de um toque, como o "Acompanhar no Publike"); sem, a vaga
    const destino = g.anuncio_id ? `/painel/anuncio/${g.anuncio_id}/quadro` : "/painel";
    const entrar = candidatos > 0 && LOGIN_CELULAR ? await caminhoDeEntrar(g.numero, destino).catch(() => null) : null;
    const botao: Botao | null =
      candidatos > 0
        ? { titulo: "Ver os candidatos", caminho: entrar ?? destino }
        : g.anuncio_id
          ? { titulo: "Ver a vaga", caminho: `/anuncio/${g.anuncio_id}` }
          : null;
    const s = await mandarDoRobo(
      cfg,
      banco,
      chave,
      g.conversa,
      g.numero,
      textoDoAgradecimento(g.nome, g.titulo, Number(g.vagas) || 1, candidatos),
      botao,
    );
    await banco.rpc("servidor_agradecimento_mandado", {
      p_chave: chave,
      p_id: g.id,
      p_falhou: s.ok ? null : s.erro.slice(0, 300),
    });
    if (s.ok) r.enviados++;
    else r.falhas++;
  }
  return r;
}
