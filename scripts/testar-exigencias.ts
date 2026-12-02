// As exigências que a lei não deixa pôr numa vaga e a vaga afirmativa (lib/exigencias.ts; 02/12/2026, Marcelo): o que
// barra, o que pede a escolha (tirar, vaga afirmativa ou natureza da atividade), o que passa ("moda feminina", "maior
// de 18 anos", "homens e mulheres"), o título neutro e o texto do aceite igual ao da migração.
// Roda com `npx tsx scripts/testar-exigencias.ts`.

import { readFileSync } from "node:fs";
import {
  acharExigencias,
  grupoResolvido,
  grupoSugerido,
  nomeDaExigencia,
  semAcentoMesmoTamanho,
  semOTrecho,
  textoDoAceite,
  tituloNeutro,
  VALORES_AFIRMATIVA,
  type ContextoDaVaga,
  type Exigencia,
} from "../src/lib/exigencias";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}

const achar = (descricao: string, contexto: ContextoDaVaga = {}, titulo = "Vaga") =>
  acharExigencias({ titulo, descricao }, contexto);

/** O texto tem um achado do tipo, barrado ou não, e com o grupo esperado. */
function acha(
  texto: string,
  tipo: Exigencia["tipo"],
  barrada: boolean,
  grupo?: Exigencia["grupo"],
  contexto: ContextoDaVaga = {},
) {
  const a = achar(texto, contexto);
  conferir(
    a.length === 1 && a[0].tipo === tipo && a[0].barrada === barrada && (grupo === undefined || a[0].grupo === grupo),
    `acha ${tipo}${barrada ? " (barra)" : ""}: "${texto}"`,
    a,
  );
}
function passa(texto: string, contexto: ContextoDaVaga = {}) {
  const a = achar(texto, contexto);
  conferir(a.length === 0, `passa: "${texto}"`, a);
}

// ---- o texto sem acento continua do mesmo tamanho (o trecho sai do original) ----
for (const t of ["Vendedora para Goiânia", "Só mulheres!", "Ação, coração e pão"]) {
  conferir(semAcentoMesmoTamanho(t).length === t.length, `mesmo tamanho: ${t}`);
}

// ---- sexo: pede a escolha ----
acha("Vaga para mulheres.", "sexo", false, "mulheres");
acha("Somente homens.", "sexo", false, "homens");
acha("Preferencialmente do sexo feminino.", "sexo", false, "mulheres");
acha("Sexo: masculino", "sexo", false, "homens");
acha("Vaga feminina na recepção.", "sexo", false, "mulheres");
acha("Só moças, das 8h às 17h.", "sexo", false, "mulheres");
acha("Preferência por rapazes.", "sexo", false, "homens");
{
  const a = acharExigencias({ titulo: "Motorista de rodotrem (Para homens)" });
  conferir(a.length === 1 && a[0].trecho === "(Para homens)" && a[0].campo === "titulo", "trecho com os parênteses", a);
  const b = acharExigencias({ titulo: "Operador(a) de caixa (Vaga para mulheres)" });
  conferir(b.length === 1 && b[0].trecho === "(Vaga para mulheres)" && b[0].grupo === "mulheres", "vaga para mulheres", b);
  conferir(
    semOTrecho("Operador(a) de caixa (Vaga para mulheres)", "(Vaga para mulheres)") === "Operador(a) de caixa",
    "tirar o trecho do título",
  );
  conferir(semOTrecho("Atendente (feminino)", "(feminino)") === "Atendente", "tirar (feminino)");
}
acha("Recepcionista (feminino)", "sexo", false, "mulheres");

// sexo: não é exigência
passa("Vaga para homens e mulheres.");
passa("Para mulheres ou homens, com ou sem experiência.");
passa("Aceitamos ambos os sexos.");
passa("Sexo: indiferente.");
passa("Vendas de moda feminina e masculina no shopping.");
passa("Barbeiro: corte masculino e barba.");
passa("Atendimento a gestantes e crianças na clínica.");

// ---- grupos da vaga afirmativa: pede a escolha ----
acha("Vaga afirmativa para pessoas negras.", "grupo", false, "pessoas_negras");
acha("Exclusiva para pretos e pardos.", "grupo", false, "pessoas_negras");
acha("Vaga para pessoas com 50 anos ou mais.", "grupo", false, "pessoas_50_mais");
acha("Programa 50+ de recolocação.", "grupo", false, "pessoas_50_mais");
acha("A partir de 55 anos.", "idade", false, "pessoas_50_mais");
acha("Vaga exclusiva para pessoas LGBTQIA+.", "grupo", false, "lgbtqia");
acha("Exclusiva para pessoas trans e travestis.", "grupo", false, "pessoas_trans");
passa("Vaga exclusiva para PCD (Lei de Cotas).");
passa("Também para PCD.");

// ---- idade: barra ----
acha("Idade até 30 anos.", "idade", true);
acha("Ter no máximo 35 anos.", "idade", true);
acha("Entre 18 e 35 anos.", "idade", true);
acha("Idade: 20 a 40 anos", "idade", true);
acha("Faixa etária: jovens.", "idade", true);
acha("Acima de 25 anos.", "idade", true);
acha("Idade mínima de 30 anos.", "idade", true);
// idade: permitido
passa("Ser maior de 18 anos.");
passa("Acima de 21 anos (CNH D).");
passa("Mais de 10 anos de experiência na função.");
passa("Até 10 anos de experiência, sem problema.");
passa("Assiduidade até R$ 200, performance até R$ 150.");
passa("Contrato de 12 a 24 meses.");
// o Jovem Aprendiz: 14 a 24 anos é a lei
passa("Jovem aprendiz de 14 a 24 anos.", { regime: "aprendiz" });
passa("Até 22 anos.", { regime: "aprendiz" });
acha("De 18 a 24 anos.", "idade", true, undefined, { regime: "clt" });

// ---- aparência, família, religião, cor, orientação, exclusão: barra ----
acha("Boa aparência e simpatia.", "aparencia", true);
acha("Não pode ter tatuagem visível.", "aparencia", true);
acha("Precisa ser magra.", "aparencia", true);
acha("Preferência por solteiras.", "familia", true);
acha("Sem filhos pequenos.", "familia", true);
acha("Não aceitamos gestantes.", "familia", true);
acha("Estado civil: solteiro.", "familia", true);
acha("Ser evangélico.", "religiao", true);
acha("Que frequente alguma igreja.", "religiao", true);
acha("Pele clara.", "cor", true);
acha("Heterossexual.", "orientacao", true);
acha("Não aceitamos tatuados.", "exclusao", true);
passa("Boa apresentação pessoal e pontualidade.");
passa("Igreja no Setor Bueno contrata secretário(a).");

// ---- vários achados, na ordem e uma vez só ----
{
  const a = acharExigencias(
    { titulo: "Vendedora (feminino)", descricao: "Só mulheres. Até 30 anos e boa aparência." },
    {},
  );
  conferir(
    a.map((e) => `${e.campo}:${e.tipo}`).join(",") === "titulo:sexo,descricao:sexo,descricao:idade,descricao:aparencia",
    "vários achados em ordem",
    a,
  );
  conferir(grupoSugerido(a) === "mulheres", "grupo sugerido: mulheres");
}

// ---- o que resolve a escolha ----
{
  const [mulheres] = achar("Vaga para mulheres.");
  const [homens] = achar("Somente homens.");
  const [barrada] = achar("Até 30 anos.");
  conferir(grupoResolvido(mulheres, "mulheres", false), "afirmativa para mulheres resolve");
  conferir(!grupoResolvido(mulheres, "pessoas_negras", false), "afirmativa de outro grupo não resolve");
  conferir(!grupoResolvido(homens, "mulheres", false), "só homens não é afirmativa");
  conferir(grupoResolvido(homens, null, true), "só homens passa pela natureza da atividade");
  conferir(!grupoResolvido(barrada, "mulheres", true), "barrada não passa nem com natureza");
  conferir(grupoSugerido(achar("Somente homens.")) === null, "só homens: nenhum grupo sugerido");
}

// ---- o "Tirar": o trecho sai com o que sobraria dele ----
{
  const texto = "Atender clientes no caixa. Idade até 30 anos e boa aparência.";
  const a = achar(texto);
  conferir(a.map((e) => e.trecho).join("|") === "Idade até 30 anos|boa aparência", "trechos com o “Idade”", a);
  const sem = a.reduce((t, e) => semOTrecho(t, e.trecho), texto);
  conferir(sem === "Atender clientes no caixa.", "tirar os dois trechos da frase", sem);
  const lista = "Requisitos: idade até 30 anos, ensino médio.";
  const [l] = achar(lista);
  conferir(semOTrecho(lista, l.trecho) === "Requisitos: ensino médio.", "tirar da lista com vírgula", semOTrecho(lista, l.trecho));
  const itens = "Requisitos:\n- Até 30 anos\n- Ensino médio";
  const [it] = achar(itens);
  conferir(semOTrecho(itens, it.trecho) === "Requisitos:\n- Ensino médio", "tirar o item da lista", semOTrecho(itens, it.trecho));
  const [ter] = achar("Ter no máximo 35 anos.");
  conferir(ter?.trecho === "Ter no máximo 35 anos", "trecho com o “Ter”", ter);
  conferir(semOTrecho("Somente homens. Motorista com CNH E.", "Somente homens") === "Motorista com CNH E.", "tirar do começo");
  conferir(
    semOTrecho("Vendedor (só mulheres, com experiência)", "só mulheres") === "Vendedor (com experiência)",
    "tirar de dentro dos parênteses",
    semOTrecho("Vendedor (só mulheres, com experiência)", "só mulheres"),
  );
  conferir(
    semOTrecho("Aguarde... Boa aparência. CNH D e E.", "Boa aparência") === "Aguarde... CNH D e E.",
    "o resto do texto fica como está",
    semOTrecho("Aguarde... Boa aparência. CNH D e E.", "Boa aparência"),
  );
}

// ---- o porquê de cada trecho ("a lei não deixa a vaga escolher quem trabalha por…") ----
{
  const porque = (texto: string) => achar(texto).map(nomeDaExigencia).join(",");
  conferir(porque("Somente homens.") === "sexo", "porquê: sexo", porque("Somente homens."));
  conferir(porque("Vaga para pessoas negras.") === "cor", "porquê: cor (grupo)");
  conferir(porque("Programa 50+ de recolocação.") === "idade", "porquê: idade (grupo 50+)");
  conferir(porque("Exclusiva para pessoas trans.") === "identidade de gênero", "porquê: identidade de gênero");
  conferir(porque("Até 30 anos.") === "idade", "porquê: idade");
  conferir(porque("Não aceitamos tatuados.") === "aparência", "porquê: exclusão por aparência");
  conferir(porque("Sem filhos pequenos.") === "estado civil, filhos ou gravidez", "porquê: família");
}

// ---- título neutro ----
const neutro: [string, string | null][] = [
  ["Vendedora", "Vendedor(a)"],
  ["Vendedor externo", "Vendedor(a) externo(a)"],
  ["Vendedora externa", "Vendedor(a) externo(a)"],
  ["Costureira", "Costureiro(a)"],
  ["Cozinheiro para restaurante", "Cozinheiro(a) para restaurante"],
  ["Operadora de caixa", "Operador(a) de caixa"],
  ["Empregada doméstica", "Empregado(a) doméstico(a)"],
  ["Técnica de enfermagem", "Técnico(a) de enfermagem"],
  ["Secretária", "Secretário(a)"],
  ["Garçom", "Garçom/Garçonete"],
  ["Passadeira", "Passador(a)"],
  ["Açougueiro", "Açougueiro(a)"],
  ["Vendedor(a)", null],
  ["Vendedor/a", null],
  ["Auxiliar de cozinha", null],
  ["Atendente", null],
  ["Motorista de rodotrem", null],
  ["Operador(a) de caixa", null],
  ["Caixa", null],
  ["Primeiro emprego", null],
  ["Setor de vendas", null],
  ["Secretaria escolar", null],
  ["Recepcionista", null],
];
for (const [titulo, esperado] of neutro) {
  const t = tituloNeutro(titulo);
  conferir(t === esperado, `título neutro: ${titulo}`, { t, esperado });
}

// ---- o aceite: o mesmo texto da migração ----
{
  // os textos longos estão quebrados em 'a' || 'b' na migração: junta antes de comparar
  const migracao = readFileSync(
    new URL("../supabase/migrations/20271121120000_vaga_afirmativa.sql", import.meta.url),
    "utf8",
  ).replace(/'\s*\|\|\s*'/g, "");
  for (const g of VALORES_AFIRMATIVA) {
    const texto = textoDoAceite("afirmativa", g).replace(/'/g, "''");
    conferir(migracao.includes(texto), `aceite da afirmativa (${g}) igual ao da migração`);
  }
  conferir(migracao.includes(textoDoAceite("natureza").replace(/'/g, "''")), "aceite da natureza igual ao da migração");
}

console.log(`${total - falhas} de ${total} conferências certas.`);
if (falhas) process.exit(1);
