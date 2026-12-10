// O painel tem três modos, um para cada jeito de usar o Publike:
//   Contratar ... vagas, candidatos e entrevistas (comércio, empresa, agência)
//   Trabalhar ... vagas curtidas, currículo e entrevistas (quem procura trabalho)
//   Serviços .... pedidos, vitrine e avaliações (quem presta serviço)
// Cada conta abre no modo dela; quem faz mais de uma coisa troca no topo do menu. A
// escolha fica num cookie (a página Hoje e o menu leem do servidor).

import type { Intencao } from "./intencao";

export type ModoPainel = "contratar" | "trabalhar" | "servicos";

export const COOKIE_MODO = "publike_modo_painel";

export const MODOS: { valor: ModoPainel; nome: string; ajuda: string }[] = [
  { valor: "contratar", nome: "Contratar", ajuda: "Vagas, candidatos e entrevistas" },
  { valor: "trabalhar", nome: "Trabalhar", ajuda: "Vagas que você curtiu, currículo e entrevistas" },
  { valor: "servicos", nome: "Serviços", ajuda: "Pedidos, vitrine e avaliações" },
];

export function lerModo(valor: string | null | undefined): ModoPainel | null {
  return MODOS.some((m) => m.valor === valor) ? (valor as ModoPainel) : null;
}

/** Os modos numa ordem só (a do menu e a do perfil), sem repetir e sem valor estranho. */
export function lerModos(valores: readonly (string | null | undefined)[] | null | undefined): ModoPainel[] {
  const lista = new Set(valores ?? []);
  return MODOS.map((m) => m.valor).filter((m) => lista.has(m));
}

/**
 * O que a conta pode marcar em "O que você quer fazer no Publike?": procurar trabalho é só de
 * pessoa (comércio, empresa e agência contratam e podem oferecer serviços).
 */
export function modosDoTipo(tipoConta: string | null | undefined): ModoPainel[] {
  return tipoConta && tipoConta !== "pessoa" ? ["servicos", "contratar"] : ["trabalhar", "servicos", "contratar"];
}

/**
 * O que a pessoa faz, numa linha, pelo que marcou: "Product Manager · procura trabalho · presta
 * serviços". `titulo`: o do currículo (só com "Procurar trabalho").
 */
export function textoDoQueFaz(modos: readonly ModoPainel[], titulo?: string | null) {
  const partes = [
    modos.includes("trabalhar") && (titulo ? `${titulo} · procura trabalho` : "procura trabalho"),
    modos.includes("servicos") && "presta serviços",
    modos.includes("contratar") && "contrata",
  ].filter((t): t is string => Boolean(t));
  const texto = partes.join(" · ");
  return texto.charAt(0).toLocaleUpperCase("pt-BR") + texto.slice(1);
}

/** O modo de quem ainda não escolheu: pelo tipo de conta e pelo que disse que quer fazer. */
export function modoPadrao(tipoConta: string | null | undefined, intencao: Intencao | null): ModoPainel {
  if ((tipoConta && tipoConta !== "pessoa") || intencao === "contratar_pessoa") return "contratar";
  if (intencao === "oferecer_servico") return "servicos";
  return "trabalhar";
}

/**
 * As páginas das Mensagens, um lugar só para falar com as pessoas: as conversas (a aba padrão), os
 * matches e as conexões. Acendem as Mensagens na barra de baixo, no topo e no menu do painel.
 */
export const PAGINAS_DE_MENSAGENS = ["/painel/conversas", "/painel/matches", "/painel/conexoes"];

/** Contadores que aparecem nas seções do menu (os do caminho da vaga só no modo Contratar). */
export type Contadores = {
  responder: number;
  pedidos: number;
  /** as mensagens novas e os pedidos de conexão para responder (as Mensagens juntam os dois) */
  mensagens: number;
  /** quem viu o perfil desde a última vez que a conta abriu "Quem viu seu perfil" */
  visitas?: number;
  clientes?: number;
  /** agência: os pedidos de vaga novos dos clientes (migração 20270307120000) */
  pedidosClientes?: number;
  vagasNoAr?: number;
  prontos?: number;
  entrevistas?: number;
  contratados?: number;
};

export type Secao = {
  href: string;
  nome: string;
  /** a ferramenta nova: "Novo" ao lado do nome, até sair */
  /** o dia do lançamento ("AAAA-MM-DD"): o selo "Novo" fica 21 dias (src/lib/novidade.ts) */
  novo?: string;
  icone:
    | "hoje"
    | "caixa"
    | "talentos"
    | "candidatos"
    | "vagas"
    | "conversas"
    | "curtidas"
    | "avisos"
    | "curriculo"
    | "pedidos"
    | "vitrine"
    | "avaliacoes"
    | "clientes"
    | "equipe"
    | "conexoes"
    | "finalistas"
    | "contratados"
    | "links"
    | "entrevistas"
    | "visitas"
    | "testes"
    | "copiloto"
    | "video"
    | "etapas"
    | "numeros"
    | "automacoes"
    | "salarios"
    | "configuracoes"
    | "assinatura"
    | "planos"
    | "mutirao"
    | "convites"
    | "mapa"
    | "ferramentas";
  contador?: keyof Contadores;
  /** como o número aparece: "pilula" (pede ação, em ink), "pronto" (para o cliente, em terra) ou texto discreto */
  jeito?: "pilula" | "pronto" | "texto";
  /** o número do passo no caminho da vaga */
  passo?: number;
  /** o texto ao lado do número ("no ar") */
  sufixo?: string;
  /**
   * recurso pago (Triagem com IA e Teste Prático): a pílula que segue a conta ("15 dias grátis", "faltam N dias";
   * `true`, o texto de sempre; sem ela, nada)
   */
  cortesia?: boolean | string;
};

/**
 * Um grupo de seções no menu (sem nome: o primeiro, com Hoje; no celular, a linha de cima). Os com nome (Atrair,
 * Selecionar, Números, Conta) ficam embaixo, no computador, e no "Mais" do celular. `caminho`: os passos numerados.
 */
export type GrupoMenu = {
  nome: string | null;
  caminho?: boolean;
  /** o grupo do fim (Conta): em cinza, mais discreto */
  discreto?: boolean;
  secoes: Secao[];
  /** com mais de uma atividade: o nome dela em cima do primeiro grupo dela ("Contratar") */
  atividade?: string;
};

/** As Mensagens (as conversas, os matches e as conexões), com as mensagens novas e os pedidos de conexão. */
const MENSAGENS: Secao = { href: "/painel/conversas", nome: "Mensagens", icone: "conversas", contador: "mensagens" };

export const SECOES: Record<ModoPainel, Secao[]> = {
  contratar: [
    { href: "/painel", nome: "Hoje", icone: "hoje" },
    { href: "/painel/caixa", nome: "Candidatos", icone: "caixa", contador: "responder" },
    { href: "/painel/anuncios?tipo=vaga", nome: "Vagas", icone: "vagas" },
    { href: "/talentos", nome: "Talentos", icone: "talentos" },
    MENSAGENS,
    { href: "/painel/visitas", nome: "Quem viu seu perfil", icone: "visitas", contador: "visitas" },
  ],
  trabalhar: [
    { href: "/painel", nome: "Hoje", icone: "hoje" },
    { href: "/painel/curtidas?tipo=vaga", nome: "Candidaturas", icone: "curtidas" },
    MENSAGENS,
    // quem procura trabalho também se conecta (gente e empresas perto): à vista, fora das Mensagens
    { href: "/painel/conexoes", nome: "Conexões", icone: "conexoes" },
    { href: "/painel/visitas", nome: "Quem viu seu perfil", icone: "visitas", contador: "visitas" },
    { href: "/painel/seguindo", nome: "Avisos e seguindo", icone: "avisos" },
    { href: "/perfil/curriculo", nome: "Currículo", icone: "curriculo" },
  ],
  servicos: [
    { href: "/painel", nome: "Hoje", icone: "hoje" },
    { href: "/painel/anuncios?tipo=servico", nome: "Pedidos", icone: "pedidos", contador: "pedidos" },
    { href: "/painel/servicos", nome: "Vitrine", icone: "vitrine" },
    { href: "/painel/avaliacoes", nome: "Avaliações", icone: "avaliacoes" },
    MENSAGENS,
    { href: "/painel/visitas", nome: "Quem viu seu perfil", icone: "visitas", contador: "visitas" },
  ],
};

/** Agência de emprego tem mais duas seções em Contratar: os clientes, logo depois das vagas, e a equipe. */
const CLIENTES: Secao = { href: "/painel/clientes", nome: "Clientes", icone: "clientes" };
const EQUIPE: Secao = { href: "/painel/equipe", nome: "Equipe", icone: "equipe" };

/** As seções do modo para esta conta (a agência ganha "Clientes" e "Equipe"). */
export function secoesDoModo(modo: ModoPainel, tipoConta: string | null | undefined): Secao[] {
  const secoes = SECOES[modo];
  if (modo !== "contratar" || tipoConta !== "agencia") return secoes;
  const depoisDe = secoes.findIndex((s) => s.icone === "vagas") + 1;
  return [...secoes.slice(0, depoisDe), CLIENTES, ...secoes.slice(depoisDe), EQUIPE];
}

/**
 * Os grupos do menu. Em Contratar, o caminho da vaga, sempre na mesma ordem: a agência tem
 * Clientes e Para o cliente; comércio e empresa, Entrevistas. Os outros modos, um grupo só.
 */
/**
 * O painel de quem contrata (10/12/2026, claude/plano-painel-simples-e-completo.md; migração 20280103120000): o
 * simples (Candidatos, Vagas e Mensagens, a tela de entrada é Candidatos) ou o completo (etapas, quadro, entrevistas,
 * resultados e as ferramentas). Cada pessoa escolhe a sua; os dois mexem nos mesmos candidatos.
 */
export type VisaoDoPainel = "simples" | "completo";

/** O dia em que o painel simples chegou: o "Novo" ao lado da troca fica 21 dias (src/lib/novidade.ts). */
export const NOVO_PAINEL_SIMPLES = "2026-12-10";

/** As páginas que o painel simples tem (as outras, abertas por um link, continuam as do completo). */
export const PAGINAS_DO_SIMPLES = ["/painel/caixa", "/painel/anuncios", ...PAGINAS_DE_MENSAGENS];

/** O menu do painel simples: Candidatos, Vagas e Mensagens (o "Publicar vaga" fica no alto, como no completo). */
export function gruposDoSimples(): GrupoMenu[] {
  return [
    {
      nome: null,
      secoes: [
        { href: "/painel/caixa", nome: "Candidatos", icone: "caixa", contador: "responder", jeito: "pilula" },
        {
          href: "/painel/anuncios?tipo=vaga",
          nome: "Vagas",
          icone: "vagas",
          contador: "vagasNoAr",
          jeito: "texto",
          sufixo: "no ar",
        },
        { ...MENSAGENS, jeito: "pilula" },
      ],
    },
  ];
}

/** O que muda o menu de uma conta além do tipo: se a conta já tem o Copiloto (recurso pago). */
export type ExtrasDoMenu = {
  /** o painel simples (só em Contratar): Candidatos, Vagas e Mensagens */
  simples?: boolean;
  copiloto?: boolean;
  /** as pílulas dos recursos pagos pelo estado da conta (`marcaDoRecurso`); sem elas, a de sempre */
  /** `video` undefined: o banco ainda sem a Entrevista em vídeo (fica fora do menu) */
  /** `automacoes` undefined: o banco ainda sem as Automações personalizadas (migração 20270114120000) */
  pilulas?: { copiloto: string | null; testes: string | null; video?: string | null; automacoes?: string | null };
};

export function gruposDoModo(
  modo: ModoPainel,
  tipoConta: string | null | undefined,
  extras: ExtrasDoMenu = {},
): GrupoMenu[] {
  if (modo !== "contratar") return [{ nome: null, secoes: SECOES[modo] }];
  if (extras.simples) return gruposDoSimples();
  const agencia = tipoConta === "agencia";
  const caminho: Secao[] = agencia
    ? [
        { href: "/painel/clientes", nome: "Clientes", icone: "clientes", contador: "clientes", jeito: "texto" },
        { href: "/painel/pedidos", nome: "Pedidos", icone: "pedidos", contador: "pedidosClientes", jeito: "pilula" },
        {
          href: "/painel/anuncios?tipo=vaga",
          nome: "Vagas",
          icone: "vagas",
          contador: "vagasNoAr",
          jeito: "texto",
          sufixo: "no ar",
        },
        { href: "/painel/caixa", nome: "Candidatos", icone: "caixa", contador: "responder", jeito: "pilula" },
        {
          href: "/painel/finalistas",
          nome: "Para o cliente",
          icone: "finalistas",
          contador: "prontos",
          jeito: "pronto",
        },
        {
          href: "/painel/contratados",
          nome: "Contratados",
          icone: "contratados",
          contador: "contratados",
          jeito: "texto",
        },
      ]
    : [
        {
          href: "/painel/anuncios?tipo=vaga",
          nome: "Vagas",
          icone: "vagas",
          contador: "vagasNoAr",
          jeito: "texto",
          sufixo: "no ar",
        },
        // Entrevista e Contratados são etapas de Candidatos (parte 2 do claude/plano-painel-simples.md)
        { href: "/painel/caixa", nome: "Candidatos", icone: "caixa", contador: "responder", jeito: "pilula" },
      ];
  // o menu só navega (29/10/2026, claude/plano-painel-simples.md): sem os números de passo. Desde 10/12/2026
  // (claude/plano-painel-simples-e-completo.md; Marcelo: "não tem boa aderência e não é intuitivo"): os principais e
  // "Ferramentas", a página com as ferramentas pelo objetivo (Atrair, Selecionar, Números e Conta), que até ali ficavam
  // todas no menu (até 20 itens). Equipe, Configurações, Planos e Assinatura também ficam no menu da conta (o avatar)
  return [
    {
      nome: null,
      secoes: [
        { href: "/painel", nome: "Hoje", icone: "hoje" },
        ...caminho,
        { ...MENSAGENS, jeito: "pilula" },
        // na empresa, Talentos fica nos principais; na agência, o caminho já é longo e ele fica em Ferramentas
        ...(agencia ? [] : [TALENTOS]),
        FERRAMENTAS,
      ],
    },
  ];
}

const TALENTOS: Secao = { href: "/talentos", nome: "Talentos", icone: "talentos" };

/** A página das ferramentas de quem contrata, no fim dos principais do menu do completo. */
const FERRAMENTAS: Secao = { href: "/painel/ferramentas", nome: "Ferramentas", icone: "ferramentas" };

/** O que cada ferramenta faz, numa linha (a página Ferramentas). */
export const DESCRICAO_DAS_FERRAMENTAS: Record<string, string> = {
  "/talentos": "Quem procura trabalho perto, para convidar",
  "/painel/links": "A página com todas as suas vagas, para divulgar",
  "/painel/convites": "Convida sozinho quem combina com a vaga",
  "/painel/mapa-de-talentos": "Quantas pessoas moram perto de cada vaga",
  "/painel/visitas": "Quem viu o perfil da sua empresa",
  "/painel/copiloto": "A IA lê os currículos e diz quem combina com a vaga",
  "/painel/testes": "Um teste rápido antes da entrevista",
  "/painel/video": "O candidato grava as respostas; você assiste quando puder",
  "/painel/mutiroes": "Um dia de entrevistas, com várias pessoas",
  "/painel/automacoes": "Mensagens e etapas que andam sozinhas",
  "/painel/numeros": "Quantos se candidataram, foram chamados e contratados",
  "/painel/salarios": "Quanto se paga em cada função na sua cidade",
  "/painel/equipe": "Quem da sua equipe usa a conta",
  "/painel/configuracoes": "O seu processo e o padrão das vagas novas",
  "/painel/planos": "O que cada plano inclui",
  "/painel/assinatura": "A sua assinatura e as faturas",
};

/**
 * As ferramentas de quem contrata, pelo que a empresa quer fazer (11/11/2026; desde 10/12/2026, na página Ferramentas
 * e não mais no menu): Atrair, Selecionar, Números e, por último, Conta.
 */
export function ferramentasDeContratar(tipoConta: string | null | undefined, extras: ExtrasDoMenu = {}): GrupoMenu[] {
  const agencia = tipoConta === "agencia";
  const talentos = TALENTOS;
  return [
    {
      // chamar gente: a vaga divulgada, o convite a quem combina, quantos moram perto e quem viu a empresa
      nome: "Atrair",
      secoes: [
        ...(agencia ? [talentos] : []),
        { href: "/painel/links", nome: "Página de vagas", icone: "links" },
        // o convite automático (migração 20270418120000): o aviso de quem combina é grátis; o convite sozinho, nos planos
        { href: "/painel/convites", nome: "Convite automático", icone: "convites" },
        // o mapa de talentos (migração 20270419120000): quantas pessoas moram perto de cada vaga
        { href: "/painel/mapa-de-talentos", nome: "Mapa de talentos", icone: "mapa" },
        { href: "/painel/visitas", nome: "Quem viu seu perfil", icone: "visitas", contador: "visitas", jeito: "pilula" },
      ],
    },
    {
      // escolher quem contratar: os recursos pagos (com os dias grátis à vista), o mutirão e as regras
      nome: "Selecionar",
      secoes: [
        // sempre no menu: sem o recurso, a página mostra a oferta dos 15 dias grátis (a linha some quando já tem)
        {
          href: "/painel/copiloto",
          nome: "Triagem com IA",
          icone: "copiloto",
          cortesia: extras.pilulas ? (extras.pilulas.copiloto ?? false) : !extras.copiloto,
        },
        {
          href: "/painel/testes",
          nome: "Teste Prático",
          icone: "testes",
          cortesia: extras.pilulas ? (extras.pilulas.testes ?? false) : true,
        },
        ...(extras.pilulas && extras.pilulas.video !== undefined
          ? [{ href: "/painel/video", nome: "Entrevista em vídeo", icone: "video" as const, cortesia: extras.pilulas.video ?? false }]
          : []),
        // o mutirão de contratação (migração 20270417120000): nos planos, o primeiro é grátis
        { href: "/painel/mutiroes", nome: "Mutirão", icone: "mutirao", novo: "2026-11-18" },
        // as Automações personalizadas (migração 20270114120000): as prontas, de graça, ficam em cada vaga
        ...(extras.pilulas && extras.pilulas.automacoes !== undefined
          ? [
              {
                href: "/painel/automacoes",
                nome: "Automações",
                icone: "automacoes" as const,
                cortesia: extras.pilulas.automacoes ?? false,
              },
            ]
          : []),
      ],
    },
    {
      // os números da empresa (o funil, os tempos e a origem; migração 20270109120000) e os do mercado
      nome: "Números",
      secoes: [
        { href: "/painel/numeros", nome: "Resultados", icone: "numeros" },
        // a consulta de salários (migração 20270218120000): as consultas grátis e a assinatura
        { href: "/painel/salarios", nome: "Salários", icone: "salarios" },
      ],
    },
    {
      // o que é da conta, no fim e mais discreto: a equipe (também no alto, na agência), o processo e o padrão das
      // vagas (claude/plano-etapas-obrigatorias-e-configuracoes.md), os planos (10/11/2026) e a assinatura
      nome: "Conta",
      discreto: true,
      secoes: [
        EQUIPE,
        { href: "/painel/configuracoes", nome: "Configurações", icone: "configuracoes" },
        { href: "/painel/planos", nome: "Planos", icone: "planos" },
        { href: "/painel/assinatura", nome: "Assinatura", icone: "assinatura" },
      ],
    },
  ];
}

/** O resto do painel, no fim do menu (o que não é do modo aberto). Os matches ficam nas Mensagens. */
export const OUTRAS: Record<ModoPainel, { href: string; nome: string }[]> = {
  // "O que você curtiu" e "Seguindo" ficam no menu da conta (o avatar, no alto)
  // a lista de candidatos e planilha fica no botão Lista, em Candidatos (11/11/2026)
  contratar: [],
  trabalhar: [
    { href: "/painel/curtidas?tipo=servico", nome: "Serviços que você pediu" },
    { href: "/painel/anuncios", nome: "Meus anúncios" },
  ],
  servicos: [],
};

/**
 * O modo de uma página que só existe num modo (candidatos é de quem contrata; currículo,
 * de quem procura). Abrir uma delas por um link (e-mail, aviso) troca o menu para lá.
 * Hoje, conversas e matches valem para todos: null.
 */
export function modoDaRota(caminho: string, tipo: string | null): ModoPainel | null {
  if (
    caminho.startsWith("/painel/candidatos") ||
    caminho.startsWith("/painel/caixa") ||
    caminho.startsWith("/painel/clientes") ||
    caminho.startsWith("/painel/equipe") ||
    caminho.startsWith("/painel/finalistas") ||
    caminho.startsWith("/painel/contratados") ||
    caminho.startsWith("/painel/links") ||
    caminho.startsWith("/painel/testes") ||
    caminho.startsWith("/painel/copiloto") ||
    caminho.startsWith("/painel/video") ||
    caminho.startsWith("/painel/automacoes") ||
    caminho.startsWith("/painel/etapas") ||
    caminho.startsWith("/painel/configuracoes") ||
    caminho.startsWith("/painel/numeros") ||
    caminho.startsWith("/painel/salarios") ||
    caminho.startsWith("/painel/assinatura") ||
    caminho.startsWith("/painel/planos") ||
    caminho.startsWith("/painel/assinar") ||
    caminho.startsWith("/painel/faturas")
  )
    return "contratar";
  if (caminho.startsWith("/painel/servicos") || caminho.startsWith("/painel/avaliacoes")) return "servicos";
  if (caminho.startsWith("/painel/anuncios"))
    return tipo === "servico" ? "servicos" : tipo === "vaga" ? "contratar" : null;
  if (caminho.startsWith("/painel/curtidas") || caminho.startsWith("/painel/seguindo"))
    return tipo === "servico" ? null : "trabalhar";
  return null;
}

/** O que vale para todas as atividades: fica no alto do menu, uma vez só, quando a conta faz mais de uma. */
const COMUNS = ["/painel", "/painel/conversas", "/painel/visitas"];

/**
 * Os grupos do menu para as atividades da conta (a principal primeiro), sem troca de modo: com uma
 * atividade, o menu dela, como sempre; com mais, o comum no alto (Hoje, Mensagens, Quem viu seu
 * perfil) e o grupo de cada atividade com o nome dela em cima ("Contratar", "Trabalhar", "Serviços").
 */
export function gruposDaConta(
  atividades: ModoPainel[],
  tipoConta: string | null | undefined,
  extras: ExtrasDoMenu = {},
): GrupoMenu[] {
  if (atividades.length <= 1) return gruposDoModo(atividades[0] ?? "trabalhar", tipoConta, extras);
  const todas = atividades.flatMap((m) => gruposDoModo(m, tipoConta, extras).flatMap((g) => g.secoes));
  const comuns = COMUNS.map((href) => todas.find((s) => s.href === href)).filter((s): s is Secao => Boolean(s));
  const grupos: GrupoMenu[] = [{ nome: null, secoes: comuns }];
  for (const m of atividades) {
    const nome = MODOS.find((x) => x.valor === m)?.nome ?? m;
    let primeiro = true;
    for (const g of gruposDoModo(m, tipoConta, extras)) {
      const secoes = g.secoes.filter((s) => !COMUNS.includes(s.href));
      if (!secoes.length) continue;
      grupos.push({ ...g, atividade: primeiro ? nome : undefined, secoes });
      primeiro = false;
    }
  }
  return grupos;
}

/** O "Mais" do menu: o resto do painel das atividades da conta, sem repetir o que já está nos grupos. */
export function outrasDaConta(atividades: ModoPainel[], grupos: GrupoMenu[]): { href: string; nome: string }[] {
  const nosGrupos = new Set(grupos.flatMap((g) => g.secoes.map((s) => s.href)));
  const vistas = new Set<string>();
  // a lista com o filtro de cliente fica só para a agência; nas outras contas, Candidatos já tem tudo
  const agencia = nosGrupos.has("/painel/clientes");
  return atividades
    .flatMap((m) => OUTRAS[m])
    .filter((o) => agencia || o.href !== "/painel/candidatos")
    .filter((o) => !nosGrupos.has(o.href) && !vistas.has(o.href) && vistas.add(o.href));
}

/** As páginas das ferramentas de quem contrata: abertas, acendem "Ferramentas" no menu do completo. */
const PAGINAS_DAS_FERRAMENTAS = [
  "/talentos",
  "/painel/links",
  "/painel/convites",
  "/painel/mapa-de-talentos",
  "/painel/visitas",
  "/painel/copiloto",
  "/painel/testes",
  "/painel/video",
  "/painel/mutiroes",
  "/painel/automacoes",
  "/painel/numeros",
  "/painel/salarios",
  "/painel/equipe",
  "/painel/configuracoes",
  "/painel/planos",
  "/painel/assinatura",
  "/painel/assinar",
  "/painel/faturas",
  "/painel/etapas",
];

/** A seção aberta no menu (a mais específica que bate com o endereço). */
export function secaoAtiva(
  grupos: GrupoMenu[],
  outras: { href: string; nome: string }[],
  caminho: string,
  tipo: string | null,
): string | null {
  const achada = secaoQueBate(grupos, outras, caminho, tipo);
  if (achada) return achada;
  // uma ferramenta fora do menu (desde 10/12/2026, na página Ferramentas): acende "Ferramentas"
  const ferramentas = grupos.some((g) => g.secoes.some((s) => s.href === FERRAMENTAS.href));
  return ferramentas && PAGINAS_DAS_FERRAMENTAS.some((p) => caminho === p || caminho.startsWith(`${p}/`))
    ? FERRAMENTAS.href
    : null;
}

function secaoQueBate(
  grupos: GrupoMenu[],
  outras: { href: string; nome: string }[],
  caminho: string,
  tipo: string | null,
): string | null {
  if (caminho === "/painel" || caminho === "/painel/") return "/painel";
  const secoes = [...grupos.flatMap((g) => g.secoes), ...outras];
  // as Mensagens juntam as conversas, os matches e as conexões
  if (PAGINAS_DE_MENSAGENS.some((p) => caminho.startsWith(p))) {
    // com as Conexões no menu (quem procura trabalho), a página delas acende as Conexões
    const conexoes = caminho.startsWith("/painel/conexoes") && secoes.find((s) => s.href === "/painel/conexoes");
    if (conexoes) return conexoes.href;
    return secoes.find((s) => s.href === MENSAGENS.href)?.href ?? null;
  }
  // assinar e as faturas são da Assinatura
  if (caminho.startsWith("/painel/assinar") || caminho.startsWith("/painel/faturas")) {
    return secoes.find((s) => s.href === "/painel/assinatura")?.href ?? null;
  }
  // a lista de candidatos e planilha (fora do menu desde 11/11/2026) é parte de Candidatos: o botão Lista, lá
  if (caminho.startsWith("/painel/candidatos") && !secoes.some((s) => s.href.startsWith("/painel/candidatos"))) {
    return secoes.find((s) => s.href === "/painel/caixa")?.href ?? null;
  }
  // a página de um anúncio (quem curtiu, quadro, editar) fica na lista de anúncios do modo
  if (caminho.startsWith("/painel/anuncio/")) {
    return secoes.find((s) => s.href.startsWith("/painel/anuncios"))?.href ?? null;
  }
  let melhor: string | null = null;
  for (const s of secoes) {
    const [base, busca] = s.href.split("?");
    if (!caminho.startsWith(base) || base === "/painel") continue;
    const tipoDaSecao = busca ? new URLSearchParams(busca).get("tipo") : null;
    if (tipoDaSecao && tipo && tipoDaSecao !== tipo) continue;
    if (!melhor || base.length > melhor.split("?")[0].length) melhor = s.href;
  }
  return melhor;
}
