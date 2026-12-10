// O painel simples de quem contrata (10/12/2026, claude/plano-painel-simples-e-completo.md): os textos de cada pessoa,
// numa linha cada, para decidir sem abrir nada. Sem nada do servidor: o site e os testes usam (scripts/testar-painel-
// simples.ts).

import { nomeEscolaridade } from "./constantes";
import { escolaridadeMaisAlta } from "./estudos";
import { mesesDoPeriodo, trabalhaAqui, type Periodo } from "./experiencia";
import { chaveBairro, distanciaEntreAreas, regiaoDoBairro } from "./regioes";
import type { Estudo } from "./tipos";

/** O cookie do "Entendi" do aviso do painel simples (a primeira vez): o servidor decide, sem pular a tela depois. */
export const COOKIE_AVISO_SIMPLES = "publike_aviso_simples";

/**
 * A equipe vendo como o dono (só olhar) troca entre o simples e o completo sem gravar nada na conta: a escolha fica
 * neste cookie, com a conta olhada ("<conta>:<visão>"), por 1 hora, o prazo do "Ver como o dono".
 */
export const COOKIE_VISAO_OLHANDO = "publike_visao_olhando";

/** A mensagem pronta do "Chamar no WhatsApp": o nome da pessoa, a empresa e a vaga (o link vai na linha de baixo). */
export function mensagemDoChamado({
  primeiro,
  empresa,
  vaga,
}: {
  primeiro: string;
  empresa: string | null;
  vaga: string;
}) {
  const ola = primeiro ? `Olá, ${primeiro}!` : "Olá!";
  const quem = empresa?.trim() ? ` Aqui é da ${empresa.trim()}.` : "";
  return `${ola}${quem} Vi o seu interesse na vaga de ${vaga} no Publike. Podemos conversar?`;
}

/** "1 ano", "2 anos e 3 meses", "8 meses". */
export function duracaoEmTexto(meses: number) {
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const m = (n: number) => (n === 1 ? "1 mês" : `${n} meses`);
  if (!anos) return m(Math.max(1, resto));
  const a = anos === 1 ? "1 ano" : `${anos} anos`;
  return resto ? `${a} e ${m(resto)}` : a;
}

type Experiencia = Periodo & { cargo?: string | null };

/**
 * O último trabalho numa linha: "Atendente há 2 anos (trabalho atual)", "Último trabalho: Atendente, por 1 ano" ou
 * "Primeiro emprego". `hoje`: "AAAA-MM".
 */
export function experienciaEmUmaLinha(experiencias: Experiencia[] | null | undefined, hoje: string) {
  const ultima = (experiencias ?? [])[0];
  if (!ultima) return "Primeiro emprego";
  const cargo = ultima.cargo?.trim() || "Sem o nome do cargo";
  const meses = mesesDoPeriodo(ultima, hoje);
  if (trabalhaAqui(ultima)) {
    return meses ? `${cargo} há ${duracaoEmTexto(meses)} (trabalho atual)` : `${cargo} (trabalho atual)`;
  }
  return meses ? `Último trabalho: ${cargo}, por ${duracaoEmTexto(meses)}` : `Último trabalho: ${cargo}`;
}

/** O estudo mais alto ("Ensino médio completo"); null sem currículo ou sem estudo. */
export function estudoEmUmaLinha(c: { escolaridade: string | null; estudos?: Estudo[] } | null) {
  return c ? nomeEscolaridade(escolaridadeMaisAlta(c)) : null;
}

/** Onde a pessoa mora, perto da vaga: "no mesmo bairro da vaga", "na mesma região da vaga", "a uns 8 km da vaga". */
export function pertoDaVaga(
  pessoa: { cidade: string; bairro: string | null },
  vaga: { cidade: string | null; bairro: string | null },
) {
  if (!vaga.cidade) return null;
  const v = { cidade: vaga.cidade, bairro: vaga.bairro };
  if (pessoa.cidade === v.cidade) {
    if (v.bairro && pessoa.bairro && chaveBairro(pessoa.bairro) === chaveBairro(v.bairro)) {
      return "no mesmo bairro da vaga";
    }
    const daVaga = v.bairro ? regiaoDoBairro(v.cidade, v.bairro) : null;
    const dela = pessoa.bairro ? regiaoDoBairro(pessoa.cidade, pessoa.bairro) : null;
    if (daVaga && dela === daVaga) return "na mesma região da vaga";
  }
  const km = distanciaEntreAreas(pessoa, v);
  if (km === null || km < 1) return pessoa.cidade === v.cidade ? "na mesma cidade da vaga" : null;
  return `a uns ${Math.round(km)} km da vaga`;
}
