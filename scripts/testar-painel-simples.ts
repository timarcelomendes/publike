// O painel simples de quem contrata (lib/painel-simples.ts e lib/modo-painel.ts; claude/plano-painel-simples-e-
// completo.md): as linhas de cada pessoa (o último trabalho, o estudo, onde mora em relação à vaga), a mensagem do
// "Chamar no WhatsApp" e o menu de três itens. Roda com `npx tsx scripts/testar-painel-simples.ts`.

import { gruposDaConta, gruposDoModo, PAGINAS_DO_SIMPLES } from "../src/lib/modo-painel";
import {
  duracaoEmTexto,
  estudoEmUmaLinha,
  experienciaEmUmaLinha,
  mensagemDoChamado,
  pertoDaVaga,
} from "../src/lib/painel-simples";

let falhas = 0;
let total = 0;
function igual(obtido: unknown, esperado: unknown, nome: string) {
  total++;
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) {
    falhas++;
    console.error(`✗ ${nome}\n    obtido:   ${JSON.stringify(obtido)}\n    esperado: ${JSON.stringify(esperado)}`);
  }
}

// a duração
igual(duracaoEmTexto(1), "1 mês", "1 mês");
igual(duracaoEmTexto(8), "8 meses", "meses");
igual(duracaoEmTexto(12), "1 ano", "um ano");
igual(duracaoEmTexto(13), "1 ano e 1 mês", "ano e mês");
igual(duracaoEmTexto(38), "3 anos e 2 meses", "anos e meses");
igual(duracaoEmTexto(0), "1 mês", "nunca zero");

// o último trabalho
const hoje = "2026-12";
igual(experienciaEmUmaLinha([], hoje), "Primeiro emprego", "sem experiência");
igual(experienciaEmUmaLinha(null, hoje), "Primeiro emprego", "sem a lista");
igual(
  experienciaEmUmaLinha([{ cargo: "Atendente", inicio: "2024-10", fim: "2025-10", atual: false }], hoje),
  "Último trabalho: Atendente, por 1 ano e 1 mês",
  "o que acabou, com o tempo",
);
igual(
  experienciaEmUmaLinha([{ cargo: "Balconista", inicio: "2023-03", fim: null, atual: true }], hoje),
  "Balconista há 3 anos e 10 meses (trabalho atual)",
  "o atual, até hoje",
);
igual(
  experienciaEmUmaLinha([{ cargo: "Repositor", inicio: "", fim: null }], hoje),
  "Último trabalho: Repositor",
  "sem as datas (sem o começo, não dá para saber se é o atual)",
);
igual(
  experienciaEmUmaLinha([{ cargo: "Repositor", inicio: "2026-01", fim: null }], hoje),
  "Repositor há 1 ano (trabalho atual)",
  "das antigas: com o começo e sem o fim, é o atual",
);
igual(
  experienciaEmUmaLinha([{ cargo: "Garçom", inicio: "", fim: "2025-01", atual: false }], hoje),
  "Último trabalho: Garçom",
  "sem o começo: sem o tempo",
);
igual(
  experienciaEmUmaLinha([{ cargo: "  ", inicio: "2025-01", fim: "2025-06", atual: false }], hoje),
  "Último trabalho: Sem o nome do cargo, por 6 meses",
  "sem o cargo",
);

// o estudo mais alto
igual(estudoEmUmaLinha(null), null, "sem currículo");
igual(estudoEmUmaLinha({ escolaridade: "medio" }), "Ensino médio completo", "o principal");
igual(
  estudoEmUmaLinha({ escolaridade: "medio", estudos: [{ nivel: "tecnico", curso: "Enfermagem" }] }),
  "Técnico",
  "o mais alto dos outros",
);
igual(estudoEmUmaLinha({ escolaridade: null }), null, "sem estudo");

// onde a pessoa mora em relação à vaga
igual(
  pertoDaVaga({ cidade: "Goiânia", bairro: "Setor Bueno" }, { cidade: "Goiânia", bairro: "Setor Bueno" }),
  "no mesmo bairro da vaga",
  "mesmo bairro",
);
igual(
  pertoDaVaga({ cidade: "Goiânia", bairro: "Setor Oeste" }, { cidade: "Goiânia", bairro: "Setor Bueno" }),
  "na mesma região da vaga",
  "mesma região",
);
igual(pertoDaVaga({ cidade: "Goiânia", bairro: "Setor Bueno" }, { cidade: null, bairro: null }), null, "vaga sem lugar");
const longe = pertoDaVaga({ cidade: "Aparecida de Goiânia", bairro: "Centro" }, { cidade: "Goiânia", bairro: "Setor Bueno" });
igual(/^a uns \d+ km da vaga$/.test(longe ?? ""), true, `outra cidade, em km (${longe})`);

// a mensagem do "Chamar no WhatsApp"
igual(
  mensagemDoChamado({ primeiro: "Ana", empresa: "Padaria Pão Quente", vaga: "Atendente de loja" }),
  "Olá, Ana! Aqui é da Padaria Pão Quente. Vi o seu interesse na vaga de Atendente de loja no Publike. Podemos conversar?",
  "com o nome, a empresa e a vaga",
);
igual(
  mensagemDoChamado({ primeiro: "", empresa: null, vaga: "Caixa" }),
  "Olá! Vi o seu interesse na vaga de Caixa no Publike. Podemos conversar?",
  "sem o nome e sem a empresa",
);

// o menu do simples: três itens, sem o Hoje e sem as ferramentas
const simples = gruposDoModo("contratar", "comercio", { simples: true });
igual(
  simples.flatMap((g) => g.secoes.map((s) => s.nome)),
  ["Candidatos", "Vagas", "Mensagens"],
  "o menu do simples",
);
igual(
  gruposDoModo("contratar", "agencia", { simples: true }).flatMap((g) => g.secoes.map((s) => s.nome)),
  ["Candidatos", "Vagas", "Mensagens"],
  "a agência no simples: o mesmo menu",
);
igual(
  gruposDoModo("contratar", "comercio").some((g) => g.secoes.some((s) => s.nome === "Hoje")),
  true,
  "o completo continua com o Hoje",
);
igual(
  gruposDoModo("trabalhar", "pessoa", { simples: true }).flatMap((g) => g.secoes.map((s) => s.nome))[1],
  "Candidaturas",
  "o simples não mexe em quem procura trabalho",
);
// quem contrata e procura trabalho: Hoje e Mensagens no alto, Contratar com Candidatos e Vagas
const juntos = gruposDaConta(["trabalhar", "contratar"], "pessoa", { simples: true });
igual(
  juntos.find((g) => g.atividade === "Contratar")?.secoes.map((s) => s.nome),
  ["Candidatos", "Vagas"],
  "com mais de uma atividade, o simples em Contratar",
);
igual(PAGINAS_DO_SIMPLES.includes("/painel/caixa") && PAGINAS_DO_SIMPLES.includes("/painel/conversas"), true, "as páginas");

console.log(falhas ? `${falhas} de ${total} falharam` : `${total} conferências, todas certas`);
process.exit(falhas ? 1 : 0);
