// A comunidade (src/lib/comunidade.ts, claude/plano-comunidade.md): o assunto pelas palavras da pergunta, a etiqueta
// do cartão, quem respondeu e os atalhos de cada área. Roda com `npx tsx scripts/testar-comunidade.ts` (sai com erro
// se algo mudou). O banco tem o teste dele (os papéis, no SQL), e o robô do WhatsApp, o dele
// (scripts/testar-atendimento-whatsapp.ts).

import {
  atalhosDaArea,
  ehAreaDaComunidade,
  etiquetaDaPergunta,
  quemRespondeu,
  temaDoTexto,
} from "../src/lib/comunidade";
import { FUNCOES_DESAFIO } from "../src/lib/desafio";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}

// o assunto: o golpe antes de tudo; o que não tem assunto fica sem
const temas: [string, string | null][] = [
  ["Pediram R$ 89 pelo curso do Jovem Aprendiz. É normal?", "golpe"],
  ["Me cobraram pelo uniforme, é normal?", "golpe"],
  ["Cobraram para o uniforme, é normal?", "golpe"],
  ["Tenho que pagar o curso do jovem aprendiz?", "golpe"],
  ["Quanto pagam a vaga de caixa?", null],
  ["Quanto ganha um auxiliar de cozinha?", null],
  ["Pedi demissão. Tenho direito ao seguro-desemprego?", "direitos"],
  ["Quanto tempo a empresa tem para assinar a minha carteira?", "direitos"],
  ["Recebo hora extra no domingo?", "direitos"],
  ["Como funciona a escala 12x36?", "horario"],
  ["Como é a entrevista para auxiliar de cozinha?", "entrevista"],
  ["Pagam por hora na entrevista?", "entrevista"],
  ["O que pôr no currículo do primeiro emprego?", "curriculo"],
  ["Posso trabalhar sem experiência como caixa?", "primeiro_emprego"],
  ["Precisa de experiência para ser repositor?", null],
];
for (const [texto, esperado] of temas) {
  const tema = temaDoTexto(texto);
  conferir(tema === esperado, `assunto de "${texto}"`, { tema, esperado });
}

// as áreas: as 16 do Desafio e a geral
conferir(FUNCOES_DESAFIO.every((f) => ehAreaDaComunidade(f.id)), "as 16 áreas do Desafio valem");
conferir(ehAreaDaComunidade("geral"), "a geral vale");
conferir(!ehAreaDaComunidade("astronauta") && !ehAreaDaComunidade(null), "área de fora não vale");

// a etiqueta: a área; na geral, o assunto
conferir(etiquetaDaPergunta({ area: "cozinha", tema: "entrevista" }) === "Cozinha", "etiqueta: a área");
conferir(etiquetaDaPergunta({ area: "geral", tema: "golpe" }) === "Golpe", "etiqueta: o golpe na geral");
conferir(etiquetaDaPergunta({ area: "geral", tema: null }) === "Todas as áreas", "etiqueta: a geral sem assunto");

// quem respondeu
const ref = quemRespondeu({ quem: "Carla D.", da_equipe: false, funcao: "atendimento" });
conferir(
  `${ref.antes} ${ref.nome}${ref.depois}` === "Respondida por Carla D., Referência em atendimento e caixa",
  "quem respondeu: a Referência",
  ref,
);
const equipe = quemRespondeu({ quem: "Equipe Publike", da_equipe: true, funcao: null });
conferir(`${equipe.antes} ${equipe.nome}` === "Respondida pela equipe Publike", "quem respondeu: a equipe", equipe);

// os atalhos: toda área tem as vagas e os cursos; o "quanto paga" só com a função da página
for (const f of FUNCOES_DESAFIO) {
  const a = atalhosDaArea(f.id, "Goiânia");
  const ids = a.map((x) => x.id);
  conferir(ids[0] === "vagas" && ids.at(-1) === "cursos", `atalhos de ${f.id}: vagas e cursos`, a);
  conferir(a.every((x) => x.href.startsWith("/")), `atalhos de ${f.id}: caminhos do site`, a);
}
const cozinha = atalhosDaArea("cozinha", "Goiânia");
conferir(
  JSON.stringify(cozinha.map((x) => x.href)) ===
    JSON.stringify(["/vagas/goiania/alimentacao", "/vagas/goiania/auxiliar-de-cozinha", "/cursos?trilha=cozinha"]),
  "atalhos da cozinha",
  cozinha,
);
conferir(atalhosDaArea("dp", "Goiânia")[0].href === "/vagas/goiania/contabil-fiscal-e-dp", "atalhos do DP: a página contábil");
conferir(
  JSON.stringify(atalhosDaArea("geral", "Anápolis").map((x) => x.href)) === JSON.stringify(["/vagas/anapolis", "/cursos"]),
  "atalhos da geral",
);

console.log(falhas ? `\n${falhas} de ${total} conferências falharam.` : `${total} conferências, todas certas.`);
process.exit(falhas ? 1 : 0);
