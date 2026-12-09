// Currículo que se destaca (09/12/2026; Marcelo: "deixar claro aos candidatos que as empresas não buscam apenas pessoas,
// escolhem bons candidatos", "não ser mais um, mas ser o profissional para aquela vaga", "não deixa nada escapar, é pra
// ser o melhor do Brasil"). Uma regra só, dita igual em todo lugar: a empresa escolhe pelo currículo, e quem mostra que
// já fez o trabalho aparece primeiro. O que mais separa um currículo dos outros é o "o que você fazia" de cada trabalho:
// é o que a IA compara com o que a vaga pede (o % de combina e os "Prontos para assumir"). Em produção (09/12/2026), 38%
// das experiências tinham menos de 60 letras nele, 20% nada; e 32% das candidaturas de 30 dias saíram com um trabalho
// assim. Sem banco e sem a IA: serve ao formulário, à vaga, ao painel e à home.

import type { Aderencia } from "./aderencia";
import type { Curriculo } from "./tipos";

/** A partir de quantas letras o "o que você fazia" conta o trabalho (a mesma régua da medição do currículo otimizado). */
export const MIN_O_QUE_FAZIA = 60;

/** A regra, em uma frase (a mesma na vaga, no currículo, na home e no WhatsApp). */
export const REGRA_DO_CURRICULO = "A empresa escolhe pelo currículo: quem mostra que já fez o trabalho aparece primeiro.";

export type ForcaDoQueFazia = "vazio" | "curto" | "bom";

/** Vazio, curto (menos de 60 letras, como "Caixa") ou bom. */
export function forcaDoQueFazia(texto: string | null | undefined): ForcaDoQueFazia {
  const t = (texto ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "vazio";
  return t.length < MIN_O_QUE_FAZIA ? "curto" : "bom";
}

/** Os trabalhos com o cargo escrito e sem o "o que você fazia" que conta o trabalho (vazio ou curto). */
export function trabalhosParaContar<E extends { cargo: string; descricao: string }>(experiencias: E[]) {
  return experiencias.filter((e) => e.cargo.trim() && forcaDoQueFazia(e.descricao) !== "bom");
}

/**
 * A dica dos trabalhos para contar: "Conte o que você fazia como Operadora de caixa: é o que a empresa compara com a
 * vaga." (um) ou "em 2 trabalhos" (mais). null: nenhum.
 */
export function dicaDoQueFazia(c: Pick<Curriculo, "experiencias"> | null) {
  const faltam = trabalhosParaContar(c?.experiencias ?? []);
  if (!faltam.length) return null;
  return faltam.length === 1
    ? `Conte o que você fazia como ${faltam[0].cargo.trim()}: é o que a empresa compara com a vaga.`
    : `Conte o que você fazia em ${faltam.length} trabalhos: é o que a empresa compara com a vaga.`;
}

// ------------------------------------------------------------------ Ideias do que você fazia

/** Minúsculas e sem acento, para achar a função no cargo. */
function chave(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/**
 * O que quem faz cada trabalho costuma fazer, em frases curtas para tocar e pôr no texto. As funções mais comuns nos
 * currículos e nas vagas da Grande Goiânia (09/12/2026). A primeira que bate no cargo vale: as mais específicas vêm
 * antes ("Fiscal de caixa" antes de "caixa", "farmácia" antes de "atendente").
 */
const IDEIAS: { funcao: RegExp; ideias: string[] }[] = [
  {
    funcao: /fiscal de (caixa|loja|frente|prevencao)/,
    ideias: [
      "Liberação de cancelamentos, trocas e descontos",
      "Sangria e conferência dos caixas",
      "Abertura e fechamento da frente de caixa",
      "Escala e intervalo dos operadores",
      "Atendimento a reclamações de clientes",
      "Prevenção de perdas e conferência de preços",
    ],
  },
  {
    funcao: /farmac|drogari/,
    ideias: [
      "Atendimento no balcão",
      "Separação de receitas",
      "Organização das gôndolas e controle de validade",
      "Caixa: dinheiro, PIX e cartão",
      "Recebimento e conferência de mercadoria",
      "Cadastro de clientes e convênios",
    ],
  },
  {
    funcao: /\bcaixa\b/,
    ideias: [
      "Abertura e fechamento do caixa",
      "Troco, PIX e cartão",
      "Sangria e conferência do caixa",
      "Atendimento na fila",
      "Trocas e devoluções",
      "Conferência de preços",
      "Cadastro de clientes no sistema",
      "Empacotar as compras",
    ],
  },
  {
    funcao: /telemarket|teleatend|call ?center|\bsac\b|cobranca/,
    ideias: [
      "Atendimento por telefone",
      "Vendas por telefone",
      "Cobrança e negociação de dívidas",
      "Registro dos atendimentos no sistema",
      "Metas de atendimento e de vendas",
      "Atendimento por WhatsApp e chat",
    ],
  },
  {
    funcao: /departamento pessoal|\bdp\b|recursos humanos|\brh\b/,
    ideias: [
      "Folha de pagamento",
      "Admissão e demissão",
      "Ponto, férias e afastamentos",
      "eSocial",
      "Benefícios: vale-transporte e vale-alimentação",
      "Recrutamento e entrevistas",
    ],
  },
  {
    funcao: /contab|financeir|faturament|fiscal/,
    ideias: [
      "Lançamentos contábeis",
      "Conciliação bancária",
      "Contas a pagar e a receber",
      "Emissão de notas fiscais",
      "Apuração de impostos",
      "Relatórios no Excel",
    ],
  },
  {
    funcao: /vend|consultor|promot|representante comercial/,
    ideias: [
      "Atendimento e venda na loja",
      "Metas de vendas do mês",
      "Abertura de crediário e cadastro",
      "Pós-venda pelo WhatsApp",
      "Organização da vitrine e da loja",
      "Conferência e reposição do estoque",
      "Venda pelas redes sociais",
      "Fechamento do caixa",
    ],
  },
  {
    funcao: /garcon|garcom|garconete|barman|bartend|cumim/,
    ideias: [
      "Atendimento às mesas",
      "Anotar e levar os pedidos",
      "Montagem do salão",
      "Fechamento da conta",
      "Preparo de bebidas e drinques",
      "Limpeza e organização do salão",
    ],
  },
  {
    funcao: /pizzai/,
    ideias: [
      "Massa e montagem das pizzas",
      "Forno a lenha e forno elétrico",
      "Pedidos do delivery",
      "Preparo dos recheios",
      "Higiene e organização da bancada",
    ],
  },
  {
    funcao: /chapeir|lanchonete|hamburg/,
    ideias: [
      "Chapa e montagem de lanches",
      "Fritura de porções",
      "Pedidos do balcão e do delivery",
      "Pré-preparo dos ingredientes",
      "Limpeza da chapa e da cozinha",
    ],
  },
  {
    funcao: /salgad|confeit|padeir|panific|doceir/,
    ideias: [
      "Massas e pães",
      "Salgados assados e fritos",
      "Bolos, tortas e doces",
      "Controle do forno",
      "Produção diária por encomenda",
      "Higiene e manipulação de alimentos",
    ],
  },
  {
    funcao: /cozinheir|\bchef\b|churrasqu/,
    ideias: [
      "Preparo do almoço e da janta",
      "Cardápio do dia",
      "Refeições para muitas pessoas por dia",
      "Controle do estoque da cozinha",
      "Porcionamento e montagem dos pratos",
      "Higiene e manipulação de alimentos",
    ],
  },
  {
    funcao: /cozinha|copeir|merendeir/,
    ideias: [
      "Pré-preparo: cortar e higienizar",
      "Ajuda no preparo das refeições",
      "Montagem dos pratos",
      "Fritura e chapa",
      "Limpeza da cozinha e da louça",
      "Organização da câmara fria e do estoque",
      "Higiene e manipulação de alimentos",
    ],
  },
  {
    funcao: /acougu/,
    ideias: [
      "Corte e desossa",
      "Moagem e embalagem",
      "Atendimento no balcão",
      "Organização do balcão refrigerado",
      "Limpeza do açougue",
    ],
  },
  {
    funcao: /repositor|reposicao/,
    ideias: [
      "Reposição das gôndolas",
      "Precificação e etiquetas",
      "Controle de validade",
      "Abastecimento pelo estoque",
      "Organização do setor",
      "Atendimento ao cliente no corredor",
    ],
  },
  {
    funcao: /empacot/,
    ideias: [
      "Empacotar as compras",
      "Ajudar o cliente a levar as compras",
      "Organização das sacolas e dos carrinhos",
      "Apoio ao caixa",
    ],
  },
  {
    funcao: /empilhad/,
    ideias: [
      "Operação de empilhadeira",
      "Carga e descarga de caminhões",
      "Armazenagem nas prateleiras altas",
      "Organização do armazém",
      "Checklist da máquina",
    ],
  },
  {
    funcao: /estoqu|almoxarif/,
    ideias: [
      "Recebimento e conferência de mercadoria",
      "Entrada de notas no sistema",
      "Separação de pedidos",
      "Inventário",
      "Controle de validade",
      "Organização das prateleiras",
      "Uso de paleteira",
    ],
  },
  {
    funcao: /logistic|conferent|separador|expedi|carga e descarga|ajudante de carga/,
    ideias: [
      "Separação de pedidos",
      "Conferência de carga e descarga",
      "Expedição e romaneio",
      "Coletor de dados",
      "Organização do galpão",
      "Uso de paleteira",
    ],
  },
  {
    funcao: /producao|operador de maquina|linha de montagem/,
    ideias: [
      "Operação de máquina",
      "Montagem e embalagem",
      "Controle de qualidade das peças",
      "Abastecimento da linha",
      "Separação e contagem",
      "Meta por turno",
      "Uso de EPI",
      "Limpeza do setor",
    ],
  },
  {
    funcao: /administrativ|escritorio|secretari/,
    ideias: [
      "Lançamento de notas no sistema",
      "Contas a pagar e a receber",
      "Planilhas no Excel",
      "Emissão de boletos e notas fiscais",
      "Arquivo e conferência de documentos",
      "Atendimento por telefone e e-mail",
      "Controle da agenda",
    ],
  },
  {
    funcao: /recepc|telefonist/,
    ideias: [
      "Recepção de clientes e pacientes",
      "Agendamentos",
      "Atendimento por telefone e WhatsApp",
      "Cadastro no sistema",
      "Recebimento de pagamentos",
      "Controle de entrada e saída",
    ],
  },
  {
    funcao: /protese/,
    ideias: [
      "Gesso e modelos",
      "Montagem de dentes",
      "Acabamento e polimento de próteses",
      "Prótese total e parcial (PPR)",
      "Organização e limpeza do laboratório",
    ],
  },
  {
    funcao: /saude bucal|dentari|dental|odontolog/,
    ideias: [
      "Instrumentação para o dentista",
      "Esterilização dos materiais",
      "Agenda e recepção dos pacientes",
      "Organização do consultório",
      "Revelação de raio-X",
    ],
  },
  {
    funcao: /enfermag|enfermeir/,
    ideias: [
      "Sinais vitais",
      "Medicação e curativos",
      "Acompanhamento dos pacientes",
      "Registro no prontuário",
      "Coleta de exames",
      "Plantão 12x36",
    ],
  },
  {
    funcao: /cuidador|acompanhante de idoso/,
    ideias: [
      "Cuidados com idoso: banho, alimentação e remédios",
      "Acompanhamento em consultas",
      "Companhia e atividades do dia",
      "Ajuda para andar e se deitar",
      "Organização da casa do idoso",
    ],
  },
  {
    funcao: /\bbaba\b|babysit|auxiliar de creche|recreador/,
    ideias: [
      "Cuidar de crianças",
      "Rotina de banho, alimentação e sono",
      "Brincadeiras e atividades",
      "Levar e buscar na escola",
    ],
  },
  {
    funcao: /servicos gerais|auxiliar de servicos|limpeza|zelador|faxin|diarist|domestic|camareir|higieniz/,
    ideias: [
      "Limpeza de salas, banheiros e áreas comuns",
      "Uso dos produtos de limpeza certos",
      "Limpeza pesada e de vidros",
      "Reposição de papel e sabonete",
      "Copa e café",
      "Lavar, passar e organizar",
      "Coleta do lixo",
    ],
  },
  {
    funcao: /porteir|vigilant|\bvigia\b|controlador de acesso|seguranca patrimonial|agente de seguranca/,
    ideias: [
      "Controle de entrada e saída",
      "Rondas",
      "Recebimento de encomendas",
      "Monitoramento das câmeras",
      "Atendimento aos visitantes",
    ],
  },
  {
    funcao: /entregad|motoboy|motociclist|delivery/,
    ideias: [
      "Entregas de delivery",
      "Rotas pelo aplicativo",
      "Recebimento na entrega",
      "Cuidado com a mercadoria",
      "Moto própria",
    ],
  },
  {
    funcao: /motorist|carreteir|caminhon/,
    ideias: [
      "Entregas na cidade",
      "Viagens",
      "Carga e descarga",
      "Checklist do veículo",
      "Rotas com GPS",
      "Transporte de passageiros",
    ],
  },
  {
    funcao: /frentist/,
    ideias: [
      "Abastecimento",
      "Troca de óleo",
      "Calibragem dos pneus",
      "Caixa: dinheiro, PIX e cartão",
      "Venda de produtos da loja",
    ],
  },
  {
    funcao: /eletricist/,
    ideias: [
      "Instalação elétrica residencial",
      "Quadro de distribuição",
      "Manutenção elétrica",
      "Leitura de projeto",
      "NR-10",
    ],
  },
  {
    funcao: /pintor/,
    ideias: ["Pintura de paredes e tetos", "Massa corrida e lixa", "Textura e grafiato", "Pintura de portões e grades"],
  },
  {
    funcao: /pedreir|azulejist|gesseir/,
    ideias: [
      "Assentamento de tijolo, piso e azulejo",
      "Reboco e contrapiso",
      "Leitura de projeto",
      "Acabamento",
      "Gesso e drywall",
    ],
  },
  {
    funcao: /servente|ajudante de obra|ajudante geral|ajudante de pedreiro/,
    ideias: [
      "Massa e concreto",
      "Carregar e organizar o material",
      "Ajuda ao pedreiro",
      "Limpeza da obra",
      "Montagem de andaime",
    ],
  },
  {
    funcao: /mecanic/,
    ideias: [
      "Manutenção preventiva e corretiva",
      "Troca de óleo e filtros",
      "Freio e suspensão",
      "Diagnóstico com scanner",
      "Motor e câmbio",
    ],
  },
  {
    funcao: /costur/,
    ideias: [
      "Máquina reta, overloque e galoneira",
      "Produção por peça",
      "Ajustes e consertos",
      "Corte do tecido",
      "Acabamento",
    ],
  },
  {
    funcao: /manicur|cabeleir|esteticist|barbeir|maquiad|designer de sobrancelha/,
    ideias: [
      "Corte, escova e coloração",
      "Unhas: mão, pé e gel",
      "Agenda e atendimento dos clientes",
      "Higiene e esterilização dos materiais",
      "Venda de produtos",
    ],
  },
  {
    funcao: /suporte|tecnico de informatica|informatica|\bti\b|help ?desk/,
    ideias: [
      "Atendimento a chamados",
      "Formatação e instalação de programas",
      "Redes e impressoras",
      "Suporte remoto",
      "Manutenção de computadores",
    ],
  },
  {
    funcao: /professor|educador|monitor|pedagog|instrutor/,
    ideias: [
      "Planejamento das aulas",
      "Turmas e alunos",
      "Correção de atividades e provas",
      "Reunião com os pais",
      "Atividades e projetos",
    ],
  },
  {
    funcao: /gerente|supervisor|lider|encarregad|coordenador/,
    ideias: [
      "Liderança da equipe",
      "Escala e folgas",
      "Metas e resultados",
      "Abertura e fechamento da loja",
      "Pedidos e controle do estoque",
      "Treinamento dos novos funcionários",
    ],
  },
  {
    funcao: /atendent|balconist/,
    ideias: [
      "Atendimento no balcão",
      "Pedidos e caixa",
      "Atendimento por telefone e WhatsApp",
      "Reposição e organização",
      "Limpeza do local",
      "Entrega dos pedidos",
    ],
  },
  {
    funcao: /aprendiz|estagi/,
    ideias: [
      "Apoio no administrativo",
      "Atendimento aos clientes",
      "Arquivo e organização de documentos",
      "Planilhas no Excel",
      "Cadastro no sistema",
    ],
  },
];

/** As ideias do que fazia para o cargo (as mais comuns da função); sem função conhecida, nenhuma. */
export function ideiasDoQueFazia(cargo: string): string[] {
  const c = chave(cargo);
  if (c.trim().length < 3) return [];
  return IDEIAS.find((x) => x.funcao.test(c))?.ideias ?? [];
}

/** A ideia já está no texto (sem acento, sem maiúscula). */
export function jaTemAIdeia(texto: string, ideia: string) {
  return chave(texto).includes(chave(ideia));
}

/**
 * O texto com a ideia no fim: "Abertura e fechamento do caixa" e, depois, ", troco, PIX e cartão" (a primeira letra
 * minúscula, menos nas siglas). Passando do máximo, o texto fica como estava.
 */
export function porAIdeia(texto: string, ideia: string, max = 300) {
  const t = texto.replace(/\s+$/, "");
  if (!t) return ideia.slice(0, max);
  const sigla = /^[A-Z]{2}/.test(ideia) || /^[A-Z]-?\d/.test(ideia);
  const resto = sigla ? ideia : ideia.charAt(0).toLowerCase() + ideia.slice(1);
  const novo = `${t}${/[.,;:!?]$/.test(t) ? " " : ", "}${resto}`;
  return novo.length > max ? texto : novo;
}

// ------------------------------------------------------------------ A vaga

/** O que o currículo mostra da função da vaga, para quem procura. */
export type ComoAEmpresaVe = "forte" | "parte" | "fraco";

/**
 * forte: o currículo mostra que já fez esse trabalho; parte: área parecida, estudo ou curso; fraco: nada da função.
 * null: a vaga não diz a função, é de estágio (o estudo faz o papel da função), sem currículo ou o primeiro emprego na
 * vaga de entrada (que aceita quem está começando).
 */
export function comoAEmpresaVe(
  a: Pick<Aderencia, "funcao" | "perfil" | "primeiroEmprego" | "criterios"> | null | undefined,
): ComoAEmpresaVe | null {
  if (!a || a.funcao === null) return null;
  if (a.criterios.some((k) => k.funcao && k.nome.startsWith("Estágio:"))) return null;
  if (a.primeiroEmprego && a.perfil === "entrada") return null;
  return a.funcao >= 0.99 ? "forte" : a.funcao >= 0.5 ? "parte" : "fraco";
}
