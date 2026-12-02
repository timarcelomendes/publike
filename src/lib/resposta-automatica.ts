// A resposta automática da empresa (02/12/2026; migração 20271119120000; Marcelo, com a conversa da Oliver Consultoria).
// O WhatsApp Business da empresa responde sozinho ao convite ("Oliver Consultoria agradece seu contato. Estaremos
// avaliando seu currículo e caso tenha aderência aos requisitos da vaga, entraremos em contato."), e o atendimento lia
// isso como a resposta dela: mandava o "Não achei uma vaga nessa mensagem" e, com a janela da Meta aberta, o lembrete da
// vaga preparada. Agora a resposta automática fica guardada e marcada na conversa, sem resposta, e sai do que o
// atendimento lê; o lembrete e o obrigado pedem uma mensagem de verdade da pessoa.

const simples = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Diz que é automática, com todas as letras. */
const EXPLICITA = /\b(mensagem automatica|resposta automatica|atendimento automatico|esta e uma mensagem automatica)\b/;
/** O aviso de fora do horário do WhatsApp Business. */
const FORA_DO_HORARIO =
  /\b(fora do (nosso )?horario (de atendimento|comercial)|nosso horario de (atendimento|funcionamento) e|no momento (nao estamos disponiveis|estamos ausentes|estamos fora))\b/;
/**
 * O agradecimento pelo contato, o recebido ou as boas-vindas. Até 3 palavras no meio ("agradece ao seu contato", da
 * Rivyera, 02/12/2026; "obrigado por entrar em contato").
 */
const AGRADECE =
  /\b(agradece(mos)? (\w+ ){0,3}(contato|mensagem)|obrigad[oa] (\w+ ){0,3}(contato|mensagem)|recebemos (a |sua |a sua )?mensagem|(seja|sejam) bem[- ]?vind[oa]s?|bem[- ]?vind[oa]s? (a|ao|as|aos)\b)/;
/** A promessa de responder depois. */
const RETORNO =
  /\b(em breve|retornaremos|retornamos o contato|responderemos|respondemos assim|entraremos em contato|entramos em contato|assim que possivel|o mais rapido possivel|aguarde (um momento|um instante|que ja|o nosso|nosso)|logo (te |lhe )?(responderemos|retornaremos|atenderemos)|estaremos avaliando|vamos avaliar|(nossa equipe|um atendente) (ira|vai|ja vai) (te |lhe )?(responder|retornar|atender))\b/;

/** O texto tem a cara da resposta automática de uma empresa (sem olhar a conversa). */
export function pareceRespostaAutomatica(texto: string | null | undefined): boolean {
  const t = simples(texto ?? "");
  if (t.length < 20 || t.length > 1200) return false;
  return EXPLICITA.test(t) || FORA_DO_HORARIO.test(t) || (AGRADECE.test(t) && RETORNO.test(t));
}

type MensagemDaConversa = { de: string; texto: string };

/**
 * A mensagem de agora (a última de `historico`) é a resposta automática da empresa: tem a cara de uma e chegou depois
 * de uma mensagem do Publike (o convite, o lembrete, a resposta do atendimento). Quem escreve primeiro não é resposta
 * automática ao Publike.
 */
export function respostaAutomaticaDaEmpresa(texto: string | null | undefined, historico: MensagemDaConversa[]): boolean {
  if (!pareceRespostaAutomatica(texto)) return false;
  return historico.slice(0, -1).some((x) => x.de !== "pessoa");
}

/**
 * A conversa sem as respostas automáticas da empresa que vieram depois de uma mensagem do Publike, para o atendimento
 * ler só o que a pessoa disse. A última (a de agora) fica sempre.
 */
export function semRespostasAutomaticas<T extends MensagemDaConversa>(historico: T[]): T[] {
  let doPublike = false;
  return historico.filter((x, i) => {
    if (x.de !== "pessoa") {
      doPublike = true;
      return true;
    }
    return i === historico.length - 1 || !doPublike || !pareceRespostaAutomatica(x.texto);
  });
}
