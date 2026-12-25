import "server-only";
import { TITULO_DA_VAGA_MINIMO } from "@/lib/constantes";
import { appParaQuemContrata } from "@/lib/android";
import { LOGIN_CELULAR } from "@/lib/config";
import { SITE_URL } from "@/lib/config";
import { modeloPara } from "@/lib/ia/funcionalidades";
import { lerVagas } from "@/lib/ia/ler-vagas";
import { iaConfigurada } from "@/lib/ia/openai";
import { faltaNaVaga, pareceVaga, textoDasVagasPreparadas, type LeituraDeVagas } from "@/lib/leitura-de-vagas";
import { comOrigem } from "@/lib/origem";
import type { ClienteBanco } from "@/lib/supabase/admin";
import { criarClientePublico } from "@/lib/supabase/servidor";
import type { Json } from "@/lib/supabase/tipos-banco";
import type { RascunhoConvite } from "@/lib/convites";
import { foraDoRascunho, textoForaDaRegiao } from "@/lib/fora-da-regiao";
import { eDeFora, eSoOEstado, lugarDaResposta } from "@/lib/lugar-da-resposta";
import { ONDE_FUNCIONA } from "@/lib/pracas";
import {
  avisoDeVagaNoAr,
  caminhoDaVagaDoWhatsapp,
  contextoDoLugar,
  FIM_PUBLICAR_AQUI,
  lugarDoLote,
  perguntaDoLugar,
  respostaDasVagas,
  semLugar,
  textoDasVagas,
  type ChaveTextoVagas,
  type VagaNoAr,
} from "@/lib/vagas-pelo-whatsapp";
import { urlDosEmails } from "./ambiente";
import { enderecoDoPonto } from "./cep";
import { caminhoDeEntrar } from "./entrar-pelo-whatsapp";
import { acessoFila } from "./filas";
import {
  botoesDaVagaPreparada,
  botoesDoLotePreparado,
  botoesDoLugar,
  botoesDoRegime,
  PERGUNTA_DO_REGIME,
  PERGUNTA_DO_REGIME_E_LUGAR,
  podePublicarAqui,
  registroDaVagaLida,
  soFaltaORegime,
  type VagaPendente,
} from "./publicar-no-whatsapp";
import {
  baixarFotoOuPdf,
  configMeta,
  enviarComBotoes,
  enviarComLink,
  enviarTexto,
  marcarLidaDigitando,
  type ConfigMeta,
} from "./whatsapp";

// Publicar pelo WhatsApp (19/11/2026; migração 20270806120000; claude/plano-vagas-novas.md, item 3). A empresa manda
// para o número do Publike a foto do anúncio (ou várias), o PDF ou o texto da vaga; a IA lê (src/lib/ia/ler-vagas.ts)
// e a resposta traz o resumo de cada vaga com o botão que abre o publicar já preenchido. Publicada a vaga, o WhatsApp
// avisa que está no ar e oferece mandar os candidatos por lá. Tudo liga, desliga e muda de texto em Admin › Publicar
// pelo WhatsApp. Como é a empresa que escreve primeiro, as respostas vão na janela de 24 horas, sem modelo da Meta.

export type ConfigVagasWhatsapp = {
  ligado: boolean;
  fotos: boolean;
  pdf: boolean;
  texto: boolean;
  por_mensagem: number;
  leituras_dia: number;
  confirmar: boolean;
  oferecer_avisos: boolean;
  /** a vaga preparada (uma só) vem com "Sim, publicar" e sai daqui mesmo (migração 20270914120000) */
  publicar_aqui: boolean;
  textos: Partial<Record<ChaveTextoVagas, string>>;
};

type Botao = { titulo: string; caminho: string };
/** A saída do atendimento: manda e guarda a resposta na conversa (src/lib/servidor/atendimento-whatsapp.ts). */
export type Saida = (
  texto: string,
  extra?: {
    perfil?: string | null;
    equipe?: boolean;
    motivo?: string;
    menu?: boolean;
    botao?: Botao | null;
    botoes?: { id: string; titulo: string }[];
  },
) => Promise<void>;

/** O que a IA tem para ler, no máximo: 4 fotos e 2 PDFs de cada vez, até 8 MB cada. */
const MAX_FOTOS = 4;
const MAX_PDFS = 2;
/** A IA tem até 38 segundos: a resposta sai dentro do mesmo pedido do webhook (60 segundos, com a espera de 5). */
const TEMPO_DA_IA = 38_000;

/** A configuração do recurso (sem a migração ou com erro: desligado). */
export async function configVagasWhatsapp(banco: ClienteBanco, chave: string): Promise<ConfigVagasWhatsapp | null> {
  const { data, error } = await banco.rpc("servidor_whatsapp_vagas_config", { p_chave: chave });
  if (error || !data) return null;
  const c = data as unknown as Partial<ConfigVagasWhatsapp>;
  if (!c.ligado) return null;
  return {
    ligado: true,
    fotos: c.fotos !== false,
    pdf: c.pdf !== false,
    texto: c.texto !== false,
    por_mensagem: Math.max(1, Math.min(10, Number(c.por_mensagem) || 10)),
    leituras_dia: Math.max(1, Math.min(50, Number(c.leituras_dia) || 10)),
    confirmar: c.confirmar !== false,
    oferecer_avisos: c.oferecer_avisos !== false,
    // sem a migração 20270914120000, o campo não vem: o link de antes
    publicar_aqui: c.publicar_aqui === true,
    textos: c.textos && typeof c.textos === "object" ? (c.textos as ConfigVagasWhatsapp["textos"]) : {},
  };
}

/** O modelo da leitura (Admin › IA › "Ler currículo e vaga"). */
export async function modeloDaLeitura() {
  const { data } = await criarClientePublico().rpc("config_publica");
  return modeloPara(data?.[0], "ler");
}

/**
 * A foto em JPEG de até 1.600 pixels (a IA lê igual e o pedido fica leve). Sem a biblioteca de imagem no servidor, vai
 * como veio, se couber.
 */
export async function fotoParaLer(bytes: Buffer, mime: string) {
  try {
    const sharp = (await import("sharp")).default;
    const jpeg = await sharp(bytes, { failOn: "none" })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    if (!/^image\/(jpeg|png|webp)$/.test(mime) || bytes.length > 4 * 1024 * 1024) return null;
    return `data:${mime};base64,${bytes.toString("base64")}`;
  }
}

type Midia = { wamid: string; tipo: "imagem" | "pdf"; midia: string; mime: string | null; legenda: string | null };

/** Quando o atendimento deve tentar ler uma vaga: tem foto ou PDF nesta vez, ou o texto parece anúncio de vaga. */
export function deveTentarVaga(textos: string[], perfil: string | null) {
  if (perfil === "trabalho") return false;
  if (textos.some((t) => /^\[a pessoa mandou (uma foto|um arquivo)\]$/.test(t))) return true;
  const escrito = textos.filter((t) => !t.startsWith("[a pessoa mandou")).join("\n");
  return pareceVaga(escrito);
}

/**
 * Lê a vaga do que a pessoa mandou nesta vez e responde. `true`: respondeu (o atendimento para aqui); `false`: não é
 * caso de vaga (o recurso desligado, quem procura trabalho, nada para ler) e o atendimento segue como antes.
 */
export async function tentarVagaPeloWhatsapp(p: {
  cfg: ConfigMeta;
  banco: ClienteBanco;
  chave: string;
  conversa: string;
  numero: string;
  wamid: string;
  perfil: "trabalho" | "contratar" | null;
  /** as mensagens da pessoa desde a última resposta */
  textos: string[];
  saida: Saida;
  /** a apresentação, na primeira mensagem para a pessoa ("Oi, Rita! 👋 Aqui é o Publike.\n\n") */
  comeco?: string;
  /** o texto da vaga montada nas 3 perguntas ("Montar a vaga comigo"): lê mesmo curto, sem a conferência de "parece vaga" */
  montada?: boolean;
  /** o que a pessoa já disse e a leitura não guarda ("o salário", quando é a combinar): sai do "Faltou dizer" */
  jaDisse?: string[];
  /** no meio da vaga preparada: o que não é vaga segue para a conversa, sem o "Não achei uma vaga" */
  naVaga?: boolean;
  /** era um currículo: lê como currículo e manda o "Conferir e salvar" (migração 20270920120000); false, o texto de antes */
  curriculo?: (a: { imagens: string[]; pdf: string | null }) => Promise<boolean>;
  /**
   * o currículo que quem contrata encaminhou (migração 20271018120000): vira o convite do Candidato de fora; false, o
   * número não é de quem contrata e segue para `curriculo`
   */
  deFora?: (a: { imagens: string[]; pdf: string | null; pdfs: number }) => Promise<boolean>;
}): Promise<boolean> {
  if (!p.montada && !deveTentarVaga(p.textos, p.perfil)) return false;
  const config = await configVagasWhatsapp(p.banco, p.chave);
  if (!config) return false;
  const t = (k: ChaveTextoVagas, marcas?: Record<string, string | number>) => textoDasVagas(config.textos, k, marcas);
  // as respostas prontas levam a apresentação na primeira mensagem (a das vagas conta com ela no tamanho)
  const ola = p.comeco ?? "";
  const saida: Saida = (texto, extra) => p.saida(`${ola}${texto}`, extra);

  const { data: daVez, error: erroDaVez } = await p.banco.rpc("servidor_whatsapp_midias_da_vez", {
    p_chave: p.chave,
    p_conversa: p.conversa,
  });
  if (erroDaVez) return false;
  const vez = (daVez ?? {}) as unknown as { midias?: Midia[]; leituras_hoje?: number };
  const midias = (vez.midias ?? []).filter((m) => (m.tipo === "imagem" ? config.fotos : config.pdf));
  const fotos = midias.filter((m) => m.tipo === "imagem").slice(0, MAX_FOTOS);
  const pdfs = midias.filter((m) => m.tipo === "pdf").slice(0, MAX_PDFS);
  const legendas = midias.map((m) => m.legenda).filter((l): l is string => Boolean(l?.trim()));
  const escrito = [...p.textos.filter((x) => !x.startsWith("[a pessoa mandou")), ...legendas].join("\n").trim();
  const comTexto =
    config.texto && (p.montada ? escrito.length > 0 : escrito.length >= 20 && (fotos.length + pdfs.length > 0 || pareceVaga(escrito)));
  if (!fotos.length && !pdfs.length && !comTexto) return false;
  const fonte = pdfs.length ? "pdf" : fotos.length ? "foto" : "texto";
  const lidas = [...fotos, ...pdfs].map((m) => m.wamid);

  const registrar = (resultado: string, extra: { empresa?: string; motivo?: string; ms?: number; vagas?: unknown[] } = {}) =>
    p.banco.rpc("servidor_whatsapp_leitura", {
      p_chave: p.chave,
      p_conversa: p.conversa,
      p_numero: p.numero,
      p_fonte: fonte,
      p_resultado: resultado,
      p_empresa: extra.empresa ?? null,
      p_motivo: extra.motivo ?? null,
      p_ms: extra.ms ?? null,
      p_vagas: (extra.vagas ?? []) as unknown as Json,
      p_midias: lidas,
    });

  // o limite de leituras por número por dia (Admin): o site continua aberto
  if ((vez.leituras_hoje ?? 0) >= config.leituras_dia) {
    await registrar("limite", { motivo: `${vez.leituras_hoje} leituras nas últimas 24 horas` });
    await saida(
      `Por hoje eu já li ${vez.leituras_hoje} anúncios deste número. Para publicar mais agora, é só usar o site: dá para mandar a foto ou colar o texto lá também.`,
      { perfil: "contratar", botao: { titulo: "Publicar vaga grátis", caminho: "/publicar" } },
    );
    return true;
  }
  if (!iaConfigurada()) return false;

  // baixa as fotos e os PDFs (o "digitando…" fica na tela enquanto lê)
  await marcarLidaDigitando(p.cfg, p.wamid).catch(() => undefined);
  const imagens: string[] = [];
  const arquivos: string[] = [];
  let grande = false;
  for (const m of [...fotos, ...pdfs]) {
    const r = await baixarFotoOuPdf(p.cfg, m.midia);
    if (!r.ok) {
      if ("grande" in r && r.grande) grande = true;
      console.error("Publike: a foto do WhatsApp não baixou:", r.erro);
      continue;
    }
    if (m.tipo === "pdf" || r.mime === "application/pdf") {
      if (r.bytes.length <= 6 * 1024 * 1024) arquivos.push(`data:application/pdf;base64,${r.bytes.toString("base64")}`);
      else grande = true;
      continue;
    }
    const foto = await fotoParaLer(r.bytes, r.mime || m.mime || "");
    if (foto) imagens.push(foto);
    else grande = true;
  }
  if (!imagens.length && !arquivos.length && !comTexto) {
    await registrar(grande ? "grande" : "falhou", { motivo: grande ? "arquivo grande demais" : "não baixou" });
    await saida(
      grande
        ? "A foto (ou o arquivo) ficou grande demais para eu ler. Pode mandar um print da vaga ou escrever o cargo, o salário, o horário e o bairro?"
        : "Não consegui abrir o que você mandou. Pode mandar de novo?",
      { perfil: "contratar" },
    );
    return true;
  }

  let lida: LeituraDeVagas;
  const inicio = Date.now();
  try {
    await marcarLidaDigitando(p.cfg, p.wamid).catch(() => undefined);
    lida = await lerVagas({ imagens, pdfs: arquivos, texto: escrito || null }, await modeloDaLeitura(), {
      tempoLimite: TEMPO_DA_IA,
    });
  } catch (e) {
    console.error("Publike: a leitura da vaga pelo WhatsApp falhou:", e instanceof Error ? e.message : e);
    await registrar("falhou", { motivo: e instanceof Error ? e.message.slice(0, 200) : "erro", ms: Date.now() - inicio });
    await saida(
      "Não consegui ler a vaga agora. Pode mandar de novo daqui a pouco? Se preferir, publique pelo site: dá para mandar a foto ou colar o texto lá.",
      { perfil: "contratar", botao: { titulo: "Publicar vaga grátis", caminho: "/publicar" } },
    );
    return true;
  }
  const ms = Date.now() - inicio;

  if (lida.tipo !== "vaga") {
    await registrar(lida.tipo, { empresa: lida.empresa.nome, motivo: lida.motivo, ms });
    if (lida.tipo === "outro" && p.naVaga) return false;
    if (lida.tipo === "curriculo" && p.deFora && (imagens.length || arquivos.length) && (await p.deFora({ imagens, pdf: arquivos[0] ?? null, pdfs: arquivos.length })))
      return true;
    if (lida.tipo === "curriculo" && p.curriculo && (imagens.length || arquivos.length) && (await p.curriculo({ imagens, pdf: arquivos[0] ?? null })))
      return true;
    if (lida.tipo === "curriculo")
      await saida(t("curriculo"), {
        perfil: "trabalho",
        botao: { titulo: "Fazer meu currículo", caminho: "/perfil/curriculo" },
      });
    else if (lida.tipo === "servico")
      await saida(t("servico"), { botao: { titulo: "Montar a vitrine", caminho: "/painel/servicos" } });
    else if (lida.tipo === "golpe") await saida(t("golpe"), { perfil: "contratar" });
    else await saida(t("nao_e_vaga"));
    return true;
  }

  // as vagas do mesmo anúncio no mesmo lugar: a que não diz fica com o lugar das outras (migração 20270916150000)
  const doAnuncio = lugarDoLote(lida.vagas.slice(0, config.por_mensagem));
  // o anúncio de fora de onde o Publike funciona (25/11/2026, src/lib/fora-da-regiao.ts): as vagas de fora não são
  // preparadas para publicar. Todas de fora: ficam guardadas (se a pessoa disser que o trabalho é daqui, seguem) e vai
  // a explicação; algumas: só as daqui seguem, com o aviso das outras
  const deFora = doAnuncio.filter((v) => foraDoRascunho(v));
  const lugarDeFora = deFora.length ? foraDoRascunho(deFora[0])! : null;
  const vagas = deFora.length < doAnuncio.length ? doAnuncio.filter((v) => !foraDoRascunho(v)) : doAnuncio;
  const { data: gravada, error: erroGravar } = await registrar("vaga", { empresa: lida.empresa.nome, ms, vagas });
  const links = ((gravada as unknown as { vagas?: { token: string }[] } | null)?.vagas ?? []).map((v) => v.token);
  if (erroGravar || !links.length) {
    console.error("Publike: a vaga lida pelo WhatsApp não ficou guardada:", erroGravar?.message);
    await saida(
      "Li a vaga, mas não consegui preparar o link agora. Pode mandar de novo daqui a pouco? Se preferir, publique pelo site.",
      { perfil: "contratar", botao: { titulo: "Publicar vaga grátis", caminho: "/publicar" } },
    );
    return true;
  }
  if (lugarDeFora && deFora.length === doAnuncio.length) {
    const comeco =
      vagas.length > 1 ? "Li as vagas, mas elas são em" : `Li a vaga de *${(vagas[0].titulo ?? "").trim() || "emprego"}*, mas ela é em`;
    await saida(textoForaDaRegiao(lugarDeFora, comeco), { perfil: "contratar" });
    return true;
  }
  // as de fora que ficaram de fora, antes do resumo das daqui
  const olaComFora = lugarDeFora
    ? `${ola}${deFora.length === 1 ? "Deixei de fora 1 vaga" : `Deixei de fora ${deFora.length} vagas`} de *${lugarDeFora}*: por enquanto, o Publike funciona só em ${ONDE_FUNCIONA}.\n\n`
    : ola;
  // publicar aqui mesmo, com os botões, para quem não disse que procura emprego, quando todas as vagas do anúncio foram
  // preparadas e têm o cargo: uma vaga (migração 20270914120000) ou várias (20270916140000). Faltando o bairro ou a
  // cidade, a pergunta do lugar (20270916150000); sem o cargo, ou com mais vagas que o limite do Admin: o link do site
  const todas =
    config.publicar_aqui &&
    p.perfil !== "trabalho" &&
    vagas.length + (lugarDeFora ? deFora.length : 0) === lida.vagas.length &&
    links.length === vagas.length &&
    vagas.every((v) => (v.titulo ?? "").trim().length >= TITULO_DA_VAGA_MINIMO);
  if (todas && vagas.every(podePublicarAqui)) {
    // a vaga que já está no ar na conta do número: o aviso antes do resumo (21/12/2026, a Toma Pizza)
    const aviso = avisoDeVagaNoAr(vagas, await vagasNoArDoNumero(p.banco, p.chave, p.conversa));
    const comAviso = respostaDasVagas(config.textos, vagas, vagas.length, `${olaComFora}${aviso}`, p.jaDisse, {
      publicarAqui: true,
    });
    const r =
      aviso && comAviso.texto.length <= 1024
        ? comAviso
        : respostaDasVagas(config.textos, vagas, vagas.length, olaComFora, p.jaDisse, { publicarAqui: true });
    await p.saida(r.texto, {
      perfil: "contratar",
      botoes: vagas.length === 1 ? botoesDaVagaPreparada(links[0]) : botoesDoLotePreparado(links[0], vagas.length),
    });
    return true;
  }
  // a pergunta do lugar só sai com a resposta garantida (a função do banco no ar e o recurso ligado)
  if (todas && vagas.some(semLugar) && (await vagasParaOLugar(p.banco, p.chave, p.conversa))) {
    const r = respostaDasVagas(config.textos, vagas, vagas.length, olaComFora, p.jaDisse, { perguntarLugar: true });
    await p.saida(r.texto, { perfil: "contratar", botoes: botoesDoLugar(links[0], vagas.length) });
    return true;
  }
  const resposta = respostaDasVagas(
    config.textos,
    vagas,
    lida.vagas.length - (lugarDeFora ? deFora.length : 0),
    olaComFora,
    p.jaDisse,
  );
  // com a entrada pelo código no WhatsApp ligada, a pessoa já sabe que não precisa de e-mail para publicar
  const comCodigo = LOGIN_CELULAR ? `${resposta.texto}\n\nPara publicar, você recebe um código aqui mesmo no WhatsApp: não precisa de e-mail nem senha.` : resposta.texto;
  await p.saida(comCodigo.length <= 1024 ? comCodigo : resposta.texto, {
    perfil: "contratar",
    botao: { titulo: resposta.botao, caminho: caminhoDaVagaDoWhatsapp(links[0], resposta.lote) },
  });
  return true;
}

/** As vagas no ar da conta do número (migração 20280209120000). Sem a função ou com erro: nenhuma. */
async function vagasNoArDoNumero(banco: ClienteBanco, chave: string, conversa: string): Promise<VagaNoAr[]> {
  const { data, error } = await banco.rpc("servidor_whatsapp_vagas_no_ar", { p_chave: chave, p_conversa: conversa });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: as vagas no ar do número não vieram:", error.message);
    return [];
  }
  return Array.isArray(data) ? (data as unknown as VagaNoAr[]) : [];
}

// --- O lugar perguntado na conversa (migração 20270916150000) ------------------------------------------------------

export type VagaDoLugar = { token: string; rascunho: RascunhoConvite };

/**
 * As vagas do último anúncio lido na conversa que ainda não foram publicadas, completando antes com o bairro e a
 * cidade respondidos. `null`: sem a função no banco, o recurso desligado, ou nenhuma vaga esperando.
 */
async function vagasParaOLugar(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  lugar: { bairro: string; cidade: string | null } | null = null,
  /**
   * o lugar de fora (marca as vagas) ou a troca (a vaga que era de fora ganha o lugar novo inteiro; migração
   * 20270926120000)
   */
  extra: { fora?: string; trocar?: boolean } = {},
): Promise<VagaDoLugar[] | null> {
  const { data, error } = await banco.rpc("servidor_whatsapp_lugar_das_vagas", {
    p_chave: chave,
    p_conversa: conversa,
    p_bairro: lugar?.bairro || null,
    p_cidade: lugar?.cidade || null,
    ...(extra.fora ? { p_fora: extra.fora } : {}),
    ...(extra.trocar ? { p_trocar: true } : {}),
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: o lugar da vaga do WhatsApp não foi gravado:", error.message);
    return null;
  }
  const r = (data ?? {}) as { ligado?: boolean; ok?: boolean; vagas?: VagaDoLugar[] };
  return r.ligado && r.ok && r.vagas?.length ? r.vagas : null;
}

/**
 * A resposta à pergunta do lugar: completa as vagas e manda a vaga preparada com "Sim, publicar" (ou, faltando ainda a
 * cidade ou o bairro, pergunta o que falta). `null`: a mensagem não parece um lugar, ou não há vaga esperando o lugar
 * (o atendimento segue normal).
 */
export async function lugarRespondido(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  texto: string,
  /** sem a pergunta do lugar antes (a resposta ao convite): só o que mostra que é lugar (`lugarDaResposta`) */
  exigente = false,
): Promise<{ texto: string; botoes?: { id: string; titulo: string }[]; botao?: { titulo: string; caminho: string } } | null> {
  const antes = await vagasParaOLugar(banco, chave, conversa);
  if (!antes || !antes.some((v) => semLugar(v.rascunho) || v.rascunho.fora)) return null;
  // a vaga de fora (25/11/2026): a resposta é o lugar inteiro de novo, e o lugar daqui troca o que ela tinha
  const eraDeFora = antes.some((v) => v.rascunho.fora);
  const cidades = [...new Set(antes.map((v) => (v.rascunho.cidade ?? "").trim()).filter(Boolean))];
  const lugar = lugarDaResposta(
    texto,
    !eraDeFora && cidades.length === 1 ? cidades[0] : null,
    eraDeFora ? "lugar" : contextoDoLugar(antes.map((v) => v.rascunho)),
    exigente,
  );
  if (!lugar) return null;
  // "Goiás", "GO": falta a cidade
  if (eSoOEstado(lugar))
    return {
      texto: "Em qual cidade fica o trabalho? Me diga o bairro e a cidade para publicar aqui mesmo. Por exemplo: _Setor Bueno, Goiânia_.",
      botoes: eraDeFora ? undefined : botoesDoLugar(antes[0].token, antes.length),
    };
  // o lugar de fora de onde o Publike funciona: as vagas ficam marcadas (não saem pelo "Sim, publicar") e vai a explicação
  if (eDeFora(lugar)) {
    await vagasParaOLugar(banco, chave, conversa, null, { fora: lugar.fora });
    return { texto: textoForaDaRegiao(lugar.fora) };
  }
  const depois = await vagasParaOLugar(banco, chave, conversa, lugar, { trocar: eraDeFora });
  if (!depois) return null;
  const rascunhos = depois.map((v) => v.rascunho);
  const primeiro = depois[0].token;
  if (rascunhos.some(semLugar)) return { texto: perguntaDoLugar(rascunhos), botoes: botoesDoLugar(primeiro, depois.length) };
  if (!rascunhos.every(podePublicarAqui))
    return {
      texto: "Anotado! Para publicar, falta acertar uma coisa na vaga: toque no botão para completar no site, já preenchido.",
      botao: {
        titulo: depois.length > 1 ? "Conferir as vagas" : "Conferir e publicar",
        caminho: caminhoDaVagaDoWhatsapp(primeiro, depois.length > 1),
      },
    };
  const textos = (await configVagasWhatsapp(banco, chave))?.textos ?? {};
  const r = respostaDasVagas(textos, rascunhos, rascunhos.length, "Anotado! ✅", [], { publicarAqui: true });
  return {
    texto: r.texto,
    botoes: depois.length === 1 ? botoesDaVagaPreparada(primeiro) : botoesDoLotePreparado(primeiro, depois.length),
  };
}

/**
 * O começo da vaga mandada de novo pela equipe (Admin › Publicar pelo WhatsApp › Mandar de novo). Sem "que você mandou"
 * (01/12/2026): a vaga do convite foi a equipe que preparou.
 */
export const COMECO_DE_NOVO =
  "Oi! Aqui é o Publike. A sua vaga ainda não está no ar, e dá para publicar aqui mesmo, sem entrar no site.";

/**
 * A vaga preparada, mandada de novo pela equipe (migração 20270916160000): com o "Sim, publicar" (ou "Sim, publicar
 * as N"), a pergunta do lugar quando falta, ou, sem o cargo, o link do site. As vagas do mesmo anúncio ficam antes no
 * mesmo lugar (e o banco guarda).
 */
export async function vagaPreparadaDeNovo(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  vagas: VagaDoLugar[],
): Promise<{ texto: string; botoes?: { id: string; titulo: string }[]; botao?: { titulo: string; caminho: string } }> {
  let lista = vagas;
  const juntas = lugarDoLote(lista.map((v) => v.rascunho));
  const comum = juntas.find((v) => (v.bairro ?? "").trim());
  if (comum && lista.some((v) => !(v.rascunho.bairro ?? "").trim())) {
    // o lugar das outras vagas do anúncio, guardado nas que não diziam
    lista = (await vagasParaOLugar(banco, chave, conversa, { bairro: comum.bairro, cidade: (comum.cidade ?? "").trim() || null })) ?? lista;
  }
  const rascunhos = lista.map((v) => v.rascunho);
  const primeiro = lista[0].token;
  const n = lista.length;
  // a vaga de fora de onde o Publike funciona: a explicação, sem o "Sim, publicar"
  const fora = rascunhos.map((v) => foraDoRascunho(v)).find(Boolean);
  if (fora) return { texto: textoForaDaRegiao(fora, "Oi! Aqui é o Publike. Pelo que entendi, a vaga que você mandou é em") };
  const textos = (await configVagasWhatsapp(banco, chave))?.textos ?? {};
  const comCargo = rascunhos.every((v) => (v.titulo ?? "").trim().length >= TITULO_DA_VAGA_MINIMO);
  if (comCargo && rascunhos.every(podePublicarAqui)) {
    const r = respostaDasVagas(textos, rascunhos, n, COMECO_DE_NOVO, [], { publicarAqui: true });
    return { texto: r.texto, botoes: n === 1 ? botoesDaVagaPreparada(primeiro) : botoesDoLotePreparado(primeiro, n) };
  }
  if (comCargo && rascunhos.some(semLugar)) {
    const r = respostaDasVagas(textos, rascunhos, n, COMECO_DE_NOVO, [], { perguntarLugar: true });
    return { texto: r.texto, botoes: botoesDoLugar(primeiro, n) };
  }
  const r = respostaDasVagas(textos, rascunhos, n, COMECO_DE_NOVO.replace(", e dá para publicar aqui mesmo, sem entrar no site", ""));
  return { texto: r.texto, botao: { titulo: r.botao, caminho: caminhoDaVagaDoWhatsapp(primeiro, r.lote) } };
}

// --- As vagas que a equipe monta na conversa (15/12/2026) ------------------------------------------------------------
// Marcelo, com a Maria Eduarda do IMD Laboratório: o robô cortou as três jornadas da vaga, ela pediu para falar com
// alguém, e a equipe combinou "vou gerar o link e você confirma os dados e clica em publicar". Admin › WhatsApp ›
// Conversas › Preparar vaga: a equipe cola o texto, confere e manda; a pessoa recebe como a vaga que o robô lê.

/** O começo da mensagem quando quem montou foi a equipe, com o que a pessoa contou. */
export const TEXTOS_DA_EQUIPE: Partial<Record<ChaveTextoVagas, string>> = {
  intro: "Pronto! Montei a sua vaga com o que você me passou:",
  lote: "Pronto! Montei as {n} vagas com o que você me passou:",
};

/**
 * A mensagem das vagas prontas (as montadas pela equipe, as corrigidas): com o "Sim, publicar" (ou "Sim, publicar as
 * N"), a pergunta do lugar quando falta, ou, sem o cargo ou sem o publicar aqui, o link do site.
 */
function mensagemDasVagasProntas(
  textos: Partial<Record<ChaveTextoVagas, string>>,
  vagas: RascunhoConvite[],
  tokens: string[],
  jaDisse: string[],
  publicarAqui = true,
): MensagemDoLembrete {
  const n = vagas.length;
  const aqui = publicarAqui && vagas.every((v) => (v.titulo ?? "").trim().length >= TITULO_DA_VAGA_MINIMO);
  if (aqui && vagas.every(podePublicarAqui)) {
    const r = respostaDasVagas(textos, vagas, n, "", jaDisse, { publicarAqui: true });
    return { texto: r.texto, botoes: n === 1 ? botoesDaVagaPreparada(tokens[0]) : botoesDoLotePreparado(tokens[0], n) };
  }
  if (aqui && vagas.some(semLugar)) {
    const r = respostaDasVagas(textos, vagas, n, "", jaDisse, { perguntarLugar: true });
    return { texto: r.texto, botoes: botoesDoLugar(tokens[0], n) };
  }
  const r = respostaDasVagas(textos, vagas, n, "", jaDisse);
  return { texto: r.texto, botao: { titulo: r.botao, caminho: caminhoDaVagaDoWhatsapp(tokens[0], r.lote) } };
}

/**
 * A mensagem das vagas montadas pela equipe. O salário e o horário que ficaram de fora a equipe já combinou com a
 * pessoa: não entram no "Faltou dizer".
 */
export function mensagemDasVagasDaEquipe(
  personalizados: Partial<Record<ChaveTextoVagas, string>>,
  vagas: RascunhoConvite[],
  tokens: string[],
): MensagemDoLembrete {
  return mensagemDasVagasProntas({ ...personalizados, ...TEXTOS_DA_EQUIPE }, vagas, tokens, ["o salário", "o horário"]);
}

/**
 * As vagas de antes que ainda não foram publicadas saem da conversa (migração 20280116120000): as montadas de novo
 * ficam no lugar delas, e o lembrete e a pergunta do lugar não voltam à vaga errada. Sem a migração, ficam.
 */
export async function substituirVagasDeAntes(banco: ClienteBanco, chave: string, conversa: string, lote: string) {
  const { error } = await banco.rpc("servidor_whatsapp_vagas_substituidas", {
    p_chave: chave,
    p_conversa: conversa,
    p_lote: lote,
  });
  if (error && error.code !== "PGRST202") console.error("Publike: as vagas de antes não saíram da conversa:", error.message);
}

/**
 * Guarda as vagas montadas pela equipe como uma leitura da conversa (as de antes, sem publicar, saem) e manda para a
 * pessoa, como o robô manda a vaga lida. Quem publica, quando ela toca em "Sim, publicar", é o automático.
 */
export async function mandarVagasDaEquipe(p: {
  cfg: ConfigMeta;
  banco: ClienteBanco;
  chave: string;
  conversa: string;
  numero: string;
  vagas: RascunhoConvite[];
  empresa: string | null;
}): Promise<{ ok: true; n: number; texto: string } | { ok: false; erro: string }> {
  const config = await configVagasWhatsapp(p.banco, p.chave);
  if (!config) return { ok: false, erro: "O Publicar pelo WhatsApp está desligado (Admin › Publicar pelo WhatsApp)." };
  const vagas = lugarDoLote(p.vagas.slice(0, 10));
  const { data, error } = await p.banco.rpc("servidor_whatsapp_leitura", {
    p_chave: p.chave,
    p_conversa: p.conversa,
    p_numero: p.numero,
    p_fonte: "texto",
    p_resultado: "vaga",
    p_empresa: p.empresa?.trim().slice(0, 120) || null,
    p_motivo: "montada pela equipe",
    p_vagas: vagas as unknown as Json,
    p_midias: [],
  });
  const gravada = (data ?? null) as unknown as { lote?: string; vagas?: { token: string }[] } | null;
  const tokens = (gravada?.vagas ?? []).map((v) => v.token);
  if (error || !gravada?.lote || tokens.length !== vagas.length) {
    console.error("Publike: as vagas montadas pela equipe não ficaram guardadas:", error?.message);
    return { ok: false, erro: "Não deu para guardar as vagas. Tente de novo." };
  }
  const m = mensagemDasVagasDaEquipe(config.textos, vagas, tokens);
  const r = m.botoes
    ? await enviarComBotoes(p.cfg, p.numero, m.texto, m.botoes)
    : await enviarComLink(p.cfg, p.numero, m.texto, {
        titulo: m.botao!.titulo,
        url: `${urlDosEmails() ?? SITE_URL}${m.botao!.caminho}`,
      });
  if (!r.ok) return { ok: false, erro: `A Meta recusou: ${r.erro}` };
  await substituirVagasDeAntes(p.banco, p.chave, p.conversa, gravada.lote);
  const marca = m.botoes ? `[Botões: ${m.botoes.map((b) => b.titulo).join(" · ")}]` : `[Botão: ${m.botao!.titulo}]`;
  await p.banco.rpc("servidor_whatsapp_conversa_saida", {
    p_chave: p.chave,
    p_conversa: p.conversa,
    p_texto: `${m.texto}\n\n${marca}`,
    p_wamid: r.wamid,
    p_perfil: "contratar",
  });
  return { ok: true, n: vagas.length, texto: m.texto };
}

// --- A correção da vaga preparada (15/12/2026; migração 20280117120000) ---------------------------------------------
// A Kesley (09/12) e a Maria Eduarda (15/12) mandaram a foto do anúncio, viram a vaga preparada com o horário errado e
// escreveram a correção; o robô leu só a correção, como um anúncio novo, e respondeu "Não achei uma vaga nessa
// mensagem". Agora o que a pessoa escreve depois da vaga preparada é lido de novo com a vaga como ficou e as fotos do
// anúncio, e a vaga corrigida vai no lugar da outra.

/** O começo da mensagem da vaga corrigida. */
export const TEXTOS_DA_CORRECAO: Partial<Record<ChaveTextoVagas, string>> = {
  intro: "Pronto! Corrigi a vaga:",
  lote: "Pronto! Corrigi as {n} vagas:",
};

type VagasParaCorrigir = {
  lote: string;
  empresa: string | null;
  vagas: { token: string; rascunho: RascunhoConvite }[];
  midias: Midia[];
};

/** O que a correção pode mudar na vaga (a descrição e o "conferir" a leitura escreve de novo a cada vez). */
const oQueMuda = (v: RascunhoConvite) =>
  JSON.stringify([
    v.titulo,
    v.regime,
    v.salario,
    v.salario_ate,
    v.unidade,
    v.ganhos_extras ?? [],
    [...v.beneficios, ...(v.beneficios_extras ?? [])].sort(),
    v.escolaridade_minima ?? "",
    v.experiencia ?? "",
    v.cnh ?? "",
    v.jornada ?? "",
    v.modelo ?? "",
    v.horario_detalhe ?? null,
    v.bairro,
    v.cidade,
    v.quantidade,
  ]);

/**
 * O que a pessoa escreveu depois da vaga preparada, lido de novo com a vaga como ficou (com o lugar e o tipo de
 * contratação que ela já respondeu), as fotos ou os PDFs que a leitura leu e o anúncio escrito, quando foi escrito.
 * "respondeu": mandou a vaga corrigida (no lugar da outra) ou, sem a correção, o caminho para mudar no site;
 * "nao_e_correcao": a mensagem não muda a vaga (o atendimento segue, sem ler como anúncio novo); null: nenhuma vaga
 * esperando (segue como antes).
 */
export async function corrigirVagaPreparada(p: {
  cfg: ConfigMeta;
  banco: ClienteBanco;
  chave: string;
  conversa: string;
  numero: string;
  wamid: string;
  /** o que a pessoa escreveu agora */
  correcao: string;
  /** o anúncio escrito na conversa (a vaga de texto), quando há */
  anuncio?: string | null;
  /** o que a pessoa já disse e a leitura não guarda ("o salário", quando é a combinar): sai do "Faltou dizer" */
  jaDisse?: string[];
  saida: Saida;
}): Promise<"respondeu" | "nao_e_correcao" | null> {
  const config = await configVagasWhatsapp(p.banco, p.chave);
  if (!config) return null;
  const { data, error } = await p.banco.rpc("servidor_whatsapp_vagas_para_corrigir", {
    p_chave: p.chave,
    p_conversa: p.conversa,
  });
  if (error) {
    if (error.code !== "PGRST202") console.error("Publike: a vaga para corrigir não veio:", error.message);
    return null;
  }
  const antes = (data ?? null) as unknown as VagasParaCorrigir | null;
  if (!antes?.lote || !antes.vagas?.length) return null;
  const rascunhos = antes.vagas.map((v) => v.rascunho);
  const tokens = antes.vagas.map((v) => v.token);
  const varias = tokens.length > 1;
  const titulo = textoDasVagas(config.textos, varias ? "botao_lote" : "botao");
  // sem a correção (o limite do dia, a leitura que falhou, a vaga que ficou igual): o caminho para mudar no site
  const noSite = async (comeco: string) => {
    await p.saida(
      `${comeco} toque em *${titulo}*: ${varias ? "as vagas já vão preenchidas" : "a vaga já vai preenchida"} no site, e você muda o que precisar antes de publicar.`,
      { perfil: "contratar", botao: { titulo, caminho: caminhoDaVagaDoWhatsapp(tokens[0], varias) } },
    );
    return "respondeu" as const;
  };

  const midias = (antes.midias ?? []).filter((m) => (m.tipo === "imagem" ? config.fotos : config.pdf));
  const legendas = midias.map((m) => m.legenda).filter((l): l is string => Boolean(l?.trim()));
  const anuncio = [p.anuncio ?? "", ...legendas].join("\n").trim();
  let fonte = midias.some((m) => m.tipo === "pdf") ? "pdf" : midias.length ? "foto" : "texto";
  const registrar = (
    resultado: string,
    extra: { empresa?: string | null; motivo: string; ms?: number; vagas?: unknown[] },
  ) =>
    p.banco.rpc("servidor_whatsapp_leitura", {
      p_chave: p.chave,
      p_conversa: p.conversa,
      p_numero: p.numero,
      p_fonte: fonte,
      p_resultado: resultado,
      p_empresa: extra.empresa?.trim().slice(0, 120) || null,
      p_motivo: extra.motivo.slice(0, 300),
      p_ms: extra.ms ?? null,
      p_vagas: (extra.vagas ?? []) as unknown as Json,
      p_midias: [],
    });

  const { data: daVez } = await p.banco.rpc("servidor_whatsapp_midias_da_vez", {
    p_chave: p.chave,
    p_conversa: p.conversa,
  });
  const leiturasHoje = ((daVez ?? {}) as unknown as { leituras_hoje?: number }).leituras_hoje ?? 0;
  if (leiturasHoje >= config.leituras_dia) {
    await registrar("limite", { motivo: `correção: ${leiturasHoje} leituras nas últimas 24 horas` });
    return noSite("Por hoje eu já li muitos anúncios deste número. Para corrigir,");
  }
  if (!iaConfigurada()) return noSite("Para corrigir,");

  // as fotos e os PDFs que a leitura leu (a Meta guarda por um tempo; sem eles, lê com a vaga como ficou)
  await marcarLidaDigitando(p.cfg, p.wamid).catch(() => undefined);
  const imagens: string[] = [];
  const arquivos: string[] = [];
  for (const m of midias.slice(0, MAX_FOTOS + MAX_PDFS)) {
    const r = await baixarFotoOuPdf(p.cfg, m.midia);
    if (!r.ok) continue;
    if (m.tipo === "pdf" || r.mime === "application/pdf") {
      if (r.bytes.length <= 6 * 1024 * 1024 && arquivos.length < MAX_PDFS)
        arquivos.push(`data:application/pdf;base64,${r.bytes.toString("base64")}`);
      continue;
    }
    const foto = imagens.length < MAX_FOTOS ? await fotoParaLer(r.bytes, r.mime || m.mime || "") : null;
    if (foto) imagens.push(foto);
  }
  fonte = arquivos.length ? "pdf" : imagens.length ? "foto" : "texto";

  let lida: LeituraDeVagas;
  const inicio = Date.now();
  try {
    await marcarLidaDigitando(p.cfg, p.wamid).catch(() => undefined);
    lida = await lerVagas(
      {
        imagens,
        pdfs: arquivos,
        texto: anuncio || null,
        correcao: { preparada: textoDasVagasPreparadas(rascunhos), pedido: p.correcao },
      },
      await modeloDaLeitura(),
      { tempoLimite: TEMPO_DA_IA },
    );
  } catch (e) {
    console.error("Publike: a leitura da vaga corrigida falhou:", e instanceof Error ? e.message : e);
    await registrar("falhou", {
      motivo: `correção: ${e instanceof Error ? e.message : "erro"}`,
      ms: Date.now() - inicio,
    });
    return noSite("Não consegui ler a vaga de novo agora. Para corrigir,");
  }
  const ms = Date.now() - inicio;
  if (lida.tipo !== "vaga") {
    await registrar(lida.tipo, { empresa: lida.empresa.nome, motivo: `correção: ${lida.motivo}`, ms });
    return "nao_e_correcao";
  }

  // as de fora de onde o Publike funciona ficam de fora (todas de fora: a explicação)
  const lidas = lugarDoLote(lida.vagas.slice(0, config.por_mensagem));
  const daqui = lidas.filter((v) => !foraDoRascunho(v));
  const vagas = daqui.length ? daqui : lidas;
  if (vagas.length === rascunhos.length && vagas.every((v, i) => oQueMuda(v) === oQueMuda(rascunhos[i]))) {
    await registrar("outro", { empresa: lida.empresa.nome, motivo: "correção: a vaga ficou igual", ms });
    return noSite(
      "Li de novo com o que você escreveu, mas a vaga ficou igual. Me diga como fica o certo (por exemplo: _o salário é R$ 2.000_), ou",
    );
  }
  const { data: gravada, error: erroGravar } = await registrar("vaga", {
    empresa: lida.empresa.nome || antes.empresa,
    motivo: "corrigida na conversa",
    ms,
    vagas,
  });
  const novo = (gravada ?? null) as unknown as { lote?: string; vagas?: { token: string }[] } | null;
  const novos = (novo?.vagas ?? []).map((v) => v.token);
  if (erroGravar || !novo?.lote || novos.length !== vagas.length) {
    console.error("Publike: a vaga corrigida não ficou guardada:", erroGravar?.message);
    return noSite("Não consegui guardar a vaga corrigida agora. Para corrigir,");
  }
  const fora = daqui.length ? null : foraDoRascunho(vagas[0]);
  if (fora) {
    await p.saida(textoForaDaRegiao(fora, `Com a correção, ${varias ? "as vagas são" : "a vaga é"} em`), {
      perfil: "contratar",
    });
  } else {
    // o "Faltou dizer" já saiu na vaga preparada: o que continua faltando não sai de novo
    const jaDisse = [
      ...(p.jaDisse ?? []),
      ...rascunhos.flatMap(faltaNaVaga),
      ...(/combin|negoci|definir/i.test(p.correcao) ? ["o salário"] : []),
    ];
    const textos = { ...config.textos, ...TEXTOS_DA_CORRECAO };
    const m = mensagemDasVagasProntas(textos, vagas, novos, jaDisse, config.publicar_aqui);
    await p.saida(m.texto, { perfil: "contratar", ...(m.botoes ? { botoes: m.botoes } : { botao: m.botao }) });
  }
  await substituirVagasDeAntes(p.banco, p.chave, p.conversa, novo.lote);
  return "respondeu";
}

// --- O lembrete da vaga que não foi ao ar (migração 20270926120000) ------------------------------------------------

/** A vaga do lembrete (servidor_vagas_sem_publicar): a primeira ainda sem publicar do anúncio. */
export type VagaSemPublicar = {
  conversa: string;
  numero: string;
  nome: string | null;
  token: string;
  rascunho: RascunhoConvite;
  /** as vagas do anúncio ainda sem publicar */
  no_lote: number;
  /** a pessoa abriu a vaga no site ("Conferir no site") */
  abriu: boolean;
};

export type MensagemDoLembrete = {
  texto: string;
  botoes?: { id: string; titulo: string }[];
  botao?: { titulo: string; caminho: string };
};

/**
 * O lembrete da vaga preparada que não foi ao ar (25/11/2026; Marcelo, com a ANPE: "precisa ter um acompanhamento
 * posterior, se o usuário conseguiu"), pelo que falta para publicar aqui: o lugar, o tipo de contratação, o que só se
 * acerta no site, ou nada (o "Conseguiu publicar?" com o "Sim, publicar"). `oi`: "Oi, Jana!". `null`: sem lembrete
 * (a vaga de fora que a conversa já explicou).
 */
export async function lembreteDaVagaPreparada(v: VagaSemPublicar, oi: string): Promise<MensagemDoLembrete | null> {
  const r = v.rascunho;
  const varias = v.no_lote > 1;
  const cargo = (r.titulo ?? "").trim() || "emprego";
  const aVaga = varias ? `As ${v.no_lote} vagas que eu preparei` : `A vaga de *${cargo}* que eu preparei`;
  const naoFoi = varias ? "ainda não foram ao ar" : "ainda não foi ao ar";
  // de fora: a que a conversa já explicou fica sem lembrete; a de antes da marca (a da ANPE, que saiu como Goiânia)
  // ganha a correção
  if (r.fora) return null;
  const fora = foraDoRascunho(r);
  if (fora)
    return {
      texto: `${oi} Corrigindo a minha mensagem de antes: ${varias ? "as vagas que você mandou são" : `a vaga de *${cargo}* é`} em *${fora}*, e eu tinha colocado o lugar errado. Por enquanto, o Publike funciona só em ${ONDE_FUNCIONA}, então não consigo publicar ${varias ? "essas vagas" : "essa vaga"}. Se tiver vagas por aqui, é só mandar a foto ou o texto que eu preparo. 😊`,
    };
  if (semLugar(r)) return { texto: `${oi} ${aVaga} ${naoFoi}.\n\n${perguntaDoLugar([r])}`, botoes: botoesDoLugar(v.token, v.no_lote) };
  const conferida = await registroDaVagaLida(r);
  if (!conferida.ok && soFaltaORegime(conferida) && !r.regime)
    return { texto: `${oi} ${aVaga} ${naoFoi}.\n\n${PERGUNTA_DO_REGIME}`, botoes: botoesDoRegime(v.token) };
  if (!conferida.ok) {
    const titulo = varias ? "Conferir as vagas" : "Conferir e publicar";
    return {
      texto: `${oi} ${aVaga} ${naoFoi}: falta acertar uma coisa que só dá para mudar no site${conferida.erros.length ? ` (${conferida.erros.join(" ")})` : ""}. Toque em *${titulo}*: ${varias ? "elas já vão preenchidas" : "ela já vai preenchida"}.`,
      botao: { titulo, caminho: caminhoDaVagaDoWhatsapp(v.token, varias) },
    };
  }
  const sim = varias ? `Sim, publicar as ${v.no_lote}`.slice(0, 20) : "Sim, publicar";
  return {
    texto: [
      v.abriu
        ? `${oi} Vi que você abriu ${varias ? `as ${v.no_lote} vagas que eu preparei` : `a vaga de *${cargo}*`} no site, mas ${varias ? "elas ainda não foram" : "ela ainda não foi"} ao ar. Conseguiu publicar? 🤔`
        : `${oi} ${aVaga} ${naoFoi}. Conseguiu publicar? 🤔`,
      `Se travou em algum passo, eu publico daqui mesmo: é só tocar em *${sim}*. Se preferir, me conta o que aconteceu que eu te ajudo. 😊`,
    ].join("\n\n"),
    botoes: varias ? botoesDoLotePreparado(v.token, v.no_lote) : botoesDaVagaPreparada(v.token),
  };
}

// --- O próximo passo da vaga, no meio da conversa (01/12/2026) -----------------------------------------------------
// Marcelo, com a conversa da Isidória Pneus: "tem vários iniciados e não terminados… o chat não está funcionando após
// esse momento". A empresa respondeu o convite escrevendo, e a conversa se perdia da vaga preparada (a IA mandava o
// publicar em branco; o "Bom dia" ouvia "Estou por aqui!"). Agora o que não é a resposta esperada volta ao que falta
// para publicar, com os botões da vaga.

/**
 * O que falta para a vaga preparada ir ao ar, como no "Sim, publicar" (`publicarPeloWhatsapp`): a pergunta do tipo de
 * contratação, a do lugar, o "Posso publicar assim?" com o "Sim, publicar", ou o site (o que só se acerta lá). `null`:
 * a vaga de fora de onde o Publike funciona (a conversa já explica).
 */
export async function proximoPassoDaVaga(v: VagaPendente): Promise<MensagemDoLembrete | null> {
  const r = v.rascunho;
  if (r.fora || foraDoRascunho(r)) return null;
  const varias = v.n > 1;
  const cargo = (r.titulo ?? "").trim();
  const aVaga = varias ? `As ${v.n} vagas que eu preparei` : cargo ? `A vaga de *${cargo}*` : "A vaga que eu preparei";
  const quase = varias ? "estão quase prontas" : "está quase pronta";
  const conferida = await registroDaVagaLida(r);
  if (!conferida.ok) {
    const naConversa = conferida.campos.every((c) => c === "regime" || c === "bairro" || c === "cidade");
    if (naConversa && conferida.campos.includes("regime") && !r.regime)
      return {
        texto: `${aVaga} ${quase}.\n\n${semLugar(r) ? PERGUNTA_DO_REGIME_E_LUGAR : PERGUNTA_DO_REGIME}`,
        botoes: botoesDoRegime(v.token),
      };
    if (!naConversa || !semLugar(r)) {
      const titulo = varias ? "Conferir as vagas" : "Conferir e publicar";
      return {
        texto: `${aVaga} ${quase}: falta acertar uma coisa que só dá para mudar no site${conferida.erros.length ? ` (${conferida.erros.join(" ")})` : ""}. Toque em *${titulo}*: ${varias ? "elas já vão preenchidas" : "ela já vai preenchida"}.`,
        botao: { titulo, caminho: caminhoDaVagaDoWhatsapp(v.token, varias) },
      };
    }
  }
  if (semLugar(r)) return { texto: `${aVaga} ${quase}.\n\n${perguntaDoLugar([r])}`, botoes: botoesDoLugar(v.token, v.n) };
  const fim = varias
    ? FIM_PUBLICAR_AQUI.replace("Posso publicar assim?", `Posso publicar ${v.n === 2 ? "as duas" : `as ${v.n}`} assim?`)
    : FIM_PUBLICAR_AQUI;
  return {
    texto: `${aVaga} ${varias ? "estão prontas" : "está pronta"}. ${fim}`,
    botoes: varias ? botoesDoLotePreparado(v.token, v.n) : botoesDaVagaPreparada(v.token),
  };
}

/** O começo da pergunta do lugar repetida (a resposta não era o lugar): repete uma vez só. */
export const COMBINADO_DO_LUGAR = "Combinado!";

/**
 * "Sim", "ok", "pode publicar" na pergunta do lugar: ainda falta o lugar, e a pergunta vem de novo, com a localização
 * de opção. `null`: nenhuma vaga esperando o lugar (ou a de fora, que a conversa já explicou).
 */
export async function perguntaDoLugarDeNovo(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
): Promise<{ texto: string; botoes: { id: string; titulo: string }[] } | null> {
  const antes = await vagasParaOLugar(banco, chave, conversa);
  if (!antes || antes.some((v) => v.rascunho.fora) || !antes.some((v) => semLugar(v.rascunho))) return null;
  return {
    texto: `${COMBINADO_DO_LUGAR} ${perguntaDoLugar(antes.map((v) => v.rascunho))} Se estiver no local, pode mandar a localização 📍.`,
    botoes: botoesDoLugar(antes[0].token, antes.length),
  };
}

/**
 * A localização mandada na pergunta do lugar (antes: "Por aqui eu não consigo publicar", com o publicar em branco): o
 * bairro e a cidade do ponto, pelo mapa, completam a vaga como a resposta escrita. Sem achar o bairro, pede escrito.
 * `null`: nenhuma vaga esperando o lugar.
 */
export async function lugarDoPontoRespondido(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  ponto: { lat: number; lng: number },
): Promise<{ texto: string; botoes?: { id: string; titulo: string }[]; botao?: { titulo: string; caminho: string } } | null> {
  const antes = await vagasParaOLugar(banco, chave, conversa);
  if (!antes || !antes.some((v) => semLugar(v.rascunho) || v.rascunho.fora)) return null;
  const achado = await enderecoDoPonto(ponto.lat, ponto.lng).catch(() => null);
  const e = achado?.ok ? achado.endereco : null;
  if (e?.bairro && e.cidade) {
    const r = await lugarRespondido(banco, chave, conversa, `${e.bairro}, ${e.cidade}`);
    if (r) return r;
  }
  return {
    texto:
      "Recebi a localização, mas não consegui ver o bairro desse ponto no mapa. Para publicar aqui mesmo, me diga o nome do bairro por escrito. Por exemplo: _Setor Bueno_.",
    botoes: botoesDoLugar(antes[0].token, antes.length),
  };
}

// --- Depois de publicar ------------------------------------------------------------------------------------------

/**
 * A vaga do WhatsApp foi publicada: "Sua vaga está no ar" (uma vez, se a empresa falou com o Publike nas últimas 23
 * horas) e, para quem ainda não recebe, a oferta dos candidatos pelo WhatsApp. Roda depois da resposta do publicar.
 */
/**
 * A conta criada no "Sim, publicar": como entrar depois (23/11/2026; Marcelo: "seria bom ela ter essa informação, logo
 * após publicar a vaga"). Sem código (25/11/2026, migração 20271002120000; a Super Box publicou e não entrou): o botão
 * dos avisos já entra, e o "entrar" na conversa manda o link a qualquer hora (a mensagem dela abre as 24 horas da
 * Meta, que o código pelo site precisa enquanto o modelo de autenticação não sai).
 */
export const CONTA_NOVA_PELO_WHATSAPP =
  "Criei sua conta no Publike com este WhatsApp: não precisa de e-mail nem de senha. Para ver os candidatos quando quiser, escreva *entrar* aqui que eu mando o link, e você entra com um toque.";

export async function confirmarVagaPublicada(
  token: string,
  /**
   * publicada aqui mesmo (migração 20270914120000): o "está no ar" sai sempre (é a resposta do botão), e a conta nova
   * ganha a explicação de como entrar
   */
  opcoes: { aqui?: boolean; contaNova?: boolean; lote?: string[]; convite?: boolean } = {},
) {
  const acesso = acessoFila();
  const cfg = configMeta();
  if (!acesso || !cfg) return;
  const { cliente: banco, chave } = acesso;
  const config = await configVagasWhatsapp(banco, chave);
  if (!config || (!config.confirmar && !opcoes.aqui)) return;
  const { data, error } = await banco.rpc("servidor_whatsapp_vaga_publicada", { p_chave: chave, p_token: token });
  if (error || !data) return;
  const v = data as unknown as {
    id: string;
    numero: string;
    conversa: string;
    anuncio_id: string;
    titulo: string;
    na_janela: boolean;
    situacao: string | null;
    restantes: number;
    ja_recebe: boolean;
    conta_id?: string | null;
    /** a conta sem e-mail de login confirmado (migração 20271012120000): o WhatsApp pede */
    sem_email?: boolean;
    convite?: boolean;
  };
  if (!v.na_janela || v.situacao === "equipe") return;
  // o convite pelo WhatsApp oficial (migração 20271012120000): publicou com um toque, e o resto também é automático
  if (opcoes.convite || v.convite) {
    await confirmarVagaDoConvite(banco, chave, cfg, v, Boolean(opcoes.contaNova));
    return;
  }
  const t = (k: ChaveTextoVagas, marcas?: Record<string, string | number>) => textoDasVagas(config.textos, k, marcas);
  const guardar = (texto: string, wamid: string | null) =>
    banco.rpc("servidor_whatsapp_conversa_saida", {
      p_chave: chave,
      p_conversa: v.conversa,
      p_texto: texto,
      p_wamid: wamid,
      p_perfil: "contratar",
    });
  // no lote publicado aqui, as que faltam ganham a mensagem delas (atendimento-whatsapp.ts)
  const restantes =
    v.restantes > 0 && !opcoes.lote
      ? `\n\n${v.restantes === 1 ? "Ainda falta 1 vaga" : `Ainda faltam ${v.restantes} vagas`} do seu anúncio: é só voltar ao link e publicar.`
      : "";
  const conta = opcoes.contaNova
    ? LOGIN_CELULAR
      ? `\n\n${CONTA_NOVA_PELO_WHATSAPP}`
      : "\n\nCriei sua conta no Publike com este WhatsApp: os candidatos ficam guardados nela."
    : "";
  // o lote publicado aqui (migração 20270916140000): um "estão no ar" só, com as vagas e o painel
  const lote = (opcoes.lote ?? []).length > 1 ? opcoes.lote! : null;
  const semApp = lote
    ? `Pronto! As ${lote.length} vagas estão no ar ✅\n${lote.map((x) => `• ${x}`).join("\n")}\n\nQuando alguém se candidatar, os currículos chegam no seu painel do Publike.${restantes}${conta}`
    : `${t("no_ar", { titulo: v.titulo })}${restantes}${conta}`;
  // o app no fim, se couber na mensagem com botão (até 1.024 letras)
  const comApp = `${semApp}\n\n${appParaQuemContrata(urlDosEmails() ?? SITE_URL)}`;
  const texto = comApp.length <= 1024 ? comApp : semApp;
  const url = lote
    ? comOrigem(`${urlDosEmails() ?? SITE_URL}/painel`, "whatsapp", "publicar-pelo-whatsapp")
    : comOrigem(`${urlDosEmails() ?? SITE_URL}/anuncio/${v.anuncio_id}`, "whatsapp", "publicar-pelo-whatsapp");
  const titulo = lote ? "Ver minhas vagas" : "Ver a vaga";
  const r = await enviarComLink(cfg, v.numero, texto, { titulo, url });
  if (!r.ok) {
    console.error("Publike: o \"está no ar\" do WhatsApp não saiu:", r.erro);
    return;
  }
  await guardar(`${texto}\n\n[Botão: ${titulo}]`, r.wamid);
  if (!config.oferecer_avisos || v.ja_recebe) return;
  // no lote, "destas vagas" (o texto do Admin pode não ter "desta vaga": aí fica como está)
  const oferta = lote ? t("oferta").replace(/\bdesta vaga\b/i, "destas vagas") : t("oferta");
  const o = await enviarComBotoes(cfg, v.numero, oferta, [
    { id: `a:receber:${v.id}`, titulo: "Sim, quero receber" },
    { id: "a:nao_receber", titulo: "Agora não" },
  ]);
  if (o.ok) await guardar(`${oferta}\n\n[Botões: Sim, quero receber · Agora não]`, o.wamid);
  else console.error("Publike: a oferta dos avisos pelo WhatsApp não saiu:", o.erro);
}

/** O app do Publike para Android no "está no ar" (src/lib/android.ts). */
export { appParaQuemContrata };

// --- O e-mail da conta que nasceu pelo WhatsApp (migração 20271012120000) --------------------------------------
// 26/11/2026, Marcelo: "acho importante pedir um e-mail da empresa assim que fizer o primeiro acesso" / "da maneira
// ideal, sim": pedido depois de a vaga ir ao ar (sem travar a publicação), sem obrigar; o e-mail escrito recebe o link
// de confirmar, e só confirmado entra no login (o aviso não vai para o e-mail digitado errado).

/** A marca do pedido: a resposta escrita seguinte com um e-mail é o e-mail da conta. */
export const MARCA_DO_EMAIL = "escrever seu e-mail aqui";
/** `peloWhatsapp`: os avisos já chegam por aqui (o "também" e o "tudo bem"). */
export const pedidoDoEmail = (peloWhatsapp = true) =>
  peloWhatsapp
    ? `Quer receber os candidatos também por e-mail? É só ${MARCA_DO_EMAIL} (por exemplo, contato@suaempresa.com.br). Se não quiser, tudo bem: os avisos continuam chegando por aqui.`
    : `Quer receber os candidatos por e-mail? É só ${MARCA_DO_EMAIL} (por exemplo, contato@suaempresa.com.br).`;

/**
 * O "está no ar" da vaga do convite: a conta criada, o link de entrar com um toque, os avisos dos candidatos já ligados
 * (o "Publicar a vaga" do convite dizia que os candidatos chegam por aqui; PARAR desliga) e o pedido do e-mail.
 */
async function confirmarVagaDoConvite(
  banco: ClienteBanco,
  chave: string,
  cfg: ConfigMeta,
  v: { id: string; numero: string; conversa: string; anuncio_id: string; titulo: string; ja_recebe: boolean; sem_email?: boolean },
  contaNova: boolean,
) {
  const guardar = (texto: string, wamid: string | null) =>
    banco.rpc("servidor_whatsapp_conversa_saida", {
      p_chave: chave,
      p_conversa: v.conversa,
      p_texto: texto,
      p_wamid: wamid,
      p_perfil: "contratar",
    });
  let avisos = v.ja_recebe;
  if (!avisos) {
    const { data, error } = await banco.rpc("servidor_whatsapp_aceite_pela_vaga", {
      p_chave: chave,
      p_conversa: v.conversa,
      p_vaga: v.id,
    });
    avisos = !error && Boolean((data as { ok?: boolean } | null)?.ok);
    if (!avisos) console.error("Publike: os avisos da vaga do convite não ligaram:", error?.message ?? "sem o aceite");
  }
  // o login pelo número: a conta nova já nasce com ele; a que já existia liga com o aceite e o número no cadastro. O
  // botão entra com um toque (o link de entrar, como o "entrar" na conversa)
  if (avisos && LOGIN_CELULAR && !contaNova)
    await banco.rpc("servidor_whatsapp_login_pela_vaga", { p_chave: chave, p_conversa: v.conversa, p_vaga: v.id });
  const destino = `/painel/anuncio/${v.anuncio_id}/quadro`;
  const entrar = LOGIN_CELULAR ? await caminhoDeEntrar(v.numero, destino).catch(() => null) : null;
  const login = Boolean(entrar);
  const site = urlDosEmails() ?? SITE_URL;
  const url = entrar
    ? `${site}${entrar}`
    : comOrigem(`${site}/anuncio/${v.anuncio_id}`, "whatsapp", "convite-pelo-whatsapp");
  const titulo = "Acompanhar no Publike";
  const texto = [
    `Pronto! A vaga de *${v.titulo}* está no ar no Publike ✅`,
    contaNova
      ? `Sua conta no Publike foi criada com este WhatsApp: não precisa de e-mail nem de senha. Toque em *${titulo}* para ver a vaga e os candidatos.${login ? " Depois, é só escrever *entrar* aqui que eu mando o link de novo." : ""}`
      : `A vaga entrou na sua conta do Publike. Toque em *${titulo}* para ver a vaga e os candidatos.`,
    avisos
      ? "Já deixei ligados os avisos: quando alguém se candidatar, eu aviso por aqui. Para parar, é só responder PARAR."
      : "Quando alguém se candidatar, os currículos chegam no seu painel do Publike.",
    appParaQuemContrata(site),
  ].join("\n\n");
  const r = await enviarComLink(cfg, v.numero, texto, { titulo, url });
  if (!r.ok) {
    console.error("Publike: o \"está no ar\" da vaga do convite não saiu:", r.erro);
    return;
  }
  await guardar(`${texto}\n\n[Botão: ${titulo}]`, r.wamid);
  if (!v.sem_email) return;
  const pedido = pedidoDoEmail(avisos);
  const e = await enviarTexto(cfg, v.numero, pedido);
  if (e.ok) await guardar(pedido, e.wamid);
  else console.error("Publike: o pedido do e-mail pelo WhatsApp não saiu:", e.erro);
}

/** Um e-mail dentro do que a pessoa escreveu ("meu email é ana@padaria.com"), em minúsculas; senão, null. */
export function emailEscrito(texto: string): string | null {
  const achados = texto.match(/[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}/gi) ?? [];
  return achados.length === 1 && texto.trim().length <= 160 ? achados[0].toLowerCase() : null;
}

/** Os botões da confirmação do e-mail com o domínio digitado errado ("gamil.com"). */
export const botoesDoEmailCorrigido = (certo: string, escrito: string) => [
  { id: `a:email:${certo}`.slice(0, 256), titulo: "Sim, é esse" },
  { id: `a:email:${escrito}`.slice(0, 256), titulo: "Não, está certo" },
];
export const PAYLOAD_EMAIL = /^a:email:(.{3,200})$/;

/** O e-mail escrito na conversa: o link de confirmar vai para ele (servidor_whatsapp_email_da_conta). */
export async function registrarEmailDaConta(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  email: string,
  /** quem procura trabalho (o lembrete do currículo pede o e-mail, migração 20280205120000): o texto fala das vagas */
  procura = false,
) {
  const avisos = procura ? "as vagas que combinam com você" : "os avisos dos candidatos";
  const exemplo = procura ? "maria@gmail.com" : "contato@suaempresa.com.br";
  const { data, error } = await banco.rpc("servidor_whatsapp_email_da_conta", {
    p_chave: chave,
    p_conversa: conversa,
    p_email: email,
  });
  if (error) {
    console.error("Publike: o e-mail da conta pelo WhatsApp não foi guardado:", error.message);
    return "Não consegui guardar o e-mail agora. Dá para pôr no Publike, em Meu perfil › E-mail de login.";
  }
  const r = (data ?? {}) as { situacao?: string; email?: string };
  const em = `*${r.email ?? email}*`;
  switch (r.situacao) {
    case "mandado":
      return `Mandei um link para ${em}. Abra o e-mail e toque em *Confirmar e-mail*: a partir daí, ${avisos} chegam também por lá. Se não chegar em alguns minutos, olhe o spam ou a pasta Promoções.`;
    case "ja_tem":
      return `Sua conta já tem o e-mail ${em}: ${avisos} já chegam por lá. Para trocar, é em Meu perfil › E-mail de login.`;
    case "de_outra":
      return `O e-mail ${em} já é de outra conta no Publike. Se é seu, entre com ele no site. Se preferir, é só ${MARCA_DO_EMAIL} com outro e-mail.`;
    case "limite":
      return "Já mandei alguns links hoje. Confira a caixa de entrada (e o spam) ou tente de novo amanhã.";
    case "sem_conta":
      return procura
        ? "Ainda não achei uma conta do Publike com este WhatsApp. Quando você fizer o seu currículo, eu crio a conta e você coloca o e-mail nela."
        : "Ainda não achei uma conta do Publike com este WhatsApp. Quando você publicar uma vaga por aqui, eu crio a conta e guardo o e-mail.";
    default:
      return `Esse e-mail não parece certo. Pode ${MARCA_DO_EMAIL} de novo? Por exemplo, ${exemplo}.`;
  }
}

/**
 * O toque na oferta: "Sim, quero receber" vira o aceite dos avisos (com o número da conversa); "Agora não" só responde.
 * `null`: não é um desses botões.
 */
export async function respostaDaOferta(
  banco: ClienteBanco,
  chave: string,
  conversa: string,
  payload: string | null,
): Promise<string | null> {
  // a conta sem e-mail (migração 20271012120000): o pedido do e-mail vai junto da resposta
  const semEmail = async () => {
    const { data, error } = await banco.rpc("servidor_whatsapp_conta_sem_email", { p_chave: chave, p_conversa: conversa });
    return !error && data === true;
  };
  const comEmail = async (texto: string) => ((await semEmail()) ? `${texto}\n\n${pedidoDoEmail()}` : texto);
  if (payload === "a:nao_receber")
    return (await semEmail())
      ? `Tudo bem! Os candidatos ficam no painel do Publike.\n\n${pedidoDoEmail(false)}`
      : "Tudo bem! Os candidatos ficam no painel do Publike, e o e-mail avisa quando chega alguém.";
  const m = /^a:receber:([0-9a-f-]{36})$/.exec(payload ?? "");
  if (!m) return null;
  const { data, error } = await banco.rpc("servidor_whatsapp_aceite_pela_vaga", {
    p_chave: chave,
    p_conversa: conversa,
    p_vaga: m[1],
  });
  if (error || !(data as { ok?: boolean } | null)?.ok)
    return "Não consegui ligar os avisos por aqui agora. Dá para ligar no Publike, em Preferências › WhatsApp.";
  const combinado =
    "Combinado! Quando alguém se candidatar às suas vagas, eu aviso por aqui. Para parar, é só responder PARAR.";
  // com o entrar pelo WhatsApp ligado: o mesmo número no cadastro da conta liga o login (migração 20270818120000;
  // as duas pontas dizem a mesma coisa). Sem a migração, ou sem ligar, só o combinado.
  if (!LOGIN_CELULAR) return comEmail(combinado);
  const { data: login, error: erroLogin } = await banco.rpc("servidor_whatsapp_login_pela_vaga", {
    p_chave: chave,
    p_conversa: conversa,
    p_vaga: m[1],
  });
  return comEmail(
    !erroLogin && (login as { ligou?: boolean } | null)?.ligou
      ? `${combinado}\n\nE este WhatsApp ficou vinculado à sua conta: da próxima vez, é só escrever *entrar* aqui que eu mando o link, e você entra no Publike com um toque, sem e-mail. Para desvincular, é em Meu perfil.`
      : combinado,
  );
}

// --- A vaga que quem procura trabalho mandou (migração 20271011120000) ----------------------------------------------

/** "um anúncio de vaga", "um print de vaga de emprego": o que a leitura do currículo disse que o arquivo é. */
export const eAnuncioDeVaga = (oQueE: string | null | undefined) =>
  /\b(vaga|vagas|emprego|contrata|contratando|recrutamento|oportunidade de trabalho)\b/i.test(oQueE ?? "");

export type VagaIndicada = "novo" | "juntou" | "ja_no_publike" | "sem_nome" | "limite";

/** O agradecimento a quem mandou a vaga (sem pedir nada: 26/11/2026, Marcelo, "pedir foto de vaga pode soar mal"). */
export function respostaDaVagaIndicada(situacao: VagaIndicada, vaga: string | null, empresa: string | null, nome: string | null) {
  const oi = nome ? `Obrigado, ${nome}!` : "Obrigado!";
  const qual = vaga ? `a vaga de *${vaga}*${empresa ? ` da *${empresa}*` : ""}` : "essa vaga";
  if (situacao === "ja_no_publike")
    return `${oi} 🙌 Vi ${qual}. Essa empresa já usa o Publike: vou lembrar a equipe dela de publicar essa vaga por aqui também.`;
  if (situacao === "limite") return `${oi} 🙌 Já anotei as vagas que você mandou hoje. Amanhã eu olho as próximas.`;
  if (situacao === "sem_nome")
    return `${oi} 🙌 Vi que é um anúncio de vaga, mas não consegui ler o nome da empresa. Quando ela publicar no Publike, a vaga aparece aqui para você e para quem mora perto.`;
  return `${oi} 🙌 Vi ${qual}. Vou convidar a empresa para publicar no Publike, de graça. Se ela publicar, a vaga aparece aqui para você e para quem mora perto.`;
}

/**
 * A foto (ou o PDF) de um anúncio de vaga que quem procura trabalho mandou, e que a leitura do currículo disse que não é
 * currículo: lê a vaga e a empresa e guarda como convite (servidor_vaga_indicada), para a equipe convidar a empresa.
 * `true`: respondeu; `false`: não deu (a resposta de antes, "não é currículo", segue).
 */
export async function indicarVagaPeloWhatsapp(p: {
  cfg: ConfigMeta;
  banco: ClienteBanco;
  chave: string;
  conversa: string;
  numero: string;
  wamid: string;
  nome: string | null;
  saida: Saida;
  ola?: string;
}): Promise<boolean> {
  if (!iaConfigurada()) return false;
  const { data: daVez, error } = await p.banco.rpc("servidor_whatsapp_midias_da_vez", {
    p_chave: p.chave,
    p_conversa: p.conversa,
  });
  if (error) return false;
  const midias = (((daVez ?? {}) as unknown as { midias?: Midia[] }).midias ?? []).slice(0, MAX_FOTOS + MAX_PDFS);
  if (!midias.length) return false;
  const imagens: string[] = [];
  const pdfs: string[] = [];
  for (const m of midias) {
    const r = await baixarFotoOuPdf(p.cfg, m.midia);
    if (!r.ok) continue;
    if (m.tipo === "pdf" || r.mime === "application/pdf") {
      if (r.bytes.length <= 6 * 1024 * 1024 && pdfs.length < MAX_PDFS)
        pdfs.push(`data:application/pdf;base64,${r.bytes.toString("base64")}`);
      continue;
    }
    if (imagens.length >= MAX_FOTOS) continue;
    const foto = await fotoParaLer(r.bytes, r.mime || m.mime || "");
    if (foto) imagens.push(foto);
  }
  if (!imagens.length && !pdfs.length) return false;
  const legendas = midias.map((m) => m.legenda).filter((l): l is string => Boolean(l?.trim()));
  let lida: LeituraDeVagas;
  const inicio = Date.now();
  try {
    await marcarLidaDigitando(p.cfg, p.wamid).catch(() => undefined);
    lida = await lerVagas({ imagens, pdfs, texto: legendas.join("\n") || null }, await modeloDaLeitura(), {
      tempoLimite: TEMPO_DA_IA,
    });
  } catch (e) {
    console.error("Publike: a vaga indicada não foi lida:", e instanceof Error ? e.message : e);
    return false;
  }
  if (lida.tipo !== "vaga" || !lida.vagas.length) return false;
  const vagas = lida.vagas.slice(0, 10);
  const { data, error: erroIndicar } = await p.banco.rpc("servidor_vaga_indicada", {
    p_chave: p.chave,
    p_conversa: p.conversa,
    p_empresa: lida.empresa as unknown as Json,
    p_vagas: vagas as unknown as Json,
  });
  if (erroIndicar) {
    console.error("Publike: a vaga indicada não ficou guardada:", erroIndicar.message);
    return false;
  }
  const situacao = ((data ?? {}) as { situacao?: VagaIndicada }).situacao ?? "novo";
  // para o Admin › Publicar pelo WhatsApp: a leitura conta como indicação
  await p.banco
    .rpc("servidor_whatsapp_leitura", {
      p_chave: p.chave,
      p_conversa: p.conversa,
      p_numero: p.numero,
      p_fonte: pdfs.length ? "pdf" : "foto",
      p_resultado: "indicacao",
      p_empresa: lida.empresa.nome?.slice(0, 120) || null,
      p_motivo: situacao,
      p_ms: Date.now() - inicio,
      p_vagas: [] as unknown as Json,
      p_midias: midias.map((m) => m.wamid),
    })
    .then(
      () => undefined,
      () => undefined,
    );
  const titulo = (vagas[0].titulo ?? "").trim() || null;
  const empresa = lida.empresa.nome?.trim() || null;
  await p.saida(`${p.ola ?? ""}${respostaDaVagaIndicada(situacao, titulo, empresa, p.nome)}`, { perfil: "trabalho" });
  return true;
}
