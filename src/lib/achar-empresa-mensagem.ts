// A mensagem do WhatsApp do Admin › Achar a empresa (migração 20280121120000), fora do servidor: a tela monta a
// mensagem enquanto a equipe escreve a vaga e onde a viu, sem buscar de novo (16/12/2026).

import { appParaQuemContrata } from "@/lib/android";
import { cargoNaFrase } from "@/lib/email-empresas";

/** Onde a candidatura fica no site da empresa: a mensagem pede para publicar com o link dela. */
const COM_O_LINK = new Set(["na Gupy", "no site de vocês"]);

/** A vaga foi vista na Gupy ou no site da empresa: a candidatura fica lá. */
export const candidaturaNoSite = (onde: string) => COM_O_LINK.has(onde.trim());

/**
 * A mensagem do WhatsApp para a empresa achada, com a vaga e onde ela foi vista, quando a equipe escreveu. Vaga com a
 * candidatura no site da empresa (a Gupy): pede o "sim" para publicar com o link dela, que a equipe puxa no Admin. Nos
 * outros lugares: o link que abre a conversa com o WhatsApp do Publike (a empresa manda a vaga, o robô prepara e manda
 * o botão para publicar) e o link do app.
 */
export function mensagemAcharEmpresa({ vaga, onde }: { vaga: string; onde: string }, site: string) {
  const base = site.replace(/\/+$/, "");
  const cargo = cargoNaFrase(vaga.trim());
  const lugar = onde.trim() ? ` ${onde.trim()}` : "";
  const viu = cargo ? `Vi a vaga de ${cargo} que vocês divulgaram${lugar}.` : `Vi que vocês estão contratando${lugar}.`;
  const quem = "Sou o Marcelo, do Publike, o site de vagas de Goiânia e Anápolis.";
  if (candidaturaNoSite(onde)) {
    return `Olá! ${viu} ${quem}

Podemos publicar as vagas de vocês no Publike, com o link da candidatura de vocês? É de graça, sem plano e sem limite de candidatos, e o processo continua o mesmo. Se puder, é só responder “sim”.`;
  }
  return `Olá! ${viu} ${quem}

Vocês podem publicar a vaga no Publike de graça, sem plano e sem limite de candidatos: toque no link e mande a foto ou o texto da vaga, que o Publike prepara tudo e manda o botão para conferir e publicar. ${base}/whatsapp?m=publicar

${appParaQuemContrata(base)}`;
}
