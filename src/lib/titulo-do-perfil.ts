// O título e a descrição do perfil de quem contrata no Google (13/12/2026; claude/plano-posicionamento-nas-buscas.md).
// As buscas pelo nome da empresa ("d esfihas t9", "danny panificadora", "hering passeio das aguas") somaram 507
// impressões e 3 cliques em 28 dias: o título era só o nome. Quem busca o nome de uma empresa num site de vagas quer
// saber se ela está contratando e como trabalhar lá. Sem o número de vagas (30/11/2026, Marcelo: "como não é uma
// quantidade incrível, acho melhor não mostrar"). O perfil de pessoa continua só com o nome.

const MAX_TITULO = 60;
const MAX_DESCRICAO = 158;

type PerfilNaBusca = { nome: string; tipo: string; cidade: string };

/** O primeiro que cabe nas 60 letras que o Google mostra (antes do " · Publike"); senão, o nome. */
function oQueCabe(opcoes: string[], nome: string) {
  return opcoes.find((t) => t.length <= MAX_TITULO) ?? nome;
}

/** O título do perfil (/perfil/<id>). */
export function tituloDoPerfil(p: PerfilNaBusca, temVaga: boolean) {
  const nome = p.nome.trim();
  if (p.tipo === "agencia") {
    return oQueCabe([`${nome} em ${p.cidade}: vagas abertas`, `${nome}: vagas abertas`], nome);
  }
  if (p.tipo !== "empresa" && p.tipo !== "comercio") return nome;
  if (!temVaga) return oQueCabe([`${nome} em ${p.cidade}`], nome);
  const opcoes = [
    `${nome} em ${p.cidade}: vagas abertas e trabalhe conosco`,
    `${nome}: vagas abertas em ${p.cidade}`,
    `${nome}: vagas abertas`,
  ];
  return oQueCabe(opcoes, nome);
}

/** O título da página das vagas de quem contrata (/perfil/<id>/vagas): outro do que o do perfil. */
export function tituloDasVagasDoPerfil(p: PerfilNaBusca) {
  const nome = p.nome.trim();
  return oQueCabe([`${nome}: vagas de emprego em ${p.cidade}`, `${nome}: vagas de emprego`, `Vagas de ${nome}`], nome);
}

/** "Auxiliar de cozinha com carteira assinada" → "Auxiliar de cozinha"; com até 36 letras, cortado entre palavras. */
function funcaoDoTitulo(titulo: string) {
  const funcao = titulo.split(/ com | - | – | \/ |\(|,| para /)[0].trim();
  if (funcao.length <= 36) return funcao;
  const corte = funcao.slice(0, 36).lastIndexOf(" ");
  return corte > 10 ? funcao.slice(0, corte) : "";
}

/** "Padaria X (Setor Bueno, Goiânia) está contratando: Auxiliar de cozinha, Atendente. Candidate-se…" */
export function descricaoDoPerfil(p: PerfilNaBusca, lugar: string, titulosDasVagas: string[]) {
  const nome = p.nome.trim();
  const contrata = p.tipo === "empresa" || p.tipo === "comercio" || p.tipo === "agencia";
  if (!contrata) return `${nome} no Publike: ${lugar}.`;
  if (!titulosDasVagas.length) return `${nome} no Publike: ${lugar}. Siga a página para saber quando abrir vaga.`;
  const fim = " Candidate-se de graça pelo Publike.";
  const comeco = `${nome} (${lugar}) está contratando: `;
  // as vagas que cabem (até 3), só a função de cada uma
  const vagas: string[] = [];
  for (const t of titulosDasVagas) {
    const curto = funcaoDoTitulo(t);
    if (!curto || vagas.includes(curto)) continue;
    if (vagas.length === 3 || `${comeco}${[...vagas, curto].join(", ")}.${fim}`.length > MAX_DESCRICAO) break;
    vagas.push(curto);
  }
  if (!vagas.length) return `${nome} (${lugar}) está contratando.${fim}`;
  return `${comeco}${vagas.join(", ")}.${fim}`;
}
