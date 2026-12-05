// O estágio pelo estudo (src/lib/estagio.ts e src/lib/cursos.ts; migração 20271120120000). Confere a leitura do
// requisito da vaga, o texto que a vaga mostra, o período que avança sozinho e a comparação com o currículo. Com o banco
// local no ar (psql em 127.0.0.1:5498, banco ci_vc2, ou PGURL_ESTAGIO), confere também que o banco dá a mesma resposta
// (privado.cursos_do_texto, privado.semestres_do_estudo e privado.estagio_do_curriculo). Roda com
// `npx tsx scripts/testar-estagio.ts` (sai com erro se algo mudou).

import { execFileSync } from "node:child_process";
import {
  calcularAderencia,
  matchComAVaga,
  motivoDoTeto,
  notaDeEstagio,
  outraArea,
  requisitosDaVaga,
  seloQueNaoBate,
  type CamposDaVaga,
} from "../src/lib/aderencia";
import { cursosDoTexto, areasDosCursos } from "../src/lib/cursos";
import {
  avisoDoEstagio,
  compararComEstagio,
  criterioDoEstagio,
  estagioDoBanco,
  estudandoDoBanco,
  faixaDaVaga,
  lerEstagio,
  semestresDoEstudo,
  textoDoEstagio,
  textoDoEstudando,
  type Estudando,
  type RequisitoEstagio,
} from "../src/lib/estagio";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// --- os cursos -------------------------------------------------------------------------------------------------------

const CURSOS: [string, string[]][] = [
  ["Bacharelado em Ciências Contábeis", ["contabeis"]],
  ["Técnico em Contabilidade", ["contabeis"]],
  ["ciencias contabeis", ["contabeis"]],
  ["Contabilidade", ["contabeis"]],
  ["Medicina Veterinária", ["veterinaria"]],
  ["Medicina", ["medicina"]],
  ["Educação Física", ["educacao_fisica"]],
  ["Física", ["fisica"]],
  ["Administração (8º período, trancado) - Unip", ["administracao"]],
  ["Tecnólogo em Processos Gerenciais (em andamento)", ["administracao"]],
  ["Tecnólogo em Redes de Computadores — Estácio", ["redes"]],
  ["Administração em Turismo", ["administracao", "turismo"]],
  ["Gestão em RH", ["rh"]],
  ["Recursos Humanos", ["rh"]],
  ["Direito", ["direito"]],
  ["Bacharel em Direito", ["direito"]],
  ["Engenharia da Computação", ["computacao"]],
  ["Análise e Desenvolvimento de Sistemas", ["ads"]],
  ["Tecnólogo em Gestão de Agronegócios", ["agronegocio"]],
  ["Técnico Agropecuário Agrícola", ["agropecuaria"]],
  ["Eletrotécnica (em andamento)", ["engenharia_eletrica"]],
  ["Teologia Sistemática", ["teologia"]],
  ["Ensino Médio Técnico", ["texto:ensino medio tecnico"]],
  ["", []],
];
for (const [texto, chaves] of CURSOS) conferir(igual(cursosDoTexto(texto), chaves), `curso: ${texto}`, cursosDoTexto(texto));
conferir(igual(areasDosCursos(["contabeis", "administracao", "texto:x"]), ["gestao"]), "áreas sem repetir e sem a de texto");

// --- o requisito da vaga ---------------------------------------------------------------------------------------------

const contabil: RequisitoEstagio = {
  niveis: ["superior"],
  cursos: ["Ciências Contábeis"],
  parecidos: false,
  unidade: "periodo",
  de: 1,
  ate: 5,
};
conferir(
  textoDoEstagio(contabil) === "Para estudantes de Ciências Contábeis, do 1º ao 5º período",
  "texto: a vaga da cliente",
  textoDoEstagio(contabil),
);
conferir(
  textoDoEstagio({ niveis: ["medio"], cursos: [], parecidos: false, unidade: "ano", de: 2, ate: null }) ===
    "Para quem está cursando ensino médio, a partir do 2º ano",
  "texto: ensino médio a partir do 2º ano",
);
conferir(
  textoDoEstagio({
    niveis: ["superior"],
    cursos: ["Psicologia", "Administração", "Gestão de Recursos Humanos"],
    parecidos: true,
    unidade: "periodo",
    de: null,
    ate: 6,
  }) === "Para estudantes de Psicologia, Administração ou Gestão de Recursos Humanos (ou áreas parecidas), até o 6º período",
  "texto: vários cursos, áreas parecidas e até o 6º",
);
conferir(
  textoDoEstagio({ niveis: ["tecnico", "superior"], cursos: ["Logística"], parecidos: false, unidade: "periodo", de: 3, ate: 3 }) ===
    "Para estudantes de Logística (curso técnico ou faculdade), no 3º período",
  "texto: técnico ou faculdade, no 3º",
);
conferir(igual(faixaDaVaga({ unidade: "ano", de: 1, ate: 3 }), [1, 6]), "faixa: do 1º ao 3º ano são os semestres 1 a 6");
conferir(igual(faixaDaVaga({ unidade: "periodo", de: null, ate: null }), [1, 99]), "faixa: qualquer período");

const lido = lerEstagio(JSON.stringify({ ...contabil, cursos: ["  Ciências   Contábeis ", "Ciências Contábeis"] }));
conferir(lido.ok && igual(lido.estagio.cursos, ["Ciências Contábeis"]), "ler: o curso arrumado e sem repetir", lido);
const invertido = lerEstagio(JSON.stringify({ ...contabil, de: 6, ate: 2 }));
conferir(!invertido.ok && invertido.erro.includes("antes do fim"), "ler: o começo depois do fim", invertido);
const anoDemais = lerEstagio(JSON.stringify({ ...contabil, unidade: "ano", de: 7, ate: null }));
conferir(!anoDemais.ok && anoDemais.erro.includes("entre 1 e 6"), "ler: ano 7 não existe", anoDemais);
conferir(estagioDoBanco(null) === null && estagioDoBanco("x") === null, "do banco: sem objeto, nada");
conferir(
  igual(estagioDoBanco({ niveis: ["superior", "doutorado"], unidade: "ano", de: 9, ate: "2" }), {
    niveis: ["superior"],
    cursos: [],
    parecidos: false,
    unidade: "ano",
    de: null,
    ate: 2,
  }),
  "do banco: só o que tem forma",
);

// --- o período que avança sozinho -----------------------------------------------------------------------------------

const SEMESTRES: [Parameters<typeof semestresDoEstudo>[0], string, [number, number] | null][] = [
  [{ periodo: 3, unidade: "periodo", em: "2026-03-10" }, "2026-12-02", [4, 4]],
  [{ periodo: 3, unidade: "periodo", em: "2026-12-02" }, "2026-12-02", [3, 3]],
  [{ periodo: 3, unidade: "periodo", em: "2026-01-31" }, "2026-02-01", [4, 4]],
  [{ periodo: 5, unidade: "periodo", em: "2025-07-15" }, "2026-12-02", [8, 8]],
  [{ periodo: 2, unidade: "ano", em: "2025-11-01" }, "2026-12-02", [5, 6]],
  [{ periodo: 1, unidade: "ano", em: "2026-02-01" }, "2026-12-02", [1, 2]],
  [{ periodo: null, unidade: "periodo", em: null }, "2026-12-02", null],
];
for (const [e, hoje, esperado] of SEMESTRES)
  conferir(igual(semestresDoEstudo(e, hoje), esperado), `semestres: ${JSON.stringify(e)} em ${hoje}`, semestresDoEstudo(e, hoje));

// --- o currículo com a vaga ------------------------------------------------------------------------------------------

const HOJE = "2026-12-02";
const disse = (periodo: number | null, curso = "Ciências Contábeis", nivel: "medio" | "tecnico" | "superior" = "superior"): Estudando => ({
  situacao: "sim",
  nivel,
  curso,
  periodo,
  unidade: "periodo",
  em: "2026-11-01",
  turno: "noite",
});
type Caso = {
  nome: string;
  r: RequisitoEstagio;
  cv: { escolaridade: string | null; curso?: string | null; estudos?: { nivel: string; curso: string }[]; estudando?: Estudando | null };
  resultado: "sim" | "talvez" | "parecido" | "nao";
  detalhe?: string;
};
const parecidos: RequisitoEstagio = { ...contabil, cursos: ["Psicologia", "Administração"], parecidos: true, de: null, ate: null };
const medio: RequisitoEstagio = { niveis: ["medio"], cursos: [], parecidos: false, unidade: "ano", de: null, ate: null };
const CASOS: Caso[] = [
  { nome: "disse o 3º período", r: contabil, cv: { escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(3) }, resultado: "sim" },
  {
    nome: "disse o 8º período",
    r: contabil,
    cv: { escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(8) },
    resultado: "nao",
    detalhe: "Estuda Ciências Contábeis · 8º período: a vaga pede do 1º ao 5º período",
  },
  { nome: "cursando sem período", r: contabil, cv: { escolaridade: "superior_incompleto", curso: "Bacharelado em Ciências Contábeis" }, resultado: "talvez" },
  {
    nome: "já formado",
    r: contabil,
    cv: { escolaridade: "superior", curso: "Ciências Contábeis" },
    resultado: "nao",
    detalhe: "Já terminou a faculdade: estágio é só para quem está estudando",
  },
  { nome: "trancado", r: contabil, cv: { escolaridade: "superior_incompleto", curso: "Ciências Contábeis (trancado)" }, resultado: "nao" },
  { nome: "outro curso", r: contabil, cv: { escolaridade: "superior_incompleto", curso: "Direito" }, resultado: "nao" },
  { nome: "área parecida", r: parecidos, cv: { escolaridade: "superior_incompleto", curso: "Ciências Contábeis" }, resultado: "parecido" },
  { nome: "o mesmo curso entre os parecidos", r: parecidos, cv: { escolaridade: "superior_incompleto", curso: "Administração de Empresas" }, resultado: "talvez" },
  {
    nome: "disse que não estuda",
    r: contabil,
    cv: { escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: { situacao: "nao" } },
    resultado: "nao",
  },
  {
    nome: "segunda faculdade nos outros estudos",
    r: contabil,
    cv: { escolaridade: "superior", curso: "Administração", estudos: [{ nivel: "superior_incompleto", curso: "Ciências Contábeis" }] },
    resultado: "talvez",
  },
  { nome: "técnico numa vaga só de faculdade", r: contabil, cv: { escolaridade: "tecnico", curso: "Técnico em Contabilidade" }, resultado: "nao" },
  { nome: "ensino médio pela metade", r: medio, cv: { escolaridade: "medio_incompleto" }, resultado: "talvez" },
  { nome: "ensino médio dito", r: { ...medio, de: 1, ate: 2 }, cv: { escolaridade: "medio_incompleto", estudando: { ...disse(2, "", "medio"), unidade: "ano" } as Estudando }, resultado: "sim" },
  { nome: "ensino médio completo", r: medio, cv: { escolaridade: "medio" }, resultado: "nao", detalhe: "Já terminou o ensino médio: estágio é só para quem está estudando" },
  { nome: "sem curso pedido, qualquer faculdade", r: { ...contabil, cursos: [] }, cv: { escolaridade: "superior_incompleto", curso: "Direito", estudando: disse(2, "Direito") }, resultado: "sim" },
];
for (const c of CASOS) {
  const r = compararComEstagio(c.r, c.cv, HOJE);
  conferir(r.resultado === c.resultado && (!c.detalhe || r.detalhe === c.detalhe), `comparar: ${c.nome}`, r);
}
conferir(estudandoDoBanco({ situacao: "sim", nivel: "superior", curso: "Direito", periodo: 15, unidade: "periodo" })?.situacao === "sim", "estudando: o período demais sai");
conferir(estudandoDoBanco({ situacao: "talvez" }) === null, "estudando: sem situação, nada");

// --- a nota (src/lib/aderencia.ts): o estudo faz o papel da função ---------------------------------------------------

const AGORA = Date.parse("2026-12-02T15:00:00Z");
const vagaDeEstagio: CamposDaVaga = {
  titulo: "Estágio em Contabilidade",
  descricao: "Estágio para estudantes de Ciências Contábeis do 1º ao 5º período.",
  escolaridade_minima: "superior_incompleto",
  experiencia: null,
  cnh: null,
  cidade: "Goiânia",
  bairro: "Setor Bueno",
  jornada: null,
  horario_detalhe: null,
  cbo: "413110",
  regime: "estagio",
  estagio: contabil,
};
const pessoa = (cv: Caso["cv"]) => ({
  curriculo: { experiencias: [], cnh: null, ...cv, escolaridade: cv.escolaridade },
  cidade: "Goiânia",
  bairro: "Setor Bueno",
});
const nota = (cv: Caso["cv"], vaga: CamposDaVaga = vagaDeEstagio) =>
  calcularAderencia({ ...requisitosDaVaga(vaga), perguntas: [] }, { ...pessoa(cv), respostas: {} }, AGORA);
const doEstagio = (cv: Caso["cv"]) => nota(cv).criterios.find((k) => k.nome.startsWith("Estágio:"));

conferir(igual(requisitosDaVaga(vagaDeEstagio).estagio, contabil), "requisitos: o estágio vai junto");
conferir(requisitosDaVaga({ ...vagaDeEstagio, regime: "clt" }).estagio === null, "requisitos: fora do estágio, nada");
conferir(
  requisitosDaVaga({ ...vagaDeEstagio, estagio: null }).estagio?.niveis.join() === "superior",
  "requisitos: o estágio sem o bloco fica com o nível da escolaridade",
);
const noPeriodo = nota({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(3) });
const k3 = noPeriodo.criterios.find((k) => k.nome.startsWith("Estágio:"));
conferir(
  k3?.nome === "Estágio: estudantes de Ciências Contábeis, do 1º ao 5º período" && k3.ok === true && k3.parte === undefined &&
    k3.funcao === true && k3.obrigatorio === true && !k3.selo,
  "nota: estuda o curso no período, inteiro",
  k3,
);
conferir(
  !noPeriodo.criterios.some((k) => k.nome.startsWith("Escolaridade") || k.nome === "Experiência na função"),
  "nota: no estágio, sem a escolaridade e sem a experiência na função",
  noPeriodo.criterios.map((k) => k.nome),
);
conferir(noPeriodo.nota === 85 && notaDeEstagio(noPeriodo) && noPeriodo.perfil === "experiencia", "nota: 85% (dois itens)", noPeriodo.nota);
const semPeriodo = doEstagio({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(null) });
conferir(semPeriodo?.ok === true && semPeriodo.parte === 0.8, "nota: sem dizer o período, 0,8", semPeriodo);
const pelaMetade = doEstagio({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis" });
conferir(pelaMetade?.ok === true && pelaMetade.parte === 0.8, "nota: só o currículo pela metade, sem período, 0,8", pelaMetade);
const formado = nota({ escolaridade: "superior", curso: "Ciências Contábeis" });
const kf = formado.criterios.find((k) => k.nome.startsWith("Estágio:"));
conferir(
  kf?.ok === false && kf.selo === "Só para estudantes" && (formado.nota ?? 100) <= 45 && outraArea(formado) &&
    formado.faltam.length === 1 && seloQueNaoBate(formado)?.selo === "Só para estudantes",
  "nota: já formado, até 45%, com o selo",
  { kf, nota: formado.nota },
);
// sem o estudo, a função vale 0 e a nota já fica abaixo do teto (40%); o motivo, quando parar no teto
conferir(formado.nota === 40, "nota: já formado, 40%", formado.nota);
conferir(
  motivoDoTeto({ teto: 45, faltam: formado.faltam }) === "Falta o estudo que o estágio pede: a nota vai até 45%.",
  "nota: o motivo do teto",
  motivoDoTeto({ teto: 45, faltam: formado.faltam }),
);
conferir(
  doEstagio({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(8) })?.selo === "Fora do período",
  "nota: fora do período, com o selo",
);
conferir(doEstagio({ escolaridade: "superior_incompleto", curso: "Direito" })?.selo === "Outro curso", "nota: outro curso, com o selo");
// o % aparece para quem procura também quando não combina (com o motivo no lugar do número)
const matchFormado = matchComAVaga(vagaDeEstagio, pessoa({ escolaridade: "superior", curso: "Ciências Contábeis" }), AGORA);
conferir(matchFormado !== null && (matchFormado.nota ?? 100) <= 45, "match: o formado vê a nota baixa, com o motivo", matchFormado?.nota);
const matchAluno = matchComAVaga(vagaDeEstagio, pessoa({ escolaridade: "medio", estudando: disse(2) }), AGORA);
conferir(matchAluno !== null && (matchAluno.nota ?? 0) >= 80, "match: o primeiro emprego que estuda o curso tem %", matchAluno?.nota);
// fora do estágio, a mesma vaga conta como antes (a função)
const clt = nota({ escolaridade: "superior", curso: "Ciências Contábeis" }, { ...vagaDeEstagio, regime: "clt", titulo: "Auxiliar contábil" });
conferir(
  clt.criterios.some((k) => k.nome === "Experiência na função") && !clt.criterios.some((k) => k.nome.startsWith("Estágio")),
  "nota: fora do estágio, a experiência na função",
  clt.criterios.map((k) => k.nome),
);

// --- o que a página da vaga diz, e os textos ------------------------------------------------------------------------

const aviso = (cv: Caso["cv"], r: RequisitoEstagio = contabil) => avisoDoEstagio(compararComEstagio(r, cv, HOJE), r);
conferir(aviso({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(3) }) === null, "aviso: combinando, nada");
const a1 = aviso({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis" });
conferir(
  a1?.modo === "pergunta" && a1.titulo === "Você ainda está estudando?" &&
    a1.texto.startsWith("A vaga é para estudantes de Ciências Contábeis, do 1º ao 5º período, e o seu currículo diz que você está cursando Ciências Contábeis."),
  "aviso: o currículo pela metade pergunta se ainda estuda",
  a1,
);
const a2 = aviso({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(null) });
conferir(a2?.modo === "pergunta" && a2.titulo === "Em que período você está?" && a2.botao === "Dizer o período", "aviso: sem o período, a pergunta", a2);
const a3 = aviso({ escolaridade: "superior", curso: "Ciências Contábeis" });
conferir(
  a3?.modo === "aviso" && a3.titulo === "Esta vaga é só para quem está estudando" &&
    a3.texto.startsWith("Seu currículo diz que você já terminou a faculdade.") && a3.texto.endsWith("diga aqui para poder se candidatar."),
  "aviso: já formado",
  a3,
);
const a4 = aviso({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(8) });
conferir(
  a4?.titulo === "Fora do período que a vaga pede" && a4.texto.includes("você estuda Ciências Contábeis, no 8º período."),
  "aviso: fora do período",
  a4,
);
const a5 = aviso({ escolaridade: "superior_incompleto", curso: "Direito" });
conferir(a5?.titulo === "A vaga pede outro estudo" && a5.texto.includes("está cursando Direito."), "aviso: outro curso", a5);
const a6 = aviso({ escolaridade: "medio" });
conferir(a6?.titulo === "Esta vaga é só para quem está estudando" && a6.botao === "Estou estudando", "aviso: não estuda", a6);
conferir(
  aviso({ escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: disse(3) }, parecidos) === null,
  "aviso: área parecida com o período dito, nada",
);
const antigo = aviso(
  { escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudando: { ...disse(1), em: "2025-11-20" } as Estudando },
);
conferir(
  antigo?.modo === "pergunta" && antigo.titulo === "Confira o seu período" && antigo.texto.includes("no 3º período"),
  "aviso: disse o período há mais de um ano, pede para conferir",
  antigo,
);
conferir(textoDoEstudando(disse(3), HOJE) === "Ciências Contábeis · 3º período · aulas à noite", "texto: o que estuda", textoDoEstudando(disse(3), HOJE));
conferir(textoDoEstudando(disse(3), "2027-02-15") === "Ciências Contábeis · 4º período · aulas à noite", "texto: o período de hoje");
conferir(textoDoEstudando({ situacao: "nao" }, HOJE) === "não" && textoDoEstudando(null, HOJE) === null, "texto: não estuda, sem resposta");
conferir(criterioDoEstagio(contabil) === "Estudante de Ciências Contábeis, do 1º ao 5º período", "critério da Triagem", criterioDoEstagio(contabil));
conferir(criterioDoEstagio(medio) === "Cursando ensino médio", "critério da Triagem: ensino médio", criterioDoEstagio(medio));

// --- o banco dá a mesma resposta ------------------------------------------------------------------------------------

function sql(texto: string): string | null {
  try {
    return execFileSync(
      "psql",
      process.env.PGURL_ESTAGIO
        ? [process.env.PGURL_ESTAGIO, "-At", "-c", texto]
        : ["-h", "127.0.0.1", "-p", "5498", "-U", "postgres", "-d", "ci_vc2", "-At", "-c", texto],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 20_000 },
    ).trim();
  } catch {
    return null;
  }
}
const lit = (v: unknown) => (v === null || v === undefined ? "null" : `'${String(typeof v === "string" ? v : JSON.stringify(v)).replace(/'/g, "''")}'`);

if (sql("select 1") !== "1") {
  console.log("(o banco local não está no ar: a comparação com o banco ficou de fora)");
} else {
  for (const [texto] of CURSOS) {
    const doBanco = sql(`select array_to_json(privado.cursos_do_texto(${lit(texto)}))`);
    conferir(doBanco === JSON.stringify(cursosDoTexto(texto)), `banco, curso: ${texto}`, doBanco);
  }
  for (const [e, hoje, esperado] of SEMESTRES) {
    const doBanco = sql(
      `select coalesce(array_to_json(privado.semestres_do_estudo(${e.periodo ?? "null"}, ${lit(e.unidade)}, ${lit(e.em)}::date, ${lit(hoje)}::date))::text, 'null')`,
    );
    conferir(doBanco === JSON.stringify(esperado), `banco, semestres: ${JSON.stringify(e)}`, doBanco);
  }
  for (const c of CASOS) {
    const doBanco = sql(
      `select coalesce((select resultado from privado.estagio_do_curriculo(${lit(c.r)}::jsonb, ${lit(c.cv.escolaridade)}, ${lit(c.cv.curso ?? null)}, ${lit(c.cv.estudos ?? [])}::jsonb, ${lit(c.cv.estudando ?? null)}::jsonb, ${lit(HOJE)}::date)), 'nao')`,
    );
    conferir(doBanco === c.resultado, `banco, comparar: ${c.nome}`, doBanco);
  }
}

console.log(falhas ? `\n${falhas} de ${total} conferências falharam.` : `${total} conferências, todas certas.`);
process.exit(falhas ? 1 : 0);
