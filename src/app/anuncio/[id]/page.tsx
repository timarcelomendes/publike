import { AvisoVideoPedido } from "@/components/video/aviso-video-pedido";
import { ConversaModeracao } from "@/components/conversa-moderacao";
import { minhaConversaModeracao } from "@/lib/servidor/conversa-moderacao";
import { diaADiaDasVagas } from "@/lib/servidor/jeito-de-trabalhar";
import { ITENS_DO_JEITO } from "@/lib/jeito-de-trabalhar";
import { minhaEntrevistaVideo } from "@/lib/servidor/entrevista-video";
import {
  Accessibility,
  Banknote,
  Briefcase,
  Building2,
  Bus,
  Footprints,
  CalendarClock,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Gift,
  GraduationCap,
  ListChecks,
  Lock,
  MessageCircleQuestion,
  MessageCircleReply,
  MapPin,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Users,
  UserCheck,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { ganhosDoBanco, perguntasDoBanco, respostasDoBanco, textoDoGanho } from "@/lib/vaga-extra";
import { grupoAfirmativo } from "@/lib/exigencias";
import {
  avisoDoEstagio,
  compararComEstagio,
  estagioTemRequisito,
  hojeEmBrasilia,
  requisitoDaVaga,
  textoDoEstagio,
} from "@/lib/estagio";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound, redirect } from "next/navigation";
import { DadosEstruturados } from "@/components/dados-estruturados";
import { headers } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { ConviteDasVagasVistas } from "@/components/convite-das-vagas-vistas";
import { PARAMETRO_DA_VOLTA } from "@/lib/vagas-vistas";
import { anunciosNoAr } from "@/lib/servidor/paginas-busca";
import { BarraCurtirCelular } from "@/components/anuncio/barra-curtir-celular";
import { ContarAbertura } from "@/components/anuncio/contar-abertura";
import { ContarImpulso } from "@/components/anuncio/contar-impulso";
import { BotaoCompartilhar } from "@/components/anuncio/compartilhar";
import { QuadroIndicar } from "@/components/anuncio/indicar";
import { AtalhosDaVaga, SecaoComentarios } from "@/components/anuncio/secao-comentarios";
import { DuvidasNaVaga } from "@/components/comunidade/na-vaga";
import { IndicarNaJanela } from "@/components/anuncio/indicar-por-email";
import { codigoDaPessoa } from "@/lib/indicacao";
import { BotaoSeguir } from "@/components/social/botoes";
import { BotaoSalvarVaga } from "@/components/anuncio/salvar-vaga";
import { VerMaisPerto } from "@/components/anuncio/ver-mais";
import { CnpjDoPerfil } from "@/components/cnpj-agencia";
import { BotaoVagaPreenchida } from "@/components/painel/acoes";
import { AceiteWhatsapp } from "@/components/whatsapp/aceite-whatsapp";
import { meuWhatsapp } from "@/lib/acoes/whatsapp";
import { PainelCurtir } from "@/components/anuncio/painel-curtir";
import { desafioDaVaga } from "@/lib/servidor/desafio-dados";
import { SituacaoDaContinua } from "@/components/anuncio/vaga-continua";
import { SelosDeReputacao } from "@/components/selos-de-reputacao";
import { QuadroNoSite } from "@/components/anuncio/candidatar-no-site";
import { QuadroPorEmail } from "@/components/anuncio/candidatar-por-email";
import {
  candidaturaNoSite,
  ehVagaVista,
  nomeDoSiteDeCandidatura,
  soPorEmail,
  whatsappDaVagaVista,
} from "@/lib/candidatura";
import { idasAoSiteDasVagas, minhaIdaAoSite } from "@/lib/servidor/idas-ao-site";
import { fonteDaVaga } from "@/lib/servidor/vaga-vista";
import { EstaVagaESua } from "@/components/anuncio/esta-vaga-e-sua";
import { ListaAvaliacoes, NotaDoProfissional } from "@/components/avaliacoes";
import { MapaArea } from "@/components/mapa/mapa-area";
import { MatchDaVaga, SeloMatch } from "@/components/match-vaga";
import { comoAEmpresaVe } from "@/lib/curriculo-destaque";
import { Aviso, Avatar, Container, Esqueleto, Selo } from "@/components/ui/basicos";
import { BotaoLink, classesBotao } from "@/components/ui/botao";
import { matchComAVaga } from "@/lib/aderencia";
import { minhasAtividades } from "@/lib/servidor/atividades-da-vaga";
import { comFuncaoDasVagas, comFuncoesDoCurriculo } from "@/lib/servidor/funcoes-pelo-contexto";
import { SITE_URL } from "@/lib/config";
import {
  categoria,
  MIN_AVALIACOES,
  descreverAtendimento,
  nomeBeneficio,
  nomeEscolaridade,
  nomeExperiencia,
  nomeJornada,
  nomeModelo,
  nomePcd,
  REGIMES,
  STATUS_ANUNCIO,
  TEXTO_SEGUIR,
} from "@/lib/constantes";
import {
  aceitoEsperandoMeuCurriculo,
  meuInteresse,
  confirmacaoDasVagas,
  selosDasContas,
  responsaveisDasContas,
  contarVisita,
  contatoDoMatch,
  minhaEntrevista,
  listarAvaliacoesDoProcesso,
  listarAvaliacoesPublicas,
  listarMeusBloqueios,
  listarMeusDesfeitos,
  meuCurriculoNaVitrine,
  obterAnuncio,
  obterMeuCurriculo,
  obterMeuPerfil,
  obterNotaDoProcesso,
  obterNotaDoProfissional,
  obterUsuario,
  respostaDeQuemPublica,
  vagasQueRespondemDevagar,
  vagaSalva,
} from "@/lib/dados";
import { comoResponde } from "@/lib/resposta";
import {
  ateQuando,
  formatarLugar,
  formatarValor,
  formatarMesAno,
  primeiro,
  semMarcacao,
  semPrazo,
  rotuloConta,
  rotuloModalidade,
  tempoRelativo,
  nomeDoBairro,
  urlDaFoto,
  urlDaFotoTrabalho,
  valorDoAnuncio,
} from "@/lib/formato";
import { formatarCep } from "@/lib/cep";
import { distanciaKm } from "@/lib/descobrir";
import { deslocamentoCurto, deslocamentos, formatarMinutos } from "@/lib/deslocamento";
import { meusSeguidos } from "@/lib/dados-social";
import { obterLocal } from "@/lib/local";
import { VagasDaVaga } from "@/components/anuncio/vagas-da-vaga";
import { chaveBairro } from "@/lib/regioes";
import { agoraDaRequisicao } from "@/lib/tempo";
import type { AnuncioCompleto, Regime, StatusAnuncio } from "@/lib/tipos";
import { SeloVerificado } from "@/components/selo-verificado";
import { chamadoDaReserva, comecaJaDaVaga, sempreAbertaDaVaga } from "@/lib/servidor/comeca-ja";
import { contatoPorDaVaga } from "@/lib/servidor/contato-por";
import { funcaoDaVaga } from "@/lib/servidor/paginas-funcao";
import { caminhoDaFuncao, tituloDaFuncao } from "@/lib/funcoes-das-paginas";
import { descricaoNaBusca, tituloNaBusca } from "@/lib/titulo-na-busca";
import { destinoDoAnuncioForaDoAr } from "@/lib/servidor/vaga-fora-do-ar";
import { caminhoDaBusca, caminhoDoBairro, caminhoDosBicos, cidadeDoSlug, slugDaCidade } from "@/lib/paginas-busca";
import { anuncioDeQuemSeOferece } from "@/lib/se-oferece";
import { soOlharComoPessoa } from "@/lib/servidor/so-olhar";
import { meusTestesDaVaga, testesDaVaga } from "@/lib/servidor/testes";
import { nomeCurtoDoTeste } from "@/lib/testes";
import { AvisoTesteNaVaga } from "@/components/testes/aviso-teste-na-vaga";
import { TestesParaMim } from "@/components/testes/testes-para-mim";
import { AvisoTriagem } from "@/components/anuncio/aviso-triagem";
import { EstudoDoEstagio } from "@/components/anuncio/estudo-do-estagio";
import { vagaUsaTriagem } from "@/lib/servidor/copiloto";

export async function generateMetadata({ params }: PageProps<"/anuncio/[id]">): Promise<Metadata> {
  const { id } = await params;
  const anuncio = await obterAnuncio(id);
  // vaga que saiu do ar: para as parecidas; sem o anúncio, 404 de verdade (para os robôs, o metadado vem antes da
  // página e a resposta sai com o código certo)
  if (!anuncio) return paraAsParecidasOu404(id);
  // no Google: "Vaga de frentista em Setor Bueno, Goiânia · R$ 2.300" e o convite (claude/plano-alcance-e-cadastros.md)
  const titulo = tituloNaBusca(anuncio);
  const noSite = anuncio.candidatura === "site";
  const vista = noSite ? await fonteDaVaga(anuncio.id) : null;
  const descricao = descricaoNaBusca(
    anuncio,
    !noSite
      ? "publike"
      : vista && ehVagaVista(anuncio.link_candidatura)
        ? "whatsapp"
        : soPorEmail(anuncio.link_candidatura)
          ? "email"
          : "site",
  );
  return {
    title: titulo,
    description: descricao,
    alternates: { canonical: `/anuncio/${id}` },
    // o og:url que o Depurador de compartilhamento da Meta pede (21/12/2026)
    openGraph: { title: titulo, description: descricao, type: "article", url: `/anuncio/${id}` },
    // fora do ar ou preenchida: sai da busca, mas os links (as vagas parecidas) continuam valendo. A vaga vista no
    // Instagram (migração 20280130120000) fica fora do Google: a empresa não publicou no Publike (com o WhatsApp do
    // post ou, sem ele, o link da vaga; migração 20280205130000)
    robots:
      anuncio.status === "ativo" &&
      !anuncio.preenchida_em &&
      !ehVagaVista(anuncio.link_candidatura) &&
      !vista
        ? undefined
        : { index: false, follow: true },
  };
}

/**
 * Anúncio que o visitante não pode ver: se ele já esteve no ar (pausado, encerrado, vencido), vai para as vagas
 * parecidas, com o aviso; se não existe ou nunca foi público, o 404.
 */
async function paraAsParecidasOu404(id: string): Promise<never> {
  const destino = await destinoDoAnuncioForaDoAr(id);
  if (destino) redirect(destino);
  notFound();
}

/** A escolaridade mínima nas categorias que o Google Vagas aceita em `educationRequirements`. */
function credencialDoGoogle(escolaridade: string | null | undefined) {
  if (escolaridade === "medio" || escolaridade === "superior_incompleto") return "high school";
  if (escolaridade === "tecnico") return "professional certificate";
  if (escolaridade === "superior") return "bachelor degree";
  if (escolaridade === "pos") return "postgraduate degree";
  return null;
}

export default function PaginaAnuncio({ params, searchParams }: PageProps<"/anuncio/[id]">) {
  return (
    <Suspense fallback={<EsqueletoAnuncio />}>
      <DetalheAnuncio params={params} searchParams={searchParams} />
    </Suspense>
  );
}

// Um par da lista: dentro do <dl>, só um <div> com o <dt> e o <dd> (o ícone vai no <dt>, ao lado), para o
// leitor de tela ler "Onde é: Setor Sul" (com o ícone num invólucro à parte, a lista não valia)
function Fato({ icone: Icone, rotulo, children }: { icone: LucideIcon; rotulo: string; children: ReactNode }) {
  return (
    <div className="relative min-h-10 pl-[52px]">
      <dt className="text-body-sm text-ink-muted">
        <span
          aria-hidden
          className="absolute top-0 left-0 flex size-10 items-center justify-center rounded-pill bg-surface-300 text-ink"
        >
          <Icone className="size-5" />
        </span>
        {rotulo}
      </dt>
      <dd className="text-label text-ink">{children}</dd>
    </div>
  );
}

/** Dados estruturados para o Google mostrar a vaga na busca de empregos. */
function dadosVaga(a: AnuncioCompleto) {
  const tipos: Record<string, string> = {
    clt: "FULL_TIME",
    aprendiz: "PART_TIME",
    estagio: "INTERN",
    trainee: "FULL_TIME",
    temporario: "TEMPORARY",
    intermitente: "PART_TIME",
    diaria: "PER_DIEM",
    freelance: "CONTRACTOR",
    produtividade: "OTHER",
    autonomo: "CONTRACTOR",
    pj: "CONTRACTOR",
    outro: "OTHER",
  };
  const unidades: Record<string, string> = { hora: "HOUR", dia: "DAY", semana: "WEEK", mes: "MONTH" };
  return {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: a.titulo,
    description: a.descricao.replace(/\n/g, "<br>"),
    datePosted: a.criado_em,
    ...(semPrazo(a.expira_em) ? {} : { validThrough: a.expira_em }),
    employmentType:
      a.jornada === "meio_periodo" && a.regime === "clt" ? "PART_TIME" : (tipos[a.regime ?? "outro"] ?? "OTHER"),
    // vaga de agência: quem contrata é a empresa (ou "confidencial"), não a agência
    hiringOrganization: {
      "@type": "Organization",
      name: a.contratante ?? (a.contratante_confidencial ? "Confidencial" : a.autor_nome),
      // quem publicou é quem contrata: o perfil público dele no Publike
      ...(!a.contratante && !a.contratante_confidencial ? { sameAs: `${SITE_URL}/perfil/${a.autor_id}` } : {}),
      // o logo ao lado da vaga no Google Vagas: a foto de quem publicou, quando é quem contrata
      ...(!a.contratante && !a.contratante_confidencial && a.autor_foto && a.autor_tipo !== "pessoa"
        ? { logo: urlDaFoto(a.autor_foto) }
        : {}),
    },
    identifier: { "@type": "PropertyValue", name: "Publike", value: a.id },
    occupationalCategory: categoria(a.categoria).nome,
    industry: categoria(a.categoria).nome,
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        // sem o endereço exato, o bairro (17/11/2026: o Search Console avisava "streetAddress não encontrado" em quase
        // todas as vagas; o bairro ajuda o Google Vagas a mostrar a vaga para quem busca perto)
        ...(a.local_exato && a.endereco
          ? { streetAddress: a.endereco }
          : a.bairro && a.bairro !== a.cidade
            ? { streetAddress: a.bairro }
            : {}),
        ...(a.local_exato && a.cep ? { postalCode: a.cep } : {}),
        addressLocality: a.cidade,
        addressRegion: "GO",
        addressCountry: "BR",
      },
    },
    directApply: false,
    url: `${SITE_URL}/anuncio/${a.id}`,
    ...(a.modelo === "remoto"
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "State", name: "Goiás" } }
      : {}),
    ...(a.experiencia === "sem" ? { experienceRequirements: "no requirements" } : {}),
    ...(a.experiencia && a.experiencia !== "sem"
      ? {
          experienceRequirements: {
            "@type": "OccupationalExperienceRequirements",
            monthsOfExperience: { "6_meses": 6, "1_ano": 12, "2_anos": 24 }[a.experiencia] ?? 0,
          },
        }
      : {}),
    // o Google só aceita as categorias dele (o Search Console avisava "Valor de enumeração inválido" com "Ensino médio
    // completo"; 24/11/2026): o fundamental e o médio incompleto ficam de fora
    ...(credencialDoGoogle(a.escolaridade_minima)
      ? {
          educationRequirements: {
            "@type": "EducationalOccupationalCredential",
            credentialCategory: credencialDoGoogle(a.escolaridade_minima),
          },
        }
      : {}),
    // comissão, bônus, gorjeta...: o Google mostra junto do salário
    ...(ganhosDoBanco(a.ganhos_extras, a.comissao).length
      ? { incentiveCompensation: ganhosDoBanco(a.ganhos_extras, a.comissao).map(textoDoGanho).join("; ") }
      : {}),
    ...(a.pagamento_valor != null && a.pagamento_unidade && unidades[a.pagamento_unidade]
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: "BRL",
            value:
              a.pagamento_ate != null
                ? {
                    "@type": "QuantitativeValue",
                    minValue: a.pagamento_valor,
                    maxValue: a.pagamento_ate,
                    unitText: unidades[a.pagamento_unidade],
                  }
                : { "@type": "QuantitativeValue", value: a.pagamento_valor, unitText: unidades[a.pagamento_unidade] },
          },
        }
      : {}),
  };
}

async function DetalheAnuncio({
  params,
  searchParams,
}: {
  params: PageProps<"/anuncio/[id]">["params"];
  searchParams: PageProps<"/anuncio/[id]">["searchParams"];
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [anuncio, usuario, seguidos] = await Promise.all([obterAnuncio(id), obterUsuario(), meusSeguidos()]);
  if (!anuncio) return paraAsParecidasOu404(id);
  // a vaga confidencial de empresa (migração 20271230120000): para quem vê de fora, o banco não diz quem publicou
  // (sem o autor_id, o nome é "Empresa confidencial" e nada leva ao perfil, aos selos ou às avaliações dela)
  const autorId = anuncio.autor_id;
  const confidencial = autorId === null;

  const agora = await agoraDaRequisicao();
  const dono = usuario?.id === anuncio.autor_id;
  // empresa vendo como pessoa ("só olhar"): a própria vaga aparece como as pessoas veem
  const proprio = dono && !(await soOlharComoPessoa());
  const [contato, entrevista] =
    anuncio.minha_curtida === "match"
      ? await Promise.all([contatoDoMatch(anuncio.id), minhaEntrevista(anuncio.id)])
      : [null, null];
  if (!dono && anuncio.tipo === "vaga") await contarVisita(anuncio.id, (await headers()).get("user-agent"));
  // match desfeito: dá para curtir de novo, a não ser que quem publicou tenha bloqueado
  const desfeito =
    anuncio.minha_curtida === "desfeito"
      ? await Promise.all([listarMeusDesfeitos(), listarMeusBloqueios()]).then(([d, b]) => {
          const item = d.get(anuncio.id);
          return item ? { ...item, bloqueadoPeloOutro: autorId ? Boolean(b.get(autorId)?.ele) : false } : null;
        })
      : null;
  const paraQuemProcura = usuario && !proprio && anuncio.tipo === "vaga";
  // comércio, empresa ou agência na vaga de outra empresa: sem o "Quero esta vaga" (04/12/2026,
  // claude/plano-redesenho-para-o-publico.md, item 2); quem já tinha se candidatado continua vendo a candidatura
  const deEmpresa =
    anuncio.tipo === "vaga" &&
    usuario !== null &&
    !dono &&
    !anuncio.minha_curtida &&
    !(await soOlharComoPessoa()) &&
    ((await obterMeuPerfil().catch(() => null))?.tipo ?? "pessoa") !== "pessoa";
  const curriculo = paraQuemProcura ? await obterMeuCurriculo() : null;
  const temCurriculo = paraQuemProcura ? curriculo !== null : null;
  // sem currículo: o currículo em três toques no quadro pede o bairro só se o perfil não tem (MiniCurriculo)
  const semBairro =
    temCurriculo === false ? !(await obterMeuPerfil().catch(() => null))?.bairro?.trim() : false;
  // o Desafio Publike depois do "Quero esta vaga": a situação da semana da mesma função, se ainda não respondeu
  const desafio =
    paraQuemProcura && anuncio.minha_curtida === "pendente" ? await desafioDaVaga(anuncio.titulo) : null;
  // à mostra na aba Talentos: no contato direto, o link do currículo vai na mensagem do WhatsApp
  const curriculoNaVitrine = curriculo ? await meuCurriculoNaVitrine().catch(() => false) : false;
  // o % de match com o currículo (com pouco para comparar, não aparece)
  const perfil = curriculo ? await obterMeuPerfil().catch(() => null) : null;
  // só conta de pessoa (como a lista, em quemProcura): empresa não tem % de match
  // o % pelo contexto: a função que a IA leu de cada experiência e da vaga (cópias; o currículo não muda)
  const quem =
    curriculo && perfil?.tipo === "pessoa"
      ? {
          curriculo: await comFuncoesDoCurriculo(curriculo),
          cidade: perfil.cidade,
          bairro: perfil.bairro,
          // se fazia as mesmas atividades desta e das parecidas (a IA leu; migração 20270831120000)
          atividadesPorVaga: await minhasAtividades(),
        }
      : null;
  const match = quem ? matchComAVaga((await comFuncaoDasVagas([anuncio]))[0], quem, agora) : null;
  // quem publicou já aceitou e falta o currículo (vaga que pede): o próximo passo é mandar
  const aceita =
    anuncio.minha_curtida === "pendente" && anuncio.pede_curriculo && (await aceitoEsperandoMeuCurriculo(anuncio.id));
  // demonstrou interesse sem currículo: ainda não é candidatura (migração 20271212120000)
  const interesse =
    anuncio.minha_curtida === "pendente" && anuncio.pede_curriculo && Boolean(await meuInteresse(anuncio.id));
  // a vaga sempre aberta (migração 20271017120000): curtir é entrar na reserva; na reserva, se a empresa já chamou
  const reserva = anuncio.tipo === "vaga" && (await sempreAbertaDaVaga(anuncio.id));
  const chamadaEm =
    anuncio.minha_curtida === "reserva" && usuario ? await chamadoDaReserva(anuncio.id, usuario.id) : null;
  const lugar = formatarLugar(anuncio.bairro, anuncio.cidade);
  const valor = valorDoAnuncio(anuncio);
  const vaga = anuncio.tipo === "vaga";
  // publicado como vaga por quem se oferece ("Sou freelancer…"): fora do Google Vagas, com o caminho para as vagas de
  // freela e diária da região (13/12/2026; claude/plano-posicionamento-nas-buscas.md)
  const seOferece = vaga && anuncioDeQuemSeOferece(anuncio);
  const novo = agora - new Date(anuncio.criado_em).getTime() < 48 * 3600 * 1000;
  const status = anuncio.status as StatusAnuncio;
  // a vaga afirmativa e a natureza da atividade, declaradas pela empresa com o aceite (migração 20271121120000)
  const afirmativa = vaga ? grupoAfirmativo(anuncio.afirmativa) : null;
  const naturezaEscrita = vaga ? (anuncio.natureza_da_atividade ?? "").trim() : "";
  const natureza = naturezaEscrita && (/[.!?…]$/.test(naturezaEscrita) ? naturezaEscrita : `${naturezaEscrita}.`);
  // com a moderação (em análise ou removido): quem publicou conversa com a equipe aqui (migração 20270405120000)
  const comModeracao = status === "em_analise" || status === "removido";
  const conversaModeracao = proprio && comModeracao ? await minhaConversaModeracao(anuncio.id) : [];
  // vaga recém-publicada: quem ainda não ligou o WhatsApp vê a pergunta (Marcelo, 17/11: "perguntar ao criar a vaga")
  const whatsappAoPublicar =
    proprio && vaga && status === "ativo" && primeiro(sp.publicado) === "1" ? await meuWhatsapp() : null;
  const fotos = anuncio.fotos.map((f) => urlDaFotoTrabalho(f)).filter((u): u is string => Boolean(u));
  // na vaga, a nota do processo seletivo de quem contrata (anônima; migração 20270928120000)
  const [nota, avaliacoes] = !autorId
    ? [{ media: null, total: 0 }, []]
    : vaga
      ? await Promise.all([obterNotaDoProcesso(autorId), listarAvaliacoesDoProcesso(autorId)])
      : await Promise.all([obterNotaDoProfissional(autorId), listarAvaliacoesPublicas(autorId)]);
  const primeiroNome = anuncio.autor_nome.split(" ")[0];
  // pessoa pelo primeiro nome; comércio, empresa e agência pelo nome inteiro
  const nomeParaSeguir = anuncio.autor_tipo === "pessoa" ? primeiroNome : anuncio.autor_nome;
  const salva = vaga && usuario && !proprio ? await vagaSalva(anuncio.id) : false;
  const comecaJa = vaga && anuncio.status === "ativo" && !anuncio.preenchida_em && (await comecaJaDaVaga(anuncio.id));
  // a vaga ainda está aberta? A confirmação de quem publicou ou o "Ainda está aberta?" (migração 20271003120000); e os
  // selos de quem publicou: "Responde rápido", "Bem avaliada", "Contratou pelo Publike" (migração 20271004120000)
  // e quem publicou, com o CPF conferido: "Publicado por Marcelo M." (migrações 20271029120000 e 20271101120000)
  const [continua, selos, responsavel] = await Promise.all([
    vaga && !proprio && anuncio.status === "ativo" && !anuncio.preenchida_em
      ? confirmacaoDasVagas([anuncio.id]).then((m) => m.get(anuncio.id) ?? null)
      : Promise.resolve(null),
    vaga && autorId ? selosDasContas([autorId]).then((m) => m.get(autorId) ?? null) : Promise.resolve(null),
    vaga && autorId
      ? responsaveisDasContas([autorId]).then((m) => m.get(autorId) ?? null)
      : Promise.resolve(null),
  ]);
  // depois do match, só pelo chat do Publike (sem o contato de quem publicou; claude/plano-so-chat-ou-whatsapp.md)
  const soChat = vaga && !proprio && (await contatoPorDaVaga(anuncio.id)) === "chat";
  // quanto quem publicou costuma responder as curtidas (só com 5 curtidas ou mais)
  const resposta =
    vaga && !proprio && autorId
      ? ((await respostaDeQuemPublica([autorId]).catch(() => null))?.get(autorId) ?? null)
      : null;
  // o prazo da resposta passou com gente esperando (migração 20271205120000): "Responde devagar", no lugar do de sempre
  const devagar = vaga && !proprio ? (await vagasQueRespondemDevagar([anuncio.id])).has(anuncio.id) : false;
  const responde = devagar
    ? {
        texto: "Responde devagar: há candidatos esperando o retorno desta vaga há mais de uma semana.",
        bom: false,
      }
    : resposta
      ? comoResponde(resposta, true)
      : null;
  const agencia = anuncio.autor_tipo === "agencia";
  // tempo de casa até o trabalho (só com o CEP de casa: o ponto da pessoa)
  const local = vaga && !proprio ? await obterLocal() : null;
  // arredondada a 0,1 km, como a distância da lista (buscar_anuncios): o mesmo tempo nas duas
  const kmDeCasa = local?.ponto
    ? Math.round(distanciaKm(local.ponto.lat, local.ponto.lng, anuncio.lat, anuncio.lng) * 10) / 10
    : null;
  const comoChegar = `https://www.google.com/maps/dir/?api=1&destination=${anuncio.lat},${anuncio.lng}&travelmode=transit`;
  const temContratante = vaga && (anuncio.contratante !== null || anuncio.contratante_confidencial);
  const beneficios = [
    ...anuncio.beneficios_lista.flatMap((b) => nomeBeneficio(b) ?? []),
    ...(anuncio.beneficios ? [anuncio.beneficios] : []),
  ];
  const perguntas = vaga ? perguntasDoBanco(anuncio.perguntas) : [];
  const ganhos = vaga ? ganhosDoBanco(anuncio.ganhos_extras, anuncio.comissao) : [];
  // o estágio: quem pode se candidatar (migração 20271120120000) toma o lugar da escolaridade
  const estagio = vaga ? requisitoDaVaga(anuncio) : null;
  // o estágio e o currículo de quem vê (02/12/2026): sem o período, a pergunta; não combinando, o aviso antes de se
  // candidatar (dá para seguir). Depois do match, nada.
  const hoje = hojeEmBrasilia(agora);
  const doEstagio = estagio && curriculo ? compararComEstagio(estagio, curriculo, hoje) : null;
  const avisoDoEstudo =
    estagio && doEstagio && anuncio.minha_curtida !== "match" ? avisoDoEstagio(doEstagio, estagio) : null;
  // o contato direto do estágio só vale para quem pode ser estagiário (migração 20271213120000, privado.pode_estagiar):
  // o resto vira candidatura comum, e a empresa decide (04/12/2026, Marcelo: "tem que ajustar")
  const estagioAbreContato = !doEstagio || doEstagio.resultado === "sim" || doEstagio.resultado === "talvez";
  // quem não estuda nada agora não se candidata ao estágio (a mesma migração; Marcelo: "é uma condição legal"): no lugar
  // do botão, o porquê, até dizer que voltou a estudar
  const naoEstuda =
    Boolean(doEstagio && (doEstagio.motivo === "formado" || doEstagio.motivo === "sem_estudo")) &&
    anuncio.minha_curtida == null;
  const requisitos = [
    anuncio.escolaridade_minima && !estagio ? `${nomeEscolaridade(anuncio.escolaridade_minima)}` : null,
    nomeExperiencia(anuncio.experiencia),
    anuncio.cnh ? `CNH ${anuncio.cnh}` : null,
  ].filter((r): r is string => Boolean(r));

  // como é o dia a dia (o jeito de trabalhar, migração 20270309120000)
  const diaADia = vaga ? ((await diaADiaDasVagas([anuncio.id])).get(anuncio.id) ?? []) : [];
  const nomesDoDiaADia = ITENS_DO_JEITO.filter((i) => diaADia.includes(i.id)).map((i) => i.vaga);
  // os testes Publike da vaga (migração 20261204120000): quem curtiu faz por aqui
  const testes = vaga ? await testesDaVaga(anuncio.id) : [];
  const meusTestes =
    testes.length && paraQuemProcura && (anuncio.minha_curtida === "pendente" || anuncio.minha_curtida === "match")
      ? await meusTestesDaVaga(anuncio.id)
      : null;
  const caixaDeTestes = meusTestes ? <TestesParaMim anuncioId={anuncio.id} testes={testes} meus={meusTestes} /> : null;
  // a entrevista em vídeo que a empresa pediu (migração 20270105120000)
  const meuVideo =
    vaga && paraQuemProcura && (anuncio.minha_curtida === "pendente" || anuncio.minha_curtida === "match")
      ? await minhaEntrevistaVideo(anuncio.id)
      : null;
  const caixaDeVideo = meuVideo ? <AvisoVideoPedido anuncioId={anuncio.id} e={meuVideo} /> : null;
  // a empresa usa a Triagem com IA: quem vê a vaga (e se candidata) fica sabendo (migração 20261226120000)
  // (fora a vaga que recebe no site da empresa ou no WhatsApp do post: lá não há curtida para a IA comparar)
  const avisoTriagem =
    vaga && !proprio && !candidaturaNoSite(anuncio) && (await vagaUsaTriagem(anuncio.id)) ? <AvisoTriagem /> : null;
  // a candidatura no site da empresa (migração 20270513120000): no lugar do Curtir, o botão para o site dela
  const linkNoSite = vaga && candidaturaNoSite(anuncio) ? (anuncio.link_candidatura ?? null) : null;
  const idaEm = linkNoSite && usuario && !proprio ? await minhaIdaAoSite(anuncio.id) : null;
  const idas = linkNoSite && proprio ? ((await idasAoSiteDasVagas([anuncio.id])).get(anuncio.id) ?? null) : null;
  // a vaga vista no Instagram (migração 20280130120000): o @ da página, o post e o WhatsApp com a mensagem pronta. O
  // post sem WhatsApp (migração 20280205130000) leva para o link da vaga, como a candidatura no site da empresa
  const fonte = linkNoSite ? await fonteDaVaga(anuncio.id) : null;
  const vista =
    linkNoSite && fonte
      ? {
          ...fonte,
          de: anuncio.contratante ?? `@${fonte.handle}`,
          whatsapp: ehVagaVista(linkNoSite)
            ? whatsappDaVagaVista(linkNoSite, anuncio.titulo, `${SITE_URL}/anuncio/${anuncio.id}`)
            : null,
        }
      : null;

  // o post que pede o currículo por e-mail (migração 20280213120000): sozinho, ou junto do WhatsApp ou do site
  const porEmail = vista?.email
    ? {
        anuncioId: anuncio.id,
        funcao: anuncio.titulo,
        url: `${SITE_URL}/anuncio/${anuncio.id}`,
        email: vista.email,
        assunto: vista.assunto ?? null,
        logado: usuario !== null,
        temCurriculo,
      }
    : null;
  const soEmail = porEmail !== null && soPorEmail(linkNoSite);
  const botaoDaVaga = vista?.whatsapp
    ? "Chamar a empresa no WhatsApp"
    : soEmail
      ? "Mandar currículo por e-mail"
      : "Candidatar no site da empresa";

  const quadroAcao = (sufixo: string) =>
    proprio && linkNoSite ? (
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
        <p className="font-display text-h3">Este anúncio é seu</p>
        <p className="text-body-sm text-ink-muted">
          {vista?.whatsapp
            ? "A vaga foi vista no Instagram: quem procura fala direto com a empresa, no WhatsApp do post."
            : soEmail
              ? "A vaga foi vista no Instagram: quem procura manda o currículo no e-mail do post."
              : "A candidatura é no site da empresa: o botão “Candidatar no site da empresa” leva quem procura para lá."}
        </p>
        <p className="text-body">
          {idas && idas.total > 0 ? (
            <>
              <strong className="font-semibold tabular-nums">{idas.total}</strong>{" "}
              {idas.total === 1 ? "clique" : "cliques"} em “{botaoDaVaga}”
              <span className="block text-body-sm text-ink-muted">{idas.semana} nos últimos 7 dias</span>
            </>
          ) : (
            `Ninguém clicou em “${botaoDaVaga}” ainda.`
          )}
        </p>
        {!soEmail && (
          <a href={linkNoSite} target="_blank" rel="noopener noreferrer" className={classesBotao("secundario")}>
            {vista?.whatsapp ? "Abrir o WhatsApp da vaga" : "Abrir a vaga no site"}
            <ExternalLink aria-hidden />
          </a>
        )}
        <BotaoLink href={`/painel/anuncio/${anuncio.id}/editar`}>Editar anúncio</BotaoLink>
        {(anuncio.status === "ativo" || anuncio.status === "pausado") && (
          <BotaoVagaPreenchida id={anuncio.id} preenchida={Boolean(anuncio.preenchida_em)} />
        )}
      </div>
    ) : proprio ? (
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
        <p className="font-display text-h3">{vaga ? "Este anúncio é seu" : "Este serviço é seu"}</p>
        <p className="text-body-sm text-ink-muted">
          {vaga
            ? "Veja quem curtiu e aceite para dar match."
            : "Veja quem quer contratar você e aceite para dar match."}
        </p>
        <BotaoLink href={`/painel/anuncio/${anuncio.id}`} variante="sucesso">
          {vaga ? "Ver quem curtiu" : "Ver pedidos"}
        </BotaoLink>
        <BotaoLink href={vaga ? `/painel/anuncio/${anuncio.id}/editar` : "/painel/servicos"}>
          {vaga ? "Editar anúncio" : "Editar meus serviços"}
        </BotaoLink>
        {vaga && (anuncio.status === "ativo" || anuncio.status === "pausado") && (
          <BotaoVagaPreenchida id={anuncio.id} preenchida={Boolean(anuncio.preenchida_em)} />
        )}
      </div>
    ) : anuncio.preenchida_em && anuncio.minha_curtida !== "match" ? (
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
        <p className="flex items-center gap-2 font-display text-h3">
          <UserCheck aria-hidden className="size-5 text-cerrado-text" />
          Vaga preenchida
        </p>
        <p className="text-body-sm text-ink-muted">
          {anuncio.autor_nome || "Quem publicou"} já achou quem procurava
          {anuncio.minha_curtida ? ". Obrigado pelo seu interesse!" : "."} Tem outras vagas perto de você.
        </p>
        <BotaoLink href="/?tipo=vaga" variante="primario">
          Ver vagas perto de mim
        </BotaoLink>
      </div>
    ) : deEmpresa ? (
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
        <p className="font-display text-h3">Vaga de outra empresa</p>
        <p className="text-body-sm text-ink-muted">
          Quem procura trabalho se candidata por aqui. Para receber candidatos, publique a vaga da sua empresa.
        </p>
        <BotaoLink href="/publicar" variante="primario">
          Publicar uma vaga
        </BotaoLink>
        <BotaoLink href="/painel">Abrir o painel</BotaoLink>
      </div>
    ) : naoEstuda ? (
      // o botão apagado (04/12/2026, Marcelo: "mostrar o botão desabilitado não é melhor"): quem vê entende que é aqui que
      // se candidata, e por que ainda não dá
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
        <p className="font-display text-h3">Quer se candidatar?</p>
        <button
          type="button"
          disabled
          data-acao-principal
          className="inline-flex min-h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-pill bg-surface-300 px-5 text-label text-ink-muted"
        >
          <Lock aria-hidden className="size-4" />
          Quero esta vaga
        </button>
        <p className="text-body-sm text-ink-muted">
          <span className="font-semibold text-ink">Só para quem está estudando.</span> Pela Lei do Estágio, só quem
          estuda pode ser estagiário. Voltou a estudar? Diga e o botão é liberado.
        </p>
        <a
          href="#aviso-do-estudo"
          className="inline-flex min-h-11 items-center justify-center rounded-pill border border-line-strong px-4 text-label text-ink hover:bg-surface-300"
        >
          Voltei a estudar
        </a>
      </div>
    ) : linkNoSite ? (
      <div className="flex flex-col gap-4">
        {porEmail && vista && soEmail ? (
          <QuadroPorEmail {...porEmail} de={vista.de} idaEm={idaEm} />
        ) : (
          <QuadroNoSite
            anuncioId={anuncio.id}
            link={linkNoSite}
            site={nomeDoSiteDeCandidatura(linkNoSite)}
            logado={usuario !== null}
            idaEm={idaEm}
            area={categoria(anuncio.categoria).nome}
            whatsapp={
              vista?.whatsapp ? { link: vista.whatsapp, de: vista.de, funcao: anuncio.titulo, site: vista.site } : null
            }
            temCurriculo={temCurriculo}
            porEmail={porEmail}
          />
        )}
        {vista && anuncio.status === "ativo" && (
          <EstaVagaESua anuncioId={anuncio.id} codigo={vista.codigo} peloSite={!vista.whatsapp} />
        )}
      </div>
    ) : (
      <PainelCurtir
        idCampo={`mensagem-curtida-${sufixo}`}
        anuncioId={anuncio.id}
        titulo={anuncio.titulo}
        tipo={anuncio.tipo}
        status={anuncio.minha_curtida}
        mensagem={anuncio.minha_mensagem}
        logado={usuario !== null}
        contato={contato}
        pedeCurriculo={anuncio.pede_curriculo}
        temCurriculo={temCurriculo}
        semBairro={semBairro}
        curriculoNaVitrine={curriculoNaVitrine}
        aceita={aceita}
        interesse={interesse}
        usuarioId={usuario?.id ?? null}
        autorNome={anuncio.autor_nome}
        desfeito={desfeito}
        perguntas={perguntas}
        minhasRespostas={respostasDoBanco(anuncio.minhas_respostas)}
        pedirRespostas={primeiro(sp.responder) === "1"}
        continuarCurtida={primeiro(sp.curtir) === "1" || primeiro(sp.curtir) === "auto"}
        // voltou da folha de entrar (claude/plano-curtir-sem-pagina-de-entrar.md): a curtida sai sozinha
        curtirSozinho={primeiro(sp.curtir) === "auto"}
        autorId={anuncio.autor_id}
        entrevista={entrevista}
        contatoDireto={anuncio.contato_direto && anuncio.status === "ativo" && estagioAbreContato}
        soChat={soChat}
        reserva={reserva}
        chamadaEm={chamadaEm}
        desafio={desafio}
        comoTeVe={comoAEmpresaVe(match)}
      />
    );

  return (
    <Container className="py-6 sm:py-8">
      {/* conta a abertura para "Mais relevantes" (não conta quem publicou: o banco confere) */}
      {anuncio.status === "ativo" && <ContarAbertura anuncioId={anuncio.id} />}
      {anuncio.tipo === "vaga" && <ContarImpulso anuncioId={anuncio.id} />}
      {/* vaga preenchida sai do Google para Vagas (o Google pede para tirar as vagas fechadas), e o anúncio de quem se
          oferece não entra (a regra do Google Vagas é só vaga de verdade) */}
      {vaga && anuncio.status === "ativo" && !anuncio.preenchida_em && !seOferece && !vista && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosVaga(anuncio)).replace(/</g, "\\u003c") }}
        />
      )}

      <VerMaisPerto tipo={vaga ? "vaga" : "servico"} />

      {seOferece && !proprio && cidadeDoSlug(slugDaCidade(anuncio.cidade)) && (
        <Aviso tipo="info" className="mt-4" titulo={`Procurando trabalho de freela ou diária em ${anuncio.cidade}?`}>
          {/* um parágrafo só: no Aviso, cada filho vira uma linha */}
          <p>
            Este anúncio é de uma pessoa oferecendo o próprio trabalho. As vagas de freela, diária e temporárias da
            região estão em{" "}
            <Link href={caminhoDosBicos(anuncio.cidade)} className="font-semibold underline underline-offset-2">
              Vagas de freelancer e diárias em {anuncio.cidade}
            </Link>
            .
          </p>
        </Aviso>
      )}

      {primeiro(sp.publicado) === "1" &&
        (status === "ativo" ? (
          <>
            <Aviso tipo="sucesso" className="mt-4" titulo="Seu anúncio está no ar!">
              Ele fica no ar pelo prazo que você escolheu e pode ser renovado. Quando alguém curtir, você recebe um aviso e
              vê a pessoa no seu painel. Preencheu a vaga? Marque como preenchida no painel.
            </Aviso>
            {whatsappAoPublicar?.pode && !whatsappAoPublicar.aceito && (
              <div className="mt-3">
                <AceiteWhatsapp
                  inicial={whatsappAoPublicar}
                  origem="publicar"
                  rotulo="Receber os candidatos novos pelo WhatsApp"
                  esconderSeAceito
                  cartao={{ vaga: anuncio.titulo, empresa: anuncio.autor_nome }}
                />
              </div>
            )}
          </>
        ) : (
          // salvou, mas ainda não está para todo mundo (o aviso logo abaixo diz por quê)
          <Aviso tipo="sucesso" className="mt-4" titulo="Anúncio salvo." />
        ))}
      {/* o Teste Prático que entrou na vaga ao publicar (?teste=1): qual é e como tirar */}
      {primeiro(sp.publicado) === "1" && primeiro(sp.teste) === "1" && proprio && (
        <AvisoTesteNaVaga anuncioId={anuncio.id} titulo={testes[0]?.titulo ?? null} />
      )}
      {/* tocou em Publicar de novo com o mesmo anúncio: o banco não deixa sair repetido e traz para cá */}
      {primeiro(sp.repetido) === "1" && proprio && (
        <Aviso tipo="info" className="mt-4" titulo="Este anúncio já estava publicado">
          Você tocou em Publicar de novo com o mesmo texto. Para não sair repetido, trouxemos você ao que já está no
          Publike. Quer mudar algo? Toque em Editar.
        </Aviso>
      )}
      {primeiro(sp.salvo) === "1" && <Aviso tipo="sucesso" className="mt-4" titulo="Alterações salvas." />}
      {primeiro(sp.triagem) === "0" && proprio && (
        <Aviso tipo="alerta" className="mt-4" titulo="As respostas da triagem não salvaram">
          O resto do anúncio está salvo. Abra Editar, confira as perguntas da triagem e salve de novo. A equipe do
          Publike já foi avisada.
        </Aviso>
      )}
      {proprio && status !== "ativo" && (
        <Aviso tipo="alerta" className="mt-4" titulo={`Este anúncio está: ${STATUS_ANUNCIO[status]?.nome ?? status}`}>
          {status === "em_analise" && natureza
            ? "A equipe do Publike confere a natureza da atividade que você explicou e, conferida, libera a vaga"
            : vista && status === "encerrado"
              ? "Quem encerrou foi a equipe ou alguém que tocou em “Tirar do ar” nesta página (veja em Admin › Vagas " +
                "vistas › Esta vaga é sua?)"
              : STATUS_ANUNCIO[status]?.ajuda}
          . Só você consegue ver esta página agora.
        </Aviso>
      )}
      {/* a vaga confidencial da empresa, para quem publicou: como os outros veem (migração 20271230120000) */}
      {proprio && vaga && anuncio.contratante_confidencial && !agencia && (
        <Aviso tipo="info" className="mt-4" titulo="Vaga confidencial">
          Quem procura vaga vê “Empresa confidencial”, sem o nome, o logo, o CNPJ e o endereço, e a vaga não aparece no
          seu perfil. O nome aparece só para quem você aceitar ou convidar.
        </Aviso>
      )}
      {proprio && comModeracao && (
        <div className="mt-4">
          <ConversaModeracao anuncioId={anuncio.id} mensagens={conversaModeracao} lado="autor" status={status} />
        </div>
      )}

      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <article className="min-w-0">
          <div className="flex flex-wrap gap-2">
            {match && <SeloMatch match={match} />}
            {novo && <Selo variante="novo">Novo</Selo>}
            <Selo>{rotuloModalidade(anuncio.tipo, anuncio.regime)}</Selo>
            {vaga && agencia && (
              <Selo variante="aviso">
                <Building2 aria-hidden />
                Vaga de agência
              </Selo>
            )}
            {vaga && anuncio.pcd && (
              <Selo>
                <Accessibility aria-hidden />
                {nomePcd(anuncio.pcd)}
              </Selo>
            )}
            {/* declarada pela empresa, com o aceite (exigencias.ts; migração 20271121120000) */}
            {vaga && afirmativa && (
              <Selo title="A empresa declarou a vaga afirmativa: ela amplia o acesso desse grupo ao trabalho.">
                <Users aria-hidden />
                Vaga afirmativa para {afirmativa.texto}
              </Selo>
            )}
            <Selo variante="contorno">{categoria(anuncio.categoria).nome}</Selo>
            {vaga && anuncio.pede_curriculo && (
              <Selo variante="contorno">
                <FileText aria-hidden />
                Pede currículo
              </Selo>
            )}
            {vaga && anuncio.preenchida_em && (
              <Selo variante="aviso">
                <UserCheck aria-hidden />
                Vaga preenchida
              </Selo>
            )}
            {comecaJa && (
              <Selo variante="aviso">
                <CalendarClock aria-hidden />
                Começa já
              </Selo>
            )}
            {anuncio.contato_direto && anuncio.status === "ativo" && !anuncio.preenchida_em && (
              <Selo variante="match">
                <Zap aria-hidden />
                Contato direto
              </Selo>
            )}
            {vista ? (
              <Selo variante="contorno">
                <Eye aria-hidden />
                Vista no Instagram
              </Selo>
            ) : (
              linkNoSite && (
                <Selo variante="contorno">
                  <ExternalLink aria-hidden />
                  Candidatura no site da empresa
                </Selo>
              )
            )}
          </div>
          <h1 className="mt-3 text-h2 sm:text-h1">{anuncio.titulo}</h1>
          {vista ? (
            // a vaga vista no Instagram: a empresa do post no lugar de quem publicou, e de onde veio num cartão só
            <div className="mt-3 flex flex-col gap-2">
              {anuncio.contratante && <p className="text-body font-semibold text-ink">{anuncio.contratante}</p>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <a
                  href={vista.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-2 rounded-pill border border-line-strong bg-surface-100 px-3.5 text-label text-ink hover:bg-surface-300"
                >
                  <Eye aria-hidden className="size-4 shrink-0" />
                  Vista em @{vista.handle}
                  <ExternalLink aria-hidden className="size-3.5 shrink-0 text-ink-muted" />
                  <span className="sr-only">(abre o post no Instagram)</span>
                </a>
                <span className="text-body-sm text-ink-muted">Publicada pelo Publike · empresa não conferida</span>
              </div>
            </div>
          ) : (
            <p className="mt-2 flex flex-wrap items-center gap-1 text-body text-ink-muted">
              {autorId ? (
                <Link href={`/perfil/${autorId}`} className="font-semibold text-ink underline-offset-2 hover:underline">
                  {anuncio.autor_nome}
                </Link>
              ) : (
                <span className="font-semibold text-ink">{anuncio.autor_nome}</span>
              )}
              {!confidencial && <> · {rotuloConta(anuncio.autor_tipo)}</>}
              {anuncio.autor_verificado && <SeloVerificado agencia={agencia} />}
              {/* vaga de empresa com a conta conferida: dito por extenso, contra o medo de golpe */}
              {vaga && anuncio.autor_verificado && !agencia && anuncio.autor_tipo !== "pessoa" && (
                <span className="text-body-sm font-semibold text-cerrado-text">Empresa conferida pelo Publike</span>
              )}
            </p>
          )}
          {/* quem publicou, com o CPF conferido na Receita (migração 20271101120000): o nome curto, nunca o CPF */}
          {responsavel && !vista && (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-body-sm text-ink-muted">
              <ShieldCheck aria-hidden className="size-4 shrink-0 text-cerrado-text" />
              <span>
                Publicado por <span className="font-semibold text-ink">{responsavel}</span>
                {anuncio.autor_tipo !== "pessoa" && <>, em nome de {anuncio.autor_nome}</>}
                {" · "}
                <span className="font-semibold text-cerrado-text">CPF conferido</span>
              </span>
            </p>
          )}
          {/* os selos de quem publicou (migração 20271004120000): a explicação abre no toque */}
          {selos && <SelosDeReputacao selos={selos} tipo={anuncio.autor_tipo} className="mt-2" />}
          {/* compartilhar e indicar no alto, à vista (10/12/2026; Marcelo: "ninguém fica descendo até o final quando
              quer compartilhar"); o Comentar continua depois da descrição */}
          <div className="mt-3 flex flex-wrap gap-2">
            <BotaoCompartilhar titulo={anuncio.titulo} texto={`${anuncio.titulo} · ${lugar} · Publike`} />
            {vaga && !proprio && anuncio.status === "ativo" && !anuncio.preenchida_em && (
              <IndicarNaJanela anuncioId={anuncio.id} titulo={anuncio.titulo} logado={usuario !== null} jeito="botao" />
            )}
          </div>
          {nota.total > 0 && (
            <p className="mt-1">
              <a href="#avaliacoes" className="hover:underline">
                {vaga && <span className="text-body-sm text-ink-muted">Processo seletivo: </span>}
                <NotaDoProfissional media={nota.media} total={nota.total} />
              </a>
            </p>
          )}

          <dl className="mt-6 grid gap-5 rounded-lg border border-line bg-surface-200 p-5 sm:grid-cols-2 sm:p-6">
            <Fato icone={MapPin} rotulo={vaga ? "Onde é" : "Onde fica"}>
              {anuncio.local_exato && anuncio.endereco ? (
                <>
                  {anuncio.endereco}
                  <span className="block text-body-sm font-normal text-ink-muted">{lugar}</span>
                </>
              ) : (
                <>
                  {lugar}
                  <span className="block text-body-sm font-normal text-ink-muted">região aproximada</span>
                </>
              )}
            </Fato>
            {kmDeCasa != null && (
              // o mesmo tempo da lista (deslocamentoCurto): a pé até 1,5 km, senão de ônibus
              <Fato icone={kmDeCasa <= 1.5 ? Footprints : Bus} rotulo="Da sua casa">
                {deslocamentoCurto(kmDeCasa)}
                <span className="block text-body-sm font-normal text-ink-muted">
                  {kmDeCasa < 1 ? "menos de 1 km" : `${kmDeCasa.toFixed(1).replace(".", ",")} km`} em linha reta · estimativa
                </span>
              </Fato>
            )}
            <Fato icone={Banknote} rotulo={vaga ? "Valor" : "Preço"}>
              {vaga
                ? formatarValor(anuncio.pagamento_valor, anuncio.pagamento_unidade, null, false, {
                    ate: anuncio.pagamento_ate,
                  })
                : valor}
              {/* os ganhos a mais, um por linha, com como funciona */}
              {ganhos.map((g) => (
                <span key={g.nome} className="mt-0.5 block text-body-sm font-normal">
                  + {g.nome}
                  {g.detalhe && <span className="text-ink-muted">: {g.detalhe}</span>}
                </span>
              ))}
            </Fato>
            {temContratante && (
              <Fato icone={Building2} rotulo="Empresa contratante">
                {anuncio.contratante ?? "Confidencial"}
                <span className="block text-body-sm font-normal text-ink-muted">
                  {vista
                    ? vista.whatsapp
                      ? "quem divulgou a vaga no Instagram; você fala direto com a empresa, no WhatsApp"
                      : soEmail
                        ? "quem divulgou a vaga no Instagram; o currículo vai por e-mail"
                        : "quem divulgou a vaga no Instagram; você se candidata no site da empresa"
                    : anuncio.contratante
                      ? `seleção feita por ${anuncio.autor_nome}; no match, você fala com a agência`
                      : agencia
                        ? "a agência conta o nome no processo seletivo"
                        : "a empresa conta o nome quando aceitar você"}
                </span>
              </Fato>
            )}
            {vaga ? (
              <Fato icone={Briefcase} rotulo="Contratação">
                {anuncio.regime ? REGIMES[anuncio.regime as Regime]?.nome : "Vaga"}
                {(anuncio.jornada || anuncio.modelo) && (
                  <span className="block text-body-sm font-normal text-ink-muted">
                    {[nomeJornada(anuncio.jornada), nomeModelo(anuncio.modelo)].filter(Boolean).join(" · ")}
                  </span>
                )}
              </Fato>
            ) : (
              <Fato icone={Wrench} rotulo="Atende">
                {anuncio.atende.length ? descreverAtendimento(anuncio.atende) : lugar}
              </Fato>
            )}
            {anuncio.horario && (
              <Fato icone={Clock} rotulo={vaga ? "Quando" : "Quando atende"}>
                {anuncio.horario}
              </Fato>
            )}
            {vaga && beneficios.length > 0 && (
              <Fato icone={Gift} rotulo="Benefícios">
                {beneficios.join(", ")}
              </Fato>
            )}
            {estagio && estagioTemRequisito(estagio) && (
              <Fato icone={GraduationCap} rotulo="Estágio">
                {textoDoEstagio(estagio)}
              </Fato>
            )}
            {vaga && requisitos.length > 0 && (
              <Fato icone={ListChecks} rotulo="Requisitos">
                {requisitos.join(" · ")}
              </Fato>
            )}
            {nomesDoDiaADia.length > 0 && (
              <Fato icone={ListChecks} rotulo="Como é o dia a dia">
                {nomesDoDiaADia.join(" · ")}
              </Fato>
            )}
            {testes.length > 0 && (
              <Fato icone={ClipboardCheck} rotulo="Teste Prático">
                {testes
                  .map(
                    (t) => `${nomeCurtoDoTeste(t.titulo)}${t.obrigatoria ? " (antes da entrevista)" : " (opcional)"}`,
                  )
                  .join(" · ")}
              </Fato>
            )}
            {perguntas.length > 0 && (
              <Fato icone={MessageCircleQuestion} rotulo="A empresa vai perguntar">
                {perguntas.map((p) => p.nome).join(" · ")}
              </Fato>
            )}
            {vaga && anuncio.vagas > 1 && (
              <Fato icone={Users} rotulo="Vagas">
                {anuncio.vagas} pessoas
              </Fato>
            )}
            <Fato icone={CalendarClock} rotulo="Publicado">
              {tempoRelativo(anuncio.criado_em, agora)}
              <span className="block text-body-sm font-normal text-ink-muted">
                {anuncio.preenchida_em ? "vaga preenchida" : `fica no ar ${ateQuando(anuncio.expira_em)}`}
              </span>
              {continua?.estado && (
                <span className="mt-1 block text-body-sm font-normal">
                  <SituacaoDaContinua
                    anuncioId={anuncio.id}
                    situacao={continua}
                    agora={agora}
                    logado={usuario !== null}
                  />
                </span>
              )}
            </Fato>
          </dl>

          {avisoDoEstudo && curriculo && (
            <div id="aviso-do-estudo" className="scroll-mt-24">
            <EstudoDoEstagio
              anuncioId={anuncio.id}
              aviso={avisoDoEstudo}
              inicial={curriculo.estudando ?? null}
              escolaridade={curriculo.escolaridade ?? ""}
              curso={curriculo.curso ?? ""}
              hoje={hoje.slice(0, 7)}
              className="mt-6"
            />
            </div>
          )}

          {/* No celular, curtir fica logo aqui; no computador, na coluna ao lado */}
          <div id="quadro-celular" className="mt-6 scroll-mt-24 lg:hidden">
            {quadroAcao("celular")}
            {caixaDeVideo}
            {caixaDeTestes}
            {avisoTriagem}
          </div>
          {!proprio && !deEmpresa && !(anuncio.preenchida_em && anuncio.minha_curtida !== "match") && (
            <BarraCurtirCelular
              alvo="quadro-celular"
              titulo={anuncio.titulo}
              valor={valor}
              status={anuncio.minha_curtida}
              servico={!vaga}
              noSite={Boolean(linkNoSite)}
              whatsapp={Boolean(vista?.whatsapp)}
              email={soEmail}
              interesse={interesse}
              soEstudantes={naoEstuda ? "aviso-do-estudo" : null}
            />
          )}

          {vaga && !proprio && primeiro(sp.indicado) === "1" && anuncio.minha_curtida == null && (
            <Aviso tipo="sucesso" titulo="Você chegou por uma indicação" className="mt-6">
              {vista?.whatsapp
                ? "Se a vaga combinar com você, toque em “Chamar a empresa no WhatsApp”."
                : soEmail
                  ? "Se a vaga combinar com você, toque em “Mandar currículo por e-mail”."
                  : linkNoSite
                    ? "Se a vaga combinar com você, toque em “Candidatar no site da empresa” para se candidatar lá."
                    : "Se a vaga combinar com você, toque em Quero esta vaga para se candidatar. " +
                      "A empresa vê que foi indicação."}
            </Aviso>
          )}

          {match && <MatchDaVaga a={match} className="mt-6" />}

          <h2 className="mt-8 text-h2">{vaga ? "Sobre a vaga" : "Sobre o serviço"}</h2>
          <div className="mt-3 text-body whitespace-pre-line text-ink">{semMarcacao(anuncio.descricao)}</div>
          {/* a vaga que pede um sexo ou um grupo pela natureza da atividade: o motivo da empresa, que a equipe conferiu */}
          {natureza && (
            <p className="mt-4 rounded-md bg-surface-300 p-4 text-body-sm text-ink-muted">
              <span className="font-semibold text-ink">Por que a vaga pede isso: </span>
              {natureza} A empresa explicou a natureza da atividade e assumiu a responsabilidade por ela
              {status === "em_analise"
                ? ". A equipe do Publike confere antes de a vaga ir ao ar."
                : ", e a equipe do Publike conferiu."}
            </p>
          )}

          {/* Comentar e Indicar depois da descrição (04/12/2026, plano-redesenho-para-o-publico): no alto, vinham antes
              do botão de candidatura */}
          {vaga && !proprio && anuncio.status === "ativo" && !anuncio.preenchida_em && (
            <Suspense fallback={null}>
              <AtalhosDaVaga
                anuncioId={anuncio.id}
                titulo={anuncio.titulo}
                logado={usuario !== null}
                className="mt-5"
                comIndicar={false}
              />
            </Suspense>
          )}
          {vaga && (
            <Suspense fallback={null}>
              <SecaoComentarios anuncioId={anuncio.id} agora={agora} />
            </Suspense>
          )}
          {/* as dúvidas da área na comunidade (claude/plano-comunidade.md): quem vai se candidatar lê o que é a função */}
          {vaga && !proprio && (
            <Suspense fallback={null}>
              <DuvidasNaVaga titulo={anuncio.titulo} className="mt-8" />
            </Suspense>
          )}

          {fotos.length > 0 && (
            <>
              <h2 className="mt-8 text-h2">Trabalhos feitos</h2>
              <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {fotos.map((url, n) => (
                  <li key={url} className="relative aspect-square overflow-hidden rounded-md bg-surface-300">
                    <a href={url} target="_blank" rel="noopener" className="block size-full">
                      <Image
                        src={url}
                        alt={`Trabalho ${n + 1} de ${anuncio.autor_nome}`}
                        fill
                        unoptimized
                        sizes="(min-width: 640px) 33vw, 50vw"
                        className="object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}

          {vaga && avaliacoes.length > 0 && (
            <section id="avaliacoes" className="scroll-mt-24">
              <h2 className="mt-8 text-h2">Como foi o processo seletivo</h2>
              <p className="mt-1 text-body-sm text-ink-muted">
                Avaliado por quem se candidatou às vagas de {nomeParaSeguir}, sem o nome.
                {nota.total < MIN_AVALIACOES && " A nota média aparece a partir de 3 avaliações."}
              </p>
              <div className="mt-4">
                <ListaAvaliacoes
                  avaliacoes={avaliacoes.slice(0, 3)}
                  agora={agora}
                  nomeProfissional={nomeParaSeguir}
                  nomeInteiro
                />
              </div>
              {avaliacoes.length > 3 && autorId && (
                <Link
                  href={`/perfil/${autorId}#processo`}
                  className="mt-4 inline-flex min-h-11 items-center text-label text-terra-text underline-offset-2 hover:underline"
                >
                  Ver as {avaliacoes.length} avaliações
                </Link>
              )}
            </section>
          )}

          {!vaga && (
            <section id="avaliacoes" className="scroll-mt-24">
              <h2 className="mt-8 text-h2">Avaliações de {primeiroNome}</h2>
              {avaliacoes.length ? (
                <>
                  <div className="mt-4">
                    <ListaAvaliacoes
                      avaliacoes={avaliacoes.slice(0, 3)}
                      agora={agora}
                      nomeProfissional={anuncio.autor_nome}
                    />
                  </div>
                  {avaliacoes.length > 3 && autorId && (
                    <Link
                      href={`/perfil/${autorId}#avaliacoes`}
                      className="mt-4 inline-flex min-h-11 items-center text-label text-terra-text underline-offset-2 hover:underline"
                    >
                      Ver as {avaliacoes.length} avaliações
                    </Link>
                  )}
                </>
              ) : (
                <p className="mt-2 text-body-sm text-ink-muted">
                  Ainda sem avaliações. Quem contrata pelo Publike pode avaliar depois do match.
                </p>
              )}
            </section>
          )}

          <h2 className="mt-8 text-h2">{vaga ? "Onde é" : "Onde fica"}</h2>
          {anuncio.local_exato && anuncio.endereco ? (
            <p className="mt-1 mb-3 text-body-sm text-ink-muted">
              {anuncio.endereco} · {lugar}
              {anuncio.cep && <> · CEP {formatarCep(anuncio.cep)}</>}
            </p>
          ) : (
            <p className="mt-1 mb-3 text-body-sm text-ink-muted">
              Mostramos só uma área de uns 500 metros em {lugar}. O endereço vocês combinam depois do match.
            </p>
          )}
          {kmDeCasa != null && (
            <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-body-sm text-ink-muted" aria-label="Tempo estimado da sua casa">
              {deslocamentos(kmDeCasa).map((d) => (
                <li key={d.jeito}>
                  <span className="text-ink">{formatarMinutos(d.minutos)}</span> {d.nome}
                </li>
              ))}
            </ul>
          )}
          <MapaArea lat={anuncio.lat} lng={anuncio.lng} exato={anuncio.local_exato} />
          {anuncio.local_exato && (
            <a
              href={comoChegar}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-11 items-center gap-2 text-label text-terra-text underline-offset-2 hover:underline"
            >
              <Navigation aria-hidden className="size-4" />
              Como chegar de ônibus
            </a>
          )}
          {vaga && !proprio && !local?.ponto && (
            <p className="mt-3 text-body-sm text-ink-muted">
              Quer saber quanto tempo leva da sua casa?{" "}
              <Link href="/?casa=1#busca" className="text-terra-text underline underline-offset-2">
                Informe seu CEP
              </Link>
              .
            </p>
          )}
        </article>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <div className="hidden lg:block">
            {quadroAcao("lateral")}
            {caixaDeVideo}
            {caixaDeTestes}
            {avisoTriagem}
          </div>

          {!autorId ? (
            // a vaga confidencial: quem contrata não aparece, e nada leva até ela
            <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-200 p-4">
              <p className="flex items-center gap-2 text-label">
                <Building2 aria-hidden className="size-5 shrink-0 text-ink-muted" />
                Empresa confidencial
              </p>
              <p className="text-body-sm text-ink-muted">
                A empresa preferiu não mostrar o nome nesta vaga. Ela conta quem é quando aceitar você.
                {anuncio.autor_verificado && " O Publike conferiu a empresa."}
              </p>
            </div>
          ) : (
          <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4">
            <div className="flex items-center gap-3">
              <Avatar nome={anuncio.autor_nome} foto={anuncio.autor_foto} tamanho={48} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-label">{anuncio.autor_nome}</p>
                <p className="text-body-sm text-ink-muted">
                  {rotuloConta(anuncio.autor_tipo)} · no Publike desde {formatarMesAno(anuncio.autor_desde)}
                </p>
              </div>
              <Link
                href={`/perfil/${autorId}`}
                className="text-label text-terra-text underline-offset-2 hover:underline"
              >
                Ver perfil
              </Link>
            </div>
            {responde && (
              <p
                className={`flex items-start gap-2 text-body-sm ${responde.bom ? "text-cerrado-text" : "text-ink-muted"}`}
              >
                <MessageCircleReply aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>
                  {responde.texto}
                  <span className="block text-ink-muted">nos últimos 6 meses, nas vagas do Publike</span>
                </span>
              </p>
            )}
            {!proprio && (
              <div className="flex flex-col items-start gap-2 border-t border-line pt-3">
                <BotaoSeguir
                  alvo={{ perfil: autorId }}
                  seguidoId={seguidos.find((s) => s.alvo_perfil === autorId)?.id ?? null}
                  logado={usuario !== null}
                  voltar={`/anuncio/${anuncio.id}`}
                  rotulo={`Seguir ${nomeParaSeguir}`}
                  rotuloSeguindo={`Seguindo ${nomeParaSeguir}`}
                />
                {anuncio.bairro && (
                  <BotaoSeguir
                    alvo={{ cidade: anuncio.cidade, bairro: anuncio.bairro }}
                    seguidoId={
                      seguidos.find(
                        (s) =>
                          !s.alvo_perfil &&
                          s.cidade === anuncio.cidade &&
                          s.bairro_chave === chaveBairro(anuncio.bairro ?? ""),
                      )?.id ?? null
                    }
                    logado={usuario !== null}
                    voltar={`/anuncio/${anuncio.id}`}
                    rotulo={`Seguir o bairro ${anuncio.bairro}`}
                    rotuloSeguindo={`Seguindo o bairro ${anuncio.bairro}`}
                  />
                )}
                <p className="text-body-sm text-ink-muted">{TEXTO_SEGUIR}</p>
              </div>
            )}
            {anuncio.autor_cnpj && (
              <CnpjDoPerfil
                cnpj={anuncio.autor_cnpj}
                selo={anuncio.autor_verificado}
                agencia={agencia}
                className="border-t border-line pt-3"
              />
            )}
          </div>
          )}

          {anuncio.status === "ativo" && (
            <QuadroIndicar
              url={`${SITE_URL}/anuncio/${anuncio.id}`}
              titulo={anuncio.titulo}
              lugar={lugar}
              vaga={vaga}
              proprio={proprio}
              valor={valor}
              codigo={usuario && vaga && !proprio ? codigoDaPessoa(usuario.id) : undefined}
              anuncioId={anuncio.id}
              logado={usuario !== null}
            />
          )}

          <div className="flex flex-wrap justify-start gap-2 empty:hidden">
            {vaga && !proprio && (
              <BotaoSalvarVaga
                anuncioId={anuncio.id}
                salva={salva}
                logado={usuario !== null}
                salvarSozinho={primeiro(sp.salvar) === "1"}
              />
            )}
          </div>

          <div className="flex gap-3 rounded-lg bg-terra-soft p-4 text-body-sm text-ink">
            <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-terra-text" />
            <div>
              <p className="text-label">Fique de olho</p>
              {vaga ? (
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>
                    {agencia
                      ? "A agência não pode cobrar nada de você: nem cadastro, nem taxa, nem curso."
                      : "Ninguém pode cobrar para você conseguir trabalho."}
                  </li>
                  <li>Não mande Pix adiantado nem senhas.</li>
                  <li>No primeiro encontro, prefira um lugar movimentado.</li>
                </ul>
              ) : (
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>Combine o preço e o prazo por escrito no WhatsApp.</li>
                  <li>Não pague o serviço inteiro adiantado.</li>
                  <li>Na primeira visita, se puder, tenha alguém por perto.</li>
                </ul>
              )}
            </div>
          </div>

          {!proprio && (
            <Link
              href={`/anuncio/${anuncio.id}/denunciar`}
              className="inline-flex min-h-11 items-center gap-2 self-start text-label text-danger underline-offset-2 hover:underline"
            >
              <Flag aria-hidden className="size-4" />
              {vaga ? "Denunciar anúncio" : "Denunciar serviço"}
            </Link>
          )}
        </aside>
      </div>
      {/* a página da função na cidade ("Mais vagas de frentista em Goiânia": claude/plano-vagas-por-funcao.md) */}
      {vaga && anuncio.status === "ativo" && (
        <Suspense fallback={null}>
          <LinksDaVaga id={anuncio.id} titulo={anuncio.titulo} cidade={anuncio.cidade} bairro={anuncio.bairro} />
        </Suspense>
      )}
      {/* sem conta: na segunda vaga da mesma área, o convite para receber as novas; com conta, voltando do convite,
          o aviso da área é criado (claude/plano-visitante-que-entra.md) */}
      {vaga && !proprio && anuncio.status === "ativo" && (!usuario || primeiro(sp[PARAMETRO_DA_VOLTA]) === "1") && (
        <Suspense fallback={null}>
          <ConviteDaArea
            logado={usuario !== null}
            anuncioId={anuncio.id}
            area={anuncio.categoria}
            cidade={anuncio.cidade}
          />
        </Suspense>
      )}
      {/* no fim, as vagas parecidas e as outras de quem publicou (não para quem publicou) */}
      {vaga && !proprio && (
        <Suspense fallback={null}>
          <VagasDaVaga
            vaga={{
              id: anuncio.id,
              titulo: anuncio.titulo,
              autor_id: autorId,
              cidade: anuncio.cidade,
              lat: anuncio.lat,
              lng: anuncio.lng,
              vista: Boolean(vista),
            }}
            ve={{ quem, usuarioId: usuario?.id ?? null, ponto: local?.ponto ?? null }}
            agora={agora}
          />
        </Suspense>
      )}
    </Container>
  );
}

/**
 * "Mais vagas de frentista em Goiânia" (com o salário da região, na página da função, quando a vaga tem função) e
 * "Vagas no Setor Bueno". Os links e o caminho para o Google (BreadcrumbList) fazem as páginas de função e de bairro
 * subirem na busca: elas duram, a vaga sai do ar (claude/plano-alcance-e-cadastros.md).
 */
async function LinksDaVaga({ id, titulo, cidade, bairro }: { id: string; titulo: string; cidade: string; bairro: string }) {
  if (!cidadeDoSlug(slugDaCidade(cidade))) return null;
  const funcao = await funcaoDaVaga(id, cidade);
  const nomeBairro = nomeDoBairro(bairro.trim());
  const temBairro = Boolean(nomeBairro) && slugDaCidade(nomeBairro) !== slugDaCidade(cidade);
  const caminho = [
    { nome: "Publike", url: SITE_URL },
    { nome: `Vagas em ${cidade}`, url: `${SITE_URL}${caminhoDaBusca("vaga", cidade)}` },
    ...(funcao
      ? [{ nome: tituloDaFuncao(funcao.nome, cidade), url: `${SITE_URL}${caminhoDaFuncao(cidade, funcao.slug)}` }]
      : []),
    { nome: titulo, url: `${SITE_URL}/anuncio/${id}` },
  ];
  return (
    <>
      <DadosEstruturados
        dados={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: caminho.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.nome, item: c.url })),
        }}
      />
      <ul className="mt-8 flex flex-col gap-2 text-body">
        {funcao && (
          <li>
            <Link
              href={caminhoDaFuncao(cidade, funcao.slug)}
              className="font-semibold text-terra-text underline-offset-2 hover:underline"
            >
              Mais vagas de {funcao.nome} em {cidade}
            </Link>
            <span className="text-ink-muted"> e quanto se paga na região</span>
          </li>
        )}
        {temBairro && (
          <li>
            <Link
              href={caminhoDoBairro(cidade, nomeBairro)}
              className="font-semibold text-terra-text underline-offset-2 hover:underline"
            >
              Vagas no {nomeBairro}
            </Link>
            <span className="text-ink-muted"> e perto dele</span>
          </li>
        )}
        <li>
          <Link
            href={caminhoDaBusca("vaga", cidade)}
            className="font-semibold text-terra-text underline-offset-2 hover:underline"
          >
            Todas as vagas em {cidade}
          </Link>
        </li>
      </ul>
    </>
  );
}

function EsqueletoAnuncio() {
  return (
    <Container className="py-8" aria-busy="true">
      <Esqueleto className="h-6 w-40" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <div className="flex flex-col gap-4">
          <Esqueleto className="h-6 w-32 rounded-pill" />
          <Esqueleto className="h-10 w-3/4" />
          <Esqueleto className="h-5 w-1/3" />
          <Esqueleto className="h-48 w-full rounded-lg" />
          <Esqueleto className="h-32 w-full" />
        </div>
        <Esqueleto className="h-64 w-full rounded-lg" />
      </div>
    </Container>
  );
}

/** O convite das vagas vistas, com quantas vagas da área estão no ar na cidade (a lista em cache das buscas). */
async function ConviteDaArea({
  logado,
  anuncioId,
  area,
  cidade,
}: {
  logado: boolean;
  anuncioId: string;
  area: string;
  cidade: string;
}) {
  const total = (await anunciosNoAr("vaga", cidade)).filter((a) => a.categoria === area && a.cidade === cidade).length;
  return (
    <ConviteDasVagasVistas
      logado={logado}
      anuncioId={anuncioId}
      area={area}
      nomeDaArea={categoria(area).nome}
      cidade={cidade}
      total={total}
    />
  );
}
