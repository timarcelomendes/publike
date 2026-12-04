// A bateria da nota de aderência (claude/plano-pesos-da-aderencia.md), sem banco: os casos de sempre com a nota
// esperada e 4.000 combinações sorteadas que conferem as regras. Roda com `npx tsx scripts/testar-aderencia.ts`
// (sai com erro se algo mudou). Mudou um peso de propósito? Ajuste os números esperados aqui, no mesmo commit.
import {
  calcularAderencia,
  matchComAVaga,
  perfilDaVaga,
  soPelaHabilidade,
  TETO_SEM_OBRIGATORIO,
  type Aderencia,
} from "../src/lib/aderencia";
import { entraEmParaAVaga } from "../src/lib/talentos";

const agora = Date.UTC(2026, 10, 11);
const semana = ["seg", "ter", "qua", "qui", "sex"];
const h = (inicio: string, fim: string, dias = semana) => ({ escala: null, dias, turnos: [{ inicio, fim }], obs: "" });
type V = Record<string, unknown> & { nome: string; titulo: string };
const vaga = (nome: string, o: Record<string, unknown>): V => ({
  nome,
  titulo: nome,
  descricao: "",
  cbo: null,
  escolaridade_minima: null,
  experiencia: null,
  cnh: null,
  cidade: "Goiânia",
  bairro: null,
  jornada: null,
  horario: null,
  perguntas: [],
  ...o,
});
const exp = (cargo: string, inicio: string, fim: string | null) => ({ cargo, onde: "Empresa", inicio, fim, descricao: "" });
const P = (o: Record<string, unknown> = {}, onde: { cidade?: string } = {}) => ({
  curriculo: {
    escolaridade: "medio",
    curso: null,
    experiencias: [],
    cnh: null,
    disponibilidade: ["manha", "tarde"],
    cursos: [],
    estudos: [],
    titulo: null,
    habilidades: [],
    ...o,
  },
  respostas: {},
  cidade: onde.cidade ?? "Goiânia",
  bairro: null,
});

const V1 = vaga("Engenheiro de dados", { descricao: "Pipelines de dados em Python e SQL na nuvem." });
const V2 = vaga("Atendente (aceita sem)", {
  titulo: "Atendente de loja",
  experiencia: "sem",
  escolaridade_minima: "medio",
  horario: h("08:00", "17:00"),
});
const V3 = vaga("Atendente (não informou)", {
  titulo: "Atendente de loja",
  escolaridade_minima: "medio",
  horario: h("08:00", "17:00"),
  descricao: "Atendimento ao cliente e caixa.",
});
const V4 = vaga("Atendente (texto)", {
  titulo: "Atendente de loja",
  horario: h("08:00", "17:00"),
  descricao: "Não é necessário ter experiência. Treinamos você.",
});
const V5 = vaga("Motorista de caminhão", { cnh: "D", experiencia: "1_ano", horario: h("06:00", "15:00") });
const V6 = vaga("Técnico de enfermagem", {
  escolaridade_minima: "tecnico",
  horario: { escala: "12x36", dias: [], turnos: [{ inicio: "07:00", fim: "19:00" }], obs: "" },
});
const V7 = vaga("Jovem aprendiz administrativo", { cbo: "411005", horario: h("08:00", "12:00") });
const V8 = vaga("Auxiliar de enfermagem", { horario: h("07:00", "13:00") });
const V9 = vaga("Vendedor externo", { cnh: "B", descricao: "Visitar clientes." });
const V10 = vaga("Estágio em Direito", { experiencia: "sem", descricao: "Não é necessário ter experiência." });
// os falsos positivos do relatório do Admin (11/11/2026)
const V11 = vaga("Estágio em ciências contábeis", { titulo: "Estagio na área de ciências contábeis" });
const V12 = vaga("Departamento Contábil", {});
// "experiência" no título não é função (19/11/2026, Marcelo: "o match não está fazendo sentido"): dava "área parecida:
// transporte e logística" a quem foi almoxarife, porque "experiência" e "expedição" começam com "expe"
const V20 = vaga("Esteticista com experiência em injetáveis", { cbo: "322130", experiencia: "2_anos" });
const V13 = vaga("Auxiliar Fiscal", {});
const V14 = vaga("Auxiliar administrativo", {});

const primeiro = P();
const cursoDeDados = P({ cursos: ["Análise de dados com Python"] });
const faculdadeDeDados = P({ escolaridade: "superior_incompleto", curso: "Ciência de dados" });
const engenhariaCivil = P({ escolaridade: "superior", curso: "Engenharia Civil" });
const analista = P({ experiencias: [exp("Analista de dados", "2024-01", "2025-12")] });
const atendente = P({ experiencias: [exp("Atendente", "2023-06", "2025-06")] });
const vendedora = P({ experiencias: [exp("Vendedora", "2024-06", "2025-06")] });
const pedreiro = P({ escolaridade: "fundamental", experiencias: [exp("Pedreiro", "2022-01", "2025-01")] });
const motoristaB = P({ cnh: "B", experiencias: [exp("Motorista", "2022-01", "2025-01")] });
const motoristaD = P({ cnh: "D", experiencias: [exp("Motorista de caminhão", "2022-01", "2025-01")] });
const tecnicaEnfermagem = P({ escolaridade: "tecnico", curso: "Técnico em enfermagem", disponibilidade: ["escala"] });
const deLonge = P({ disponibilidade: ["noite"] }, { cidade: "Trindade" });
const estudanteDeDireito = P({ escolaridade: "superior_incompleto", curso: "Direito" });
const biologia = P({ escolaridade: "superior_incompleto", curso: "Ciências biológicas" });
const contabeis = P({ escolaridade: "superior_incompleto", curso: "Ciências contábeis" });
const cursoDeDP = P({ cursos: ["Departamento pessoal"] });
const auxiliarDeDP = P({ experiencias: [exp("Auxiliar de departamento pessoal", "2023-01", "2025-01")] });
const atendenteSemMedio = P({ escolaridade: "medio_incompleto", experiencias: [exp("Atendente", "2023-06", "2025-06")] });

// [vaga, pessoa, nome, a nota da empresa, o % de quem procura (null: sem %), entra em Talentos › Para a sua vaga]
const casos: [V, ReturnType<typeof P>, string, number | null, number | null, boolean][] = [
  [V1, analista, "analista de dados", 85, 85, true],
  [V1, primeiro, "primeiro emprego sem nada", 40, null, false],
  [V1, cursoDeDados, "primeiro emprego + curso", 70, 70, true],
  [V1, faculdadeDeDados, "primeiro emprego + faculdade da área", 76, 76, true],
  [V1, engenhariaCivil, "Engenharia Civil", 40, null, false],
  [V1, atendente, "atendente", 40, 40, false],
  [V2, atendente, "atendente", 96, 96, true],
  [V2, vendedora, "vendedora (área parecida)", 79, 79, true],
  [V2, primeiro, "primeiro emprego", 72, 72, false],
  [V2, pedreiro, "pedreiro sem o médio", 45, 45, false],
  [V2, deLonge, "longe e só à noite", 33, 33, false],
  [V2, atendenteSemMedio, "atendente sem o médio", 45, 45, false],
  [V3, primeiro, "primeiro emprego", 72, 72, false],
  [V3, vendedora, "vendedora", 79, 79, true],
  [V4, primeiro, "primeiro emprego", 72, 72, false],
  [V5, motoristaD, "motorista com CNH D", 95, 95, true],
  [V5, motoristaB, "motorista com CNH B", 45, 45, false],
  [V5, primeiro, "primeiro emprego", 23, 23, false],
  [V6, tecnicaEnfermagem, "técnico em enfermagem", 64, 64, true],
  [V6, primeiro, "primeiro emprego", 24, null, false],
  [V7, atendente, "atendente (outra área)", 72, 72, false],
  [V7, primeiro, "primeiro emprego", 72, 72, false],
  [V8, tecnicaEnfermagem, "técnico em enfermagem, só escala", 45, 45, false],
  [V8, primeiro, "primeiro emprego", 40, null, false],
  [V9, vendedora, "vendedora sem CNH", 45, 45, false],
  [V9, primeiro, "primeiro emprego", 27, null, false],
  [V10, estudanteDeDireito, "estudante de Direito", 76, 76, true],
  [V10, primeiro, "primeiro emprego sem Direito", 40, null, false],
  [V10, atendente, "atendente", 40, 40, false],
  [V11, biologia, "Ciências biológicas", 40, null, false],
  [V11, contabeis, "Ciências contábeis", 76, 76, true],
  [V12, cursoDeDP, "curso de departamento pessoal", 40, null, false],
  [V12, auxiliarDeDP, "auxiliar de departamento pessoal (área parecida)", 76, 76, true],
  [V20, P({ experiencias: [exp("Almoxarife", "2018-01", "2024-01")] }), "almoxarife na vaga de esteticista", 20, 20, false],
  [V20, P({ experiencias: [exp("Esteticista", "2019-01", null)] }), "esteticista na vaga de esteticista", 92, 92, true],
  [V13, pedreiro, "pedreiro", 40, 40, false],
  [V13, primeiro, "primeiro emprego", 40, null, false],
  [V14, primeiro, "primeiro emprego", 72, 72, false],
];

// O tempo na mesma função (22/11/2026; Marcelo: "6M = PERDE X %, 5 ANOS 100%"): o mesmo trabalho com 2 meses, 6 meses,
// 1 ano, 2 anos e 6 anos, na vaga de entrada (a função pesa 30% e começa na metade) e numa de experiência sem tempo
// pedido (pesa 60%); e as atividades lidas pela IA ("nao": conta como função parecida; "parte": o tempo vale 20% menos).
const V30 = vaga("Mecânico de automóveis", { horario: h("08:00", "17:00"), escolaridade_minima: "medio" });
const tempoNaFuncao: [V, string, Record<string, unknown>, Record<string, unknown> | null, number][] = [
  [V2, "atendente há 2 meses", { experiencias: [exp("Atendente", "2026-08", "2026-09")] }, null, 82],
  [V2, "atendente há 6 meses", { experiencias: [exp("Atendente", "2025-01", "2025-06")] }, null, 88],
  [V2, "atendente há 6 anos", { experiencias: [exp("Atendente", "2019-01", "2024-12")] }, null, 100],
  [V30, "mecânico há 2 meses", { experiencias: [exp("Mecânico", "2026-08", "2026-09")] }, null, 64],
  [V30, "mecânico há 6 meses", { experiencias: [exp("Mecânico", "2025-01", "2025-06")] }, null, 76],
  [V30, "mecânico há 1 ano", { experiencias: [exp("Mecânico", "2024-01", "2024-12")] }, null, 85],
  [V30, "mecânico há 2 anos", { experiencias: [exp("Mecânico", "2023-01", "2024-12")] }, null, 91],
  [V30, "mecânico há 6 anos", { experiencias: [exp("Mecânico", "2019-01", "2024-12")] }, null, 100],
  [V30, "mecânico há 6 anos, atividades em parte", { experiencias: [exp("Mecânico", "2019-01", "2024-12")] }, { resultado: "parte", trecho: "x" }, 88],
  [V30, "mecânico há 6 anos, outras atividades", { experiencias: [exp("Mecânico", "2019-01", "2024-12")] }, { resultado: "nao", trecho: "x" }, 76],
  [V30, "mecânico sem as datas", { experiencias: [exp("Mecânico", "", null)] }, null, 70],
];
let falhas = 0;
const falhou = (texto: string) => {
  falhas++;
  console.error(`✗ ${texto}`);
};

for (const [v, nome, cv, atividades, esperada] of tempoNaFuncao) {
  const a = calcularAderencia({ ...v, perguntas: [] } as never, { ...P(cv), atividades } as never, agora);
  if (a.nota !== esperada) falhou(`${v.nome} × ${nome}: devia dar ${esperada}, agora ${a.nota}`);
}
for (const [v, p, nome, empresa, pessoa, talentos] of casos) {
  const a = calcularAderencia({ ...v, perguntas: [] } as never, p as never, agora);
  const m = matchComAVaga({ ...v, horario_detalhe: v.horario } as never, p as never, agora);
  const aqui = `${v.nome} × ${nome}`;
  if (a.nota !== empresa) falhou(`${aqui}: a empresa via ${empresa}, agora ${a.nota}`);
  if ((m?.nota ?? null) !== pessoa) falhou(`${aqui}: a pessoa via ${pessoa ?? "sem %"}, agora ${m?.nota ?? "sem %"}`);
  if (entraEmParaAVaga(a) !== talentos) falhou(`${aqui}: Talentos ${talentos ? "devia" : "não devia"} mostrar`);
}

const perfis: [V, string][] = [
  [V1, "experiencia"],
  [V2, "entrada"],
  [V3, "entrada"],
  [V4, "entrada"],
  [V5, "experiencia"],
  [V6, "experiencia"],
  [V7, "entrada"],
  [V8, "experiencia"],
  [V9, "experiencia"],
  [V10, "experiencia"],
  [V13, "experiencia"],
  [V14, "entrada"],
];
for (const [v, esperado] of perfis) {
  const perfil = perfilDaVaga(v as never);
  if (perfil !== esperado) falhou(`${v.nome}: o perfil devia ser ${esperado}, agora ${perfil}`);
}

// as regras, em combinações sorteadas (sempre as mesmas: o sorteio tem semente)
let semente = 42;
const sortear = (n: number) => {
  semente = (semente * 1103515245 + 12345) % 2 ** 31;
  return semente % n;
};
const exp1 = (cargo: string) => ({ cargo, onde: "X", inicio: "2023-01", fim: "2025-01", descricao: "" });
const evidencias: [string, Record<string, unknown>][] = [
  ["mesma", { experiencias: [exp1("Atendente")] }],
  ["parecida", { experiencias: [exp1("Vendedora")] }],
  ["estudo", { curso: "Gestão de atendimento" }],
  ["curso", { cursos: ["Atendimento ao cliente"] }],
  ["habilidade", { habilidades: ["Atendimento"] }],
  ["primeiro emprego", {}],
  ["outra área", { experiencias: [exp1("Pedreiro")] }],
];
for (let i = 0; i < 4000; i++) {
  const v = {
    titulo: "Atendente de loja",
    descricao: "",
    cbo: null,
    escolaridade_minima: [null, "medio"][sortear(2)],
    experiencia: [null, "sem", "6_meses", "1_ano"][sortear(4)],
    cnh: [null, "B"][sortear(2)],
    cidade: "Goiânia",
    bairro: null,
    jornada: null,
    horario: sortear(2) ? h("08:00", "17:00", ["seg", "ter"]) : null,
    perguntas: [],
  };
  const base = {
    escolaridade: ["medio", "fundamental"][sortear(2)],
    cnh: [null, "B"][sortear(2)],
    disponibilidade: [[], ["manha"], ["manha", "tarde"], ["noite"]][sortear(4)],
    cursos: [],
    estudos: [],
    titulo: null,
    habilidades: [],
    curso: null,
    experiencias: [],
  };
  const cidade = ["Goiânia", "Trindade", "Anápolis"][sortear(3)];
  const notas: Aderencia[] = evidencias.map(([, e]) =>
    calcularAderencia(v as never, { curriculo: { ...base, ...e }, respostas: {}, cidade, bairro: null } as never, agora),
  );
  const brutas = notas.map((a) => a.bruta ?? -1);
  for (let k = 0; k < 5; k++)
    if (brutas[k] < brutas[k + 1] - 0.5) {
      falhou(`mais da função deu nota menor: ${evidencias[k][0]} ${brutas[k]} < ${evidencias[k + 1][0]} ${brutas[k + 1]}`);
      break;
    }
  if (notas[0].perfil === "experiencia" && (notas[5].nota ?? 0) > 40)
    falhou(`primeiro emprego sem nada passou de 40% numa vaga de experiência (${notas[5].nota})`);
  for (const a of notas)
    if (a.faltam.length && (a.nota ?? 0) > TETO_SEM_OBRIGATORIO)
      falhou(`faltando ${a.faltam.join(", ")}, a nota passou de ${TETO_SEM_OBRIGATORIO}% (${a.nota})`);
  if (notas[0].perfil === "entrada" && Math.max(notas[4].nota ?? 0, notas[5].nota ?? 0, notas[6].nota ?? 0) > 79)
    falhou(`na vaga de entrada, quem só tem habilidade ou nada da função passou de 79%`);
  if (notas[0].perfil === "entrada" && notas[5].bruta !== notas[6].bruta)
    falhou(`na vaga de entrada, primeiro emprego (${notas[5].bruta}) e outra área (${notas[6].bruta}) ficaram diferentes`);
}

// "sistema" só diz a função de TI com o contexto (22/11/2026; Marcelo, com farmacêutica, professora e operadora de caixa
// em "pessoas para Analista de sistemas"): "Sistema de gestão", "sistema ERP" e o SNGPC não são estudo da função
{
  const analista = vaga("Analista de sistemas", { experiencia: "sem", escolaridade_minima: "superior" });
  const funcao = (o: Record<string, unknown>) => calcularAderencia(analista as never, P({ escolaridade: "superior", ...o }) as never, agora).funcao;
  const casosSistema: [string, Record<string, unknown>, boolean][] = [
    ["curso SNGPC (farmácia)", { titulo: "Farmacêutico", cursos: ["Sistema Nacional de Gerenciamento de Produtos Controlados"] }, false],
    ["habilidade sistema ERP", { titulo: "Operadora de caixa", habilidades: ["Sistema ERP", "Sistema de gestão"] }, false],
    ["cargo operador de sistema de monitoramento", { experiencias: [exp("Operador de sistema de monitoramento", "2023-01", "2024-01")] }, false],
    ["faculdade de Sistemas de Informação", { curso: "Sistemas de Informação" }, true],
    ["curso Análise e desenvolvimento de sistemas", { curso: "Análise e desenvolvimento de sistemas" }, true],
    // 27/11/2026: o Eric, farmacêutico, com 75% ("desenvolvimento" ~ "desenvolvedor")
    ["cargo Analista de Desenvolvimento Farmacotécnico", { titulo: "Farmacêutico", experiencias: [exp("Analista de Desenvolvimento Farmacotécnico", "2023-07", "2026-11")] }, false],
    ["cargo Desenvolvedor de Software", { experiencias: [exp("Desenvolvedor de Software Full Stack", "2021-01", "2026-08")] }, true],
    ["cargo Desenvolvedor web", { experiencias: [exp("Desenvolvedor web", "2022-01", "2026-08")] }, true],
  ];
  for (const [nome, o, deveContar] of casosSistema) {
    const f = funcao(o) ?? 0;
    if (deveContar !== f >= 0.5) falhou(`Analista de sistemas · ${nome}: a função deu ${f}${deveContar ? ", devia contar" : ", não devia contar"}`);
  }
}

// a vaga de entrada só pela habilidade fica fora das "que mais combinam" (04/12/2026; Marcelo: o analista de SEO e
// suporte técnico recebeu três vagas de atendente, 72% pela habilidade "Atendimento ao público"); o primeiro emprego
// não
{
  const farmacia = vaga("Atendente de farmácia", { experiencia: "sem", escolaridade_minima: "medio" });
  const ti = P({
    escolaridade: "superior_incompleto",
    curso: "Ciência da Computação",
    titulo: "Analista de SEO local e suporte técnico",
    experiencias: [exp("Analista de apoio à liderança de equipe", "2026-04", null)],
    habilidades: ["Atendimento ao público", "SEO local", "Suporte básico de hardware e software"],
  });
  const casosHabilidade: [string, ReturnType<typeof P>, boolean][] = [
    ["analista de TI com a habilidade de atendimento", ti, true],
    ["primeiro emprego com a habilidade", P({ habilidades: ["Atendimento ao público"] }), false],
    ["atendente", P({ experiencias: [exp("Atendente", "2023-01", "2025-01")] }), false],
    ["curso de atendimento", P({ titulo: "Pedreiro", cursos: ["Atendimento ao cliente"] }), false],
  ];
  for (const [nome, pessoa, fora] of casosHabilidade) {
    const a = calcularAderencia(farmacia as never, pessoa as never, agora);
    if (soPelaHabilidade(a) !== fora)
      falhou(`Atendente de farmácia · ${nome}: só pela habilidade deu ${soPelaHabilidade(a)} (${a.nota}%, ${a.funcao})`);
  }
}

// a escola do curso e a palavra solta da habilidade não contam (04/12/2026; Marcelo: Yuri, de expedição e logística,
// com 68% em Auxiliar de obras pelo curso "Administração (Obra Kolping do Brasil)" e pela habilidade "Montagem e
// manutenção de computadores", numa vaga que fala em "termos de manutenção")
{
  const obras = vaga("Auxiliar de obras I", {
    experiencia: "sem",
    escolaridade_minima: "fundamental",
    descricao:
      "Separar e organizar materiais. Entregar documentos e termos de manutenção. Limpeza do canteiro de obras.",
  });
  const yuri = P({
    escolaridade: "medio",
    experiencias: [exp("Controle de expedição", "2022-01", "2023-01"), exp("Aux. de Logística", "2023-02", "2024-01")],
    habilidades: ["Montagem e manutenção de computadores", "Excel intermediário"],
    cursos: ["Administração (Obra Kolpping do Brasil)", "Montagem e manutenção de Computadores"],
  });
  const a = calcularAderencia(obras as never, yuri as never, agora);
  if ((a.funcao ?? 0) > 0) falhou(`Auxiliar de obras · Yuri: o curso "(Obra Kolpping)" contou na função (${a.funcao})`);
  if (a.criterios.some((k) => k.extra && !k.sinal))
    falhou(`Auxiliar de obras · Yuri: "manutenção de computadores" contou como habilidade que a vaga cita`);
  const office = vaga("Auxiliar administrativo", {
    experiencia: "sem",
    descricao: "Domínio do Office e de planilhas.",
  });
  const b = calcularAderencia(office as never, P({ habilidades: ["Pacote Office"] }) as never, agora);
  if (!b.criterios.some((k) => k.extra && /Office/.test(k.detalhe ?? "")))
    falhou(`Auxiliar administrativo: "Pacote Office" devia contar numa vaga que pede "Office"`);
}

if (falhas) {
  console.error(`\n${falhas} ${falhas === 1 ? "falha" : "falhas"}.`);
  process.exit(1);
}
console.log(`✓ ${casos.length} casos, ${perfis.length} perfis e 4.000 combinações conferidos.`);
