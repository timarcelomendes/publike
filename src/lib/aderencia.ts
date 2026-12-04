// Nota de aderência: o quanto o candidato bate com a vaga, item por item (claude/plano-pesos-da-aderencia.md).
//
// Compara tudo o que a vaga define e que dá para conferir no currículo, no perfil e
// nas respostas:
//   escolaridade · tempo de experiência na função · experiência na função (o cargo nas
//   experiências ou o título do currículo × o título da vaga; a descrição da experiência
//   não conta) · CNH · horário (turnos, dias e escala da vaga × quando a pessoa pode
//   trabalhar) · perto da vaga (o bairro, a região e a cidade) · as perguntas com a
//   resposta que a empresa procura · as habilidades e os cursos que a própria vaga cita.
// A vaga é de entrada (aceita o primeiro emprego) ou de experiência: perfilDaVaga.
// Nota = a função × o peso dela (60% na vaga de experiência, 30% na de entrada) + o resto × a média dos
// outros itens, cada um com o seu peso (perto, horário e tempo 2; escolaridade, CNH, cada pergunta e os "+" 1).
// A função vale pelo que o currículo mostra: a mesma (1), de área parecida (0,6: vendedora numa vaga de
// atendente), estudou na área (0,6), só um curso (0,5) ou uma habilidade (0,4), nada (0, também no primeiro
// emprego). Na mesma função, vezes o tempo nela (fatorDoTempo: menos de 3 meses 40%, 6 meses 60%, 1 ano 75%,
// 2 anos 85%, 3 anos 92%, 5 anos 100%; sem as datas, 50%) e, quando a IA leu a vaga e o que a pessoa fazia
// (Candidato.atividades), outras atividades fazem o trabalho contar como função parecida e "em parte" tira 20%.
// Na vaga de entrada, sem a mesma função começa na metade (0,5 + a metade disso): quem não tem nada da função, no
// primeiro emprego ou vindo de outra área, não perde a vaga, mas fica em até 72% (ainda "combina", 70%); área
// parecida, estudo ou curso, até 79%; o verde é só de quem trabalhou na mesma função, que vale pelo tempo nela. Estágio e trainee são
// vagas de experiência: pedem o curso da área. Os outros itens valem em parte quando batem em parte:
//   o tempo ....... os meses na função (os de área parecida contam a metade) ÷ os pedidos
//   o horário ..... a parte dos períodos da vaga em que a pessoa pode
//   perto ......... o mesmo bairro, a mesma região ou a cidade sem regiões (1), outra região
//                   (0,75 ou 0,6, pela distância), outra cidade (0,5 a 0,15, pela distância), longe (0)
// O que não dá para saber (sem currículo, sem resposta) fica de fora da conta e aparece com "?".
// As habilidades e os cursos que a vaga cita só somam ("+"): aparecem quando a pessoa tem.
// Tetos: faltou o que a vaga pede (a escolaridade, a CNH ou nenhum dos horários em que a pessoa pode), a nota
// vai até 45%; na vaga de entrada, sem nada da função, até 72%, e sem a mesma função, até 79%; com poucos itens
// para conferir, até 85% (1 ou 2
// itens) ou 92% (3): bater a cidade e a função diz
// menos que bater tudo o que uma vaga completa pede. A nota sem os tetos (`bruta`) desempata.
// Pergunta eliminatória respondida diferente: nota 0. Nada para comparar: sem nota.
// Na vaga de estágio (02/12/2026; claude/plano-estagio-por-periodo.md), o estudo faz o papel da função: estudar o
// curso pedido no período pedido vale 1; sem dizer o período, 0,8; o currículo só pela metade ("cursando"), 0,9; área
// parecida, 0,75 (0,6 sem o período). Já formado, outro estudo ou fora do período não bate: vai até 45%, com o motivo.
// A experiência e a escolaridade mínima não contam (o nível pedido já está no estágio).
// A descrição livre da vaga só é lida para achar as habilidades e os cursos que ela cita e se ela aceita sem
// experiência.

import { trabalhaAqui, type Periodo as PeriodoDoTrabalho } from "./experiencia";
import { DISPONIBILIDADES, ESCOLARIDADES, EXPERIENCIAS, nomeEscolaridade } from "./constantes";
import { compararComEstagio, hojeEmBrasilia, requisitoDaVaga, textoDoEstagio, type RequisitoEstagio } from "./estagio";
import { escolaridadeMaisAlta } from "./estudos";
import { compararJeito } from "./jeito-de-trabalhar";
import type { Turno } from "./filtros";
import { chaveBairro, distanciaEntreAreas, regiaoDoBairro } from "./regioes";
import type { Curriculo } from "./tipos";
import { horarioDoBanco, textoDaResposta, type HorarioDetalhe, type Pergunta, type Respostas } from "./vaga-extra";

export type Criterio = {
  nome: string;
  /** null: não dá para saber (sem currículo, sem resposta); true: atende, inteiro ou em parte (`parte`) */
  ok: boolean | null;
  /** quanto atende, de 0 a 1, quando é só em parte (sem ela: 1 se ok, 0 se não) */
  parte?: number;
  detalhe: string;
  eliminatorio?: boolean;
  /** só soma: aparece quando a pessoa tem, e não conta contra quem não tem */
  extra?: boolean;
  /** a experiência na função: vale mais que os outros itens (ver PESO_DA_FUNCAO) */
  funcao?: boolean;
  /** só um sinal (o jeito de trabalhar): aparece na lista, mas não entra na nota nem elimina */
  sinal?: boolean;
  /** o quanto pesa entre os outros itens (sem ele: 1) */
  peso?: number;
  /** o que a vaga pede e a pessoa não tem: a nota não passa de TETO_SEM_OBRIGATORIO */
  obrigatorio?: boolean;
  /** o selo no lugar do % quando o item não bate (o estágio: "Fora do período", "Só para estudantes") */
  selo?: string;
};

export type Aderencia = {
  nota: number | null;
  eliminado: boolean;
  criterios: Criterio[];
  /** itens que deu para conferir (sem os "?"), quantos a pessoa atende inteiros e quantos em parte */
  conferidos: number;
  atendidos: number;
  emParte: number;
  /** a nota parou neste teto (85 ou 92) porque deu para conferir poucos itens; null: não parou */
  teto: number | null;
  /** a nota sem os tetos: desempata quem ficou no mesmo teto */
  bruta: number | null;
  /** entrada (aceita o primeiro emprego) ou experiência */
  perfil: PerfilDaVaga;
  /** o quanto o currículo mostra da função da vaga (0 a 1), antes do perfil; null: a vaga não diz a função ou sem currículo */
  funcao: number | null;
  /** o currículo não tem trabalho nem profissão */
  primeiroEmprego: boolean;
  /** o que a vaga pede e a pessoa não tem (os itens obrigatórios que não bateram) */
  faltam: string[];
};

/**
 * "Outra área": nada da função da vaga no currículo de quem já trabalhou ou tem profissão (na vaga de entrada também,
 * onde isso não tira pontos). Fica fora de "Vagas que combinam", do aviso de segunda e do convite automático. Quem está
 * no primeiro emprego não é de outra área.
 */
export function outraArea(a: Pick<Aderencia, "criterios" | "perfil" | "funcao" | "primeiroEmprego">) {
  if (a.criterios.some((c) => c.funcao && c.ok === false)) return true;
  return a.perfil === "entrada" && a.funcao === 0 && !a.primeiroEmprego;
}

/**
 * Vaga de entrada que só passou dos 70% pelo teto de quem não tem nada da função (TETO_ENTRADA_SEM_FUNCAO: só uma
 * habilidade escrita, como "Atendimento ao público") e de quem já trabalha em outra coisa. Fica fora das listas de
 * "as que mais combinam" (04/12/2026, Marcelo: o analista de SEO e suporte técnico que salvou o currículo pelo WhatsApp
 * recebeu três vagas de atendente). Quem está no primeiro emprego continua recebendo.
 */
export function soPelaHabilidade(a: Pick<Aderencia, "perfil" | "funcao" | "primeiroEmprego">) {
  return a.perfil === "entrada" && a.funcao !== null && a.funcao < 0.5 && !a.primeiroEmprego;
}

/** A nota é de uma vaga de estágio (o estudo faz o papel da função). */
export function notaDeEstagio(a: Pick<Aderencia, "criterios">) {
  return a.criterios.some((k) => k.funcao && k.nome.startsWith("Estágio:"));
}

/** O item que não bate e tem selo próprio (o estágio: "Fora do período"), para o lugar do %; null: nenhum. */
export function seloQueNaoBate(a: { criterios?: Criterio[] }) {
  return a.criterios?.find((k) => k.selo && k.ok === false) ?? null;
}

/** Por que a nota parou no teto: "Falta a CNH D: a nota vai até 45%." ou o dos poucos itens; null: não parou. */
export function motivoDoTeto(a: { teto?: number | null; faltam?: string[] }) {
  if (!a.teto) return null;
  if (a.teto === TETO_ENTRADA_SEM_FUNCAO) {
    return `Sem experiência, estudo ou curso da função, a nota desta vaga de entrada vai até ${a.teto}%.`;
  }
  if (a.teto === TETO_ENTRADA_PARECIDA) {
    return `Sem trabalho na mesma função (área parecida, estudo ou curso), a nota desta vaga de entrada vai até ${a.teto}%.`;
  }
  if (a.teto === TETO_SEM_OBRIGATORIO) {
    return `Falta ${a.faltam?.length ? listaDeItens(a.faltam) : "algo que a vaga pede"}: a nota vai até ${a.teto}%.`;
  }
  return `Com poucos itens para conferir, a nota vai até ${a.teto}%.`;
}

/** Para ordenar: a nota e, no empate (o mesmo teto), a nota sem teto; sem nota, -1. */
export function ordemDaNota(a: Pick<Aderencia, "nota" | "bruta"> | null | undefined) {
  if (!a || a.nota === null) return -1;
  return a.nota + (a.bruta ?? a.nota) / 1000;
}

/** "a CNH D", "a escolaridade (Ensino médio completo) e o horário". */
function listaDeItens(nomes: string[]) {
  const comArtigo = nomes.map((n) =>
    n.startsWith("CNH")
      ? `a ${n}`
      : n.startsWith("Escolaridade")
        ? `a escolaridade (${n.replace(/^Escolaridade:\s*/, "")})`
        : n.startsWith("Horário")
          ? "o horário"
          : n.startsWith("Estágio")
            ? "o estudo que o estágio pede"
            : n.toLowerCase(),
  );
  return comArtigo.length > 1 ? `${comArtigo.slice(0, -1).join(", ")} e ${comArtigo[comArtigo.length - 1]}` : comArtigo[0];
}

/** O item bate só em parte: a função de área parecida, parte do tempo ou do horário, um pouco longe. */
export function atendeEmParte(k: Criterio) {
  return k.ok === true && k.parte !== undefined && k.parte < 1;
}

/** ", e 2 em parte": o fim do "atende 3 de 5 itens", quando há itens que batem em parte. */
export function maisEmParte(n: number | undefined) {
  return n ? `, e ${n} em parte` : "";
}

/** Quanto o item vale na conta, de 0 a 1. */
function parteDe(k: Criterio) {
  return k.ok === null ? 0 : (k.parte ?? (k.ok ? 1 : 0));
}

/** O ok e a parte de um item que vale de 0 a 1: 1 atende, 0 não atende, no meio é "em parte". */
function comParte(parte: number): Pick<Criterio, "ok" | "parte"> {
  const p = Math.round(Math.max(0, Math.min(1, parte)) * 100) / 100;
  return p >= 1 ? { ok: true } : p <= 0 ? { ok: false } : { ok: true, parte: p };
}

type Vaga = {
  titulo?: string;
  descricao?: string;
  /** a função da vaga na CBO, lida do texto todo (claude/plano-match-pelo-contexto.md) */
  cbo?: string | null;
  escolaridade_minima: string | null;
  experiencia: string | null;
  cnh: string | null;
  cidade: string;
  bairro?: string | null;
  /** jornada simples (integral, noturno, escala 12x36…) */
  jornada?: string | null;
  /** horário montado: turnos, dias e escala */
  horario?: HorarioDetalhe | null;
  /** com a triagem junto (juntarTriagem) */
  perguntas: Pergunta[];
  /** como é o dia a dia (o jeito de trabalhar, migração 20270309120000), quando a página leu */
  dia_a_dia?: string[] | null;
  /** quem pode se candidatar, na vaga de estágio (requisitoDaVaga); fora do estágio, null */
  estagio?: RequisitoEstagio | null;
};

export type Candidato = {
  curriculo:
    | (Pick<Curriculo, "escolaridade" | "experiencias" | "cnh"> &
        Partial<
          Pick<
            Curriculo,
            "disponibilidade" | "cursos" | "estudos" | "titulo" | "habilidades" | "jeito" | "curso" | "estudando"
          >
        >)
    | null;
  respostas: Respostas;
  cidade: string | null;
  bairro?: string | null;
  /**
   * A IA leu a vaga e o que a pessoa fazia na função (migração 20270831120000): "sim" faz as mesmas atividades, "parte"
   * em parte (o tempo vale 20% menos), "nao" outras atividades (o trabalho conta como função parecida). Sem a leitura
   * ainda, só o tempo conta.
   */
  atividades?: AtividadesDaVaga | null;
  /** quem procura vê muitas vagas: as atividades lidas de cada uma (matchComAVaga pega a da vaga pelo id) */
  atividadesPorVaga?: ReadonlyMap<string, AtividadesDaVaga>;
};

export type AtividadesDaVaga = { resultado: "sim" | "parte" | "nao"; trecho: string };

type CurriculoDoCandidato = NonNullable<Candidato["curriculo"]>;

const MESES_PEDIDOS: Record<string, number> = { "6_meses": 6, "1_ano": 12, "2_anos": 24 };

/** "2024-03" → um número para contar os meses. */
function numeroDoMes(t: string) {
  const m = /^(\d{4})-(\d{2})/.exec(t);
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null;
}

/** Quantos meses durou um trabalho do currículo (o atual, até hoje). Sem as datas, não conta tempo. */
function mesesDoTrabalho(e: PeriodoDoTrabalho, agora: number) {
  const hoje = new Date(agora);
  const ini = numeroDoMes(e.inicio);
  const fim = trabalhaAqui(e) ? hoje.getUTCFullYear() * 12 + hoje.getUTCMonth() : e.fim ? numeroDoMes(e.fim) : null;
  return ini !== null && fim !== null && fim >= ini ? fim - ini + 1 : 0;
}

/**
 * O tempo na função (22/11/2026; Marcelo: "6M = PERDE X %, 5 ANOS 100%"): quanto a experiência vale pelo tempo.
 * Menos de 3 meses 40%, 6 meses 60%, 1 ano 75%, 2 anos 85%, 3 anos 92%, 5 anos ou mais 100%; no meio, proporcional.
 */
const PONTOS_DO_TEMPO: [number, number][] = [
  [3, 0.4],
  [6, 0.6],
  [12, 0.75],
  [24, 0.85],
  [36, 0.92],
  [60, 1],
];
/** O trabalho na função sem as datas: não dá para contar o tempo (vale como uns 4 meses). */
export const FATOR_SEM_DATAS = 0.5;
export function fatorDoTempo(meses: number) {
  if (meses <= PONTOS_DO_TEMPO[0][0]) return PONTOS_DO_TEMPO[0][1];
  for (let i = 1; i < PONTOS_DO_TEMPO.length; i++) {
    const [m1, f1] = PONTOS_DO_TEMPO[i];
    if (meses <= m1) {
      const [m0, f0] = PONTOS_DO_TEMPO[i - 1];
      return Math.round((f0 + ((meses - m0) / (m1 - m0)) * (f1 - f0)) * 100) / 100;
    }
  }
  return 1;
}

/** Quantos meses de experiência, somando as do currículo (até hoje nas atuais). */
export function mesesDeExperiencia(experiencias: PeriodoDoTrabalho[], agora: number) {
  return experiencias.reduce((total, e) => total + mesesDoTrabalho(e, agora), 0);
}

/** "5 meses", "1 ano e 2 meses", "3 anos". */
function tempo(meses: number) {
  if (meses < 12) return `${meses} ${meses === 1 ? "mês" : "meses"}`;
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const a = `${anos} ${anos === 1 ? "ano" : "anos"}`;
  return resto ? `${a} e ${resto} ${resto === 1 ? "mês" : "meses"}` : a;
}

/** As categorias que a CNH cobre: D cobre C e B; AB é A e B. */
function categorias(cnh: string) {
  const c = cnh.toUpperCase();
  const set = new Set<string>();
  if (c.includes("A")) set.add("A");
  const pesadas = ["B", "C", "D", "E"];
  const maior = pesadas.filter((x) => c.includes(x)).map((x) => pesadas.indexOf(x));
  if (maior.length) for (let i = 0; i <= Math.max(...maior); i++) set.add(pesadas[i]);
  return set;
}

// ---------------------------------------------------------------- palavras

const simples = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    // "NR-35", "NR 35" → "nr35"
    .replace(/\bnr\s*-?\s*(\d+)/g, "nr$1");

/** Palavras que não dizem a função: o nível, o tipo de contrato, ligações. */
const GENERICAS = new Set(
  (
    "auxiliar aux ajudante assistente operador operadora tecnico tecnica analista encarregado encarregada " +
    "lider chefe supervisor supervisora coordenador coordenadora gerente subgerente jovem aprendiz estagio " +
    "estagiario estagiaria trainee vaga vagas temporario temporaria fixo fixa efetivo efetiva junior pleno senior " +
    "noturno noturna diurno diurna periodo integral meio turno manha tarde noite horas para com sem dos das " +
    "nos nas pela pelo uma umas uns area setor geral gerais servicos servico pessoa profissional funcionario " +
    "funcionaria colaborador colaboradora trabalho emprego teste etapas ii iii " +
    // onde e como se trabalha, não a função ("Vendedor interno e online")
    "interno interna externo externa online presencial remoto remota hibrido hibrida home office loja " +
    // o tipo do cargo, como "analista" (05/11/2026, claude/plano-vagas-que-combinam.md): "Consultor de
    // Implantação de Sistemas" dava 100% em "Consultor de vendas" só pela palavra
    "consultor consultora especialista diretor diretora manager lead head owner specialist " +
    // a equipe, não a função: "Product Chapter Lead" dava "área parecida" com chapeiro (as 4 letras de "chap")
    "chapter squad tribe " +
    // o tipo do cargo, não a função: "Engenheiro de dados" não é "Engenheiro civil"
    "engenheiro engenheira engenharia " +
    // o tipo do estudo ou do setor, não a função (o relatório do Admin, 11/11/2026): "Ciências biológicas" não é
    // "Ciências contábeis", "Departamento pessoal" não é "Departamento contábil", "Gestão comercial" não é "Gestão de pessoas"
    "ciencia ciencias gestao departamento " +
    // o que o título diz da vaga, não a função (19/11/2026, Marcelo: "o match não está fazendo sentido"):
    // "Esteticista com experiência em injetáveis" dava "área parecida: transporte e logística" a almoxarife e gerente
    // de logística, porque "experiência" e "expedição" começam com as mesmas 4 letras
    "experiencia experiencias experiente urgente contratando contratamos contratacao imediata imediato inicio " +
    "carteira assinada salario beneficios registro"
  ).split(" "),
);

/**
 * "Serviços gerais" (e "ASG") é a função de limpeza e conservação, não duas palavras genéricas: sem isso,
 * "Auxiliar de serviços gerais" não dizia a função e dava 100% a quem é de outra área.
 */
const LIMPEZA = /\b(servicos? gerais|asg)\b/g;

/** Raízes curtas que confundem funções diferentes: pedem mais letras em comum. */
const RAIZES_AMBIGUAS = new Set("serv elet inst mont prod cont tran info manu mant cons".split(" "));

/**
 * Começos de 5 letras que juntam funções diferentes ("produção" × "product manager", "compressor"
 * × "compras", "operação" × "operador", "seguros" × "segurança"): pedem 7 letras em comum.
 */
const RAIZES_AMBIGUAS_5 = new Set("produ compr opera admin comer contr inter merca impor trans prest segur".split(" "));

/** As palavras que dizem a função: sem acento, sem as genéricas, com 4 letras ou mais. */
function palavrasDaFuncao(texto: string) {
  return simples(texto)
    .replace(LIMPEZA, "limpeza")
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 4 && !GENERICAS.has(p));
}

/**
 * Palavras que só dizem a função com o contexto dela (22/11/2026; Marcelo, com farmacêutica, professora e operadora de
 * caixa entre as "pessoas para Analista de sistemas", de 46% a 75%): "Analista de sistemas" diz a função só por
 * "sistemas" ("analista" é genérica), e "Sistema de gestão", "sistema ERP" ou "SNGPC" no curso, na habilidade ou no
 * cargo davam "estudou na função" ou "área parecida: tecnologia". No currículo, a palavra só vale com o contexto.
 */
const PALAVRAS_COM_CONTEXTO: [RegExp, RegExp][] = [
  [/^sistema/, /\b(analis\w*|desenvolv\w*|informac\w*|informat\w*|program\w*|computa\w*|software|ti|tecnologia)\b/],
  // 27/11/2026: "Analista de Desenvolvimento Farmacotécnico" dava "área parecida: tecnologia" e 75% para Analista de
  // sistemas ("desenvolvimento" ~ "desenvolvedor"). Desenvolvimento só é de TI com sistema, software, web, app...
  [
    /^desenvolv/,
    /\b(sistema\w*|software|program\w*|web|apps?|aplicativ\w*|site\w*|informat\w*|computa\w*|ti|tecnologia|front\w*|back\w*|full ?stack|mobile|php|java\w*|python|sql|dados)\b/,
  ],
];

/** As palavras da função do lado do currículo: sem as que precisam de contexto e não têm ("sistema" sem TI). */
function palavrasDoCurriculo(texto: string) {
  const t = simples(texto);
  return palavrasDaFuncao(texto).filter((p) => PALAVRAS_COM_CONTEXTO.every(([palavra, contexto]) => !palavra.test(p) || contexto.test(t)));
}

/** Mesma raiz: 5 letras iguais no começo (4, se a raiz não for ambígua). "recepcionista" ~ "recepção". */
function mesmaRaiz(a: string, b: string) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  if (n >= 7 || a === b) return true;
  if (RAIZES_AMBIGUAS_5.has(a.slice(0, 5))) return false;
  if (n >= 5) return true;
  return n === 4 && !RAIZES_AMBIGUAS.has(a.slice(0, 4));
}

/** Alguma palavra de um lado tem a mesma raiz de uma do outro. */
const batem = (daVaga: string[], dele: string[]) => daVaga.some((v) => dele.some((c) => mesmaRaiz(v, c)));

/**
 * Áreas de trabalho: quem trabalhou numa função da mesma área serve em parte (vendedora numa vaga de
 * atendente, chapeiro numa de cozinheiro, motoboy numa de motorista). As palavras valem pela raiz
 * (mesmaRaiz). Ficam de fora as que mudam de área com o resto do nome ("servente", "monitor",
 * "montador", "consultor", "designer", "salão", "instalador").
 */
const AREAS_DE_TRABALHO: Record<string, string> = {
  "comércio e atendimento":
    "atendente atendimento vendedor vendas balconista caixa repositor recepcionista recepcao promotor " +
    "demonstrador representante frentista telemarketing televendas empacotador",
  alimentação:
    "cozinheiro cozinha chapeiro pizzaiolo padeiro padaria confeiteiro confeitaria salgadeiro acougueiro acougue " +
    "garcom garconete copeiro churrasqueiro sushiman barista barman bartender lanchonete restaurante merendeira",
  "limpeza e casa":
    "limpeza faxineiro faxina diarista domestica zelador camareira lavanderia passadeira higienizacao conservacao " +
    "jardineiro jardinagem piscineiro",
  "cuidado de pessoas": "cuidador baba creche recreador",
  saúde:
    "enfermeiro enfermagem farmacia farmaceutico dentista odontologia consultorio fisioterapeuta laboratorio socorrista",
  construção:
    "pedreiro obra obras construcao carpinteiro armador pintor gesseiro azulejista encanador eletricista " +
    "serralheiro marceneiro vidraceiro alvenaria",
  manutenção:
    "eletricista manutencao manutencista encanador hidraulica refrigeracao soldador torneiro serralheiro predial",
  veículos: "mecanico funileiro funilaria lanternagem borracheiro lavador automotivo",
  "transporte e logística":
    "motorista entregador motoboy motoqueiro caminhao carreteiro estoquista estoque almoxarife almoxarifado " +
    "conferente separador carregador logistica expedicao armazem empilhadeira repositor empacotador embalador",
  escritório:
    "administrativo administracao secretaria escritorio faturamento financeiro contabil contabilidade digitador pessoal " +
    "arquivista cobranca faturista recepcionista telefonista",
  beleza:
    "cabeleireiro barbeiro barbearia manicure pedicure esteticista estetica maquiadora maquiagem depiladora " +
    "depilacao sobrancelha massagista massoterapeuta",
  "segurança e portaria": "porteiro portaria vigia vigilante seguranca ronda",
  educação: "professor educador pedagogo pedagogia ensino instrutor",
  tecnologia: "programador desenvolvedor informatica sistemas software",
  costura: "costureira costura modelista overloque alfaiate confeccao",
  indústria: "industria fabrica metalurgico producao soldador torneiro maquinas embalador",
};
const AREAS = Object.entries(AREAS_DE_TRABALHO).map(([nome, palavras]) => ({ nome, palavras: palavras.split(" ") }));

/** A área de trabalho que junta uma palavra da vaga e uma do cargo (ou do título), se houver. */
function areaEmComum(daVaga: string[], dele: string[]) {
  const naArea = (palavras: string[], area: (typeof AREAS)[number]) =>
    palavras.some((p) => area.palavras.some((a) => mesmaRaiz(p, a)));
  return AREAS.find((area) => naArea(daVaga, area) && naArea(dele, area))?.nome ?? null;
}

/** "Operadora de caixa · Supermercado X · até 12/2024" */
function textoDoTrabalho(e: Curriculo["experiencias"][number]) {
  const mesAno = (t: string) => t.replace(/^(\d{4})-(\d{2}).*$/, "$2/$1");
  const quando = trabalhaAqui(e)
    ? e.inicio
      ? ` · desde ${mesAno(e.inicio)}`
      : " · atual"
    : e.fim
      ? ` · até ${mesAno(e.fim)}`
      : "";
  return `${e.cargo}${e.onde ? ` · ${e.onde}` : ""}${quando}`;
}

/**
 * A experiência na função, de 0 a 1: um cargo do currículo ou o título com a mesma raiz do título da
 * vaga (1); da mesma área de trabalho (0,6); estudou na área, no curso do técnico, da faculdade ou da
 * pós (0,6); só um curso (0,5) ou uma habilidade (0,4) com a mesma raiz; nada disso (0, "Outra área"
 * ou o primeiro emprego sem nada da função). `usado`: o curso ou a habilidade que contou (não soma de
 * novo no "+").
 */
/** A função da vaga: o título e, quando a IA leu o texto todo, a ocupação da CBO. */
type FuncaoDaVaga = { titulo: string; cbo: string | null };

/**
 * Pela CBO: a mesma ocupação (os 6 dígitos), a mesma família (os 4: "Vendedor de comércio varejista" e "Repositor
 * de mercadorias", 5211), o mesmo subgrupo (os 3) ou outra; sem CBO de um lado, null.
 */
function pelaCbo(daVaga: string | null, doTrabalho: string | null | undefined) {
  if (!daVaga || !doTrabalho) return null;
  if (doTrabalho === daVaga) return "exata";
  if (doTrabalho.slice(0, 4) === daVaga.slice(0, 4)) return "familia";
  if (doTrabalho.slice(0, 3) === daVaga.slice(0, 3)) return "parecida";
  return "outras";
}

/**
 * Um trabalho do currículo diante da função da vaga (claude/plano-match-pelo-contexto.md). Com a ocupação da CBO
 * dos dois lados (lida do texto todo), ela decide: a mesma ocupação é a mesma função; a mesma família só com o
 * título complementando (uma palavra da função em comum), senão é parecida; o mesmo subgrupo, parecida. Sem a CBO de um dos lados, a conta das palavras de antes; mas, com o currículo já lido e a vaga
 * também, a palavra sozinha não faz a mesma função ("Analista de Produtos" não é "Repositor de produtos").
 */
function tipoDoTrabalho(
  vaga: FuncaoDaVaga,
  cargo: string,
  cbo: string | null | undefined,
  lido: boolean,
): { tipo: "mesma" | "parecida" | "outras"; area?: string } {
  const porCbo = pelaCbo(vaga.cbo, cbo);
  const daVaga = palavrasDaFuncao(vaga.titulo);
  const doCargo = palavrasDoCurriculo(cargo);
  if (porCbo === "exata") return { tipo: "mesma" };
  if (porCbo === "familia") return { tipo: daVaga.length && batem(daVaga, doCargo) ? "mesma" : "parecida" };
  if (porCbo === "parecida") return { tipo: "parecida" };
  // a CBO dos dois lados diz que são de outras áreas: a palavra em comum não muda isso
  if (porCbo === "outras") return { tipo: "outras" };
  const area = daVaga.length ? areaEmComum(daVaga, doCargo) : null;
  if (porCbo === null && daVaga.length && batem(daVaga, doCargo)) {
    return { tipo: vaga.cbo && lido ? "parecida" : "mesma" };
  }
  return area ? { tipo: "parecida", area } : { tipo: "outras" };
}

/** O currículo já passou pela leitura da IA (alguma experiência tem a ocupação da CBO). */
const curriculoLido = (cv: Pick<CurriculoDoCandidato, "experiencias">) => cv.experiencias.some((e) => e.cbo);

/**
 * Os trabalhos do currículo na mesma função da vaga (a mesma conta da nota): os que a IA compara com as atividades da
 * vaga (src/lib/servidor/atividades-da-vaga.ts). As experiências já com a ocupação da CBO (comFuncoes).
 */
export function trabalhosNaMesmaFuncao<E extends Curriculo["experiencias"][number]>(
  vaga: { titulo: string; cbo: string | null },
  experiencias: E[],
): E[] {
  const lido = curriculoLido({ experiencias });
  return experiencias.filter((e) => tipoDoTrabalho(vaga, e.cargo, e.cbo, lido).tipo === "mesma");
}

/** Os meses de um trabalho do currículo (o atual, até hoje; sem as datas, 0). */
export function mesesDoTrabalhoDoCurriculo(e: PeriodoDoTrabalho, agora: number) {
  return mesesDoTrabalho(e, agora);
}

function funcaoNoCurriculo(
  vaga: FuncaoDaVaga,
  cv: CurriculoDoCandidato,
  agora: number,
  atividades: AtividadesDaVaga | null | undefined,
): { parte: number; fator: number; detalhe: string; usado?: string } {
  const tituloDaVaga = vaga.titulo;
  const daVaga = palavrasDaFuncao(tituloDaVaga);
  const bate = (texto: string) => daVaga.length > 0 && batem(daVaga, palavrasDoCurriculo(texto));
  const lido = curriculoLido(cv);
  // a IA leu que as atividades não são as da vaga: o trabalho da mesma função conta como parecido
  const outrasAtividades = atividades?.resultado === "nao";
  const tipos = cv.experiencias.map((e) => {
    const t = tipoDoTrabalho(vaga, e.cargo, e.cbo, lido);
    return { e, meses: mesesDoTrabalho(e, agora), t: outrasAtividades && t.tipo === "mesma" ? { tipo: "parecida" as const } : t };
  });
  const daIA = (texto: string) => (texto ? ` A IA leu: “${texto}”.` : "");
  const mesmas = tipos.filter((x) => x.t.tipo === "mesma");
  const parecidas = tipos.filter((x) => x.t.tipo === "parecida");
  if (mesmas.length) {
    const naFuncao = mesmas.reduce((t, x) => t + x.meses, 0);
    const emParecida = parecidas.reduce((t, x) => t + x.meses, 0);
    const meses = naFuncao + emParecida / 2;
    const semDatas = meses === 0;
    const emParte = atividades?.resultado === "parte";
    const fator = (semDatas ? FATOR_SEM_DATAS : fatorDoTempo(meses)) * (emParte ? 0.8 : 1);
    const quanto = semDatas ? "sem as datas" : `${tempo(Math.round(meses))} na função`;
    const comoFazia =
      atividades?.resultado === "sim"
        ? `. Fazia as mesmas atividades da vaga.${daIA(atividades.trecho)}`
        : emParte
          ? `. Fazia parte das atividades da vaga.${daIA(atividades.trecho)}`
          : "";
    return { parte: 1, fator, detalhe: `Trabalhou como ${textoDoTrabalho(mesmas[0].e)} (${quanto})${comoFazia}` };
  }
  // a profissão de "O que você faz" não passa pela IA: com a vaga e o currículo lidos, a palavra dá "parecida"
  if (cv.titulo && bate(cv.titulo) && !outrasAtividades) {
    return vaga.cbo && lido
      ? { parte: 0.6, fator: 1, detalhe: `No currículo: ${cv.titulo} (função parecida)` }
      : { parte: 1, fator: FATOR_SEM_DATAS, detalhe: `No currículo: ${cv.titulo} (sem o tempo no trabalho)` };
  }
  if (parecidas.length) {
    const p = parecidas[0];
    const meses = parecidas.reduce((t, x) => t + x.meses, 0);
    const quanto = meses ? `${tempo(meses)}` : "sem as datas";
    const detalhe = outrasAtividades
      ? `Trabalhou como ${textoDoTrabalho(p.e)} (${quanto}), mas com outras atividades que as da vaga.${daIA(atividades?.trecho ?? "")}`
      : `Trabalhou como ${textoDoTrabalho(p.e)} (${quanto}; ${p.t.area ? `área parecida: ${p.t.area}` : "função parecida"})`;
    // a área parecida vale 0,6 com qualquer tempo: o tempo pesa na mesma função (e nunca deixa quem trabalhou em área
    // parecida abaixo de quem só estudou)
    return { parte: 0.6, fator: 1, detalhe };
  }
  const area = cv.titulo && daVaga.length ? areaEmComum(daVaga, palavrasDoCurriculo(cv.titulo)) : null;
  if (area) return { parte: 0.6, fator: 1, detalhe: `No currículo: ${cv.titulo} (área parecida: ${area})` };
  // no estudo e no curso, só o nome dele: a escola, entre parênteses ou depois do travessão, não diz a função
  // (04/12/2026, Marcelo: "Administração (Obra Kolping do Brasil)" dava experiência em Auxiliar de obras, e 68% de
  // quem nunca trabalhou em obra)
  const doEstudo = (x: string) => bate(semAEscola(x));
  const formacao = [cv.curso, ...(cv.estudos ?? []).map((e) => e.curso)].find(
    (x): x is string => Boolean(x && doEstudo(x)),
  );
  if (formacao) return { parte: 0.6, fator: 1, detalhe: `Estudou ${formacao} (sem trabalho na função)` };
  const curso = (cv.cursos ?? []).find(doEstudo);
  if (curso) return { parte: 0.5, fator: 1, detalhe: `Fez o curso: ${curso} (sem trabalho na função)`, usado: curso };
  const habilidade = (cv.habilidades ?? []).find(bate);
  if (habilidade) {
    return { parte: 0.4, fator: 1, detalhe: `Nas habilidades: ${habilidade} (sem trabalho na função)`, usado: habilidade };
  }
  return { parte: 0, fator: 1, detalhe: `Nenhum trabalho parecido com “${tituloDaVaga}” no currículo` };
}

/** Os programas que o título diz sem dizer a função ("Jovem aprendiz", "Estágio"): parecidos entre si. */
const PROGRAMAS = /\b(aprendiz|estagi\w*|trainee)\b/;

/**
 * O quanto dois títulos de vaga são da mesma função, pela mesma conta do %: alguma palavra da função com a mesma raiz
 * (1), a mesma área de trabalho (0,6) ou nada (0). Título que não diz a função só é parecido com outro do mesmo
 * programa ("Jovem aprendiz" com "Aprendiz administrativo"). As vagas parecidas da tela da vaga
 * (claude/plano-carrossel-na-vaga.md).
 */
export function funcaoParecida(
  titulo: string,
  outro: string,
  /** a ocupação da CBO das duas (pelo contexto): a mesma família vale 1, o mesmo subgrupo 0,6 */
  cbos?: { daVaga?: string | null; daOutra?: string | null },
): number {
  const porCbo = pelaCbo(cbos?.daVaga ?? null, cbos?.daOutra);
  if (porCbo === "exata") return 1;
  if (porCbo === "familia") return batem(palavrasDaFuncao(titulo), palavrasDaFuncao(outro)) ? 1 : 0.6;
  if (porCbo === "parecida") return 0.6;
  if (porCbo === "outras") return 0;
  const a = palavrasDaFuncao(titulo);
  const b = palavrasDaFuncao(outro);
  if (!a.length) {
    const programa = PROGRAMAS.exec(simples(titulo))?.[1];
    return programa && PROGRAMAS.exec(simples(outro))?.[1]?.slice(0, 5) === programa.slice(0, 5) ? 1 : 0;
  }
  if (!b.length) return 0;
  if (batem(a, b)) return 1;
  return areaEmComum(a, b) ? 0.6 : 0;
}

/** O texto da vaga diz que aceita quem não tem experiência ("Não é necessário ter experiência", "primeiro emprego"). */
const ACEITA_SEM =
  /\b(sem experiencia|nao (e |eh )?(necessari[oa]|preciso|precisa|exigid[oa]|obrigatori[oa])( ter)? experiencia|nao (exigimos|exige|pedimos|precisamos de|precisa de) experiencia|primeiro emprego)\b/;
const NAO_ACEITA_SEM = /\bnao aceit\w*( candidat\w*)? sem experiencia\b/;

export type PerfilDaVaga = "entrada" | "experiencia";

/** Estágio e trainee: o título que pede o curso da área (11/11/2026, o relatório do Admin). */
const ESTAGIO_OU_TRAINEE = /\b(estagi\w*|trainee)\b/;

/** Funções que costumam aceitar o primeiro emprego, quando a empresa não diz nada da experiência. */
const FUNCOES_DE_ENTRADA =
  /\b(atendente|auxiliar|ajudante|repositora?|empacotadora?|embaladora?|balconista|caixa|recepcionista|telemarketing|teleatendente|teleoperadora?|servente|copeira?|lavadora?|carregador|separadora?|frentista|promotora?|panfletista|cumim|estoquista)\b/;
/**
 * Mesmo com a palavra de entrada, pedem o estudo ou o conhecimento da área ("Auxiliar de enfermagem", "Auxiliar fiscal",
 * "Auxiliar contábil", "Auxiliar de departamento pessoal", "Auxiliar de TI").
 */
const FUNCOES_COM_FORMACAO =
  /\b(enfermagem|enfermeir\w*|odonto\w*|saude bucal|radiolog\w*|laboratori\w*|veterinari\w*|nutricion\w*|fisioterap\w*|contab\w*|fiscal|departamento pessoal|juridic\w*|engenharia|financeir\w*|informatica|ti)\b/;

/**
 * Vaga de entrada: aceita quem está no primeiro emprego, e a experiência na função só soma. É de entrada quando a vaga
 * marca "Aceita sem experiência", quando é de aprendiz, quando o texto diz que não precisa de experiência ou, se a
 * empresa não disse nada, quando o título é de uma função de entrada (FUNCOES_DE_ENTRADA), fora as de saúde e as de
 * gestão, nível superior e técnico na CBO. Estágio e trainee são sempre de experiência, porque pedem o curso da área
 * (o estudo conta 0,6). Pedir 6 meses, 1 ano ou 2 anos faz a vaga ser de experiência; o resto também é.
 */
export function perfilDaVaga(v: {
  experiencia: string | null;
  titulo?: string;
  descricao?: string;
  cbo?: string | null;
}): PerfilDaVaga {
  if (v.experiencia && MESES_PEDIDOS[v.experiencia]) return "experiencia";
  const titulo = simples(v.titulo ?? "");
  // estágio e trainee pedem o curso da área ("Estágio em Direito" é para quem estuda Direito): a função conta o estudo
  if (ESTAGIO_OU_TRAINEE.test(titulo)) return "experiencia";
  if (v.experiencia === "sem") return "entrada";
  if (/\baprendiz\b/.test(titulo)) return "entrada";
  const texto = simples(v.descricao ?? "");
  if (NAO_ACEITA_SEM.test(texto)) return "experiencia";
  if (ACEITA_SEM.test(texto)) return "entrada";
  // a empresa não disse: as funções de entrada, fora as de gestão, nível superior e técnico (a CBO começa com 1, 2 ou 3)
  const qualificada = Boolean(v.cbo && /^[123]/.test(v.cbo)) || FUNCOES_COM_FORMACAO.test(titulo);
  return FUNCOES_DE_ENTRADA.test(titulo) && !qualificada ? "entrada" : "experiencia";
}

/** A vaga diz a função: a ocupação da CBO lida do texto ou uma palavra da função no título ("Auxiliar II" não diz). */
export function dizAFuncao(v: { titulo?: string | null; cbo?: string | null }) {
  return Boolean(v.cbo) || palavrasDaFuncao(v.titulo ?? "").length > 0;
}

/** O currículo diz o que a pessoa faz: algum trabalho ou a profissão (sem nada disso, é o primeiro emprego). */
function temHistorico(cv: CurriculoDoCandidato | null | undefined) {
  return Boolean(cv && (cv.experiencias.length || cv.titulo));
}

/**
 * Quanto a experiência na função pesa na nota da vaga de experiência (os outros itens dividem o que
 * sobra). Sem ela, a nota não passa de 40%: bater a escolaridade, a cidade e o horário não faz alguém
 * de TI servir para mecânico.
 */
export const PESO_DA_FUNCAO = 0.6;
/** Na vaga de entrada, a função pesa menos: perto, horário e o resto decidem mais. */
export const PESO_DA_FUNCAO_ENTRADA = 0.3;
/** Falta algo que a vaga pede (CNH, escolaridade, nenhum horário que a pessoa pode): a nota não passa disto. */
export const TETO_SEM_OBRIGATORIO = 45;
/**
 * Na vaga de entrada, quem não tem experiência, estudo nem curso da função (no máximo uma habilidade escrita) vai até 72%:
 * não perde a vaga e ainda "combina" (70%, a lista de "Vagas que combinam" e o aviso de segunda), mas fica abaixo de quem
 * tem área parecida, estudo ou curso (79%) e o verde fica para quem já trabalhou na mesma função (o relatório do Admin,
 * 11/11/2026; 22/11/2026, Marcelo).
 */
export const TETO_ENTRADA_SEM_FUNCAO = 72;
/**
 * Na vaga de entrada, quem tem só área parecida, o estudo ou um curso da função vai até 79%: o verde fica para quem já
 * trabalhou na mesma função (22/11/2026; Marcelo, a atendente de restaurante com 94% numa vaga de recepcionista).
 */
export const TETO_ENTRADA_PARECIDA = 79;

/** Os meses dos trabalhos do currículo: na função da vaga, em área parecida e nas outras. */
function mesesNaFuncao(
  vaga: FuncaoDaVaga,
  experiencias: Curriculo["experiencias"],
  agora: number,
  outrasAtividades = false,
) {
  const meses = { mesma: 0, parecida: 0, outras: 0 };
  const lido = curriculoLido({ experiencias });
  for (const e of experiencias) {
    const tipo = tipoDoTrabalho(vaga, e.cargo, e.cbo, lido).tipo;
    meses[outrasAtividades && tipo === "mesma" ? "parecida" : tipo] += mesesDoTrabalho(e, agora);
  }
  return meses;
}

/** "1 ano na função e 8 meses em área parecida (conta a metade)". */
function textoDoTempo(m: { mesma: number; parecida: number; outras: number }) {
  if (!m.mesma && !m.parecida) {
    return m.outras ? `Nenhum tempo na função (${tempo(m.outras)} em outras áreas)` : "Sem experiência no currículo";
  }
  return [
    m.mesma ? `${tempo(m.mesma)} na função` : "",
    m.parecida ? `${tempo(m.parecida)} em área parecida (conta a metade)` : "",
  ]
    .filter(Boolean)
    .join(" e ");
}

/** Palavras dos cursos que não dizem qual é o curso. */
const GENERICAS_CURSO = new Set(
  (
    "curso cursos basico basica avancado avancada intermediario completo completa online presencial livre " +
    "certificado certificacao treinamento nivel modulo pacote para com dos das sobre"
  ).split(" "),
);

/** Nas habilidades, também as qualidades que quase toda vaga pede: não contam como "a vaga cita". */
const GENERICAS_HABILIDADE = new Set([
  ...GENERICAS_CURSO,
  ...(
    "trabalho trabalhar equipe pontual pontualidade proativo proativa proatividade responsavel responsabilidade " +
    "comprometido comprometida comprometimento dedicado dedicada dedicacao organizado organizada organizacao " +
    "comunicacao facilidade aprender vontade simpatia simpatico simpatica"
  ).split(" "),
]);

/** Palavras do texto da vaga que parecem com as de um curso sem ser ("informações" × "informática"). */
const VAZIAS_DA_VAGA = new Set("informacao informacoes interessado interessados interessada interessadas".split(" "));

/** As habilidades ou os cursos do currículo que a própria vaga cita (no título ou na descrição). */
function citadosNaVaga(itens: string[], textoDaVaga: string, genericas: Set<string>) {
  const palavrasDaVaga = new Set(
    simples(textoDaVaga)
      .split(/[^a-z0-9]+/)
      .filter((p) => p && !VAZIAS_DA_VAGA.has(p)),
  );
  const longas = [...palavrasDaVaga].filter((v) => v.length >= 6);
  const naVaga = (p: string) =>
    palavrasDaVaga.has(p) || (p.length >= 6 && longas.some((v) => v.slice(0, 6) === p.slice(0, 6)));
  // a habilidade, e não uma palavra solta dela: pelo menos a metade das palavras (04/12/2026: "Montagem e manutenção
  // de computadores" contava numa vaga de obra só por "termos de manutenção"; "Pacote Office" ainda conta por
  // "Office"); cada uma uma vez, sem a escola do curso
  const vistos = new Set<string>();
  return itens.filter((item) => {
    const palavras = simples(semAEscola(item))
      .split(/[^a-z0-9]+/)
      .filter((p) => (p.length >= 4 || /^nr\d+$/.test(p)) && !genericas.has(p));
    const chave = palavras.join(" ");
    if (!palavras.length || vistos.has(chave) || 2 * palavras.filter(naVaga).length < palavras.length) return false;
    vistos.add(chave);
    return true;
  });
}

/** O nome do curso sem a escola: "Administração (Obra Kolping)" e "Engenharia - Faculdade X" → o curso. */
function semAEscola(texto: string) {
  return texto.replace(/\([^)]*\)/g, " ").split(/\s[-–—]\s/)[0];
}

// ---------------------------------------------------------------- perto da vaga

/**
 * Perto da vaga, de 0 a 1: o mesmo bairro, a mesma região ou a mesma cidade (sem regiões) vale 1;
 * na cidade com regiões, outra região vale 0,75 até uns 10 km entre os centros e 0,6 depois disso, e
 * sem saber a região da pessoa, 0,9; outra cidade vale pela distância (0,5 até 15 km, 0,3 até 25,
 * 0,15 até 40, depois 0).
 */
function pertoDaVaga(
  vaga: { cidade: string; bairro?: string | null },
  pessoa: { cidade: string; bairro: string | null },
): { parte: number; detalhe: string } {
  if (pessoa.cidade === vaga.cidade) {
    if (vaga.bairro && pessoa.bairro && chaveBairro(pessoa.bairro) === chaveBairro(vaga.bairro)) {
      return { parte: 1, detalhe: "No mesmo bairro da vaga" };
    }
    const daVaga = vaga.bairro ? regiaoDoBairro(vaga.cidade, vaga.bairro) : null;
    // a vaga sem bairro, ou numa cidade sem regiões: a cidade toda é perto
    if (!daVaga) return { parte: 1, detalhe: "Mesma cidade da vaga" };
    const dela = pessoa.bairro ? regiaoDoBairro(pessoa.cidade, pessoa.bairro) : null;
    if (dela === daVaga) return { parte: 1, detalhe: `Na mesma região da vaga (${daVaga})` };
    if (dela) {
      const km = distanciaEntreAreas(pessoa, vaga) ?? Infinity;
      return { parte: km <= 10 ? 0.75 : 0.6, detalhe: `Na Região ${dela}; a vaga é na Região ${daVaga}` };
    }
    return {
      parte: 0.9,
      detalhe: pessoa.bairro
        ? `Em ${pessoa.bairro}, na mesma cidade da vaga`
        : "Mesma cidade da vaga (o perfil não diz o bairro)",
    };
  }
  const km = distanciaEntreAreas(pessoa, vaga);
  const parte = km === null ? 0 : km <= 15 ? 0.5 : km <= 25 ? 0.3 : km <= 40 ? 0.15 : 0;
  return {
    parte,
    detalhe: km !== null && parte ? `Mora em ${pessoa.cidade}, a uns ${Math.round(km)} km` : `Mora em ${pessoa.cidade}`,
  };
}

// ---------------------------------------------------------------- horário

type Periodo = "manha" | "tarde" | "noite" | "fim_de_semana" | "escala";
const NOME_PERIODO = Object.fromEntries(DISPONIBILIDADES.map((d) => [d.valor, d.nome.split(" (")[0].toLowerCase()]));

/** Minutos de um turno dentro de cada período (manhã 6–12h, tarde 12–18h, noite 18–6h). */
function periodosDoTurno(inicio: string, fim: string): Periodo[] {
  const min = (h: string) => {
    const [hh, mm] = h.split(":").map(Number);
    return hh * 60 + mm;
  };
  const a = min(inicio);
  let b = min(fim);
  if (b <= a) b += 24 * 60; // passa da meia-noite
  const faixas: [Periodo, number, number][] = [
    ["noite", 0, 360],
    ["manha", 360, 720],
    ["tarde", 720, 1080],
    ["noite", 1080, 1800],
    ["manha", 1800, 2160],
  ];
  const minutos = new Map<Periodo, number>();
  for (const [p, i, f] of faixas) {
    const dentro = Math.min(b, f) - Math.max(a, i);
    if (dentro > 0) minutos.set(p, (minutos.get(p) ?? 0) + dentro);
  }
  // conta o período em que o turno fica pelo menos 1 hora
  return [...minutos].filter(([, m]) => m >= 60).map(([p]) => p);
}

/** Quando a vaga precisa que a pessoa possa trabalhar, pelo horário montado e pela jornada. */
function periodosDaVaga(jornada: string | null | undefined, horario: HorarioDetalhe | null | undefined) {
  const precisa = new Set<Periodo>();
  for (const t of horario?.turnos ?? []) for (const p of periodosDoTurno(t.inicio, t.fim)) precisa.add(p);
  if (horario?.dias.some((d) => d === "sab" || d === "dom")) precisa.add("fim_de_semana");
  // 6x1 é a escala do comércio (seis dias, com sábado): pede fim de semana; 12x36 e as
  // outras de revezamento pedem quem marcou "Escala" no currículo
  if (horario?.escala === "6x1" || jornada === "escala_6x1") precisa.add("fim_de_semana");
  if ((horario?.escala && !["5x2", "6x1"].includes(horario.escala)) || jornada === "escala_12x36")
    precisa.add("escala");
  if (jornada === "noturno") precisa.add("noite");
  if (jornada === "fim_de_semana") precisa.add("fim_de_semana");
  if (jornada === "integral" && !horario?.turnos.length) {
    precisa.add("manha");
    precisa.add("tarde");
  }
  const ordem: Periodo[] = ["manha", "tarde", "noite", "fim_de_semana", "escala"];
  return ordem.filter((p) => precisa.has(p));
}

/** "manhã", "manhã e tarde", "manhã, tarde e escala". */
function lista(itens: string[]) {
  return itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}` : (itens[0] ?? "");
}

// ---------------------------------------------------------------- a nota

/** O selo de quem não combina com o estágio (no lugar do % e do "Outra área"). */
const SELO_DO_ESTAGIO = {
  formado: "Só para estudantes",
  sem_estudo: "Só para estudantes",
  outro_estudo: "Outro curso",
  fora_do_periodo: "Fora do período",
} as const;

export function calcularAderencia(vaga: Vaga, c: Candidato, agora: number): Aderencia {
  const criterios: Criterio[] = [];
  const cv = c.curriculo;
  const estagio = vaga.estagio ?? null;

  // no estágio, o nível pedido já está no estágio (e quem já se formou não pode ser estagiário)
  if (vaga.escolaridade_minima && !estagio) {
    const pede = ESCOLARIDADES.findIndex((e) => e.valor === vaga.escolaridade_minima);
    // o mais alto de todos: o principal ou um dos outros estudos
    const maisAlta = cv ? escolaridadeMaisAlta(cv) : null;
    const tem = maisAlta ? ESCOLARIDADES.findIndex((e) => e.valor === maisAlta) : -1;
    criterios.push({
      nome: `Escolaridade: ${nomeEscolaridade(vaga.escolaridade_minima)}`,
      ok: tem < 0 ? null : tem >= pede,
      obrigatorio: true,
      detalhe: !cv
        ? "Sem currículo"
        : tem < 0
          ? "Sem escolaridade no currículo"
          : (nomeEscolaridade(maisAlta) ?? ""),
    });
  }

  // a função da vaga: a ocupação da CBO lida do texto todo ou, sem ela, o título ("Auxiliar II" não diz qual é)
  const cboDaVaga = vaga.cbo && /^\d{6}$/.test(vaga.cbo) ? vaga.cbo : null;
  const funcaoDaVaga: FuncaoDaVaga | null =
    cboDaVaga || (vaga.titulo && palavrasDaFuncao(vaga.titulo).length)
      ? { titulo: vaga.titulo ?? "", cbo: cboDaVaga }
      : null;

  // Tempo de experiência: o tempo na função (o de área parecida conta a metade); com parte do tempo,
  // vale parte. Vaga que não diz a função: todo o tempo de trabalho.
  const meses = vaga.experiencia ? MESES_PEDIDOS[vaga.experiencia] : undefined;
  if (meses) {
    const nome = `Experiência: ${(EXPERIENCIAS.find((e) => e.valor === vaga.experiencia)?.nome ?? "experiência").toLowerCase()}`;
    if (!cv) criterios.push({ nome, ok: null, detalhe: "Sem currículo" });
    else if (!funcaoDaVaga) {
      const tem = mesesDeExperiencia(cv.experiencias, agora);
      criterios.push({
        nome,
        ...comParte(tem / meses),
        detalhe: tem === 0 ? "Sem experiência no currículo" : `${tempo(tem)} somando os trabalhos`,
        peso: 2,
      });
    } else {
      const m = mesesNaFuncao(funcaoDaVaga, cv.experiencias, agora, c.atividades?.resultado === "nao");
      criterios.push({ nome, ...comParte((m.mesma + m.parecida / 2) / meses), detalhe: textoDoTempo(m), peso: 2 });
    }
  }

  // Experiência na função: conta (e pesa mais) quando a vaga pede experiência ou quando a pessoa
  // tem alguma experiência ou um título no currículo. Sem experiência nenhuma, numa vaga que aceita
  // sem: fica de fora (o primeiro emprego não é contado contra).
  const perfil = estagio ? "experiencia" : perfilDaVaga(vaga);
  let usadoNaFuncao: string | undefined;
  let evidencia: number | null = null;
  if (estagio) {
    // o estágio: estudar o que a vaga pede, no período pedido (a experiência na função não conta)
    const nome = `Estágio: ${(textoDoEstagio(estagio) ?? "para estudantes").replace(/^Para /, "")}`;
    if (!cv) criterios.push({ nome, ok: null, detalhe: "Sem currículo", funcao: true, obrigatorio: true });
    else {
      const e = compararComEstagio(estagio, cv, hojeEmBrasilia(agora));
      evidencia = e.parte;
      criterios.push({
        nome,
        ...(e.resultado === "nao" ? { ok: false } : comParte(e.parte)),
        detalhe: e.detalhe,
        funcao: true,
        obrigatorio: true,
        ...(e.motivo ? { selo: SELO_DO_ESTAGIO[e.motivo] } : {}),
      });
    }
  } else if (funcaoDaVaga) {
    if (!cv) {
      if (meses) criterios.push({ nome: "Experiência na função", ok: null, detalhe: "Sem currículo", funcao: true });
    } else {
      const f = funcaoNoCurriculo(funcaoDaVaga, cv, agora, c.atividades);
      usadoNaFuncao = f.usado;
      evidencia = f.parte;
      const primeiro = !temHistorico(cv);
      const detalhe =
        f.parte > 0
          ? f.detalhe
          : perfil === "entrada"
            ? primeiro
              ? `Primeiro emprego (vaga de entrada: vai até ${TETO_ENTRADA_SEM_FUNCAO}%)`
              : `${f.detalhe} (vaga de entrada: vai até ${TETO_ENTRADA_SEM_FUNCAO}%)`
            : primeiro
              ? `Primeiro emprego: nada de “${funcaoDaVaga.titulo}” no currículo (trabalho, estudo, curso ou habilidade)`
              : f.detalhe;
      // o que o currículo mostra da função vezes o tempo nela; na vaga de entrada, quem não tem a mesma função começa
      // na metade (o que tiver só soma), e quem tem vale pelo tempo, como na de experiência (22/11/2026, Marcelo: o
      // tempo pesando mais: 2 meses 82%, 6 meses 88%, 1 ano 92%, 5 anos 100%, com o resto batendo)
      const vale = f.parte * f.fator;
      criterios.push({
        nome: "Experiência na função",
        ...comParte(perfil === "entrada" && f.parte < 1 ? 0.5 + vale / 2 : vale),
        detalhe,
        funcao: true,
      });
    }
  }

  if (vaga.cnh) {
    const tem = cv?.cnh ? categorias(cv.cnh) : null;
    criterios.push({
      nome: `CNH ${vaga.cnh}`,
      ok: tem === null ? (cv ? false : null) : [...categorias(vaga.cnh)].every((x) => tem.has(x)),
      obrigatorio: true,
      detalhe: cv?.cnh ? `Tem CNH ${cv.cnh}` : cv ? "Sem CNH no currículo" : "Sem currículo",
    });
  }

  // Horário: os turnos, os dias e a escala da vaga × quando a pessoa disse que pode (a parte que pode)
  const precisa = periodosDaVaga(vaga.jornada, vaga.horario);
  if (precisa.length) {
    const pode = new Set(cv?.disponibilidade ?? []);
    const podeNa = precisa.filter((p) => pode.has(p));
    const faltam = precisa.filter((p) => !pode.has(p));
    const nomes = (ps: string[]) => lista(ps.map((p) => NOME_PERIODO[p]));
    criterios.push({
      nome: `Horário: ${nomes(precisa)}`,
      ...(!cv || pode.size === 0 ? { ok: null } : comParte(podeNa.length / precisa.length)),
      peso: 2,
      obrigatorio: true,
      detalhe: !cv
        ? "Sem currículo"
        : pode.size === 0
          ? "Não disse no currículo quando pode trabalhar"
          : faltam.length === 0
            ? `Pode: ${nomes(DISPONIBILIDADES.filter((d) => pode.has(d.valor)).map((d) => d.valor))}`
            : podeNa.length
              ? `Pode ${nomes(podeNa)}; não marcou ${nomes(faltam)}`
              : `Não marcou ${nomes(faltam)}`,
    });
  }

  // Perto da vaga: o bairro, a região e a cidade de onde a pessoa mora
  if (c.cidade) {
    const perto = pertoDaVaga(vaga, { cidade: c.cidade, bairro: c.bairro ?? null });
    criterios.push({ nome: "Perto da vaga", ...comParte(perto.parte), detalhe: perto.detalhe, peso: 2 });
  }

  let eliminado = false;
  for (const p of vaga.perguntas) {
    if (!p.esperada) continue;
    const resposta = c.respostas[p.id];
    const ok = resposta ? resposta === p.esperada : null;
    if (p.eliminatoria && ok === false) eliminado = true;
    criterios.push({
      nome: p.nome,
      ok,
      detalhe: resposta
        ? `Respondeu: ${textoDaResposta(p, resposta)}`
        : `Não respondeu (procura: ${textoDaResposta(p, p.esperada)})`,
      eliminatorio: p.eliminatoria,
    });
  }

  // As habilidades e os cursos que a vaga cita (só somam; o que já contou na função fica de fora)
  if (cv) {
    const texto = `${vaga.titulo ?? ""} ${vaga.descricao ?? ""}`;
    const fora = (itens: string[] | undefined) => (itens ?? []).filter((x) => x !== usadoNaFuncao);
    const habilidades = citadosNaVaga(fora(cv.habilidades), texto, GENERICAS_HABILIDADE);
    // o curso com o mesmo nome de uma habilidade já citada não conta de novo ("Excel" e "Excel")
    const jaCitadas = new Set(habilidades.map((h) => simples(h)));
    const cursos = citadosNaVaga(fora(cv.cursos), texto, GENERICAS_CURSO).filter((x) => !jaCitadas.has(simples(x)));
    if (habilidades.length || cursos.length) {
      criterios.push({
        nome: `${habilidades.length && cursos.length ? "Habilidades e cursos" : habilidades.length ? "Habilidades" : "Cursos"} que a vaga cita`,
        ok: true,
        detalhe: lista([...habilidades, ...cursos]),
        extra: true,
      });
    }
  }

  // o jeito de trabalhar: o que a vaga diz do dia a dia contra o que a pessoa contou (só um sinal: fora da nota)
  const jeito = cv ? compararJeito(vaga.dia_a_dia, cv.jeito) : null;
  if (jeito) {
    criterios.push({
      nome: "Jeito de trabalhar",
      ok: jeito.naoCombina.length === 0,
      detalhe: [
        jeito.combina.length ? `Gosta ou topa: ${lista(jeito.combina.map((x) => x.toLowerCase()))}` : null,
        jeito.naoCombina.length ? `Prefere evitar: ${lista(jeito.naoCombina.map((x) => x.toLowerCase()))}` : null,
      ]
        .filter(Boolean)
        .join(". "),
      extra: true,
      sinal: true,
    });
  }

  const conhecidos = criterios.filter((x) => x.ok !== null && !x.sinal);
  const atendidos = conhecidos.filter((x) => parteDe(x) >= 1).length;
  const emParte = conhecidos.filter(atendeEmParte).length;
  // o que a vaga pede e deu para conferir (os "+" vêm do candidato)
  const pedidos = conhecidos.filter((x) => !x.extra).length;
  // a função pesa PESO_DA_FUNCAO; os outros itens dividem o resto pela média (sem outros, só ela conta)
  const funcao = conhecidos.find((x) => x.funcao);
  const outros = conhecidos.filter((x) => !x.funcao);
  const pesos = outros.reduce((t, x) => t + (x.peso ?? 1), 0);
  const media = outros.length ? outros.reduce((t, x) => t + (x.peso ?? 1) * parteDe(x), 0) / pesos : null;
  const pesoDaFuncao = perfil === "entrada" ? PESO_DA_FUNCAO_ENTRADA : PESO_DA_FUNCAO;
  const conta = funcao
    ? media === null
      ? parteDe(funcao)
      : pesoDaFuncao * parteDe(funcao) + (1 - pesoDaFuncao) * media
    : media;
  // com poucos itens para conferir, a nota não chega a 100%; faltando algo que a vaga pede, não passa de 45%
  const faltam = conhecidos.filter((x) => x.obrigatorio && x.ok === false).map((x) => x.nome);
  const falta = faltam.length > 0;
  // na vaga de entrada, o verde é só de quem trabalhou na mesma função; área parecida, estudo ou curso vão até o
  // amarelo, e nada da função (só a habilidade escrita não basta) um pouco abaixo
  const tetoDaEntrada =
    perfil !== "entrada" || evidencia === null || evidencia >= 1
      ? 100
      : evidencia >= 0.5
        ? TETO_ENTRADA_PARECIDA
        : TETO_ENTRADA_SEM_FUNCAO;
  const maximo = Math.min(
    pedidos <= 2 ? 85 : pedidos === 3 ? 92 : 100,
    falta ? TETO_SEM_OBRIGATORIO : 100,
    tetoDaEntrada,
  );
  const semTeto = pedidos && conta !== null ? Math.round(100 * conta) : null;
  const nota = eliminado ? 0 : semTeto === null ? null : Math.min(maximo, semTeto);
  const teto = !eliminado && semTeto !== null && semTeto > maximo ? maximo : null;
  return {
    nota,
    eliminado,
    criterios,
    conferidos: conhecidos.length,
    atendidos,
    emParte,
    teto,
    bruta: eliminado ? 0 : semTeto,
    perfil,
    funcao: evidencia,
    primeiroEmprego: Boolean(cv) && !temHistorico(cv),
    faltam,
  };
}

// ---------------------------------------------------------------- dos dois lados

/** Os campos da vaga que a nota usa (vêm do obter_anuncio ou direto da tabela). */
export type CamposDaVaga = {
  titulo: string;
  descricao: string;
  escolaridade_minima: string | null;
  experiencia: string | null;
  cnh: string | null;
  cidade: string;
  bairro: string | null;
  jornada: string | null;
  horario_detalhe: unknown;
  /** o horário em texto ("Seg a sex, 8h às 17h"): só para o filtro de turno */
  horario?: string | null;
  /** a função da vaga na CBO (privado.funcoes_das_vagas), quando o servidor já pôs */
  cbo?: string | null;
  /** como é o dia a dia (migração 20270309120000), quando o servidor já pôs */
  dia_a_dia?: string[] | null;
  /** o regime e, no estágio, quem pode se candidatar (migração 20271120120000); sem eles, a vaga conta como antes */
  regime?: string | null;
  estagio?: unknown;
};

/** O que a vaga pede, para a nota (as perguntas vêm à parte: a resposta procurada é só da empresa). */
export function requisitosDaVaga(a: CamposDaVaga) {
  return {
    titulo: a.titulo,
    descricao: a.descricao,
    escolaridade_minima: a.escolaridade_minima,
    experiencia: a.experiencia,
    cnh: a.cnh,
    cidade: a.cidade,
    bairro: a.bairro,
    jornada: a.jornada,
    horario: horarioDoBanco(a.horario_detalhe),
    cbo: a.cbo ?? null,
    dia_a_dia: a.dia_a_dia ?? null,
    estagio: requisitoDaVaga(a),
  };
}

/**
 * O % de match de quem procura com a vaga: a mesma conta que a empresa vê, sem as
 * perguntas (a resposta que a empresa procura é só dela, e antes de curtir não há
 * resposta). Só quando dá para conferir onde a pessoa mora e mais alguma coisa que a vaga
 * pede: com a distância só (e os "+"), o número diria pouco. Na vaga de experiência que diz a função e
 * não pede tempo, quem está no primeiro emprego sem nada da função (estudo, curso ou habilidade) fica
 * sem %: o currículo não diz se a pessoa é da área. Na vaga de entrada, o primeiro emprego tem o %
 * (11/11/2026, claude/plano-pesos-da-aderencia.md). Se o título não diz a função ("Auxiliar", "Jovem
 * aprendiz"), só para quem procura o primeiro emprego: para quem já trabalhou ou tem uma profissão no
 * currículo, não dá para dizer que a vaga é da área dela (05/11/2026: dava 100% de "Auxiliar" a quem é
 * de TI). Sem o %, a linha do tempo usa a área do que a pessoa faz e procura.
 */
export function matchComAVaga(
  vaga: CamposDaVaga & { id?: string },
  pessoa: Omit<Candidato, "respostas">,
  agora: number,
) {
  const atividades = pessoa.atividades ?? (vaga.id ? pessoa.atividadesPorVaga?.get(vaga.id) : undefined) ?? null;
  const requisitos = requisitosDaVaga(vaga);
  const a = calcularAderencia({ ...requisitos, perguntas: [] }, { ...pessoa, atividades, respostas: {} }, agora);
  const daVaga = a.criterios.filter((k) => !k.extra && k.ok !== null).length;
  // no estágio, o estudo é a função: o % sai também para quem não estuda (com o motivo)
  const estagio = Boolean(requisitos.estagio);
  const comFuncao = estagio || dizAFuncao(vaga);
  const semFuncao = comFuncao && !a.criterios.some((k) => k.funcao && k.ok !== null);
  const tituloVago = !comFuncao && temHistorico(pessoa.curriculo);
  // o primeiro emprego sem nada da função, numa vaga de experiência que não pede tempo: sem % (como antes)
  const pedeTempo = Boolean(vaga.experiencia && MESES_PEDIDOS[vaga.experiencia]);
  const primeiroSemNada =
    !estagio && comFuncao && a.perfil === "experiencia" && !pedeTempo && !temHistorico(pessoa.curriculo) && !a.funcao;
  return a.nota !== null && daVaga >= 2 && !semFuncao && !tituloVago && !primeiroSemNada ? a : null;
}

/** O turno no texto da vaga, para as vagas sem horário montado (as mais antigas). */
const TURNO_NO_TEXTO: Record<Turno, RegExp> = {
  manha: /manha|matutin|\b(5|6|7|8)h/,
  tarde: /tarde|vespertin|\b(13|14)h/,
  noite: /noite|noturn|madrugada|\b(18|19|20|22)h/,
  fim_de_semana: /fim de semana|fins de semana|sabado|domingo/,
};

/**
 * A vaga é no turno? Vale o horário montado (turnos, dias, escala) e a jornada; sem
 * nada disso, o texto da vaga. A mesma regra está no banco (privado.vaga_no_turno),
 * para o aviso das buscas salvas.
 */
export function vagaNoTurno(v: CamposDaVaga, turno: Turno) {
  const periodos = periodosDaVaga(v.jornada, horarioDoBanco(v.horario_detalhe));
  if (periodos.length) return (periodos as string[]).includes(turno);
  return TURNO_NO_TEXTO[turno].test(simples(`${v.titulo} ${v.horario ?? ""} ${v.descricao}`));
}

/** A CNH que a pessoa tem cobre a que a vaga pede (D cobre C e B; AB é A e B)? Sem CNH, não. */
export function cnhCobre(tem: string | null | undefined, pede: string) {
  if (!tem) return false;
  const t = categorias(tem);
  return [...categorias(pede)].every((x) => t.has(x));
}

/** Os períodos em que a vaga pede que a pessoa possa trabalhar (o horário montado e a jornada), como no match. */
export function periodosPedidos(v: Pick<CamposDaVaga, "jornada" | "horario_detalhe">): string[] {
  return periodosDaVaga(v.jornada, horarioDoBanco(v.horario_detalhe));
}
