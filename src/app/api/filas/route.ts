import { timingSafeEqual } from "node:crypto";
import { avisarDesafio } from "@/lib/servidor/desafio";
import {
  avisarNoticiasDoDia,
  enviarRetornos,
  guardarIndicadores,
  guardarResumoDaReceita,
  lembrarEntrevistas,
  prazosDaEntrevistaVideo,
  lembrarParados,
  limparTestesAntigos,
  enviarEmailsPendentes,
  enviarPushPendentes,
  avisarFaixasDosPlanos,
  avisarFimDosPlanosDe30Dias,
  perguntarGarantias,
  avisarLiberacoesPorMeta,
  avisarBuscasDeTalentos,
  darConsultasDeSalario,
  lembrarRespostas,
  lembrarCurriculos,
  perguntarConquistas,
  perguntarSeRespondeu,
  lembrarDeChamar,
  lembrarEquipeDaJanela,
  alertarAvisosCriticos,
  enviarSmsDasEntrevistas,
  avisarVencimentos,
  perguntarSeContinua,
  perguntarQuemContratou,
  cobrarRespostasNoPrazo,
  calcularSelos,
  avisarCurriculosDaSemana,
  avisarMesNoPublike,
  avisarProcuradas,
  perguntarRotas,
  liberarContatosParados,
  removerAgendados,
  revisarAnunciosPendentes,
  revisarAvaliacoesPendentes,
  revisarRecadosPendentes,
} from "@/lib/servidor/filas";
import { avisarQuemAtende } from "@/lib/servidor/atendem-a-vaga";
import { avisarVagasParadas } from "@/lib/servidor/vagas-paradas";
import { mandarCombinamDaSemana } from "@/lib/servidor/combinam";
import { leiturasDosCurriculos } from "@/lib/servidor/leitura-curriculo";
import { atividadesDasVagas } from "@/lib/servidor/atividades-da-vaga";
import { perguntasDasFuncoes } from "@/lib/servidor/curriculo-pelo-whatsapp";
import { lembrarDocumentos, limparDocumentosVencidos } from "@/lib/servidor/documentos-admissao";
import { funcoesDasVagas, funcoesDosCurriculos } from "@/lib/servidor/funcao";
import { avisarGoogleDasVagas } from "@/lib/servidor/google-vagas";
import { avisarIndexNowDosAnuncios } from "@/lib/servidor/indexnow";
import { avisarTalentosQueCombinam } from "@/lib/servidor/talentos-que-combinam";
import { perguntarNosMatches } from "@/lib/servidor/perguntas-do-match";
import { regrasComOTempo } from "@/lib/servidor/regras";
import { triagemAutomatica } from "@/lib/servidor/triagem-automatica";
import { mandarNumerosDaSemana } from "@/lib/servidor/numeros-da-semana";
import { ajustarImpulsos } from "@/lib/servidor/impulso-ajuste";
import { cuidarDosImpulsos } from "@/lib/servidor/impulsos";
import { rodizio } from "@/lib/rodizio";
import { conferirLinksDeCandidatura } from "@/lib/servidor/links-de-candidatura";
import { enviarWhatsappPendentes } from "@/lib/servidor/whatsapp";
import {
  enviarAvisosDeVagaNova,
  enviarConvitesProntos,
  enviarAgradecimentosDePublicacao,
  enviarLembretesDeCurriculo,
  enviarLembretesWhatsapp,
  type AvisosDeVagaNova,
  type ConvitesProntos,
} from "@/lib/servidor/atendimento-whatsapp";
import { enviarConvitesPeloWhatsapp, type ConvitesPeloWhatsapp } from "@/lib/servidor/convites-whatsapp";
import { cuidarDasAgendas, type AgendasDaRodada } from "@/lib/servidor/agenda-entrevistas";
import { cancelarPedidosNaoPagos } from "@/lib/servidor/pagamentos";
import { convidarPelosPacotes } from "@/lib/servidor/convite-do-pacote";
import { enviarEmailAsEmpresas } from "@/lib/servidor/email-empresas";

// A garantia das filas: o cron-job.org chama a cada minuto (Admin › Chaves) e a tarefa agendada do GitHub
// (.github/workflows/filas.yml) fica de reserva, os dois com "Authorization: Bearer <CRON_SECRET>". Esvazia os e-mails e as revisões da IA mesmo sem ninguém usando o site
// (fora daqui, elas só andam em after() das ações). Responde 500 quando a fila não anda (chave do servidor recusada,
// configuração faltando, e-mail com falha): a tarefa do GitHub falha e avisa por e-mail.
// Em toda volta: a revisão dos anúncios e a saída dos e-mails, do celular e do WhatsApp. O resto, em rodízio
// (src/lib/rodizio.ts, 23/12/2026): `aCada(15, …)` roda a cada 15 minutos. Tarefa nova entra no rodízio, com o maior
// intervalo que não atrapalhe ninguém: cada pergunta ao banco daqui se repete 43 mil vezes por mês. Quem acabou de
// fazer algo e espera o resultado (a leitura do currículo novo, a Triagem, o convite da entrevista) fica em 2 ou 3
// minutos; lembrete e resumo, de 5 a 60. O `?tudo=1` faz todas numa volta só (a reserva do GitHub).
export const maxDuration = 60;

function autorizado(cabecalho: string | null) {
  const segredo = (process.env.CRON_SECRET || "").trim();
  if (segredo.length < 16 || !cabecalho) return false;
  const esperado = Buffer.from(`Bearer ${segredo}`);
  const veio = Buffer.from(cabecalho);
  return esperado.length === veio.length && timingSafeEqual(esperado, veio);
}

export async function GET(request: Request) {
  if (!autorizado(request.headers.get("authorization"))) {
    return Response.json({ ok: false, erro: "Não autorizado." }, { status: 401 });
  }
  // Uma tarefa de cada vez (01/11/2026): todas juntas abriam mais de 10 consultas ao mesmo tempo, e o banco pequeno
  // (Nano, 0,5 GB de memória) ficou sem memória e caiu. Passou de 40 s, o resto fica para a próxima rodada (sem
  // contar como problema).
  const inicio = Date.now();
  const comTempo = async <T>(f: () => Promise<T>): Promise<Partial<T>> => (Date.now() - inicio > 40_000 ? {} : f());
  const daVez = rodizio(inicio, new URL(request.url).searchParams.get("tudo") === "1");
  const seForAVez = async <T>(vez: boolean, f: () => Promise<T>): Promise<Partial<T>> => (vez ? comTempo(f) : {});
  const aCada = <T>(minutos: number, f: () => Promise<T>) => seForAVez(daVez(minutos), f);
  // a campanha geral, os grupos e os raios do impulso, antes de tudo: no fim da rota, quase nunca sobrava tempo (14/11/2026)
  if (daVez(5)) {
    await cuidarDosImpulsos(inicio + 57_000, true).catch((e) =>
      console.error("Publike: falha na campanha geral do impulso:", e instanceof Error ? e.message : e),
    );
  }
  const ia = await comTempo(() => revisarAnunciosPendentes(20));
  // curtida parada há 48 h numa vaga de quem nunca entrou: o "Deu match" sai junto com os e-mails abaixo
  const parados = await aCada(15, () => liberarContatosParados());
  // a remoção agendada pela moderação (o aviso para quem publicou sai junto com os e-mails abaixo)
  const agendadas = await aCada(5, () => removerAgendados());
  // as perguntas do match (as dos contatos liberados agora e as que não saíram logo depois da ação): antes das
  // tarefas demoradas, para não ficarem sem tempo
  const perguntas = await aCada(5, () => perguntarNosMatches(50));
  // curtida sem resposta: o lembrete para quem publicou (24 h e 72 h) e, em 5 dias, o aviso para quem curtiu
  const lembretes = await aCada(15, () => lembrarRespostas());
  // 2 dias depois do contato numa vaga: "A empresa te respondeu?" (sai junto com os e-mails abaixo)
  const respondeu = await aCada(15, () => perguntarSeRespondeu());
  // deu match numa vaga de contato direto e não chamou: o lembrete com o link de um toque, 3 horas depois (9h às 19h)
  const chamar = await aCada(10, () => lembrarDeChamar());
  // a conversa com a equipe sem resposta, faltando 4 horas para a janela de 24 horas fechar: o aviso de novo
  const janelaDaEquipe = await aCada(10, () => lembrarEquipeDaJanela());
  // o aviso de entrevista ou de match que não saiu pelo WhatsApp: o e-mail para a equipe (nada some calado)
  // a entrevista que não chegou pelo WhatsApp: o SMS para o candidato (antes do alerta, que lista o que não chegou: os
  // dois sempre na mesma volta)
  const vezDosCriticos = daVez(5);
  const smsEntrevistas = await seForAVez(vezDosCriticos, () => enviarSmsDasEntrevistas());
  const criticos = await seForAVez(vezDosCriticos, () => alertarAvisosCriticos());
  // a vaga que vai sair do ar (2 dias antes), saiu (no dia) e continua fora (7 dias depois): o lembrete de renovar
  const vencimentos = await aCada(30, () => avisarVencimentos());
  // a vaga antiga com muitas curtidas, ou que alguém perguntou: "Sua vaga ainda está aberta?" para quem publicou
  // (migração 20271003120000; das 8h às 20h, no máximo uma a cada 7 dias por vaga)
  const continua = await aCada(15, () => perguntarSeContinua());
  // 5 dias depois do primeiro aceite numa vaga sem ninguém em Contratados: "Quem você contratou?", com os nomes (no
  // e-mail, um botão por pessoa, sem entrar; migração 20271006120000; das 8h às 20h, uma vaga por conta por dia)
  const contratou = await aCada(15, () => perguntarQuemContratou());
  // a resposta no prazo (migração 20271008120000): 5 dias sem resposta, o alerta com 3 dias de prazo; vencido, a vaga
  // é suspensa até a resposta (e volta sozinha)
  const prazo = await aCada(10, () => cobrarRespostasNoPrazo());
  // os selos de quem publica (migração 20271004120000): a conta de quem tem vaga no ar, no máximo a cada meia hora
  const selos = await aCada(15, () => calcularSelos());
  // procuraram e não acharam vaga: a empresa que já anunciou a função e as agências (uma vez por semana)
  const procuradas = await aCada(30, () => avisarProcuradas());
  // quem atende a vaga e ainda não curtiu: a cada 3 pessoas novas no "Atende a vaga", um por dia por vaga (migração
  // 20270908120000; começa desligado)
  const atendem = await aCada(5, () => avisarQuemAtende());
  // a vaga parada: 48 horas sem curtida, o diagnóstico para a empresa (uma vez por vaga; migração 20271227120000)
  const paradas = await aCada(30, () => avisarVagasParadas());
  // o currículo na semana: empresas que abriram, convites e uma dica (migração 20270904120000; começa desligado)
  const curriculoSemana = await aCada(30, () => avisarCurriculosDaSemana());
  // o mês no Publike: na primeira terça, o ganho do mês, o "Contratou?" e o radar (migração 20271019120000; desligado)
  const mesNoPublike = await aCada(30, () => avisarMesNoPublike());
  // o Desafio Publike: o desafio da semana (segunda, 12h) e o resultado (domingo, 18h) (migração 20271214120000; começa
  // desligado no Admin › Desafio Publike)
  const desafio = await aCada(5, () => avisarDesafio());
  // a rota do currículo: uma semana depois de entregar, "Alguém te chamou?" (migração 20270606120000)
  const rotas = await aCada(30, () => perguntarRotas());
  // 7 dias depois do match (ou de ir para Contratado): "Deu certo?" para a pessoa e "Começou? Chamaria de novo?" para
  // quem publicou (a conquista; sai junto com os e-mails abaixo)
  const conquistas = await aCada(15, () => perguntarConquistas());
  // quem procura e está sem currículo: o lembrete 2 h depois da conta criada e 3 dias depois (das 8h às 20h)
  const curriculos = await aCada(10, () => lembrarCurriculos());
  // quem foi dispensado há 15 minutos recebe o retorno (das 8h às 20h)
  const retornos = await aCada(5, () => enviarRetornos());
  // das 18h às 22h: o lembrete da entrevista de amanhã, para o candidato e para quem marcou
  const vespera = await aCada(10, () => lembrarEntrevistas());
  // a entrevista em vídeo: vence quem não respondeu em 5 dias e lembra quando faltam 2
  const video = await aCada(30, () => prazosDaEntrevistaVideo());
  // a automação da vaga: o lembrete dos candidatos parados há N dias (das 8h às 20h)
  const automacoes = await aCada(30, () => lembrarParados());
  // a Triagem com IA lê sozinha: os critérios das vagas novas e as candidaturas que chegaram
  const triagem = await aCada(2, () => triagemAutomatica());
  // as Automações personalizadas: os de tempo, as mensagens que esperavam e a fila (depois da Triagem, que pode
  // ter lido currículos)
  const regras = await aCada(5, () => regrasComOTempo());
  const avaliacoes = await aCada(5, () => revisarAvaliacoesPendentes(20));
  const recados = await aCada(5, () => revisarRecadosPendentes(20));
  // segunda, a partir das 9h: as vagas e os talentos que combinam (ligado no admin), aos poucos
  const combinam = await aCada(5, () => mandarCombinamDaSemana());
  // a partir das 18h: as notícias do dia num aviso só (sino e celular), uma vez por dia
  const noticias = await aCada(15, () => avisarNoticiasDoDia());
  // o Painel do admin: os números de ontem, uma vez por dia (depois das 00:15)
  const indicadores = await aCada(30, () => guardarIndicadores());
  // a Base da Receita: o resumo da tela, recontado a cada 6 horas e depois de uma carga
  const resumoReceita = await aCada(60, () => guardarResumoDaReceita());
  // segunda, a partir das 8h: os números da semana por e-mail para a equipe (ligado no Painel), uma vez
  const numerosSemana = await aCada(30, () => mandarNumerosDaSemana());
  // os resultados dos testes de vagas fora do ar há 12 meses
  const testes = await aCada(60, () => limparTestesAntigos());
  // a função (CBO) das vagas que ainda não têm: as regras do título e, com a IA ligada, a IA (para a faixa de salário)
  const funcoes = await aCada(3, () => funcoesDasVagas(15));
  // a função de cada experiência dos currículos que mudaram, com a IA ligada (o % pelo contexto)
  const funcoesCv = await aCada(2, () => funcoesDosCurriculos(8));
  // a leitura do currículo (migração 20270826120000): desligada até o admin ligar em Admin › Qualificados
  const leituras = await aCada(5, () => leiturasDosCurriculos(3));
  // as atividades da vaga (migração 20270831120000): desligadas até o admin ligar em Admin › Qualificados. Cada volta
  // refaz a conta de todas as pessoas com todas as vagas: poucas voltas, com mais leituras em cada uma
  const atividades = await aCada(10, () => atividadesDasVagas(20));
  // as perguntas de recrutador por função (migração 20270903120000): só com o currículo pelo WhatsApp ligado
  const perguntasDaFuncao = await aCada(15, () => perguntasDasFuncoes(2));
  // a página de carreiras liberada pela meta (10 vagas publicadas): o aviso, uma vez (sai junto com os e-mails abaixo)
  const liberacoes = await aCada(30, () => avisarLiberacoesPorMeta());
  // os planos por faixa: quem passou das vagas no ar da faixa recebe o aviso (nada trava)
  const faixas = await aCada(30, () => avisarFaixasDosPlanos());
  // o plano por 30 dias, sem renovar: o aviso 3 dias antes do fim e no dia
  const fimDos30 = await aCada(30, () => avisarFimDosPlanosDe30Dias());
  // os pedidos de assinatura que não foram pagos: o checkout do cartão largado e o Pix vencido (saem do Asaas e daqui)
  const pedidos = await aCada(15, () => cancelarPedidosNaoPagos());
  // o Plano Agência: a garantia acompanhada com o cliente (7 dias antes do fim)
  const garantias = await aCada(30, () => perguntarGarantias());
  // quem contrata: o candidato que combina com a vaga (dos currículos que mudaram desde a última rodada)
  const talentos = await aCada(10, () => avisarTalentosQueCombinam());
  // o pacote de candidatos no ar: o Publike convida quem combina com a vaga (das 8h às 21h, a cada 15 minutos)
  const convitesDoPacote = await aCada(5, () => convidarPelosPacotes());
  // o e-mail às empresas (migração 20270722120000): um por vez, pela caixa do Marcelo; o erro dele não derruba a fila
  // (fica no Admin › E-mail às empresas)
  const emailEmpresas = await aCada(3, () => enviarEmailAsEmpresas());
  // quem contrata: 2 consultas de salário a cada 5 vagas novas (o aviso sai junto com os e-mails abaixo)
  const consultasSalario = await aCada(30, () => darConsultasDeSalario());
  // quem contrata: as buscas salvas de Talentos com o aviso ligado, uma vez por semana cada
  const buscasTalentos = await aCada(30, () => avisarBuscasDeTalentos());
  // os documentos da admissão: o lembrete 2 dias antes do primeiro dia e os arquivos vencidos (7 dias depois da
  // entrega ao contador ou 30 depois do primeiro dia), apagados do Storage
  const documentos = await aCada(30, () => lembrarDocumentos());
  const documentosVencidos = await aCada(60, () => limparDocumentosVencidos());
  // o Google: as vagas que entraram ou saíram do ar (a Indexing API, com a credencial na Vercel)
  const google = await aCada(3, () => avisarGoogleDasVagas(10));
  // o Bing, o Yandex e os outros do IndexNow: vagas e serviços que entraram, mudaram ou saíram (um aviso só)
  const indexnow = await aCada(10, () => avisarIndexNowDosAnuncios(500));
  // as vagas com candidatura no site da empresa: o link de cada uma, uma vez por dia (fechou lá, sai daqui; a Gupy
  // mudou a página, a equipe recebe o aviso uma vez, que sai junto com os e-mails abaixo)
  const links = await aCada(5, () => conferirLinksDeCandidatura(5));
  // o impulso da vaga no Google Ads: criar, olhar a aprovação, medir, tirar quando a vaga fecha e encerrar (o aviso
  // de "no ar" e o relatório saem junto com os e-mails abaixo)
  // o robô sabe quanto falta dos 60 s da rota (o orçamento da campanha geral, os grupos e os raios vêm primeiro)
  const impulsos = await aCada(5, () => cuidarDosImpulsos(inicio + 57_000));
  // o ajuste diário do impulso (beta): de manhã, uma vez por dia cada campanha, só no começo da volta (a IA leva
  // segundos)
  const ajustes = await aCada(10, () => ajustarImpulsos(inicio));
  // depois da IA: ela pode ter tirado um anúncio do ar, e esse aviso sai junto. Os e-mails rodam sempre.
  const emails = await enviarEmailsPendentes(20);
  const celular = await enviarPushPendentes(50);
  // o WhatsApp oficial (migração 20270619120000): sem as variáveis da Meta ou desligado no Admin, nada
  const whatsapp = await enviarWhatsappPendentes(30).catch((e) => ({
    enviadas: 0,
    falhas: 0,
    puladas: 0,
    motivo: `WhatsApp: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300),
  }));
  // os lembretes do atendimento do WhatsApp (migração 20270813120000): o erro não derruba a fila
  const lembretesWhatsapp = daVez(3)
    ? await enviarLembretesWhatsapp().catch(() => ({ enviados: 0, falhas: 0 }))
    : { enviados: 0, falhas: 0 };
  // o aviso de vaga nova para quem procurou pela conversa (migração 20271005120000; das 8h às 20h, uma rodada a cada 5
  // minutos, um por dia por pessoa, até o teto do dia): depois do envio dos avisos, que confere os modelos na Meta; com
  // pouco tempo, fica para a próxima volta (a rodada não é gasta)
  const semAviso: AvisosDeVagaNova = { enviados: 0, pelo_modelo: 0, falhas: 0, esperando: 0 };
  const avisosDeVaga =
    !daVez(5) || Date.now() - inicio > 45_000
      ? semAviso
      : await enviarAvisosDeVagaNova(15).catch((e) => ({
          ...semAviso,
          motivo: `Aviso de vaga nova: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300),
        }));
  // o convite para quem está pronto (migração 20271104120000; só com ele ligado em Admin › Procuradas sem vaga): o banco
  // manda pelo sino quem está fora da janela grátis; aqui saem os da conversa. Com pouco tempo, fica para a próxima volta
  const semProntos: ConvitesProntos = { pela_conversa: 0, falhas: 0 };
  const convitesProntos =
    !daVez(5) || Date.now() - inicio > 46_000
      ? semProntos
      : await enviarConvitesProntos(40).catch((e) => ({
          ...semProntos,
          motivo: `Convite para quem está pronto: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300),
        }));
  // o lembrete do currículo de quem se candidatou pela conversa (migração 20271116120000): um por conversa, de graça;
  // com pouco tempo, fica para a próxima volta
  const lembretesCurriculo =
    !daVez(10) || Date.now() - inicio > 47_000
      ? { enviados: 0, falhas: 0 }
      : await enviarLembretesDeCurriculo(20).catch((e) => ({
          enviados: 0,
          falhas: 0,
          motivo: `Lembrete do currículo: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300),
        }));
  // o obrigado de quem publicou a vaga, umas 2 horas depois do contato (migração 20271119120000): de graça, um a cada 30
  // dias por conversa; com pouco tempo, fica para a próxima volta
  const agradecimentos =
    !daVez(10) || Date.now() - inicio > 47_000
      ? { enviados: 0, falhas: 0 }
      : await enviarAgradecimentosDePublicacao(20).catch((e) => ({
          enviados: 0,
          falhas: 0,
          motivo: `Obrigado da vaga: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300),
        }));
  // o convite com a vaga pronta pelo WhatsApp oficial (migração 20271011120000): só com o envio ligado em Admin ›
  // Convites, até o teto do dia; com pouco tempo, fica para a próxima volta
  const semConvite: ConvitesPeloWhatsapp = { enviados: 0, falhas: 0, esperando: 0 };
  const convitesWhatsapp =
    !daVez(5) || Date.now() - inicio > 48_000
      ? semConvite
      : await enviarConvitesPeloWhatsapp(10).catch((e) => ({
          ...semConvite,
          motivo: `Convites pelo WhatsApp: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300),
        }));

  // a entrevista marcada pelo WhatsApp (migração 20271013120000): os convites da agenda e os lembretes com botões
  const semAgenda: AgendasDaRodada = { convites: 0, lembretes: 0, falhas: 0, esperando: [] };
  const agendas =
    !daVez(2) || Date.now() - inicio > 50_000
      ? semAgenda
      : await cuidarDasAgendas(20).catch((e) => ({
          ...semAgenda,
          motivo: `Agenda de entrevistas: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300),
        }));

  const problemas = [
    agendas.motivo,
    emails.motivo,
    celular.motivo,
    whatsapp.motivo,
    avisosDeVaga.motivo,
    convitesProntos.motivo,
    "motivo" in lembretesCurriculo ? lembretesCurriculo.motivo : undefined,
    "motivo" in agradecimentos ? agradecimentos.motivo : undefined,
    convitesWhatsapp.motivo,
    ia.motivo,
    avaliacoes.motivo,
    recados.motivo,
    parados.motivo,
    agendadas.motivo,
    lembretes.motivo,
    respondeu.motivo,
    chamar.motivo,
    janelaDaEquipe.motivo,
    criticos.motivo,
    smsEntrevistas.motivo,
    vencimentos.motivo,
    continua.motivo,
    contratou.motivo,
    prazo.motivo,
    selos.motivo,
    procuradas.motivo,
    atendem.motivo,
    paradas.motivo,
    curriculoSemana.motivo,
    mesNoPublike.motivo,
    desafio.motivo,
    rotas.motivo,
    conquistas.motivo,
    curriculos.motivo,
    combinam.motivo,
    funcoes.motivo,
    funcoesCv.motivo,
    leituras.motivo,
    atividades.motivo,
    liberacoes.motivo,
    faixas.motivo,
    fimDos30.motivo,
    pedidos.motivo,
    garantias.motivo,
    talentos.motivo,
    convitesDoPacote.motivo,
    consultasSalario.motivo,
    buscasTalentos.motivo,
    google.motivo,
    indexnow.motivo,
    links.motivo,
    impulsos.motivo,
    noticias.motivo,
    testes.motivo,
    indicadores.motivo,
    numerosSemana.motivo,
    triagem.motivo,
    retornos.motivo,
    vespera.motivo,
    video.motivo,
    automacoes.motivo,
    regras.motivo,
    perguntas.motivo,
    documentos.motivo,
    documentosVencidos.motivo,
  ].filter((m): m is string => Boolean(m));
  // só o erro, sem o endereço de ninguém (a resposta aparece no registro da tarefa do GitHub)
  if (emails.falhas > 0) {
    problemas.push(
      `${emails.falhas} e-mail(s) não saíram: ${[...new Set(emails.erros.map((e) => e.erro))].join("; ")}`,
    );
  }
  const ok = problemas.length === 0;
  return Response.json(
    {
      ok,
      problemas,
      emails: { enviados: emails.enviados, falhas: emails.falhas },
      celular,
      whatsapp: { enviadas: whatsapp.enviadas, falhas: whatsapp.falhas, puladas: whatsapp.puladas },
      contatos_liberados: parados.liberadas,
      remocoes_agendadas: agendadas.feitas,
      documentos: { lembrados: documentos.lembrados, apagados: documentosVencidos.apagados },
      lembretes: { empresa: lembretes.empresa, pessoa: lembretes.pessoa },
      te_respondeu: respondeu.perguntas,
      lembretes_de_chamar: chamar.lembretes,
      equipe_avisada_da_janela: janelaDaEquipe.avisos,
      avisos_criticos_alertados: criticos.alertados,
      sms_das_entrevistas: smsEntrevistas.sms,
      sms_das_entrevistas_falhas: smsEntrevistas.falhas,
      vencimentos: vencimentos.avisos,
      vaga_continua: continua.perguntas,
      quem_contratou: contratou.perguntas,
      resposta_no_prazo: { alertas: prazo.alertas, suspensas: prazo.suspensas, religadas: prazo.religadas },
      selos: selos.contas,
      procuradas: procuradas.avisos,
      atendem: atendem.avisos,
      vagas_paradas: paradas.avisadas,
      curriculo_semana: curriculoSemana.avisos,
      mes_no_publike: mesNoPublike.avisos,
      desafio: { semana: desafio.avisos, resultado: desafio.resultados },
      rotas_perguntadas: rotas.perguntas,
      conquistas: conquistas.perguntas,
      curriculos_lembrados: curriculos.lembradas,
      funcoes: funcoes.achadas,
      funcoesCurriculos: funcoesCv.lidos,
      leituras: leituras.lidos,
      atividades: atividades.lidos,
      perguntas_da_funcao: perguntasDaFuncao.geradas,
      liberacoes: liberacoes.avisadas,
      faixas: faixas.avisadas,
      fim_dos_30_dias: fimDos30.avisadas,
      pedidos_nao_pagos: pedidos.cancelados,
      garantias: garantias.perguntas,
      talentos: talentos.avisados,
      convites_do_pacote: convitesDoPacote.convidados,
      email_empresas: { enviados: emailEmpresas.enviados, motivo: emailEmpresas.motivo ?? null },
      lembretes_whatsapp: lembretesWhatsapp,
      convites_whatsapp: { enviados: convitesWhatsapp.enviados, falhas: convitesWhatsapp.falhas, esperando: convitesWhatsapp.esperando },
      agendas: { convites: agendas.convites, lembretes: agendas.lembretes, falhas: agendas.falhas },
      convites_prontos: { pela_conversa: convitesProntos.pela_conversa, falhas: convitesProntos.falhas },
      lembretes_curriculo: { enviados: lembretesCurriculo.enviados, falhas: lembretesCurriculo.falhas },
      agradecimentos_publicacao: { enviados: agradecimentos.enviados, falhas: agradecimentos.falhas },
      avisos_de_vaga: {
        enviados: avisosDeVaga.enviados,
        pelo_modelo: avisosDeVaga.pelo_modelo,
        falhas: avisosDeVaga.falhas,
        esperando_o_modelo: avisosDeVaga.esperando,
      },
      resumo_receita: resumoReceita.recontado ?? false,
      consultasSalario: consultasSalario.contas,
      buscasTalentos: buscasTalentos.avisadas,
      google: google.avisadas,
      indexnow: indexnow.avisados,
      links_das_vagas: { conferidos: links.conferidos, fechadas: links.fechadas },
      impulsos: impulsos.feitos,
      ajustes_dos_impulsos: ajustes.feitos,
      combinam: {
        vagas: combinam.vagas,
        talentos: combinam.talentos,
        reativar: combinam.reativar,
        resumos: combinam.resumos,
        vistos: combinam.vistos,
      },
      ia: { anuncios: ia, avaliacoes, recados },
      triagem: { criterios: triagem.montados, lidos: triagem.lidos },
      retornos: retornos.enviados,
      entrevistas_lembradas: vespera.lembradas,
      video_lembrados: video.lembradas,
      parados_lembrados: automacoes.lembrados,
      regras: { agiram: regras.agiram, mensagens: regras.mensagens },
      perguntas_do_match: perguntas.perguntados,
    },
    { status: ok ? 200 : 500, headers: { "cache-control": "no-store" } },
  );
}
