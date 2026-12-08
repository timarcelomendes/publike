import "server-only";
import { buscarOcupacoes, ocupacao, ocupacoesNoTexto, type Ocupacao } from "@/lib/cbo";
import { funcaoPeloTitulo } from "@/lib/funcao-cbo";

// As ocupações da CBO que a IA pode escolher, à parte de ./funcao (21/11/2026): a leitura do currículo
// (./leitura-curriculo) usa sem carregar o robô das vagas e as filas.

/**
 * As opções da IA: as ocupações da CBO que mais parecem com o título e, pelo contexto, também a das regras do
 * título e as que aparecem na descrição (ou no "o que você fazia").
 */
export function opcoesParaIA(titulo: string, descricao: string | null, contexto = false) {
  const vistas = new Set<string>();
  const opcoes: Ocupacao[] = [];
  const regra = contexto ? ocupacao(funcaoPeloTitulo(titulo)?.cbo) : null;
  const doTitulo = [...buscarOcupacoes(titulo, contexto ? 8 : 10), ...pedacosDoTitulo(titulo)];
  const daDescricao = descricao
    ? contexto
      ? [...ocupacoesNoTexto(descricao, 8), ...buscarOcupacoes(descricao.slice(0, 200), 3)]
      : buscarOcupacoes(descricao.slice(0, 200), 4)
    : [];
  for (const o of [...(regra ? [regra] : []), ...doTitulo, ...daDescricao]) {
    if (vistas.has(o.cbo)) continue;
    vistas.add(o.cbo);
    opcoes.push({ cbo: o.cbo, nome: o.nome, sinonimos: o.sinonimos });
  }
  return opcoes.slice(0, contexto ? 18 : 12);
}

// palavras do título que não dizem a função sozinhas
const SO_COMPLEMENTO = new Set(["auxiliar", "ajudante", "assistente", "operador", "operadora", "tecnico", "tecnica",
  "trabalhador", "agente", "pleno", "senior", "junior", "horista", "vaga", "para", "com", "sem", "em", "de", "do", "da"]);

/**
 * O título longo ou com complemento não acha nada inteiro (08/12/2026: "Motorista AD (conduzir moto e também carro)",
 * "Biomédico(a) - ressonância e tomografia", "Auxiliar de panificação" ficavam sem opção, e a IA sem o que escolher):
 * a parte antes do primeiro "-", "(", "/", "," ou ":", e cada palavra que diz a função ("motorista", "biomedico").
 */
function pedacosDoTitulo(titulo: string) {
  const parte = titulo.split(/\s[-–|:]\s|[(/,]/)[0]?.trim() ?? "";
  const palavras = titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\((a|o|as|os)\)/g, "")
    .split(/[^a-z]+/)
    .filter((p) => p.length > 3 && !SO_COMPLEMENTO.has(p));
  return [
    ...(parte && parte !== titulo.trim() ? buscarOcupacoes(parte, 4) : []),
    ...palavras.slice(0, 4).flatMap((p) => buscarOcupacoes(p, 2)),
  ];
}
