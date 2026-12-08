import "server-only";
import { cache } from "react";
import { MODO_DEMO } from "@/lib/config";
import { plural } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/servidor";

// A chamada dos "Prontos para assumir" no painel (migração 20270922120000): quantas pessoas prontas cada vaga no ar da
// conta tem (as mesmas regras de Talentos › Para a sua vaga). Na vaga de estágio, os "Estudantes que combinam"
// (migração 20271120120000): quem estuda o que a vaga pede, e não quem já trabalha na função. Sem a migração ou com
// falha, nenhuma.

export const linkDosProntos = (anuncioId: string) => `/talentos?vaga=${anuncioId}#prontos-titulo`;

type ProntosDaVaga = { total: number; estagio: boolean };

const lerProntos = cache(async (): Promise<Map<string, ProntosDaVaga>> => {
  if (MODO_DEMO) return new Map();
  try {
    const { data, error } = await (await criarClienteServidor()).rpc("prontos_das_minhas_vagas");
    if (error || !data) return new Map();
    return new Map(
      (data as { anuncio_id: string; total: number; estagio?: boolean }[])
        .filter((l) => l.total > 0)
        .map((l) => [l.anuncio_id, { total: l.total, estagio: l.estagio === true }]),
    );
  } catch {
    return new Map();
  }
});

/** Quantos prontos (ou estudantes que combinam) cada vaga no ar tem. */
export const prontosDasMinhasVagas = cache(
  async (): Promise<Map<string, number>> => new Map([...(await lerProntos())].map(([id, p]) => [id, p.total])),
);

/** As vagas de estágio com estudantes que combinam (o nome da chamada muda). */
export const vagasDeEstagioComProntos = cache(
  async (): Promise<Set<string>> => new Set([...(await lerProntos())].filter(([, p]) => p.estagio).map(([id]) => id)),
);

/** "3 pessoas prontas para assumir" ou, no estágio, "3 estudantes que combinam". */
export function quemCombina(n: number, estagio: boolean) {
  // 08/12/2026, Marcelo: quem contrata clicava achando que eram candidatos ("precisa ser claro e inconfundível"): o
  // nome diz que é para convidar
  return estagio
    ? `${plural(n, "estudante", "estudantes")} para convidar`
    : `${plural(n, "pessoa", "pessoas")} com experiência para convidar`;
}
