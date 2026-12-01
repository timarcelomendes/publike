import "server-only";

// O SMS pela SendPulse (01/12/2026; Marcelo: "faz sms"): só para a entrevista que não chegou pelo WhatsApp (migração
// 20271115120000). A chave fica na Vercel (SENDPULSE_ID e SENDPULSE_SECRET); sem ela, nada sai e nada quebra.

const API = "https://api.sendpulse.com";

export function smsConfigurado() {
  return Boolean(process.env.SENDPULSE_ID?.trim() && process.env.SENDPULSE_SECRET?.trim());
}

let token: { valor: string; ate: number } | null = null;

async function tokenDaSendPulse(): Promise<string> {
  if (token && token.ate > Date.now() + 60_000) return token.valor;
  const r = await fetch(`${API}/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: process.env.SENDPULSE_ID?.trim(),
      client_secret: process.env.SENDPULSE_SECRET?.trim(),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const d = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; message?: string };
  if (!r.ok || !d.access_token) throw new Error(`SendPulse recusou a chave (${r.status}${d.message ? `: ${d.message}` : ""})`);
  token = { valor: d.access_token, ate: Date.now() + (Number(d.expires_in) || 3600) * 1000 };
  return token.valor;
}

/**
 * O texto sem acento e sem caractere especial: assim o SMS vai no alfabeto simples (160 letras por mensagem). Com
 * acento, ele cai para 70 letras e custa em dobro.
 */
export function textoDoSms(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E\n]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** O SMS da entrevista: a empresa, o dia, a hora e o link, em até 160 letras. */
export function smsDaEntrevista(empresa: string, quando: string | null, link: string) {
  const nome = textoDoSms(empresa).slice(0, 40);
  if (!quando) return textoDoSms(`Publike: ${nome} quer te entrevistar. Escolha o horario: ${link}`);
  const d = new Date(quando);
  const dia = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
  const hora = d
    .toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })
    .replace(":", "h");
  return textoDoSms(`Publike: entrevista com ${nome} em ${dia} as ${hora}. Detalhes e confirmacao: ${link}`);
}

/** Manda um SMS. ok: false com o motivo (a chave, o saldo, o número). */
export async function enviarSms(numero: string, texto: string): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (!smsConfigurado()) return { ok: false, erro: "sem a chave da SendPulse" };
  try {
    const t = await tokenDaSendPulse();
    const r = await fetch(`${API}/sms/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` },
      body: JSON.stringify({
        sender: process.env.SENDPULSE_REMETENTE?.trim() || "Publike",
        phones: [numero.replace(/\D/g, "")],
        body: texto,
        transliterate: 0,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const d = (await r.json().catch(() => ({}))) as { result?: boolean; message?: string; error_code?: number };
    if (!r.ok || d.result === false)
      return { ok: false, erro: `SendPulse ${r.status}${d.message ? `: ${d.message}` : ""}`.slice(0, 300) };
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  }
}
