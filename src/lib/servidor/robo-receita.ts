import "server-only";

/**
 * O robô da Base da Receita no GitHub (.github/workflows/empresas.yml; migração 20271118120000): o botão "Carregar
 * agora" de Admin › Base da Receita o dispara na hora e a tela mostra a última rodada. Precisa da chave
 * GITHUB_ACOES_TOKEN na Vercel (o Marcelo cria e põe): um token "fine-grained" do GitHub só deste repositório, só com
 * "Actions: Read and write". Ela dispara, acompanha e cancela as rotinas, e não lê nem muda o código, os segredos ou as
 * configurações do repositório. Sem a chave, a tela guarda o pedido para a próxima madrugada (o robô acorda às 2h17).
 */

const REPO = (process.env.GITHUB_REPO || "timarcelomendes/publike").trim();
const ROTINA = "empresas.yml";

function chave() {
  const t = (process.env.GITHUB_ACOES_TOKEN || "").trim();
  return t.length >= 20 ? t : null;
}

export function roboReceitaLigado() {
  return chave() !== null;
}

function cabecalhos(t: string) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${t}`,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "publike-admin",
  };
}

export type Disparo = { ok: true } | { ok: false; erro: string };

export async function dispararRoboReceita(refazer: boolean): Promise<Disparo> {
  const t = chave();
  if (!t) return { ok: false, erro: "Falta a chave GITHUB_ACOES_TOKEN na Vercel." };
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${ROTINA}/dispatches`, {
      method: "POST",
      headers: { ...cabecalhos(t), "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { refazer: refazer ? "true" : "false" } }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (r.status === 204) return { ok: true };
    const corpo = await r.text().catch(() => "");
    console.error(`Publike: o GitHub não disparou o robô da Receita: ${r.status} ${corpo.slice(0, 300)}`);
    if (r.status === 401) return { ok: false, erro: "O GitHub recusou a chave GITHUB_ACOES_TOKEN: venceu ou foi apagada." };
    if (r.status === 403 || r.status === 404) {
      return { ok: false, erro: 'A chave GITHUB_ACOES_TOKEN não pode disparar rotinas: dê a ela "Actions: Read and write" neste repositório.' };
    }
    return { ok: false, erro: `O GitHub respondeu ${r.status}. Tente de novo em alguns minutos.` };
  } catch (e) {
    console.error("Publike: o GitHub não respondeu ao disparo do robô da Receita:", e);
    return { ok: false, erro: "O GitHub não respondeu. Tente de novo em alguns minutos." };
  }
}

export type Rodada = {
  situacao: "na_fila" | "rodando" | "deu_certo" | "falhou" | "cancelada" | "outra";
  comecou_em: string;
  atualizada_em: string;
  pela_tela: boolean;
  link: string;
};

/** A última rodada do robô (null sem a chave ou se o GitHub não respondeu). */
export async function ultimaRodadaReceita(): Promise<Rodada | null> {
  const t = chave();
  if (!t) return null;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${ROTINA}/runs?per_page=1`, {
      headers: cabecalhos(t),
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (!r.ok) return null;
    const j = (await r.json()) as {
      workflow_runs?: {
        status: string;
        conclusion: string | null;
        event: string;
        run_started_at?: string;
        created_at: string;
        updated_at: string;
        html_url: string;
      }[];
    };
    const x = j.workflow_runs?.[0];
    if (!x) return null;
    const situacao: Rodada["situacao"] =
      x.status === "queued" || x.status === "waiting" || x.status === "pending" || x.status === "requested"
        ? "na_fila"
        : x.status === "in_progress"
          ? "rodando"
          : x.conclusion === "success"
            ? "deu_certo"
            : x.conclusion === "failure" || x.conclusion === "timed_out"
              ? "falhou"
              : x.conclusion === "cancelled"
                ? "cancelada"
                : "outra";
    return {
      situacao,
      comecou_em: x.run_started_at || x.created_at,
      atualizada_em: x.updated_at,
      pela_tela: x.event === "workflow_dispatch",
      link: x.html_url,
    };
  } catch {
    return null;
  }
}
