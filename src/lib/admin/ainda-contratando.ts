import "server-only";
import { nomeCurtoDaConta } from "@/lib/formato";
import { appParaQuemContrata } from "@/lib/servidor/vaga-pelo-whatsapp";
import type { ClienteBanco } from "@/lib/supabase/admin";

// Admin › Ainda contratando? (16/12/2026; migração 20280120120000; claude/achado-vagas-novas-e-o-cpf.md): quem
// publicou vaga e parou. A equipe chama pelo próprio WhatsApp, com a mensagem pronta, e manda uma vez o sino e o
// e-mail.

export type ContaAindaContratando = {
  conta: string;
  nome: string;
  tipo: string;
  /** só para o link do WhatsApp (a tela não mostra o número) */
  whatsapp: string | null;
  ultima: { id: string; titulo: string; em: string };
  vagas: number;
  noAr: number;
  ultimoAcesso: string | null;
  chamadoEm: string | null;
  avisadoEm: string | null;
  /** a primeira vaga publicada depois de chamada ou avisada */
  voltouEm: string | null;
  /** parou de publicar e está na lista agora (quem voltou a publicar continua, para a tela mostrar) */
  naLista: boolean;
};

export type AindaContratando = {
  diasSemVaga: number;
  diasDesde: number;
  naLista: number;
  paraAvisar: number;
  chamadas: number;
  avisadas: number;
  voltaram: number;
  /** a prévia do sino */
  sino: string;
  email: { assunto: string; corpo: string; botao: string } | null;
  contas: ContaAindaContratando[];
};

const texto = (v: unknown) => (typeof v === "string" ? v : null);
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** A lista e os números, pela função do banco. Sem a migração 20280120120000 (ou sem acesso), null. */
export async function aindaContratando(c: ClienteBanco): Promise<AindaContratando | null> {
  const { data, error } = await c.rpc("equipe_ainda_contratando");
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    if (error) console.error("Publike: a lista do Ainda contratando? não carregou:", error.message);
    return null;
  }
  const d = data as Record<string, unknown>;
  const email = d.email && typeof d.email === "object" ? (d.email as Record<string, unknown>) : null;
  const contas = (Array.isArray(d.contas) ? d.contas : []).flatMap((item): ContaAindaContratando[] => {
    const x = item as Record<string, unknown>;
    const ultima = (x.ultima ?? {}) as Record<string, unknown>;
    const conta = texto(x.conta);
    const id = texto(ultima.id);
    const em = texto(ultima.em);
    if (!conta || !id || !em) return [];
    return [
      {
        conta,
        nome: texto(x.nome) ?? "",
        tipo: texto(x.tipo) ?? "empresa",
        whatsapp: texto(x.whatsapp),
        ultima: { id, titulo: texto(ultima.titulo) ?? "", em },
        vagas: numero(x.vagas),
        noAr: numero(x.no_ar),
        ultimoAcesso: texto(x.ultimo_acesso),
        chamadoEm: texto(x.chamado_em),
        avisadoEm: texto(x.avisado_em),
        voltouEm: texto(x.voltou_em),
        naLista: x.na_lista === true,
      },
    ];
  });
  return {
    diasSemVaga: numero(d.dias_sem_vaga),
    diasDesde: numero(d.dias_desde),
    naLista: numero(d.na_lista),
    paraAvisar: numero(d.para_avisar),
    chamadas: numero(d.chamadas),
    avisadas: numero(d.avisadas),
    voltaram: numero(d.voltaram),
    sino: texto(d.sino) ?? "",
    email: email
      ? { assunto: texto(email.assunto) ?? "", corpo: texto(email.corpo) ?? "", botao: texto(email.botao) ?? "" }
      : null,
    contas,
  };
}

const MES = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" });

/**
 * A mensagem de quem chama pelo próprio WhatsApp (o texto que o Marcelo aprovou em 16/12/2026, com o app). O link
 * abre a conversa com o WhatsApp do Publike já com "Olá! Quero publicar uma vaga no Publike." (/whatsapp?m=publicar):
 * quem começa é a empresa, e o robô responde de graça, com o botão para conferir e publicar.
 */
export function mensagemAindaContratando(c: Pick<ContaAindaContratando, "nome" | "tipo" | "ultima">, site: string) {
  const base = site.replace(/\/+$/, "");
  const pessoa = c.tipo === "pessoa";
  const mes = MES.format(new Date(c.ultima.em));
  const frase = [
    `Oi, ${nomeCurtoDaConta(c.nome, c.tipo)}! Aqui é o Marcelo, do Publike.`,
    `${pessoa ? "Você publicou" : "Vocês publicaram"} a vaga “${c.ultima.titulo}” com a gente em ${mes}.`,
    pessoa ? "Ainda está contratando?" : "Ainda estão contratando?",
    "Se tiver vaga nova, toque no link e mande a foto ou o texto da vaga:",
    `o Publike prepara tudo e te manda o botão para conferir e publicar. ${base}/whatsapp?m=publicar`,
  ].join(" ");
  return `${frase}\n\n${appParaQuemContrata(base)}`;
}
