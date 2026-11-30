import type { NovoConvite } from "./convites";

// A vaga nova da empresa que já está na lista dos convites (30/11/2026; Marcelo: "subo uma imagem de uma nova vaga, o
// sistema informa que importou mas não exibe para falar, pois já"). Antes, a importação deixava o convite como estava;
// agora a vaga lida passa a ser a do convite, os números se juntam e o convite já enviado volta pelo WhatsApp do
// Publike (o novo contato, migração 20271110120000).

/** O título para comparar: sem acento, maiúscula nem pontuação (a mesma vaga lida de novo não é vaga nova). */
export function tituloComparavel(titulo: string | null | undefined) {
  return (titulo ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** O convite que já está na lista, como a importação lê. */
export type ConviteNaLista = {
  id: string;
  status: string;
  usuario_id: string | null;
  whatsapp: string[] | null;
  vagas: string[] | null;
  rascunho: unknown;
};

export type MudancaDaVagaNova = {
  rascunho: NonNullable<NovoConvite["rascunho"]>;
  vagas: string[];
  whatsapp: string[];
  vaga_nova_em?: string;
  status?: "a_enviar";
};

export type VagaNovaNoConvite =
  /** a empresa já tem conta (publica pelo Publike) ou recusou: fica como estava */
  | { tipo: "com_conta" }
  | { tipo: "recusou" }
  /**
   * a vaga do convite troca. `novoContato`: o convite já tinha sido enviado e a vaga é outra (volta 7 dias depois do
   * último contato); `naFila`: o convite ainda não saiu (sai já com a vaga nova); `semWhatsapp`: a vaga é outra, mas o
   * convite não tem WhatsApp para o novo contato
   */
  | { tipo: "trocar"; novoContato: boolean; naFila: boolean; semWhatsapp: boolean; mudanca: MudancaDaVagaNova };

/** O que fazer com o convite que já está na lista quando a importação traz uma vaga lida dele (null: nada). */
export function vagaNovaNoConvite(atual: ConviteNaLista, novo: NovoConvite, agora: Date): VagaNovaNoConvite | null {
  if (!novo.rascunho) return null;
  if (atual.usuario_id || atual.status === "autorizou") return { tipo: "com_conta" };
  if (atual.status === "recusou") return { tipo: "recusou" };
  const anterior = (atual.rascunho ?? null) as { titulo?: string } | null;
  const outraVaga = tituloComparavel(anterior?.titulo) !== tituloComparavel(novo.rascunho.titulo);
  const whatsapp = [...new Set([...(atual.whatsapp ?? []), ...novo.whatsapp])].slice(0, 5);
  const mudanca: MudancaDaVagaNova = {
    rascunho: novo.rascunho,
    vagas: [...new Set([...novo.vagas, ...(atual.vagas ?? [])])].slice(0, 20),
    whatsapp,
  };
  if (outraVaga && atual.status === "enviada") mudanca.vaga_nova_em = agora.toISOString();
  if (atual.status === "sem_contato" && whatsapp.length) mudanca.status = "a_enviar";
  return {
    tipo: "trocar",
    novoContato: Boolean(mudanca.vaga_nova_em) && whatsapp.length > 0,
    naFila: atual.status === "a_enviar" || mudanca.status === "a_enviar",
    semWhatsapp: Boolean(mudanca.vaga_nova_em) && whatsapp.length === 0,
    mudanca,
  };
}
