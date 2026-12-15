// A resposta automática da empresa (02/12/2026; migração 20271119120000; Marcelo, com a conversa da Oliver Consultoria).
// O WhatsApp Business da empresa responde sozinho ao convite ("Oliver Consultoria agradece seu contato. Estaremos
// avaliando seu currículo e caso tenha aderência aos requisitos da vaga, entraremos em contato."), e o atendimento lia
// isso como a resposta dela: mandava o "Não achei uma vaga nessa mensagem" e, com a janela da Meta aberta, o lembrete da
// vaga preparada. Agora a resposta automática fica guardada e marcada na conversa, sem resposta, e sai do que o
// atendimento lê; o lembrete e o obrigado pedem uma mensagem de verdade da pessoa.
//
// O menu e o "estamos fora do horário" (15/12/2026): o robô da Peopleware RH respondia com o menu ("escolha uma das
// opções abaixo", "*2* - Falar com um atendente"), o atendimento respondia o menu com o "Não achei uma vaga", e o robô
// dela respondia de novo, uma leitura da IA a cada volta. E o aviso do Publike (a curtida, "a vaga ainda está
// aberta?") vai fora da conversa: o "estamos fora do horário" que ele traz chegava como a primeira mensagem, e a
// primeira mensagem não contava como resposta automática. O menu e a empresa fechada, na voz dela, contam sempre.

const simples = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * Diz que é automática no começo ("Mensagem automática: ...") ou que é o atendimento automático. Quem fala da resposta
 * automática ("recebi uma mensagem automática de vocês") não conta.
 */
const EXPLICITA = /^\W*(mensagem|resposta) automatica\b|\b(este|esse) e (o|um) (nosso )?atendimento automatico\b/;
/** "Esta é uma mensagem automática.": a própria mensagem diz (a pergunta "essa é uma resposta automática?" não). */
const SE_DIZ_AUTOMATICA = /\b(esta|isto) e uma (mensagem|resposta) automatica\b(?! ?\?)/;
/**
 * A empresa fechada, na voz dela: "no momento estamos fora do horário", "não estamos disponíveis no momento". Quem pede
 * desculpa pela hora ("desculpe escrever fora do horário comercial") não fala assim.
 */
const FECHADA =
  /\b(estamos fora do (nosso )?(horario|expediente)|no momento (nao estamos disponiveis|estamos ausentes|estamos fora)|nao estamos disponiveis (no momento|agora|neste momento|nesse momento))\b/;
/** O menu do robô da empresa ("escolha uma das opções abaixo", "Falar com um atendente"), com as opções numeradas. */
const MENU =
  /\b(escolha (uma das|uma|a) opc(ao|oes)|selecion(e|ar) (uma das|uma|a) opc(ao|oes)|digite (o numero|a opcao|uma das opcoes)|responda com o numero|falar com (um |uma )?(atendente|consultora?)|encerrar (o )?atendimento|voltar ao menu|menu (principal|inicial))\b/;
/** As opções numeradas do menu, uma por linha ("*1* - Sou candidato(a)", "2) Recrutamento"). */
const OPCAO = /(?:^|\n)[ \t]*[*_~]*\d{1,2}[*_~]*[ \t]*[-–—.)][ \t]*\S/g;
/**
 * O agradecimento pelo contato, o recebido, as boas-vindas ou o horário de atendimento. Até 3 palavras no meio
 * ("agradece ao seu contato", da Rivyera, 02/12/2026; "obrigado por entrar em contato"; "Obrigada pelo interesse",
 * 07/12/2026). O horário sozinho pode ser o da vaga ("nosso horário de funcionamento é de segunda a sábado"): só
 * conta com a promessa de responder.
 */
const AGRADECE =
  /\b(agradece(mos)? (\w+ ){0,3}(contato|mensagem|interesse)|obrigad[oa] (\w+ ){0,3}(contato|mensagem|interesse)|recebemos (a |sua |a sua )?mensagem|(sua )?mensagem (foi )?recebida|(seja|sejam) bem[- ]?vind[oa]s?|bem[- ]?vind[oa]s? (a|ao|as|aos)\b|nosso (horario de )?(atendimento|funcionamento) (e|funciona) de)/;
/** A promessa de responder depois. */
const RETORNO =
  /\b(em breve|retornaremos|retornamos o contato|responderemos|respondemos assim|entraremos em contato|entramos em contato|assim que possivel|o mais (rapido|breve) possivel|(no|ate o) proximo dia util|aguarde (um momento|um instante|que ja|o nosso|nosso)|logo (te |lhe )?(responderemos|retornaremos|atenderemos)|estaremos avaliando|vamos avaliar|(nossa equipe|um atendente) (ira|vai|ja vai) (te |lhe )?(responder|retornar|atender))\b/;

/**
 * A cara da resposta automática: "certa" (o menu com as opções, a empresa fechada na voz dela, o "esta é uma mensagem
 * automática"), que vale até como a primeira mensagem da conversa; "parece" (o agradecimento com a promessa de
 * responder, o "mensagem automática"), que só vale depois de uma mensagem do Publike; null, a mensagem de alguém.
 */
function cara(texto: string | null | undefined): "certa" | "parece" | null {
  const bruto = texto ?? "";
  const t = simples(bruto);
  if (t.length < 20 || t.length > 1200) return null;
  if (FECHADA.test(t) || SE_DIZ_AUTOMATICA.test(t) || (MENU.test(t) && (bruto.match(OPCAO)?.length ?? 0) >= 2))
    return "certa";
  if (EXPLICITA.test(t) || (AGRADECE.test(t) && RETORNO.test(t))) return "parece";
  return null;
}

/** O texto tem a cara da resposta automática de uma empresa (sem olhar a conversa). */
export function pareceRespostaAutomatica(texto: string | null | undefined): boolean {
  return cara(texto) !== null;
}

type MensagemDaConversa = { de: string; texto: string };

/**
 * A mensagem de agora (a última de `historico`) é a resposta automática da empresa: tem a cara certa de uma, ou tem a
 * cara e chegou depois de uma mensagem do Publike (o convite, o lembrete, a resposta do atendimento). Quem escreve
 * primeiro só com o agradecimento não é resposta automática ao Publike.
 */
export function respostaAutomaticaDaEmpresa(texto: string | null | undefined, historico: MensagemDaConversa[]): boolean {
  const c = cara(texto);
  if (!c) return false;
  return c === "certa" || historico.slice(0, -1).some((x) => x.de !== "pessoa");
}

/**
 * A conversa sem as respostas automáticas da empresa (as certas em qualquer lugar; as outras, depois de uma mensagem do
 * Publike), para o atendimento ler só o que a pessoa disse. A última (a de agora) fica sempre.
 */
export function semRespostasAutomaticas<T extends MensagemDaConversa>(historico: T[]): T[] {
  let doPublike = false;
  return historico.filter((x, i) => {
    if (x.de !== "pessoa") {
      doPublike = true;
      return true;
    }
    if (i === historico.length - 1) return true;
    const c = cara(x.texto);
    return !c || (c === "parece" && !doPublike);
  });
}
