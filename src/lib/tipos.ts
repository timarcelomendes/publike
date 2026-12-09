import type { PapelNaConta } from "./equipe";
import type { Estudando } from "./estagio";
import type { Exigencia, GrupoAfirmativo } from "./exigencias";
import type { Database } from "./supabase/tipos-banco";

type Funcoes = Database["public"]["Functions"];
/** Uma linha do resultado de uma função do banco. */
type LinhaDe<F extends keyof Funcoes> = Funcoes[F]["Returns"] extends (infer L)[] ? L : never;

export type TipoAnuncio = "vaga" | "servico";
export type Regime =
  | "clt"
  | "aprendiz"
  | "estagio"
  | "trainee"
  | "temporario"
  | "intermitente"
  | "diaria"
  | "freelance"
  | "produtividade"
  | "autonomo"
  | "pj"
  | "outro";
export type Unidade = "hora" | "dia" | "semana" | "mes" | "servico" | "m2" | "visita";
export type TipoConta = "pessoa" | "comercio" | "empresa" | "agencia";
export type StatusAnuncio = "ativo" | "pausado" | "encerrado" | "expirado" | "em_analise" | "removido";
export type StatusCurtida = "pendente" | "match" | "dispensada";

/**
 * A vaga confidencial de empresa ou comércio (migração 20271230120000): para quem vê de fora, o banco devolve o
 * autor_id nulo, o nome "Empresa confidencial" e nada do logo ou do CNPJ. Sem o autor_id, nada leva ao perfil.
 */
type ComAutorOculto<T> = Omit<T, "autor_id"> & { autor_id: string | null };
export type AnuncioResumo = ComAutorOculto<LinhaDe<"buscar_anuncios">>;
/** autor_foto: o logo de quem publicou, lido à parte (perfis.foto) */
/** contato_direto: quem curte já vê o WhatsApp (lido à parte, como o logo) */
export type VagaDescobrir = ComAutorOculto<LinhaDe<"vagas_para_descobrir">> & {
  autor_foto?: string | null;
  contato_direto?: boolean;
};
export type AnuncioCompleto = ComAutorOculto<LinhaDe<"obter_anuncio">>;
export type MeuAnuncio = LinhaDe<"meus_anuncios">;
export type MeuServico = LinhaDe<"meus_servicos">;
export type AvaliacaoPublica = LinhaDe<"avaliacoes_publicas">;
export type AvaliacaoRecebida = LinhaDe<"minhas_avaliacoes_recebidas">;
export type MinhaAvaliacao = LinhaDe<"minha_avaliacao">;
export type ItemFilaAvaliacao = LinhaDe<"fila_avaliacoes">;
/**
 * aceita_em: quem publicou aceitou, mas a vaga pede currículo e a pessoa ainda não
 * mandou (o status continua "pendente"); o match sai quando o currículo chegar (a regra de antes de 12/12/2026).
 * interesse_em: a pessoa demonstrou interesse sem currículo numa vaga que pede currículo; ainda não é candidatura.
 */
export type Interessado = LinhaDe<"interessados"> & { aceita_em: string | null; interesse_em: string | null };
export type MinhaCurtida = ComAutorOculto<LinhaDe<"minhas_curtidas">> & {
  aceita_em: string | null;
  interesse_em: string | null;
};
export type Match = LinhaDe<"meus_matches">;
export type ItemModeracao = LinhaDe<"fila_moderacao">;

/** Uma experiência no currículo. Datas no formato "2024-03"; fim null = trabalho atual. */
/**
 * Uma experiência do currículo. As datas são opcionais: `inicio` vazio quando não se sabe o mês. `atual`
 * ("Trabalho aqui") vem nas novas; nas antigas, fim vazio quer dizer atual (`trabalhaAqui`, em lib/experiencia).
 */
export type Experiencia = {
  cargo: string;
  onde: string;
  /** a unidade ou o bairro da empresa ("Perimetral"), opcional */
  unidade?: string;
  inicio: string;
  fim: string | null;
  atual?: boolean;
  descricao: string;
  /**
   * a ocupação da CBO que a IA leu do cargo e do "o que você fazia" (claude/plano-match-pelo-contexto.md); o servidor
   * põe na hora de calcular o %, não fica no currículo
   */
  cbo?: string | null;
};
/** Um estudo a mais no currículo (além de "Até onde você estudou"): o nível e o curso. */
export type Estudo = { nivel: string; curso: string };
/** O currículo como as telas usam (experiências já tipadas). */
export type Curriculo = {
  escolaridade: string | null;
  curso: string | null;
  experiencias: Experiencia[];
  cursos: string[];
  cnh: string | null;
  disponibilidade: string[];
  arquivo: string | null;
  atualizado_em: string;
  /** o que a pessoa faz ("Auxiliar de cozinha") e as habilidades (aba Talentos) */
  titulo?: string | null;
  habilidades?: string[];
  /** outros estudos, além do mais alto: um técnico, outra faculdade, uma pós */
  estudos?: Estudo[];
  /** o que estuda agora (o estágio; migração 20271120120000), quando a página leu */
  estudando?: Estudando | null;
  /** o jeito de trabalhar ("publico:sim", "peso:nao"; migração 20270309120000), quando a página leu */
  jeito?: string[];
  /**
   * o resumo para as empresas (migração 20270901120000): o que a pessoa escreveu ou o da leitura do currículo, quando a
   * página leu (só para quem contrata)
   */
  resumo?: string | null;
};
/** Currículo de quem curtiu a vaga, com o link temporário do PDF. */
export type CurriculoDoInteressado = Curriculo & { perfil_id: string; link_pdf: string | null };

/** O mínimo que um card de anúncio precisa mostrar. */
export type DadosCard = Pick<
  AnuncioResumo,
  | "id"
  | "tipo"
  | "titulo"
  | "categoria"
  | "regime"
  | "pagamento_valor"
  | "pagamento_unidade"
  | "beneficios"
  | "cidade"
  | "bairro"
  | "criado_em"
  | "autor_id"
  | "autor_nome"
  | "autor_tipo"
  | "autor_verificado"
  | "minha_curtida"
  | "candidatura"
> & {
  distancia_km: number | null;
  /** a foto do perfil de quem publicou (o logo da empresa); sem ela, o cartão mostra as iniciais */
  autor_foto?: string | null;
  /** serviço: o que a pessoa faz (pedreiro, diarista...) */
  oficio?: string | null;
  /** serviço: a primeira foto de trabalho (caminho no Storage) */
  foto?: string | null;
  /** serviço: média e total das avaliações do profissional (a média só aparece com 3 ou mais) */
  autor_nota?: number | null;
  autor_avaliacoes?: number;
};

/** Anúncio na página de perfil: o serviço traz as fotos e onde atende (vitrine). */
export type AnuncioDoPerfil = DadosCard & {
  fotos: string[];
  atende: string[];
  pagamento_ate?: number | null;
  /** vaga de agência: para qual empresa é (ou confidencial) */
  contratante?: string | null;
  contratante_confidencial?: boolean;
};

export type Perfil = {
  id: string;
  nome: string;
  tipo: string;
  /** caminho no Storage: <id>/<data>.jpg */
  foto: string | null;
  cidade: string;
  bairro: string | null;
  sobre: string | null;
  servicos: string[];
  verificado: boolean;
  criado_em: string;
  /** conta suspensa ou banida até esta data */
  suspenso_ate?: string | null;
  /** só agências: 14 caracteres, sem pontuação */
  cnpj?: string | null;
};

export type MeuPerfil = Perfil & { whatsapp: string | null; email: string | null; receber_emails: boolean };

/** `nome` vem da conta Google, Facebook ou LinkedIn (quando houver) e só serve de sugestão no perfil. */
/**
 * Quem está logado. `id` é a conta pela qual a pessoa age: a dela ou, para quem é da equipe de uma
 * agência e escolheu agir por ela, a da agência. `pessoaId` é sempre a própria pessoa.
 */
export type Usuario = {
  id: string;
  pessoaId: string;
  papel: PapelNaConta;
  email: string | null;
  telefone: string | null;
  nome: string | null;
  /** a equipe do Publike vendo o painel como o dono, só olhando (migração 20270919120000) */
  olhando?: boolean;
};

/** Resposta padrão das ações (server actions). */
export type Resultado =
  | { ok: true; mensagem?: string }
  | {
      ok: false;
      erro: string;
      ir?: string;
      /** a regra do processo da conta que travou (migração 20270315120000): quem administra pode pular */
      regra?: "entrevista" | "proposta" | "teste" | "cliente" | null;
      /** a conta pede o motivo ao tirar alguém do processo */
      precisaMotivo?: boolean;
    };

/** Estado dos formulários com useActionState. */
export type EstadoForm = {
  ok: boolean;
  mensagem?: string;
  erro?: string;
  erros?: Record<string, string>;
  /** o salvar não chegou ao servidor (site publicado de novo com a página aberta, ou sem internet) */
  semSalvar?: boolean;
  /** o site foi publicado de novo enquanto a pessoa preenchia (a ação antiga não existe mais): recarregar resolve */
  versaoNova?: boolean;
  /**
   * A conta já tem no ar uma vaga com o mesmo título na mesma cidade, publicada há pouco (27/11/2026: a Omni
   * Hospitalar publicou "Auxiliar Logístico" duas vezes, com o texto reescrito). Nada foi publicado: a pessoa confirma
   * ("Publicar mesmo assim", `mesmo_assim=1`) ou vai à que está no ar.
   */
  parecido?: { id: string; titulo: string; criado_em: string };
  /**
   * Quem publica vaga sem CNPJ confirma antes o CPF (migração 20271029120000): nada foi publicado; o formulário mostra
   * o pedido do CPF e, conferido, publica de novo.
   */
  conferirCpf?: boolean;
  /** com o pedido do CPF: o CNPJ no perfil dispensa o CPF (sempre, desde 02/12/2026: migração 20271122120000) */
  cnpjDispensaCpf?: boolean;
  /**
   * A vaga tem um trecho que a lei não deixa (sexo, idade, aparência...: exigencias.ts, 02/12/2026): nada foi gravado.
   * O formulário abre a escolha: tirar o trecho, a vaga afirmativa ou a natureza da atividade, com o aceite.
   * `grupo`: o da vaga afirmativa que os trechos sugerem. `soTirar`: quem grava é a equipe, que não declara pela empresa.
   */
  exigencias?: { achados: Exigencia[]; grupo: GrupoAfirmativo | null; soTirar?: boolean };
};
