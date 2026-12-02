// O CPF de quem publica vaga sem CNPJ (migração 20271029120000): o que vale no navegador e no servidor. A consulta à
// Receita e a cifra ficam em src/lib/servidor/conferir-cpf.ts.

/** O que o site diz quando a vaga não saiu por falta do CPF (o banco recusa com o hint `conferir_cpf`). */
export const PEDIDO_DO_CPF =
  "Para publicar a vaga, confirme antes o seu CPF: é o que mostra a quem se candidata que a vaga é de verdade. É uma vez só, e o número fica protegido.";
/** O mesmo, ao salvar a vaga que já existe (migração 20271031120000: mudar, reabrir e renovar também pedem o CPF). */
export const PEDIDO_DO_CPF_AO_MUDAR =
  "Para mudar a vaga, confirme antes o seu CPF: é o que mostra a quem se candidata que a vaga é de verdade. É uma vez só, e o número fica protegido.";
/**
 * O porquê do CPF e como ele fica protegido, junto do pedido (02/12/2026; Marcelo, com 13 tentativas seguidas de uma
 * agência que não chegou a tentar o CPF: "precisamos notificar o usuário no mesmo instante, sobre a razão e segurança
 * da verificação de CPF"). O mesmo que a política de privacidade diz em /privacidade#cpf.
 */
export const POR_QUE_O_CPF =
  "Quem se candidata precisa saber que existe uma pessoa de verdade por trás da vaga: é o que afasta o golpe da vaga falsa. A vaga mostra “Publicado por” com o seu primeiro nome e a inicial.";
/** Quando a conferência vale para toda conta (`config_cpf.escopo = 'todas'`): empresa e agência com CNPJ também. */
export const CPF_TAMBEM_COM_CNPJ =
  "Vale também para empresa e agência com CNPJ: quem publica confirma o próprio CPF, e ninguém publica em nome da empresa sem ficar identificado.";
export const PROTECAO_DO_CPF = [
  "Conferimos na Receita Federal e guardamos o número cifrado: ninguém vê, nem quem se candidata.",
  "A data de nascimento serve só para a conferência e não fica guardada.",
  "A equipe do Publike só abre o CPF se houver denúncia de golpe ou pedido da Justiça, e fica registrado quando abriu.",
] as const;
/**
 * O que o site diz quando qualquer outra ação de quem contrata parou no CPF (o banco recusa com o hint `conferir_cpf`:
 * aceitar candidato, mensagem, entrevista, convite; migração 20271031120000). Explica o porquê e leva o endereço, que
 * vira o botão "Confirmar o CPF" (TextoDoErro) e abre o quadro do pedido (PedidoDoCpfNaAcao). 01/12/2026, Marcelo: "o
 * usuário não sabe resolver, porque não explica".
 */
export const PEDIDO_DO_CPF_NA_ACAO =
  "Falta confirmar o seu CPF. É uma vez só e libera responder candidatos, mandar mensagem, marcar entrevista e mudar vagas. Leva 1 minuto, em publike.org/perfil/conferir.";
/** O texto do erro é o pedido do CPF (o banco ou o site pediram): abre o quadro e ganha o botão. */
export const ehPedidoDoCpf = (texto: string | null | undefined) => Boolean(texto?.includes("/perfil/conferir"));
/** O aviso para o quadro do pedido do CPF, em qualquer página (acao-segura.ts dispara; PedidoDoCpfNaAcao ouve). */
export const EVENTO_PEDIR_CPF = "publike:pedir-cpf";
/**
 * O que a pessoa ganha com o CPF conferido (migração 20271101120000: a vaga mostra "Publicado por Marcelo M."). Vai no
 * pedido do CPF e no aviso do painel; o aviso do sino diz o mesmo.
 */
export const VALOR_DO_CPF =
  "Com o CPF conferido, suas vagas mostram “Publicado por” com o seu nome, e o candidato se candidata com mais confiança. E ninguém publica em nome da sua conta sem ficar identificado.";

export function limparCpf(texto: string | null | undefined) {
  return (texto ?? "").replace(/\D/g, "").slice(0, 11);
}

/** Os dois dígitos do fim conferem (a conta da Receita) e não é tudo igual (111.111.111-11). */
export function cpfValido(texto: string | null | undefined) {
  const c = limparCpf(texto);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const digito = (ate: number) => {
    let soma = 0;
    for (let i = 0; i < ate; i++) soma += Number(c[i]) * (ate + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(c[9]) && digito(10) === Number(c[10]);
}

/** 000.000.000-00, enquanto a pessoa digita. */
export function formatarCpf(texto: string) {
  const c = limparCpf(texto);
  return [c.slice(0, 3), c.slice(3, 6), c.slice(6, 9)].filter(Boolean).join(".") + (c.length > 9 ? `-${c.slice(9)}` : "");
}

/** dd/mm/aaaa, enquanto a pessoa digita. */
export function formatarData(texto: string) {
  const d = (texto ?? "").replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
}

/**
 * A data de nascimento escrita (dd/mm/aaaa ou aaaa-mm-dd) como aaaa-mm-dd. null: não é uma data, é antes de 1900 ou
 * no futuro.
 */
export function nascimentoDoCampo(texto: string | null | undefined, hoje = new Date()): string | null {
  const t = (texto ?? "").trim();
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t) ?? null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const [ano, mes, dia] = m ? [Number(m[3]), Number(m[2]), Number(m[1])] : iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : [0, 0, 0];
  if (!ano) return null;
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null;
  if (ano < 1900 || data.getTime() > hoje.getTime()) return null;
  return `${String(ano).padStart(4, "0")}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

const LIGACOES = new Set(["de", "da", "do", "das", "dos", "e", "d"]);

/** As palavras do nome, sem acento, sem maiúscula e sem "de", "da", "dos"... */
export function palavrasDoNome(nome: string | null | undefined) {
  return (nome ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((p) => p.length > 1 && !LIGACOES.has(p));
}

/**
 * O nome escrito bate com o da Receita: o primeiro e o último nome iguais, e as outras palavras escritas estão no
 * nome da Receita (dá para deixar de fora um nome do meio, não para trocar).
 */
export function nomeBate(escrito: string, daReceita: string) {
  const e = palavrasDoNome(escrito);
  const r = palavrasDoNome(daReceita);
  if (e.length < 2 || r.length < 2) return false;
  if (e[0] !== r[0] || e.at(-1) !== r.at(-1)) return false;
  return e.every((p) => r.includes(p));
}
