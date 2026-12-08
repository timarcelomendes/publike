import "server-only";
import { saudeDaVaga } from "@/lib/saude-vaga";
import { acessoFila } from "./filas";

// A vaga parada (08/12/2026, migração 20271227120000): com 48 horas no ar sem nenhuma curtida, a empresa recebe uma
// vez o diagnóstico no sino e no celular; com 60 horas, ainda sem curtida, por e-mail (Marcelo: "48h sai via sino, 60h
// sai via e-mail"). Nunca WhatsApp. Quantas vezes a vaga foi vista, o que mais falta nela (pela Saúde da vaga) e,
// quando a base tem poucos currículos da área na cidade, levar a vaga aos grupos e ao LinkedIn. O aviso abre o painel
// da vaga, com a Saúde da vaga e os botões de compartilhar.

type VagaParada = Parameters<typeof saudeDaVaga>[0] & {
  /** 'sino' (48 horas) ou 'email' (60 horas) */
  etapa: "sino" | "email";
  autor_id: string;
  titulo: string;
  cidade: string | null;
  visitas: number;
  /** currículos da família da função na cidade (null: a vaga ainda sem função) */
  da_area: number | null;
};

/** Com menos que isso de currículos da área na cidade, o aviso diz que a base tem pouca gente e pede para divulgar. */
export const POUCOS_DA_AREA = 3;

const DIA = 24 * 3600e3;

/** O texto do aviso (até 300 letras). */
export function textoDaVagaParada(v: VagaParada, agora: number) {
  const dias = Math.max(2, Math.floor((agora - new Date(v.criado_em).getTime()) / DIA));
  const vista =
    v.visitas >= 2 ? ` e foi vista ${v.visitas} vezes` : v.visitas === 1 ? " e foi vista 1 vez" : "";
  const saude = saudeDaVaga(v, { visitas: v.visitas, candidatos: 0, esperandoMuito: 0 }, {}, agora);
  // o salário primeiro (é o que mais pesa); depois o item que mais falta, fora os que só repetem "sem candidatos"
  const falta = saude.faltando.filter((i) => !["sem_candidatos", "conversao", "respostas", "no_ar"].includes(i.chave));
  const semSalario = v.pagamento_valor == null;
  const dica = semSalario
    ? "Vaga com salário recebe quase o dobro de candidatos: ponha o salário."
    : falta[0]
      ? `${falta[0].titulo}. ${falta[0].dica}`
      : null;
  const poucos =
    v.da_area != null && v.da_area < POUCOS_DA_AREA
      ? `Temos poucos currículos dessa área${v.cidade ? ` em ${v.cidade}` : ""}: compartilhe a vaga nos seus grupos e no LinkedIn.`
      : "Compartilhar a vaga nos grupos do bairro ajuda a chegar em mais gente.";
  const inicio = `Sua vaga “${v.titulo}” está há ${dias} dias sem candidato${vista}.`;
  const juntos = [inicio, dica, poucos].filter(Boolean).join(" ");
  if (juntos.length <= 300) return juntos;
  const semDica = `${inicio} ${poucos}`;
  return semDica.length <= 300 ? semDica : inicio.slice(0, 300);
}

/** O robô das filas: avisa as empresas das vagas paradas (até 20 por rodada). */
export async function avisarVagasParadas(): Promise<{ avisadas: number; motivo?: string }> {
  const acesso = acessoFila();
  if (!acesso) return { avisadas: 0 };
  const { cliente, chave } = acesso;
  const { data, error } = await cliente.rpc("servidor_vagas_paradas", { p_chave: chave, p_limite: 20 });
  if (error) {
    if (error.code === "PGRST202") return { avisadas: 0 };
    console.error("Publike: falha ao ler as vagas paradas:", error.message);
    return { avisadas: 0, motivo: "Não foi possível ler as vagas paradas." };
  }
  const vagas = (Array.isArray(data) ? data : []) as unknown as VagaParada[];
  const agora = Date.now();
  let avisadas = 0;
  for (const v of vagas) {
    const { data: foi, error: e } = await cliente.rpc("servidor_vaga_parada_avisar", {
      p_chave: chave,
      p_anuncio: v.id,
      p_texto: textoDaVagaParada(v, agora),
      p_etapa: v.etapa === "email" ? "email" : "sino",
    });
    if (e) console.error("Publike: falha ao avisar a vaga parada:", e.message);
    else if (foi) avisadas++;
  }
  return { avisadas };
}
