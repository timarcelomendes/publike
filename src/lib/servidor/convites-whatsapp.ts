import "server-only";
import { fraseDosNumeros, lerNumerosDoConvite, type NumerosDoConvite } from "@/lib/convite-numeros";
import type { RascunhoConvite } from "@/lib/convites";
import { resumoNumaLinha } from "@/lib/leitura-de-vagas";
import { acessoFila } from "./filas";
import { funcaoDaVaga, modeloDaFuncao } from "./funcao";
import {
  configMeta,
  enviarModelo,
  MODELOS,
  podeSair,
  RODAPE_WHATSAPP,
  type SituacaoModelos,
} from "./whatsapp";

// O convite com a vaga pronta pelo WhatsApp oficial (migração 20271011120000; 26/11/2026, Marcelo: "a maior conversão
// ocorre hoje via mensagens do WhatsApp, que mando, mas é muito limitado"; "o 2 inicialmente desligado"). O mesmo
// convite que converte do celular dele, em lote, pelo número do Publike: só com o envio ligado em Admin › Convites, até
// o teto do dia, das 9h às 18h de segunda a sábado (o banco decide quem sai). Marketing: só com o modelo aprovado.
//
// Com um toque (migração 20271012120000; Marcelo: "o mais automático possível, já pedir pra conferir na própria
// mensagem do WhatsApp e confirmar"): antes de sair, o convite vira a vaga preparada da conversa, a mensagem traz a
// vaga escrita, e o botão "Publicar a vaga" é o "Sim, publicar" de sempre (a conta nasce com o número; os avisos dos
// candidatos já ficam ligados e o WhatsApp pede o e-mail: vaga-pelo-whatsapp.ts).
//
// O novo contato e os números (migração 20271110120000; 30/11/2026, Marcelo: "esse contato não convida apenas para
// publicar, ele deve mostrar quantas pessoas já curtiram a mesma vaga ou semelhante nos últimos 7 dias..."; o canal:
// "Número oficial"): o banco devolve também o convite já enviado que volta (14 dias depois, 7 com vaga nova) e o grupo
// do teste. Metade das empresas recebe a mensagem com os números de quem procura (publike_convite_com_numeros), a
// outra metade a de sempre; os números são contados para as duas, para o Admin comparar quem recebeu com quem teria
// recebido.

export const MODELO_DO_CONVITE = "publike_convite_vaga_pronta";
export const MODELO_COM_NUMEROS = "publike_convite_com_numeros";

export type ConvitesPeloWhatsapp = {
  enviados: number;
  falhas: number;
  esperando: number;
  /** quantos saíram com os números */
  comNumeros?: number;
  motivo?: string;
};

type ConviteDaFila = {
  id: string;
  nome: string;
  vaga: string;
  numero: string;
  token: string;
  /** migração 20271110120000: convite (o primeiro), reenvio (o 131048) ou novo_contato */
  motivo?: string | null;
  /** o grupo do teste, fixo por empresa */
  grupo?: string | null;
};

/** O texto do modelo, para a conversa guardar o que a empresa recebeu. Com `numeros`, o modelo com os números. */
export function textoDoConviteDoModelo(
  empresa: string,
  vaga: string,
  caminho: string,
  site: string,
  numeros?: string | null,
) {
  const m = MODELOS.find((x) => x.nome === (numeros ? MODELO_COM_NUMEROS : MODELO_DO_CONVITE))!;
  const corpo = m.corpo
    .replace("{{empresa}}", empresa)
    .replace("{{numeros}}", numeros ?? "")
    .replace("{{vaga}}", vaga);
  return `${corpo}\n\n_${RODAPE_WHATSAPP}_\n\n[Botões: Publicar a vaga · Conferir no site (${site}/${caminho})]`;
}

/**
 * Que mensagem sai: a com os números só para o grupo dela, com a frase acima do mínimo e o modelo aprovado na Meta;
 * senão, a de sempre (o envio nunca espera pelo modelo novo).
 */
export function escolherMensagemDoConvite(
  grupo: string | null | undefined,
  frase: string | null,
  modelos: SituacaoModelos,
) {
  const comNumeros = grupo === "com_numeros" && Boolean(frase) && podeSair(modelos, MODELO_COM_NUMEROS);
  return comNumeros ? MODELO_COM_NUMEROS : MODELO_DO_CONVITE;
}

type Acesso = NonNullable<ReturnType<typeof acessoFila>>;

/**
 * Os números de quem procura para a vaga do convite: a função pela CBO (as regras do título, o que a IA já achou para
 * ele e, com a IA ligada, a IA) e a contagem do banco. null: sem a migração ou sem a vaga.
 */
async function numerosDoConvite(
  acesso: Acesso,
  conviteId: string,
  rascunho: RascunhoConvite,
  modeloIA: string | null,
): Promise<NumerosDoConvite | null> {
  let cbo: string | null = null;
  const titulo = (rascunho.titulo ?? "").trim();
  if (titulo) {
    try {
      cbo = (await funcaoDaVaga({ titulo, descricao: rascunho.descricao ?? null }, modeloIA, acesso))?.cbo ?? null;
    } catch {
      // sem a função, os números saem pela área
      cbo = null;
    }
  }
  const { data, error } = await acesso.cliente.rpc("servidor_numeros_do_convite", {
    p_chave: acesso.chave,
    p_convite: conviteId,
    p_cbo: cbo,
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: os números do convite não saíram:", error.message);
    return null;
  }
  return lerNumerosDoConvite(data);
}

/** O /api/filas: os convites que estão na hora (até `limite` por rodada). Desligado, nada sai. */
export async function enviarConvitesPeloWhatsapp(
  limite = 20,
): Promise<ConvitesPeloWhatsapp> {
  const r: ConvitesPeloWhatsapp = { enviados: 0, falhas: 0, esperando: 0, comNumeros: 0 };
  const cfg = configMeta();
  const acesso = acessoFila();
  if (!cfg || !acesso) return r;
  const { cliente: banco, chave } = acesso;
  const { data, error } = await banco.rpc("servidor_convites_para_whatsapp", {
    p_chave: chave,
    p_limite: limite,
  });
  if (error) {
    if (error.code !== "PGRST202")
      r.motivo = `Não deu para ler os convites do WhatsApp: ${error.message}`;
    return r;
  }
  const convites = (data ?? []) as ConviteDaFila[];
  if (!convites.length) return r;
  const { data: conf } = await banco.rpc("servidor_whatsapp_config", {
    p_chave: chave,
  });
  const modelos = ((conf ?? {}) as { modelos?: SituacaoModelos }).modelos ?? {};
  if (!podeSair(modelos, MODELO_DO_CONVITE)) {
    // o modelo ainda na Meta: os convites esperam (continuam "a enviar")
    r.esperando = convites.length;
    return r;
  }
  const modeloIA = await modeloDaFuncao(acesso).catch(() => null);
  const site = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://publike.org"
  ).replace(/\/+$/, "");
  for (const c of convites) {
    const motivoDoEnvio = c.motivo === "reenvio" || c.motivo === "novo_contato" ? c.motivo : "convite";
    // o novo contato existe para mostrar os números (30/11/2026, Marcelo: "esse contato não convida apenas para
    // publicar, ele deve mostrar quantas pessoas..."): espera a Meta aprovar o modelo com os números, e os dois grupos
    // do teste começam juntos. O convite novo e o reenvio não esperam
    if (motivoDoEnvio === "novo_contato" && !podeSair(modelos, MODELO_COM_NUMEROS)) {
      r.esperando++;
      continue;
    }
    const empresa = c.nome.replace(/\s+/g, " ").trim().slice(0, 60);
    // a vaga preparada da conversa: o token do "Publicar a vaga" e a vaga escrita na mensagem
    const { data: preparada, error: erroVaga } = await banco.rpc(
      "servidor_convite_vaga_whatsapp",
      {
        p_chave: chave,
        p_convite: c.id,
        p_numero: c.numero,
      },
    );
    const pv = (preparada ?? null) as {
      token?: string;
      rascunho?: RascunhoConvite;
    } | null;
    if (erroVaga || !pv?.token || !pv.rascunho) {
      r.falhas++;
      if (erroVaga)
        r.motivo = `Não deu para preparar a vaga do convite: ${erroVaga.message}`;
      // sem a vaga (o número fora do formato): anotado como falha, para não voltar em toda rodada
      else
        await banco.rpc("servidor_convite_whatsapp_mandado", {
          p_chave: chave,
          p_convite: c.id,
          p_numero: c.numero,
          p_wamid: null,
          p_falhou:
            "não deu para preparar a vaga (o número ou a vaga do convite)",
          p_texto: null,
          p_vaga: null,
          p_motivo: motivoDoEnvio,
        });
      continue;
    }
    const vaga =
      resumoNumaLinha({
        ...pv.rascunho,
        beneficios: pv.rascunho.beneficios ?? [],
        quantidade: pv.rascunho.quantidade ?? 1,
        titulo: (pv.rascunho.titulo || c.vaga).trim(),
      }) || c.vaga.trim();
    // os números de quem procura, para os dois grupos do teste (só o grupo com números recebe)
    const numeros = await numerosDoConvite(acesso, c.id, pv.rascunho, modeloIA);
    const frase = fraseDosNumeros(numeros);
    const nomeDoModelo = escolherMensagemDoConvite(c.grupo, frase, modelos);
    const comNumeros = nomeDoModelo === MODELO_COM_NUMEROS;
    const modelo = MODELOS.find((m) => m.nome === nomeDoModelo)!;
    const caminho = `publicar?convite=${c.token}`;
    const envio = await enviarModelo(
      cfg,
      c.numero,
      modelo,
      comNumeros ? { empresa, numeros: frase!, vaga } : { empresa, vaga },
      { link: caminho, respostas: [`a:publicar:${pv.token}`] },
    );
    const anotar = (
      wamid: string | null,
      falhou: string | null,
      numero = c.numero,
    ) =>
      banco.rpc("servidor_convite_whatsapp_mandado", {
        p_chave: chave,
        p_convite: c.id,
        p_numero: numero,
        p_wamid: wamid,
        p_falhou: falhou,
        p_texto: falhou
          ? null
          : textoDoConviteDoModelo(empresa, vaga, caminho, site, comNumeros ? frase : null),
        p_vaga: pv.token,
        p_motivo: motivoDoEnvio,
        p_com_numeros: comNumeros,
        p_numeros: numeros ? { ...numeros, frase, grupo: c.grupo ?? null } : null,
      });
    if (envio.ok) {
      await anotar(envio.wamid, null, envio.waId ?? c.numero);
      r.enviados++;
      if (comNumeros) r.comNumeros = (r.comNumeros ?? 0) + 1;
    } else if (envio.configuracao) {
      r.falhas++;
      r.motivo = `Os convites pelo WhatsApp pararam: a Meta recusou o envio (${envio.erro.slice(0, 160)}).`;
      break;
    } else if (envio.passageiro) {
      r.falhas++;
    } else {
      // o número fora do WhatsApp ou o limite de marketing: não tenta de novo
      await anotar(null, envio.erro.slice(0, 300));
      r.falhas++;
    }
  }
  return r;
}
