// O endereço de e-mail que o Publike aceita para mandar mensagem (claude/plano-seguranca.md, item 3): letras, números
// e . _ % + - antes do @, e um domínio com ponto. Sem aspas, ";", "(", "<", "," nem espaço: o leitor de endereços do
// envio (nodemailer) transforma "vitima;outro@site.com" em "outro@site.com", e o e-mail iria para outra pessoa, sem
// passar pelo limite por destinatário nem pelo "parar de receber". O banco confere o mesmo (privado.email_valido).

const EMAIL_SIMPLES = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$/i;

/** O endereço tem o formato simples que o Publike aceita (até 200 letras). */
export function emailValido(valor: unknown): valor is string {
  if (typeof valor !== "string") return false;
  const v = valor.trim();
  return v.length <= 200 && EMAIL_SIMPLES.test(v);
}

/** O endereço limpo (sem espaço nas pontas e em minúsculas), ou null se não tem o formato aceito. */
export function emailLimpo(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const v = valor.trim().toLowerCase();
  return emailValido(v) ? v : null;
}

// Os domínios digitados errado mais comuns (26/11/2026, Marcelo: "varandas360@gamil.com... dar opção de ajuste"): o
// certo de cada um. Só o domínio inteiro; o resto do endereço fica como está.
const DOMINIOS_CERTOS: Record<string, string> = {
  "gamil.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.om": "gmail.com",
  "gmail.com.br": "gmail.com",
  "gnail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmail.coom": "gmail.com",
  "hotmal.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmil.com": "hotmail.com",
  "homail.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "outloo.com": "outlook.com",
  "outlook.con": "outlook.com",
  "yahooo.com": "yahoo.com",
  "yaho.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "yahoo.com.b": "yahoo.com.br",
  "bol.com": "bol.com.br",
  "uol.com": "uol.com.br",
  "icloud.con": "icloud.com",
  "iclod.com": "icloud.com",
};

// Os domínios grátis mais usados aqui: um domínio a uma letra de um deles (trocada, a mais, a menos ou duas
// invertidas) é erro de digitação (03/12/2026: das 41 contas por e-mail que nunca confirmaram em 30 dias, 6 tinham o
// domínio errado: gamil.com, gmail.con, gmail.com.br, 126gmail.com, casafina.con, casafina.con.br)
const DOMINIOS_GRANDES = [
  "gmail.com",
  "hotmail.com",
  "hotmail.com.br",
  "outlook.com",
  "outlook.com.br",
  "live.com",
  "yahoo.com",
  "yahoo.com.br",
  "icloud.com",
  "bol.com.br",
  "uol.com.br",
  "terra.com.br",
];
const PROVEDORES = /^(.+?)(gmail\.com|hotmail\.com(?:\.br)?|outlook\.com(?:\.br)?|yahoo\.com(?:\.br)?|icloud\.com)$/;

/** A distância de edição (com duas letras vizinhas invertidas valendo 1), só para palavras curtas. */
function distancia(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + custo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** O domínio certo para um domínio digitado errado, ou null (um domínio de verdade nunca muda). */
function dominioCerto(dominio: string): string | null {
  if (DOMINIOS_GRANDES.includes(dominio)) return null;
  if (DOMINIOS_CERTOS[dominio]) return DOMINIOS_CERTOS[dominio];
  // o fim errado de qualquer domínio: ".con", ".con.br", ".comm", ".com.be"
  const fim = dominio
    .replace(/\.(con|cpm|vom|xom|comm|coom|cmo|ocm)$/, ".com")
    .replace(/\.(con|cpm|vom|xom|comm|coom|cmo|ocm)\.br$/, ".com.br")
    .replace(/\.com\.(be|bt|vr|bf)$/, ".com.br")
    .replace(/\.combr$/, ".com.br");
  if (fim !== dominio) return DOMINIOS_CERTOS[fim] ?? fim;
  // um dos grandes a uma letra de distância ("gmsil.com", "hotmeil.com"), quando só um deles serve
  if (dominio.length >= 8) {
    const perto = DOMINIOS_GRANDES.filter((g) => distancia(dominio, g) === 1);
    if (perto.length === 1) return perto[0];
  }
  return null;
}

/**
 * O endereço com o domínio certo, quando o digitado é um erro comum ("x@gamil.com" → "x@gmail.com", "x@site.con" →
 * "x@site.com"); números grudados antes do provedor vão para antes do @ ("x@126gmail.com" → "x126@gmail.com"); senão,
 * null.
 */
export function emailCorrigido(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const v = valor.trim().toLowerCase();
  const arroba = v.lastIndexOf("@");
  if (arroba < 1 || arroba === v.length - 1) return null;
  const local = v.slice(0, arroba);
  const dominio = v.slice(arroba + 1);
  // "126gmail.com": o que veio grudado antes do provedor (sem ponto) era o fim do nome
  const grudado = PROVEDORES.exec(dominio);
  if (grudado && /^[a-z0-9_-]+$/.test(grudado[1])) return `${local}${grudado[1]}@${grudado[2]}`;
  // "saccaria.gmail.com": um subdomínio do provedor não recebe e-mail
  if (grudado && grudado[1].endsWith(".")) return `${local}@${grudado[2]}`;
  const certo = dominioCerto(dominio);
  return certo ? `${local}@${certo}` : null;
}
