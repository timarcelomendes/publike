"use client";

import { ITENS_DO_JEITO } from "@/lib/jeito-de-trabalhar";
import { OPCOES_CONTATO_POR } from "@/lib/processo";
import { ArrowLeft, ArrowRight, Briefcase, CalendarClock, Check, Wrench, X } from "lucide-react";
import Link from "@/components/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { protegerAcao, recarregarParaVersaoNova } from "@/lib/acao-segura";
import { guardarRascunho } from "@/lib/rascunho-anuncio";
import { salvarAnuncio } from "@/lib/acoes/anuncios";
import { buscarEnderecoDoPonto } from "@/lib/acoes/cep";
import { registrarPassoPublicar } from "@/lib/acoes/funil-publicar";
import type { RascunhoAnuncio } from "@/lib/acoes/ia";
import { perfilDaVaga } from "@/lib/aderencia";
import { BAIRROS } from "@/lib/bairros";
import type { Candidatura } from "@/lib/candidatura";
import { categoriaSugerida } from "@/lib/categoria-sugerida";
import { temLugar, type ClienteParaVaga } from "@/lib/clientes";
import type { EmpresaAchada, FuncaoDoRamo } from "@/lib/acoes/empresas-receita";
import { EmpresaDaReceita } from "./anuncio/empresa-da-receita";
import { categoriaDoRamo } from "@/lib/categoria-do-ramo";
import {
  BENEFICIOS,
  categoria as nomeCategoria,
  CATEGORIAS,
  CIDADES,
  CNHS,
  ESCOLARIDADES,
  EXPERIENCIAS,
  JORNADAS,
  MODELOS,
  PCDS,
  REGIMES,
  REGIMES_COM_CURRICULO,
  UNIDADES,
  type Cidade,
} from "@/lib/constantes";
import type { EstadoForm, Regime, TipoAnuncio } from "@/lib/tipos";
import { PedidoDoCpfNaVaga } from "./anuncio/pedido-do-cpf-na-vaga";
import { lerNumeroBR } from "@/lib/numero";
import { faltaNoPasso, PASSOS_PUBLICAR, primeiroPassoComErro, TOTAL_PASSOS, passoDoCampo } from "@/lib/passos-publicar";
import { formatarValor } from "@/lib/formato";
import type { FuncaoParaForm } from "@/lib/funcao-cbo";
import {
  ganhosDoBanco,
  lerHorario,
  textoDoHorario,
  type GanhoExtra,
  type HorarioDetalhe,
  type Pergunta,
} from "@/lib/vaga-extra";
import { CandidaturaDaVaga } from "./anuncio/candidatura-da-vaga";
import { CargoNaCarteira } from "./anuncio/cargo-na-carteira";
import { EmpresaDaVaga } from "./anuncio/empresa-da-vaga";
import { AvisoDaSaida, rotuloSalvando, useSaidaDoSalvar, vagaGravada } from "./anuncio/saida-do-salvar";
import { SalarioDoMercado } from "./anuncio/salario-do-mercado";
import { BeneficiosExtras, EditorPerguntas, GanhosExtras, MontarHorario } from "./anuncio/extras-da-vaga";
import { MelhorarTexto } from "./anuncio/melhorar-texto";
import { PerguntaDoCurriculo } from "./anuncio/pergunta-do-curriculo";
import {
  CamposDaDeclaracao,
  DeclaracaoNaVaga,
  declaracaoInicial,
  EscolhaDasExigencias,
  tirarOTrecho,
  TituloNeutro,
  type PedidoDasExigencias,
} from "./anuncio/exigencias-da-vaga";
import type { Exigencia } from "@/lib/exigencias";
import { QuemPodeEstagiar } from "./anuncio/quem-pode-estagiar";
import type { RequisitoEstagio } from "@/lib/estagio";
import { LocalComCep } from "./mapa/local-com-cep";
import { trocarBairro } from "./mapa/seletor-local";
import { OutrosCargos } from "./outros-cargos";
import { AvisoAoSair, useFormularioMudou } from "./ui/aviso-ao-sair";
import { Aviso, Selo } from "./ui/basicos";
import { Botao, BotaoLink } from "./ui/botao";
import { Campo, classesEntrada, ligarCampo, MensagemErro, Seletor } from "./ui/campo";
import { ResumoErros } from "./ui/resumo-erros";
import { jeitosDeEntrar } from "@/lib/login-social";

/** Os tipos de contratação que aparecem primeiro (os outros ficam em "Outros tipos"). */
const REGIMES_PRINCIPAIS: Regime[] = ["clt", "diaria", "freelance", "temporario", "estagio", "aprendiz"];

/** Depois do match, como os candidatos falam com quem publicou a vaga. */
const CONTATO_POR = OPCOES_CONTATO_POR;

export type ValoresAnuncio = {
  id?: string;
  tipo: TipoAnuncio;
  titulo: string;
  descricao: string;
  categoria: string;
  regime: string | null;
  pagamento_valor: number | null;
  pagamento_unidade: string | null;
  beneficios: string | null;
  horario: string | null;
  vagas: number;
  /** vaga: quem curtir é convidado a preencher o currículo, e você vê o currículo de cada um */
  pede_curriculo?: boolean;
  /** o padrão da conta (Configurações): "sempre" ou "nunca" não mudam com o tipo de contratação */
  curriculo_padrao?: "regime" | "sempre" | "nunca";
  /** quem curtir já recebe o contato (match na hora) */
  contato_direto?: boolean;
  /** depois do match: o chat e o WhatsApp ("ambos", o padrão) ou só o chat do Publike */
  contato_por?: "ambos" | "chat";
  /**
   * vaga: como recebe os candidatos, pelo Publike (o padrão) ou no site da empresa, com o link da vaga lá
   * (claude/plano-candidatura-no-site-da-empresa.md)
   */
  candidatura?: Candidatura;
  link_candidatura?: string | null;
  /** vaga: precisa de alguém para começar logo (a etiqueta e o filtro "Começa já") */
  comeca_ja?: boolean;
  /** vaga sempre aberta: o banco de reserva da função que se repete (migração 20271017120000) */
  sempre_aberta?: boolean;
  /** em quantos dias a vaga sai do ar sozinha; null: sem prazo (fica até ser encerrada) */
  prazo_dias?: number | null;
  /** vaga de agência: a empresa que contrata (vazio quando é confidencial) */
  contratante?: string | null;
  contratante_confidencial?: boolean;
  /** vaga de agência: o cliente (Clientes, no painel) */
  cliente_id?: string | null;
  /** vaga: fim da faixa salarial, comissão, benefícios marcados, requisitos, jornada, modelo e PCD */
  pagamento_ate?: number | null;
  /** "Mais comissão" de antes; os ganhos a mais (abaixo) tomaram o lugar */
  comissao?: boolean;
  /** comissão, bônus, gorjeta... junto do valor */
  ganhos_extras?: GanhoExtra[];
  beneficios_lista?: string[];
  /** vaga: como é o dia a dia (o jeito de trabalhar, migração 20270309120000) */
  dia_a_dia?: string[];
  escolaridade_minima?: string | null;
  /** vaga de estágio: quem pode se candidatar (migração 20271120120000; estagio.ts) */
  estagio?: RequisitoEstagio | null;
  experiencia?: string | null;
  cnh?: string | null;
  jornada?: string | null;
  modelo?: string | null;
  pcd?: string | null;
  /**
   * vaga: a vaga afirmativa (o grupo) e a natureza da atividade (o motivo), declaradas com o aceite (exigencias.ts;
   * migração 20271121120000). Só ao editar: a vaga nova e a parecida declaram de novo
   */
  afirmativa?: string | null;
  natureza_da_atividade?: string | null;
  /** vaga: perguntas para o candidato, benefícios a mais e horário montado (vaga-extra.ts) */
  perguntas?: Pergunta[];
  beneficios_extras?: string[];
  horario_detalhe?: HorarioDetalhe | null;
  /** vaga: o cargo na carteira (a ocupação da CBO): a faixa de salário do mercado vem por ele */
  funcao?: FuncaoParaForm | null;
  cidade: string;
  bairro: string;
  /** comércio, empresa e agência: o endereço que aparece na vaga */
  cep?: string | null;
  endereco?: string | null;
  lat: number | null;
  lng: number | null;
  /** valor a combinar (rascunho e modelos) */
  combinar?: boolean;
};

/** O nome de cada campo no resumo do que falta, perto do botão. */
const NOMES_CAMPOS: Record<string, string> = {
  titulo: "Título",
  contratante: "Empresa da vaga",
  cliente_id: "Empresa da vaga",
  regime: "Tipo de contratação",
  pagamento_valor: "Valor",
  pagamento_ate: "Valor “Até”",
  pagamento_unidade: "Valor “Por”",
  ganhos_extras: "Ganhos a mais",
  horario: "Horário",
  cidade: "Cidade",
  bairro: "Bairro",
  cep: "CEP",
  endereco: "Endereço",
  lat: "Lugar no mapa",
  lng: "Lugar no mapa",
  categoria: "Categoria",
  descricao: "Descrição",
  jornada: "Jornada",
  modelo: "Modelo de trabalho",
  beneficios_lista: "Benefícios",
  beneficios_extras: "Benefícios",
  beneficios: "Benefícios",
  vagas: "Quantas pessoas",
  escolaridade_minima: "Escolaridade",
  estagio: "Quem pode se candidatar ao estágio",
  experiencia: "Experiência",
  cnh: "CNH",
  pcd: "Pessoas com deficiência",
  perguntas: "Perguntas para o candidato",
  prazo_dias: "Prazo",
};

const ESTADO_INICIAL: EstadoForm = { ok: false };

/** Opção em forma de pílula (rádio ou caixa de marcar), como o tipo de contratação. */
/** As opções de prazo da vaga, em dias (e ainda "outro" e "sem prazo"). */
const PRAZOS = [15, 30, 60, 90];

const classesPilula =
  "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-pill border border-line bg-surface-300 px-3.5 text-label transition-colors has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus";

function emTexto(valor: number | null | undefined) {
  return valor != null ? String(valor).replace(".", ",") : "";
}

function Secao({ numero, titulo, children, id }: { numero: number; titulo: string; children: ReactNode; id?: string }) {
  return (
    <section
      id={id}
      className="flex scroll-mt-24 flex-col gap-5 rounded-lg border border-line bg-surface-200 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-3 text-h3">
        <span className="flex size-8 items-center justify-center rounded-pill bg-surface-300 text-label">{numero}</span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

export function FormAnuncio({
  inicial,
  acaoSalvar = salvarAnuncio,
  equipe = false,
  ia = false,
  agencia = false,
  contatoAgencia = null,
  clientes = null,
  enderecoPublico = false,
  emNomeDe = null,
  semConta = false,
  aposConferir,
  previa = null,
  extras,
  jaMudou = false,
  passos = false,
  passoInicial = 1,
  atalhos = null,
  aoMudarPasso,
  titulo = null,
  avisos = null,
  palco,
  aoSalvar,
}: {
  /** O servidor gravou a vaga (antes de a página dela abrir): o /publicar apaga o rascunho guardado. */
  aoSalvar?: (destino: string) => void;
  inicial: ValoresAnuncio;
  /** Ação que salva (padrão: publicar ou editar o próprio anúncio). */
  acaoSalvar?: (anterior: EstadoForm, formData: FormData) => Promise<EstadoForm>;
  /** Correção feita pela moderação no anúncio de outra pessoa. */
  equipe?: boolean;
  /** Mostra o botão "Melhorar texto com IA". */
  ia?: boolean;
  /** Quem publica é agência de emprego / RH: a vaga diz para qual empresa é. */
  agencia?: boolean;
  /** Agência publicando: o WhatsApp e o e-mail da conta, que o candidato recebe no match. */
  contatoAgencia?: { whatsapp: string | null; email: string | null } | null;
  /** Agência: os clientes para escolher (null: só o nome escrito à mão, como na moderação). */
  clientes?: ClienteParaVaga[] | null;
  /** Comércio, empresa e agência: o endereço aparece na vaga (pessoa física: só a região). */
  /** true: comércio, empresa e agência; "talvez": quem ainda não entrou (o endereço fica opcional) */
  enderecoPublico?: boolean | "talvez";
  /** Admin publicando em nome de uma conta: o nome dela. */
  emNomeDe?: string | null;
  /** Quem ainda não entrou: o botão confere e segue para entrar (a vaga sai depois). */
  semConta?: boolean;
  /** Sem conta: o formulário passou na conferência (com o que foi enviado). */
  aposConferir?: (dados: FormData) => void;
  /** Como a vaga aparece na busca, logo antes do botão. */
  previa?: ReactNode;
  /** Campos escondidos a mais (o convite da empresa, que vira o aceite ao publicar). */
  extras?: Record<string, string>;
  /** Veio preenchido pelo que a pessoa fez antes (a arte da vaga lida pela IA): sair pergunta mesmo sem mexer. */
  jaMudou?: boolean;
  /** Publicar em passos (o /publicar): um passo por vez, com o Continuar e o resumo no fim. */
  passos?: boolean;
  /** Em passos: onde começa (5, Conferir, quando a vaga veio pronta: convite, parecida, foto). */
  passoInicial?: number;
  /** Em passos: os atalhos do passo 1 (modelos, foto, texto). */
  atalhos?: ReactNode;
  /** Em passos: a cada troca de passo (para guardar o rascunho com o passo). */
  aoMudarPasso?: (passo: number) => void;
  /** Em passos: o título da página, no alto, na linha dos passos. */
  titulo?: string | null;
  /** Em passos: os avisos no alto da coluna do formulário (rascunho, convite, erro). */
  avisos?: ReactNode;
  /**
   * Em passos, no computador: ao lado do formulário, no meio da tela (a prévia com o que falta). Recebe o
   * passo mais longe já aberto e o "levar ao campo".
   */
  palco?: (p: { maxPasso: number; irAoCampo: (campo: string) => void }) => ReactNode;
}) {
  const editando = Boolean(inicial.id);
  // depois de tocar em salvar: se a tela não sair do "Salvando…", diz que deu certo e abre a vaga (saida-do-salvar.tsx)
  const { saida, comecar: comecarSalvar, seguir, parar: pararDemora } = useSaidaDoSalvar();
  const aoSalvarAgora = useRef(aoSalvar);
  useEffect(() => {
    aoSalvarAgora.current = aoSalvar;
  });
  // a falha sem chegar ao servidor (site publicado de novo com a página aberta) vira aviso na tela
  const acaoProtegida = useMemo(
    () =>
      protegerAcao(acaoSalvar, "vaga", (destino) => {
        if (vagaGravada(destino)) aoSalvarAgora.current?.(destino);
        seguir(destino);
      }),
    [acaoSalvar, seguir],
  );
  const [estado, acao, enviando] = useActionState(acaoProtegida, ESTADO_INICIAL);
  // voltou com erro (ou sem chegar ao servidor): a demora não conta mais
  useEffect(() => {
    if (!enviando) pararDemora();
  }, [enviando, pararDemora]);
  // anúncio novo é sempre vaga; serviço tem cadastro próprio ("Meus serviços")
  const tipo: TipoAnuncio = editando ? inicial.tipo : "vaga";
  const [combinar, setCombinar] = useState(inicial.combinar ?? (editando ? inicial.pagamento_valor == null : false));
  // em passos: o passo aberto, o mais longe já aberto (dá para voltar a ele pelo topo) e o que falta nele
  const [passo, setPasso] = useState(passos ? Math.min(Math.max(passoInicial, 1), TOTAL_PASSOS) : 0);
  const [maxPasso, setMaxPasso] = useState(passos ? passoInicial : TOTAL_PASSOS);
  const [errosLocais, setErrosLocais] = useState<Record<string, string>>({});
  const [resumo, setResumo] = useState<{ nome: string; texto: string; passo: number }[]>([]);
  // o que falta para publicar, à mostra no passo 5 (20/11/2026: a vaga preparada pelo WhatsApp abria no passo 5 sem o
  // tipo de contratação e o bairro, e o Publicar voltava a pessoa para o passo 1; agora dá para completar ali mesmo)
  const [faltasDoResumo, setFaltasDoResumo] = useState<Record<string, string>>({});
  const [bairroDoResumo, setBairroDoResumo] = useState("");
  const topo = useRef<HTMLDivElement>(null);
  const [unidade, setUnidade] = useState(inicial.pagamento_unidade ?? (inicial.tipo === "vaga" ? "mes" : "servico"));
  const [descricao, setDescricao] = useState(inicial.descricao);
  // o título e a categoria, para sugerir a área quando fica em "Outros" (categoria-sugerida.ts)
  const [tituloAtual, setTituloAtual] = useState(inicial.titulo);
  // a experiência que a vaga pede: com "Não informar", a dica diz se a nota trata a vaga como de entrada
  const [experiencia, setExperiencia] = useState(inicial.experiencia ?? "");
  // o cargo na carteira (CBO): sugerido pelo título ou escolhido; a faixa do mercado (passo 2) usa
  const [funcao, setFuncao] = useState<FuncaoParaForm | null>(inicial.funcao ?? null);
  const [categoriaAtual, setCategoriaAtual] = useState(inicial.categoria);
  const [cidade, setCidade] = useState(inicial.cidade);
  // o prazo da vaga: uma das opções, outro número de dias ou sem prazo
  const prazoInicial = inicial.prazo_dias === undefined ? 30 : inicial.prazo_dias;
  const [prazo, setPrazo] = useState<string>(
    prazoInicial === null ? "sem" : PRAZOS.includes(prazoInicial) ? String(prazoInicial) : "outro",
  );
  const [pedeCurriculo, setPedeCurriculo] = useState(inicial.pede_curriculo ?? false);
  // o tipo de contratação marcado: no estágio, "Quem pode se candidatar" toma o lugar da escolaridade mínima
  const [regimeAtual, setRegimeAtual] = useState(inicial.regime ?? "");
  // como recebe os candidatos: no site da empresa, some o que é da candidatura pelo Publike (currículo, perguntas,
  // contato direto, conversa depois do match)
  const [candidatura, setCandidatura] = useState<Candidatura>(inicial.candidatura === "site" ? "site" : "publike");
  // Em vaga nova, CLT, estágio e temporário já marcam "pedir currículo" (até a pessoa mexer na caixa)
  const [mexeuNoCurriculo, setMexeuNoCurriculo] = useState(
    editando || (inicial.curriculo_padrao !== undefined && inicial.curriculo_padrao !== "regime"),
  );
  // a pergunta do currículo antes de publicar (02/12/2026; Marcelo: "onde o pedir currículo não foi marcado, perguntar
  // o anunciante da vaga, antes de salvar"): uma vez, na vaga nova sem o pedido. Quem desmarcou a caixa, ou tem "nunca
  // pedir" nas Configurações, já decidiu
  const [perguntaDoCurriculo, setPerguntaDoCurriculo] = useState(false);
  const [desmarcouCurriculo, setDesmarcouCurriculo] = useState(false);
  const respondeuCurriculo = useRef(false);
  const [confidencial, setConfidencial] = useState(inicial.contratante_confidencial ?? false);
  // o lugar da vaga: escolher um cliente traz o dele (e monta o "Onde é" de novo)
  const [lugar, setLugar] = useState({
    bairro: inicial.bairro,
    cep: inicial.cep ?? null,
    endereco: inicial.endereco ?? null,
    lat: inicial.lat,
    lng: inicial.lng,
  });
  const [chaveLugar, setChaveLugar] = useState(0);
  const [lugarDoCliente, setLugarDoCliente] = useState<string | null>(null);
  const [beneficiosMarcados, setBeneficiosMarcados] = useState<string[]>(inicial.beneficios_lista ?? []);
  // tipos de contratação: os mais comuns à mostra, os outros atrás de "Outros tipos"
  const [todosRegimes, setTodosRegimes] = useState(
    Boolean(inicial.regime && !REGIMES_PRINCIPAIS.includes(inicial.regime as Regime)),
  );
  const formulario = useRef<HTMLFormElement>(null);
  // sair com a vaga mexida e não salva pergunta antes (o salvar leva para outra página)
  const mudouDesdeQueAbriu = useFormularioMudou(formulario);
  // os números do publicar (sem saber quem): cada passo conta uma vez por página aberta
  const passosContados = useRef(new Set<number>());
  useEffect(() => {
    if (!passos || !passo || passosContados.current.has(passo)) return;
    passosContados.current.add(passo);
    registrarPassoPublicar(passo).catch(() => {});
  }, [passos, passo]);
  // vaga nova que não chegou ao servidor: o preenchido fica no aparelho e volta ao recarregar
  // (o /publicar traz o rascunho de volta)
  useEffect(() => {
    if (!estado.semSalvar || editando || equipe || !formulario.current) return;
    guardarRascunho(formulario.current, undefined, passo || undefined);
    // o site foi atualizado: recarrega sozinho, e o /publicar traz de volta o que estava escrito
    if (estado.versaoNova) recarregarParaVersaoNova();
    // só quando chega a falha
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, editando, equipe]);
  const erros = { ...(estado.erros ?? {}), ...errosLocais };
  const vaga = tipo === "vaga";
  const noSite = vaga && candidatura === "site";
  // o trecho que a lei não deixa (exigencias-da-vaga.tsx): a vaga afirmativa e a natureza da atividade, declaradas por
  // quem publica (a equipe e o admin em nome da conta só tiram o trecho), e a escolha que o servidor pede
  const podeDeclarar = vaga && !equipe && !emNomeDe;
  const [declaracaoGravada] = useState(() => declaracaoInicial(inicial));
  const [declaracao, setDeclaracao] = useState(() => declaracaoInicial(inicial));
  const pedidoDasExigencias = estado.exigencias ?? null;
  const [exigenciasFechadas, setExigenciasFechadas] = useState<PedidoDasExigencias | null>(null);
  // aberta pelo "Mudar" da declaração (sem trecho)
  const [declaracaoAberta, setDeclaracaoAberta] = useState(false);
  const exigenciasAbertas =
    declaracaoAberta || (pedidoDasExigencias !== null && pedidoDasExigencias !== exigenciasFechadas);
  // a sugestão do título neutro ("Vendedora" → "Vendedor(a)"), até quem publica fechar
  const [semTituloNeutro, setSemTituloNeutro] = useState(false);
  // o pedido do CPF (PedidoDoCpfNaVaga): abre a cada resposta do servidor que pede o CPF, até quem publica fechar
  const [cpfFechado, setCpfFechado] = useState<EstadoForm | null>(null);
  const cpfAberto = Boolean(estado.conferirCpf) && estado !== cpfFechado;
  const rotuloSalvar = semConta
    ? "Continuar para publicar"
    : equipe
      ? "Salvar correção"
      : editando
        ? "Salvar alterações"
        : vaga
          ? "Publicar vaga"
          : "Publicar serviço";

  // Depois de um erro, leva a pessoa até o primeiro campo com problema (em passos, antes ao passo dele)
  useEffect(() => {
    if (!estado.erros) return;
    const doErro = passos ? primeiroPassoComErro(estado.erros) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o erro veio do servidor: abre o passo dele
    if (doErro) setPasso(doErro);
    const t = window.setTimeout(() => focarErro(), 60);
    return () => window.clearTimeout(t);
    // só quando chega uma resposta nova do servidor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  // o aviso que volta sem campo marcado (a vaga parecida no ar, o erro do banco, o "nada foi salvo") entra no fim do
  // formulário, embaixo da barra do Publicar: quem tocava em Publicar não via nada mudar e tocava de novo (02/12/2026,
  // 13 tentativas de uma agência no pedido do CPF, que agora abre por cima). A tela vai até ele
  const resultadoDoEnvio = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (estado.conferirCpf || estado.exigencias || Object.keys(estado.erros ?? {}).length) return;
    if (!estado.parecido && !estado.erro && !estado.semSalvar) return;
    const t = window.setTimeout(
      () => resultadoDoEnvio.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
      80,
    );
    return () => window.clearTimeout(t);
  }, [estado]);

  function focarErro() {
    const visivel = [...(formulario.current?.querySelectorAll<HTMLElement>('[aria-invalid="true"], [data-invalido]') ?? [])].find(
      (c) => c.offsetParent !== null || c.getClientRects().length > 0 || c.closest("label")?.getClientRects().length,
    );
    if (!visivel) return;
    // o campo escondido (as opções do tipo de contratação): a tela vai até o grupo dele
    (visivel.closest("fieldset") ?? visivel).scrollIntoView({ behavior: "smooth", block: "center" });
    visivel.focus({ preventScroll: true });
  }

  // voltar do navegador (e do Android): volta um passo
  useEffect(() => {
    if (!passos) return;
    history.replaceState({ ...history.state, passoPublicar: passo }, "");
    function aoVoltar(e: PopStateEvent) {
      const n = Number((e.state as { passoPublicar?: number } | null)?.passoPublicar ?? 1);
      if (Number.isInteger(n) && n >= 1 && n <= TOTAL_PASSOS) {
        setPasso(n);
        if (n === TOTAL_PASSOS) setResumo(montarResumo());
      }
    }
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
    // liga uma vez; o passo de começo entra no histórico
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passos]);

  // o passo 5 de começo (a vaga veio pronta) já mostra o resumo
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o resumo lê o formulário já montado
    if (passos && passo === TOTAL_PASSOS) setResumo(montarResumo());
    // só na abertura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function irPara(n: number) {
    if (n === passo) return;
    setPasso(n);
    setMaxPasso((m) => Math.max(m, n));
    if (n === TOTAL_PASSOS) setResumo(montarResumo());
    history.pushState({ ...history.state, passoPublicar: n }, "");
    aoMudarPasso?.(n);
    window.requestAnimationFrame(() => topo.current?.scrollIntoView({ block: "start" }));
  }

  // o que falta, ao lado: leva ao passo do campo (só aos já abertos) e põe o cursor nele
  function irAoCampo(campo: string) {
    const n = passoDoCampo(campo);
    if (n > maxPasso) return;
    irPara(n);
    const nomes =
      campo === "contratante" ? [campo, "cliente_id"] : campo === "pagamento_valor" ? [campo, "combinar"] : [campo];
    window.setTimeout(() => {
      for (const nome of nomes) {
        const alvo = formulario.current?.querySelector<HTMLElement>(`[name="${nome}"]:not([type="hidden"])`);
        if (alvo) return alvo.focus();
      }
    }, 60);
  }

  // Sem bairro, mas com o pino no mapa (ou a localização): o bairro vem do ponto, em vez do erro "Escreva o bairro"
  async function bairroPeloPino() {
    const f = formulario.current;
    const campo = f?.elements.namedItem("bairro");
    if (!f || !(campo instanceof HTMLInputElement) || campo.value.trim().length >= 2) return false;
    const lat = Number(new FormData(f).get("lat") || NaN);
    const lng = Number(new FormData(f).get("lng") || NaN);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    const r = await buscarEnderecoDoPonto(lat, lng).catch(() => null);
    if (!r?.ok || !r.endereco.bairro) return false;
    return trocarBairro(campo, r.endereco.bairro);
  }

  async function continuar() {
    if (!formulario.current) return;
    if (passo === 3) await bairroPeloPino();
    const falta = faltaNoPasso(passo, new FormData(formulario.current), { vaga, agencia });
    setErrosLocais(falta);
    if (Object.keys(falta).length) {
      window.setTimeout(() => focarErro(), 30);
      return;
    }
    irPara(passo + 1);
  }

  /**
   * Antes de mandar: confere os passos de antes (a vaga que veio pronta da arte ou do pedido abre no último passo, e o
   * tipo de contratação ou o bairro podem ter ficado de fora). Devolve o primeiro passo com falta.
   */
  async function faltaAntesDeEnviar() {
    const f = formulario.current;
    if (!passos || !f) return false;
    await bairroPeloPino();
    for (let n = 1; n < TOTAL_PASSOS; n++) {
      const falta = faltaNoPasso(n, new FormData(f), { vaga, agencia });
      if (Object.keys(falta).length) {
        setErrosLocais(falta);
        irPara(n);
        window.setTimeout(() => focarErro(), 80);
        return true;
      }
    }
    return false;
  }

  /** O resumo do passo 5: uma linha por passo, com o que foi escrito. */
  function montarResumo() {
    const f = formulario.current ? new FormData(formulario.current) : new FormData();
    if (passos) {
      const faltas: Record<string, string> = {};
      for (let n = 1; n < TOTAL_PASSOS; n++) Object.assign(faltas, faltaNoPasso(n, f, { vaga, agencia }));
      setFaltasDoResumo(faltas);
    }
    const t = (k: string) => {
      const v = f.get(k);
      return typeof v === "string" ? v.trim() : "";
    };
    const juntar = (partes: (string | null | false | undefined)[]) => partes.filter(Boolean).join(" · ");
    const regime = REGIMES[t("regime") as Regime]?.nome;
    const n = Number(t("vagas") || "1");
    const combinarAgora = t("combinar") === "on";
    const valorNum = lerNumeroBR(t("pagamento_valor"));
    const ateNum = t("pagamento_ate") ? lerNumeroBR(t("pagamento_ate")) : null;
    const valorTexto = combinarAgora
      ? "Valor a combinar"
      : formatarValor(
          valorNum != null && Number.isFinite(valorNum) ? valorNum : null,
          t("pagamento_unidade") || null,
          null,
          false,
          { ate: ateNum != null && Number.isFinite(ateNum) ? ateNum : null, ganhos: [] },
        );
    const beneficios = f
      .getAll("beneficios_lista")
      .map((b): string | undefined => BENEFICIOS.find((x) => x.valor === b)?.nome)
      .filter(Boolean)
      .concat(f.getAll("beneficios_extras").filter((b): b is string => typeof b === "string" && Boolean(b.trim())));
    const horario = horarioEscrito(t("horario_detalhe"));
    const perguntasTexto = t("perguntas");
    let perguntas = 0;
    try {
      perguntas = perguntasTexto ? (JSON.parse(perguntasTexto) as unknown[]).length : 0;
    } catch {}
    return [
      {
        passo: 1,
        nome: "A vaga",
        texto: juntar([t("titulo"), regime, vaga && `${n} ${n === 1 ? "pessoa" : "pessoas"}`]),
      },
      {
        passo: 2,
        nome: "Pagamento e horário",
        texto: juntar([valorTexto, beneficios.length > 0 && beneficios.slice(0, 4).join(", "), horario]),
      },
      { passo: 3, nome: "Onde", texto: juntar([t("endereco"), t("bairro"), t("cidade")]) },
      {
        passo: 4,
        nome: "Mais detalhes",
        texto: juntar([
          t("descricao") ? "Descrição escrita por você" : "Descrição montada pelo Publike",
          // no site da empresa, o currículo e as perguntas ficam de fora
          t("pede_curriculo") === "on" && t("candidatura") !== "site" && "Pede currículo",
          perguntas > 0 &&
            t("candidatura") !== "site" &&
            `${perguntas} ${perguntas === 1 ? "pergunta" : "perguntas"} para o candidato`,
        ]),
      },
    ];
  }

  // sem conta: com tudo certo, quem usa o formulário guarda o rascunho e leva para entrar
  const enviado = useRef<FormData | null>(null);
  useEffect(() => {
    if (estado.ok && enviado.current && aposConferir) aposConferir(enviado.current);
  }, [estado, aposConferir]);

  // "Publicar mesmo assim" depois do aviso da vaga parecida no ar (EstadoForm.parecido)
  const mesmoAssim = useRef(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await faltaAntesDeEnviar()) return;
    if (
      vaga &&
      !editando &&
      !equipe &&
      !noSite &&
      !pedeCurriculo &&
      !desmarcouCurriculo &&
      inicial.curriculo_padrao !== "nunca" &&
      !respondeuCurriculo.current
    ) {
      setPerguntaDoCurriculo(true);
      return;
    }
    const dados = new FormData(form);
    if (mesmoAssim.current) dados.set("mesmo_assim", "1");
    mesmoAssim.current = false;
    enviado.current = new FormData(form);
    if (!semConta) comecarSalvar();
    startTransition(() => acao(dados));
  }

  const valor = emTexto(inicial.pagamento_valor);
  // o valor digitado, para comparar com a faixa do mercado (SalarioDoMercado)
  const [valorDigitado, setValorDigitado] = useState(valor);
  // "Usar R$ 1.780": tira o "a combinar", põe o valor no campo (por mês) e avisa o formulário que mudou
  function usarValorDoMercado(v: number) {
    setCombinar(false);
    setUnidade("mes");
    const texto = v.toLocaleString("pt-BR");
    setValorDigitado(texto);
    window.setTimeout(() => {
      const campo = document.getElementById("pagamento_valor") as HTMLInputElement | null;
      if (!campo) return;
      campo.value = texto;
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    }, 0);
  }

  // O que já está escrito no formulário vai para a IA como rascunho.
  function lerRascunho(): RascunhoAnuncio {
    const f = formulario.current ? new FormData(formulario.current) : new FormData();
    const texto = (nome: string) => {
      const v = f.get(nome);
      return typeof v === "string" ? v : "";
    };
    const valorDigitado = combinar ? null : lerNumeroBR(f.get("pagamento_valor"));
    return {
      tipo,
      titulo: texto("titulo"),
      descricao,
      categoria: texto("categoria"),
      regime: vaga ? texto("regime") || null : null,
      pagamento_valor: valorDigitado != null && Number.isFinite(valorDigitado) ? valorDigitado : null,
      pagamento_unidade: combinar ? null : unidade,
      beneficios: vaga ? f.getAll("beneficios_extras").join(", ") || null : texto("beneficios") || null,
      horario: vaga ? horarioEscrito(texto("horario_detalhe")) : texto("horario") || null,
      vagas: Number(texto("vagas")) || 1,
      cidade: texto("cidade"),
      bairro: texto("bairro"),
    };
  }

  function usarLugarDoCliente(c: ClienteParaVaga) {
    if (!temLugar(c)) {
      setLugarDoCliente(null);
      return;
    }
    if (c.cidade && (CIDADES as readonly string[]).includes(c.cidade)) setCidade(c.cidade);
    setLugar({ bairro: c.bairro ?? "", cep: c.cep, endereco: c.endereco, lat: c.lat, lng: c.lng });
    setChaveLugar((k) => k + 1);
    setLugarDoCliente(c.nome);
  }

  // a empresa achada na base da Receita (claude/plano-base-de-empresas-da-receita.md, parte 3): o endereço dela
  function usarEmpresaDaReceita(e: EmpresaAchada) {
    if ((CIDADES as readonly string[]).includes(e.cidade)) setCidade(e.cidade);
    setLugar({ bairro: e.bairro ?? "", cep: e.cep, endereco: e.endereco, lat: e.lat, lng: e.lng });
    setChaveLugar((k) => k + 1);
    setLugarDoCliente(e.nome);
    // a categoria pelo ramo da empresa, só quando ainda não foi escolhida
    const doRamo = categoriaDoRamo(e.cnae);
    if (doRamo && !categoriaAtual) setCategoriaAtual(doRamo);
  }

  // uma função que o ramo contrata: o título e o cargo na carteira
  function usarFuncaoDoRamo(f: FuncaoDoRamo) {
    const campoTitulo = formulario.current?.elements.namedItem("titulo");
    if (campoTitulo instanceof HTMLInputElement) campoTitulo.value = f.titulo;
    setTituloAtual(f.titulo);
    setFuncao({ cbo: f.cbo, nome: f.nome, origem: "empresa" });
  }

  // marcar ou desmarcar "Empresa confidencial" monta o "Onde é" de outro jeito (sem ou com o mapa): o bairro
  // que já estava escrito vai junto, senão o campo novo voltava com o bairro de antes
  function mudarConfidencial(valor: boolean) {
    const campo = formulario.current?.elements.namedItem("bairro");
    if (campo instanceof HTMLInputElement) {
      const bairro = campo.value.trim();
      setLugar((l) => (l.bairro === bairro ? l : { ...l, bairro }));
    }
    setConfidencial(valor);
  }
  function aplicarSugestao(titulo: string, novaDescricao: string) {
    mudarTitulo(titulo);
    setDescricao(novaDescricao);
  }

  // o título escrito por aqui (a sugestão da IA, o neutro, o "Tirar" do trecho): o campo e o estado juntos
  function mudarTitulo(titulo: string) {
    const campoTitulo = formulario.current?.elements.namedItem("titulo");
    if (campoTitulo instanceof HTMLInputElement) campoTitulo.value = titulo;
    setTituloAtual(titulo);
  }

  // o "Tirar" da escolha das exigências: o trecho sai do título ou da descrição
  function tirarExigencia(e: Exigencia) {
    if (e.campo === "titulo") mudarTitulo(tirarOTrecho(tituloAtual, e.trecho));
    else if (e.campo === "descricao") setDescricao((d) => tirarOTrecho(d, e.trecho));
  }

  // "Prefere mudar o texto você mesmo?": fecha a escolha e leva ao campo (em passos, ao passo dele)
  function editarCampo(campo: string) {
    setExigenciasFechadas(pedidoDasExigencias);
    setDeclaracaoAberta(false);
    if (passos) irPara(passoDoCampo(campo));
    window.setTimeout(() => {
      const alvo = formulario.current?.querySelector<HTMLElement>(`[name="${campo}"]:not([type="hidden"])`);
      alvo?.scrollIntoView({ behavior: "smooth", block: "center" });
      alvo?.focus({ preventScroll: true });
    }, 80);
  }

  // ficou em "Outros" (escolhido, não em branco: em branco o título já decide) e o título diz a área
  const sugerida = categoriaAtual === "outros" ? categoriaSugerida(tituloAtual, descricao) : null;

  // a cidade e o bairro (dentro do CEP e do mapa; na vaga confidencial, sozinhos)
  const camposDoLugar = (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Cidade" nome="cidade" erro={erros.cidade}>
        <Seletor
          {...ligarCampo("cidade", erros.cidade)}
          value={cidade}
          onChange={(e) => setCidade(e.target.value)}
          className={classesEntrada}
        >
          {CIDADES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Seletor>
      </Campo>
      <Campo rotulo={confidencial ? "Bairro ou setor (opcional)" : "Bairro ou setor"} nome="bairro" erro={erros.bairro}>
        <input
          {...ligarCampo("bairro", erros.bairro)}
          defaultValue={confidencial && lugar.bairro === cidade ? "" : lugar.bairro}
          list="bairros"
          maxLength={80}
          required={!confidencial}
          placeholder="Ex.: Setor Bueno"
          autoComplete="off"
          className={classesEntrada}
        />
        <datalist id="bairros">
          {(BAIRROS[cidade as Cidade] ?? []).map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
      </Campo>
    </div>
  );

  const resumoErrosNoTopo = (
    <ResumoErros
      erros={erros}
      nomes={NOMES_CAMPOS}
      acao={semConta ? "continuar" : equipe || editando ? "salvar" : "publicar"}
      reserva={estado.erro}
      antesDeIr={(campo) => {
        if (passos) irPara(passoDoCampo(campo));
      }}
    />
  );

  // os 5 grupos (em passos, um por vez; editando, todos numa página com o índice no alto)
  const nomesDosGrupos = vaga
    ? PASSOS_PUBLICAR.map((p) => (p.numero === TOTAL_PASSOS && !passos ? "Publicação" : p.nome))
    : ["O serviço", "Valor e quando", "Onde", "Mais detalhes", "Publicação"];
  const grupo = (n: number, conteudo: ReactNode) =>
    passos ? (
      <section
        key={n}
        id={`passo-${n}`}
        hidden={passo !== n}
        aria-labelledby={`passo-${n}-titulo`}
        className={
          passo === n ? "flex flex-col gap-5 rounded-lg border border-line bg-surface-200 p-5 sm:p-6" : "hidden"
        }
      >
        {/* o nome do passo já está na linha dos passos, logo acima: aqui, só para o leitor de tela */}
        <h2 id={`passo-${n}-titulo`} className="sr-only">
          {nomesDosGrupos[n - 1]}
          {n === 4 && " (opcional)"}
        </h2>
        {conteudo}
        {n < TOTAL_PASSOS && (
          // o rodapé do cartão, preso embaixo e reto: o Continuar fica sempre à vista, no celular (a barra do
          // site some no Publicar) e no computador quando o passo não cabe na tela. Voltar à esquerda, seguir à
          // direita.
          <div className="sticky bottom-0 z-30 -mx-5 -mb-5 flex items-center gap-3 rounded-b-lg border-t border-line bg-surface-200/95 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            {n > 1 && (
              <Botao type="button" variante="secundario" onClick={() => irPara(n - 1)} aria-label="Voltar">
                <ArrowLeft aria-hidden />
                <span className="hidden sm:inline">Voltar</span>
              </Botao>
            )}
            {n === 4 && (
              <Botao type="button" variante="fantasma" onClick={() => irPara(n + 1)} className="sm:ml-auto">
                Pular
              </Botao>
            )}
            <Botao
              type="button"
              variante="primario"
              onClick={continuar}
              className={`flex-1 sm:flex-none sm:min-w-44 ${n === 4 ? "" : "sm:ml-auto"}`}
            >
              Continuar
              <ArrowRight aria-hidden />
            </Botao>
          </div>
        )}
      </section>
    ) : (
      <Secao key={n} numero={n} titulo={nomesDosGrupos[n - 1]} id={`secao-${n}`}>
        {conteudo}
      </Secao>
    );

  const conteudoDaVaga = (
    <>
      {passos && !editando && atalhos}
      {/* em passos, o que é obrigatório fica ao lado (a lista do que falta) e o "Oferece serviços?", nos atalhos */}
      {passos ? (
        !editando && <input type="hidden" name="tipo" value="vaga" />
      ) : (
        <div className="flex flex-col gap-3">
          {editando ? (
            <>
              <input type="hidden" name="tipo" value={tipo} />
              <p className="text-body text-ink-muted">
                {vaga ? "Uma vaga de trabalho." : "Um serviço oferecido."} O tipo não muda depois de publicado.
              </p>
            </>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="tipo" value="vaga" />
              <div className="flex gap-3 rounded-md border border-ink bg-surface-300 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-surface-200 text-ink">
                  <Briefcase aria-hidden className="size-5" />
                </span>
                <span>
                  <span className="flex items-center gap-1.5 text-label">
                    Uma vaga
                    <Check aria-hidden className="size-4" />
                  </span>
                  <span className="block text-body-sm text-ink-muted">
                    Contratar alguém: com carteira, temporário, diária ou freelance (um pedreiro para um reboco, uma
                    faxina…).
                  </span>
                </span>
              </div>
              <Link
                href="/painel/servicos"
                className="flex gap-3 rounded-md border border-line-strong bg-surface-200 p-4 transition-colors hover:bg-surface-300"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-surface-300 text-ink">
                  <Wrench aria-hidden className="size-5" />
                </span>
                <span>
                  <span className="flex items-center gap-1 text-label">
                    Ofereço serviços
                    <ArrowRight aria-hidden className="size-4" />
                  </span>
                  <span className="block text-body-sm text-ink-muted">
                    Sou pedreiro, diarista, manicure… Monte sua vitrine com fotos e preço.
                  </span>
                </span>
              </Link>
            </div>
          )}
        </div>
      )}
      {editando && passos && <input type="hidden" name="tipo" value={tipo} />}
      {vaga && !editando && !equipe && !agencia && !semConta && enderecoPublico === true && (
        <EmpresaDaReceita cidade={cidade} aoEscolher={usarEmpresaDaReceita} aoEscolherFuncao={usarFuncaoDoRamo} />
      )}
      <Campo
        rotulo="Título"
        nome="titulo"
        erro={erros.titulo}
        ajuda="Curto e direto, como você falaria para um vizinho."
      >
        <input
          {...ligarCampo("titulo", erros.titulo, true)}
          defaultValue={inicial.titulo}
          onChange={(e) => setTituloAtual(e.target.value)}
          maxLength={90}
          required
          placeholder={vaga ? "Ex.: Auxiliar de cozinha para o turno da noite" : "Ex.: Pedreiro: reboco e contrapiso"}
          className={classesEntrada}
        />
      </Campo>
      {/* com a vaga afirmativa ou a natureza declaradas, o título no feminino ou no masculino pode ser o certo */}
      {vaga && !semTituloNeutro && !declaracao.escolha && (
        <TituloNeutro titulo={tituloAtual} usar={mudarTitulo} fechar={() => setSemTituloNeutro(true)} />
      )}
      {vaga && !equipe && (
        <CargoNaCarteira titulo={tituloAtual} descricao={descricao} valor={funcao} aoMudar={setFuncao} />
      )}

      {/* a vaga confidencial da empresa (migração 20271230120000): a da agência fica em EmpresaDaVaga */}
      {vaga && !agencia && (enderecoPublico === true || inicial.contratante_confidencial) && (
        <div className="flex flex-col gap-2 rounded-md bg-surface-300 p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="contratante_confidencial"
              checked={confidencial}
              onChange={(e) => mudarConfidencial(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
            />
            <span>
              <span className="block text-label">Empresa confidencial</span>
              <span className="block text-body-sm text-ink-muted">
                Para a vaga de substituição ou sigilosa: quem procura vaga não vê o nome, o logo, o CNPJ nem o endereço
                da empresa, e a vaga não aparece no seu perfil. O nome aparece só para quem você aceitar ou convidar.
              </span>
            </span>
          </label>
          {confidencial && (
            <p role="status" className="text-body-sm text-ink">
              Confira se o título, o texto e as fotos não dizem o nome da empresa. Na vaga confidencial, a candidatura é
              pelo Publike e sem contato direto: o candidato só vê o seu contato depois que você aceitar.
            </p>
          )}
        </div>
      )}

      {vaga && agencia && (
        <EmpresaDaVaga
          clientes={clientes}
          inicial={{ cliente_id: inicial.cliente_id ?? null, contratante: inicial.contratante ?? null }}
          erros={erros}
          confidencial={confidencial}
          aoMudarConfidencial={mudarConfidencial}
          aoEscolherCliente={usarLugarDoCliente}
          equipe={equipe}
          emNomeDe={emNomeDe}
          contatoAgencia={contatoAgencia}
        />
      )}

      {vaga && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-label">Tipo de contratação</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(REGIMES)
              .filter(([v]) => todosRegimes || REGIMES_PRINCIPAIS.includes(v as Regime))
              .map(([v, r]) => (
                <label
                  key={v}
                  title={r.ajuda}
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-pill border border-line bg-surface-300 px-3.5 text-label transition-colors has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-surface-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
                >
                  <input
                    type="radio"
                    name="regime"
                    value={v}
                    defaultChecked={inicial.regime === v}
                    // sem o tipo escolhido, o erro leva até aqui (antes o foco não achava o campo, e a pessoa não via)
                    data-invalido={erros.regime ? true : undefined}
                    onChange={() => {
                      setRegimeAtual(v);
                      if (!mexeuNoCurriculo) setPedeCurriculo(REGIMES_COM_CURRICULO.includes(v as Regime));
                    }}
                    className="sr-only"
                  />
                  {r.nome}
                </label>
              ))}
            {!todosRegimes && (
              <button
                type="button"
                onClick={() => setTodosRegimes(true)}
                className="inline-flex min-h-10 items-center rounded-pill px-2 text-label text-terra-text underline underline-offset-2"
              >
                Outros tipos
              </button>
            )}
          </div>
          {erros.regime && <MensagemErro>{erros.regime}</MensagemErro>}
        </fieldset>
      )}

      {/* a categoria e quantas pessoas lado a lado: o passo cabe na tela do computador */}
      <div className={vaga ? "grid gap-5 sm:grid-cols-[minmax(0,1fr)_9rem] sm:gap-4" : "contents"}>
        <Campo rotulo="Categoria" nome="categoria" opcional erro={erros.categoria}>
          <Seletor
            {...ligarCampo("categoria", erros.categoria)}
            value={categoriaAtual}
            onChange={(e) => setCategoriaAtual(e.target.value)}
            className={classesEntrada}
          >
            <option value="">Escolher pelo título</option>
            {CATEGORIAS.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.nome}
              </option>
            ))}
          </Seletor>
          {sugerida && (
            <p role="status" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm">
              <span>Parece {nomeCategoria(sugerida).nome}.</span>
              <button
                type="button"
                onClick={() => setCategoriaAtual(sugerida)}
                className="min-h-9 text-label text-terra-text underline underline-offset-2"
              >
                Usar {nomeCategoria(sugerida).nome}
              </button>
            </p>
          )}
        </Campo>
        {vaga && (
          <Campo rotulo="Quantas pessoas" nome="vagas" erro={erros.vagas}>
            <input
              {...ligarCampo("vagas", erros.vagas)}
              type="number"
              inputMode="numeric"
              min={1}
              max={999}
              defaultValue={inicial.vagas}
              className={classesEntrada}
            />
          </Campo>
        )}
      </div>
    </>
  );

  const conteudoDoPagamento = (
    <>
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 self-start text-label">
        <input
          type="checkbox"
          name="combinar"
          checked={combinar}
          onChange={(e) => setCombinar(e.target.checked)}
          className="size-5 accent-[var(--pk-ink)]"
        />
        Valor a combinar
      </label>

      {!combinar && (
        <div className={`grid gap-4 ${vaga ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          <Campo
            rotulo={vaga ? "Valor ou a partir de (R$)" : "Valor (R$)"}
            nome="pagamento_valor"
            erro={erros.pagamento_valor}
          >
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-body text-ink-muted">
                R$
              </span>
              <input
                {...ligarCampo("pagamento_valor", erros.pagamento_valor)}
                defaultValue={valor}
                onChange={(e) => setValorDigitado(e.target.value)}
                inputMode="decimal"
                placeholder={vaga ? "1.900" : "300"}
                className={`${classesEntrada} pl-10`}
              />
            </div>
          </Campo>
          {vaga && (
            <Campo rotulo="Até (R$)" nome="pagamento_ate" opcional erro={erros.pagamento_ate}>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-body text-ink-muted">
                  R$
                </span>
                <input
                  {...ligarCampo("pagamento_ate", erros.pagamento_ate)}
                  defaultValue={emTexto(inicial.pagamento_ate)}
                  inputMode="decimal"
                  placeholder="2.200"
                  className={`${classesEntrada} pl-10`}
                />
              </div>
            </Campo>
          )}
          <Campo rotulo="Por" nome="pagamento_unidade" erro={erros.pagamento_unidade}>
            <Seletor
              {...ligarCampo("pagamento_unidade", erros.pagamento_unidade)}
              value={unidade}
              onChange={(e) => setUnidade(e.target.value)}
              className={classesEntrada}
            >
              {Object.entries(UNIDADES).map(([v, nome]) => (
                <option key={v} value={v}>
                  {nome}
                </option>
              ))}
            </Seletor>
          </Campo>
        </div>
      )}

      {vaga && !combinar && (
        <p className="-mt-2 text-body-sm text-ink-muted">
          Para mostrar uma faixa, preencha o “Até”: aparece “de R$ 1.800 a R$ 2.200”.
        </p>
      )}

      {vaga && !equipe && (
        <SalarioDoMercado
          funcao={funcao}
          cidade={cidade}
          valor={combinar ? null : lerNumeroBR(valorDigitado)}
          unidade={unidade}
          aoUsar={usarValorDoMercado}
        />
      )}

      {vaga && (
        <GanhosExtras
          inicial={inicial.ganhos_extras ?? ganhosDoBanco([], inicial.comissao)}
          erro={erros.ganhos_extras}
        />
      )}

      {vaga && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-label">
            Benefícios <span className="font-normal text-ink-muted">(opcional)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {BENEFICIOS.map((b) => (
              <label key={b.valor} className={classesPilula}>
                <input
                  type="checkbox"
                  name="beneficios_lista"
                  value={b.valor}
                  checked={beneficiosMarcados.includes(b.valor)}
                  onChange={(e) =>
                    setBeneficiosMarcados((atual) =>
                      e.target.checked ? [...atual, b.valor] : atual.filter((v) => v !== b.valor),
                    )
                  }
                  className="sr-only"
                />
                {beneficiosMarcados.includes(b.valor) && <Check aria-hidden className="size-4" />}
                {b.nome}
              </label>
            ))}
          </div>
          {erros.beneficios_lista && <MensagemErro>{erros.beneficios_lista}</MensagemErro>}
          <BeneficiosExtras
            inicial={inicial.beneficios_extras ?? []}
            erro={erros.beneficios_extras ?? erros.beneficios}
          />
        </fieldset>
      )}

      {vaga && <MontarHorario inicial={inicial.horario_detalhe ?? null} erro={erros.horario} />}
      {!vaga && (
        <Campo rotulo="Quando" nome="horario" opcional erro={erros.horario}>
          <input
            {...ligarCampo("horario", erros.horario)}
            defaultValue={inicial.horario ?? ""}
            maxLength={120}
            placeholder="Ex.: Pode ser no fim de semana"
            className={classesEntrada}
          />
        </Campo>
      )}
      {vaga && (
        <div className="grid gap-4 sm:max-w-72">
          <Campo rotulo="Jornada" nome="jornada" opcional erro={erros.jornada}>
            <Seletor
              {...ligarCampo("jornada", erros.jornada)}
              defaultValue={inicial.jornada ?? ""}
              className={classesEntrada}
            >
              <option value="">Não informar</option>
              {JORNADAS.map((j) => (
                <option key={j.valor} value={j.valor}>
                  {j.nome}
                </option>
              ))}
            </Seletor>
          </Campo>
        </div>
      )}
    </>
  );

  const conteudoDoLugar = (
    <>
      <p className="-mt-2 text-body-sm text-ink-muted">
        {confidencial
          ? "Empresa confidencial: a vaga mostra só a cidade, sem endereço nem ponto no mapa. O bairro é opcional: sem ele, a distância conta do centro da cidade."
          : "Basta o bairro. O CEP e o pino no mapa são opcionais: sem eles, a vaga fica no meio do bairro."}
      </p>
      {lugarDoCliente && (
        <p role="status" className="-mt-2 rounded-md bg-surface-300 px-3 py-2 text-body-sm text-ink">
          Veio o endereço de {lugarDoCliente}. Confira se a vaga é lá.
        </p>
      )}
      {confidencial ? (
        // confidencial: sem CEP, endereço e pino (o servidor põe o ponto no meio do bairro ou da cidade)
        camposDoLugar
      ) : (
        <LocalComCep
          key={chaveLugar}
          inicial={lugar.lat != null && lugar.lng != null ? { lat: lugar.lat, lng: lugar.lng } : null}
          inicialCep={lugar.cep}
          inicialEndereco={lugar.endereco}
          publico={confidencial ? false : enderecoPublico}
          mapaOpcional
          cidade={cidade}
          erro={erros.lat ?? erros.lng}
          aoAchar={({ cidade: c, bairro: b }) => {
            if ((CIDADES as readonly string[]).includes(c)) setCidade(c);
            return trocarBairro(formulario.current?.elements.namedItem("bairro"), b);
          }}
        >
          {camposDoLugar}
        </LocalComCep>
      )}
      {(erros.lat || erros.lng) && <MensagemErro>{erros.lat ?? erros.lng}</MensagemErro>}
      {(erros.cep || erros.endereco) && <MensagemErro>{erros.cep ?? erros.endereco}</MensagemErro>}
      {vaga && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-label">Modelo de trabalho</legend>
          <div className="flex flex-wrap gap-2">
            {MODELOS.map((m) => (
              <label key={m.valor} className={classesPilula}>
                <input
                  type="radio"
                  name="modelo"
                  value={m.valor}
                  defaultChecked={(inicial.modelo ?? (editando ? null : "presencial")) === m.valor}
                  className="sr-only"
                />
                {m.nome}
              </label>
            ))}
          </div>
          {erros.modelo && <MensagemErro>{erros.modelo}</MensagemErro>}
        </fieldset>
      )}
    </>
  );

  const conteudoDosDetalhes = (
    <>
      <Campo
        rotulo="Descrição"
        nome="descricao"
        opcional
        erro={erros.descricao}
        ajuda={
          vaga
            ? "O que a pessoa vai fazer, o que precisa saber e o que você oferece. Em branco, montamos uma descrição simples com o que você preencheu. Sem telefone: o contato aparece no match."
            : "O que você faz, há quanto tempo e o que está incluído. Sem telefone: o contato aparece no match."
        }
      >
        <textarea
          {...ligarCampo("descricao", erros.descricao, true)}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          rows={7}
          maxLength={3000}
          className={`${classesEntrada} resize-y`}
        />
        <span className="self-end text-body-sm text-ink-muted">{descricao.length}/3000</span>
      </Campo>
      {ia && <MelhorarTexto lerRascunho={lerRascunho} aplicar={aplicarSugestao} />}

      {vaga && (
        <label hidden={noSite} className="flex cursor-pointer items-start gap-3 rounded-md bg-surface-300 p-4">
          <input
            type="checkbox"
            name="pede_curriculo"
            checked={pedeCurriculo}
            onChange={(e) => {
              setMexeuNoCurriculo(true);
              setPedeCurriculo(e.target.checked);
              if (!e.target.checked) setDesmarcouCurriculo(true);
            }}
            className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
          />
          <span>
            <span className="block text-label">Pedir currículo</span>
            <span className="block text-body-sm text-ink-muted">
              Quem curtir é convidado a preencher o currículo: estudos, experiências, cursos e CNH. Você vê na lista de
              interessados. Se aceitar alguém que ainda não mandou, a pessoa recebe o pedido e o match sai quando o
              currículo chegar.
            </span>
          </span>
        </label>
      )}

      {vaga && (
        <div className="flex flex-col gap-5 border-t border-line pt-5">
          <h3 className="text-label">Requisitos</h3>
          <p className="-mt-2 text-body-sm text-ink-muted">
            Tudo opcional. Peça só o que o trabalho precisa de verdade: quanto menos exigência, mais gente perto se
            candidata.
          </p>
          {regimeAtual === "estagio" && (
            <QuemPodeEstagiar inicial={inicial.estagio ?? null} erro={erros.estagio} />
          )}
          <div className={`grid gap-4 ${regimeAtual === "estagio" ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
            {regimeAtual !== "estagio" && (
              <Campo rotulo="Escolaridade mínima" nome="escolaridade_minima" erro={erros.escolaridade_minima}>
                <Seletor
                  {...ligarCampo("escolaridade_minima", erros.escolaridade_minima)}
                  defaultValue={inicial.escolaridade_minima ?? ""}
                  className={classesEntrada}
                >
                  <option value="">Não exige</option>
                  {ESCOLARIDADES.map((e) => (
                    <option key={e.valor} value={e.valor}>
                      {e.nome}
                    </option>
                  ))}
                </Seletor>
              </Campo>
            )}
            <Campo rotulo="Experiência" nome="experiencia" erro={erros.experiencia}>
              <Seletor
                {...ligarCampo("experiencia", erros.experiencia)}
                defaultValue={inicial.experiencia ?? ""}
                onChange={(e) => setExperiencia(e.target.value)}
                className={classesEntrada}
              >
                <option value="">Não informar</option>
                {EXPERIENCIAS.map((e) => (
                  <option key={e.valor} value={e.valor}>
                    {e.nome}
                  </option>
                ))}
              </Seletor>
            </Campo>
            <Campo rotulo="CNH" nome="cnh" erro={erros.cnh}>
              <Seletor {...ligarCampo("cnh", erros.cnh)} defaultValue={inicial.cnh ?? ""} className={classesEntrada}>
                <option value="">Não precisa</option>
                {CNHS.map((c) => (
                  <option key={c} value={c}>
                    Categoria {c}
                  </option>
                ))}
              </Seletor>
            </Campo>
          </div>
          {!experiencia && (
            <p className="-mt-2 text-body-sm text-ink-muted">
              {perfilDaVaga({ experiencia: null, titulo: tituloAtual, descricao, cbo: funcao?.cbo ?? null }) === "entrada"
                ? "Pelo título, a vaga conta como de entrada: quem está no primeiro emprego fica em até 72% na nota de aderência, em vez de 40%. Pede experiência? Escolha o tempo em Experiência."
                : "Aceita quem está no primeiro emprego? Escolha “Aceita sem experiência” em Experiência: sem isso, a nota de aderência conta o que o currículo mostra da função."}
            </p>
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-label">Pessoas com deficiência (PCD)</legend>
            <div className="flex flex-wrap gap-2">
              <label className={classesPilula}>
                <input type="radio" name="pcd" value="" defaultChecked={!inicial.pcd} className="sr-only" />
                Não é específica
              </label>
              {PCDS.map((p) => (
                <label key={p.valor} title={p.ajuda} className={classesPilula}>
                  <input
                    type="radio"
                    name="pcd"
                    value={p.valor}
                    defaultChecked={inicial.pcd === p.valor}
                    className="sr-only"
                  />
                  {p.nome}
                </label>
              ))}
            </div>
            {erros.pcd && <MensagemErro>{erros.pcd}</MensagemErro>}
          </fieldset>
          {podeDeclarar && <DeclaracaoNaVaga declaracao={declaracao} aoMudar={() => setDeclaracaoAberta(true)} />}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-label">Como é o dia a dia</legend>
            <p className="-mt-1 text-body-sm text-ink-muted">
              Marque o que faz parte do trabalho. Quem procura conta o jeito de trabalhar dele, e o match mostra o que
              combina, sem eliminar ninguém.
            </p>
            <input type="hidden" name="dia_a_dia_enviado" value="1" />
            <div className="flex flex-wrap gap-2">
              {ITENS_DO_JEITO.map((item) => (
                <label key={item.id} className={classesPilula}>
                  <input
                    type="checkbox"
                    name="dia_a_dia"
                    value={item.id}
                    defaultChecked={(inicial.dia_a_dia ?? []).includes(item.id)}
                    className="sr-only"
                  />
                  {item.vaga}
                </label>
              ))}
            </div>
          </fieldset>
          {/* no site da empresa, as perguntas ficam lá (escondidas aqui, sem perder o que já foi escrito) */}
          <div hidden={noSite} className="contents">
            <EditorPerguntas inicial={inicial.perguntas ?? []} erro={erros.perguntas} />
          </div>
        </div>
      )}
    </>
  );

  // completar no passo 5: marca o tipo de contratação (o rádio do passo 1) ou escreve o bairro (o campo do passo 3)
  function completarNoResumo(campo: "regime" | "bairro", valor: string) {
    const f = formulario.current;
    if (!f) return;
    if (campo === "regime") {
      const r = f.querySelector<HTMLInputElement>(`input[name="regime"][value="${valor}"]`);
      r?.click();
    } else trocarBairro(f.elements.namedItem("bairro"), valor);
    window.requestAnimationFrame(() => setResumo(montarResumo()));
  }

  const faltaRegime = vaga && Boolean(faltasDoResumo.regime);
  const faltaBairro = Boolean(faltasDoResumo.bairro);
  const outrasFaltas = Object.keys(faltasDoResumo).filter((k) => k !== "regime" && k !== "bairro");
  const caixaDoQueFalta = passos && passo === TOTAL_PASSOS && (faltaRegime || faltaBairro || outrasFaltas.length > 0) && (
    <div role="group" aria-label="Falta pouco para publicar" className="flex flex-col gap-4 rounded-lg border border-terra bg-surface-100 p-4">
      <p className="text-label">Falta pouco para publicar</p>
      {faltaRegime && (
        <div className="flex flex-col gap-2">
          <span className="text-body-sm">Qual é o tipo de contratação?</span>
          <span className="flex flex-wrap gap-2">
            {REGIMES_PRINCIPAIS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => completarNoResumo("regime", r)}
                className="min-h-10 rounded-pill border border-line bg-surface px-4 text-label hover:border-ink"
              >
                {REGIMES[r].nome}
              </button>
            ))}
          </span>
        </div>
      )}
      {faltaBairro && (
        <div className="flex flex-col gap-2">
          <label htmlFor="bairro-do-resumo" className="text-body-sm">
            Em que bairro ou setor é o trabalho?
          </label>
          <span className="flex gap-2">
            <input
              id="bairro-do-resumo"
              value={bairroDoResumo}
              onChange={(e) => setBairroDoResumo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (bairroDoResumo.trim().length >= 2) completarNoResumo("bairro", bairroDoResumo.trim());
                }
              }}
              placeholder="Ex.: Setor Bueno"
              className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-body"
            />
            <button
              type="button"
              disabled={bairroDoResumo.trim().length < 2}
              onClick={() => completarNoResumo("bairro", bairroDoResumo.trim())}
              className="min-h-11 shrink-0 rounded-md border border-ink px-4 text-label disabled:opacity-40"
            >
              Usar este bairro
            </button>
          </span>
        </div>
      )}
      {outrasFaltas.length > 0 && (
        <ul className="flex flex-col gap-1 text-body-sm text-danger">
          {outrasFaltas.map((k) => (
            <li key={k}>{faltasDoResumo[k]}</li>
          ))}
        </ul>
      )}
    </div>
  );

  const conteudoDaPublicacao = (
    <>
      {caixaDoQueFalta}
      {passos && resumo.length > 0 && (
        <ul
          aria-label="Resumo da vaga"
          className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface-100"
        >
          {resumo.map((r) => (
            <li key={r.passo} className="flex items-start gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-label">{r.nome}</span>
                <span className="block text-body-sm text-ink-muted">{r.texto || "Nada preenchido"}</span>
              </span>
              <button
                type="button"
                onClick={() => irPara(r.passo)}
                className="min-h-9 shrink-0 text-label text-terra-text underline underline-offset-2"
              >
                Editar
              </button>
            </li>
          ))}
        </ul>
      )}
      {vaga && (
        <CandidaturaDaVaga
          valor={candidatura}
          aoMudar={(v) => {
            setCandidatura(v);
            // o resumo do passo 5 lê o formulário: depois de redesenhar, sem o currículo e as perguntas
            if (passos && passo === TOTAL_PASSOS) window.requestAnimationFrame(() => setResumo(montarResumo()));
          }}
          link={inicial.link_candidatura ?? ""}
          erro={erros.link_candidatura}
          eraNoSite={editando && inicial.candidatura === "site"}
          equipe={equipe || Boolean(emNomeDe)}
        />
      )}

      {vaga && (
        <fieldset className="flex flex-col gap-2 rounded-md border border-line bg-surface-200 p-4">
          <legend className="sr-only">Expiração automática</legend>
          <p className="text-label" aria-hidden>
            Expiração automática
          </p>
          <p className="-mt-1 text-body-sm text-ink-muted">
            Em quantos dias a vaga sai do ar sozinha. Sem prazo, ela fica no ar até você encerrar ou marcar como
            preenchida.
          </p>
          <div className="flex flex-wrap gap-2">
            {PRAZOS.map((d) => (
              <label key={d} className={classesPilula}>
                <input
                  type="radio"
                  name="prazo"
                  value={d}
                  checked={prazo === String(d)}
                  onChange={() => setPrazo(String(d))}
                  className="sr-only"
                />
                {d} dias
              </label>
            ))}
            <label className={classesPilula}>
              <input
                type="radio"
                name="prazo"
                value="outro"
                checked={prazo === "outro"}
                onChange={() => setPrazo("outro")}
                className="sr-only"
              />
              Outro
            </label>
            <label className={classesPilula}>
              <input
                type="radio"
                name="prazo"
                value="sem"
                checked={prazo === "sem"}
                onChange={() => setPrazo("sem")}
                className="sr-only"
              />
              Sem prazo
            </label>
          </div>
          {prazo === "outro" && (
            <label htmlFor="prazo-outro" className="flex items-center gap-2 text-body-sm">
              <input
                id="prazo-outro"
                name="prazo_outro"
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                defaultValue={prazoInicial && !PRAZOS.includes(prazoInicial) ? prazoInicial : ""}
                aria-invalid={erros.prazo_dias ? true : undefined}
                className={`${classesEntrada} w-24`}
              />
              dias (de 1 a 365)
            </label>
          )}
          {erros.prazo_dias && <MensagemErro>{erros.prazo_dias}</MensagemErro>}
        </fieldset>
      )}

      {vaga && (
        // em destaque (borda e fundo laranja, o ícone e a tag "Novo"): é a marca nova e a que mais chama gente
        <label className="flex cursor-pointer items-start gap-3 rounded-md border-2 border-terra bg-terra-soft p-4 has-[:checked]:shadow-raised">
          {/* o servidor só mexe no "Começa já" quando o formulário tem a caixa */}
          <input type="hidden" name="comeca_ja_enviado" value="1" />
          <input
            type="checkbox"
            name="comeca_ja"
            defaultChecked={inicial.comeca_ja ?? false}
            className="mt-0.5 size-5 shrink-0 accent-[var(--pk-terra)]"
          />
          <CalendarClock aria-hidden className="mt-0.5 size-5 shrink-0 text-terra-text" />
          <span>
            <span className="flex flex-wrap items-center gap-2 text-label">
              Começa já: precisa de alguém para começar logo
              <Selo variante="novo" desde="2026-11-28">Novo</Selo>
            </span>
            <span className="mt-0.5 block text-body-sm text-ink">
              A vaga ganha a etiqueta “Começa já”, e quem pode começar na hora acha pelo filtro. Desmarque quando a
              pressa passar.
            </span>
          </span>
        </label>
      )}

      {vaga && (
        // o banco de reserva (claude/plano-concentrar-contratacoes.md, parte 3): para a função que se repete
        <label
          hidden={noSite}
          className="flex cursor-pointer items-start gap-3 rounded-md border border-line bg-surface-200 p-4 has-[:checked]:border-ink has-[:checked]:shadow-raised"
        >
          {/* o servidor só mexe na vaga sempre aberta quando o formulário tem a caixa */}
          <input type="hidden" name="sempre_aberta_enviado" value="1" />
          <input
            type="checkbox"
            name="sempre_aberta"
            defaultChecked={inicial.sempre_aberta ?? false}
            className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
          />
          <span>
            <span className="flex flex-wrap items-center gap-2 text-label">
              Vaga sempre aberta: banco de reserva
              <Selo variante="novo" desde="2026-11-28">Novo</Selo>
            </span>
            <span className="mt-0.5 block text-body-sm text-ink-muted">
              Para a função que você contrata sempre (portaria, limpeza, atendente). A vaga não vence, quem se candidata
              entra na fila, já filtrado pelas perguntas, e você chama quando precisar: o Publike pergunta às primeiras
              pessoas se ainda têm interesse. O título ganha “(banco de reserva)”, e o contato direto fica desligado.
            </span>
          </span>
        </label>
      )}

      {vaga && (
        // na vaga confidencial da empresa, não tem contato direto (o banco desliga: migração 20271230120000)
        <label
          hidden={noSite || (!agencia && confidencial)}
          className="flex cursor-pointer items-start gap-3 rounded-md border border-line bg-surface-200 p-4"
        >
          <input
            type="checkbox"
            name="contato_direto"
            defaultChecked={inicial.contato_direto ?? false}
            className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
          />
          <span>
            <span className="block text-label">Contato direto: quem curtir já dá match</span>
            <span className="block text-body-sm text-ink-muted">
              Sem esperar você aceitar, e você vê o contato de quem curtiu. Mais rápido, mas chegam mais contatos.
              Desligado, você escolhe quem aceita.
            </span>
          </span>
        </label>
      )}

      {vaga && (
        // depois do match: o chat e o WhatsApp de quem publicou, ou só o chat (claude/plano-so-chat-ou-whatsapp.md)
        <fieldset hidden={noSite} className="flex flex-col gap-2">
          <legend className="mb-1 text-label">Depois do match, como os candidatos falam com você?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {CONTATO_POR.map((o) => (
              <label
                key={o.valor}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-line bg-surface-200 p-4 transition-colors has-[:checked]:border-ink has-[:checked]:shadow-raised has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
              >
                <input
                  type="radio"
                  name="contato_por"
                  value={o.valor}
                  defaultChecked={(inicial.contato_por ?? "ambos") === o.valor}
                  className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
                />
                <span>
                  <span className="block text-label">{o.nome}</span>
                  <span className="block text-body-sm text-ink-muted">{o.ajuda}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {/* várias vagas de uma vez: só ao publicar com conta (o rascunho de quem não tem conta não leva os cargos) */}
      {passos && vaga && !editando && !semConta && !noSite && <OutrosCargos />}
      {/* a vaga que sair daqui conta no funil do publicar (o passo 6) */}
      {passos && !editando && <input type="hidden" name="de_passos" value="1" />}

      {passos ? <div className="lg:hidden">{previa}</div> : previa}
      {/* o que voltou do servidor: fica no fim, embaixo da barra do Publicar, e a tela vai até ele
          (resultadoDoEnvio) */}
      <div ref={resultadoDoEnvio} className="flex scroll-mt-24 flex-col gap-5 empty:hidden">
        {estado.semSalvar && (
          <Aviso tipo="erro" titulo="Nada foi salvo ainda">
            {editando || equipe ? (
              <>Toque em salvar de novo. Se não der, copie o que você mudou antes de recarregar a página.</>
            ) : (
              <span className="flex flex-col items-start gap-2">
                O que você preencheu ficou guardado neste aparelho e volta quando a página abrir de novo.
                <Botao type="button" variante="secundario" tamanho="sm" onClick={() => window.location.reload()}>
                  Recarregar a página
                </Botao>
              </span>
            )}
          </Aviso>
        )}
        {estado.conferirCpf ? (
          // o pedido do CPF abre por cima na hora (PedidoDoCpfNaVaga); fechado sem confirmar, fica aqui o caminho de
          // volta
          <Aviso
            tipo="alerta"
            titulo={editando ? "As mudanças ainda não foram salvas" : "Sua vaga ainda não foi publicada"}
          >
            <span className="flex flex-col items-start gap-3">
              <span>
                Falta confirmar quem está contratando, uma vez só: quem se candidata vê que há uma pessoa real por
                trás da vaga. É pelo CPF, que fica cifrado: ninguém vê. Com o CNPJ da empresa no perfil, não precisa.
              </span>
              <Botao type="button" variante="primario" tamanho="sm" onClick={() => setCpfFechado(null)}>
                Confirmar o CPF
              </Botao>
            </span>
          </Aviso>
        ) : estado.parecido ? (
          <Aviso tipo="alerta" titulo="Esta vaga já está no ar?">
            <span className="flex flex-col items-start gap-3">
              <span>
                Você publicou “{estado.parecido.titulo}” há pouco, e ela está no ar. Se é a mesma vaga, mude a que
                já está publicada, para os candidatos não ficarem divididos em duas. Nada foi publicado agora.
              </span>
              <span className="flex flex-wrap gap-2">
                <BotaoLink href={`/painel/anuncio/${estado.parecido.id}/editar`} variante="primario" tamanho="sm">
                  Editar a vaga que está no ar
                </BotaoLink>
                <Botao
                  type="button"
                  variante="secundario"
                  tamanho="sm"
                  disabled={enviando}
                  onClick={() => {
                    mesmoAssim.current = true;
                    formulario.current?.requestSubmit();
                  }}
                >
                  É outra vaga: publicar mesmo assim
                </Botao>
              </span>
            </span>
          </Aviso>
        ) : estado.exigencias ? (
          // a escolha fechada sem resolver: o porquê e o caminho de volta a ela
          <Aviso tipo="alerta">
            <span className="flex flex-col items-start gap-3">
              <span>{estado.erro}</span>
              <Botao type="button" variante="secundario" tamanho="sm" onClick={() => setExigenciasFechadas(null)}>
                {estado.exigencias.achados.length > 1 ? "Ver os trechos" : "Ver o trecho"}
              </Botao>
            </span>
          </Aviso>
        ) : (
          estado.erro && (
            <ResumoErros
              erros={erros}
              nomes={NOMES_CAMPOS}
              acao={semConta ? "continuar" : equipe || editando ? "salvar" : "publicar"}
              reserva={estado.erro}
              antesDeIr={(campo) => {
                if (passos) irPara(passoDoCampo(campo));
              }}
            />
          )
        )}
      </div>
    </>
  );

  return (
    <form ref={formulario} onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <PerguntaDoCurriculo
        aberta={perguntaDoCurriculo}
        rotuloPublicar={rotuloSalvar}
        aoPedir={() => {
          respondeuCurriculo.current = true;
          // a caixa marcada já no envio (o formulário lê a caixa)
          flushSync(() => {
            setPedeCurriculo(true);
            setMexeuNoCurriculo(true);
            setPerguntaDoCurriculo(false);
          });
          formulario.current?.requestSubmit();
        }}
        aoSeguirSem={() => {
          respondeuCurriculo.current = true;
          setPerguntaDoCurriculo(false);
          formulario.current?.requestSubmit();
        }}
        aoFechar={() => setPerguntaDoCurriculo(false)}
      />
      {/* quem contrata confirma o CPF antes (migrações 20271029120000 e 20271101120000): o pedido abre na hora, com o
          porquê e a proteção; conferido, publica (ou salva) de novo sozinho */}
      <PedidoDoCpfNaVaga
        aberta={cpfAberto}
        editando={editando}
        semCnpj={estado.cnpjDispensaCpf !== false}
        aoConferir={() => {
          setCpfFechado(estado);
          formulario.current?.requestSubmit();
        }}
        aoFechar={() => setCpfFechado(estado)}
      />
      {podeDeclarar && <CamposDaDeclaracao declaracao={declaracao} gravada={declaracaoGravada} />}
      {vaga && (
        // fora dos passos (que ficam escondidos): a janela abre por cima de qualquer um
        <EscolhaDasExigencias
          aberta={exigenciasAbertas}
          pedido={declaracaoAberta ? null : pedidoDasExigencias}
          podeDeclarar={podeDeclarar}
          declaracao={declaracao}
          mudarDeclaracao={setDeclaracao}
          gravada={declaracaoGravada}
          textoDoCampo={(c) => (c === "titulo" ? tituloAtual : c === "descricao" ? descricao : "")}
          tirar={tirarExigencia}
          editar={editarCampo}
          rotuloPublicar={rotuloSalvar}
          enviando={enviando}
          aoPublicar={() => {
            setExigenciasFechadas(pedidoDasExigencias);
            formulario.current?.requestSubmit();
          }}
          aoFechar={() => {
            setDeclaracaoAberta(false);
            setExigenciasFechadas(pedidoDasExigencias);
          }}
        />
      )}
      {Object.entries(extras ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {emNomeDe && (
        <Aviso tipo="alerta" titulo={`Publicando em nome de ${emNomeDe}`}>
          A vaga sai no nome e com o contato desta conta, como se ela mesma tivesse publicado.
        </Aviso>
      )}

      {passos ? null : (
        <nav aria-label="Partes do formulário" className="flex flex-wrap gap-x-4 gap-y-1 text-label text-ink-muted">
          {nomesDosGrupos.map((nome, k) => (
            <a
              key={nome}
              href={`#secao-${k + 1}`}
              className="min-h-9 underline-offset-2 hover:text-ink hover:underline"
            >
              {k + 1}. {nome}
            </a>
          ))}
        </nav>
      )}

      {/* em passos: no alto, o título e os passos (presos ao rolar), na largura toda; embaixo, o formulário e, no
          computador, a prévia ao lado, no meio da tela */}
      <div
        className={
          passos
            ? "flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-x-8 xl:grid-cols-[minmax(0,1fr)_29rem] xl:gap-x-10"
            : "contents"
        }
      >
        {passos && (
          // logo abaixo do cabeçalho do site (h-16); no computador, com a altura certa (a prévia fica presa embaixo)
          <div
            ref={topo}
            className="sticky top-16 z-30 -mx-4 scroll-mt-24 border-b border-line bg-surface-100/95 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:col-span-2 lg:mx-0 lg:flex lg:h-18 lg:items-center lg:px-0 lg:py-0"
          >
            <CabecalhoDosPassos
              titulo={titulo}
              passo={passo}
              maxPasso={maxPasso}
              irPara={irPara}
              sair={semConta ? "/" : "/painel"}
            />
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-5">
          {passos && avisos}
          {passos && passo < TOTAL_PASSOS && estado.erro && resumoErrosNoTopo}
          {grupo(1, conteudoDaVaga)}
          {grupo(2, conteudoDoPagamento)}
          {grupo(3, conteudoDoLugar)}
          {grupo(4, conteudoDosDetalhes)}
          {passos ? (
            <section
              id="passo-5"
              hidden={passo !== TOTAL_PASSOS}
              aria-labelledby="passo-5-titulo"
              className={passo === TOTAL_PASSOS ? "flex flex-col gap-5" : "hidden"}
            >
              <h2 id="passo-5-titulo" className="sr-only">
                Conferir e publicar
              </h2>
              {conteudoDaPublicacao}
              {/* presa embaixo numa linha só (voltar à esquerda, publicar à direita); o texto fica embaixo, fora da
                  barra. O aviso de quando o salvar demora ou a vaga não abre fica na barra, à vista */}
              <div className="sticky bottom-0 z-30 -mx-4 border-t border-line bg-surface-100/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:-mx-6 sm:px-6 sm:py-4 lg:mx-0 lg:px-0">
                {enviando && !semConta && (
                  <AvisoDaSaida saida={saida} vagaNova={!editando && !equipe && !emNomeDe} className="mb-3" />
                )}
                <div className="flex items-center gap-3">
                  <Botao type="button" variante="secundario" onClick={() => irPara(passo - 1)} aria-label="Voltar">
                    <ArrowLeft aria-hidden />
                    <span className="hidden sm:inline">Voltar</span>
                  </Botao>
                  <Botao
                    type="submit"
                    variante="primario"
                    disabled={enviando}
                    className="flex-1 sm:ml-auto sm:flex-none sm:min-w-56"
                  >
                    {enviando ? (semConta ? "Conferindo…" : rotuloSalvando(saida)) : rotuloSalvar}
                  </Botao>
                </div>
              </div>
              {emNomeDe ? (
                <p className="text-body-sm text-ink-muted">
                  Fica no ar pelo prazo escolhido. Quem se candidatar aparece no painel de {emNomeDe}, que recebe os
                  avisos por e-mail.
                </p>
              ) : equipe ? (
                <p className="text-body-sm text-ink-muted">
                  Quem publicou não recebe aviso da correção. A mudança fica no registro da equipe.
                </p>
              ) : (
                <p className="text-body-sm text-ink-muted">
                  {semConta ? `Depois é só entrar com ${jeitosDeEntrar()}: a vaga vai ao ar na hora. ` : ""}
                  Grátis. Seu WhatsApp só aparece no match. Fica no ar pelo prazo que você escolher, e dá para renovar.
                  Ao publicar, você concorda com as{" "}
                  <Link href="/regras" className="underline">
                    regras do Publike
                  </Link>
                  .
                </p>
              )}
            </section>
          ) : (
            <div id="secao-5" className="flex scroll-mt-24 flex-col gap-6">
              {conteudoDaPublicacao}
              {enviando && !semConta && <AvisoDaSaida saida={saida} vagaNova={!editando && !equipe && !emNomeDe} />}
              <div
                className={`flex flex-col gap-3 sm:flex-row sm:items-center ${passos ? "sticky bottom-0 z-30 -mx-4 border-t border-line bg-surface-100/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none" : ""}`}
              >
                {passos && (
                  <Botao
                    type="button"
                    variante="secundario"
                    onClick={() => irPara(passo - 1)}
                    className="hidden sm:inline-flex"
                  >
                    <ArrowLeft aria-hidden />
                    Voltar
                  </Botao>
                )}
                <Botao type="submit" variante="primario" disabled={enviando} className="sm:min-w-56">
                  {enviando ? (semConta ? "Conferindo…" : rotuloSalvando(saida)) : rotuloSalvar}
                </Botao>
                {emNomeDe ? (
                  <p className="text-body-sm text-ink-muted">
                    Fica no ar pelo prazo escolhido. Quem se candidatar aparece no painel de {emNomeDe}, que recebe os
                    avisos por e-mail.
                  </p>
                ) : equipe ? (
                  <p className="text-body-sm text-ink-muted">
                    Quem publicou não recebe aviso da correção. A mudança fica no registro da equipe.
                  </p>
                ) : (
                  <p className="text-body-sm text-ink-muted">
                    {semConta ? `Depois é só entrar com ${jeitosDeEntrar()}: a vaga vai ao ar na hora. ` : ""}
                    Grátis. Seu WhatsApp só aparece no match. Fica no ar pelo prazo que você escolher, e dá para
                    renovar. Ao publicar, você concorda com as{" "}
                    <Link href="/regras" className="underline">
                      regras do Publike
                    </Link>
                    .
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
        {/* presa embaixo dos passos, da altura da tela: a prévia fica no meio dela. Até 1440 px, termina acima do
            botão do canto (Chat), que fica por cima da coluna da direita */}
        {passos && (palco || previa) && (
          <aside className="hidden lg:sticky lg:top-[9.75rem] lg:block lg:h-[calc(100dvh-16rem)] lg:min-h-[30rem] min-[90rem]:h-[calc(100dvh-12.25rem)]">
            {palco ? palco({ maxPasso, irAoCampo }) : previa}
          </aside>
        )}
      </div>

      {/* a vaga nova que não chegou ao servidor já ficou guardada: recarregar não pergunta. Salvando, também não: a
          saída é a da vaga salva (o Next.js às vezes abre com recarga completa, e a pergunta, cancelada, deixava o
          botão em "Salvando…" para sempre; 12/11/2026) */}
      <AvisoAoSair
        ativo={!enviando && !(estado.semSalvar && !editando && !equipe)}
        mudou={() => jaMudou || mudouDesdeQueAbriu()}
        // sem conta, o que a pessoa escreve já fica no aparelho: fechar a aba não perde nada
        perguntarAoFechar={!semConta}
        titulo={editando || equipe ? "Sair sem salvar as alterações?" : "Sair sem publicar a vaga?"}
        texto={
          editando || equipe
            ? "O que você mudou ainda não foi salvo."
            : semConta
              ? "O que você escreveu fica guardado neste aparelho, mas a vaga só vai ao ar quando você continuar e entrar."
              : "Ela ainda não foi publicada, e o que você preencheu se perde."
        }
        rotuloSalvar={rotuloSalvar}
        rotuloSair={semConta ? "Sair e terminar depois" : undefined}
        podeSalvar={!enviando}
        aoSalvar={() => formulario.current?.requestSubmit()}
      />
    </form>
  );
}

/**
 * O título e os passos no alto. No computador, numa linha só: o título à esquerda e os passos na horizontal
 * (tocar num já aberto volta para ele); no tablet, os passos sem o nome dos outros. No celular, o título com o
 * X para sair, "Passo 2 de 5" e a barra.
 */
function CabecalhoDosPassos({
  titulo,
  passo,
  maxPasso,
  irPara,
  sair,
}: {
  titulo: string | null;
  passo: number;
  maxPasso: number;
  irPara: (n: number) => void;
  /** no celular, o X para sair (o AvisoAoSair pergunta antes, se já escreveu algo) */
  sair: string;
}) {
  const atual = PASSOS_PUBLICAR[passo - 1];
  return (
    <div className="flex w-full flex-col gap-1 sm:gap-2 lg:flex-row lg:items-center lg:gap-10">
      <div className="flex items-center justify-between gap-2">
        {titulo && (
          <h1 className="font-display text-[19px] leading-6 font-bold tracking-[-0.01em] whitespace-nowrap lg:text-[22px] lg:leading-7">
            {titulo}
          </h1>
        )}
        {/* "Sair" escrito e com borda: o X sozinho, cinza, passava batido e a pessoa achava que estava presa */}
        <Link
          href={sair}
          aria-label="Sair sem publicar"
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-pill border border-line-strong bg-surface-200 pr-3.5 pl-2.5 text-label text-ink hover:bg-surface-300 sm:hidden"
        >
          <X aria-hidden className="size-4" />
          Sair
        </Link>
      </div>
      <ol aria-label="Passos para publicar" className="hidden min-w-0 flex-1 items-center sm:flex">
        {PASSOS_PUBLICAR.map((p, k) => {
          const feito = p.numero < passo;
          const agora = p.numero === passo;
          const pode = p.numero <= maxPasso && !agora;
          const marca = (
            <span
              aria-hidden
              className={`grid size-8 shrink-0 place-items-center rounded-pill border-2 text-label ${
                agora
                  ? "border-ink bg-ink text-surface-100"
                  : feito
                    ? "border-cerrado bg-cerrado text-on-cerrado"
                    : "border-line-strong bg-surface-200 text-ink-muted"
              }`}
            >
              {feito ? <Check className="size-4" /> : p.numero}
            </span>
          );
          // no tablet, só o passo de agora diz o nome (os outros, o número; o nome fica para o leitor de tela)
          const nome = <span className={agora ? "" : "sr-only lg:not-sr-only lg:whitespace-nowrap!"}>{p.nome}</span>;
          return (
            <li key={p.numero} className={`flex items-center ${k < PASSOS_PUBLICAR.length - 1 ? "flex-1" : ""}`}>
              {pode ? (
                <button
                  type="button"
                  onClick={() => irPara(p.numero)}
                  className="flex min-h-11 items-center gap-2 text-label whitespace-nowrap hover:underline"
                >
                  {marca}
                  {nome}
                </button>
              ) : (
                <span
                  aria-current={agora ? "step" : undefined}
                  className={`flex min-h-11 items-center gap-2 text-label whitespace-nowrap ${agora ? "" : "text-ink-muted"}`}
                >
                  {marca}
                  {nome}
                </span>
              )}
              {k < PASSOS_PUBLICAR.length - 1 && (
                <span aria-hidden className={`mx-3 h-0.5 min-w-4 flex-1 ${feito ? "bg-cerrado" : "bg-line"}`} />
              )}
            </li>
          );
        })}
      </ol>
      <div className="sm:hidden">
        <p className="text-label">
          Passo {passo} de {TOTAL_PASSOS} · {atual.nome}
          {"opcional" in atual && atual.opcional && <span className="font-normal text-ink-muted"> (opcional)</span>}
        </p>
        <div
          role="progressbar"
          aria-label="Quanto falta"
          aria-valuemin={1}
          aria-valuemax={TOTAL_PASSOS}
          aria-valuenow={passo}
          className="mt-2 h-1.5 overflow-hidden rounded-pill bg-surface-300"
        >
          <span className="block h-full rounded-pill bg-ink" style={{ width: `${(passo / TOTAL_PASSOS) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

/** O horário montado (campo escondido) em texto, para o rascunho que vai à IA. */
function horarioEscrito(json: string) {
  const r = lerHorario(json || null);
  return r.ok && r.horario ? textoDoHorario(r.horario) : null;
}
