// O atendimento pelo WhatsApp (src/lib/servidor/atendimento-whatsapp.ts, claude/plano-whatsapp-atendimento.md), sem
// banco, sem a Meta e sem a IA: o `fetch` é trocado por respostas prontas e o banco é um objeto. Confere as respostas
// prontas, a espera das mensagens seguidas, os botões, as vagas, o áudio, a localização, a equipe e o pedido que vai
// para a IA. Roda com `npx tsx scripts/testar-atendimento-whatsapp.ts` (sai com erro se algo mudou).

/* eslint-disable @typescript-eslint/no-explicit-any */

import { createRequire } from "node:module";

// fora do Next, o pacote "server-only" dá erro de propósito: aqui ele vira um módulo vazio, antes de importar o
// atendimento (que é "server-only")
const exigir = createRequire(__filename);
const servidorSo = exigir.resolve("server-only");
exigir.cache[servidorSo] = { id: servidorSo, filename: servidorSo, loaded: true, exports: {} } as any;

process.env.NEXT_PUBLIC_SUPABASE_URL = "http://supabase.falso";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
process.env.OPENAI_API_KEY = "sk-falsa";
process.env.ANTHROPIC_API_KEY = "sk-ant-falsa";
process.env.NEXT_PUBLIC_SITE_URL = "https://publike.org";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}

// --- O mundo de mentira -------------------------------------------------------------------------------------------

let enviados: any[] = [];
let pedidosIA: any[] = [];
let pedidosClaude: any[] = [];
let buscas: any[] = [];
let transcricoes = 0;
let respostaIA: any = {};
let falharInterativo = false;
let falharArquivo = false;
let falaTranscrita = "Oi, tudo bem? Queria saber como funciona";
let modeloEscolhido = "gpt-6-luna";
let astronauta = false;
let semCarteiraNoAr = false;
// sem vaga nenhuma no ar (para o "não achei"); e as mais novas, sem lugar
let semVagaNenhuma = false;
let recentes = false;
// as mais novas, muitas (17/12/2026, a Emy): as 10 primeiras já foram; o "Outras" traz as seguintes
let recentesVarias = false;
const vagaCozinheira = {
  id: "11111111-1111-1111-1111-111111111111",
  titulo: "Cozinheira",
  bairro: "Setor Bueno",
  cidade: "Goiânia",
  pagamento_valor: 2200,
  pagamento_unidade: "mes",
  tipo: "vaga",
};

const json = (x: unknown, status = 200) =>
  new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });

let semAprendiz = true;
let cvLigado = false;
let cvTemUltimo = false;
let cvGuardadas: any[] | null = null;
let cvPerguntasPedidas: any[] = [];
let cvGuardados: any[] = [];
let procuras: any[] = [];
let preenchidasNoAr: string[] = [];
// quem não responde (15/12/2026): as contas das vagas de atendente e as que as pessoas dizem que não respondem
let autoresDasAtendentes = false;
let naoRespondem = new Set<string>();
// as perguntas respondidas na comunidade (14/12/2026, migração 20280114120000)
let comunidadeNoAr: any[] = [];
// o PDF que a pessoa mandou (25/11/2026: a Arlete): o tamanho que a Meta diz e os primeiros bytes do arquivo
let pdfTamanho = 120_000;
let pdfComeco = "%PDF-1.7\n";
globalThis.fetch = (async (url: any, init: any) => {
  const u = String(url);
  const corpo = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (u.includes("graph.facebook.com") && u.includes("/messages")) {
    enviados.push(corpo);
    if (falharInterativo && corpo.type === "interactive")
      return json({ error: { message: "interativo recusado", code: 131009 } }, 400);
    return json({ messages: [{ id: "wamid.saida" }] });
  }
  // o áudio: a Meta dá o endereço pelo id, e o arquivo vem desse endereço
  if (u.includes("graph.facebook.com") && u.includes("midia-1"))
    return falharArquivo
      ? json({ error: { message: "não achou", code: 100 } }, 404)
      : json({ url: "https://lookaside.fbsbx.com/arquivo-1", mime_type: "audio/ogg; codecs=opus", file_size: 9000 });
  if (u.includes("graph.facebook.com") && u.includes("midia-pdf"))
    return json({ url: "https://lookaside.fbsbx.com/pdf-1", mime_type: "application/pdf", file_size: pdfTamanho });
  // a foto do anúncio da vaga preparada (a correção lê de novo); a velha a Meta não guarda mais
  if (u.includes("graph.facebook.com") && u.includes("midia-foto"))
    return json({ url: "https://lookaside.fbsbx.com/foto-1", mime_type: "image/jpeg", file_size: 9000 });
  if (u.includes("graph.facebook.com") && u.includes("midia-velha"))
    return json({ error: { message: "não achou", code: 100 } }, 404);
  if (u.includes("lookaside.fbsbx.com/pdf-1"))
    return new Response(new Blob([Buffer.concat([Buffer.from(pdfComeco), Buffer.alloc(4000)])], { type: "application/pdf" }));
  if (u.includes("lookaside.fbsbx.com")) return new Response(new Blob([new Uint8Array(9000)], { type: "audio/ogg" }));
  if (u.includes("/audio/transcriptions")) {
    transcricoes++;
    return json({ text: falaTranscrita, usage: { input_tokens: 10, output_tokens: 10 } });
  }
  if (u.includes("/responses")) {
    pedidosIA.push(corpo);
    return json({
      status: "completed",
      output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(respostaIA) }] }],
      usage: { input_tokens: 1, output_tokens: 1 },
    });
  }
  if (u.includes("anthropic.com")) {
    pedidosClaude.push(corpo);
    return json({
      content: [{ type: "text", text: JSON.stringify(respostaIA) }],
      stop_reason: "end_turn",
      usage: { input_tokens: 100, output_tokens: 10, cache_read_input_tokens: 20000 },
    });
  }
  // as vagas no ar marcadas como preenchidas (14/12/2026): ficam fora das listas
  if (u.includes("/rest/v1/anuncios") && u.includes("preenchida_em=not.is.null"))
    return json(preenchidasNoAr.map((id) => ({ id })));
  // o link curto da vaga do aviso de vaga nova (o "sim" escrito depois dele): o id que começa com o código
  if (u.includes("/rest/v1/anuncios") && u.includes("select=id&") && u.includes("id=gte.")) {
    const codigo = /id=gte\.([0-9a-f]{8})-/.exec(u)?.[1];
    return json(codigo ? [{ id: `${codigo}-1111-4111-8111-111111111111` }] : []);
  }
  // o mapa (OpenStreetMap): o bairro do ponto da localização mandada na pergunta do lugar (01/12/2026)
  if (u.includes("/reverse?"))
    return json({ address: { suburb: "Setor Campinas", city: "Goiânia", postcode: "74515-030", road: "Avenida Anhanguera" } });
  if (u.includes("/rpc/config_publica"))
    return json([{ ia_melhorar_texto: true, ia_modelo: modeloEscolhido, ia_modelos: {}, ia_apelido: null }]);
  if (u.includes("/rpc/ia_reserva")) return json(false);
  // o contato direto (todas automáticas) e as pessoas dizendo que a empresa não respondeu: 1 sim em 10
  if (u.includes("/rpc/resposta_de_quem_publica"))
    return json(
      ((corpo?.p_autores ?? []) as string[])
        .filter((id) => naoRespondem.has(id))
        .map((id) => ({ autor_id: id, taxa: 1, horas: 0, automaticas: 1, diretas: 1, parado: false, te_taxa: 0.1 })),
    );
  if (u.includes("/rpc/buscar_anuncios")) {
    buscas.push(corpo);
    if (semVagaNenhuma) return json([]);
    if (recentes && !corpo.p_texto && corpo.p_ordem === "recentes") return json([vagaCozinheira]);
    if (recentesVarias && !corpo.p_texto && corpo.p_ordem === "recentes")
      return json(
        [...Array.from({ length: 10 }, (_, i) => `Vaga ${i + 1}`), "Atendente de caixa", "Churrasqueiro"].map(
          (titulo, i) => ({
            ...vagaCozinheira,
            id: (i + 1).toString(16).repeat(8) + vagaCozinheira.id.slice(8),
            titulo,
          }),
        ),
      );
    // os programas vão pelo regime (21/11/2026): estágio tem, jovem aprendiz não
    if (corpo.p_regime === "estagio")
      return json([{ ...vagaCozinheira, id: "e".repeat(8) + vagaCozinheira.id.slice(8), titulo: "Estágio em Direito", regime: "estagio" }]);
    if (corpo.p_regime === "aprendiz" || corpo.p_regime === "trainee") return json(semAprendiz ? [] : [{ ...vagaCozinheira, id: "f".repeat(8) + vagaCozinheira.id.slice(8), titulo: "Auxiliar administrativo", regime: "aprendiz" }]);
    const t = corpo.p_texto ?? "";
    const vaga = (id: string, titulo: string, x: Record<string, unknown> = {}) => ({ ...vagaCozinheira, id: id.repeat(36).slice(0, 36), titulo, ...x });
    if (t === "motorista") return json([vaga("2", "Motorista entregador")]);
    // TI (04/12/2026): a vaga de suporte técnico do currículo salvo
    if (t === "suporte técnico") return json([vaga("5e", "Suporte técnico em automação comercial")]);
    // atendimento ao público não está em título nenhum; atendente está
    if (t === "atendente")
      return json([
        vaga("7", "Atendente de loja", autoresDasAtendentes ? { autor_id: "loja" } : {}),
        vaga("e", "Atendente de balcão", autoresDasAtendentes ? { autor_id: "balcao" } : {}),
      ]);
    // garçom de freela: um anúncio de quem procura (fica fora) e uma vaga de verdade
    if (t === "garçom" && corpo.p_regime === "freelance")
      return json([vaga("5", "Sou garçom freelancer, responsável e pontual", { regime: "freelance" }), vaga("6", "Garçom para eventos", { regime: "freelance" })]);
    // três funções, com títulos longos: não cabem todas numa mensagem (21/11/2026)
    const longo = " com cesta natalina, produtividade, cooperativa de crédito, premiação anual, plano de saúde, odontológico, vale-alimentação e transporte".repeat(2);
    if (t === "operador de caixa") return json([vaga("c", `Operador de caixa${longo}`)]);
    if (t === "repositor") return json([vaga("d", `Repositor${longo}`)]);
    if (t === "auxiliar de padaria") return json([vaga("b", `Auxiliar de padaria${longo}`)]);
    // o mesmo trabalho com outro nome: assistente administrativo não tem, auxiliar administrativo tem
    if (t === "auxiliar administrativo") return json([vaga("8", "Auxiliar Administrativo")]);
    // serviços gerais só com carteira (o banco filtra o regime)
    if (t === "auxiliar de serviços gerais")
      return json(corpo.p_regime && corpo.p_regime !== "clt" ? [] : [vaga("9", "Auxiliar de Serviços Gerais", { regime: "clt" })]);
    // a mesma área: faxineira não tem; limpeza tem
    if (t === "limpeza") return json([vaga("a", "Auxiliar de limpeza")]);
    // a busca de texto também acha na descrição: o título de outra função não pode entrar
    if (t === "porteiro") return json([vaga("4", "Auxiliar de escritório"), vaga("3", "Porteiro noturno")]);
    // a área de um cargo de liderança: só o título de liderança entra
    if (t === "logística") return json([vaga("6", "Auxiliar de logística"), vaga("7", "Coordenador de Logística")]);
    // auxiliar de cozinha só longe (nas cidades em volta)
    if (t === "auxiliar de cozinha")
      return json(corpo.p_raio_km === 100 ? [vaga("5", "Auxiliar de cozinha", { cidade: "Trindade", bairro: "Centro", distancia_km: 24 })] : []);
    // diarista: uma vaga (de diária); e as de diária de outras funções, perto (22/11/2026: "Não tem diária?")
    if (t === "diarista" && corpo.p_regime === "diaria") return json([vaga("dd1", "Diarista", { regime: "diaria" })]);
    if (!t && corpo.p_regime === "diaria" && corpo.p_por_distancia) return json([vaga("0a", "Ajudante de obra", { regime: "diaria" })]);
    // sem carteira (10/12/2026): perto, uma vaga CLT e uma de autônomo
    if (!t && !corpo.p_regime && corpo.p_por_distancia && semCarteiraNoAr) return json([vaga("0c", "Auxiliar de cozinha CLT", { regime: "clt" }), vaga("0b", "Pintor autônomo", { regime: "autonomo" })]);
    if (/cozinh/.test(t) || (!t && corpo.p_por_distancia && corpo.p_raio_km !== 100)) return json([vagaCozinheira]);
    // as mais perto de qualquer função, só para quem disse uma função que não existe aqui
    if (!t && astronauta) return json([vagaCozinheira]);
    return json([]);
  }
  return json(null);
}) as typeof fetch;

async function main() {
  const a = await import("../src/lib/servidor/atendimento-whatsapp");
  const wo = await import("../src/lib/whatsapp-oficial");

  // --- Ler a mensagem -------------------------------------------------------------------------------------------
  conferir(a.soCumprimento("Oi"), "Oi é cumprimento");
  conferir(a.soCumprimento("Boa tarde, tudo bem?"), "Boa tarde, tudo bem? é cumprimento");
  conferir(a.soCumprimento("Oi, beleza?"), "Oi, beleza? é cumprimento");
  conferir(!a.soCumprimento("beleza"), "beleza sozinho não é cumprimento");
  conferir(a.soConfirmacao("ok"), "ok é confirmação");
  conferir(a.soConfirmacao("Beleza, vou dar uma olhada"), "vou dar uma olhada é confirmação");
  conferir(!a.soConfirmacao("valeu"), "valeu é agradecimento, não confirmação");
  conferir(!a.soConfirmacao("sim"), "sim responde uma pergunta: não é confirmação");
  conferir(a.soAgradecimento("Muito obrigada pela ajuda!"), "obrigada pela ajuda é agradecimento");
  conferir(!a.soAgradecimento("obrigado, mas tem vaga de motorista?"), "obrigado com pergunta não é só agradecimento");
  conferir(a.pedidoGeral("Olá! Posso ter mais informações sobre isso?"), "o texto do anúncio é pedido geral");
  conferir(!a.pedidoGeral("tenho interesse na vaga de motorista"), "a vaga de motorista não é pedido geral");
  conferir(a.codigoDaMeta("79680 é seu código do Instagram. Não compartilhe."), "o código da Meta");
  conferir(a.primeiroNome("~Raphael") === "Raphael", "~Raphael vira Raphael");
  conferir(a.primeiroNome("Loja do Zé") === null, "Loja do Zé não é nome de gente");
  // o nome dito, depois de "Me conta seu nome" (20/12/2026)
  conferir(a.nomeDito("sou a Maria, cozinheira, e moro no Jardim América") === "Maria", "“sou a Maria, cozinheira” dá Maria");
  conferir(a.nomeDito("Meu nome é joana e sou diarista") === "Joana", "“meu nome é joana” dá Joana");
  conferir(a.nomeDito("Carlos") === "Carlos", "só “Carlos” dá Carlos");
  conferir(a.nomeDito("cozinheira") === null, "“cozinheira” não é nome");
  conferir(a.nomeDito("sou cozinheira e moro no Setor Bueno") === null, "“sou cozinheira” não dá nome");
  conferir(a.nomeDito("Vendedor, Vila Nova") === null, "“Vendedor, Vila Nova” não dá nome");
  conferir(
    a.comPedidoDoNome("Oi! *Me conta o que você faz e o bairro onde mora.*", null).includes(a.PEDIR_O_NOME) &&
      a.comPedidoDoNome("Oi! *Me conta o que você faz e o bairro onde mora.*", "Ana").includes("o que você faz e"),
    "sem nome, a pergunta pede o nome; com nome, não",
  );
  conferir(a.BOAS_VINDAS_DO_ANUNCIO === "Oi! 👋 Aqui é o Publike.", "o anúncio se apresenta como o Publike");
  const bueno = a.lugarDaBusca("", "Setor Bueno");
  conferir(bueno?.cidade === "Goiânia" && bueno.regiao === "Sul", "Setor Bueno fica na Região Sul de Goiânia", bueno);
  conferir(a.lugarDaBusca("Anápolis", "Jundiaí")?.cidade === "Anápolis", "a cidade dita vale");
  conferir(a.lugarDaBusca("", "") === null, "sem cidade nem bairro, sem lugar");

  // quando a equipe responde (o horário de Brasília é UTC-3)
  const em = (iso: string) => a.quandoAEquipeResponde(new Date(iso));
  conferir(em("2026-11-18T17:00:00Z") === "em breve", "quarta, 14h: em breve");
  conferir(em("2026-11-18T10:00:00Z") === "hoje de manhã", "quarta, 7h: hoje de manhã");
  conferir(em("2026-11-18T23:00:00Z") === "amanhã de manhã", "quarta, 20h: amanhã de manhã");
  conferir(em("2026-11-20T22:00:00Z") === "na segunda de manhã", "sexta, 19h: na segunda de manhã");
  conferir(em("2026-11-21T13:00:00Z") === "na segunda de manhã", "sábado, 10h: na segunda de manhã");
  conferir(em("2026-11-23T09:00:00Z") === "hoje de manhã", "segunda, 6h: hoje de manhã");

  // --- A conversa -------------------------------------------------------------------------------------------------
  let saidas: any[] = [];
  let vagasJaEnviadas = 0;
  let teto: any = { teto: 5000, enviadas: 10, economico: false, respondida_hoje: false };
  let entrada: any = {};
  let ultima: any = null; // null: a mesma mensagem e a conversa da entrada
  // a conferência de novo, logo antes de mandar as vagas (14/12/2026): a mensagem que chegou durante a busca
  let ultimaDepois: any = null;
  let chamadasDaUltima = 0;
  let entradas: any[] = [];
  let wamidAtual = "w1";
  // publicar aqui mesmo (migração 20270914120000)
  let paraPublicar: any = { ligado: false };
  // a vaga do convite com mais de 24 horas: sem o token, o banco não acha (01/12/2026)
  let semTokenAchaNada = false;
  // a outra vaga da conversa que ficou esperando (21/12/2026, a Toma Pizza): o que a busca sem token acha
  let pendenteSemToken: any = null;
  let respostasDoAviso: any[] = [];
  let avisoParadas: string[] = [];
  let publicados: any[] = [];
  let restantesDoLote = 0;
  let tokensDoLoteMock: string[] = [];
  let pedidosDoLote: any[] = [];
  let aceites: any[] = [];
  let aceite: any = { data: { ok: true, contas: [] }, error: null };
  // o lugar perguntado na conversa (migração 20270916150000): as vagas do último anúncio, sem publicar
  let vagasDoLugar: { token: string; rascunho: any }[] = [];
  let lugarLigado: any = true;
  let pedidosDoLugar: any[] = [];
  // candidatar-se pelo WhatsApp (migração 20270927120000)
  let candidatarLigadoMock = false;
  let vagaPedeCurriculo = false;
  let paraCandidatar: any = null;
  let candidaturaDaVez: any = null;
  let resultadoCandidatar: any = { ok: true, status: "pendente", titulo: "Cozinheira", anuncio_id: "x", tem_curriculo: true };
  let candidaturas: any[] = [];
  let respondidas: any[] = [];
  let canceladas = 0;
  // o Publicar pelo WhatsApp e a vaga preparada para corrigir (migração 20280117120000)
  let vagasConfig: any = { ligado: false };
  let paraCorrigir: any = null;
  // o arquivo da vez e as leituras (o currículo pelo arquivo; migração 20270806120000)
  let midiasDaVez: any[] = [];
  let leiturasHoje = 0;
  let leituras: any[] = [];
  // o aceite da IA (migração 20271001120000)
  let aceitaMock = false;
  let aceitesDaIA: any[] = [];
  let tirados = 0;
  let dispensados = 0;
  // o aviso de vaga nova (migração 20271005120000): as vagas que já foram (do banco), a promessa e a busca guardada
  let jaForamNoBanco: string[] = [];
  let avisoLigadoMock = false;
  let guardadas: any[] = [];
  let pedidosDoAviso: any[] = [];
  // o tipo de contratação na conversa (migração 20270926120000)
  let regimes: any[] = [];
  let regimeN = 1;
  // o currículo encaminhado por quem contrata (migração 20271018120000)
  let conviteDeFora: any = null;
  let conviteDoCodigo: any = null;
  // a vaga vista no Instagram: "Quero assumir a vaga <código>" (migração 20280130120000)
  let vagaVistaPedido: any = null;
  const pedidosDeAssumir: any[] = [];
  let pedidosDeFora: any[] = [];
  // a vaga da candidatura que acabou de sair (migração 20271026120000)
  let vagaDaCandidatura: any = null;
  // a vaga recusada por falta do CPF (migração 20271029120000)
  let semCpf = false;
  // a equipe na conversa e a denúncia (migração 20271102120000)
  let esperaMock: any = null;
  let esperaErro = false;
  let voltas: any[] = [];
  let voltou = true;
  let denuncias: any[] = [];
  let denunciaErro = false;
  const base = (x: any) => ({
    chave: "557799255259",
    nova: false,
    nome: "~Raphael",
    perfil: null,
    situacao: "robo",
    pediu_equipe: false,
    respostas_hoje: 0,
    limite: 30,
    ligado: true,
    origem: null,
    conta: null,
    historico: [],
    ...x,
  });
  let daEquipe: { id: number; texto: string }[] = [];
  const entregues: any[] = [];
  // a leitura das tabelas: só o "pede currículo" da vaga (candidatar-pelo-whatsapp.ts)
  const consulta: any = {
    select: () => consulta,
    eq: () => consulta,
    in: () => consulta,
    maybeSingle: async () => ({ data: { pede_curriculo: vagaPedeCurriculo }, error: null }),
    then: (ok: (r: unknown) => unknown) => ok({ data: [], error: null }),
  };
  const banco: any = {
    from: () => consulta,
    rpc: async (nome: string, args: any) => {
      if (nome === "servidor_whatsapp_espera_da_equipe")
        return esperaErro ? { data: null, error: { code: "PGRST202", message: "sem a função" } } : { data: esperaMock, error: null };
      if (nome === "servidor_whatsapp_voltar_ao_automatico") {
        voltas.push(args);
        return { data: voltou, error: null };
      }
      if (nome === "servidor_whatsapp_denuncia") {
        denuncias.push(args);
        return denunciaErro
          ? { data: null, error: { code: "PGRST202", message: "sem a função" } }
          : { data: { ok: true, id: denuncias.length, nova: denuncias.length === 1 }, error: null };
      }
      if (nome === "servidor_whatsapp_conversa_entrada") {
        entradas.push(args);
        return { data: entrada, error: null };
      }
      if (nome === "servidor_whatsapp_conversa_ultima" && ultimaDepois && ++chamadasDaUltima > 1)
        return { data: ultimaDepois, error: null };
      if (nome === "servidor_whatsapp_conversa_ultima")
        return {
          data: ultima ?? {
            wamid: wamidAtual,
            situacao: entrada.situacao,
            perfil: entrada.perfil,
            historico: entrada.historico,
          },
          error: null,
        };
      // o Publicar pelo WhatsApp (migração 20270806120000) fica desligado nesta bateria (menos na correção da vaga
      // preparada): não é uma saída
      if (nome === "servidor_whatsapp_vagas_config") return { data: vagasConfig, error: null };
      // os botões do aviso de vaga nova (migração 20280209150000)
      if (nome === "servidor_aviso_de_vaga_resposta") {
        respostasDoAviso.push(args);
        return { data: { ok: true, titulo: "Cozinheira", funcoes: ["cozinheira"], paradas: avisoParadas }, error: null };
      }
      // a correção da vaga preparada (migração 20280117120000)
      if (nome === "servidor_whatsapp_vagas_para_corrigir") return { data: paraCorrigir, error: null };
      if (nome === "servidor_whatsapp_vaga_para_publicar" && !args.p_token && pendenteSemToken)
        return { data: pendenteSemToken, error: null };
      if (nome === "servidor_whatsapp_vaga_para_publicar")
        return { data: semTokenAchaNada && !args.p_token && paraPublicar?.ligado ? { ligado: true, achou: false } : paraPublicar, error: null };
      if (nome === "servidor_whatsapp_lugar_das_vagas") {
        pedidosDoLugar.push(args);
        if (lugarLigado === "sem") return { data: null, error: { code: "PGRST202", message: "sem a função" } };
        if (!lugarLigado) return { data: { ligado: false, ok: false }, error: null };
        if (!vagasDoLugar.length) return { data: { ligado: true, ok: false }, error: null };
        const b = (args.p_bairro ?? "").trim();
        const c = (args.p_cidade ?? "").trim();
        // o lugar de fora e a troca (migração 20270926120000)
        if (args.p_fora) vagasDoLugar = vagasDoLugar.map((v) => ({ ...v, rascunho: { ...v.rascunho, fora: args.p_fora } }));
        else if (args.p_trocar && (b || c))
          vagasDoLugar = vagasDoLugar.map((v) => {
            const { fora: _fora, ...resto } = v.rascunho;
            void _fora;
            return { ...v, rascunho: { ...resto, bairro: b, cidade: c } };
          });
        else if (b || c)
          vagasDoLugar = vagasDoLugar.map((v) => {
            const semBairro = !(v.rascunho.bairro ?? "").trim();
            const semCidade = !(v.rascunho.cidade ?? "").trim();
            return {
              ...v,
              rascunho: {
                ...v.rascunho,
                ...(semBairro && b ? { bairro: b } : {}),
                ...(c && (semCidade || (semBairro && b)) ? { cidade: c } : {}),
              },
            };
          });
        return { data: { ligado: true, ok: true, vagas: vagasDoLugar }, error: null };
      }
      if (nome === "servidor_whatsapp_candidatar_ligado") return { data: candidatarLigadoMock, error: null };
      if (nome === "servidor_whatsapp_vagas_da_conversa") return { data: jaForamNoBanco, error: null };
      if (nome === "servidor_avisos_de_vaga_ligado") {
        pedidosDoAviso.push(args);
        return { data: avisoLigadoMock, error: null };
      }
      if (nome === "servidor_guardar_procura_whatsapp") {
        guardadas.push(args);
        return { data: args.p_funcoes.length, error: null };
      }
      if (nome === "servidor_whatsapp_midias_da_vez" || nome === "servidor_whatsapp_midias_esperando")
        return { data: { midias: midiasDaVez, leituras_hoje: leiturasHoje }, error: null };
      if (nome === "servidor_ia_aceita") return { data: aceitaMock, error: null };
      if (nome === "servidor_ia_aceitar") {
        aceitesDaIA.push(args);
        return { data: true, error: null };
      }
      if (nome === "servidor_ia_tirar_aceite") {
        tirados++;
        return { data: 1, error: null };
      }
      if (nome === "servidor_whatsapp_midias_dispensar") {
        dispensados++;
        return { data: 1, error: null };
      }
      if (nome === "servidor_whatsapp_leitura") {
        leituras.push(args);
        // a vaga lida ganha o lote e um link para cada uma
        if (args.p_resultado === "vaga") {
          const vagas = args.p_vagas.map((_: unknown, i: number) => ({ token: String(i + 1).repeat(64) }));
          return { data: { leitura: 1, lote: "lote-novo", vagas }, error: null };
        }
        return { data: null, error: null };
      }
      if (nome === "servidor_whatsapp_vaga_para_candidatar") {
        if (!paraCandidatar) return { data: null, error: { code: "PGRST202", message: "sem a função" } };
        if (paraCandidatar.ok) candidaturaDaVez = { anuncio_id: args.p_anuncio, vez: 0, respostas: {}, perguntas: paraCandidatar.perguntas, titulo: paraCandidatar.titulo, conta: paraCandidatar.conta };
        return { data: paraCandidatar, error: null };
      }
      if (nome === "servidor_whatsapp_candidatura_da_vez") return { data: candidaturaDaVez, error: null };
      if (nome === "servidor_whatsapp_candidatura_responder") {
        respondidas.push(args);
        if (!candidaturaDaVez) return { data: { ok: false }, error: null };
        candidaturaDaVez = {
          ...candidaturaDaVez,
          vez: candidaturaDaVez.vez + 1,
          respostas: args.p_valor ? { ...candidaturaDaVez.respostas, [args.p_pergunta]: args.p_valor } : candidaturaDaVez.respostas,
        };
        return { data: { ok: true, ...candidaturaDaVez }, error: null };
      }
      if (nome === "servidor_whatsapp_candidatura_cancelar") {
        canceladas++;
        candidaturaDaVez = null;
        return { data: true, error: null };
      }
      if (nome === "servidor_whatsapp_candidatar") {
        candidaturas.push({ ...args, respostas: candidaturaDaVez?.respostas });
        return { data: resultadoCandidatar, error: null };
      }
      if (nome === "servidor_vaga_vista_pedido") {
        pedidosDeAssumir.push(args);
        return { data: vagaVistaPedido ?? { achou: false }, error: null };
      }
      if (nome === "servidor_whatsapp_convite_pelo_codigo") {
        return { data: args.p_codigo === "cccccccccc" ? conviteDoCodigo : null, error: null };
      }
      if (nome === "servidor_whatsapp_vaga_da_candidatura") return { data: vagaDaCandidatura, error: null };
      if (nome === "servidor_whatsapp_convite_de_fora") {
        pedidosDeFora.push(args);
        return { data: conviteDeFora, error: null };
      }
      if (nome === "servidor_whatsapp_regime_das_vagas") {
        regimes.push(args);
        // a vaga do convite com mais de 48 horas: sem o token, o banco não acha (01/12/2026)
        if (semTokenAchaNada && !args.p_token) return { data: { ok: false, erro: "nao_achou" }, error: null };
        if (paraPublicar?.rascunho) paraPublicar = { ...paraPublicar, rascunho: { ...paraPublicar.rascunho, regime: args.p_regime } };
        return { data: { ok: true, token: args.p_token || paraPublicar?.token || "f".repeat(64), n: regimeN }, error: null };
      }
      if (nome === "servidor_whatsapp_tokens_do_lote") {
        pedidosDoLote.push(args);
        return { data: tokensDoLoteMock, error: null };
      }
      if (nome === "servidor_whatsapp_publicar_aqui") {
        publicados.push(args);
        // quem publica sem CNPJ e não confirmou o CPF (migração 20271029120000)
        if (semCpf) return { data: null, error: { code: "P0001", message: "Para publicar vaga sem CNPJ, confirme antes o seu CPF.", hint: "conferir_cpf" } };
        return {
          data: { ok: true, anuncio_id: "11111111-2222-3333-4444-555555555555", conta_nova: publicados.length === 1, restantes: restantesDoLote },
          error: null,
        };
      }
      // o aceite pela conversa (migração 20270915120000)
      if (nome === "servidor_whatsapp_aceite_pela_conversa") {
        aceites.push(args);
        return aceite;
      }
      // o currículo pelo WhatsApp (migração 20270902120000): desligado, a não ser nos testes dele
      if (nome === "servidor_curriculo_whatsapp_ligado") return { data: cvLigado, error: null };
      if (nome === "servidor_guardar_curriculo_preparado") {
        cvGuardados.push(args);
        return { data: "a".repeat(64), error: null };
      }
      if (nome === "servidor_ultimo_curriculo_preparado") return { data: cvGuardados.length || cvTemUltimo ? "b".repeat(64) : null, error: null };
      if (nome === "servidor_perguntas_das_funcoes") {
        cvPerguntasPedidas.push(args);
        return { data: cvGuardadas ? [{ cbo: args.p_cbos[0], perguntas: cvGuardadas }] : [], error: null };
      }
      // as vagas do dia (migração 20270807120000): quantas já foram hoje
      if (nome === "servidor_whatsapp_vagas_enviadas") return { data: vagasJaEnviadas, error: null };
      // as respostas que a equipe guardou depois das 24 horas (migração 20271112120000)
      if (nome === "servidor_whatsapp_respostas_guardadas") {
        const r = daEquipe;
        daEquipe = [];
        return { data: r, error: null };
      }
      if (nome === "servidor_whatsapp_resposta_entregue") {
        entregues.push(args);
        return { data: null, error: null };
      }
      // o teto do mês (migração 20270808120000)
      if (nome === "servidor_whatsapp_teto") return { data: teto, error: null };
      // a comunidade (migração 20280114120000)
      if (nome === "servidor_comunidade_respondidas") return { data: comunidadeNoAr, error: null };
      // as funções sem vaga (migração 20270822120000)
      if (nome === "servidor_procura_sem_vaga") {
        procuras.push(args);
        return { data: 1, error: null };
      }
      saidas.push({ nome, ...args });
      return { data: null, error: null };
    },
  };
  const cfg: any = { base: "https://graph.facebook.com/v24.0", token: "t", phoneId: "1" };
  const quarta14h = new Date("2026-11-18T17:00:00Z");
  const rodar = async (texto: string, x: any, extra: any = {}) => {
    enviados = [];
    saidas = [];
    pedidosIA = [];
    pedidosClaude = [];
    buscas = [];
    entradas = [];
    wamidAtual = extra.wamid ?? "w1";
    chamadasDaUltima = 0;
    entrada = base(x);
    await a.atenderConversa(
      cfg,
      banco,
      "k",
      {
        wamid: extra.wamid ?? "w1",
        numero: "5577999255259",
        texto,
        payload: extra.payload ?? null,
        nome: "~Raphael",
        origem: null,
        audio: extra.audio ?? null,
        local: extra.local ?? null,
      },
      {
        espera: { texto: 0, botao: 0, metade: extra.metade ?? 0 },
        agora: extra.agora ?? quarta14h,
        retomada: extra.retomada ?? false,
        comBotoes: extra.comBotoes ?? false,
        aviso: extra.aviso,
      },
    );
    return { msgs: enviados.filter((e) => e.type), lidas: enviados.filter((e) => e.status === "read") };
  };
  const corpo = (e: any) => e?.text?.body ?? e?.interactive?.body?.text ?? "";
  const botao = (e: any) => e?.interactive?.action?.parameters?.display_text ?? null;
  const ia = (resposta: string, x: Partial<Record<string, unknown>> = {}) => ({
    resposta,
    perfil: "indefinido",
    acao: "responder",
    link: "nenhum",
    busca: { texto: "", categoria: "todas", cidade: "", bairro: "" },
    ...x,
  });
  const comBotoes = (t: string) => `${t}\n\n[Botões: Procuro emprego · Tenho currículo · Quero contratar]`;
  const comeco = [
    { de: "pessoa", texto: "Olá" },
    { de: "robo", texto: comBotoes("Oi, Raphael! 👋 Aqui é o Publike.") },
  ];
  const procurando = [
    ...comeco,
    { de: "pessoa", texto: "Procuro trabalho" },
    { de: "robo", texto: "Que bom! Para quem procura trabalho, funciona assim: ...\n\n[Botão: Ver vagas]" },
  ];

  // 1. o "Posso ter mais informações?" do anúncio: as boas-vindas prontas, com os 3 botões, sem IA
  let r = await rodar("Olá! Posso ter mais informações sobre isso?", {
    historico: [{ de: "pessoa", texto: "Olá! Posso ter mais informações sobre isso?" }],
  });
  conferir(r.msgs[0]?.interactive?.action?.buttons?.length === 3, "boas-vindas com os 3 botões", r.msgs);
  conferir(pedidosIA.length === 0, "boas-vindas sem IA");
  conferir(
    corpo(r.msgs[0]).startsWith("Oi, Raphael! 👋 Aqui é o Publike."),
    "chama pelo nome e é o Marcelo",
  );
  conferir(
    saidas[0]?.p_texto.endsWith("[Botões: Procuro emprego · Tenho currículo · Quero contratar]"),
    "guarda os botões",
  );

  // 1b. quem veio do anúncio já recebeu a boas-vindas da Meta ("Oi! 👋 Aqui é o Publike."): o robô não
  // cumprimenta nem se apresenta de novo (19/11/2026; Marcelo: "isso não pode ocorrer, traz desconfiança")
  const doAnuncio = { tipo: "ad", link: "https://www.instagram.com/reel/x", titulo: "Contratando?", texto: null };
  r = await rodar("Olá! Posso ter mais informações sobre isso?", {
    origem: doAnuncio,
    historico: [{ de: "pessoa", texto: "Olá! Posso ter mais informações sobre isso?" }],
  });
  conferir(
    r.msgs.length === 1 && !corpo(r.msgs[0]).includes("Aqui é o Publike") && corpo(r.msgs[0]).startsWith("O Publike é"),
    "do anúncio: as boas-vindas sem o Oi de novo",
    r.msgs,
  );
  // quem chega para publicar vaga (20/11/2026; 17 de 23 paravam na primeira resposta): o texto curto e os 3 botões,
  // sem IA; do anúncio, sem o Oi de novo
  r = await rodar("Olá! Quero publicar uma vaga pelo WhatsApp.", {
    origem: doAnuncio,
    historico: [{ de: "pessoa", texto: "Olá! Quero publicar uma vaga pelo WhatsApp." }],
  });
  conferir(
    r.msgs.length === 1 &&
      corpo(r.msgs[0]).startsWith("Raphael, vamos colocar sua vaga no ar, é grátis.") &&
      corpo(r.msgs[0]).includes("📸 Se a vaga já está escrita") &&
      JSON.stringify(r.msgs[0]?.interactive?.action?.buttons?.map((b: any) => b.reply.title)) ===
        JSON.stringify(["Mandar foto ou texto", "Montar a vaga comigo", "Procuro emprego"]),
    "publicar vaga: a entrada com os 3 botões, sem o Oi de novo",
    r.msgs,
  );
  conferir(pedidosIA.length + pedidosClaude.length === 0, "publicar vaga: a entrada sem IA");
  r = await rodar("Olá! Quero publicar uma vaga pelo WhatsApp.", {
    historico: [{ de: "pessoa", texto: "Olá! Quero publicar uma vaga pelo WhatsApp." }],
  });
  conferir(
    corpo(r.msgs[0]).startsWith("Oi, Raphael! 👋 Aqui é o Publike. Vamos colocar sua vaga no ar"),
    "publicar vaga: sem anúncio, com o Oi e a apresentação",
    corpo(r.msgs[0]),
  );
  const entradaDaVaga = [
    { de: "pessoa", texto: "Olá! Quero publicar uma vaga pelo WhatsApp." },
    { de: "robo", texto: `Raphael, ${a.ENTRADA_DA_VAGA}\n\n[Botões: Mandar foto ou texto · Montar a vaga comigo · Procuro emprego]` },
  ];
  r = await rodar("Mandar foto ou texto", { historico: [...entradaDaVaga, { de: "pessoa", texto: "Mandar foto ou texto" }] }, { payload: "a:vaga-mandar" });
  conferir(corpo(r.msgs[0]) === a.MANDAR_A_VAGA && saidas[0]?.p_perfil === "contratar", "publicar vaga: o pode mandar", r.msgs);
  r = await rodar("Procuro emprego", { historico: [...entradaDaVaga, { de: "pessoa", texto: "Procuro emprego" }] }, { payload: "a:trabalho" });
  conferir(corpo(r.msgs[0]).includes("procura trabalho") || saidas[0]?.p_perfil === "trabalho", "publicar vaga: procuro emprego vai para a busca", r.msgs);
  r = await rodar("Montar a vaga comigo", { historico: [...entradaDaVaga, { de: "pessoa", texto: "Montar a vaga comigo" }] }, { payload: "a:vaga-montar" });
  conferir(corpo(r.msgs[0]) === a.PERGUNTAS_DA_VAGA[0], "publicar vaga: a pergunta 1", r.msgs);
  const montando = [
    ...entradaDaVaga,
    { de: "pessoa", texto: "Montar a vaga comigo" },
    { de: "robo", texto: a.PERGUNTAS_DA_VAGA[0] },
  ];
  r = await rodar("Auxiliar de cozinha", { historico: [...montando, { de: "pessoa", texto: "Auxiliar de cozinha" }] });
  conferir(corpo(r.msgs[0]) === a.PERGUNTAS_DA_VAGA[1] && pedidosIA.length + pedidosClaude.length === 0, "publicar vaga: a pergunta 2, sem IA", r.msgs);
  const montando2 = [
    ...montando,
    { de: "pessoa", texto: "Auxiliar de cozinha" },
    { de: "robo", texto: a.PERGUNTAS_DA_VAGA[1] },
    { de: "pessoa", texto: "1800" },
    { de: "robo", texto: a.PERGUNTAS_DA_VAGA[2] },
  ];
  r = await rodar("Setor Bueno, Goiânia", { historico: [...montando2, { de: "pessoa", texto: "Setor Bueno, Goiânia" }] });
  // nesta bateria o Publicar pelo WhatsApp fica desligado: vai o site, com o botão
  conferir(corpo(r.msgs[0]).startsWith("Anotei!") && botao(r.msgs[0]) === "Publicar vaga grátis", "publicar vaga: sem a leitura, o site", r.msgs);
  conferir(
    a.textoDaVagaMontada(a.respostasDaVaga(montando2 as any, ["Setor Bueno, Goiânia"])) ===
      "Vaga de emprego para Auxiliar de cozinha. Salário: 1800. Local de trabalho: Setor Bueno, Goiânia.",
    "publicar vaga: as 3 respostas viram o texto da vaga",
  );
  respostaIA = ia("É grátis, sim!");
  r = await rodar("É pago?", { historico: [...montando, { de: "pessoa", texto: "É pago?" }] });
  conferir(pedidosIA.length + pedidosClaude.length > 0, "publicar vaga: a dúvida no meio vai para a IA");
  // a resposta vaga ganha a pergunta de novo, uma vez (20/11/2026: "Por mês" e "Goiânia")
  const naPergunta2 = [...montando, { de: "pessoa", texto: "Operadora de caixa" }, { de: "robo", texto: a.PERGUNTAS_DA_VAGA[1] }];
  r = await rodar("Por mês", { historico: [...naPergunta2, { de: "pessoa", texto: "Por mês" }] });
  conferir(corpo(r.msgs[0]) === a.DE_NOVO_SALARIO, "publicar vaga: salário sem o valor pergunta de novo", r.msgs);
  r = await rodar("Por mês", {
    historico: [...naPergunta2, { de: "pessoa", texto: "Por mês" }, { de: "robo", texto: a.DE_NOVO_SALARIO }, { de: "pessoa", texto: "Por mês" }],
  });
  conferir(corpo(r.msgs[0]) === a.PERGUNTAS_DA_VAGA[2], "publicar vaga: a segunda vez segue", r.msgs);
  const naPergunta3 = [...naPergunta2, { de: "pessoa", texto: "A. Combinar" }, { de: "robo", texto: a.PERGUNTAS_DA_VAGA[2] }];
  r = await rodar("Goiânia", { historico: [...naPergunta3, { de: "pessoa", texto: "Goiânia" }] });
  conferir(corpo(r.msgs[0]) === a.DE_NOVO_LUGAR, "publicar vaga: só a cidade pergunta o bairro", r.msgs);
  conferir(
    !a.salarioVago("A. Combinar") && !a.salarioVago("1950") && a.salarioVago("Por mês") &&
      a.lugarVago("Sim. Pôde me dizer onde fica. Sou de. Goiânia") && a.lugarVago("goiania") &&
      !a.lugarVago("Setor Urias Magalhães") && !a.lugarVago("Campinas, Goiânia"),
    "publicar vaga: o que é resposta vaga",
  );
  const preparada = [
    ...naPergunta3,
    { de: "pessoa", texto: "Goiânia" },
    { de: "robo", texto: a.DE_NOVO_LUGAR },
    { de: "pessoa", texto: "Setor Urias Magalhães" },
    { de: "robo", texto: "Pronto! Preparei a sua vaga: *Operadora de caixa*\n\n[Botão: Conferir e publicar]" },
  ];
  const lida = a.textosDaVagaPreparada(preparada as any);
  conferir(
    lida?.texto === "Vaga de emprego para Operadora de caixa. Salário: A. Combinar. Local de trabalho: Goiânia Setor Urias Magalhães." &&
      lida.jaDisse.includes("o salário"),
    "publicar vaga: depois da vaga preparada, o texto para ler de novo",
    lida,
  );
  conferir(a.textosDaVagaPreparada(naPergunta3 as any) === null, "publicar vaga: sem a vaga preparada, nada");
  conferir(
    a.textosDaVagaPreparada([...preparada, { de: "equipe", texto: "Me diz o bairro que eu completo." }] as any)?.texto === lida?.texto,
    "publicar vaga: a mensagem da equipe depois da vaga preparada não atrapalha",
  );
  conferir(a.querPublicarVaga("Olá! Quero publicar uma vaga pelo WhatsApp.") && !a.querPublicarVaga("Quero uma vaga de auxiliar"), "publicar vaga: a mensagem pronta");
  // os links de quem veio do anúncio contam no anúncio do Instagram, não no atendimento (19/11/2026: "parece que as
  // campanhas do Instagram não apareceram aqui")
  r = await rodar(
    "Quero contratar",
    { origem: doAnuncio, historico: [{ de: "pessoa", texto: "Quero contratar" }] },
    { payload: "a:contratar" },
  );
  const doLink = JSON.stringify(r.msgs);
  conferir(
    doLink.includes("utm_source=meta-ads&utm_campaign=ig-whatsapp") && !doLink.includes("utm_campaign=atendimento"),
    "do anúncio: o link leva a campanha do anúncio do Instagram",
    doLink.slice(0, 400),
  );
  r = await rodar(
    "Quero contratar",
    { historico: [{ de: "pessoa", texto: "Quero contratar" }] },
    { payload: "a:contratar" },
  );
  conferir(JSON.stringify(r.msgs).includes("utm_campaign=atendimento"), "sem anúncio: o link segue com o atendimento");

  // 2. dois "Oi" seguidos: uma resposta só
  r = await rodar("Oi", {
    historico: [
      { de: "pessoa", texto: "Oi" },
      { de: "pessoa", texto: "Oi" },
    ],
  });
  conferir(r.msgs.length === 1 && corpo(r.msgs[0]).includes("Aqui é o Publike"), "dois Oi: uma resposta");

  // 3. chegou outra mensagem durante a espera: esta deixa a resposta para a mais nova
  ultima = { wamid: "w2", situacao: "robo", perfil: null, historico: [{ de: "pessoa", texto: "Oi" }] };
  r = await rodar("Oi", { historico: [{ de: "pessoa", texto: "Oi" }] });
  conferir(r.msgs.length === 0 && saidas.length === 0, "a mais antiga não responde");
  // a equipe pegou a conversa durante a espera
  ultima = { wamid: "w1", situacao: "equipe", perfil: null, historico: [] };
  r = await rodar("Oi", { historico: [{ de: "pessoa", texto: "Oi" }] });
  conferir(r.msgs.length === 0, "com a equipe no meio, não responde");
  ultima = null;

  // 4. os botões do começo, com o passo a passo e o botão do site
  r = await rodar(
    "Procuro trabalho",
    { perfil: "trabalho", historico: [...comeco, { de: "pessoa", texto: "Procuro trabalho" }] },
    { payload: "a:trabalho" },
  );
  // curta, só a pergunta, sem botão que tire a pessoa da conversa (19/11/2026: "As pessoas estão parando aqui")
  // e a equipe num botão de resposta (21/11/2026: o menu ficou com 3, e a equipe veio para cá)
  conferir(
    r.msgs[0]?.interactive?.action?.buttons?.length === 1 &&
      r.msgs[0]?.interactive?.action?.buttons?.[0]?.reply?.title === "Falar com a equipe" &&
      corpo(r.msgs[0]).includes("*Me conta o que você faz e o bairro onde mora.*") &&
      corpo(r.msgs[0]).length < 220 &&
      saidas[0]?.p_perfil === "trabalho",
    "Procuro emprego: só a pergunta, curta, com o botão da equipe",
    r.msgs[0],
  );
  r = await rodar(
    "Tenho currículo",
    { historico: [...comeco, { de: "pessoa", texto: "Tenho currículo" }] },
    { payload: "a:curriculo" },
  );
  conferir(
    botao(r.msgs[0]) === "Enviar meu currículo" &&
      corpo(r.msgs[0]).includes("as empresas da região te acham pela função") &&
      corpo(r.msgs[0]).includes("escrever *equipe*") &&
      saidas[0]?.p_perfil === "trabalho" &&
      pedidosIA.length === 0,
    "Tenho currículo: o ganho, o botão do site e a equipe por escrito",
    corpo(r.msgs[0]),
  );
  r = await rodar(
    "Quero contratar",
    { perfil: "contratar", historico: [...comeco, { de: "pessoa", texto: "Quero contratar" }] },
    { payload: "a:contratar" },
  );
  conferir(botao(r.msgs[0]) === "Publicar vaga grátis", "Quero contratar: Publicar vaga grátis");
  conferir(corpo(r.msgs[0]).includes("escrever *equipe*"), "Quero contratar: a equipe por escrito");

  // 5. "Oi" de novo
  // quem procura trabalho e volta com "Oi" (22/11/2026; Marcelo: "certamente quer vagas"): sem a função na conversa,
  // a pergunta; com ela, as vagas
  respostaIA = { busca: { texto: "", funcoes: [], parecidas: [], jeito: [], categoria: "todas", cidade: "", bairro: "", fora: "" } };
  r = await rodar("oi", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "oi" }] });
  conferir(
    corpo(r.msgs[0]).startsWith("Oi, Raphael! 😊 Quer ver as vagas?") && corpo(r.msgs[0]).includes("Me conta o que você faz e o bairro"),
    "Oi de novo de quem procura trabalho, sem a função: pergunta",
    corpo(r.msgs[0]),
  );
  respostaIA = { busca: { texto: "cozinheira", funcoes: ["cozinheira"], parecidas: [], jeito: [], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" } };
  r = await rodar("Oi", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }, { de: "robo", texto: "Que pena, agora não achei." }, { de: "pessoa", texto: "Oi" }],
  });
  conferir(
    corpo(r.msgs[0]).startsWith("Oi, Raphael! 😊 Olha as vagas de cozinheira") && corpo(r.msgs[0]).includes("*Cozinheira*"),
    "Oi de novo de quem procura trabalho, com a função: as vagas",
    corpo(r.msgs[0]),
  );
  // o texto pronto do anúncio de quem volta procurando trabalho vale o "Oi" (14/12/2026; a enfermeira ouviu de novo
  // "qual função você quer e em qual bairro")
  r = await rodar("Olá! Tenho interesse nas vagas.", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" },
      { de: "robo", texto: "Que pena, agora não achei." },
      { de: "pessoa", texto: "Olá! Tenho interesse nas vagas." },
    ],
  });
  conferir(
    corpo(r.msgs[0]).startsWith("Oi, Raphael! 😊 Olha as vagas de cozinheira") &&
      corpo(r.msgs[0]).includes("*Cozinheira*"),
    "o texto do anúncio de quem volta procurando trabalho: as vagas, sem perguntar de novo",
    corpo(r.msgs[0]),
  );
  r = await rodar("oi", { perfil: "contratar", historico: [...comeco, { de: "robo", texto: "Publique a vaga grátis." }, { de: "pessoa", texto: "oi" }] });
  conferir(
    corpo(r.msgs[0]) === "Oi, Raphael! Em que posso te ajudar?",
    "Oi de novo de quem contrata: como antes",
    corpo(r.msgs[0]),
  );
  r = await rodar("Oi", { historico: [...comeco, { de: "pessoa", texto: "Oi" }] });
  conferir(
    r.msgs[0]?.interactive?.type === "button" && corpo(r.msgs[0]).startsWith("Estou por aqui"),
    "Oi logo depois das boas-vindas",
  );

  // 6. "ok", "👍" e "beleza" depois de conversar: nada, e "lida" sem o "digitando"
  for (const t of ["👍", "ok", "beleza, vou dar uma olhada"]) {
    r = await rodar(t, {
      perfil: "trabalho",
      historico: [
        ...procurando.slice(0, -1),
        { de: "robo", texto: "Pronto, a vaga está no botão abaixo." },
        { de: "pessoa", texto: t },
      ],
    });
    conferir(r.msgs.length === 0 && r.lidas.length === 1 && !r.lidas[0].typing_indicator, `${t}: sem resposta`, r.msgs);
  }
  // 7. "ok" depois de uma pergunta: a IA responde
  respostaIA = ia("Então me conta o que você faz e o bairro onde mora.", { perfil: "trabalho" });
  r = await rodar("ok", {
    perfil: "trabalho",
    historico: [
      ...procurando.slice(0, -1),
      { de: "robo", texto: "Quer que eu procure vagas para você?" },
      { de: "pessoa", texto: "ok" },
    ],
  });
  conferir(pedidosIA.length === 1 && r.msgs.length === 1, "ok depois de pergunta vai para a IA");

  // 8. "obrigado": a despedida pronta, uma vez
  r = await rodar("Muito obrigado!", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "Muito obrigado!" }],
  });
  conferir(corpo(r.msgs[0]).startsWith("Por nada!") && pedidosIA.length === 0, "obrigado: Por nada");
  r = await rodar("valeu", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "robo", texto: "Por nada! 😊 Qualquer coisa, é só chamar." },
      { de: "pessoa", texto: "valeu" },
    ],
  });
  conferir(r.msgs.length === 0, "o segundo obrigado: sem resposta");

  // 9. o código da Meta: guardado, sem resposta e sem "lida"
  r = await rodar("79680 é seu código do Instagram. Não compartilhe.", {
    historico: [{ de: "pessoa", texto: "79680 é seu código do Instagram. Não compartilhe." }],
  });
  conferir(r.msgs.length === 0 && r.lidas.length === 0 && saidas.length === 0, "código da Meta: sem resposta");

  // 9b. a resposta automática da empresa ao convite (02/12/2026, a Oliver Consultoria): guardada e marcada, sem resposta
  const conviteDaVaga = {
    de: "robo",
    texto:
      "Oi, Oliverh Consultoria! Vi que vocês estão contratando e deixei a vaga pronta no Publike. [Botões: Publicar a vaga · Conferir no site]",
  };
  const automatica =
    "Oliver Consultoria agradece seu contato.\nEstaremos avaliando seu currículo e caso tenha aderência aos requisitos da vaga, entraremos em contato.😊";
  r = await rodar(automatica, { perfil: "contratar", historico: [conviteDaVaga, { de: "pessoa", texto: automatica }] });
  conferir(
    r.msgs.length === 0 &&
      r.lidas.length === 0 &&
      saidas.some((s) => s.nome === "servidor_whatsapp_resposta_automatica" && s.p_wamid === "w1") &&
      pedidosIA.length === 0,
    "resposta automática da empresa: marcada, sem resposta, sem lida e sem IA",
    { msgs: r.msgs, saidas },
  );
  // quem escreve primeiro com a mesma cara não é resposta automática ao Publike
  respostaIA = ia("Oi! Em que posso te ajudar?", { perfil: "contratar" });
  r = await rodar(automatica, { historico: [{ de: "pessoa", texto: automatica }] });
  conferir(
    !saidas.some((s) => s.nome === "servidor_whatsapp_resposta_automatica"),
    "a primeira mensagem da conversa não é resposta automática",
  );
  // a empresa fechada, na voz dela, é resposta automática até como a primeira mensagem (15/12/2026): ela responde ao
  // aviso do Publike (a curtida, "a vaga ainda está aberta?"), que vai fora da conversa
  const fechada =
    "Oie… Que bom ter você aqui 😊\nNesse momento estamos fora do horário de atendimento, mas deixe abaixo sua mensagem que te respondo no próximo dia útil 🩶";
  r = await rodar(fechada, { historico: [{ de: "pessoa", texto: fechada }] });
  conferir(
    r.msgs.length === 0 &&
      saidas.some((s) => s.nome === "servidor_whatsapp_resposta_automatica") &&
      pedidosIA.length === 0,
    "a empresa fechada na primeira mensagem: marcada, sem resposta e sem IA",
    { msgs: r.msgs, saidas },
  );
  // a pessoa de verdade depois da resposta automática: o atendimento responde e não lê a automática
  respostaIA = ia("Oi! Sou o atendimento do Publike. Quer publicar a vaga?", { perfil: "contratar" });
  r = await rodar("oie, bom dia! com quem eu falo?", {
    perfil: "contratar",
    historico: [conviteDaVaga, { de: "pessoa", texto: automatica }, { de: "pessoa", texto: "oie, bom dia! com quem eu falo?" }],
  });
  conferir(
    r.msgs.length === 1 &&
      !corpo(r.msgs[0]).startsWith("Não achei uma vaga") &&
      !JSON.stringify(pedidosIA).includes("agradece seu contato"),
    "depois da resposta automática: responde à pessoa, sem a automática no que lê",
    { msg: corpo(r.msgs[0]), ia: pedidosIA.length },
  );

  // 10. o áudio vira texto e segue como se fosse escrito
  falaTranscrita = "Oi, tudo bem? Queria saber como funciona";
  entrada = base({});
  r = await rodar(
    "[a pessoa mandou um áudio]",
    { historico: [{ de: "pessoa", texto: "🎤 Oi, tudo bem? Queria saber como funciona" }] },
    { audio: { id: "midia-1", tipo: "audio/ogg" } },
  );
  conferir(
    entradas[0]?.p_texto === "🎤 Oi, tudo bem? Queria saber como funciona",
    "o áudio entra como texto",
    entradas[0]?.p_texto,
  );
  conferir(transcricoes > 0 && corpo(r.msgs[0]).includes("Aqui é o Publike"), "o áudio de oi recebe as boas-vindas");
  // o áudio que não baixa: pede para escrever
  falharArquivo = true;
  r = await rodar(
    "[a pessoa mandou um áudio]",
    { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "[a pessoa mandou um áudio]" }] },
    { audio: { id: "midia-1", tipo: "audio/ogg" } },
  );
  conferir(
    corpo(r.msgs[0]).startsWith("Não consegui ouvir esse áudio"),
    "áudio sem arquivo: pede para escrever",
    corpo(r.msgs[0]),
  );
  falharArquivo = false;

  // 11. foto e arquivo
  r = await rodar("[a pessoa mandou uma foto]", {
    perfil: "contratar",
    historico: [...comeco, { de: "pessoa", texto: "[a pessoa mandou uma foto]" }],
  });
  conferir(botao(r.msgs[0]) === "Publicar vaga grátis", "foto de quem contrata: Publicar");
  r = await rodar("[a pessoa mandou um arquivo]", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }],
  });
  conferir(botao(r.msgs[0]) === "Fazer meu currículo", "arquivo de quem procura: currículo");

  // 12. a localização: as vagas perto dela
  r = await rodar(
    "[a pessoa mandou uma localização]",
    { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "[a pessoa mandou uma localização]" }] },
    { local: { lat: -16.71, lng: -49.27 } },
  );
  conferir(
    buscas[0]?.p_lat === -16.71 && buscas[0]?.p_por_distancia === true,
    "busca do ponto que a pessoa mandou",
    buscas[0],
  );
  conferir(corpo(r.msgs[0]).startsWith("Olha as vagas no ar mais perto desse lugar"), "as vagas perto da localização");

  // 13. a IA procura vagas perto do bairro que a pessoa disse
  respostaIA = ia("Olha as vagas de cozinheira perto do Setor Bueno:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "cozinheira", categoria: "todas", cidade: "", bairro: "Setor Bueno" },
  });
  r = await rodar("sou cozinheira, moro no setor bueno", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
  });
  conferir(
    buscas[0]?.p_cidade === "Goiânia" && buscas[0]?.p_bairro === "Setor Bueno" && buscas[0]?.p_ordem === "perto",
    "busca perto do bairro",
    buscas[0],
  );
  conferir(
    corpo(r.msgs[0]).includes("*Cozinheira*") && corpo(r.msgs[0]).includes("/w/11111111"),
    "a vaga com o link",
  );

  // 13b. até 3 vagas por dia (migração 20270807120000): já foram 2, vai 1 e o aviso; já foram 3, nenhuma busca
  vagasJaEnviadas = a.VAGAS_POR_DIA - 1;
  r = await rodar("sou cozinheira, moro no setor bueno", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Cozinheira*") &&
      corpo(r.msgs[0]).includes("Por hoje são essas") &&
      botao(r.msgs[0]) === "Ver vagas",
    "a última vaga do dia, com Ver vagas",
    corpo(r.msgs[0]),
  );
  vagasJaEnviadas = a.VAGAS_POR_DIA;
  r = await rodar("tem de auxiliar de cozinha também?", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "tem de auxiliar de cozinha também?" }],
  });
  conferir(
    buscas.length === 0 &&
      corpo(r.msgs[0]).startsWith("Hoje eu já te mandei bastante vaga") &&
      botao(r.msgs[0]) === "Ver as vagas no site" &&
      JSON.stringify(r.msgs[0]).includes("q=cozinheira"),
    "passou de 3 no dia: amanhã tem mais, e o site já na busca do que ela pediu",
    JSON.stringify(r.msgs[0]).slice(0, 300),
  );
  vagasJaEnviadas = 0;

  // 13c. a enfermeira (14/12/2026): a vaga marcada como preenchida não vai na lista
  preenchidasNoAr = [vagaCozinheira.id];
  respostaIA = ia("Olha as vagas de cozinheira perto do Setor Bueno:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "cozinheira", categoria: "todas", cidade: "", bairro: "Setor Bueno" },
  });
  r = await rodar("sou cozinheira, moro no setor bueno", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
  });
  conferir(
    buscas.length > 0 && !corpo(r.msgs[0]).includes("*Cozinheira*") && !JSON.stringify(r.msgs).includes("/w/11111111"),
    "a vaga marcada como preenchida não vai na lista",
    corpo(r.msgs[0]),
  );
  preenchidasNoAr = [];
  // a pessoa escreveu de novo enquanto a busca rodava: a lista fica para a mensagem mais nova
  ultimaDepois = { wamid: "w2", situacao: "robo", perfil: "trabalho", historico: [] };
  r = await rodar("sou cozinheira, moro no setor bueno", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
  });
  conferir(
    buscas.length > 0 && r.msgs.length === 0,
    "chegou outra mensagem durante a busca: esta não manda a lista",
    r.msgs.map(corpo),
  );
  ultimaDepois = null;
  // só metade da pergunta da função e do bairro: a lista espera a outra metade, que, chegando, responde
  conferir(
    a.pediuFuncaoEBairro(a.PEDIR_FUNCAO_E_BAIRRO) &&
      a.pediuFuncaoEBairro("Me conta: qual função você quer (enfermeiro, técnico?) e em qual bairro você mora?") &&
      !a.pediuFuncaoEBairro("Me conta o que você faz?") &&
      !a.pediuFuncaoEBairro("Em qual bairro você mora?"),
    "a pergunta da função e do bairro, a pronta e a da IA",
  );
  const pediuAsDuas = [...procurando, { de: "robo", texto: a.PEDIR_FUNCAO_E_BAIRRO }];
  respostaIA = ia("Olha as vagas de cozinheira:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "cozinheira", categoria: "todas", cidade: "", bairro: "" },
  });
  const soAFuncao = { perfil: "trabalho", historico: [...pediuAsDuas, { de: "pessoa", texto: "sou cozinheira" }] };
  let antes = Date.now();
  r = await rodar("sou cozinheira", soAFuncao, { metade: 400 });
  conferir(
    corpo(r.msgs[0]).includes("*Cozinheira*") && Date.now() - antes >= 400,
    "só a função, sem o bairro: a lista sai depois da espera",
    Date.now() - antes,
  );
  ultimaDepois = { wamid: "w2", situacao: "robo", perfil: "trabalho", historico: [] };
  r = await rodar("sou cozinheira", soAFuncao, { metade: 50 });
  conferir(
    r.msgs.length === 0,
    "só a função, e o bairro chegou na espera: a mensagem do bairro responde as duas",
    r.msgs.map(corpo),
  );
  ultimaDepois = null;
  respostaIA = ia("Olha as vagas de cozinheira perto do Setor Bueno:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "cozinheira", categoria: "todas", cidade: "", bairro: "Setor Bueno" },
  });
  antes = Date.now();
  r = await rodar(
    "sou cozinheira, moro no setor bueno",
    { perfil: "trabalho", historico: [...pediuAsDuas, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }] },
    { metade: 3000 },
  );
  conferir(
    corpo(r.msgs[0]).includes("*Cozinheira*") && Date.now() - antes < 2500,
    "a função e o bairro juntos: a lista sai sem a espera",
    Date.now() - antes,
  );

  // 14. o pedido à IA: as instruções iguais sempre (para o cache), e a conversa na mensagem
  respostaIA = ia("Publicar a vaga é grátis.", { perfil: "contratar", link: "publicar" });
  r = await rodar("quanto custa publicar uma vaga?", {
    historico: [{ de: "pessoa", texto: "quanto custa publicar uma vaga?" }],
  });
  const primeiro = pedidosIA[0];
  conferir(
    primeiro?.input?.includes?.("Esta é a sua primeira mensagem") ||
      JSON.stringify(primeiro?.input).includes("Esta é a sua primeira mensagem"),
    "a mensagem diz que é a primeira",
  );
  conferir(JSON.stringify(primeiro?.input).includes("A pessoa se chama Raphael"), "a mensagem leva o nome");
  conferir(!String(primeiro?.instructions).includes("Raphael"), "as instruções não têm nada da conversa");
  conferir(botao(r.msgs[0]) === "Publicar vaga grátis", "o botão que a IA escolheu vai junto");
  respostaIA = ia("O Publike funciona em Goiânia, Anápolis e região.");
  await rodar("vocês são de onde?", {
    nome: "Outra Pessoa",
    historico: [{ de: "pessoa", texto: "vocês são de onde?" }],
  });
  conferir(pedidosIA[0]?.instructions === primeiro?.instructions, "as instruções são as mesmas em outra conversa");

  // 15. os botões do começo vão uma vez só
  r = await rodar("vocês são de onde?", { historico: [{ de: "pessoa", texto: "vocês são de onde?" }] });
  conferir(r.msgs[0]?.interactive?.type === "button", "sem saber o que quer: os botões, a primeira vez");
  r = await rodar("vocês são de onde?", { historico: [...comeco, { de: "pessoa", texto: "vocês são de onde?" }] });
  conferir(r.msgs[0]?.type === "text", "os botões não se repetem");

  // 16. o Claude guarda as instruções (o cache)
  modeloEscolhido = "claude-haiku-5-5";
  r = await rodar("vocês são de onde?", { historico: [...comeco, { de: "pessoa", texto: "vocês são de onde?" }] });
  const sistema = pedidosClaude[0]?.system;
  conferir(
    Array.isArray(sistema) && sistema[0]?.cache_control?.type === "ephemeral",
    "o Claude recebe as instruções para guardar",
    sistema?.[0]?.cache_control,
  );
  conferir(r.msgs.length === 1, "o Claude responde");
  modeloEscolhido = "gpt-6-luna";

  // 17. a equipe: pelo botão, de noite, e quando a IA passa
  r = await rodar(
    "Falar com a equipe",
    { pediu_equipe: true, historico: [...comeco, { de: "pessoa", texto: "Falar com a equipe" }] },
    { payload: "a:equipe", agora: new Date("2026-11-18T23:30:00Z") },
  );
  conferir(
    saidas[0]?.p_equipe === true && corpo(r.msgs[0]).includes("amanhã de manhã"),
    "Falar com a equipe, de noite",
    corpo(r.msgs[0]),
  );
  // quem escreve "equipe" (o menu não tem mais o botão; 21/11/2026)
  r = await rodar("Equipe", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "Equipe" }] });
  conferir(saidas[0]?.p_equipe === true && pedidosIA.length === 0, "escreveu equipe: passa para a equipe, sem IA");
  for (const t of ["equipe", "Falar com atendente", "quero falar com alguém", "falar com uma pessoa"])
    conferir(a.pedeAEquipe(t), `pede a equipe: ${t}`);
  for (const t of ["sou atendente e moro no Centro", "tem vaga de atendente?", "a equipe é boa?"])
    conferir(!a.pedeAEquipe(t), `não pede a equipe: ${t}`);
  // os cursos grátis (claude/plano-cursos-gratis.md): quem pede cursos recebe os 3 e o link, sem IA e sem custo
  for (const t of ["cursos", "Curso grátis", "quero fazer um curso", "tem curso de cozinha?", "cursos gratuitos online"])
    conferir(a.pedeCursos(t), `pede cursos: ${t}`);
  for (const t of ["curso de vigilante completo", "sou cozinheira", "fiz curso de excel e moro no Centro"])
    conferir(!a.pedeCursos(t) || t === "curso de vigilante completo", `não pede cursos: ${t}`);
  conferir(!a.pedeCursos("Excel", "Que cursos você fez?"), "o curso respondendo a uma pergunta não é pedido de cursos");
  conferir(
    a.respostaDosCursos("tem curso de cozinha?").trilha === "cozinha" &&
      a.respostaDosCursos("tem curso de cozinha?").texto.includes("Manipulação"),
    "curso de cozinha: a trilha da cozinha",
  );
  conferir(a.respostaDosCursos("cursos").trilha === null, "cursos: os de começo");
  r = await rodar("Cursos", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "Cursos" }] });
  conferir(
    pedidosIA.length === 0 && corpo(r.msgs[0]).includes("Cursos grátis") && JSON.stringify(r.msgs[0]).includes("/cursos"),
    "escreveu cursos: os cursos e o link, sem IA",
    corpo(r.msgs[0]),
  );
  respostaIA = ia(
    "O Publike nunca cobra de quem procura trabalho: não pague nada. Vou pedir para alguém da equipe te responder por aqui.",
    { perfil: "trabalho", acao: "equipe" },
  );
  r = await rodar("me pediram 50 reais para a vaga", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "me pediram 50 reais para a vaga" }],
  });
  conferir(
    saidas[0]?.p_equipe === true && corpo(r.msgs[0]).includes("não pague"),
    "golpe: responde e passa para a equipe",
  );
  conferir(
    JSON.stringify(pedidosIA[0]?.input).includes("alguém responde por aqui em breve"),
    "a IA sabe quando a equipe responde",
  );
  // o aceite pela conversa (23/11/2026, migração 20270915120000): o link de Admin › Esperando
  aceite = {
    data: {
      ok: true,
      contas: [
        { id: "c1", nome: "Padaria Pão Quente", esperando: 3, vagas: [{ titulo: "Atendente", n: 2 }, { titulo: "Padeiro", n: 1 }] },
      ],
    },
    error: null,
  };
  aceites = [];
  r = await rodar(wo.TEXTO_DO_ACEITE, { historico: [{ de: "pessoa", texto: wo.TEXTO_DO_ACEITE }] });
  conferir(
    aceites.length === 1 &&
      corpo(r.msgs[0]).includes("Padaria Pão Quente agora chegam aqui") &&
      corpo(r.msgs[0]).includes("Tem 3 pessoas esperando") &&
      corpo(r.msgs[0]).includes("• Atendente: 2 pessoas") &&
      corpo(r.msgs[0]).includes("PARAR") &&
      botao(r.msgs[0]) === "Ver os candidatos" &&
      !saidas.some((x) => x.p_equipe),
    "aceite pela conversa: liga e diz quem espera",
    corpo(r.msgs[0]),
  );
  aceite = { data: { ok: true, contas: [{ id: "c1", nome: "Loja X", esperando: 0, vagas: [] }] }, error: null };
  r = await rodar("quero receber os candidatos aqui", { historico: [{ de: "pessoa", texto: "quero receber os candidatos aqui" }] });
  conferir(
    corpo(r.msgs[0]).includes("Quando alguém se candidatar, eu aviso por aqui") && botao(r.msgs[0]) === null,
    "aceite sem ninguém esperando: sem botão",
    corpo(r.msgs[0]),
  );
  aceite = { data: { ok: true, contas: [] }, error: null };
  r = await rodar(wo.TEXTO_DO_ACEITE, { historico: [{ de: "pessoa", texto: wo.TEXTO_DO_ACEITE }] });
  conferir(corpo(r.msgs[0]).startsWith("Não achei uma conta"), "aceite sem conta: explica como", corpo(r.msgs[0]));
  aceite = { data: null, error: { code: "PGRST202", message: "sem a função" } };
  aceites = [];
  r = await rodar(wo.TEXTO_DO_ACEITE, { historico: [{ de: "pessoa", texto: wo.TEXTO_DO_ACEITE }] });
  conferir(aceites.length === 1 && r.msgs.length > 0 && !corpo(r.msgs[0]).startsWith("Pronto!"), "aceite sem a migração: segue o de sempre");
  aceite = { data: { ok: true, contas: [] }, error: null };
  conferir(!wo.pedeOsCandidatosAqui("tem vaga de atendente? quero receber o salário de 2 mil"), "não é aceite: procura de vaga");
  conferir(wo.linkDoAceite() === "https://wa.me/556284771907?text=Quero%20receber%20meus%20candidatos%20pelo%20WhatsApp", "o link do aceite");

  r = await rodar("tem vaga de pedreiro?", {
    perfil: "trabalho",
    respostas_hoje: 30,
    historico: [...procurando, { de: "pessoa", texto: "tem vaga de pedreiro?" }],
  });
  // quem procura trabalho não vai para a equipe: as vagas do site (23/11/2026; Marcelo: "ela quer vaga")
  conferir(
    !saidas.some((x) => x.p_equipe) && corpo(r.msgs[0]) === a.LIMITE_DE_QUEM_PROCURA && botao(r.msgs[0]) === "Ver vagas",
    "passou do limite do dia, procura trabalho: as vagas do site, sem a equipe",
    corpo(r.msgs[0]),
  );
  // e depois disso, no mesmo dia, silêncio
  r = await rodar("e de servente?", {
    perfil: "trabalho",
    respostas_hoje: 31,
    historico: [...procurando, { de: "pessoa", texto: "tem vaga de pedreiro?" }, { de: "robo", texto: `${a.LIMITE_DE_QUEM_PROCURA}\n\n[Botão: Ver vagas]` }, { de: "pessoa", texto: "e de servente?" }],
  });
  conferir(r.msgs.length === 0 && !saidas.some((x) => x.p_equipe), "depois do aviso do limite, silêncio", r.msgs);
  // quem contrata: a equipe continua
  r = await rodar("quanto custa o impulso?", {
    perfil: "contratar",
    respostas_hoje: 30,
    historico: [...comeco, { de: "pessoa", texto: "quanto custa o impulso?" }],
  });
  conferir(
    saidas[0]?.p_equipe === true && corpo(r.msgs[0]).startsWith("Para continuar, vou pedir"),
    "passou do limite do dia, quem contrata: a equipe",
    corpo(r.msgs[0]),
  );

  // 18. a mensagem com botão recusada: vai o texto com o link escrito
  falharInterativo = true;
  r = await rodar(
    "Quero contratar",
    { perfil: "contratar", historico: [...comeco, { de: "pessoa", texto: "Quero contratar" }] },
    { payload: "a:contratar" },
  );
  conferir(
    r.msgs[0]?.interactive?.action?.parameters?.url.includes("utm_campaign=atendimento"),
    "o botão leva a origem",
  );
  const texto = r.msgs.find((e) => e.type === "text");
  conferir(corpo(texto).includes("Publicar vaga grátis: https://publike.org/"), "sem o botão, o link escrito", corpo(texto));
  conferir(!String(saidas[0]?.p_texto).includes("[Botão"), "sem o botão, a conversa não marca o botão");
  falharInterativo = false;

  // 19. a IA em silêncio
  respostaIA = ia("", { perfil: "trabalho", acao: "silencio" });
  r = await rodar("hmm entendi agora", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "robo", texto: "Que tal olhar as vagas?" },
      { de: "pessoa", texto: "hmm entendi agora" },
    ],
  });
  conferir(r.msgs.length === 0, "silêncio: sem resposta");

  // 20. o "Boa tarde" recebe "Boa tarde"
  r = await rodar("Boa tarde", { historico: [{ de: "pessoa", texto: "Boa tarde" }] });
  conferir(
    corpo(r.msgs[0]).startsWith("Boa tarde, Raphael! 👋 Aqui é o Publike"),
    "Boa tarde: Boa tarde",
    corpo(r.msgs[0]),
  );
  conferir(
    a.cumprimentoDe(["oi, bom dia!"]) === "Bom dia" && a.cumprimentoDe(["olá"]) === "Oi",
    "o cumprimento da pessoa",
  );

  // 21. a foto de quem ainda não disse o que quer: os botões do começo
  r = await rodar("[a pessoa mandou uma foto]", { historico: [{ de: "pessoa", texto: "[a pessoa mandou uma foto]" }] });
  conferir(
    r.msgs[0]?.interactive?.type === "button" && corpo(r.msgs[0]).startsWith("Oi, Raphael! 👋 Aqui é o Publike"),
    "foto sem saber o que quer: apresentação e os botões",
    corpo(r.msgs[0]),
  );

  // 22. sem a função inteira, as parecidas, ditas como parecidas
  respostaIA = ia("Olha as vagas de motorista de app:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "motorista de app", categoria: "todas", cidade: "", bairro: "" },
  });
  r = await rodar("sou motorista de app", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou motorista de app" }],
  });
  conferir(
    corpo(r.msgs[0]).startsWith("Agora não achei vaga de motorista de app. Olha as vagas de motorista:") &&
      corpo(r.msgs[0]).includes("*Motorista entregador*"),
    "sem a função inteira, a função mais curta, dita assim",
    corpo(r.msgs[0]),
  );
  // a primeira mensagem sem vaga nenhuma leva a apresentação
  respostaIA = ia("Oi, Raphael! Aqui é o Publike. Olha as vagas de pedreiro:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "pedreiro", categoria: "todas", cidade: "Goiânia", bairro: "" },
  });
  semVagaNenhuma = true;
  r = await rodar("tem vaga de pedreiro?", { historico: [{ de: "pessoa", texto: "tem vaga de pedreiro?" }] });
  semVagaNenhuma = false;
  conferir(
    corpo(r.msgs[0]).startsWith(
      "Oi, Raphael! 👋 Aqui é o Publike.\n\nAgora não achei vaga de pedreiro no ar, nem perto de você nem nas cidades em volta.",
    ) &&
      botao(r.msgs[0]) === "Fazer meu currículo" &&
      corpo(r.msgs[0]).includes("deixe o seu *currículo*") &&
      corpo(r.msgs[0]).includes("Ver todas as vagas no ar: https://publike.org/?tipo=vaga&q=pedreiro"),
    "sem vaga na primeira mensagem: apresentação, o currículo e as vagas do site",
    corpo(r.msgs[0]),
  );

  // 22b. sem a função em lugar nenhum, as parecidas, ditas como oportunidades, só com o título da parecida
  respostaIA = ia("Olha as vagas de vigilante:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "vigilante patrimonial", funcoes: ["vigilante patrimonial"], parecidas: ["porteiro"], categoria: "todas", cidade: "Aparecida de Goiânia", bairro: "", fora: "" },
  });
  r = await rodar("sou vigilante patrimonial, moro em aparecida", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou vigilante patrimonial, moro em aparecida" }],
  });
  conferir(
    corpo(r.msgs[0]).startsWith("Agora não achei vaga de vigilante patrimonial no ar. Separei outras vagas que podem combinar com a sua experiência.") &&
      corpo(r.msgs[0]).includes("*Porteiro noturno*") &&
      !corpo(r.msgs[0]).includes("escritório"),
    "as parecidas, claras, sem a vaga de outra função",
    corpo(r.msgs[0]),
  );
  conferir(
    buscas.some((b) => b.p_texto === "vigilante patrimonial" && b.p_raio_km === 100) && buscas.some((b) => b.p_texto === "vigilante"),
    "antes das parecidas, a função longe e a função mais curta",
    buscas.map((b) => `${b.p_texto}/${b.p_raio_km}`),
  );
  // 22a3. o jeito de trabalho (20/11/2026; Marcelo: "entender melhor as nuances de vagas"): "primeiro emprego" e "PCD"
  // não são função; viram filtro
  conferir(
    JSON.stringify(a.jeitoDoTexto("Sou PCD em busca do primeiro emprego, o que der pra mim eu faço")) ===
      JSON.stringify(["sem_experiencia", "pcd", "qualquer"]) &&
      a.funcaoSemJeito("primeiro emprego") === null &&
      a.funcaoSemJeito("diária exatamente") === null &&
      a.funcaoSemJeito("atendimento home office") === "atendimento" &&
      a.funcaoSemJeito("auxiliar de cozinha") === "auxiliar de cozinha" &&
      a.vagaDoJeito({ experiencia: "sem", pcd: "tambem" }, ["sem_experiencia", "pcd"]) &&
      !a.vagaDoJeito({ experiencia: "1_ano" }, ["sem_experiencia"]) &&
      a.vagaDoJeito({ modelo: "remoto" }, ["remoto"]) &&
      !a.vagaDoJeito({ modelo: "presencial" }, ["remoto"]),
    "o jeito de trabalho: do texto, fora da função e o filtro da vaga",
    [a.jeitoDoTexto("Sou PCD em busca do primeiro emprego, o que der pra mim eu faço"), a.funcaoSemJeito("atendimento home office")],
  );
  // 22a3b. "não quero assinar carteira" (10/12/2026: a ajudante que disse isso recebeu três vagas CLT)
  conferir(
    ["Quero como ajudante Não quero assinar carteira", "sem carteira assinada", "não posso ser registrada", "nao quero clt"].every(
      (t) => a.jeitoDoTexto(t).includes("sem_carteira"),
    ) &&
      !a.jeitoDoTexto("quero carteira assinada").includes("sem_carteira") &&
      a.vagaDoJeito({ regime: "diaria" }, ["sem_carteira"]) &&
      a.vagaDoJeito({ regime: "autonomo" }, ["sem_carteira"]) &&
      !a.vagaDoJeito({ regime: "clt" }, ["sem_carteira"]) &&
      !a.vagaDoJeito({ regime: null }, ["sem_carteira"]) &&
      a.funcaoSemJeito("ajudante sem carteira") === "ajudante",
    "sem carteira: do texto e o filtro da vaga",
    ["Quero como ajudante Não quero assinar carteira", "nao quero clt"].map((t) => a.jeitoDoTexto(t)),
  );
  // 22a4. mora fora e a IA não marcou: sem as vagas daqui (20/11/2026, revendo as conversas)
  conferir(
    a.lugarDeFora("auxiliar de cozinha e moro na Zn sp freguesia do ó") === "SP" &&
      a.lugarDeFora("Moro em natal rn rua coração de maria") === "RN" &&
      a.lugarDeFora("Sou Comprador, moro Santa Helena, Lages SC") === "SC" &&
      a.lugarDeFora("Desculpa eu moro no Rio de Janeiro") === "Rio de Janeiro" &&
      a.lugarDeFora("moro em Aparecida de Goiânia, vou a pé se for perto") === null &&
      a.lugarDeFora("sou de Minas mas moro em Goiânia") === null &&
      a.lugarDeFora("moro no setor bueno, se tiver vaga me avisa") === null &&
      a.lugarDeFora("sou cozinheira") === null,
    "o lugar de fora, depois de moro/sou de",
    [a.lugarDeFora("auxiliar de cozinha e moro na Zn sp freguesia do ó"), a.lugarDeFora("moro em Aparecida de Goiânia, vou a pé se for perto")],
  );
  respostaIA = ia("Olha as vagas de auxiliar de cozinha:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "auxiliar de cozinha", funcoes: ["auxiliar de cozinha"], parecidas: [], jeito: [], categoria: "todas", cidade: "", bairro: "", fora: "" },
  });
  r = await rodar("auxiliar de cozinha e moro na Zn sp freguesia do ó", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "auxiliar de cozinha e moro na Zn sp freguesia do ó" }],
  });
  conferir(corpo(r.msgs[0]).includes("ainda não está disponível em SP") && !corpo(r.msgs[0]).includes("/anuncio/"), "mora em SP: sem as vagas de Goiânia", corpo(r.msgs[0]));
  // 22a5. o anúncio para quem procura emprego: a pergunta direto, sem o menu (20/11/2026)
  conferir(
    a.anuncioDeVagas({ tipo: "ad", titulo: "publike.br", texto: "Procurando emprego? Pede vaga pelo WhatsApp." }) &&
      !a.anuncioDeVagas({ tipo: "ad", titulo: "publike.br", texto: "Contratando? Agora a vaga vai pro ar pelo WhatsApp." }) &&
      !a.anuncioDeVagas({ tipo: "ad", titulo: "publike.br", texto: null }),
    "o anúncio de vagas pelo texto",
  );
  r = await rodar("Olá! Posso ter mais informações sobre isso?", {
    origem: { tipo: "ad", titulo: "publike.br", texto: "Procurando emprego? Pede vaga pelo WhatsApp." },
    historico: [{ de: "pessoa", texto: "Olá! Posso ter mais informações sobre isso?" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Me conta o que você faz e o bairro onde mora.*") && !r.msgs[0]?.interactive?.action?.buttons,
    "anúncio de vagas: a pergunta direto, sem o menu",
    corpo(r.msgs[0]),
  );
  // 22a6. "Estou procurando emprego" vindo do anúncio para empresas (25/11/2026: a IA disse "Por aqui eu cuido de quem
  // contrata"): a pergunta pronta, sem a IA, sem mandar para o site
  conferir(
    a.soProcuraEmprego("Estou procurando emprego") &&
      a.soProcuraEmprego("Oi, bom dia! Procuro trabalho") &&
      a.soProcuraEmprego("preciso de um emprego urgente") &&
      a.soProcuraEmprego("Estou desempregada") &&
      a.soProcuraEmprego("Preciso trabalhar") &&
      a.soProcuraEmprego("quero uma vaga") &&
      !a.soProcuraEmprego("Procuro emprego de motorista") &&
      !a.soProcuraEmprego("Estou procurando funcionário") &&
      !a.soProcuraEmprego("Quero contratar"),
    "quem escreve que procura emprego, sem a função",
  );
  respostaIA = ia("Por aqui eu cuido de quem contrata.", {});
  r = await rodar("Estou procurando emprego", {
    origem: { tipo: "ad", titulo: "publike.br", texto: "Contratando? Agora a vaga vai pro ar pelo WhatsApp." },
    historico: [{ de: "pessoa", texto: "Estou procurando emprego" }],
  });
  conferir(
    corpo(r.msgs[0]).startsWith("Pode deixar! 😊") &&
      corpo(r.msgs[0]).includes("*Me conta o que você faz e o bairro onde mora.*") &&
      !corpo(r.msgs[0]).includes("quem contrata"),
    "anúncio de empresas, mas procura emprego: a pergunta pronta",
    corpo(r.msgs[0]),
  );
  conferir(a.LEMBRETE_PERGUNTA.includes("o que você faz e o bairro"), "o lembrete da pergunta repete a pergunta");
  // 22b1. a equipe devolveu com os botões: os três botões do começo de novo, sem a IA (19/11/2026: "dar uma opção pra
  // voltar pra IA com botões novamente")
  respostaIA = ia("não devia ser chamada", { perfil: null, acao: "responder" });
  r = await rodar("", {
    perfil: "trabalho",
    historico: [...procurando, { de: "equipe", texto: "Clique no botão Procuro trabalho." }, { de: "pessoa", texto: "Já cliquei" }],
  }, { retomada: true, comBotoes: true, wamid: "" });
  conferir(
    corpo(r.msgs[0]) === a.VOLTEI_COM_BOTOES &&
      r.msgs[0]?.interactive?.action?.buttons?.length === 3 &&
      pedidosClaude.length === 0 && pedidosIA.length === 0,
    "devolver com os botões: o menu de novo, sem a IA",
    JSON.stringify(r.msgs[0]).slice(0, 300),
  );
  // 22b2. cargo de liderança sem vaga: o mesmo cargo em outro nível da área, antes das parecidas da IA (19/11/2026:
  // "Tem vaga pra coordenador de logística")
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "gerente operacional / supervisor de logística", funcoes: ["gerente operacional", "supervisor de logística"], parecidas: ["porteiro"], categoria: "todas", cidade: "Aparecida de Goiânia", bairro: "", fora: "" },
  });
  r = await rodar("Sou gerente operacional / supervisor de logística moro na vila Maria", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "Sou gerente operacional / supervisor de logística moro na vila Maria" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Coordenador de Logística*") &&
      !corpo(r.msgs[0]).includes("Auxiliar de logística") &&
      !corpo(r.msgs[0]).includes("Porteiro") &&
      corpo(r.msgs[0]).includes("Separei outras vagas que podem combinar"),
    "liderança: o mesmo cargo em outro nível da área",
    corpo(r.msgs[0]),
  );
  conferir(
    a.areaDaLideranca("supervisor de logística") === "logística" &&
      a.areaDaLideranca("auxiliar de cozinha") === null &&
      a.tituloDeLideranca("Coordenador de Logística", "logística") &&
      !a.tituloDeLideranca("Auxiliar de logística", "logística"),
    "a área e o título de liderança",
  );
  // 22b3. "Tem mais vagas" (20/11/2026; Marcelo: "precisa responder melhor algumas perguntas"): as que já foram não vão
  // de novo; sem outra da função, diz que essas são todas, sem o "não achei"
  const jaFoi = `Olha as vagas de motorista perto de você:\n\n• *Motorista entregador* · Setor Bueno\nhttps://publike.org/anuncio/${"2".repeat(36)}`;
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "motorista", funcoes: ["motorista"], parecidas: [], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("Tem mais vagas", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou motorista e moro no setor bueno" }, { de: "robo", texto: jaFoi }, { de: "pessoa", texto: "Tem mais vagas" }],
  });
  conferir(
    !corpo(r.msgs[0]).includes("Motorista entregador") &&
      corpo(r.msgs[0]).includes("Essas que te mandei são todas as vagas de motorista") &&
      !corpo(r.msgs[0]).includes("Agora não achei"),
    "tem mais vagas: a que já foi não vai de novo, e diz que são todas",
    corpo(r.msgs[0]),
  );
  // com parecida: as outras, dizendo que as da função já foram
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "motorista", funcoes: ["motorista"], parecidas: ["porteiro"], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("Tem outras?", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou motorista e moro no setor bueno" }, { de: "robo", texto: jaFoi }, { de: "pessoa", texto: "Tem outras?" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Porteiro noturno*") &&
      !corpo(r.msgs[0]).includes("Motorista entregador") &&
      corpo(r.msgs[0]).includes("As vagas de motorista que estão no ar eu já te mandei"),
    "tem mais vagas: as parecidas, dizendo que as da função já foram",
    corpo(r.msgs[0]),
  );
  conferir(
    a.vagasJaMandadas([{ de: "robo", texto: jaFoi }, { de: "pessoa", texto: "/anuncio/" + "9".repeat(36) }]).size === 1,
    "as vagas já mandadas: só as das respostas do Publike",
  );
  conferir(
    a.repetiuVagas([{ de: "robo", texto: jaFoi }, { de: "pessoa", texto: "Tem mais vagas" }, { de: "robo", texto: jaFoi }]) &&
      !a.repetiuVagas([{ de: "pessoa", texto: "oi" }, { de: "robo", texto: jaFoi }]) &&
      !a.repetiuVagas([{ de: "robo", texto: jaFoi }, { de: "pessoa", texto: "Tem mais vagas" }]),
    "a resposta que repetiu vagas entra no procurar de novo",
  );
  // 22b4. assistente e auxiliar são o mesmo trabalho (20/11/2026: "tem auxiliar administrativo que é correlato de
  // assistente"): vem como a função, antes das parecidas da IA
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "assistente administrativo", funcoes: ["assistente financeiro", "assistente administrativo"], parecidas: ["porteiro"], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("sou assistente financeiro e administrativo, moro no setor bueno", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou assistente financeiro e administrativo, moro no setor bueno" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Auxiliar Administrativo*") &&
      !corpo(r.msgs[0]).includes("Porteiro") &&
      corpo(r.msgs[0]).includes("mesmo tipo de trabalho") &&
      !corpo(r.msgs[0]).includes("Separei outras vagas"),
    "assistente administrativo: as de auxiliar administrativo, como o mesmo trabalho",
    corpo(r.msgs[0]),
  );
  conferir(
    a.funcoesEquivalentes("assistente administrativo").join("|") === "auxiliar administrativo" &&
      a.funcoesEquivalentes("ajudante de cozinha").join("|") === "assistente de cozinha|auxiliar de cozinha" &&
      a.funcoesEquivalentes("motorista").length === 0 &&
      // o mesmo trabalho com outro nome (21/11/2026: "Empregada Doméstica" no ar e "diarista" sem resposta)
      a.funcoesEquivalentes("diarista").includes("empregada") &&
      a.funcoesEquivalentes("doméstica").includes("diarista") &&
      a.funcoesEquivalentes("cuidadora de idosos").includes("cuidador") &&
      // 21/11/2026: estoquista, porteiro, coletor e caixa
      a.funcoesEquivalentes("estoquista").includes("auxiliar de estoque") &&
      a.funcoesEquivalentes("porteiro noturno").includes("agente de portaria") &&
      a.funcoesEquivalentes("coletor de lixo").includes("gari") &&
      a.funcoesEquivalentes("operadora de caixa").includes("caixa") &&
      a.tituloDaFuncao("Agente de Portaria", "agente de portaria") &&
      a.tituloDaFuncao("Operador(a) de caixa (Vaga para mulher)", "operador de caixa") &&
      a.tituloDaFuncao("Empregada Doméstica", "empregada") &&
      a.funcaoSemComplemento("auxiliar de limpeza doméstica") === "auxiliar de limpeza" &&
      a.tituloDaFuncao("Auxiliar de limpeza", "auxiliar de limpeza") &&
      a.funcaoSemComplemento("auxiliar de limpeza") === null &&
      a.funcaoSemComplemento("vigilante patrimonial noturno") === null &&
      a.separarPalavrasColadas("diarista.domestica cuido de idosa") === "diarista domestica cuido de idosa" &&
      a.separarPalavrasColadas("publike.org e ana.souza@gmail.com") === "publike.org e ana.souza@gmail.com",
    "os nomes do mesmo trabalho",
  );
  // 22b5. o jeito que não tem (20/11/2026: "Tem vagas de auxiliar de serviços gerais"): solta o jeito e diz
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "auxiliar de serviços gerais", funcoes: ["auxiliar de serviços gerais"], parecidas: [], jeito: ["diaria"], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("auxiliar de serviços gerais de diária", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "auxiliar de serviços gerais de diária, moro no setor bueno" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Auxiliar de Serviços Gerais*") &&
      corpo(r.msgs[0]).includes("Agora não achei vaga de auxiliar de serviços gerais de diária") &&
      !corpo(r.msgs[0]).includes("currículo"),
    "sem vaga de diária: as de serviços gerais com carteira, dizendo que de diária não tem",
    corpo(r.msgs[0]),
  );
  // 22b5b. "Não tem diária?" de uma diarista que já recebeu a vaga de diarista (22/11/2026; Marcelo: "tem diária sim"):
  // as outras vagas de diária, de outras funções, e não as de carteira da mesma área
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "diarista", funcoes: ["diarista"], parecidas: ["auxiliar de limpeza"], jeito: ["diaria"], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("Não tem diária ?", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "pessoa", texto: "sou diarista, moro no setor bueno" },
      { de: "robo", texto: "Olha as vagas de diarista:\n\n• *Diarista* · Setor Bueno\nhttps://publike.org/w/dd1dd1dd" },
      { de: "pessoa", texto: "Não tem diária ?" },
    ],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Ajudante de obra*") &&
      corpo(r.msgs[0]).includes("As vagas de diarista de diária que estão no ar eu já te mandei. Olha as outras vagas de diária") &&
      !corpo(r.msgs[0]).includes("Auxiliar de limpeza"),
    "diarista que pede diária: as outras vagas de diária, não as de carteira",
    corpo(r.msgs[0]),
  );
  // 22b5c. "Não quero assinar carteira" (10/12/2026: a ajudante recebeu três vagas CLT): serviços gerais só tem com
  // carteira, e ela não recebe essa; recebe as vagas sem carteira de outras funções
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "auxiliar de serviços gerais", funcoes: ["auxiliar de serviços gerais"], parecidas: [], jeito: ["sem_carteira"], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  semCarteiraNoAr = true;
  r = await rodar("Não quero assinar carteira", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "auxiliar de serviços gerais, moro no setor bueno" }, { de: "pessoa", texto: "Não quero assinar carteira" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Pintor autônomo*") &&
      !corpo(r.msgs[0]).includes("*Auxiliar de Serviços Gerais*") &&
      !corpo(r.msgs[0]).includes("CLT*") &&
      corpo(r.msgs[0]).includes("sem carteira assinada"),
    "sem carteira: as vagas sem carteira de outras funções, nenhuma CLT",
    corpo(r.msgs[0]),
  );
  semCarteiraNoAr = false;
  // 22b6. a mesma área, pela lista do Publike: faxineira vê limpeza
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "faxineira", funcoes: ["faxineira"], parecidas: [], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("sou faxineira", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou faxineira, moro no setor bueno" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Auxiliar de limpeza*") && corpo(r.msgs[0]).includes("Separei outras vagas"),
    "faxineira: as vagas da mesma área (limpeza)",
    corpo(r.msgs[0]),
  );
  conferir(
    a.termosDaArea("faxineira").includes("serviços gerais") && a.termosDaArea("astronauta").length === 0,
    "os termos da área",
  );
  // 22b7. nada da função nem parecido: as vagas mais perto, de outras funções, ditas assim
  astronauta = true;
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "astronauta", funcoes: ["astronauta"], parecidas: [], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("sou astronauta", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou astronauta, moro no setor bueno" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Cozinheira*") &&
      corpo(r.msgs[0]).includes("nem parecida. Olha as vagas no ar mais perto de você, de outras funções") &&
      corpo(r.msgs[0]).includes("currículo") &&
      botao(r.msgs[0]) === "Fazer meu currículo",
    "sem nada da função: as mais perto, de outras funções",
    corpo(r.msgs[0]),
  );
  astronauta = false;
  // 22b8. sem a função, com o bairro (20/11/2026: "precisa entender e enviar vagas genéricas mais próximas e ir
  // aumentando o raio"): as mais perto, de todas as funções, do raio menor para o maior, e o pedido da função depois
  respostaIA = ia("Olha as vagas perto do Parque Tremendão:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "", funcoes: [], parecidas: [], jeito: ["qualquer"], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  buscas.length = 0;
  r = await rodar("🎤 moro no setor bueno, não sei qual vaga tá disponível", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "🎤 moro no setor bueno, não sei qual vaga tá disponível" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("Olha as vagas no ar mais perto de você, de todas as funções:") &&
      corpo(r.msgs[0]).includes("*Cozinheira*") &&
      corpo(r.msgs[0]).includes(a.PEDIR_A_FUNCAO_DEPOIS) &&
      buscas[0]?.p_por_distancia === true && buscas[0]?.p_raio_km === 3,
    "sem a função: as vagas mais perto, de todas as funções, começando pelo raio menor",
    `${corpo(r.msgs[0])} ${JSON.stringify(buscas[0])}`,
  );
  // "Ok" depois de pedir a função com outras palavras (antes, ficava sem resposta): vai para a IA
  r = await rodar("Ok", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "pessoa", texto: "🎤 moro no setor bueno, não sei qual vaga tá disponível" },
      { de: "robo", texto: "Beleza! Então me diz qual trabalho você faz ou procura, que eu já te mostro as vagas perto do Setor Bueno." },
      { de: "pessoa", texto: "Ok" },
    ],
  });
  conferir(
    pedidosClaude.length + pedidosIA.length > 0 && corpo(r.msgs[0]).includes("*Cozinheira*"),
    "ok depois de pedir a função: vai para a IA e manda as vagas",
    corpo(r.msgs[0]),
  );
  // a IA ia perguntar a função de novo (a conversa do ww, 20/11/2026): a rede de segurança manda as vagas mais perto
  respostaIA = ia("Beleza! Me diz só qual trabalho você faz ou procura, que eu já te mostro as vagas da região.", {
    perfil: "trabalho",
    acao: "responder",
    busca: { texto: "", funcoes: [], parecidas: [], jeito: [], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("Ok", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "pessoa", texto: "🎤 moro no setor bueno, não sei qual vaga tá disponível" },
      { de: "robo", texto: "Entendi! Me fala só uma coisa: qual trabalho você faz ou procura? Aí eu já mostro as vagas da região." },
      { de: "pessoa", texto: "Sim" },
      { de: "robo", texto: "Beleza! Então me diz qual trabalho você faz ou procura, que eu já te mostro as vagas perto do Setor Bueno." },
      { de: "pessoa", texto: "Ok" },
    ],
  });
  conferir(
    corpo(r.msgs[0]).startsWith("Olha as vagas no ar mais perto de você, de todas as funções:") &&
      corpo(r.msgs[0]).includes("*Cozinheira*") &&
      !corpo(r.msgs[0]).includes("Me diz só qual trabalho"),
    "a IA ia perguntar a função de novo: vão as vagas mais perto",
    corpo(r.msgs[0]),
  );
  // o contexto diz que já perguntou
  conferir(
    JSON.stringify(pedidosClaude.concat(pedidosIA)).includes("Você já perguntou o que ela faz"),
    "o contexto avisa a IA que a função já foi perguntada",
  );
  conferir(
    a.perguntouAFuncao("Beleza! Então me diz qual trabalho você faz ou procura, que eu já te mostro as vagas.") &&
      !a.perguntouAFuncao(`Olha as vagas:\n\n• *Cozinheira*\nhttps://publike.org/anuncio/${"1".repeat(36)}\n\n${a.PEDIR_A_FUNCAO_DEPOIS}`) &&
      !a.perguntouAFuncao("Por nada! Qualquer coisa, é só chamar."),
    "pediu a função: só antes de mandar vaga",
  );

  // 22c. duas funções: a que não tem é dita; a outra, mesmo longe, vem antes de qualquer parecida
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "auxiliar de costura, auxiliar de cozinha", funcoes: ["auxiliar de costura", "auxiliar de cozinha"], parecidas: ["porteiro"], categoria: "todas", cidade: "", bairro: "Jardim América", fora: "" },
  });
  r = await rodar("Trabalho de auxiliar de costura, auxiliar de cozinha", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "Trabalho de auxiliar de costura, auxiliar de cozinha" }],
  });
  conferir(
    corpo(r.msgs[0]).startsWith(
      "Agora não achei vaga de auxiliar de costura. Perto de você não achei vaga de auxiliar de cozinha, mas tem em outras cidades da região:",
    ) &&
      corpo(r.msgs[0]).includes("Centro, Trindade (a 24 km)") &&
      !corpo(r.msgs[0]).includes("Porteiro"),
    "a função pedida longe, antes das parecidas",
    corpo(r.msgs[0]),
  );
  conferir(a.tituloDaFuncao("Costureiro(a)", "costureira") && !a.tituloDaFuncao("Auxiliar de escritório", "auxiliar de costura") && !a.tituloDaFuncao("Auxiliar de cozinha", "cozinheira"), "o título é da função");
  // as siglas (04/12/2026): "auxiliar de TI" não é qualquer auxiliar, e "TI" não acha "cortinas"
  conferir(
    a.tituloDaFuncao("Auxiliar de TI", "auxiliar de TI") && !a.tituloDaFuncao("Auxiliar de limpeza", "auxiliar de TI") &&
      a.tituloDaFuncao("Técnico de informática", "TI") && !a.tituloDaFuncao("Instalador de cortinas", "TI") &&
      a.tituloDaFuncao("Auxiliar de Recursos Humanos", "auxiliar de RH") && !a.tituloDaFuncao("Analista Contábil", "analista de RH"),
    "a sigla da função, inteira ou por extenso",
  );
  conferir(a.termosDaArea("TI").includes("suporte técnico") && a.termosDaArea("analista de SEO").includes("marketing digital"), "a área de TI e a do digital");
  conferir(
    a.termosDaArea("Trabalho na saúde e quero vagas").includes("técnico de enfermagem") &&
      a.termosDaArea("atendente de farmácia").includes("farmácia") && !a.termosDaArea("atendente").includes("farmácia"),
    "a área da saúde",
  );
  conferir(a.funcaoCurta("vigilante patrimonial") === "vigilante" && a.funcaoCurta("auxiliar de cozinha") === null, "a função mais curta");

  // 19b. a cidade fora de onde o Publike funciona: ainda não está disponível, sem buscar
  respostaIA = ia("Olha as vagas de cozinheira em Manaus:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "cozinheira", categoria: "todas", cidade: "", bairro: "", fora: "Manaus" },
  });
  r = await rodar("sou cozinheira e moro em Manaus", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou cozinheira e moro em Manaus" }],
  });
  conferir(
    buscas.length === 0 && corpo(r.msgs[0]).startsWith("O Publike ainda não está disponível em Manaus."),
    "cidade fora: ainda não está disponível, sem vagas daqui",
    corpo(r.msgs[0]),
  );
  // sem como seguir, o Instagram no fim (21/12/2026; Marcelo: "sugira seguir nosso insta"), uma vez por conversa
  conferir(corpo(r.msgs[0]).endsWith(`📲 Siga o Publike no Instagram: vagas novas todo dia, dicas de entrevista e os golpes de vaga para fugir. https://www.instagram.com/publike.br`), "cidade fora: o Instagram no fim", corpo(r.msgs[0]));
  r = await rodar("sou cozinheira e moro em Manaus", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "robo", texto: "Siga: https://www.instagram.com/publike.br" },
      { de: "pessoa", texto: "sou cozinheira e moro em Manaus" },
    ],
  });
  conferir(!corpo(r.msgs[0]).includes("instagram.com"), "o Instagram já foi na conversa: não repete", corpo(r.msgs[0]));

  // 19c. a equipe devolveu a conversa: a última mensagem ("Procuro trabalho") é respondida agora, sem entrar de novo
  r = await rodar(
    "Procuro trabalho",
    {
      historico: [
        { de: "robo", texto: "Certo! Vou pedir para alguém da equipe do Publike te responder por aqui." },
        { de: "pessoa", texto: "Procuro trabalho" },
      ],
    },
    { payload: "a:trabalho", retomada: true },
  );
  conferir(
    entradas[0]?.p_texto === "" && entradas[0]?.p_wamid === null && r.msgs.length === 1 && corpo(r.msgs[0]).includes("Eu te mando as vagas por aqui"),
    "devolvida: responde a última da pessoa sem repetir a mensagem",
    `${JSON.stringify(entradas[0]?.p_texto)} ${corpo(r.msgs[0])}`,
  );

  // 19d. "Ok" depois do "me conta o que você faz e o bairro": a pergunta de novo, clara
  r = await rodar("Ok", {
    perfil: "trabalho",
    historico: [
      ...comeco,
      { de: "pessoa", texto: "Procuro trabalho" },
      { de: "robo", texto: "É grátis, sempre. *Me conta o que você faz e o bairro onde mora*, que eu te mando até 3 vagas por dia por aqui.\n\n[Botão: Ver vagas]" },
      { de: "pessoa", texto: "Ok" },
    ],
  });
  conferir(corpo(r.msgs[0]) === a.PEDIR_FUNCAO_E_BAIRRO, "ok de quem procura, sem vaga no ar: pergunta o que faz e o bairro", corpo(r.msgs[0]));
  // com vaga no ar (20/11/2026: "enviar vagas genéricas mais próximas"): as mais novas, e o pedido depois, sem perguntar
  recentes = true;
  r = await rodar("Ok", {
    perfil: "trabalho",
    historico: [
      ...comeco,
      { de: "pessoa", texto: "Procuro trabalho" },
      { de: "robo", texto: "Que bom! 😊 Eu te mando as vagas por aqui, de graça.\n\n*Me conta o que você faz e o bairro onde mora.*" },
      { de: "pessoa", texto: "Ok" },
    ],
  });
  recentes = false;
  conferir(
    corpo(r.msgs[0]).startsWith("Olha as vagas que entraram no ar agora há pouco, de todas as funções:") &&
      corpo(r.msgs[0]).includes("*Cozinheira*") &&
      corpo(r.msgs[0]).includes(a.PEDIR_FUNCAO_E_BAIRRO_DEPOIS),
    "ok de quem procura, com vaga no ar: as mais novas, e o pedido da função e do bairro depois",
    corpo(r.msgs[0]),
  );

  // "Outras", sem lugar (17/12/2026, a Emy): as 10 primeiras já foram; vêm as seguintes, e não "não achei vaga no ar"
  recentesVarias = true;
  // 9 das 12 do dia já foram: cabem 3, e as 3 primeiras da lista também já tinham ido
  vagasJaEnviadas = 9;
  const foram = Array.from(
    { length: 10 },
    (_, i) => `• *Vaga ${i + 1}*\nhttps://publike.org/anuncio/${(i + 1).toString(16).repeat(8)}${vagaCozinheira.id.slice(8)}`,
  ).join("\n\n");
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "", funcoes: [], parecidas: [], categoria: "todas", cidade: "", bairro: "", fora: "" },
  });
  r = await rodar("Outras", {
    perfil: "trabalho",
    historico: [
      ...comeco,
      { de: "pessoa", texto: "Procuro trabalho" },
      { de: "robo", texto: `Olha as vagas que entraram no ar agora há pouco, de todas as funções:\n\n${foram}` },
      { de: "pessoa", texto: "Outras" },
    ],
  });
  recentesVarias = false;
  vagasJaEnviadas = 0;
  conferir(
    corpo(r.msgs[0]).includes("*Atendente de caixa*") &&
      corpo(r.msgs[0]).includes("*Churrasqueiro*") &&
      !corpo(r.msgs[0]).includes("*Vaga 1*") &&
      !corpo(r.msgs[0]).includes("Agora não achei"),
    "outras, sem lugar: as que já foram saem antes do corte, e vêm as seguintes",
    corpo(r.msgs[0]),
  );

  // 20. o teto do mês: quem procura trabalho, uma mensagem com o link; de novo no dia, nada; quem contrata, normal
  teto = { teto: 5000, enviadas: 5000, economico: true, respondida_hoje: false };
  r = await rodar("sou cozinheira, moro no setor bueno", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
  });
  conferir(
    r.msgs.length === 1 && corpo(r.msgs[0]) === a.ECONOMICO_TRABALHO && botao(r.msgs[0]) === "Ver vagas" && buscas.length === 0 && pedidosIA.length + pedidosClaude.length === 0,
    "teto: uma mensagem com Ver vagas, sem IA e sem busca",
    corpo(r.msgs[0]),
  );
  teto = { ...teto, respondida_hoje: true };
  r = await rodar("e de auxiliar?", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "e de auxiliar?" }] });
  conferir(r.msgs.length === 0, "teto: a segunda no mesmo dia fica sem resposta", r.msgs.map(corpo));
  r = await rodar("Quero contratar", { historico: [{ de: "pessoa", texto: "Quero contratar" }] }, { payload: "a:contratar" });
  conferir(r.msgs.length === 1 && corpo(r.msgs[0]).includes("Para contratar"), "teto: quem contrata segue normal", corpo(r.msgs[0]));
  teto = { teto: 5000, enviadas: 10, economico: false, respondida_hoje: false };

  // a função com vaga que não coube na mensagem não vira "não achei" (21/11/2026)
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "operador de caixa", funcoes: ["operador de caixa", "repositor", "auxiliar de padaria"], categoria: "todas", cidade: "", bairro: "" },
  });
  r = await rodar("já trabalhei de caixa, repositor, auxiliar de padaria", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "já trabalhei de caixa, repositor, auxiliar de padaria" }],
  });
  conferir(
    !corpo(r.msgs[0]).includes("não achei") &&
      /Também tem vaga de (operador de caixa|repositor|auxiliar de padaria): é só me pedir que eu mando\./.test(corpo(r.msgs[0])),
    "a função que não coube: 'também tem', e não 'não achei'",
    corpo(r.msgs[0]),
  );

  // jovem aprendiz (21/11/2026): sem vaga de aprendiz, as de estágio, ditas assim; com vaga de aprendiz, pelo regime
  respostaIA = ia("Vou ver as vagas de jovem aprendiz.", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "jovem aprendiz", funcoes: ["jovem aprendiz"], jeito: ["sem_experiencia"], categoria: "todas", cidade: "", bairro: "" },
  });
  procuras = [];
  r = await rodar("Me interessei na vaga de jovem aprendiz", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "Me interessei na vaga de jovem aprendiz" }],
  });
  await new Promise((x) => setTimeout(x, 20));
  conferir(
    procuras.length === 1 && procuras[0].p_funcoes.join("|") === "jovem aprendiz" && procuras[0].p_quem === "557799255259" && procuras[0].p_origem === "whatsapp",
    "anota a função sem vaga (só a função, a cidade e a conversa)",
    procuras,
  );
  procuras = [];
  conferir(
    corpo(r.msgs[0]).includes("Agora não tem vaga de jovem aprendiz no ar. Olha as de estágio, que também são para quem está começando") &&
      corpo(r.msgs[0]).includes("*Estágio em Direito*") && !corpo(r.msgs[0]).includes("sem experiência"),
    "jovem aprendiz sem vaga: as de estágio",
    corpo(r.msgs[0]),
  );
  semAprendiz = false;
  r = await rodar("Me interessei na vaga de jovem aprendiz", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "Me interessei na vaga de jovem aprendiz" }],
  });
  await new Promise((x) => setTimeout(x, 20));
  conferir(procuras.length === 0, "com vaga, não anota nada", procuras);
  conferir(
    corpo(r.msgs[0]).includes("*Auxiliar administrativo*") && !corpo(r.msgs[0]).includes("Estágio"),
    "jovem aprendiz: a vaga de aprendiz pelo regime, mesmo sem a palavra no título",
    corpo(r.msgs[0]),
  );
  semAprendiz = true;

  // só o jeito, sem a função (21/11/2026: "Freelancer conjunto Vera Cruz II" mostrou outra pessoa freelancer): pergunta
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "freelancer", funcoes: ["freelancer"], parecidas: [], jeito: ["freelance"], categoria: "todas", cidade: "Goiânia", bairro: "Conjunto Vera Cruz II", fora: "" },
  });
  r = await rodar("Freelancer conjunto Vera Cruz II", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "Freelancer conjunto Vera Cruz II" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("Que tipo de trabalho de freelance você procura?") &&
      corpo(r.msgs[0]).includes("garçom, atendente") &&
      !corpo(r.msgs[0]).includes("e o bairro onde mora") &&
      !corpo(r.msgs[0]).includes("publike.org/") &&
      buscas.length === 0,
    "freelance sem função: pergunta a função, sem buscar",
    corpo(r.msgs[0]),
  );
  // a resposta ("garçom") continua de freelance, e o anúncio de quem procura fica fora
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "garçom", funcoes: ["garçom"], parecidas: [], jeito: [], categoria: "todas", cidade: "Goiânia", bairro: "Conjunto Vera Cruz II", fora: "" },
  });
  r = await rodar("garçom", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "pessoa", texto: "Freelancer conjunto Vera Cruz II" },
      { de: "robo", texto: a.perguntaDaFuncao(["freelance"], false) },
      { de: "pessoa", texto: "garçom" },
    ],
  });
  conferir(
    buscas.some((b) => b.p_regime === "freelance") &&
      corpo(r.msgs[0]).includes("*Garçom para eventos*") &&
      !corpo(r.msgs[0]).includes("Sou garçom"),
    "depois da pergunta: garçom de freelance, sem o anúncio de quem procura",
    corpo(r.msgs[0]),
  );
  conferir(
    a.pareceQuemProcura("Sou freelancer, comunicativa, responsável") &&
      a.pareceQuemProcura("Procuro emprego de auxiliar") &&
      a.pareceQuemProcura("Faço diárias de faxina") &&
      !a.pareceQuemProcura("Garçom para eventos") &&
      !a.pareceQuemProcura("Sorveteria contrata atendente"),
    "o anúncio de quem procura trabalho",
  );

  // as parecidas já foram (21/11/2026: "zelador" de novo trouxe estágio e administrativo): diz isso, sem outras funções
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "faxineira", funcoes: ["faxineira"], parecidas: [], jeito: [], categoria: "todas", cidade: "Goiânia", bairro: "Setor Bueno", fora: "" },
  });
  r = await rodar("sou faxineira", {
    perfil: "trabalho",
    historico: [
      ...procurando,
      { de: "pessoa", texto: "sou faxineira, moro no setor bueno" },
      { de: "robo", texto: "Separei outras vagas... • *Auxiliar de limpeza* https://publike.org/w/aaaaaaaa" },
      { de: "pessoa", texto: "tem mais?" },
    ],
  });
  conferir(
    corpo(r.msgs[0]).includes("as parecidas que estão no ar (de limpeza) eu já te mandei") &&
      !corpo(r.msgs[0]).includes("Cozinheira") &&
      !corpo(r.msgs[0]).includes("outras funções"),
    "as parecidas já foram: diz isso, sem vagas de outras funções",
    corpo(r.msgs[0]),
  );
  const regioes = await import("../src/lib/regioes");
  conferir(
    regioes.regiaoDoBairro("Goiânia", "Urias") !== null &&
      regioes.regiaoDoBairro("Goiânia", "Urias") === regioes.regiaoDoBairro("Goiânia", "Setor Urias Magalhães") &&
      regioes.regiaoDoBairro("Goiânia", "Jar") === null,
    "o bairro pelo começo do nome (Urias)",
  );

  // atendente é atendimento ao público (21/11/2026): as de atendente, como o mesmo trabalho, sem o "não achei"
  respostaIA = ia("Olha as vagas:", {
    perfil: "trabalho",
    acao: "buscar_vagas",
    busca: { texto: "atendimento ao público", funcoes: ["atendimento ao público"], parecidas: [], jeito: [], categoria: "todas", cidade: "Goiânia", bairro: "Setor Oeste", fora: "" },
  });
  r = await rodar("atendimento ao público, setor oeste", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "atendimento ao público, setor oeste" }],
  });
  conferir(
    corpo(r.msgs[0]).includes("*Atendente de loja*") &&
      !corpo(r.msgs[0]).includes("não achei") &&
      corpo(r.msgs[0]).includes("mesmo tipo de trabalho"),
    "atendimento ao público: as de atendente, como o mesmo trabalho",
    corpo(r.msgs[0]),
  );
  conferir(
    a.funcoesEquivalentes("atendimento ao público").includes("atendente") &&
      a.funcoesEquivalentes("atendente").includes("atendimento ao público") &&
      !a.funcoesEquivalentes("atendente de caixa").includes("atendente"),
    "atendente e atendimento ao público são o mesmo trabalho",
  );
  // quem não responde vai para o fim da lista, sem sair dela (15/12/2026; a régua do "Para você", pontosDeResposta)
  const antesDaResposta = corpo(r.msgs[0]);
  autoresDasAtendentes = true;
  naoRespondem = new Set(["loja"]);
  r = await rodar("atendimento ao público, setor oeste", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "atendimento ao público, setor oeste" }],
  });
  const comResposta = corpo(r.msgs[0]);
  conferir(
    antesDaResposta.indexOf("*Atendente de loja*") < antesDaResposta.indexOf("*Atendente de balcão*") &&
      comResposta.indexOf("*Atendente de balcão*") >= 0 &&
      comResposta.indexOf("*Atendente de balcão*") < comResposta.indexOf("*Atendente de loja*"),
    "a vaga de quem não responde vai para o fim da lista, sem sair dela",
    comResposta,
  );
  naoRespondem = new Set(["outra"]);
  r = await rodar("atendimento ao público, setor oeste", {
    perfil: "trabalho",
    historico: [...procurando, { de: "pessoa", texto: "atendimento ao público, setor oeste" }],
  });
  conferir(
    corpo(r.msgs[0]).indexOf("*Atendente de loja*") < corpo(r.msgs[0]).indexOf("*Atendente de balcão*"),
    "quem responde (ou não tem as respostas) fica onde estava",
    corpo(r.msgs[0]),
  );
  autoresDasAtendentes = false;
  naoRespondem = new Set();

  // o link curto de quem veio do anúncio: a letra da campanha antes do código (21/11/2026: no fim, ficava estranho)
  conferir(
    a.comCampanhaDoAnuncio("https://publike.org/w/3f9c2b1d\nhttps://publike.org/w/a71e0c44", "ig-whatsapp") ===
      "https://publike.org/i/3f9c2b1d\nhttps://publike.org/i/a71e0c44",
    "link curto do anúncio: /i/código",
  );
  conferir(
    [...a.vagasJaMandadas([{ de: "robo", texto: "publike.org/f/3f9c2b1d e publike.org/w/a71e0c44 e /anuncio/0c1d2e3f-0000-0000-0000-000000000000" }])].join(",") ===
      "3f9c2b1d,a71e0c44,0c1d2e3f",
    "as vagas que já foram, por todos os links",
  );

  // 21. o primeiro currículo de quem conversou nas últimas horas: as vagas pelo WhatsApp (21/11/2026), pela conversa e
  // pelo currículo juntos (04/12/2026; "Trabalho com TI e quero vagas" recebeu três vagas de atendente, 72% pela
  // habilidade "Atendimento ao público")
  const vagasDoCv = [
    { id: "v1", titulo: "Cozinheira", quem: "Restaurante Sabor", bairro: "Setor Bueno", cidade: "Goiânia", nota: 92 },
    { id: "v2", titulo: "Auxiliar de cozinha", quem: "Padaria Sol", bairro: "Jardim América", cidade: "Goiânia", nota: 81 },
    { id: "v3", titulo: "Chapeira", quem: "Lanchonete Boa", bairro: "Centro", cidade: "Goiânia", nota: 74 },
    { id: "v4", titulo: "Copeira", quem: "Hotel X", bairro: "Centro", cidade: "Goiânia", nota: 70 },
  ];
  const cvTi = {
    titulo: "Analista de SEO local e suporte técnico",
    experiencias: [{ cargo: "Analista de apoio à liderança de equipe", onde: "Smart Soluções", fim: null }],
    curso: "Ciência da Computação",
    cursos: ["Informática Básica"],
    habilidades: ["Atendimento ao público", "SEO local", "Suporte básico de hardware e software"],
  };
  const conversaTi = [
    { de: "pessoa", texto: "Trabalho com TI e quero vagas" },
    { de: "robo", texto: "Oi! Vi que você trabalha com TI. Me conta um pouco mais: qual é a sua função e em qual bairro você mora?" },
    { de: "pessoa", texto: "[a pessoa mandou um arquivo]" },
    { de: "robo", texto: "Li o seu currículo! 📄 Olha o que eu entendi: Analista de SEO local e suporte técnico" },
  ];
  let janela: any = { conversa: "c1", numero: "556299990000", na_janela: true };
  let candidatarCv = false;
  let doCurriculoCv: { id: string; titulo: string; status: string }[] = [];
  const bancoCv: any = {
    rpc: async (nome: string, args: any) => {
      if (nome === "servidor_whatsapp_codigo") return { data: janela, error: null };
      if (nome === "servidor_candidaturas_do_curriculo") return { data: doCurriculoCv, error: null };
      if (nome === "servidor_whatsapp_teto") return { data: teto, error: null };
      if (nome === "servidor_whatsapp_vagas_enviadas") return { data: 0, error: null };
      if (nome === "servidor_whatsapp_conversa_ultima") return { data: { situacao: "robo", historico: conversaTi }, error: null };
      if (nome === "servidor_avisos_de_vaga_ligado") return { data: true, error: null };
      if (nome === "servidor_whatsapp_candidatar_ligado") return { data: candidatarCv, error: null };
      saidas.push({ nome, ...args });
      return { data: null, error: null };
    },
  };
  const lugarCv = { cidade: "Goiânia", bairro: "Setor Bueno" };
  const reservaCv = async () => vagasDoCv;
  const testeCv = { cfg, banco: bancoCv, chave: "k" };
  const iaDoCv = (vagas: { n: number; exata: boolean }[]) => ({
    busca: { texto: "suporte técnico", funcoes: ["suporte técnico", "TI"], parecidas: ["help desk"], categoria: "todas", cidade: "", bairro: "", fora: "" },
    vagas,
    abertura: "Separei esta vaga de suporte técnico, que combina com a sua experiência:",
  });

  // a IA lê a conversa e o currículo e escolhe a de suporte técnico
  respostaIA = iaDoCv([{ n: 1, exata: true }]);
  enviados = [];
  saidas = [];
  pedidosIA = [];
  let rcv = await a.mandarVagasDoCurriculo(["62999990000", null], cvTi, lugarCv, reservaCv, testeCv);
  const msgCv = corpo(enviados[0]);
  console.log("\n--- a mensagem das vagas do currículo ---\n" + msgCv + "\n---\n");
  conferir(
    rcv === "enviada" && enviados.length === 1 && msgCv.startsWith(a.PRONTO_O_CURRICULO) &&
      msgCv.includes("Suporte técnico em automação comercial") && !/atendente/i.test(msgCv) && !msgCv.includes("% de match") &&
      msgCv.includes("Quando entrar vaga nova de suporte técnico") && saidas.some((x) => x.nome === "servidor_whatsapp_conversa_saida"),
    "currículo salvo: a vaga da função que ela disse e do currículo, com a promessa do aviso",
    msgCv,
  );
  const pedidosCv = JSON.stringify(pedidosIA);
  conferir(
    pedidosCv.includes("Trabalho com TI e quero vagas") && pedidosCv.includes("Analista de SEO local e suporte técnico") &&
      pedidosCv.includes("Ciência da Computação"),
    "currículo salvo: a IA lê a conversa e o currículo",
  );
  conferir(
    saidas.some((x) => x.nome === "servidor_guardar_procura_whatsapp" && x.p_funcoes?.includes("suporte técnico")),
    "currículo salvo: a busca fica guardada para o aviso de vaga nova",
    saidas.map((x) => x.nome),
  );

  // o interesse que esperava o currículo virou candidatura (22/12/2026, o Matheus): conta antes das vagas
  respostaIA = iaDoCv([]);
  doCurriculoCv = [{ id: "c1fa0375-0000-4000-8000-000000000000", titulo: "Assistente contábil", status: "match" }];
  enviados = [];
  rcv = await a.mandarVagasDoCurriculo(["62999990000"], cvTi, { ...lugarCv, id: "p1" }, reservaCv, testeCv);
  conferir(
    enviados.length === 2 && corpo(enviados[0]).includes("a sua candidatura para *Assistente contábil* foi enviada") &&
      JSON.stringify(enviados[0]).includes("Ver o contato") && corpo(enviados[1]).startsWith(a.PRONTO_O_CURRICULO),
    "currículo salvo: a candidatura que esperava por ele, com o contato, antes das vagas",
    enviados.map(corpo),
  );
  conferir(
    a.candidaturasDoCurriculo([{ titulo: "A", status: "pendente" }]).includes("Eu te aviso aqui") &&
      a.candidaturasDoCurriculo([{ titulo: "A", status: "match" }, { titulo: "B", status: "pendente" }]).includes("*A* e *B*"),
    "as candidaturas do currículo: a comum e mais de uma",
  );
  doCurriculoCv = [];

  // a IA leu tudo e nenhuma combina: diz isso, sem vaga de outra função, com o curso da área
  respostaIA = iaDoCv([]);
  enviados = [];
  rcv = await a.mandarVagasDoCurriculo(["62999990000"], cvTi, lugarCv, reservaCv, testeCv);
  const msgSemCv = corpo(enviados[0]);
  conferir(
    rcv === "sem_vaga" && enviados.length === 1 && msgSemCv.includes("não tem vaga no ar que combine de verdade") &&
      !msgSemCv.includes("/w/") && msgSemCv.includes("/cursos?trilha=tecnologia") && msgSemCv.includes("eu te aviso aqui"),
    "currículo salvo, nenhuma que combine: diz isso, com o curso grátis da área e a promessa",
    msgSemCv,
  );
  console.log("\n--- o currículo salvo sem vaga que combine ---\n" + msgSemCv + "\n---\n");

  // a candidatura pela conversa ligada: o "Quer se candidatar?" com os botões vem depois, com a promessa
  candidatarCv = true;
  respostaIA = iaDoCv([{ n: 1, exata: true }]);
  enviados = [];
  rcv = await a.mandarVagasDoCurriculo(["62999990000"], cvTi, lugarCv, reservaCv, testeCv);
  conferir(
    rcv === "enviada" && enviados.length === 2 && enviados[1].type === "interactive" && corpo(enviados[1]).includes("Quando entrar vaga nova"),
    "currículo salvo com a candidatura pela conversa: os botões depois das vagas",
    enviados.map(corpo),
  );
  candidatarCv = false;

  // sem a IA (sem resposta): as da conta do match
  respostaIA = {};
  enviados = [];
  rcv = await a.mandarVagasDoCurriculo(["62999990000"], cvTi, lugarCv, reservaCv, testeCv);
  conferir(
    rcv === "enviada" && (corpo(enviados[0]).match(/\/w\//g) ?? []).length === 3 && corpo(enviados[0]).startsWith(a.PRONTO_O_CURRICULO),
    "currículo salvo sem a IA: até 3 vagas da conta do match",
    corpo(enviados[0]),
  );
  enviados = [];
  rcv = await a.mandarVagasDoCurriculo(["62999990000"], cvTi, lugarCv, async () => [], testeCv);
  conferir(
    rcv === "sem_vaga" && corpo(enviados[0]) === a.SEM_VAGA_DO_CURRICULO,
    "currículo salvo sem a IA e sem vaga: diz isso",
    corpo(enviados[0]),
  );
  janela = { conversa: "c1", numero: "556299990000", na_janela: false };
  enviados = [];
  rcv = await a.mandarVagasDoCurriculo(["62999990000"], cvTi, lugarCv, reservaCv, testeCv);
  conferir(rcv === "fora_da_janela" && enviados.length === 0, "currículo salvo fora das 24 horas: nada sai");
  janela = { conversa: "c1", numero: "556299990000", na_janela: true };
  teto = { teto: 5000, enviadas: 5000, economico: true, respondida_hoje: false };
  enviados = [];
  rcv = await a.mandarVagasDoCurriculo(["62999990000"], cvTi, lugarCv, reservaCv, testeCv);
  conferir(rcv === "economico" && enviados.length === 0, "currículo salvo no modo econômico: nada sai");
  teto = { teto: 5000, enviadas: 10, economico: false, respondida_hoje: false };

  // a correção das vagas do currículo de antes (04/12/2026): a IA lê a conversa sem a mensagem errada e escolhe de novo
  const antigaCv =
    "Pronto, seu currículo está no Publike! 🎉 Olha as vagas que mais combinam com você agora:\n\n" +
    "*Atendente de farmácia* · Pague Menos\n📍 Setor Bueno, Goiânia · 72% de match\nhttps://publike.org/w/20a6e48d\n\n" +
    "*Atendente de balcão* · JS3\n📍 Capuava, Goiânia · 72% de match\nhttps://publike.org/w/b73b82c6\n\n" +
    "É só abrir e tocar em *Curtir* para se candidatar.";
  conversaTi.push({ de: "robo", texto: antigaCv });
  respostaIA = { ...iaDoCv([{ n: 1, exata: true }]), busca: { ...iaDoCv([]).busca, cidade: "Goiânia" } };
  const corr = await a.correcaoDasVagasDoCurriculo("c1", "Lucas", { banco: bancoCv, chave: "k" });
  console.log("\n--- a correção ---\n" + (corr.ok ? corr.texto : corr.motivo) + "\n---\n");
  conferir(
    corr.ok && corr.texto.startsWith("Oi, Lucas! " + a.MARCA_DA_CORRECAO) && corr.texto.includes("elas não combinam") &&
      corr.texto.includes("Desculpe pelo erro") && corr.texto.includes("/w/5e5e5e5e") && !corr.texto.includes("20a6e48d"),
    "a correção: reconhece o erro e manda a vaga certa",
    corr,
  );
  const pedidoDaCorr = JSON.stringify(pedidosIA.at(-1) ?? {});
  conferir(!pedidoDaCorr.includes("Atendente de farmácia"), "a correção: a IA não lê a mensagem errada", pedidoDaCorr.slice(0, 300));
  conversaTi.push({ de: "robo", texto: corr.ok ? corr.texto : "" });
  const deNovo = await a.correcaoDasVagasDoCurriculo("c1", "Lucas", { banco: bancoCv, chave: "k" });
  conferir(!deNovo.ok && deNovo.motivo.includes("já foi"), "a correção vai uma vez só", deNovo);
  conversaTi.splice(4);

  // --- O currículo pelo WhatsApp (migração 20270902120000) ---------------------------------------------------------
  {
    const cv = await import("../src/lib/curriculo-pelo-whatsapp");
    const M = cv.MARCAS_DO_CURRICULO;
    teto = { teto: 5000, enviadas: 10, economico: false, respondida_hoje: false };
    vagasJaEnviadas = 0;

    // o que pede para montar e o que não
    for (const t of ["currículo", "Quero fazer meu currículo", "não tenho currículo", "me ajuda a montar um currículo", "Não tenho um currículo, e agora?"])
      conferir(cv.querMontarCurriculo(t), `“${t}” pede para montar o currículo`);
    for (const t of ["Tenho currículo", "já enviei meu currículo", "quero mandar meu currículo", "currículo para a vaga de motorista?", "como atualizar o currículo"])
      conferir(!cv.querMontarCurriculo(t), `“${t}” não pede para montar`);
    conferir(cv.querParar("cancelar") && cv.querParar("agora não") && !cv.querParar("trabalhei de caixa"), "o parar");

    // desligado: nada muda (quem escreve "currículo" vai para a IA, como antes)
    cvLigado = false;
    respostaIA = ia("Para fazer o currículo, toque no botão abaixo.", { perfil: "trabalho", link: "curriculo" });
    let r = await rodar("quero fazer meu currículo", { historico: [...comeco, { de: "pessoa", texto: "quero fazer meu currículo" }] });
    conferir(!r.msgs.some((x) => corpo(x).includes("📝")) && pedidosIA.length === 1, "desligado: a IA responde, sem o currículo pelo WhatsApp", r.msgs.map(corpo));
    r = await rodar("Procuro emprego", { historico: [...comeco, { de: "pessoa", texto: "Procuro emprego" }] }, { payload: "a:trabalho" });
    conferir(r.msgs[0]?.interactive?.action?.buttons?.length === 1, "desligado: Procuro emprego só com o botão da equipe");

    cvLigado = true;
    // o botão em "Procuro emprego"
    r = await rodar("Procuro emprego", { historico: [...comeco, { de: "pessoa", texto: "Procuro emprego" }] }, { payload: "a:trabalho" });
    const botoesTrabalho = r.msgs[0]?.interactive?.action?.buttons?.map((b: any) => b.reply.title) ?? [];
    conferir(botoesTrabalho.join("|") === "Falar com a equipe", "ligado: Procuro emprego continua só com o botão da equipe", botoesTrabalho);

    // o começo: pelo botão, sem a IA
    r = await rodar("Montar meu currículo", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "Montar meu currículo" }] }, { payload: "a:cv-montar" });
    conferir(corpo(r.msgs[0]).startsWith(M.passo1) && pedidosIA.length === 0, "o botão começa o passo 1, sem a IA", corpo(r.msgs[0]));
    console.log("\n--- currículo, passo 1 ---\n" + corpo(r.msgs[0]) + "\n---");
    // escrito na primeira mensagem: com o Oi
    r = await rodar("não tenho currículo", { historico: [{ de: "pessoa", texto: "não tenho currículo" }] });
    conferir(corpo(r.msgs[0]).startsWith("Oi, Raphael! 👋 Aqui é o Publike.") && corpo(r.msgs[0]).includes(M.passo1), "“não tenho currículo” começa, com o Oi", corpo(r.msgs[0]));

    const p1 = { de: "robo", texto: cv.TEXTOS_DO_CURRICULO.passo1 };
    const relato = "🎤 quero trabalhar de auxiliar de cozinha, trabalhei uns 2 anos numa lanchonete no Campinas e faço salgado pra vender";
    // passo 1 → a pergunta 1 da IA, com as opções em botões (22/11/2026; Marcelo: "sim" aos botões de múltipla escolha)
    respostaIA = { pergunta: "Na lanchonete, quantos lanches saíam por dia, mais ou menos?", exemplo: "uns 80", opcoes: ["Até 50 por dia", "De 50 a 150", "Mais de 150", "Muitos, muitos mesmo"] };
    r = await rodar(relato, { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }] });
    const m2 = corpo(r.msgs[0]);
    const botoesQ1 = r.msgs[0]?.interactive?.action?.buttons ?? [];
    conferir(
      m2.startsWith(M.pergunta1) && m2.includes("Na lanchonete, quantos lanches") && !m2.includes("_Ex.:") && m2.includes("Toque numa opção"),
      "pergunta 1: uma pergunta, sem o exemplo (as opções mostram)",
      m2,
    );
    conferir(
      botoesQ1.map((b: any) => b.reply.title).join("|") === "Até 50 por dia|De 50 a 150|Mais de 150" && botoesQ1[1]?.reply?.id === "a:cv-op:2",
      "pergunta 1: as opções em botões (até 3, até 20 letras)",
      botoesQ1,
    );
    conferir(pedidosIA.length === 1 && JSON.stringify(pedidosIA[0]).includes("lanchonete") && JSON.stringify(pedidosIA[0]).includes("pergunta 1 de 3"), "a pergunta 1: a IA recebe a conversa");
    console.log("\n--- currículo, pergunta 1 ---\n" + m2 + "\n[" + botoesQ1.map((b: any) => b.reply.title).join("] [") + "]\n---");
    // o toque numa opção responde a pergunta 1; a 2 é livre (sem botões), com o exemplo, e a IA vê a resposta
    const q1 = { de: "robo", texto: `${m2}\n\n[Botões: Até 50 por dia · De 50 a 150 · Mais de 150]` };
    respostaIA = { pergunta: "O que você fazia no dia a dia na lanchonete?", exemplo: "fazia lanche na chapa e fritava porção", opcoes: [] };
    r = await rodar("De 50 a 150", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }, q1, { de: "pessoa", texto: "De 50 a 150" }] }, { payload: "a:cv-op:2" });
    const m3 = corpo(r.msgs[0]);
    conferir(
      m3.startsWith(M.pergunta2) && m3.includes("_Ex.: fazia lanche na chapa e fritava porção._") && !r.msgs[0]?.interactive && m3.includes("Responda do seu jeito"),
      "pergunta 2: livre, com o exemplo, sem botões",
      r.msgs[0],
    );
    conferir(JSON.stringify(pedidosIA[0] ?? {}).includes("De 50 a 150") && JSON.stringify(pedidosIA[0]).includes("pergunta 2 de 3"), "a pergunta 2: a IA vê a resposta da 1");
    // passou das respostas do dia no meio do currículo: o currículo continua (23/11/2026)
    r = await rodar("De 50 a 150", { perfil: "trabalho", respostas_hoje: 30, historico: [...procurando, p1, { de: "pessoa", texto: relato }, q1, { de: "pessoa", texto: "De 50 a 150" }] }, { payload: "a:cv-op:2" });
    conferir(corpo(r.msgs[0]).startsWith(M.pergunta2) && !saidas.some((x) => x.p_equipe), "limite do dia no meio do currículo: continua, sem a equipe", corpo(r.msgs[0]));
    // a resposta da 3: o passo 3, sem a IA
    const q3 = { de: "robo", texto: cv.TEXTOS_DO_CURRICULO.perguntaDoPasso2(3, "Você mexia com o caixa?", false) };
    r = await rodar("sim, fechava o caixa", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }, q3, { de: "pessoa", texto: "sim, fechava o caixa" }] });
    conferir(corpo(r.msgs[0]) === cv.TEXTOS_DO_CURRICULO.passo3 && pedidosIA.length === 0, "pergunta 3 → passo 3, sem a IA", corpo(r.msgs[0]));
    // "cancelar" no meio das perguntas: para
    r = await rodar("cancelar", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }, q1, { de: "pessoa", texto: "cancelar" }] });
    conferir(corpo(r.msgs[0]).startsWith(cv.TEXTOS_DO_CURRICULO.parou), "cancelar numa pergunta: para", corpo(r.msgs[0]));
    // o "oi" e o pedido de vagas no meio não são resposta (27/11/2026; Marcelo testando: "Ola" 5 dias depois, "Tem vagas
    // para analista de sistemas" e "quero ver vagas" viraram as respostas): o atendimento segue e "continuar" retoma
    for (const t of ["Ola", "oi", "Bom dia", "oi tudo bem", "Tem vagas para analista de sistemas", "quero ver vagas", "vagas", "Tem vaga de motorista?", "me manda as vagas"])
      conferir(cv.saiDoCurriculo(t), `“${t}” sai do currículo`);
    for (const t of ["procuro vaga de auxiliar de cozinha, trabalhei 2 anos numa lanchonete", "De 50 a 150", "sim, fechava o caixa", "trabalhei com vendas", "oi, trabalhei 3 anos de caixa no supermercado"])
      conferir(!cv.saiDoCurriculo(t), `“${t}” é resposta`);
    respostaIA = ia("Vou procurar as vagas de analista de sistemas.", { perfil: "trabalho" });
    r = await rodar("quero ver vagas", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }, q1, { de: "pessoa", texto: "quero ver vagas" }] });
    conferir(!corpo(r.msgs[0]).startsWith("📝") && pedidosIA.length >= 1, "“quero ver vagas” numa pergunta: o atendimento responde, sem a próxima pergunta", corpo(r.msgs[0]));
    respostaIA = ia("Oi, Raphael! Que trabalho você procura?", { perfil: "trabalho" });
    r = await rodar("Ola", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: "Ola" }] });
    conferir(!corpo(r.msgs[0]).startsWith("📝"), "“Ola” no passo 1: não vira a resposta", corpo(r.msgs[0]));
    const vagasNoMeio = [...procurando, p1, { de: "pessoa", texto: relato }, q1, { de: "pessoa", texto: "quero ver vagas" }, { de: "robo", texto: "Achei estas vagas de auxiliar de cozinha: …" }];
    r = await rodar("continuar", { perfil: "trabalho", historico: [...vagasNoMeio, { de: "pessoa", texto: "continuar" }] });
    const volta = corpo(r.msgs[0]);
    conferir(volta.startsWith(M.pergunta1) && volta.includes("vamos continuar") && volta.includes("Na lanchonete, quantos lanches") && pedidosIA.length === 0, "“continuar” retoma a pergunta de onde parou", volta);
    r = await rodar("currículo", { perfil: "trabalho", historico: [...vagasNoMeio, { de: "pessoa", texto: "currículo" }] });
    conferir(corpo(r.msgs[0]).startsWith(M.pergunta1), "“currículo” com um pela metade: retoma, não recomeça", corpo(r.msgs[0]));
    r = await rodar("continuar", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "continuar" }] });
    conferir(!corpo(r.msgs[0]).startsWith("📝"), "“continuar” sem currículo pela metade: segue o atendimento", corpo(r.msgs[0]));
    // a IA perguntou o que não pode (estudo): a de sempre
    respostaIA = { pergunta: "Até que ano você estudou na escola?", exemplo: "8ª série", opcoes: [] };
    r = await rodar(relato, { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }] });
    conferir(corpo(r.msgs[0]).includes(cv.PERGUNTAS_DE_SEMPRE[0]), "pergunta de estudo da IA: vão as de sempre", corpo(r.msgs[0]));
    // "ok" no passo 1: a pergunta de novo
    r = await rodar("ok", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: "ok" }] });
    conferir(corpo(r.msgs[0]) === cv.TEXTOS_DO_CURRICULO.passo1DeNovo && pedidosIA.length === 0, "“ok” no passo 1: a pergunta de novo", corpo(r.msgs[0]));
    // o áudio que não virou texto
    r = await rodar("[a pessoa mandou um áudio]", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: "[a pessoa mandou um áudio]" }] });
    conferir(corpo(r.msgs[0]).startsWith(M.passo1) && corpo(r.msgs[0]).includes("não consegui ouvir"), "o áudio sem texto: pede de novo, no mesmo passo", corpo(r.msgs[0]));
    // a foto do currículo que não chegou para ler: segue o currículo, no mesmo passo (e não mais o envio pelo site)
    r = await rodar("[a pessoa mandou uma foto]", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: "[a pessoa mandou uma foto]" }] });
    conferir(
      corpo(r.msgs[0]).startsWith(M.passo1) && corpo(r.msgs[0]).includes("não consegui abrir o seu arquivo") && corpo(r.msgs[0]).includes("*Que trabalho você procura") && !botao(r.msgs[0]),
      "a foto no meio que não abriu: o porquê e a mesma pergunta, no passo 1",
      corpo(r.msgs[0]),
    );

    // passo 2 → passo 3 (sem a IA); o parar
    const p2 = { de: "robo", texto: cv.TEXTOS_DO_CURRICULO.passo2(cv.PERGUNTAS_DE_SEMPRE) };
    const resposta2 = "fazia lanche na chapa e porção, uns 80 pedidos por dia, e fechava o caixa no fim do dia";
    r = await rodar(resposta2, { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }, p2, { de: "pessoa", texto: resposta2 }] });
    conferir(corpo(r.msgs[0]) === cv.TEXTOS_DO_CURRICULO.passo3 && pedidosIA.length === 0, "passo 2 → passo 3, sem a IA", corpo(r.msgs[0]));
    r = await rodar("cancelar", { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }, p2, { de: "pessoa", texto: "cancelar" }] });
    conferir(corpo(r.msgs[0]).startsWith(cv.TEXTOS_DO_CURRICULO.parou), "cancelar no meio: para", corpo(r.msgs[0]));

    // passo 3 → o currículo montado, guardado e a prévia com o botão
    const p3 = { de: "robo", texto: cv.TEXTOS_DO_CURRICULO.passo3 };
    const resposta3 = "terminei o ensino médio, fiz curso de manipulação de alimentos, não tenho carteira, posso de manhã e de tarde";
    const historicoAte3 = [...procurando, p1, { de: "pessoa", texto: relato }, p2, { de: "pessoa", texto: resposta2 }, p3, { de: "pessoa", texto: resposta3 }];
    respostaIA = {
      e_curriculo: true,
      titulo: "Auxiliar de cozinha",
      habilidades: ["Chapa e fritadeira", "Fechamento de caixa", "Salgados"],
      escolaridade: "medio",
      curso: "",
      outros_estudos: [],
      experiencias: [
        { cargo: "Chapeiro", onde: "Lanchonete", inicio: "2024-01", fim: "2025-12", atual: false, descricao: "Lanches na chapa e porções, cerca de 80 pedidos por dia. Fechamento do caixa. Ligue 62 99999-0000." },
        { cargo: "Salgadeira", onde: "Por conta própria", inicio: "", fim: "", atual: true, descricao: "Produção e venda de salgados." },
      ],
      cursos: ["Manipulação de alimentos"],
      cnh: "",
      disponibilidade: ["manha", "tarde"],
      resumo: "Auxiliar de cozinha · cerca de 2 anos em lanchonete · chapa, fritura e caixa · curso de manipulação de alimentos",
    };
    cvGuardados = [];
    r = await rodar(resposta3, { perfil: "trabalho", historico: historicoAte3 });
    const previa = corpo(r.msgs[0]);
    conferir(previa.startsWith(M.previa) && botao(r.msgs[0]) === "Conferir e salvar", "passo 3: a prévia com Conferir e salvar", previa);
    conferir(
      String(r.msgs[0]?.interactive?.action?.parameters?.url ?? "").includes(`/perfil/curriculo?preparado=${"a".repeat(64)}`),
      "o botão abre o formulário com o token",
      r.msgs[0]?.interactive?.action?.parameters?.url,
    );
    conferir(previa.length <= 1000 && previa.includes("*Auxiliar de cozinha*") && previa.includes("Chapeiro – Lanchonete (2 anos)") && previa.includes("Ensino médio completo"), "a prévia: título, experiência com o tempo e estudo", previa);
    conferir(!previa.includes("99999") && !JSON.stringify(cvGuardados[0]?.p_dados ?? {}).includes("99999"), "o contato que a IA pôs sai (prévia e guardado)");
    conferir(cvGuardados.length === 1 && cvGuardados[0].p_dados.titulo === "Auxiliar de cozinha" && cvGuardados[0].p_dados.experiencias.length === 2, "o currículo guardado", cvGuardados[0]);
    const pedidoMontar = JSON.stringify(pedidosIA[0] ?? {});
    conferir(pedidoMontar.includes("Pessoa: 🎤 quero trabalhar") && pedidoMontar.includes("fechava o caixa") && pedidoMontar.includes("manipulação"), "a IA recebe a conversa do currículo toda");
    conferir(!pedidoMontar.includes("Olá") , "a conversa de antes do currículo fica fora");
    console.log("\n--- currículo, a prévia ---\n" + previa + "\n---\n");

    // depois da prévia: "ok" não refaz; a correção refaz
    const pv = { de: "robo", texto: `${previa}\n\n[Botão: Conferir e salvar]` };
    r = await rodar("ok", { perfil: "trabalho", historico: [...historicoAte3, pv, { de: "pessoa", texto: "ok" }] });
    conferir(r.msgs.length === 0 && pedidosIA.length === 0, "“ok” depois da prévia: sem resposta", r.msgs.map(corpo));
    cvGuardados = [];
    r = await rodar("na lanchonete foram 3 anos", { perfil: "trabalho", historico: [...historicoAte3, pv, { de: "pessoa", texto: "na lanchonete foram 3 anos" }] });
    conferir(corpo(r.msgs[0]).startsWith(M.previa) && cvGuardados.length === 1 && JSON.stringify(pedidosIA[0]).includes("foram 3 anos"), "a correção depois da prévia: monta de novo", corpo(r.msgs[0]));
    // o nome (27/11/2026, o Carlos: "Vocês esqueceu de botar meu nome no currículo"): a prévia mostra o nome; quem
    // reclama do nome e não diz qual ouve a pergunta; o nome dito vale no cartão e no PDF
    conferir(previa.includes("*Nome:* ") && previa.includes("O nome veio do seu WhatsApp"), "a prévia mostra o nome do WhatsApp", previa);
    cvGuardados = [];
    r = await rodar("🎤 Vocês esqueceu de botar meu nome no currículo.", { perfil: "trabalho", historico: [...historicoAte3, pv, { de: "pessoa", texto: "🎤 Vocês esqueceu de botar meu nome no currículo." }] });
    conferir(corpo(r.msgs[0]).startsWith("Claro! *Qual é o seu nome completo?*") && corpo(r.msgs[0]).includes(M.previa) && corpo(r.msgs[0]).length <= 1000, "reclamou do nome: pergunta o nome completo, com a prévia", corpo(r.msgs[0]));
    respostaIA = { ...respostaIA, nome: "CARLOS ALBERTO DE SOUZA" };
    cvGuardados = [];
    r = await rodar("meu nome é carlos alberto de souza", { perfil: "trabalho", historico: [...historicoAte3, pv, { de: "pessoa", texto: "meu nome é carlos alberto de souza" }] });
    conferir(corpo(r.msgs[0]).includes("*Nome:* Carlos Alberto de Souza") && !corpo(r.msgs[0]).includes("veio do seu WhatsApp") && cvGuardados[0]?.p_nome === "Carlos Alberto de Souza" && !("nome" in (cvGuardados[0]?.p_dados ?? {})), "o nome dito: na prévia e no cartão, fora dos dados", { previa: corpo(r.msgs[0]), guardado: cvGuardados[0] });
    delete respostaIA.nome;
    // a conversa sem nada de trabalho: volta ao passo 1
    respostaIA = { e_curriculo: false, titulo: "", habilidades: [], escolaridade: "", curso: "", outros_estudos: [], experiencias: [], cursos: [], cnh: "", disponibilidade: [], resumo: "" };
    r = await rodar(resposta3, { perfil: "trabalho", historico: historicoAte3 });
    conferir(corpo(r.msgs[0]) === cv.TEXTOS_DO_CURRICULO.semNada, "nada de trabalho: pede de novo (passo 1)", corpo(r.msgs[0]));

    // as vagas não levam convite: a pergunta vai separada (o robô das filas)
    respostaIA = ia("Olha as vagas de cozinheira perto do Setor Bueno:", {
      perfil: "trabalho",
      acao: "buscar_vagas",
      busca: { texto: "cozinheira", categoria: "todas", cidade: "", bairro: "Setor Bueno" },
    });
    r = await rodar("sou cozinheira, moro no setor bueno", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }] });
    conferir(corpo(r.msgs[0]).includes("/w/11111111") && !corpo(r.msgs[0]).includes("currículo"), "as vagas, sem linha do currículo", corpo(r.msgs[0]));
    // o convite no fim da primeira mensagem de vagas, e só nela (14/12/2026; Marcelo: "poderia ir junto com as vagas, no
    // final"): o canal de vagas no WhatsApp, quando existe, ou o Instagram
    conferir(corpo(r.msgs[0]).endsWith(a.CONVITE_DO_FIM), "o convite no fim das primeiras vagas", corpo(r.msgs[0]));
    const vagasComConvite = { de: "robo", texto: corpo(r.msgs[0]) };
    // um convite por mensagem de vagas, cada um uma vez por conversa: o app (15/12/2026), depois o canal ou o Instagram
    const segundas = a.comConvite("Olha as vagas:\n\nhttps://publike.org/w/22222222", [vagasComConvite]);
    const terceiras = a.comConvite("Mais vagas: https://publike.org/w/33333333", [
      vagasComConvite,
      { de: "robo", texto: segundas },
    ]);
    const comCanal = a.SIGA_DEPOIS !== a.SIGA_NO_INSTAGRAM;
    conferir(
      a.CONVITE_DO_FIM === a.BAIXE_O_APP &&
        a.BAIXE_O_APP.includes(a.LINK_DO_APP) &&
        segundas === `Olha as vagas:\n\nhttps://publike.org/w/22222222\n\n${a.SIGA_DEPOIS}` &&
        terceiras === "Mais vagas: https://publike.org/w/33333333" &&
        (comCanal ||
          a.comConvite("Olha: https://publike.org/w/44444444", [
            { de: "robo", texto: `${a.CONVITE_INSTAGRAM}\n\n[Botão: Seguir no Instagram]` },
          ]) === `Olha: https://publike.org/w/44444444\n\n${a.BAIXE_O_APP}`),
      "o app nas primeiras vagas, o canal ou o Instagram nas seguintes, e cada um uma vez (o Instagram, também depois do convite de antes)",
      [segundas, terceiras],
    );
    conferir(
      a.comConvite("Olha as vagas: /w/1. Me conta o que você faz?", []) ===
        "Olha as vagas: /w/1. Me conta o que você faz?" &&
        a.comConvite(`/w/1 ${"x".repeat(900)}`, []) === `/w/1 ${"x".repeat(900)}` &&
        a.comConvite("Olha as vagas.", []) === "Olha as vagas." &&
        a.comConvite("Olha as vagas: https://publike.org/w/1", []).endsWith(a.CONVITE_DO_FIM) &&
        !a.CONVITE_DO_FIM.includes("?") &&
        !a.SIGA_DEPOIS.includes("?"),
      "o convite só vai com vaga, não vai depois de uma pergunta, não passa de 1.000 letras e não pergunta nada",
    );

    // a pergunta depois das vagas: o "Agora não", o "sim" escrito e o botão
    const pergunta = { de: "robo", texto: `${cv.TEXTOS_DO_CURRICULO.pergunta}\n\n[Botões: Montar meu currículo · Agora não]` };
    r = await rodar("Agora não", { perfil: "trabalho", historico: [...procurando, pergunta, { de: "pessoa", texto: "Agora não" }] }, { payload: "a:cv-nao" });
    conferir(
      corpo(r.msgs[0]).startsWith(cv.TEXTOS_DO_CURRICULO.parou) && corpo(r.msgs[0]).includes("instagram.com/publike.br") && pedidosIA.length === 0,
      "Agora não: tudo bem, com o Instagram, sem a IA",
      corpo(r.msgs[0]),
    );
    r = await rodar("sim", { perfil: "trabalho", historico: [...procurando, pergunta, { de: "pessoa", texto: "sim" }] });
    conferir(corpo(r.msgs[0]).startsWith(M.passo1), "o “sim” escrito à pergunta começa o currículo", corpo(r.msgs[0]));
    r = await rodar("Montar meu currículo", { perfil: "trabalho", historico: [...procurando, pergunta, { de: "pessoa", texto: "Montar meu currículo" }] }, { payload: "a:cv-montar" });
    conferir(corpo(r.msgs[0]).startsWith(M.passo1), "o botão da pergunta começa o currículo");
    // "Qual valor?" depois da oferta: o currículo é grátis, sem a IA e com os botões (26/11/2026, a Cecilia)
    pedidosIA.length = 0;
    r = await rodar("Qual valor?", { perfil: "trabalho", historico: [...procurando, pergunta, { de: "pessoa", texto: "Qual valor?" }] });
    conferir(
      corpo(r.msgs[0]).includes(a.RESPOSTA_DO_PRECO_DO_CURRICULO) && pedidosIA.length === 0 && JSON.stringify(r.msgs[0]).includes("Montar meu currículo"),
      "o preço do currículo: grátis, com os botões",
      corpo(r.msgs[0]),
    );
    for (const t of ["Qual valor?", "quanto custa", "É pago?", "tem alguma taxa?", "é de graça?", "valor?"])
      conferir(a.perguntaDePreco(t), `pergunta de preço: ${t}`);
    for (const t of ["qual o salário?", "quanto paga?", "quero ser caixa", "sim"])
      conferir(!a.perguntaDePreco(t), `não é pergunta de preço: ${t}`);

    // as perguntas guardadas da função: a IA parte delas; sem a IA, vão elas
    cvGuardadas = [
      { pergunta: "Você trabalhava na chapa ou na fritadeira?", exemplo: "nas duas" },
      { pergunta: "Quantos lanches saíam por dia, mais ou menos?", exemplo: "uns 100" },
      { pergunta: "Você montava os pratos ou só preparava?", exemplo: "montava também" },
      { pergunta: "Até que ano você estudou?", exemplo: "8ª série" },
    ];
    cvPerguntasPedidas = [];
    respostaIA = { perguntas: [{ pergunta: "x", exemplo: "" }] };
    r = await rodar(relato, { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }] });
    conferir(cvPerguntasPedidas[0]?.p_cbos?.length > 0, "as perguntas guardadas: pede pelas funções do relato", cvPerguntasPedidas[0]);
    conferir(JSON.stringify(pedidosIA[0] ?? {}).includes("Perguntas que recrutadores daqui fazem") && JSON.stringify(pedidosIA[0]).includes("chapa ou na fritadeira"), "a IA recebe as guardadas como base");
    conferir(corpo(r.msgs[0]).includes("Você trabalhava na chapa ou na fritadeira? _Ex.: nas duas._") && !corpo(r.msgs[0]).includes("estudou"), "a resposta da IA não serviu: vai a guardada (sem a de estudo)", corpo(r.msgs[0]));
    cvGuardadas = null;

    // depois da prévia: o cartão e o PDF
    cvGuardados = [];
    cvTemUltimo = true;
    r = await rodar("cartão", { perfil: "trabalho", historico: [...historicoAte3, pv, { de: "pessoa", texto: "cartão" }] });
    conferir(r.msgs[0]?.type === "image" && String(r.msgs[0]?.image?.link).includes(`/api/curriculo/preparado/${"b".repeat(64)}/cartao`) && r.msgs[0]?.image?.caption === cv.TEXTOS_DO_CURRICULO.cartao, "“cartão”: a imagem pelo link", r.msgs[0]);
    r = await rodar("me manda o PDF", { perfil: "trabalho", historico: [...historicoAte3, pv, { de: "pessoa", texto: "me manda o PDF" }] });
    conferir(r.msgs[0]?.type === "document" && String(r.msgs[0]?.document?.link).endsWith("/pdf") && /^curriculo-raphael/.test(r.msgs[0]?.document?.filename ?? ""), "“PDF”: o documento, com o nome", r.msgs[0]);
    const depoisDoCartao = { de: "robo", texto: cv.TEXTOS_DO_CURRICULO.cartao };
    r = await rodar("pdf", { perfil: "trabalho", historico: [...historicoAte3, pv, { de: "pessoa", texto: "cartão" }, depoisDoCartao, { de: "pessoa", texto: "pdf" }] });
    conferir(r.msgs[0]?.type === "document", "depois do cartão, o PDF também");
    // a IA fala do "Conferir e salvar" (18/12/2026, a Emilly: "Eu enviei meu currículo ontem"): vai o botão do
    // currículo esperando, e não o "Entrar no Publike" em branco nem nenhum
    for (const link of ["entrar", "nenhum"]) {
      respostaIA = ia("Achei o seu currículo! Toque em *Conferir e salvar* aqui embaixo para salvar.", {
        perfil: "trabalho",
        acao: "responder",
        link,
      });
      r = await rodar("Eu enviei meu currículo ontem", {
        perfil: "trabalho",
        historico: [
          ...comeco,
          { de: "robo", texto: "Li o seu currículo! 📄 Olha o que eu entendi: *Jovem aprendiz* Toque em *Conferir e salvar*." },
          { de: "pessoa", texto: "Eu enviei meu currículo ontem" },
        ],
      });
      conferir(
        botao(r.msgs[0]) === cv.TITULO_CONFERIR_E_SALVAR,
        `o currículo esperando: o botão "Conferir e salvar" (a IA escolheu ${link})`,
        r.msgs[0],
      );
    }
    cvTemUltimo = false;
    r = await rodar("cartão", { perfil: "trabalho", historico: [...historicoAte3, pv, { de: "pessoa", texto: "cartão" }] });
    conferir(corpo(r.msgs[0]) === cv.TEXTOS_DO_CURRICULO.semArquivo, "sem currículo montado em 7 dias: monta de novo", corpo(r.msgs[0]));
    conferir(cv.pedeArquivo("cartão") === "cartao" && cv.pedeArquivo("PDF") === "pdf" && cv.pedeArquivo("quero imprimir") === "pdf" && cv.pedeArquivo("trabalhei 3 anos na lanchonete do centro") === null, "o pedido do cartão e do PDF");
    // sem vaga: o convite do currículo diz que dá para montar aqui, falando, com o botão de montar (22/11/2026; Marcelo:
    // "não deveria deixar claro, que pode ser falando?")
    respostaIA = ia("Olha as vagas de pedreiro:", {
      perfil: "trabalho",
      acao: "buscar_vagas",
      busca: { texto: "pedreiro", categoria: "todas", cidade: "Goiânia", bairro: "" },
    });
    semVagaNenhuma = true;
    r = await rodar("tem vaga de pedreiro?", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "tem vaga de pedreiro?" }] });
    semVagaNenhuma = false;
    conferir(
      corpo(r.msgs[0]).includes("Agora não achei vaga de pedreiro") &&
        corpo(r.msgs[0]).includes("Eu monto com você aqui mesmo, *falando*") &&
        !corpo(r.msgs[0]).includes("deixe o seu *currículo*") &&
        r.msgs[0]?.interactive?.action?.buttons?.[0]?.reply?.id === "a:cv-montar",
      "sem vaga, ligado: o currículo aqui, falando, com Montar meu currículo",
      r.msgs[0],
    );
    // o tempo do trabalho
    conferir(cv.tempoDoTrabalho({ inicio: "2024-01", fim: "2025-12", atual: false }, "2026-11") === "2 anos", "24 meses: 2 anos");
    conferir(cv.tempoDoTrabalho({ inicio: "2025-06", fim: "", atual: true }, "2026-11") === "há 1 ano e meio, até hoje", "desde 06/2025: 1 ano e meio, até hoje", cv.tempoDoTrabalho({ inicio: "2025-06", fim: "", atual: true }, "2026-11"));
    conferir(cv.tempoDoTrabalho({ inicio: "2026-05", fim: "2026-10", atual: false }, "2026-11") === "6 meses", "6 meses");

    // --- O arquivo que não virou currículo e o convite do Instagram no meio (25/11/2026, a conversa da Arlete) -----
    const arq = await import("../src/lib/servidor/curriculo-por-arquivo");
    const ac = await import("../src/lib/aceite-da-ia");
    const lc = await import("../src/lib/ia/curriculo-do-arquivo");
    conferir(lc.resumoDoQueE("uma Carteira de Trabalho Digital com dados pessoais e contra") === "uma Carteira de Trabalho Digital", "o que a IA achou: só o nome, sem a descrição", lc.resumoDoQueE("uma Carteira de Trabalho Digital com dados pessoais e contra"));
    conferir(lc.resumoDoQueE("um certificado de curso de informática básica e avançada do senac") === "um certificado de curso de informática básica", "o que a IA achou: até 7 palavras, sem terminar em “e”", lc.resumoDoQueE("um certificado de curso de informática básica e avançada do senac"));
    conferir(lc.resumoDoQueE("uma foto de documento.") === "uma foto de documento" && lc.resumoDoQueE("") === "", "o que a IA achou: o ponto e o vazio");
    conferir(arq.pareceePdf(Buffer.from("%PDF-1.4 x")) && arq.pareceePdf(Buffer.from("\n\r  %PDF-1.7")) && !arq.pareceePdf(Buffer.from("PK\u0003\u0004word/")), "o PDF: o começo, mesmo com bytes soltos antes");
    conferir(arq.emMb(25 * 1024 * 1024) === "25,0 MB" && arq.MAX_PDF === 20 * 1024 * 1024, "o tamanho em MB e o limite de 20 MB");
    // a pergunta de cada passo, tirada da última mensagem
    const q1passo = cv.perguntaDoPasso("passo1", cv.TEXTOS_DO_CURRICULO.passo1);
    conferir(q1passo.startsWith("*Que trabalho você procura") && q1passo.includes("Por exemplo") && !q1passo.includes("📝"), "a pergunta do passo 1", q1passo);
    conferir(cv.perguntaDoPasso("pergunta2", cv.TEXTOS_DO_CURRICULO.perguntaDoPasso2(2, "O que você fazia?", true)) === "O que você fazia?", "a pergunta 2, sem a dica dos botões");
    conferir(cv.perguntaDoPasso("passo3", cv.TEXTOS_DO_CURRICULO.passo3).startsWith("• até que ano"), "a pergunta do passo 3");
    conferir(cv.perguntaDoPasso("passo1", cv.TEXTOS_DO_CURRICULO.passo1DeNovo).startsWith("*Que trabalho você procura"), "o passo 1 de novo: a pergunta de sempre");
    const lembrete = cv.lembreteDoCurriculo("passo1", cv.TEXTOS_DO_CURRICULO.passo1);
    conferir(cv.passoDoCurriculo(lembrete) === "passo1" && lembrete.includes(cv.MARCA_DO_LEMBRETE) && lembrete.includes("*Que trabalho você procura"), "o lembrete do currículo pela metade: o mesmo passo e a mesma pergunta", lembrete);
    console.log("\n--- currículo pela metade (lembrete) ---\n" + lembrete + "\n---");
    const naoE = cv.arquivoNaoLido({ tipo: "nao_e_curriculo", oQueE: "uma carteira de trabalho" }, true);
    conferir(naoE.startsWith("Abri o arquivo, mas ele parece ser uma carteira de trabalho, e não um currículo.") && naoE.includes(cv.OFERTA_DE_MONTAR), "não é currículo: o que parece e a oferta de montar", naoE);
    conferir(cv.arquivoNaoLido({ tipo: "grande", tamanho: "25,0 MB" }, false).includes("(25,0 MB)") && cv.arquivoNaoLido({ tipo: "grande" }, false).includes("no site"), "grande: o tamanho; desligado: o site");
    conferir(cv.passoDoCurriculo(cv.arquivoNoMeioDoCurriculo(null, "pergunta1", cv.TEXTOS_DO_CURRICULO.perguntaDoPasso2(1, "Quantos lanches por dia?", true))) === "pergunta1", "o arquivo no meio: a marca do passo fica");

    const pdfDaArlete = [{ wamid: "wpdf", tipo: "pdf", midia: "midia-pdf", mime: "application/pdf", legenda: null }];
    const naoECurriculo = { e_curriculo: false, o_que_e: "uma carteira de trabalho", titulo: "", habilidades: [], escolaridade: "", curso: "", outros_estudos: [], experiencias: [], cursos: [], cnh: "", disponibilidade: [] };
    const curriculoLido = { e_curriculo: true, o_que_e: "", titulo: "Auxiliar de serviços gerais", habilidades: ["Limpeza"], escolaridade: "medio", curso: "", outros_estudos: [], experiencias: [{ cargo: "Auxiliar de limpeza", onde: "Condomínio", inicio: "2023-01", fim: "2025-06", atual: false, descricao: "Limpeza das áreas comuns." }], cursos: [], cnh: "", disponibilidade: [] };
    const convite = { de: "robo", texto: `${a.CONVITE_INSTAGRAM}\n\n[Botão: Seguir no Instagram]` };
    const aceitouCv = [...procurando, { de: "robo", texto: `${cv.TEXTOS_DO_CURRICULO.pergunta}\n\n[Botões: Montar meu currículo · Agora não]` }, { de: "pessoa", texto: "Sim" }, p1];
    // a Arlete: o convite do Instagram depois do passo 1, e o PDF (que não é currículo) em resposta ao passo 1
    midiasDaVez = pdfDaArlete;
    leituras = [];
    respostaIA = naoECurriculo;
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...aceitouCv, convite, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    const arlete = corpo(r.msgs[0]);
    conferir(
      arlete.startsWith(M.passo1) && arlete.includes("parece ser uma carteira de trabalho") && arlete.includes("*Que trabalho você procura") && !arlete.includes("não consigo abrir") && !arlete.includes("site"),
      "a Arlete: o PDF que não é currículo, no meio do currículo (depois do convite do Instagram): o porquê e o passo 1 de novo",
      arlete,
    );
    conferir(leituras.length === 1 && leituras[0].p_resultado === "outro" && leituras[0].p_motivo.includes("carteira de trabalho") && leituras[0].p_fonte === "pdf", "a leitura fica registrada com o que a IA achou", leituras);
    conferir(aceitesDaIA.at(-1)?.p_origem === "montar" && aceitesDaIA.at(-1)?.p_aviso === ac.AVISO_DA_IA_MONTAR, "o arquivo depois do aviso do passo 1: o aceite fica guardado (montar)", aceitesDaIA);
    console.log("\n--- o PDF que não é currículo, no meio do currículo ---\n" + arlete + "\n---");
    // o PDF que é currículo, no meio: a prévia com o Conferir e salvar (a conversa do currículo acaba ali)
    respostaIA = curriculoLido;
    cvGuardados = [];
    leituras = [];
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...aceitouCv, convite, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    conferir(corpo(r.msgs[0]).includes("Li o seu currículo!") && botao(r.msgs[0]) === "Conferir e salvar" && cvGuardados.length === 1 && leituras[0]?.p_resultado === "curriculo", "o PDF que é currículo, no meio: lido, com o Conferir e salvar", corpo(r.msgs[0]));
    // a resposta escrita depois do convite do Instagram: segue o currículo (a pergunta 1 da IA)
    midiasDaVez = [];
    respostaIA = { pergunta: "No condomínio, você cuidava de quantos andares?", exemplo: "uns 10", opcoes: [] };
    r = await rodar(relato, { perfil: "trabalho", historico: [...aceitouCv, convite, { de: "pessoa", texto: relato }] });
    conferir(corpo(r.msgs[0]).startsWith(M.pergunta1), "o convite do Instagram não quebra o passo: a resposta escrita segue o currículo", corpo(r.msgs[0]));
    conferir(a.mensagemDeLado(a.CONVITE_INSTAGRAM) && a.mensagemDeLado(a.LEMBRETE_SEMPRE) && !a.mensagemDeLado(cv.TEXTOS_DO_CURRICULO.passo1), "as mensagens de lado");
    // fora do currículo, quem procura trabalho (com o aceite já dado): o PDF que não é currículo ouve o porquê, com
    // Montar meu currículo
    aceitaMock = true;
    midiasDaVez = pdfDaArlete;
    respostaIA = naoECurriculo;
    const comVagas = [...procurando, { de: "pessoa", texto: "tem vaga de auxiliar de serviços gerais?" }, { de: "robo", texto: "Achei duas vagas de auxiliar de serviços gerais...\n\nhttps://publike.org/w/11111111" }];
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...comVagas, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    const fora = corpo(r.msgs[0]);
    const botoesFora = r.msgs[0]?.interactive?.action?.buttons?.map((b: any) => b.reply.id) ?? [];
    conferir(fora.startsWith("Abri o arquivo, mas ele parece ser uma carteira de trabalho") && fora.includes(cv.OFERTA_DE_MONTAR) && botoesFora.join("|") === "a:cv-montar|a:cv-nao", "fora do currículo: o porquê, com Montar meu currículo e Agora não", r.msgs[0]);
    console.log("\n--- o PDF que não é currículo, fora do currículo ---\n" + fora + "\n---");
    // o "sim" escrito depois da oferta começa o currículo
    r = await rodar("sim", { perfil: "trabalho", historico: [...comVagas, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }, { de: "robo", texto: `${fora}\n\n[Botões: Montar meu currículo · Agora não]` }, { de: "pessoa", texto: "sim" }] });
    conferir(corpo(r.msgs[0]).startsWith(M.passo1), "o “sim” depois da oferta começa o currículo", corpo(r.msgs[0]));
    // o arquivo grande: o tamanho
    pdfTamanho = 25 * 1024 * 1024;
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...comVagas, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    conferir(corpo(r.msgs[0]).includes("grande demais") && corpo(r.msgs[0]).includes("(25,0 MB)") && leituras.at(-1)?.p_resultado === "grande", "o PDF grande: o tamanho, e a leitura registrada como grande", corpo(r.msgs[0]));
    pdfTamanho = 120_000;
    // o arquivo que não abre como PDF
    pdfComeco = "PK\u0003\u0004";
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...comVagas, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    conferir(corpo(r.msgs[0]).startsWith("Não consegui abrir o seu arquivo agora.") && leituras.at(-1)?.p_motivo?.includes("não abre como PDF"), "o arquivo que não abre como PDF: o porquê fica registrado", leituras.at(-1));
    pdfComeco = "%PDF-1.7\n";
    // o formato que não é foto nem PDF (o Word): não abre, e como mandar
    midiasDaVez = [];
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...comVagas, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    conferir(corpo(r.msgs[0]).startsWith("Esse tipo de arquivo eu não consigo abrir.") && corpo(r.msgs[0]).includes("PDF ou uma foto de cada página"), "o Word: não abre, mande em PDF ou foto", corpo(r.msgs[0]));
    // as leituras do dia acabaram
    midiasDaVez = pdfDaArlete;
    leiturasHoje = 5;
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...comVagas, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    conferir(corpo(r.msgs[0]).includes("por hoje eu já li") || corpo(r.msgs[0]).includes("Por hoje eu já li"), "o limite do dia: amanhã", corpo(r.msgs[0]));
    leiturasHoje = 0;
    midiasDaVez = [];

    // --- O aceite da IA (migração 20271001120000) -----------------------------------------------------------------
    conferir(ac.respostaAoAceite("Pode ler") === "sim" && ac.respostaAoAceite("🎤 pode sim") === "sim" && ac.respostaAoAceite("não, obrigada") === "nao" && ac.respostaAoAceite("o que é isso?") === null, "a resposta escrita ao Posso ler?");
    conferir(ac.querTirarOAceite("sem IA") && ac.querTirarOAceite("Não quero IA!") && ac.querTirarOAceite("tirar o meu aceite") && !ac.querTirarOAceite("sem ia não consigo"), "o “sem IA”");
    conferir(ac.avisoVisto([{ de: "robo", texto: cv.TEXTOS_DO_CURRICULO.passo1 }])?.origem === "montar", "o aviso do passo 1");
    conferir(ac.avisoVisto([{ de: "robo", texto: cv.TEXTOS_DO_CURRICULO.passo1 }, { de: "pessoa", texto: "sem IA" }, { de: "robo", texto: ac.SEM_IA }]) === null, "depois do “sem IA”, o aviso de antes não vale");
    conferir(cv.TEXTOS_DO_CURRICULO.passo1.includes("fora do Brasil") && !cv.TEXTOS_DO_CURRICULO.passo1.includes("Estados Unidos"), "o passo 1 avisa que a IA fica fora do Brasil");
    // o arquivo sem aviso e sem aceite: o "Posso ler?", com os botões, sem ler
    aceitaMock = false;
    midiasDaVez = pdfDaArlete;
    respostaIA = curriculoLido;
    leituras = [];
    aceitesDaIA = [];
    pedidosIA = [];
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...comVagas, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    const idsAceite = r.msgs[0]?.interactive?.action?.buttons?.map((b: any) => b.reply.id) ?? [];
    conferir(corpo(r.msgs[0]) === ac.PERGUNTA_DO_ACEITE && idsAceite.join("|") === "a:ia-sim|a:ia-nao" && leituras.length === 0 && pedidosIA.length === 0 && pedidosClaude.length === 0, "sem aceite e sem aviso: o Posso ler?, sem ler", r.msgs[0]);
    console.log("\n--- o aceite da IA ---\n" + corpo(r.msgs[0]) + "\n[Pode ler] [Não, obrigado]\n---");
    const perguntou = [...comVagas, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }, { de: "robo", texto: `${ac.PERGUNTA_DO_ACEITE}\n\n[Botões: Pode ler · Não, obrigado]` }];
    // o "Pode ler": o aceite guardado e o arquivo que esperava, lido
    cvGuardados = [];
    r = await rodar("Pode ler", { perfil: "trabalho", historico: [...perguntou, { de: "pessoa", texto: "Pode ler" }] }, { payload: "a:ia-sim" });
    conferir(aceitesDaIA.at(-1)?.p_origem === "pode_ler" && corpo(r.msgs[0]).includes("Li o seu currículo!") && cvGuardados.length === 1, "Pode ler: o aceite guardado e o arquivo lido", corpo(r.msgs[0]));
    // o "pode" escrito vale como o botão
    aceitesDaIA = [];
    r = await rodar("pode", { perfil: "trabalho", historico: [...perguntou, { de: "pessoa", texto: "pode" }] });
    conferir(aceitesDaIA.at(-1)?.p_origem === "pode_ler" && corpo(r.msgs[0]).includes("Li o seu currículo!"), "o “pode” escrito vale como o Pode ler", corpo(r.msgs[0]));
    // o "Não, obrigado": não lê, o arquivo é dispensado, e o site sem a IA
    dispensados = 0;
    leituras = [];
    r = await rodar("Não, obrigado", { perfil: "trabalho", historico: [...perguntou, { de: "pessoa", texto: "Não, obrigado" }] }, { payload: "a:ia-nao" });
    conferir(corpo(r.msgs[0]) === ac.SEM_LER && dispensados === 1 && leituras.length === 0 && botao(r.msgs[0]) === "Fazer meu currículo", "Não, obrigado: não lê, e o site", r.msgs[0]);
    // os dois toques (02/12/2026, o Wilson): "Pode ler" e, 5 segundos depois, "Não, obrigado". A leitura já começou: nada
    // de "não li", nem de dispensar o arquivo
    dispensados = 0;
    leituras = [];
    r = await rodar("Não, obrigado", {
      perfil: "trabalho",
      historico: [...perguntou, { de: "pessoa", texto: "Pode ler" }, { de: "pessoa", texto: "Não, obrigado" }],
    }, { payload: "a:ia-nao" });
    conferir(
      corpo(r.msgs[0]) === ac.JA_FOI_LIDO && dispensados === 0 && leituras.length === 0 && r.msgs.length === 1,
      "Pode ler e depois Não, obrigado: diz que já foi para a leitura, sem dispensar",
      r.msgs,
    );
    conferir(
      ac.jaAceitouALeitura([...perguntou, { de: "pessoa", texto: "pode sim" }, { de: "pessoa", texto: "não" }]) &&
        !ac.jaAceitouALeitura([...perguntou, { de: "pessoa", texto: "Não, obrigado" }]) &&
        !ac.jaAceitouALeitura([{ de: "pessoa", texto: "Pode ler" }, { de: "pessoa", texto: "Não, obrigado" }]),
      "o Pode ler de antes: só depois do último Posso ler?",
    );
    // o arquivo depois do "Tenho currículo" (que avisa): o aceite é o envio, sem pergunta
    aceitesDaIA = [];
    const tenho = [...comeco, { de: "pessoa", texto: "Tenho currículo" }, { de: "robo", texto: `${a.PARA_QUEM_TEM_CURRICULO_AQUI}\n\n[Botão: Enviar meu currículo]` }];
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...tenho, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    conferir(aceitesDaIA.at(-1)?.p_origem === "arquivo" && corpo(r.msgs[0]).includes("Li o seu currículo!"), "depois do Tenho currículo: o envio é o aceite, e lê", corpo(r.msgs[0]));
    // responder ao passo 1 (que avisa) é o aceite de montar
    aceitesDaIA = [];
    respostaIA = { pergunta: "Na lanchonete, você ficava no caixa?", exemplo: "às vezes", opcoes: [] };
    r = await rodar(relato, { perfil: "trabalho", historico: [...procurando, p1, { de: "pessoa", texto: relato }] });
    conferir(aceitesDaIA.at(-1)?.p_origem === "montar" && corpo(r.msgs[0]).startsWith(M.pergunta1), "responder ao passo 1: o aceite de montar", aceitesDaIA);
    // "sem IA": tira o aceite
    tirados = 0;
    r = await rodar("sem IA", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "sem IA" }] });
    conferir(tirados === 1 && corpo(r.msgs[0]) === ac.SEM_IA, "sem IA: o aceite sai", corpo(r.msgs[0]));
    // depois do "sem IA", o arquivo pede o aceite de novo (o aviso de antes não vale)
    aceitesDaIA = [];
    r = await rodar("[a pessoa mandou um arquivo]", { perfil: "trabalho", historico: [...tenho, { de: "pessoa", texto: "sem IA" }, { de: "robo", texto: ac.SEM_IA }, { de: "pessoa", texto: "[a pessoa mandou um arquivo]" }] });
    conferir(corpo(r.msgs[0]) === ac.PERGUNTA_DO_ACEITE && aceitesDaIA.length === 0, "depois do sem IA: pede o aceite de novo", corpo(r.msgs[0]));
    midiasDaVez = [];
    aceitaMock = false;
    // "Tenho currículo" com o currículo pelo WhatsApp ligado: manda aqui mesmo (o site fica no botão)
    r = await rodar("Tenho currículo", { historico: [...comeco, { de: "pessoa", texto: "Tenho currículo" }] }, { payload: "a:curriculo" });
    conferir(corpo(r.msgs[0]).startsWith("Ótimo! 😊 Pode mandar aqui mesmo") && botao(r.msgs[0]) === "Enviar meu currículo", "Tenho currículo, ligado: manda aqui mesmo", corpo(r.msgs[0]));
    cvLigado = false;
  }

  // --- Publicar a vaga aqui mesmo (migração 20270914120000) -------------------------------------------------------
  {
    const pn = await import("../src/lib/servidor/publicar-no-whatsapp");
    const vw = await import("../src/lib/vagas-pelo-whatsapp");
    const token = "d".repeat(64);
    const rascunho = { titulo: "Operadora de caixa", descricao: "", categoria: "", regime: "clt", salario: null, salario_ate: null, unidade: "mes", beneficios: [], cidade: "Goiânia", bairro: "Setor Urias Magalhães", quantidade: 1 };
    // a vaga preparada com os botões: pergunta se pode publicar assim, e o salário que faltou sai a combinar
    const preparada = vw.respostaDasVagas({}, [rascunho as any], 1, "", [], { publicarAqui: true });
    conferir(
      preparada.texto.includes("Posso publicar assim?") && preparada.texto.includes("o salário sai como a combinar") && !preparada.texto.includes("Confira, ajuste"),
      "a vaga preparada para publicar aqui",
      preparada.texto,
    );
    const vagaComBotoes = {
      de: "robo",
      texto: `${preparada.texto}\n\n[Botões: Sim, publicar · Conferir no site · Procuro emprego]`,
    };
    const antes = [{ de: "pessoa", texto: "Operadora de caixa, a combinar, Setor Urias Magalhães" }, vagaComBotoes];
    // "Sim, publicar" sem conta e sem o nome lido: pergunta o nome
    paraPublicar = { ligado: true, achou: true, token, rascunho, empresa: null, publicada: false, conta: null, tem_perfil: false };
    publicados = [];
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(corpo(r.msgs[0]) === pn.PERGUNTA_DO_NOME && publicados.length === 0, "sem conta: pergunta o nome da empresa", r.msgs[0]);
    // a resposta do nome publica, com o token da última vaga da conversa
    const comPergunta = [...antes, { de: "pessoa", texto: "Sim, publicar" }, { de: "robo", texto: pn.PERGUNTA_DO_NOME }];
    r = await rodar("Supermercado Bom Preço", { perfil: "contratar", historico: [...comPergunta, { de: "pessoa", texto: "Supermercado Bom Preço" }] });
    conferir(
      publicados.length === 1 && publicados[0].p_nome === "Supermercado Bom Preço" && publicados[0].p_token === token &&
        publicados[0].p_registro?.titulo === "Operadora de caixa" && /^SRID=4326;POINT/.test(publicados[0].p_registro?.local ?? ""),
      "o nome publica a vaga, com as regras do site",
      publicados[0],
    );
    // o nome com telefone: pede de novo (a pergunta segue valendo)
    publicados = [];
    r = await rodar("62 98477-1907", { perfil: "contratar", historico: [...comPergunta, { de: "pessoa", texto: "62 98477-1907" }] });
    conferir(publicados.length === 0 && corpo(r.msgs[0]).includes(pn.MARCA_DA_PERGUNTA_DO_NOME), "nome com telefone: pergunta de novo", r.msgs[0]);
    // com o nome lido no anúncio, o "Sim, publicar" publica direto
    paraPublicar = { ...paraPublicar, empresa: "Padaria Pão Quente" };
    publicados = [];
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(publicados.length === 1 && publicados[0].p_nome === "Padaria Pão Quente", "com o nome lido: publica no toque", publicados[0]);
    // a conta que já tem perfil: publica sem nome
    paraPublicar = { ...paraPublicar, empresa: null, conta: "c", tem_perfil: true };
    publicados = [];
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(publicados.length === 1 && publicados[0].p_nome === "", "conta com perfil: publica sem perguntar", publicados[0]);
    // outra vaga mandada na conversa ficou esperando (21/12/2026, a Toma Pizza mandou duas fotos e tocou no "Sim,
    // publicar" da primeira): depois do "está no ar", o próximo passo da outra, com os botões dela
    const outroToken = "e".repeat(64);
    pendenteSemToken = { ...paraPublicar, token: outroToken, rascunho: { ...rascunho, titulo: "Atendente", bairro: "Buriti Shopping" } };
    publicados = [];
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    const daOutra = r.msgs.find((x: any) => corpo(x).startsWith("Você também mandou a vaga do *Buriti Shopping*."));
    conferir(
      publicados.length === 1 &&
        Boolean(daOutra) &&
        corpo(daOutra).includes("Posso publicar assim?") &&
        (daOutra?.interactive?.action?.buttons ?? []).some((b: any) => b?.reply?.id === `a:publicar:${outroToken}`),
      "a outra vaga que ficou esperando: o próximo passo dela",
      r.msgs.map(corpo),
    );
    // a mesma vaga (o "Sim, publicar" de novo, sem outra esperando): nada a mais
    pendenteSemToken = { ...paraPublicar };
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(!r.msgs.some((x: any) => corpo(x).startsWith("Você também mandou")), "sem outra vaga esperando: nada a mais", r.msgs.map(corpo));
    pendenteSemToken = null;
    // sem o CPF conferido: o site, com o pedido do CPF e o que a pessoa ganha (uma tentativa só, sem repetir)
    semCpf = true;
    publicados = [];
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(
      publicados.length === 1 && corpo(r.msgs[0]).includes("mostrar quem está contratando de verdade") && !corpo(r.msgs[0]).includes("CPF") && botao(r.msgs[0]) === "Conferir e publicar",
      "sem o CPF conferido: o pedido do CPF, com o site",
      r.msgs.map(corpo),
    );
    semCpf = false;
    // "Conferir no site": o link de antes, já preenchido
    r = await rodar("Conferir no site", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Conferir no site" }] }, { payload: `a:conferir:${token}` });
    conferir(String(r.msgs[0]?.interactive?.action?.parameters?.url ?? "").includes(`/publicar?whatsapp=${token}`), "Conferir no site: o link do publicar", r.msgs[0]);
    // sem bairro (30/11/2026, Marcelo: "deveria na conversa"): a pergunta do bairro aqui mesmo, com o site de opção
    paraPublicar = { ...paraPublicar, rascunho: { ...rascunho, bairro: "" } };
    publicados = [];
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(
      publicados.length === 0 &&
        corpo(r.msgs[0]).startsWith("Para publicar aqui mesmo, só falta o bairro") &&
        (r.msgs[0]?.interactive?.action?.buttons ?? []).map((b: any) => b?.reply?.id).join() === `a:conferir:${token}`,
      "sem bairro: a pergunta do bairro na conversa",
      r.msgs[0],
    );
    // sem bairro e sem o tipo de contratação: primeiro o tipo, com os botões, dizendo que depois vem o bairro
    paraPublicar = { ...paraPublicar, rascunho: { ...rascunho, bairro: "", regime: undefined } };
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(
      publicados.length === 0 &&
        corpo(r.msgs[0]).startsWith("Para publicar aqui mesmo, faltam 2 coisas, e você responde por aqui. Primeiro, o tipo de contratação") &&
        corpo(r.msgs[0]).includes("Depois eu pergunto o bairro") &&
        (r.msgs[0]?.interactive?.action?.buttons ?? []).some((b: any) => b?.reply?.id === `a:regime:clt:${token}`),
      "sem bairro e sem o tipo: o tipo primeiro, na conversa",
      r.msgs[0],
    );
    // desligado no Admin: o botão leva ao site
    paraPublicar = { ligado: false };
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(botao(r.msgs[0]) === "Conferir e publicar", "desligado: o link do site", r.msgs[0]);
    // depois dos botões, o que a pessoa completa ("de manhã") ainda é a vaga preparada
    conferir(a.textosDaVagaPreparada([{ de: "robo", texto: pn.botoesDaVagaPreparada(token).map((b) => b.titulo).join(" · ") }]) === null, "só a marca guardada conta como vaga preparada");
    // o anúncio com várias vagas (migração 20270916140000): pergunta se publica as duas, e o botão publica todas
    const caixa = rascunho;
    const vendedor = { ...rascunho, titulo: "Vendedor(a)", bairro: "Setor Campinas" };
    const doLote = vw.respostaDasVagas({}, [caixa as any, vendedor as any], 2, "", [], { publicarAqui: true });
    conferir(
      doLote.texto.includes("Posso publicar as duas assim?") && doLote.texto.includes("Em Vendedor(a), faltou dizer") && !doLote.texto.includes("Confira, ajuste"),
      "o lote preparado para publicar aqui",
      doLote.texto,
    );
    const botoesLote = pn.botoesDoLotePreparado(token, 2);
    conferir(botoesLote[0].titulo === "Sim, publicar as 2" && botoesLote.every((b) => b.titulo.length <= 20) && pn.PAYLOAD_LOTE.exec(botoesLote[0].id)?.[1] === token, "os botões do lote");
    const antesLote = [{ de: "pessoa", texto: "[a pessoa mandou uma foto]" }, { de: "robo", texto: `${doLote.texto}\n\n[Botões: Sim, publicar as 2 · Conferir no site · Procuro emprego]` }];
    paraPublicar = { ligado: true, achou: true, token, rascunho, empresa: "Loja Boa", publicada: false, conta: null, tem_perfil: false };
    publicados = [];
    pedidosDoLote = [];
    restantesDoLote = 1;
    tokensDoLoteMock = ["e".repeat(64)];
    r = await rodar("Sim, publicar as 2", { perfil: "contratar", historico: [...antesLote, { de: "pessoa", texto: "Sim, publicar as 2" }] }, { payload: `a:lote:${token}` });
    conferir(
      publicados.length === 2 && publicados[0].p_nome === "Loja Boa" && pedidosDoLote.length === 1 && pedidosDoLote[0].p_token === token,
      "Sim, publicar as 2: publica as duas",
      publicados.map((x) => x.p_token),
    );
    // o toque numa vaga sozinha não publica o resto do lote
    publicados = [];
    pedidosDoLote = [];
    r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
    conferir(publicados.length === 1 && pedidosDoLote.length === 0, "Sim, publicar de uma vaga: só ela");
    restantesDoLote = 0;
    tokensDoLoteMock = [];
    // "Conferir no site" do lote: a página do lote
    r = await rodar("Conferir no site", { perfil: "contratar", historico: [...antesLote, { de: "pessoa", texto: "Conferir no site" }] }, { payload: `a:conferir_lote:${token}` });
    conferir(String(r.msgs[0]?.interactive?.action?.parameters?.url ?? "").includes(`/publicar/whatsapp/${token}`), "Conferir no site do lote: a página do lote", r.msgs[0]);
    // o lugar perguntado na conversa (migração 20270916150000): a foto da Hering, com uma vaga sem lugar e a outra com
    // o shopping sem a cidade
    {
      const titulos = (e: any) => (e?.interactive?.action?.buttons ?? []).map((b: any) => b?.reply?.title);
      const hering = [
        { ...rascunho, titulo: "Operador de caixa", bairro: "", cidade: "" },
        { ...rascunho, titulo: "Vendedor(a)", bairro: "Passeio das Águas", cidade: "" },
      ];
      const juntas = vw.lugarDoLote(hering as any);
      conferir(juntas.every((v: any) => v.bairro === "Passeio das Águas" && v.cidade === ""), "o lugar do lote: a vaga sem lugar fica com o das outras", juntas);
      const pergunta = vw.respostaDasVagas({}, juntas as any, 2, "", [], { perguntarLugar: true });
      conferir(
        pergunta.texto.includes("só falta a cidade: Passeio das Águas fica em qual cidade?") && !pergunta.texto.includes("faltou dizer o bairro") && vw.MARCA_DO_LUGAR.test(pergunta.texto),
        "a pergunta do lugar: só a cidade",
        pergunta.texto,
      );
      const comPergunta = (texto: string) => [
        { de: "pessoa", texto: "[a pessoa mandou uma foto]" },
        { de: "robo", texto: `${pergunta.texto}\n\n[Botões: Conferir no site · Procuro emprego]` },
        { de: "pessoa", texto },
      ];
      // "Goiânia": completa as duas e vem o "Sim, publicar as 2"
      vagasDoLugar = juntas.map((r: any, i: number) => ({ token: String(i + 1).repeat(64), rascunho: r }));
      lugarLigado = true;
      pedidosDoLugar = [];
      r = await rodar("Goiânia", { perfil: "contratar", historico: comPergunta("Goiânia") });
      conferir(
        corpo(r.msgs[0]).startsWith("Anotado! ✅") && corpo(r.msgs[0]).includes("Posso publicar as duas assim?") &&
          titulos(r.msgs[0])[0] === "Sim, publicar as 2" && r.msgs[0]?.interactive?.action?.buttons?.[0]?.reply?.id === `a:lote:${"1".repeat(64)}` &&
          pedidosDoLugar.at(-1)?.p_cidade === "Goiânia" && vagasDoLugar.every((v) => v.rascunho.cidade === "Goiânia"),
        "o lugar respondido: as vagas completas, com o Sim, publicar as 2",
        corpo(r.msgs[0]),
      );
      // sem a cidade no lugar respondido: pergunta a cidade (e continua marcando a pergunta)
      vagasDoLugar = hering.map((r: any, i: number) => ({ token: String(i + 1).repeat(64), rascunho: { ...r, bairro: "", cidade: "" } }));
      const geral = vw.respostaDasVagas({}, vagasDoLugar.map((v) => v.rascunho) as any, 2, "", [], { perguntarLugar: true });
      conferir(geral.texto.includes("só falta o lugar: em que bairro e cidade fica o trabalho?"), "a pergunta do lugar: o bairro e a cidade", geral.texto);
      r = await rodar("Passeio das Águas", {
        perfil: "contratar",
        historico: [{ de: "robo", texto: `${geral.texto}\n\n[Botões: Conferir no site · Procuro emprego]` }, { de: "pessoa", texto: "Passeio das Águas" }],
      });
      conferir(
        corpo(r.msgs[0]).includes("só falta a cidade: Passeio das Águas fica em qual cidade?") && vw.MARCA_DO_LUGAR.test(corpo(r.msgs[0])) &&
          titulos(r.msgs[0]).join(" · ") === "Conferir no site · Procuro emprego" && r.msgs[0]?.interactive?.action?.buttons?.[0]?.reply?.id === `a:conferir_lote:${"1".repeat(64)}`,
        "o bairro sem a cidade: pergunta a cidade",
        corpo(r.msgs[0]),
      );
      // o que não é lugar segue o atendimento de sempre (sem gravar nada)
      pedidosDoLugar = [];
      respostaIA = ia("Pode me dizer o bairro e a cidade do trabalho?");
      r = await rodar("não sei ainda", { perfil: "contratar", historico: comPergunta("não sei ainda") });
      conferir(!corpo(r.msgs[0]).startsWith("Anotado") && pedidosDoLugar.every((x) => !x.p_bairro && !x.p_cidade), "não é lugar: segue normal", corpo(r.msgs[0]));
      // uma vaga só, sem lugar: "Setor Bueno, Goiânia" e vem o "Sim, publicar"
      vagasDoLugar = [{ token: "7".repeat(64), rascunho: { ...rascunho, bairro: "", cidade: "" } }];
      r = await rodar("Setor Bueno, Goiânia", {
        perfil: "contratar",
        historico: [{ de: "robo", texto: vw.perguntaDoLugar([vagasDoLugar[0].rascunho]) }, { de: "pessoa", texto: "Setor Bueno, Goiânia" }],
      });
      conferir(
        corpo(r.msgs[0]).includes("Posso publicar assim?") && titulos(r.msgs[0])[0] === "Sim, publicar" &&
          r.msgs[0]?.interactive?.action?.buttons?.[0]?.reply?.id === `a:publicar:${"7".repeat(64)}` && vagasDoLugar[0].rascunho.bairro === "Setor Bueno",
        "uma vaga: o lugar respondido e o Sim, publicar",
        corpo(r.msgs[0]),
      );
      // 03/12/2026, a MYSHOP: na pergunta da cidade, tocou em "Conferir no site" e escreveu a cidade depois do link; o
      // link não muda o passo, e a cidade completa a vaga (antes: a IA dizia "Goiânia anotado!" sem gravar)
      // (um bairro de mais de uma cidade: o Pedro Ludovico, só de Goiânia, já leva a cidade)
      vagasDoLugar = [{ token: "7".repeat(64), rascunho: { ...rascunho, bairro: "Jardim América", cidade: "" } }];
      respostaIA = ia("Pronto, Goiânia anotado!");
      r = await rodar("Goiania", {
        perfil: "contratar",
        historico: [
          { de: "robo", texto: vw.perguntaDoLugar([vagasDoLugar[0].rascunho]) },
          { de: "pessoa", texto: "Conferir no site" },
          { de: "robo", texto: "Aqui você confere tudo, muda o que precisar e publica. É grátis e leva um minuto." },
          { de: "pessoa", texto: "Goiania" },
        ],
      });
      conferir(
        corpo(r.msgs[0]).includes("Posso publicar assim?") && vagasDoLugar[0].rascunho.cidade === "Goiânia",
        "a cidade escrita depois do link do site completa a vaga",
        corpo(r.msgs[0]),
      );
      // sem a função no banco: não responde pelo lugar (segue normal)
      lugarLigado = "sem";
      vagasDoLugar = [{ token: "7".repeat(64), rascunho: { ...rascunho, bairro: "", cidade: "" } }];
      respostaIA = ia("Certo!");
      r = await rodar("Setor Bueno, Goiânia", {
        perfil: "contratar",
        historico: [{ de: "robo", texto: vw.perguntaDoLugar([vagasDoLugar[0].rascunho]) }, { de: "pessoa", texto: "Setor Bueno, Goiânia" }],
      });
      conferir(!corpo(r.msgs[0]).startsWith("Anotado"), "sem a função do lugar: segue normal", corpo(r.msgs[0]));
      lugarLigado = true;
      vagasDoLugar = [];

      // o lugar de fora (25/11/2026, a ANPE: "barueri sp" e "SÃO PAULO" viravam Goiânia)
      const fora = await import("../src/lib/fora-da-regiao");
      vagasDoLugar = [{ token: "7".repeat(64), rascunho: { ...rascunho, bairro: "", cidade: "" } }];
      pedidosDoLugar = [];
      r = await rodar("barueri sp", {
        perfil: "contratar",
        historico: [{ de: "robo", texto: vw.perguntaDoLugar([vagasDoLugar[0].rascunho]) }, { de: "pessoa", texto: "barueri sp" }],
      });
      conferir(
        corpo(r.msgs[0]).includes("*Barueri (SP)*") && corpo(r.msgs[0]).includes("não consigo publicar") && vw.MARCA_DO_LUGAR.test(corpo(r.msgs[0])) &&
          pedidosDoLugar.some((x) => x.p_fora === "Barueri (SP)") && vagasDoLugar[0].rascunho.fora === "Barueri (SP)" && !vagasDoLugar[0].rascunho.cidade,
        "o lugar de fora: explica e marca a vaga",
        corpo(r.msgs[0]),
      );
      // depois, o lugar daqui troca o de fora e vem o "Sim, publicar"
      r = await rodar("Setor Bueno, Goiânia", {
        perfil: "contratar",
        historico: [{ de: "robo", texto: fora.textoForaDaRegiao("Barueri (SP)") }, { de: "pessoa", texto: "Setor Bueno, Goiânia" }],
      });
      conferir(
        corpo(r.msgs[0]).includes("Posso publicar assim?") && titulos(r.msgs[0])[0] === "Sim, publicar" && pedidosDoLugar.some((x) => x.p_trocar) &&
          vagasDoLugar[0].rascunho.bairro === "Setor Bueno" && vagasDoLugar[0].rascunho.cidade === "Goiânia" && !vagasDoLugar[0].rascunho.fora,
        "a vaga de fora com o lugar daqui: troca e publica",
        corpo(r.msgs[0]),
      );
      // o bairro já veio e falta a cidade: "SÃO PAULO" é de fora (não a Vila São Paulo, em Goiânia)
      vagasDoLugar = [{ token: "7".repeat(64), rascunho: { ...rascunho, bairro: "barueri sp", cidade: "" } }];
      pedidosDoLugar = [];
      r = await rodar("SÃO PAULO", {
        perfil: "contratar",
        historico: [{ de: "robo", texto: vw.perguntaDoLugar([vagasDoLugar[0].rascunho]) }, { de: "pessoa", texto: "SÃO PAULO" }],
      });
      conferir(
        corpo(r.msgs[0]).includes("*São Paulo (SP)*") && !pedidosDoLugar.some((x) => x.p_cidade === "Goiânia") && vagasDoLugar[0].rascunho.cidade !== "Goiânia",
        "a cidade de fora na pergunta da cidade: não vira Goiânia",
        corpo(r.msgs[0]),
      );
      // "Goiás": pergunta a cidade de novo
      // (um bairro de mais de uma cidade: o Setor Bueno, só de Goiânia, já leva a cidade)
      vagasDoLugar = [{ token: "7".repeat(64), rascunho: { ...rascunho, bairro: "Jardim América", cidade: "" } }];
      r = await rodar("Goiás", {
        perfil: "contratar",
        historico: [{ de: "robo", texto: vw.perguntaDoLugar([vagasDoLugar[0].rascunho]) }, { de: "pessoa", texto: "Goiás" }],
      });
      conferir(corpo(r.msgs[0]).startsWith("Em qual cidade") && vw.MARCA_DO_LUGAR.test(corpo(r.msgs[0])), "só o estado: pergunta a cidade", corpo(r.msgs[0]));
      vagasDoLugar = [];
    }

    // o "Sim, publicar" da vaga de fora que saiu como daqui (a da ANPE): não publica, explica
    {
      const anpe = { ...rascunho, titulo: "Atendente de restaurante", bairro: "barueri sp", cidade: "Goiânia" };
      paraPublicar = { ligado: true, achou: true, token, rascunho: anpe, empresa: "ANPE", publicada: false, conta: null, tem_perfil: false };
      publicados = [];
      r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
      conferir(publicados.length === 0 && corpo(r.msgs[0]).includes("*Barueri (SP)*"), "a vaga de fora nunca é publicada", corpo(r.msgs[0]));
    }

    // o tipo de contratação na conversa (migração 20270926120000): o anúncio não dizia, e o "Sim, publicar" parava
    {
      const semTipo = { ...rascunho, regime: "" };
      const fluxo = (texto: string, extra: any[] = []) => [...antes, { de: "pessoa", texto: "Sim, publicar" }, ...extra, { de: "pessoa", texto }];
      paraPublicar = { ligado: true, achou: true, token, rascunho: semTipo, empresa: "Padaria Pão Quente", publicada: false, conta: null, tem_perfil: false };
      publicados = [];
      r = await rodar("Sim, publicar", { perfil: "contratar", historico: [...antes, { de: "pessoa", texto: "Sim, publicar" }] }, { payload: `a:publicar:${token}` });
      const tituloDosBotoes = r.msgs[0]?.interactive?.action?.buttons?.map((b: any) => b?.reply?.title) ?? [];
      conferir(
        publicados.length === 0 && corpo(r.msgs[0]) === pn.PERGUNTA_DO_REGIME && tituloDosBotoes.join(" · ") === "Com carteira (CLT) · Diária · Outro tipo" &&
          r.msgs[0]?.interactive?.action?.buttons?.[0]?.reply?.id === `a:regime:clt:${token}` && tituloDosBotoes.every((t: string) => t.length <= 20),
        "sem o tipo de contratação: a pergunta, com os botões",
        r.msgs[0],
      );
      const pergunta = { de: "robo", texto: `${pn.PERGUNTA_DO_REGIME}

[Botões: Com carteira (CLT) · Diária · Outro tipo]` };
      // o botão guarda o tipo e publica
      regimes = [];
      r = await rodar("Com carteira (CLT)", { perfil: "contratar", historico: fluxo("Com carteira (CLT)", [pergunta]) }, { payload: `a:regime:clt:${token}` });
      conferir(
        regimes.length === 1 && regimes[0].p_regime === "clt" && regimes[0].p_token === token && publicados.length === 1 && publicados[0].p_registro?.regime === "clt",
        "o botão do tipo: guarda e publica",
        { regimes, publicados },
      );
      // "Outro tipo": pergunta qual
      paraPublicar = { ...paraPublicar, rascunho: semTipo };
      publicados = [];
      regimes = [];
      r = await rodar("Outro tipo", { perfil: "contratar", historico: fluxo("Outro tipo", [pergunta]) }, { payload: `a:regime:outro:${token}` });
      conferir(corpo(r.msgs[0]) === pn.PERGUNTA_DO_OUTRO_REGIME && regimes.length === 0 && publicados.length === 0, "Outro tipo: pergunta qual", corpo(r.msgs[0]));
      // escrito depois da pergunta: "é estágio" guarda e publica (sem o token: o último anúncio da conversa)
      const outro = { de: "robo", texto: pn.PERGUNTA_DO_OUTRO_REGIME };
      r = await rodar("é estágio", { perfil: "contratar", historico: fluxo("é estágio", [pergunta, { de: "pessoa", texto: "Outro tipo" }, outro]) });
      conferir(
        regimes.length === 1 && regimes[0].p_regime === "estagio" && regimes[0].p_token === null && publicados.length === 1,
        "o tipo escrito: guarda e publica",
        { regimes, publicados, msg: corpo(r.msgs[0]) },
      );
      // "não" para a carteira: pergunta qual, com a lista
      paraPublicar = { ...paraPublicar, rascunho: semTipo };
      publicados = [];
      regimes = [];
      r = await rodar("não", { perfil: "contratar", historico: fluxo("não", [pergunta]) });
      conferir(corpo(r.msgs[0]).startsWith("Para publicar, só falta o tipo de contratação: qual é?") && regimes.length === 0, "não: pergunta qual", corpo(r.msgs[0]));
      // "sim" para a carteira: CLT
      r = await rodar("sim", { perfil: "contratar", historico: fluxo("sim", [pergunta]) });
      conferir(regimes[0]?.p_regime === "clt" && publicados.length === 1, "sim para a carteira: CLT e publica", { regimes, publicados });
      // sem conta e sem o nome: depois do tipo, a pergunta do nome (o tipo fica guardado)
      paraPublicar = { ...paraPublicar, rascunho: semTipo, empresa: null };
      publicados = [];
      regimes = [];
      r = await rodar("Com carteira (CLT)", { perfil: "contratar", historico: fluxo("Com carteira (CLT)", [pergunta]) }, { payload: `a:regime:clt:${token}` });
      conferir(
        regimes.length === 1 && publicados.length === 0 && corpo(r.msgs[0]) === pn.PERGUNTA_DO_NOME && paraPublicar.rascunho.regime === "clt",
        "o tipo e depois o nome",
        corpo(r.msgs[0]),
      );
      // o lote: o tipo vale para as vagas do anúncio, e o botão publica todas
      paraPublicar = { ...paraPublicar, rascunho: semTipo, empresa: "Loja Boa" };
      publicados = [];
      regimes = [];
      regimeN = 2;
      restantesDoLote = 1;
      tokensDoLoteMock = ["e".repeat(64)];
      r = await rodar("Com carteira (CLT)", { perfil: "contratar", historico: fluxo("Com carteira (CLT)", [pergunta]) }, { payload: `a:regime:clt:${token}` });
      conferir(publicados.length === 2, "o tipo no lote: publica as duas", publicados.length);
      regimeN = 1;
      restantesDoLote = 0;
      tokensDoLoteMock = [];
    }

    // --- O convite com a vaga pronta e a resposta escrita (01/12/2026; Marcelo, com a Isidória Pneus: "o chat não está
    // funcionando após esse momento"). Antes: a IA respondia com o publicar em branco, o "Bom dia" ouvia "Estou por
    // aqui!", o "ok" ficava sem resposta, e a localização ouvia "Por aqui eu não consigo publicar"
    {
      const cvw = await import("../src/lib/servidor/convites-whatsapp");
      const ids = (e: any) => (e?.interactive?.action?.buttons ?? []).map((b: any) => b?.reply?.id);
      const borracheiro = { ...rascunho, titulo: "Borracheiro", bairro: "", cidade: "Goiânia", regime: "clt" };
      const convite = {
        de: "robo",
        texto: cvw.textoDoConviteDoModelo("Isidória Pneus", "Borracheiro · CLT · Local: Goiânia", "publicar?convite=abc", "https://publike.org"),
      };
      const depoisDoConvite = (texto: string) => ({ perfil: "contratar", historico: [convite, { de: "pessoa", texto }] });
      const comVaga = (r2: any) => {
        paraPublicar = { ligado: true, achou: true, token, rascunho: r2, empresa: "Isidória Pneus", publicada: false, conta: null, tem_perfil: false };
        vagasDoLugar = [{ token, rascunho: r2 }];
      };
      lugarLigado = true;
      comVaga(borracheiro);
      // o "sim" e o "pode publicar" escritos valem o botão "Publicar a vaga": falta o bairro, e vem a pergunta (sem a IA)
      for (const t of ["Sim", "Pode publicar!", "Está certo, pode", "Publicar a vaga"]) {
        publicados = [];
        r = await rodar(t, depoisDoConvite(t));
        conferir(
          corpo(r.msgs[0]).startsWith("Para publicar aqui mesmo, só falta o bairro") && pedidosIA.length + pedidosClaude.length === 0 && publicados.length === 0,
          `convite: "${t}" escrito vale o botão (a pergunta do bairro)`,
          corpo(r.msgs[0]),
        );
      }
      // o "ok" no convite só confirma que leu: o próximo passo da vaga, com os botões (não publica)
      r = await rodar("Ok", depoisDoConvite("Ok"));
      conferir(
        corpo(r.msgs[0]).startsWith("A vaga de *Borracheiro* está quase pronta.") && vw.MARCA_DO_LUGAR.test(corpo(r.msgs[0])) &&
          ids(r.msgs[0])[0] === `a:conferir:${token}` && pedidosIA.length + pedidosClaude.length === 0,
        "convite: o ok ouve o próximo passo, com os botões",
        corpo(r.msgs[0]),
      );
      // o "Bom dia": o próximo passo da vaga, e não o "Estou por aqui!"
      r = await rodar("Bom dia", depoisDoConvite("Bom dia"));
      conferir(
        corpo(r.msgs[0]).startsWith("Bom dia, Raphael! 😊 A vaga de *Borracheiro* está quase pronta.") && vw.MARCA_DO_LUGAR.test(corpo(r.msgs[0])) &&
          pedidosIA.length + pedidosClaude.length === 0,
        "convite: o bom dia volta à vaga",
        corpo(r.msgs[0]),
      );
      // o bairro escrito logo depois do convite completa a vaga, com o "Sim, publicar"
      r = await rodar("Fica no Setor Campinas", depoisDoConvite("Fica no Setor Campinas"));
      conferir(
        corpo(r.msgs[0]).startsWith("Anotado! ✅") && ids(r.msgs[0])[0] === `a:publicar:${token}` && vagasDoLugar[0].rascunho.bairro === "Setor Campinas",
        "convite: o bairro escrito completa a vaga",
        corpo(r.msgs[0]),
      );
      comVaga(borracheiro);
      // a pergunta: a IA responde, e o próximo passo vai junto, com os botões da vaga (e não o publicar em branco)
      respostaIA = ia("O Publike é um site grátis de vagas de Goiânia. Vimos o anúncio de vocês no Instagram.", { perfil: "contratar", link: "publicar" });
      r = await rodar("Quem é?", depoisDoConvite("Quem é?"));
      const pedidoDaIA = JSON.stringify(pedidosIA[0] ?? pedidosClaude[0] ?? {});
      conferir(
        r.msgs.length === 1 && corpo(r.msgs[0]).startsWith("O Publike é um site grátis") && corpo(r.msgs[0]).includes("A vaga de *Borracheiro* está quase pronta") &&
          vw.MARCA_DO_LUGAR.test(corpo(r.msgs[0])) && ids(r.msgs[0])[0] === `a:conferir:${token}` && !botao(r.msgs[0]) &&
          pedidoDaIA.includes("já preparou a vaga de *Borracheiro*"),
        "convite: a IA responde e o próximo passo vai junto, com os botões da vaga",
        { msg: corpo(r.msgs[0]), ids: ids(r.msgs[0]) },
      );
      // sem o "?", a pergunta não vira o bairro (depois do convite, só o que mostra que é lugar)
      comVaga(borracheiro);
      respostaIA = ia("Aqui é o Publike, um site grátis de vagas de Goiânia.", { perfil: "contratar" });
      r = await rodar("Quem é você", depoisDoConvite("Quem é você"));
      conferir(
        !corpo(r.msgs[0]).startsWith("Anotado") && vagasDoLugar[0].rascunho.bairro === "" && vw.MARCA_DO_LUGAR.test(corpo(r.msgs[0])),
        "convite: “Quem é você” não vira o bairro",
        { msg: corpo(r.msgs[0]), bairro: vagasDoLugar[0].rascunho.bairro },
      );
      // o que vale como sim, como "ok", e o que não vale
      const oferta1 = (t: string) => vw.respostaAOferta(t);
      for (const [t, esperado] of [
        ["sim", "sim"],
        ["Sim, pode publicar a vaga de borracheiro", "sim"],
        ["Pode", "sim"],
        ["Está certo", "sim"],
        ["Tá bom", "sim"],
        ["Ok", "ok"],
        ["👍", "ok"],
        ["Ok obrigada", "ok"],
        ["Bom dia", null],
        ["Ok, vou ver depois", null],
        ["Pode publicar? Quanto custa?", null],
        ["Pode publicar, mas o salário é 2000", null],
        ["Quero saber mais", null],
        ["Não", null],
      ] as const)
        conferir(oferta1(t) === esperado, `a resposta à oferta: "${t}" é ${esperado}`, oferta1(t));
      conferir(vw.recusaAVaga("Não, obrigado") && vw.recusaAVaga("Já contratamos") && vw.recusaAVaga("não estamos contratando"), "recusa: não, já contratamos");
      conferir(!vw.recusaAVaga("Não sei o bairro") && !vw.recusaAVaga("Sim"), "recusa: não sei o bairro e sim não são recusa");
      // a vaga já preenchida (04/12/2026: o Bob's, "Vagas encerradas", foi para a equipe)
      conferir(
        ["Vagas encerradas", "A vaga já foi preenchida", "Já contratamos, obrigada", "vaga fechada", "Não estamos contratando no momento", "Já preenchemos a vaga"].every(
          (t) => vw.vagaJaPreenchida(t) && vw.recusaAVaga(t),
        ) && !vw.vagaJaPreenchida("Não") && !vw.vagaJaPreenchida("A vaga é CLT") && !vw.vagaJaPreenchida("A vaga já foi preenchida?"),
        "a vaga já preenchida",
      );
      // "Não, obrigado": só a resposta, sem insistir
      respostaIA = ia("Tudo bem! Se precisar, é só chamar.", { perfil: "contratar" });
      r = await rodar("Não, obrigado", depoisDoConvite("Não, obrigado"));
      conferir(r.msgs.length === 1 && corpo(r.msgs[0]) === "Tudo bem! Se precisar, é só chamar.", "convite: o não ouve só a resposta", r.msgs.map(corpo));

      // a pergunta do bairro (o lembrete): o "ok" e o "pode publicar" perguntam de novo, uma vez, com a localização
      const doLugar = {
        de: "robo",
        texto: `Oi, Raphael! A vaga de *Borracheiro* que eu preparei ainda não foi ao ar.\n\n${vw.perguntaDoLugar([borracheiro as any])}\n\n[Botões: Conferir no site · Procuro emprego]`,
      };
      const naPergunta = (texto: string, antes: any[] = [doLugar]) => ({ perfil: "contratar", historico: [...antes, { de: "pessoa", texto }] });
      r = await rodar("ok", naPergunta("ok"));
      conferir(
        corpo(r.msgs[0]).startsWith("Combinado! Para publicar aqui mesmo, só falta o bairro") && corpo(r.msgs[0]).includes("localização") &&
          ids(r.msgs[0])[0] === `a:conferir:${token}`,
        "o ok na pergunta do bairro: a pergunta de novo",
        corpo(r.msgs[0]),
      );
      const combinado = { de: "robo", texto: `${corpo(r.msgs[0])}\n\n[Botões: Conferir no site · Procuro emprego]` };
      r = await rodar("ok", naPergunta("ok", [doLugar, { de: "pessoa", texto: "ok" }, combinado]));
      conferir(r.msgs.length === 0, "o ok de novo: sem repetir a pergunta", r.msgs.map(corpo));
      r = await rodar("Pode publicar", naPergunta("Pode publicar"));
      conferir(corpo(r.msgs[0]).startsWith("Combinado!") && pedidosIA.length + pedidosClaude.length === 0, "pode publicar na pergunta do bairro: a pergunta de novo, sem a IA", corpo(r.msgs[0]));
      // o bairro falado (o áudio vira "🎤 …")
      r = await rodar("🎤 Fica no Setor Campinas", naPergunta("🎤 Fica no Setor Campinas"));
      conferir(
        corpo(r.msgs[0]).startsWith("Anotado! ✅") && vagasDoLugar[0].rascunho.bairro === "Setor Campinas",
        "o bairro falado, sem o 🎤",
        { msg: corpo(r.msgs[0]), bairro: vagasDoLugar[0].rascunho.bairro },
      );
      comVaga(borracheiro);
      // a localização: o bairro do ponto (antes: "Por aqui eu não consigo publicar")
      r = await rodar("[a pessoa mandou uma localização]", naPergunta("[a pessoa mandou uma localização]"), { local: { lat: -16.6655, lng: -49.2875 } });
      conferir(
        corpo(r.msgs[0]).startsWith("Anotado! ✅") && vagasDoLugar[0].rascunho.bairro === "Setor Campinas" && ids(r.msgs[0])[0] === `a:publicar:${token}`,
        "a localização na pergunta do bairro: o bairro do ponto",
        { msg: corpo(r.msgs[0]), vaga: vagasDoLugar[0] },
      );

      // "Posso publicar assim?": o "sim", o "ok" e o "👍" escritos publicam, com o nome do convite
      const completa = { ...borracheiro, bairro: "Setor Campinas" };
      comVaga(completa);
      const pronta = vw.respostaDasVagas({}, [completa as any], 1, "Anotado! ✅", [], { publicarAqui: true });
      const oferta = { de: "robo", texto: `${pronta.texto}\n\n[Botões: Sim, publicar · Conferir no site · Procuro emprego]` };
      for (const t of ["sim", "Ok", "👍", "Pode sim, obrigada"]) {
        publicados = [];
        r = await rodar(t, { perfil: "contratar", historico: [oferta, { de: "pessoa", texto: t }] });
        conferir(
          publicados.length === 1 && publicados[0].p_token === token && publicados[0].p_nome === "Isidória Pneus",
          `Posso publicar assim? + "${t}": publica`,
          { publicados, msg: corpo(r.msgs[0]) },
        );
      }
      publicados = [];
      r = await rodar("Ok, vou ver depois", { perfil: "contratar", historico: [oferta, { de: "pessoa", texto: "Ok, vou ver depois" }] });
      conferir(publicados.length === 0, "Ok, vou ver depois: não publica", publicados);
      // a vaga do convite com mais de 24 horas: o "sim" acha a vaga pela busca de 30 dias
      semTokenAchaNada = true;
      publicados = [];
      r = await rodar("sim", { perfil: "contratar", historico: [oferta, { de: "pessoa", texto: "sim" }] });
      conferir(publicados.length === 1 && publicados[0].p_token === token, "a vaga com mais de 24 horas: o sim escrito publica", { publicados, msg: corpo(r.msgs[0]) });

      // a pergunta do nome: "ok" e "bom dia" não são o nome; o nome falado sai sem o 🎤 (e acha a vaga de mais de 24 horas)
      paraPublicar = { ...paraPublicar, empresa: null };
      const nomeP = { de: "robo", texto: pn.PERGUNTA_DO_NOME };
      publicados = [];
      r = await rodar("ok", { perfil: "contratar", historico: [nomeP, { de: "pessoa", texto: "ok" }] });
      conferir(publicados.length === 0 && corpo(r.msgs[0]) === pn.PERGUNTA_DO_NOME_DE_NOVO, "o ok na pergunta do nome: pergunta de novo", corpo(r.msgs[0]));
      r = await rodar("Bom dia", { perfil: "contratar", historico: [nomeP, { de: "pessoa", texto: "Bom dia" }] });
      conferir(publicados.length === 0, "o bom dia na pergunta do nome não é o nome", publicados);
      r = await rodar("🎤 Isidória Pneus", { perfil: "contratar", historico: [nomeP, { de: "pessoa", texto: "🎤 Isidória Pneus" }] });
      conferir(publicados.length === 1 && publicados[0].p_nome === "Isidória Pneus", "o nome falado, sem o 🎤", publicados[0]?.p_nome);
      // o tipo escrito numa vaga do convite com mais de 48 horas: sem o token, o banco não acha; com o da vaga pendente, guarda e publica
      paraPublicar = { ...paraPublicar, empresa: "Isidória Pneus", rascunho: { ...completa, regime: "" } };
      comVaga({ ...completa, regime: "" });
      semTokenAchaNada = true;
      publicados = [];
      regimes = [];
      r = await rodar("CLT", { perfil: "contratar", historico: [{ de: "robo", texto: `${pn.PERGUNTA_DO_REGIME}\n\n[Botões: Com carteira (CLT) · Diária · Outro tipo]` }, { de: "pessoa", texto: "CLT" }] });
      conferir(
        regimes.length === 2 && regimes[0].p_token === null && regimes[1].p_token === token && regimes[1].p_regime === "clt" && publicados.length === 1,
        "o tipo escrito na vaga com mais de 48 horas: acha pela vaga pendente e publica",
        { regimes, publicados: publicados.length, msg: corpo(r.msgs[0]) },
      );
      semTokenAchaNada = false;
      // a pergunta com o lugar, "Primeiro, o tipo de contratação" (04/12/2026: com a maiúscula, o "CLT" escrito e o
      // "Vagas encerradas" do Bob's não eram reconhecidos)
      const perguntaComLugar = { de: "robo", texto: `Bom dia! 😊 A vaga de *Atendente* está quase pronta. ${pn.PERGUNTA_DO_REGIME_E_LUGAR}\n\n[Botões: Com carteira (CLT) · Diária · Outro tipo]` };
      publicados = [];
      regimes = [];
      r = await rodar("CLT", { perfil: "contratar", historico: [perguntaComLugar, { de: "pessoa", texto: "CLT" }] });
      conferir(regimes.length >= 1 && regimes.at(-1).p_regime === "clt", "o tipo escrito depois da pergunta com o lugar", { regimes, msg: corpo(r.msgs[0]) });
      r = await rodar("Vagas encerradas", { perfil: "contratar", historico: [perguntaComLugar, { de: "pessoa", texto: "Vagas encerradas" }] });
      conferir(
        corpo(r.msgs[0]).startsWith("Que bom que já preencheram") && !saidas.some((x) => x.p_equipe === true),
        "a vaga já preenchida: a resposta pronta, sem a equipe",
        { msg: corpo(r.msgs[0]) },
      );
      vagasDoLugar = [];
    }
    paraPublicar = { ligado: false };
  }

  // --- Candidatar-se pelo WhatsApp (migração 20270927120000) ---------------------------------------------------
  {
    const cw = await import("../src/lib/servidor/candidatar-pelo-whatsapp");
    const procurando2 = [{ de: "robo", texto: "Olá! O que você faz e o bairro onde mora?" }];
    // depois das vagas: "Quer se candidatar?", com um botão por vaga
    candidatarLigadoMock = true;
    vagasJaEnviadas = 0;
    respostaIA = ia("Olha as vagas de cozinheira perto do Setor Bueno:", {
      perfil: "trabalho",
      acao: "buscar_vagas",
      busca: { texto: "cozinheira", categoria: "todas", cidade: "", bairro: "Setor Bueno" },
    });
    let r = await rodar("sou cozinheira, moro no setor bueno", {
      perfil: "trabalho",
      historico: [...procurando2, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
    });
    const quer = r.msgs[1];
    const ids = quer?.interactive?.action?.buttons?.map((b: any) => b?.reply?.id) ?? [];
    conferir(
      corpo(r.msgs[0]).includes("*Cozinheira*") && corpo(quer).startsWith(cw.QUER_SE_CANDIDATAR) && ids.length >= 1 &&
        ids.every((i: string) => cw.PAYLOAD_QUERO.test(i)) && String(ids[0]).startsWith("c:quero:11111111"),
      "depois das vagas: Quer se candidatar?, com os botões",
      { quer, ids },
    );
    candidatarLigadoMock = false;
    r = await rodar("sou cozinheira, moro no setor bueno", {
      perfil: "trabalho",
      historico: [...procurando2, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
    });
    conferir(r.msgs.length === 1, "desligada: só as vagas", r.msgs.length);

    const id = "11111111-1111-4111-8111-111111111111";
    // os botões do aviso de vaga nova (21/12/2026): "Não me interessa" e "Já estou trabalhando" respondem aqui
    respostasDoAviso = [];
    avisoParadas = [];
    r = await rodar("Não me interessa", { perfil: "trabalho", historico: [] }, { payload: `c:nao:${id}` });
    conferir(
      respostasDoAviso[0]?.p_resposta === "nao" && corpo(r.msgs[0]).startsWith("Sem problema! 👍") && corpo(r.msgs[0]).includes("*mais vagas de cozinheira*"),
      "aviso: Não me interessa, anotado e a saída",
      corpo(r.msgs[0]),
    );
    avisoParadas = ["cozinheira"];
    r = await rodar("Não me interessa", { perfil: "trabalho", historico: [] }, { payload: `c:nao:${id}` });
    conferir(corpo(r.msgs[0]).startsWith("Combinado! Parei os avisos de vaga de cozinheira."), "aviso: o segundo Não me interessa para a função", corpo(r.msgs[0]));
    avisoParadas = [];
    respostasDoAviso = [];
    r = await rodar("Já estou trabalhando", { perfil: "trabalho", historico: [] }, { payload: `c:trabalhando:${id}` });
    conferir(
      respostasDoAviso[0]?.p_resposta === "trabalhando" && corpo(r.msgs[0]).startsWith("Que notícia boa, parabéns pelo trabalho! 🎉 Parei os avisos de vaga") && corpo(r.msgs[0]).includes("instagram.com/publike.br"),
      "aviso: Já estou trabalhando, para os avisos, com o Instagram",
      corpo(r.msgs[0]),
    );
    respostasDoAviso = [];
    const pergunta = { id: "p1", nome: "Tem experiência com cozinha industrial?", tipo: "sim_nao", opcoes: [], obrigatoria: true };
    const turno = { id: "p2", nome: "Qual turno prefere?", tipo: "opcoes", opcoes: ["Manhã", "Tarde", "Noite", "Madrugada"], obrigatoria: false };
    // o toque na vaga com perguntas: a primeira, com Sim e Não
    paraCandidatar = { ligado: true, ok: true, titulo: "Cozinheira", perguntas: [pergunta, turno], conta: { existe: false } };
    candidaturas = [];
    respondidas = [];
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    const titulos1 = r.msgs[0]?.interactive?.action?.buttons?.map((b: any) => b?.reply?.title) ?? [];
    conferir(
      corpo(r.msgs[0]).includes("a empresa quer saber 2 coisas") && corpo(r.msgs[0]).includes(cw.MARCA_DA_PERGUNTA) &&
        corpo(r.msgs[0]).includes("(1 de 2)") && titulos1.join(" · ") === "Sim · Não",
      "o toque na vaga: a primeira pergunta, com Sim e Não",
      r.msgs[0],
    );
    const p1 = { de: "robo", texto: `${corpo(r.msgs[0])}\n\n[Botões: Sim · Não]` };
    // Sim: a segunda (4 opções: escritas, com os números e o pular)
    r = await rodar("Sim", { perfil: "trabalho", historico: [p1, { de: "pessoa", texto: "Sim" }] }, { payload: "c:resp:sim" });
    conferir(
      respondidas[0]?.p_pergunta === "p1" && respondidas[0]?.p_valor === "sim" && corpo(r.msgs[0]).includes("(2 de 2)") &&
        corpo(r.msgs[0]).includes("*4.* Madrugada") && corpo(r.msgs[0]).includes("*pular*"),
      "o Sim: guarda e vem a segunda, com as opções escritas",
      corpo(r.msgs[0]),
    );
    const p2 = { de: "robo", texto: corpo(r.msgs[0]) };
    // "nada a ver": não entendeu, a mesma pergunta de novo
    r = await rodar("talvez", { perfil: "trabalho", historico: [p2, { de: "pessoa", texto: "talvez" }] });
    conferir(corpo(r.msgs[0]).startsWith("Não entendi a resposta") && corpo(r.msgs[0]).includes("(2 de 2)") && respondidas.length === 1, "a resposta que não serve: a pergunta de novo", corpo(r.msgs[0]));
    // "2": Tarde; sem conta e com o nome do WhatsApp que não serve ("~Raphael"): a pergunta do nome
    r = await rodar("2", { perfil: "trabalho", historico: [p2, { de: "pessoa", texto: "2" }] });
    conferir(
      respondidas[1]?.p_pergunta === "p2" && respondidas[1]?.p_valor === "Tarde" && corpo(r.msgs[0]).includes(cw.MARCA_DO_NOME) && !candidaturas.length,
      "a opção pelo número; depois, o nome",
      corpo(r.msgs[0]),
    );
    // o nome escrito: a candidatura sai, com as respostas
    r = await rodar("maria da silva", { perfil: "trabalho", historico: [{ de: "robo", texto: corpo(r.msgs[0]) }, { de: "pessoa", texto: "maria da silva" }] });
    conferir(
      candidaturas.length === 1 && candidaturas[0].p_nome === "Maria da Silva" &&
        JSON.stringify(candidaturas[0].respostas) === JSON.stringify({ p1: "sim", p2: "Tarde" }) &&
        corpo(r.msgs[0]).startsWith("Pronto! ✅ Mandei a sua candidatura para *Cozinheira*") && corpo(r.msgs[0]).includes("PARAR") &&
        // o lembrete do golpe, com o caminho da denúncia (migração 20271102120000)
        corpo(r.msgs[0]).includes("nunca cobra nada") && corpo(r.msgs[0]).includes("escreva *denunciar*"),
      "o nome: a candidatura sai, com as respostas",
      { candidaturas, msg: corpo(r.msgs[0]) },
    );
    // a vaga que pede currículo, sem currículo (04/12/2026, claude/plano-tenho-interesse.md): antes da candidatura, uma
    // pergunta por vez, sim ou não; o interesse só depois de "Não tenho" e "Agora não"
    vagaPedeCurriculo = true;
    const titulosDe = (msg: any) => (msg?.interactive?.action?.buttons?.map((b: any) => b?.reply?.title) ?? []).join(" · ");
    paraCandidatar = { ligado: true, ok: true, titulo: "Cozinheira", perguntas: [], conta: { existe: true, tipo: "pessoa", tem_curriculo: false } };
    resultadoCandidatar = { ok: true, status: "pendente", titulo: "Cozinheira", anuncio_id: id, tem_curriculo: false };
    candidaturas = [];
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    conferir(
      corpo(r.msgs[0]).includes(cw.MARCA_CV_TEM) && corpo(r.msgs[0]).includes("de papel") &&
        titulosDe(r.msgs[0]) === "Tenho currículo · Não tenho" && !candidaturas.length,
      "a vaga que pede currículo: primeiro, tem currículo?",
      r.msgs[0],
    );
    r = await rodar("Não tenho", { perfil: "trabalho", historico: [] }, { payload: "c:cv:nao" });
    conferir(
      corpo(r.msgs[0]).startsWith("Sem currículo, não dá para se candidatar a *Cozinheira*.") &&
        corpo(r.msgs[0]).includes(cw.MARCA_CV_FAZER) && titulosDe(r.msgs[0]) === "Fazer meu currículo · Agora não" &&
        !candidaturas.length,
      "Não tenho: vamos fazer agora?",
      r.msgs[0],
    );
    r = await rodar("Agora não", { perfil: "trabalho", historico: [] }, { payload: "c:cv:agora-nao" });
    conferir(
      corpo(r.msgs[0]).includes(cw.MARCA_CV_INTERESSE) && corpo(r.msgs[0]).includes("Ainda não é candidatura") &&
        titulosDe(r.msgs[0]) === "Sim, quero · Não" && !candidaturas.length,
      "Agora não: quer demonstrar interesse mesmo assim?",
      r.msgs[0],
    );
    r = await rodar("Sim, quero", { perfil: "trabalho", historico: [] }, { payload: "c:cv:interesse" });
    conferir(
      candidaturas.length === 1 && corpo(r.msgs[0]).startsWith("Pronto! ✅ Anotei o seu interesse na vaga de *Cozinheira*.") &&
        corpo(r.msgs[0]).includes("*Ainda não é candidatura*") && !corpo(r.msgs[0]).includes("Mandei") &&
        corpo(r.msgs[0]).includes("PARAR") && corpo(r.msgs[0]).includes("nunca cobra nada"),
      "Sim, quero: o interesse anotado, ainda não é candidatura",
      corpo(r.msgs[0]),
    );
    // escrito: "tenho" depois da primeira pergunta manda o currículo agora
    candidaturas = [];
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    r = await rodar("tenho sim", { perfil: "trabalho", historico: [{ de: "robo", texto: corpo(r.msgs[0]) }, { de: "pessoa", texto: "tenho sim" }] });
    conferir(
      candidaturas.length === 1 && corpo(r.msgs[0]).startsWith("Ótimo! Anotei o seu interesse na vaga de *Cozinheira*.") &&
        corpo(r.msgs[0]).includes("vira candidatura"),
      "tenho (escrito): manda o currículo, e com ele vira candidatura",
      corpo(r.msgs[0]),
    );
    // o Não da última: cancela
    candidaturas = [];
    canceladas = 0;
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    r = await rodar("Não", { perfil: "trabalho", historico: [] }, { payload: "c:cv:desistir" });
    conferir(canceladas === 1 && !candidaturas.length && corpo(r.msgs[0]).startsWith("Tudo bem."), "Não: cancela", corpo(r.msgs[0]));
    // sem conta: o nome vem depois do "Sim, quero", com a marca do interesse
    paraCandidatar = { ligado: true, ok: true, titulo: "Cozinheira", perguntas: [], conta: { existe: false } };
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    r = await rodar("Sim, quero", { perfil: "trabalho", historico: [] }, { payload: "c:cv:interesse" });
    conferir(corpo(r.msgs[0]).includes(cw.MARCA_DO_NOME_DO_INTERESSE) && !candidaturas.length, "sem conta: o nome", corpo(r.msgs[0]));
    r = await rodar("maria da silva", { perfil: "trabalho", historico: [{ de: "robo", texto: corpo(r.msgs[0]) }, { de: "pessoa", texto: "maria da silva" }] });
    conferir(
      candidaturas.length === 1 && candidaturas[0].p_nome === "Maria da Silva" &&
        corpo(r.msgs[0]).startsWith("Pronto! ✅ Anotei o seu interesse"),
      "o nome: o interesse anotado",
      corpo(r.msgs[0]),
    );
    vagaPedeCurriculo = false;
    // sem perguntas, com conta: sai na hora; contato direto: Ver o contato
    paraCandidatar = { ligado: true, ok: true, titulo: "Cozinheira", perguntas: [], conta: { existe: true, tipo: "pessoa", tem_curriculo: false } };
    resultadoCandidatar = { ok: true, status: "match", titulo: "Cozinheira", anuncio_id: id, tem_curriculo: false };
    candidaturas = [];
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    conferir(
      candidaturas.length === 1 && candidaturas[0].p_nome === null && botao(r.msgs[0]) === "Ver o contato" &&
        corpo(r.msgs[0]).includes("contato direto") && corpo(r.msgs[0]).includes("*currículo*"),
      "com conta e sem perguntas: sai na hora (contato direto)",
      r.msgs[0],
    );
    // já se candidatou; a vaga do site da empresa
    paraCandidatar = { ligado: true, ok: false, erro: "ja", titulo: "Cozinheira" };
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    conferir(corpo(r.msgs[0]).startsWith("Você já se candidatou a *Cozinheira*"), "já se candidatou", corpo(r.msgs[0]));
    paraCandidatar = { ligado: true, ok: false, erro: "site", titulo: "Cozinheira" };
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    conferir(botao(r.msgs[0]) === "Ver a vaga" && corpo(r.msgs[0]).includes("site da empresa"), "a vaga do site da empresa", r.msgs[0]);
    // a vaga vista no Instagram (migração 20280204130000): pelo WhatsApp da empresa, com o currículo junto
    paraCandidatar = { ligado: true, ok: false, erro: "vista", titulo: "Cozinheira" };
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    conferir(
      botao(r.msgs[0]) === "Ver a vaga" && corpo(r.msgs[0]).includes("Chamar a empresa no WhatsApp") &&
        !corpo(r.msgs[0]).includes("site da empresa"),
      "a vaga vista no Instagram",
      r.msgs[0],
    );
    // a recusa do banco (o limite do dia): a mensagem dele
    paraCandidatar = { ligado: true, ok: true, titulo: "Cozinheira", perguntas: [], conta: { existe: true, tipo: "pessoa" } };
    resultadoCandidatar = { ok: false, erro: "limite", mensagem: "Você curtiu bastante coisa hoje. Tente de novo amanhã." };
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    conferir(corpo(r.msgs[0]) === "Você curtiu bastante coisa hoje. Tente de novo amanhã.", "o limite do dia", corpo(r.msgs[0]));
    // conta de quem contrata
    resultadoCandidatar = { ok: false, erro: "tipo", tipo: "empresa" };
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    conferir(corpo(r.msgs[0]).includes("conta de quem contrata"), "a conta de quem contrata", corpo(r.msgs[0]));
    // cancelar no meio das perguntas
    paraCandidatar = { ligado: true, ok: true, titulo: "Cozinheira", perguntas: [pergunta], conta: { existe: false } };
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    canceladas = 0;
    r = await rodar("cancelar", { perfil: "trabalho", historico: [{ de: "robo", texto: corpo(r.msgs[0]) }, { de: "pessoa", texto: "cancelar" }] });
    conferir(canceladas === 1 && corpo(r.msgs[0]).startsWith("Tudo bem, cancelei"), "cancelar a candidatura", corpo(r.msgs[0]));
    // o áudio transcrito responde a pergunta de texto
    const conte = { id: "p3", nome: "Conte sua experiência", tipo: "texto", opcoes: [], obrigatoria: true };
    paraCandidatar = { ligado: true, ok: true, titulo: "Cozinheira", perguntas: [conte], conta: { existe: true, tipo: "pessoa" } };
    resultadoCandidatar = { ok: true, status: "pendente", titulo: "Cozinheira", anuncio_id: id, tem_curriculo: true };
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    respondidas = [];
    candidaturas = [];
    r = await rodar("🎤 trabalhei 3 anos num restaurante", {
      perfil: "trabalho",
      historico: [{ de: "robo", texto: corpo(r.msgs[0]) }, { de: "pessoa", texto: "🎤 trabalhei 3 anos num restaurante" }],
    });
    conferir(
      respondidas[0]?.p_valor === "trabalhei 3 anos num restaurante" && candidaturas.length === 1 && !corpo(r.msgs[0]).includes("currículo"),
      "o áudio responde a pergunta escrita",
      { respondidas, msg: corpo(r.msgs[0]) },
    );
    // sem a migração: o toque segue o atendimento de sempre (nada quebra)
    paraCandidatar = null;
    candidaturaDaVez = null;
    r = await rodar("Cozinheira", { perfil: "trabalho", historico: [] }, { payload: `c:quero:${id}` });
    conferir(!corpo(r.msgs[0]).includes(cw.MARCA_DA_PERGUNTA), "sem a migração: segue normal", corpo(r.msgs[0]));
    // os nomes
    conferir(cw.nomeServe("Maria Souza") && !cw.nomeServe("~Raphael") && !cw.nomeServe("Loja do Zé") && !cw.nomeServe("🌸Ju🌸"), "o nome do WhatsApp que serve");
    const bs = cw.botoesDasVagas([
      { id: "a", titulo: "Auxiliar de cozinha industrial noturno" },
      { id: "b", titulo: "Auxiliar de cozinha industrial noturno" },
    ]);
    conferir(bs.every((b) => b.titulo.length <= 20) && bs[0].titulo !== bs[1].titulo, "os botões das vagas cabem e não repetem", bs);
  }

  // --- As vagas que não se repetem e o aviso de vaga nova (25/11/2026; migração 20271005120000) ---------------------
  {
    const cw = await import("../src/lib/servidor/candidatar-pelo-whatsapp");
    const procurando3 = [
      { de: "pessoa", texto: "Olá" },
      { de: "robo", texto: comBotoes("Oi, Raphael! 👋 Aqui é o Publike.") },
      { de: "pessoa", texto: "Procuro trabalho" },
      { de: "robo", texto: "Que bom! Me conta o que você faz e o bairro onde mora." },
    ];
    const buscaCozinheira = () =>
      ia("Olha as vagas de cozinheira perto do Setor Bueno:", {
        perfil: "trabalho",
        acao: "buscar_vagas",
        busca: { texto: "cozinheira", categoria: "todas", cidade: "", bairro: "Setor Bueno" },
      });
    vagasJaEnviadas = 0;
    candidatarLigadoMock = false;
    paraCandidatar = null;
    candidaturaDaVez = null;

    // o Cleiton (25/11/2026): a vaga já foi, mas a mensagem dela saiu das 12 últimas (as perguntas da candidatura no
    // meio). O banco lembra: a vaga não volta, e a resposta diz que as da função já foram
    jaForamNoBanco = ["11111111"];
    respostaIA = buscaCozinheira();
    let r = await rodar("tem mais vaga de cozinheira?", {
      perfil: "trabalho",
      historico: [...procurando3, { de: "pessoa", texto: "tem mais vaga de cozinheira?" }],
    });
    conferir(
      !r.msgs.some((x) => corpo(x).includes("/w/11111111")) &&
        corpo(r.msgs[0]).startsWith("Essas que te mandei são todas as vagas de cozinheira no ar") &&
        corpo(r.msgs[0]).includes("Entram vagas novas todo dia: é só me chamar de novo."),
      "a vaga que já foi (pelo banco) não volta, e a resposta diz que já foram",
      r.msgs.map(corpo),
    );
    // o Warley (29/11/2026): o "Essas que te mandei são todas…" não sai duas vezes seguidas
    respostaIA = buscaCozinheira();
    r = await rodar("que vaga", {
      perfil: "trabalho",
      historico: [
        ...procurando3,
        { de: "pessoa", texto: "tem mais vaga de cozinheira?" },
        { de: "robo", texto: "Essas que te mandei são todas as vagas de cozinheira no ar agora." },
        { de: "pessoa", texto: "que vaga" },
      ],
    });
    conferir(
      r.msgs.length === 1 && corpo(r.msgs[0]) === a.NAO_ENTENDI_DEPOIS_DAS_QUE_JA_FORAM,
      "o “Essas que te mandei são todas” não se repete: a pergunta do que ela precisa",
      r.msgs.map(corpo),
    );
    // a prévia do currículo esperando o salvar: o lembrete, e não o “Ainda não tem currículo?”
    respostaIA = buscaCozinheira();
    r = await rodar("tem mais vaga de cozinheira?", {
      perfil: "trabalho",
      historico: [
        ...procurando3,
        { de: "robo", texto: "Li o seu currículo! 📄 Olha o que eu entendi:\n\nCozinheira\n\n[Botão: Conferir e salvar]" },
        { de: "pessoa", texto: "tem mais vaga de cozinheira?" },
      ],
    });
    conferir(
      !r.msgs.some((x) => /Ainda não tem currículo|deixou o seu \*currículo\*/.test(corpo(x))) &&
        corpo(r.msgs[0]).includes(a.LEMBRETE_DE_SALVAR) &&
        !botao(r.msgs[0]),
      "com a prévia do currículo esperando: o lembrete de salvar, sem o convite de montar",
      r.msgs.map(corpo),
    );
    // "Qual o endereço" e "Que vaga" logo depois da candidatura: a vaga dela, sem a IA
    const candidatou = [
      ...procurando3,
      { de: "robo", texto: "Pronto! ✅ Mandei a sua candidatura para Porteiro. Eu te aviso aqui no WhatsApp quando a empresa responder." },
      { de: "robo", texto: "Li o seu currículo! 📄 Olha o que eu entendi:\n\nVigia\n\n[Botão: Conferir e salvar]" },
    ];
    vagaDaCandidatura = { id: "c89b8692-0000-4000-8000-000000000000", titulo: "Porteiro", bairro: "Morada do Sol", cidade: "Goiânia", aberta: true, status: "pendente" };
    respostaIA = buscaCozinheira();
    r = await rodar("Qual o endereço", { perfil: "trabalho", historico: [...candidatou, { de: "pessoa", texto: "Qual o endereço" }] });
    conferir(
      r.msgs.length === 1 &&
        corpo(r.msgs[0]).startsWith("A vaga em que você se candidatou é *Porteiro*, em Morada do Sol, Goiânia.") &&
        corpo(r.msgs[0]).includes("/w/c89b8692") &&
        corpo(r.msgs[0]).includes("quando ela aceitar") &&
        corpo(r.msgs[0]).includes(a.LEMBRETE_DE_SALVAR),
      "“Qual o endereço” depois da candidatura: a vaga, o lugar e o lembrete de salvar",
      r.msgs.map(corpo),
    );
    r = await rodar("Que vaga", { perfil: "trabalho", historico: [...candidatou, { de: "pessoa", texto: "Que vaga" }] });
    conferir(corpo(r.msgs[0]).startsWith("A vaga em que você se candidatou é *Porteiro*"), "“Que vaga” depois da candidatura: a vaga", r.msgs.map(corpo));
    vagaDaCandidatura = { ...vagaDaCandidatura, status: "match" };
    r = await rodar("onde fica?", { perfil: "trabalho", historico: [...candidatou, { de: "pessoa", texto: "onde fica?" }] });
    conferir(corpo(r.msgs[0]).includes("A empresa já aceitou"), "com o aceite da empresa: diz que aceitou e onde está o contato", r.msgs.map(corpo));
    vagaDaCandidatura = { ...vagaDaCandidatura, aberta: false, status: "pendente" };
    r = await rodar("qual a empresa", { perfil: "trabalho", historico: [...candidatou, { de: "pessoa", texto: "qual a empresa" }] });
    conferir(corpo(r.msgs[0]).includes("Essa vaga já fechou"), "a vaga fechada: diz que fechou", r.msgs.map(corpo));
    // o Warley de verdade: a empresa aceitou e marcou a entrevista presencial com o local só do bairro
    vagaDaCandidatura = {
      ...vagaDaCandidatura,
      aberta: true,
      status: "match",
      entrevista: { quando: "2026-11-30T12:00:00Z", formato: "presencial", local: "Morada do sol Goiânia, Goiânia", situacao: "marcada" },
    };
    r = await rodar("Eu não sei o endereço", { perfil: "trabalho", historico: [...candidatou, { de: "pessoa", texto: "Eu não sei o endereço" }] });
    conferir(
      corpo(r.msgs[0]).includes("ainda não passou o endereço completo") &&
        corpo(r.msgs[0]).includes("30/11 às 9h") &&
        !corpo(r.msgs[0]).includes("na Morada") &&
        saidas.at(-1)?.p_equipe === true,
      "a entrevista presencial sem a rua: diz quando, que falta o endereço, e passa para a equipe pedir",
      r.msgs.map(corpo),
    );
    vagaDaCandidatura = { ...vagaDaCandidatura, entrevista: { ...vagaDaCandidatura.entrevista, local: "Rua 5, 120, Morada do Sol" } };
    r = await rodar("Qual o endereço", { perfil: "trabalho", historico: [...candidatou, { de: "pessoa", texto: "Qual o endereço" }] });
    conferir(
      corpo(r.msgs[0]).includes("A sua entrevista está marcada para") && corpo(r.msgs[0]).includes("Rua 5, 120") && !saidas.at(-1)?.p_equipe,
      "a entrevista com o endereço completo: o endereço, sem a equipe",
      r.msgs.map(corpo),
    );
    conferir(
      a.enderecoCompleto("Rua das Flores, Morada do Sol") && a.enderecoCompleto("Qd 10 Lt 5") && !a.enderecoCompleto("Morada do sol Goiânia, Goiânia") && !a.enderecoCompleto(null),
      "o endereço completo: com a rua ou o número, e não só o bairro",
    );
    // sem candidatura na conversa: a pergunta segue para a IA
    vagaDaCandidatura = null;
    respostaIA = ia("Você quer saber o endereço de qual vaga?", { perfil: "trabalho", acao: "responder" });
    r = await rodar("Qual o endereço", { perfil: "trabalho", historico: [...procurando3, { de: "pessoa", texto: "Qual o endereço" }] });
    conferir(corpo(r.msgs[0]).includes("de qual vaga"), "sem candidatura: a pergunta do endereço vai para a IA", r.msgs.map(corpo));
    conferir(
      a.perguntaDaVagaDaCandidatura("Eu não sei o endereço", candidatou) &&
        a.perguntaDaVagaDaCandidatura("onde é?", candidatou) &&
        !a.perguntaDaVagaDaCandidatura("moro no Setor Bueno", candidatou) &&
        !a.perguntaDaVagaDaCandidatura("Qual o endereço", procurando3),
      "a pergunta da vaga: só as perguntas do lugar e da vaga, só logo depois da candidatura",
    );
    // a IA escolhe e as da função já foram: diz isso, e as outras vêm como as que combinam com a experiência
    jaForamNoBanco = ["22222222"];
    respostaIA = ia("Olha as vagas de motorista:", {
      perfil: "trabalho",
      acao: "buscar_vagas",
      busca: { texto: "motorista", funcoes: ["motorista"], parecidas: ["cozinheira"], categoria: "todas", cidade: "", bairro: "Setor Bueno" },
      // a escolha da IA (escolherVagasComIA) lê a mesma resposta de mentira
      vagas: [{ n: 1, exata: false }],
      abertura: "Separei estas que combinam com você:",
    });
    r = await rodar("tem mais de motorista?", {
      perfil: "trabalho",
      historico: [...procurando3, { de: "pessoa", texto: "sou motorista, moro no setor bueno" }, { de: "pessoa", texto: "tem mais de motorista?" }],
    });
    conferir(
      corpo(r.msgs[0]).startsWith(
        "As vagas de motorista que estão no ar eu já te mandei. Separei outras que combinam com a sua experiência: abra e veja se alguma te interessa.",
      ) &&
        !corpo(r.msgs[0]).includes("/w/22222222") &&
        corpo(r.msgs[0]).includes("/w/11111111"),
      "as da função já foram: diz isso e manda as que combinam",
      r.msgs.map(corpo),
    );
    jaForamNoBanco = ["11111111"];
    respostaIA = buscaCozinheira();

    // com o aviso valendo para a conversa: a promessa no lugar do "me chame de novo", e a busca fica guardada
    avisoLigadoMock = true;
    guardadas = [];
    pedidosDoAviso = [];
    r = await rodar("tem mais vaga de cozinheira?", {
      perfil: "trabalho",
      historico: [...procurando3, { de: "pessoa", texto: "tem mais vaga de cozinheira?" }],
    });
    conferir(
      corpo(r.msgs[0]).includes("Quando entrar vaga nova de cozinheira, eu te aviso aqui.") &&
        !corpo(r.msgs[0]).includes("é só me chamar de novo") &&
        pedidosDoAviso[0]?.p_conversa === "557799255259",
      "com o aviso: a promessa, pela conversa",
      { msgs: r.msgs.map(corpo), pedidosDoAviso },
    );
    conferir(
      guardadas.length === 1 &&
        JSON.stringify(guardadas[0].p_funcoes) === JSON.stringify(["cozinheira"]) &&
        guardadas[0].p_cidade === "Goiânia" &&
        guardadas[0].p_bairro === "Setor Bueno" &&
        typeof guardadas[0].p_lat === "number" &&
        guardadas[0].p_conversa === "557799255259",
      "a busca fica guardada, com o lugar e o ponto",
      guardadas,
    );

    // a vaga nova: a promessa vai junto, uma vez (no "Quer se candidatar?", com a candidatura ligada)
    jaForamNoBanco = [];
    candidatarLigadoMock = true;
    respostaIA = buscaCozinheira();
    r = await rodar("sou cozinheira, moro no setor bueno", {
      perfil: "trabalho",
      historico: [...procurando3, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
    });
    const promessa = a.prometerAviso(["cozinheira"]);
    conferir(
      corpo(r.msgs[0]).includes("/w/11111111") &&
        !corpo(r.msgs[0]).includes(promessa) &&
        corpo(r.msgs[1]).startsWith(cw.QUER_SE_CANDIDATAR) &&
        corpo(r.msgs[1]).endsWith(promessa),
      "a promessa vai no Quer se candidatar?",
      r.msgs.map(corpo),
    );
    // sem a candidatura: no fim das vagas
    candidatarLigadoMock = false;
    r = await rodar("sou cozinheira, moro no setor bueno", {
      perfil: "trabalho",
      historico: [...procurando3, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
    });
    conferir(
      r.msgs.length === 1 && corpo(r.msgs[0]).endsWith(`${promessa}\n\n${a.CONVITE_DO_FIM}`),
      "sem a candidatura: a promessa no fim das vagas, e o convite depois dela",
      r.msgs.map(corpo),
    );
    // já prometeu nesta conversa: não repete
    r = await rodar("sou cozinheira, moro no setor bueno", {
      perfil: "trabalho",
      historico: [
        ...procurando3,
        { de: "robo", texto: `Olha as vagas de garçom:\n\n${a.prometerAviso(["garçom"])}` },
        { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" },
      ],
    });
    conferir(!r.msgs.some((x) => corpo(x).includes("eu te aviso aqui")), "já prometeu: não repete", r.msgs.map(corpo));
    // a conversa que disse PARAR (ou o aviso desligado): o texto de antes
    avisoLigadoMock = false;
    r = await rodar("sou cozinheira, moro no setor bueno", {
      perfil: "trabalho",
      historico: [...procurando3, { de: "pessoa", texto: "sou cozinheira, moro no setor bueno" }],
    });
    conferir(!r.msgs.some((x) => corpo(x).includes("eu te aviso aqui")), "sem o aviso: sem a promessa", r.msgs.map(corpo));

    // o "sim" escrito depois do aviso de vaga nova: começa a candidatura da vaga do aviso
    const idDoAviso = "b41120a2-1111-4111-8111-111111111111";
    const textoDoAviso = a.textoDoAvisoDeVaga(
      {
        conversa: "557799255259",
        numero: "557799255259",
        nome: "Raphael",
        anuncio_id: idDoAviso,
        titulo: "Cozinheira",
        funcao: "cozinheira",
        bairro: "Setor Bueno",
        cidade: "Goiânia",
        outras: 0,
        na_janela: true,
      },
      null,
      true,
    );
    paraCandidatar = { ligado: true, ok: true, titulo: "Cozinheira", perguntas: [], conta: { existe: true, tipo: "pessoa", tem_curriculo: true } };
    resultadoCandidatar = { ok: true, status: "pendente", titulo: "Cozinheira", anuncio_id: idDoAviso, tem_curriculo: true };
    candidaturas = [];
    r = await rodar("Sim!", {
      perfil: "trabalho",
      historico: [{ de: "robo", texto: `${textoDoAviso}\n\n[Botões: Quero me candidatar]` }, { de: "pessoa", texto: "Sim!" }],
    });
    conferir(
      candidaturas.length === 1 && candidaturaDaVez?.anuncio_id === idDoAviso && corpo(r.msgs[0]).startsWith("Pronto! ✅"),
      "o sim escrito depois do aviso: a candidatura da vaga do aviso",
      { candidaturas, vaga: candidaturaDaVez?.anuncio_id, msg: corpo(r.msgs[0]) },
    );
    candidaturaDaVez = null;
    // o mesmo pelo modelo (fora das 24 horas): o texto que ficou na conversa
    candidaturas = [];
    r = await rodar("quero", {
      perfil: "trabalho",
      historico: [
        { de: "robo", texto: a.textoDoModeloDoAviso("Raphael", "Cozinheira (Setor Bueno)", idDoAviso) },
        { de: "pessoa", texto: "quero" },
      ],
    });
    conferir(
      candidaturas.length === 1 && candidaturaDaVez?.anuncio_id === idDoAviso,
      "o quero depois do modelo: a candidatura",
      { candidaturas, vaga: candidaturaDaVez?.anuncio_id },
    );
    candidaturaDaVez = null;
    // a pergunta depois do aviso não é o sim: segue o atendimento
    candidaturas = [];
    respostaIA = ia("É no Setor Bueno, perto da praça.", { perfil: "trabalho" });
    r = await rodar("é longe do centro?", {
      perfil: "trabalho",
      historico: [{ de: "robo", texto: textoDoAviso }, { de: "pessoa", texto: "é longe do centro?" }],
    });
    conferir(candidaturas.length === 0, "a pergunta depois do aviso: sem candidatura", candidaturas);
    paraCandidatar = null;
    candidaturaDaVez = null;
    candidatarLigadoMock = false;
    jaForamNoBanco = [];
  }

  // o currículo encaminhado por quem contrata (migração 20271018120000): o toque na vaga cria o convite, e a empresa
  // recebe o texto e, separada, a mensagem pronta para mandar à pessoa
  {
    const vagaId = "11111111-2222-3333-4444-555555555555";
    const pergunta = "Recebi o currículo de *Maria S.* (auxiliar de cozinha). Para qual vaga é esse candidato? Toque em *Escolher a vaga*.\n\n[Lista: Escolher a vaga]";
    conviteDeFora = { ok: true, token: "c".repeat(64), nome: "Maria da Silva", titulo: "Auxiliar de cozinha", anuncio_id: vagaId, quem: "Padaria Pão Quente", com_curriculo: true };
    pedidosDeFora = [];
    let r = await rodar("Auxiliar de cozinha", {
      perfil: "contratar",
      historico: [{ de: "robo", texto: pergunta }, { de: "pessoa", texto: "Auxiliar de cozinha" }],
    }, { payload: `a:fora:${vagaId}` });
    conferir(pedidosDeFora.length === 1 && pedidosDeFora[0].p_anuncio === vagaId, "encaminhado: o toque cria o convite da vaga", pedidosDeFora);
    conferir(
      r.msgs.length === 2 && /convite de \*Maria S\.\* para \*Auxiliar de cozinha\*/.test(corpo(r.msgs[0])),
      "encaminhado: o convite criado",
      r.msgs.map(corpo),
    );
    conferir(
      /^Olá, Maria! Aqui é da Padaria Pão Quente\./.test(corpo(r.msgs[1])) && corpo(r.msgs[1]).includes(`/candidatura/${"c".repeat(64)}`),
      "encaminhado: a mensagem pronta para a pessoa, com o link",
      corpo(r.msgs[1]),
    );
    conferir(
      corpo(r.msgs[1]).includes(`wa.me/556284771907?text=${encodeURIComponent(`Quero ver meu convite ${"c".repeat(10)}`)}`),
      "encaminhado: a mensagem para a pessoa traz o WhatsApp do Publike, com o pedido já escrito",
      corpo(r.msgs[1]),
    );
    // a pessoa envia o pedido: o convite, com o botão
    conviteDoCodigo = { token: "c".repeat(64), nome: "Maria da Silva", titulo: "Auxiliar de cozinha", quem: "Padaria Pão Quente", situacao: "valido" };
    pedidosIA = [];
    r = await rodar(`Quero ver meu convite ${"c".repeat(10)}`, { perfil: null });
    conferir(
      pedidosIA.length === 0 && r.msgs.length === 1 && /Oi, Maria! A Padaria Pão Quente chamou você para a vaga \*Auxiliar de cozinha\*/.test(corpo(r.msgs[0])) &&
        JSON.stringify(r.msgs[0]).includes(`/candidatura/${"c".repeat(64)}`),
      "convite pelo WhatsApp: o pedido traz o convite com o botão, sem a IA",
      r.msgs.map((x: any) => JSON.stringify(x).slice(0, 300)),
    );
    // a vaga vista no Instagram: do mesmo número, o botão que passa a vaga; de outro, a equipe confere
    vagaVistaPedido = { achou: true, no_ar: true, titulo: "Auxiliar de cozinha", mesmo: true, token: "d".repeat(64), chamadas: 4 };
    pedidosIA = [];
    r = await rodar("Sou da empresa e quero assumir a vaga BBBBBB", { perfil: null });
    conferir(
      pedidosIA.length === 0 && r.msgs.length === 1 && pedidosDeAssumir.at(-1)?.p_codigo === "BBBBBB" &&
        /é de vocês! Até agora, 4 pessoas tocaram/.test(corpo(r.msgs[0])) &&
        botao(r.msgs[0]) === "Assumir a vaga" && JSON.stringify(r.msgs[0]).includes(`vaga-vista/assumir`),
      "vaga vista: do mesmo número, o botão Assumir a vaga, sem a IA",
      r.msgs.map((x: any) => JSON.stringify(x).slice(0, 300)),
    );
    vagaVistaPedido = { achou: true, no_ar: true, titulo: "Auxiliar de cozinha", mesmo: false, token: null, chamadas: 0 };
    r = await rodar("Quero assumir a vaga bbbbbb", { perfil: null });
    conferir(
      r.msgs.length === 1 && /não veio do WhatsApp que está na vaga/.test(corpo(r.msgs[0])) && !botao(r.msgs[0]),
      "vaga vista: de outro número, a equipe confere",
      r.msgs.map(corpo),
    );
    vagaVistaPedido = null;
    r = await rodar("Quero assumir a vaga 123abc", { perfil: null });
    conferir(r.msgs.length === 1 && /Não achei a vaga com esse código/.test(corpo(r.msgs[0])), "vaga vista: código que não existe", r.msgs.map(corpo));
    r = await rodar("Quero ver meu convite 0123456789", { perfil: null });
    conferir(r.msgs.length === 1 && /Não achei esse convite/.test(corpo(r.msgs[0])), "convite pelo WhatsApp: código que não existe", r.msgs.map(corpo));
    conviteDoCodigo = null;
    // o currículo que passou da hora
    conviteDeFora = { ok: false, erro: "sem_curriculo" };
    r = await rodar("Auxiliar de cozinha", { perfil: "contratar", historico: [{ de: "robo", texto: pergunta }] }, { payload: `a:fora:${vagaId}` });
    conferir(r.msgs.length === 1 && /já foi usado ou passou da hora/.test(corpo(r.msgs[0])), "encaminhado: o currículo vencido pede de novo", r.msgs.map(corpo));
    // escreveu em vez de tocar: a dica, sem a IA
    pedidosDeFora = [];
    pedidosIA = [];
    r = await rodar("a de cozinha", { perfil: "contratar", historico: [{ de: "robo", texto: pergunta }, { de: "pessoa", texto: "a de cozinha" }] });
    conferir(
      pedidosDeFora.length === 0 && r.msgs.length === 1 && /toque em \*Escolher a vaga\*/.test(corpo(r.msgs[0])),
      "encaminhado: a resposta escrita ganha a dica de tocar na lista",
      r.msgs.map(corpo),
    );
    conviteDeFora = null;
  }


  // --- A equipe na conversa e a denúncia (29/11/2026, migração 20271102120000; Marcelo: "quando o publike assumir uma
  // conversa com a equipe, o usuario precisa saber" e "deixar um botão, opção para denunciar, mas precisa deixar claro
  // que deve ser usado para situações reais") ----------------------------------------------------------------------
  {
    const botoesDe = (x: any) => (x?.interactive?.action?.buttons ?? []).map((b: any) => b.reply.title);
    const daSaida = () => saidas.filter((x) => x.nome === "servidor_whatsapp_conversa_saida");
    // "Atendente" e "Atendimento" respondendo a uma pergunta são a função, não a equipe (a Ju e a Gabs, 29/11)
    const passo1 = "📝 *Currículo 1 de 3:* vamos montar o seu currículo aqui mesmo. *Que trabalho você procura e onde você já trabalhou?*";
    const meioPeriodo = "Que tipo de trabalho de meio período você procura? 😊 Me diz a função, como garçom, atendente, auxiliar de cozinha, diarista…";
    conferir(!a.pedeAEquipe("Atendente", passo1), "Atendente no passo 1 do currículo é a função");
    conferir(!a.pedeAEquipe("Atendimento", meioPeriodo), "Atendimento depois de \"Me diz a função\" é a função");
    conferir(!a.pedeAEquipe("atendente", "Oi, Ju! *Me conta o que você faz e o bairro onde mora.*"), "atendente depois do \"Me conta\" é a função");
    conferir(a.pedeAEquipe("Atendente", "Pronto! ✅ Mandei a sua candidatura."), "Atendente sem pergunta antes: a equipe");
    conferir(a.pedeAEquipe("falar com atendente", meioPeriodo), "falar com atendente é sempre a equipe");
    conferir(a.pedeAEquipe("equipe", passo1), "equipe é sempre a equipe");
    // a vaga recusada como golpe e a pessoa que explica (a Priscila, 29/11): a equipe confere, sem repetir a recusa
    const recusa =
      "Esse anúncio pede pagamento para começar ou tem sinais de golpe, e o Publike não publica. Se a vaga é de verdade, mande os detalhes do trabalho: o cargo, o salário, o horário e o local.";
    conferir(a.contestaARecusa(recusa, ["Não pede pagamento não. É trabalho em casa, paga por produção."]), "explicou depois da recusa: a equipe");
    conferir(!a.contestaARecusa(recusa, ["[a pessoa mandou uma foto]"]), "outra foto depois da recusa: não é explicação");
    conferir(!a.contestaARecusa(recusa, ["ok"]), "ok depois da recusa: não é explicação");
    conferir(!a.contestaARecusa("Cuidado com golpe: o Publike nunca cobra. Quer ver as vagas?", ["Quero sim, de vendedora"]), "aviso de golpe a quem procura: não é recusa");
    conferir(a.conferenciaDaEquipe("Priscila", new Date("2026-12-01T13:00:00Z")).includes("Em breve"), "a conferência diz quando a equipe responde");
    // a resposta guardada pela equipe sai quando a pessoa toca em "Ver a resposta", e o automático não responde por cima
    daEquipe = [{ id: 1, texto: "*Equipe do Publike:* Oi, Gabs! Já corrigi." }];
    const verResposta = { situacao: "equipe", historico: [...procurando, { de: "pessoa", texto: "Ver a resposta" }] };
    r = await rodar("Ver a resposta", verResposta, { payload: "a:ver_resposta" });
    conferir(r.msgs.length === 1 && corpo(r.msgs[0]).includes("Já corrigi") && entregues.length === 1 && pedidosIA.length === 0,
      "a resposta guardada sai, sozinha", r.msgs);
    r = await rodar("Ver a resposta", verResposta, { payload: "a:ver_resposta" });
    conferir(r.msgs.length === 0, "tocou de novo, já sem resposta guardada: nada", r.msgs);
    respostaIA = ia("Olha as vagas:", {
      perfil: "trabalho",
      acao: "buscar_vagas",
      busca: { texto: "atendente", funcoes: ["atendente"], parecidas: [], jeito: [], categoria: "todas", cidade: "Goiânia", bairro: "", fora: "" },
    });
    r = await rodar("Atendimento", {
      perfil: "trabalho",
      historico: [...procurando, { de: "pessoa", texto: "Meio período, Goiânia" }, { de: "robo", texto: meioPeriodo }, { de: "pessoa", texto: "Atendimento" }],
    });
    conferir(!daSaida().some((x) => x.p_equipe) && buscas.length > 0, "Atendimento como resposta: a busca, sem passar para a equipe", daSaida());

    // quem pede a equipe: quando ela responde e os botões de voltar ao automático e de denunciar
    r = await rodar("Falar com a equipe", { pediu_equipe: true, perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "Falar com a equipe" }] }, { payload: "a:equipe" });
    conferir(
      daSaida()[0]?.p_equipe === true &&
        corpo(r.msgs[0]).startsWith("Certo! Vou pedir para alguém da equipe") &&
        corpo(r.msgs[0]).includes("toque em *Voltar ao automático*") &&
        JSON.stringify(botoesDe(r.msgs[0])) === JSON.stringify(["Voltar ao automático", "Denunciar"]),
      "Falar com a equipe: a passagem com Voltar ao automático e Denunciar",
      r.msgs[0],
    );

    // com a equipe: quem escreve esperando recebe o recado uma vez, sem "lida" nem "digitando…"
    const passagem = { de: "robo", texto: `${a.pedidoDaEquipe(quarta14h)}\n\n[Botões: Voltar ao automático · Denunciar]` };
    const naEquipe = (texto: string, extra: any = {}) =>
      rodar(texto, { situacao: "equipe", perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "Falar com a equipe" }, passagem, { de: "pessoa", texto }], ...extra });
    esperaMock = { mensagens: [{ de: "robo", texto: passagem.texto }] };
    r = await naEquipe("tenho 19 anos e procuro emprego de atendente no Centro");
    conferir(
      r.msgs.length === 1 &&
        corpo(r.msgs[0]).startsWith(a.MARCA_DA_ESPERA) &&
        corpo(r.msgs[0]).includes("Em breve alguém fala com você") &&
        JSON.stringify(botoesDe(r.msgs[0])) === JSON.stringify(["Voltar ao automático"]) &&
        r.lidas.length === 0 &&
        !daSaida().some((x) => x.p_equipe) &&
        pedidosIA.length + pedidosClaude.length === 0,
      "esperando a equipe: o recado com Voltar ao automático, sem IA e sem lida",
      r.msgs.map(corpo),
    );
    esperaMock = { mensagens: [{ de: "robo", texto: passagem.texto }, { de: "robo", texto: a.esperaDaEquipe(quarta14h) }] };
    r = await naEquipe("alguém aí?");
    conferir(r.msgs.length === 0, "esperando a equipe: o recado só uma vez", r.msgs.map(corpo));
    // o automático ofereceu mais vagas ao passar para a equipe, e a pessoa aceitou (22/12/2026, o Matheus)
    const ofereceu = {
      de: "robo",
      texto:
        "Matheus, sinto muito pela demora! Vou passar sua reclamação para a equipe do Publike, que responde por aqui amanhã de manhã. Enquanto isso, posso te mandar mais vagas da sua área (contábil, fiscal e DP) perto de você, se quiser.",
    };
    const aceite = "Tá bom pode sim vou agradecer muito";
    const comOferta = (texto: string) => ({ historico: [...procurando, { de: "pessoa", texto: "não responde" }, ofereceu, { de: "pessoa", texto }] });
    respostaIA = ia("Olha as vagas:", {
      perfil: "trabalho",
      acao: "buscar_vagas",
      busca: { texto: "atendente", funcoes: ["atendente"], parecidas: [], jeito: [], categoria: "todas", cidade: "Goiânia", bairro: "", fora: "" },
    });
    esperaMock = { mensagens: [ofereceu] };
    voltas = [];
    voltou = true;
    r = await naEquipe(aceite, comOferta(aceite));
    conferir(
      voltas.length === 1 && buscas.length > 0 && !r.msgs.some((x: any) => corpo(x).startsWith(a.MARCA_DA_ESPERA)),
      "aceitou as vagas oferecidas esperando a equipe: volta ao automático e busca",
      r.msgs.map(corpo),
    );
    voltas = [];
    r = await naEquipe("não, quero falar com a equipe", comOferta("não, quero falar com a equipe"));
    conferir(voltas.length === 0 && corpo(r.msgs[0]).startsWith(a.MARCA_DA_ESPERA), "não quis as vagas: segue com a equipe");
    conferir(!a.aceitouMaisVagas(passagem.texto, ["sim"]), "sem oferta de vagas: o sim não tira da equipe");
    esperaMock = { mensagens: [ofereceu, { de: "equipe", texto: "*Equipe do Publike:* Oi! Me conta." }] };
    r = await naEquipe(aceite, comOferta(aceite));
    conferir(voltas.length === 0 && r.msgs.length === 0, "a equipe já respondeu: a conversa é dela");
    esperaMock = { mensagens: [{ de: "robo", texto: passagem.texto }, { de: "equipe", texto: "*Equipe do Publike:* Oi! Me conta." }] };
    r = await naEquipe("sou atendente");
    conferir(r.msgs.length === 0, "com a equipe respondendo: silêncio", r.msgs.map(corpo));
    esperaMock = { mensagens: [{ de: "robo", texto: passagem.texto }] };
    r = await naEquipe("Obrigada!");
    conferir(r.msgs.length === 0, "esperando a equipe: o obrigada não ganha recado");
    esperaMock = { mensagens: [] };
    r = await naEquipe("oi, ainda tem a vaga?", { historico: [...procurando, { de: "pessoa", texto: "oi, ainda tem a vaga?" }] });
    conferir(
      r.msgs.length === 1 && corpo(r.msgs[0]).includes("quem te responde por aqui é uma pessoa da equipe") && corpo(r.msgs[0]).includes(a.MARCA_DA_ESPERA) && botoesDe(r.msgs[0]).length === 0,
      "a equipe assumiu sem conseguir avisar: o aviso, sem o botão de voltar",
      r.msgs.map(corpo),
    );
    esperaMock = { mensagens: [{ de: "robo", texto: a.passarParaEquipe("Para continuar,", quarta14h) }] };
    r = await naEquipe("quero publicar outra vaga");
    conferir(
      r.msgs.length === 1 && corpo(r.msgs[0]).startsWith(a.MARCA_DA_ESPERA) && botoesDe(r.msgs[0]).length === 0,
      "esperando pelo limite do dia: o recado sem o Voltar ao automático",
      r.msgs.map((x: any) => JSON.stringify(x).slice(0, 200)),
    );
    esperaErro = true;
    r = await naEquipe("oi?");
    conferir(r.msgs.length === 0, "sem a migração: com a equipe, silêncio como antes");
    esperaErro = false;
    // o "Voltar ao automático"
    voltas = [];
    r = await naEquipe("Voltar ao automático", {}, );
    conferir(voltas.length === 0, "Voltar ao automático escrito não é o toque");
    r = await rodar("Voltar ao automático", { situacao: "equipe", perfil: "trabalho", historico: [...procurando, passagem, { de: "pessoa", texto: "Voltar ao automático" }] }, { payload: "a:automatico" });
    conferir(
      voltas.length === 1 && corpo(r.msgs[0]) === a.voltouAoAutomatico("trabalho") && corpo(r.msgs[0]).includes("o que você faz e o bairro"),
      "Voltar ao automático: a conversa volta e a pergunta da busca",
      r.msgs.map(corpo),
    );
    voltou = false;
    r = await rodar("Voltar ao automático", { situacao: "equipe", perfil: "trabalho", historico: [...procurando, passagem] }, { payload: "a:automatico" });
    conferir(r.msgs.length === 0, "Voltar ao automático que não voltou (a equipe já tinha devolvido): sem resposta repetida");
    voltou = true;
    r = await rodar("Voltar ao automático", { perfil: null, historico: [...comeco, passagem] }, { payload: "a:automatico" });
    conferir(
      corpo(r.msgs[0]) === a.voltouAoAutomatico(null) && botoesDe(r.msgs[0]).length === 3,
      "Voltar ao automático com a conversa já no automático: a resposta e os botões do começo",
      r.msgs[0],
    );

    // a denúncia: o botão, o aviso de situação real, o relato e a equipe
    r = await rodar("Denunciar", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "Denunciar" }] }, { payload: "a:denunciar" });
    conferir(
      corpo(r.msgs[0]).includes("*A denúncia é para situações reais*") &&
        corpo(r.msgs[0]).includes("Denúncia falsa atrapalha") &&
        JSON.stringify(botoesDe(r.msgs[0])) === JSON.stringify(["Sim, é real", "Não, voltar"]),
      "Denunciar: o aviso de que é para situações reais, com Sim e Não",
      corpo(r.msgs[0]),
    );
    r = await rodar("quero denunciar uma empresa", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "quero denunciar uma empresa" }] });
    conferir(corpo(r.msgs[0]).includes("situações reais") && pedidosIA.length + pedidosClaude.length === 0, "quero denunciar escrito: o mesmo aviso, sem IA");
    for (const t of ["denunciar", "Quero fazer uma denúncia", "como denuncio?", "denúncia"]) conferir(a.querDenunciar(t), `quer denunciar: ${t}`);
    for (const t of ["fui denunciado?", "a vaga de auxiliar de denúncias", "não quero denunciar ninguém, só saber da vaga de motorista no setor bueno amanhã cedo"])
      conferir(!a.querDenunciar(t), `não é pedido de denúncia: ${t}`);
    const aviso = { de: "robo", texto: `${a.AVISO_DA_DENUNCIA}\n\n[Botões: Sim, é real · Não, voltar]` };
    r = await rodar("Não, voltar", { perfil: "trabalho", historico: [...procurando, aviso, { de: "pessoa", texto: "Não, voltar" }] }, { payload: "a:denuncia-nao" });
    conferir(corpo(r.msgs[0]).startsWith(a.DENUNCIA_NAO), "Não, voltar: sem denúncia");
    r = await rodar("Sim, é real", { perfil: "trabalho", historico: [...procurando, aviso, { de: "pessoa", texto: "Sim, é real" }] }, { payload: "a:denuncia-sim" });
    conferir(corpo(r.msgs[0]) === a.PEDIR_O_RELATO && corpo(r.msgs[0]).includes("não pague nada"), "Sim, é real: o pedido do relato");
    const pedido = { de: "robo", texto: a.PEDIR_O_RELATO };
    denuncias = [];
    const relato = "A empresa Padaria X pediu R$ 80 de uniforme no Pix antes da entrevista de auxiliar de cozinha";
    r = await rodar(relato, { perfil: "trabalho", historico: [...procurando, aviso, { de: "pessoa", texto: "Sim, é real" }, pedido, { de: "pessoa", texto: relato }] });
    conferir(
      denuncias.length === 1 &&
        denuncias[0].p_detalhes === relato &&
        corpo(r.msgs[0]).startsWith(a.MARCA_DA_DENUNCIA) &&
        corpo(r.msgs[0]).includes("em breve") &&
        pedidosIA.length + pedidosClaude.length === 0 &&
        buscas.length === 0,
      "o relato vira a denúncia e a resposta diz quando a equipe fala",
      { denuncias, msgs: r.msgs.map(corpo) },
    );
    denuncias = [];
    r = await rodar("oi", { perfil: "trabalho", historico: [...procurando, pedido, { de: "pessoa", texto: "oi" }] });
    conferir(denuncias.length === 0 && corpo(r.msgs[0]) === a.PEDIR_O_RELATO_DE_NOVO, "relato curto demais: pede mais uma vez");
    r = await rodar("pix 80", { perfil: "trabalho", historico: [...procurando, pedido, { de: "pessoa", texto: "oi" }, { de: "robo", texto: a.PEDIR_O_RELATO_DE_NOVO }, { de: "pessoa", texto: "pix 80" }] });
    conferir(denuncias.length === 1 && denuncias[0].p_detalhes === "pix 80", "depois do pedido de mais detalhe, o que vier é o relato", denuncias);
    denuncias = [];
    r = await rodar("não", { perfil: "trabalho", historico: [...procurando, pedido, { de: "pessoa", texto: "não" }] });
    conferir(denuncias.length === 0 && corpo(r.msgs[0]) === a.DENUNCIA_CANCELADA, "não, depois do pedido: desistiu, sem denúncia");
    r = await rodar("[a pessoa mandou uma foto]", { perfil: "trabalho", historico: [...procurando, pedido, { de: "pessoa", texto: "[a pessoa mandou uma foto]" }] });
    conferir(
      denuncias.length === 1 && denuncias[0].p_detalhes === "(a pessoa mandou uma foto)" && corpo(r.msgs[0]).includes("conte também por escrito"),
      "o print no lugar do relato: a denúncia e o pedido de contar por escrito",
      { denuncias, msgs: r.msgs.map(corpo) },
    );
    // com a equipe, depois da denúncia: o resto entra nela (o primeiro ganha o Anotei)
    denuncias = [];
    const recebida = { de: "robo", texto: a.denunciaRecebida(quarta14h) };
    esperaMock = { mensagens: [recebida] };
    r = await rodar("o nome dela é Maria", { situacao: "equipe", perfil: "trabalho", historico: [...procurando, pedido, { de: "pessoa", texto: relato }, recebida, { de: "pessoa", texto: "o nome dela é Maria" }] });
    conferir(denuncias.length === 1 && corpo(r.msgs[0]) === a.ANOTEI_NA_DENUNCIA, "depois da denúncia: entra nela, com o Anotei", { denuncias, msgs: r.msgs.map(corpo) });
    // depois do Anotei, o que vier é de quem espera a equipe: o recado, uma vez, e fora da denúncia
    esperaMock = { mensagens: [recebida, { de: "robo", texto: a.ANOTEI_NA_DENUNCIA }] };
    r = await rodar("tem vaga de vendedora no Centro?", { situacao: "equipe", perfil: "trabalho", historico: [...procurando, recebida, { de: "pessoa", texto: "x" }, { de: "robo", texto: a.ANOTEI_NA_DENUNCIA }, { de: "pessoa", texto: "tem vaga de vendedora no Centro?" }] });
    conferir(
      denuncias.length === 1 && corpo(r.msgs[0]).startsWith(a.MARCA_DA_ESPERA) && JSON.stringify(botoesDe(r.msgs[0])) === JSON.stringify(["Voltar ao automático"]),
      "depois do Anotei: o recado de quem espera a equipe, fora da denúncia",
      { denuncias, msgs: r.msgs.map(corpo) },
    );
    esperaMock = { mensagens: [recebida] };
    r = await rodar("obrigada", { situacao: "equipe", perfil: "trabalho", historico: [...procurando, recebida, { de: "pessoa", texto: "obrigada" }] });
    conferir(denuncias.length === 1 && r.msgs.length === 0, "o obrigada depois da denúncia: nada");
    // a equipe já conversando: "denunciar" escrito é com ela
    esperaMock = { mensagens: [{ de: "equipe", texto: "*Equipe do Publike:* Oi!" }] };
    r = await rodar("quero denunciar", { situacao: "equipe", perfil: "trabalho", historico: [...procurando, { de: "equipe", texto: "*Equipe do Publike:* Oi!" }, { de: "pessoa", texto: "quero denunciar" }] });
    conferir(r.msgs.length === 0, "com a equipe conversando, o denunciar escrito fica para ela");
    // mas o toque no botão vale
    r = await rodar("Denunciar", { situacao: "equipe", perfil: "trabalho", historico: [...procurando, passagem, { de: "pessoa", texto: "Denunciar" }] }, { payload: "a:denunciar" });
    conferir(corpo(r.msgs[0]).includes("situações reais"), "com a equipe, o toque em Denunciar vale");
    // sem a migração: a equipe, do jeito de sempre
    denunciaErro = true;
    r = await rodar(relato, { perfil: "trabalho", historico: [...procurando, pedido, { de: "pessoa", texto: relato }] });
    conferir(daSaida()[0]?.p_equipe === true && corpo(r.msgs[0]).startsWith("Para te ajudar direitinho"), "a denúncia sem a migração: a equipe pelo e-mail de sempre");
    denunciaErro = false;
    esperaMock = null;

    // a IA passa para a equipe por golpe: com o botão Denunciar
    respostaIA = ia("O Publike nunca cobra de quem procura trabalho: não pague nada. Vou pedir para alguém da equipe te responder por aqui.", { perfil: "trabalho", acao: "equipe" });
    r = await rodar("me pediram um pix de 50 reais para o uniforme, é golpe?", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "me pediram um pix de 50 reais para o uniforme, é golpe?" }] });
    conferir(daSaida()[0]?.p_equipe === true && JSON.stringify(botoesDe(r.msgs[0])) === JSON.stringify(["Denunciar"]), "golpe: a IA passa para a equipe com o Denunciar", r.msgs[0]);
    respostaIA = ia("Vou pedir para alguém da equipe te ajudar com a sua conta.", { perfil: "trabalho", acao: "equipe" });
    r = await rodar("não consigo entrar na minha conta", { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: "não consigo entrar na minha conta" }] });
    conferir(botoesDe(r.msgs[0]).length === 0, "a conta: a equipe sem o Denunciar");

    // o código de entrar digitado na conversa
    r = await rodar("562958", { perfil: "trabalho", historico: [...procurando, { de: "robo", texto: "[Código de acesso enviado]" }, { de: "pessoa", texto: "562958" }] });
    conferir(corpo(r.msgs[0]) === a.CODIGO_NA_CONVERSA && pedidosIA.length + pedidosClaude.length === 0, "o código digitado aqui: vai no site, e é só da pessoa");
    r = await rodar("1950", { perfil: "contratar", historico: [{ de: "robo", texto: "Qual é o salário?" }, { de: "pessoa", texto: "1950" }] });
    conferir(corpo(r.msgs[0]) !== a.CODIGO_NA_CONVERSA, "um número que não vem depois do código não é o código");

    // a assinatura e os avisos da equipe
    conferir(a.assinadaPelaEquipe("Oi, tudo bem?") === "*Equipe do Publike:* Oi, tudo bem?", "a resposta da equipe vai assinada");
    conferir(a.assinadaPelaEquipe("*Equipe do Publike:* Oi") === "*Equipe do Publike:* Oi", "a assinatura não vai duas vezes");
    conferir(a.equipeAssumiu("~Raphael").startsWith("*Equipe do Publike:* Oi, Raphael! Agora quem fala com você por aqui é uma pessoa da equipe"), "o aviso de que a equipe assumiu, pelo nome");
    conferir(a.equipeAssumiu("Loja do Zé").startsWith("*Equipe do Publike:* Oi! Agora"), "o aviso sem nome de gente");
    conferir(a.VOLTEI_COM_BOTOES.includes("atendimento automático") && a.AVISO_DA_VOLTA.includes("escrever *equipe*"), "a volta diz que é o automático e como chamar a equipe");

    // a equipe devolveu: o aviso da volta antes da resposta (e marca que saiu)
    const avisoDaVolta = { texto: a.AVISO_DA_VOLTA, enviado: false };
    respostaIA = ia("O Publike é grátis para quem procura trabalho.", { perfil: "trabalho" });
    r = await rodar("é pago?", { perfil: "trabalho", historico: [...procurando, { de: "equipe", texto: "*Equipe do Publike:* Oi!" }, { de: "pessoa", texto: "é pago?" }] }, { retomada: true, aviso: avisoDaVolta });
    conferir(
      avisoDaVolta.enviado && corpo(r.msgs[0]) === a.AVISO_DA_VOLTA && corpo(r.msgs[1]).includes("grátis") && daSaida()[0]?.p_texto === a.AVISO_DA_VOLTA,
      "devolver: o aviso da volta e depois a resposta",
      r.msgs.map(corpo),
    );
    const semResposta = { texto: a.AVISO_DA_VOLTA, enviado: false };
    r = await rodar("ok", { perfil: "trabalho", historico: [...procurando, { de: "equipe", texto: "*Equipe do Publike:* Resolvido!" }, { de: "pessoa", texto: "ok" }] }, { retomada: true, aviso: semResposta });
    conferir(!semResposta.enviado && r.msgs.length === 0, "devolver com um ok: sem resposta, o aviso fica para quem chamou", r.msgs.map(corpo));
  }

  // o lembrete do currículo (migração 20271116120000)
  {
    const com = a.textoDoLembreteDeCurriculo("Ana Paula Souza", "Auxiliar fiscal", true);
    conferir(
      com.startsWith("Oi, Ana! 😊 A sua candidatura para *Auxiliar fiscal* já está com a empresa.") &&
        com.includes("*Enviar meu currículo*") &&
        com.includes("*Fazer meu currículo*"),
      "lembrete do currículo: nome, vaga e os dois botões",
      com,
    );
    const pede = a.textoDoLembreteDeCurriculo("Ana Paula Souza", "Auxiliar fiscal", true, true);
    conferir(
      pede.startsWith("Oi, Ana! 😊 O seu interesse na vaga de *Auxiliar fiscal* *ainda não é candidatura*") &&
        pede.includes("vira candidatura na hora") && !pede.includes("já está com a empresa"),
      "lembrete do currículo na vaga que pede: o interesse ainda não é candidatura",
      pede,
    );
    const sem = a.textoDoLembreteDeCurriculo(null, null, false);
    conferir(
      sem.startsWith("Oi! 😊 A sua candidatura já está com a empresa.") && !sem.includes("Fazer meu currículo") && sem.length < 1024,
      "lembrete do currículo: sem nome, sem vaga e sem os botões",
      sem,
    );
    // quem só procurou vagas, sem candidatura, e a conta sem e-mail (migração 20280205120000)
    const procurou = a.textoDoLembreteDeCurriculo("Ana Paula Souza", null, true, false, {
      candidatou: false,
      pedirEmail: true,
    });
    conferir(
      procurou.startsWith("Oi, Ana! 😊 Para as empresas te chamarem, falta o seu currículo") &&
        !procurou.includes("candidatura") &&
        procurou.includes("*Fazer meu currículo*") &&
        procurou.includes("escrever seu e-mail aqui") &&
        procurou.length < 1024,
      "lembrete de quem só procurou: o currículo e o pedido do e-mail",
      procurou,
    );
    const comEmail = a.textoDoLembreteDeCurriculo("Ana", "Auxiliar fiscal", true, false, { candidatou: true });
    conferir(!comEmail.includes("e-mail"), "a conta com e-mail: sem o pedido", comEmail);
  }

  // a resposta automática da empresa (migração 20271119120000): o texto
  {
    const ra = await import("../src/lib/resposta-automatica");
    const automaticas = [
      "Oliver Consultoria agradece seu contato. Estaremos avaliando seu currículo e caso tenha aderência aos requisitos da vaga, entraremos em contato.😊",
      "Oliverh Consultoria agradece seu contato. Estaremos avaliando o seu currículo e caso tenha adeerência aos requisitos da vaga, entraremos em contato.😊",
      "Olá! Agradecemos o seu contato. Em breve retornaremos.",
      "Obrigado por entrar em contato com a Padaria Pão de Ouro! Em breve um atendente vai te responder.",
      "Esta é uma mensagem automática. Nosso horário de atendimento é de segunda a sexta, das 8h às 18h.",
      "Olá! No momento estamos fora do horário de atendimento. Assim que possível responderemos.",
      "Seja bem-vindo à Drogaria Saúde! Aguarde um momento que já vamos te atender.",
      // a da Rivyera (02/12/2026): "agradece ao seu contato", com duas palavras no meio
      "A Rivyera Pessoas & Processos, agradece ao seu contato.\nSe estiver enviado seu currículo, avaliaremos de acordo com o perfil das vagas disponíveis e caso tenha aderência com a vaga entraremos em contato.\nPara dúvidas ou informações sobre vagas ou em geral, pedimos que envie uma mensagem de texto, e um (a) de nossos (as) consultores (as) responderão assim que possível.\nSiga-nos em nosso Instagram e acompanhe a publicação de vagas: @rivyeraoficial.",
      // o "obrigada pelo interesse" (07/12/2026)
      "Obrigada pelo interesse. Estamos em processo de recrutamento. Envie seu currículo por aqui, vamos analisá-lo e se ele atender os requisitos da vaga, entraremos em contato com você. Até logo!",
      "Agradecemos sua mensagem. Não estamos disponíveis no momento, mas responderemos assim que possível.",
    ];
    // as que valem até como a primeira mensagem da conversa (15/12/2026): o menu do robô da empresa e a empresa
    // fechada, na voz dela, que respondem ao aviso do Publike (a curtida, "a vaga ainda está aberta?"), que vai fora
    // da conversa
    const certas = [
      "Olá! Seja bem-vindo(a) à Peopleware RH!\n\nAgradecemos por entrar em contato conosco!\n\nPara facilitar seu atendimento, escolha uma das opções abaixo e continue sua conversa com nossa equipe.\n\n🚀 Quer ficar por dentro das oportunidades de emprego?\n\nParticipe do nosso grupo exclusivo de vagas no WhatsApp e receba novidades sobre novas oportunidades de trabalho em primeira mão!\n\n*1* - Sou candidato(a), e gostaria de ver as vagas que estão em aberto.\n*2* - Recrutamento\n*3* - Departamento Pessoal\n*4* - Sou empresa e quero abrir vagas",
      "Olá! não recebemos currículos através do WhatsApp. Sobre nossas vagas, verifique nosso site e realize seu cadastro. Caso tenhamos vagas de acordo com seu perfil profissional, entraremos em contato.\n\n*Para agilizarmos o seu atendimento nos passe a sua vaga de interesse, após selecionar a opção 1*\n\n*1* - Informe sua vaga de interesse\n*2* - Falar com um atendente\n*3* - Encerrar o atendimento",
      "Desculpe, no momento não estamos disponíveis, nosso horário de atendimento é de Segunda á Sexta das 08:30 ás 12h e das 13h ás 18h. Responderemos sua mensagem o mais breve possível. Não recebemos currículos pelo WhatsApp, verifique nossas vagas e faça seu cadastro em nosso site.",
      "Oie… Que bom ter você aqui 😊\nNesse momento estamos fora do horário de atendimento, mas deixe abaixo sua mensagem que te respondo no próximo dia útil 🩶",
      automaticas[4],
    ];
    for (const x of [...automaticas, ...certas])
      conferir(ra.pareceRespostaAutomatica(x), `resposta automática: ${x.slice(0, 40)}`);
    for (const x of certas) {
      const primeira = [{ de: "pessoa", texto: x }];
      conferir(ra.respostaAutomaticaDaEmpresa(x, primeira), `certa, até na primeira mensagem: ${x.slice(0, 40)}`);
    }
    const interesse = { de: "pessoa", texto: automaticas[8] };
    const convite = { de: "robo", texto: "Oi! Vi que vocês estão contratando." };
    conferir(
      !ra.respostaAutomaticaDaEmpresa(interesse.texto, [interesse]) &&
        ra.respostaAutomaticaDaEmpresa(interesse.texto, [convite, interesse]),
      "o agradecimento só vale depois de uma mensagem do Publike",
    );
    const deGente = [
      "oie, bom diua!",
      "Com quem eu falo?",
      "Com carteira (CLT)",
      "Obrigado pelo contato, mas já preenchemos a vaga.",
      "Agradeço o contato, vou ver com o meu chefe e te retorno.",
      "Bom dia! Em breve te mando a vaga certinha.",
      "Sim, pode publicar",
      "Estamos contratando vendedora para a loja do shopping, salário de R$ 2.000 mais comissão",
      // quem pede desculpa pela hora, quem fala da resposta automática, quem quer gente
      "Boa noite! Desculpe escrever fora do horário comercial, vocês têm vaga de vendedora?",
      "Recebi uma mensagem automática de vocês, mas quero publicar uma vaga",
      "Essa é uma resposta automática? Quero falar com alguém",
      "Quero falar com um atendente, por favor",
      "Obrigada pelo interesse! Vou ver com a gerente e te falo.",
      // a vaga com a lista numerada e o horário da loja
      "Vaga de recepcionista\n1 - Experiência com agenda\n2 - Ensino médio completo\nNosso horário de funcionamento é das 8h às 18h. Salário R$ 1.700, Setor Bueno. Interessadas falar com a Ana.",
    ];
    for (const x of deGente) conferir(!ra.pareceRespostaAutomatica(x), `não é resposta automática: ${x.slice(0, 40)}`);
    const conversa = [
      { de: "robo", texto: "Oi! Deixei a vaga pronta." },
      { de: "pessoa", texto: automaticas[0] },
      { de: "pessoa", texto: "oie, bom dia!" },
    ];
    conferir(
      JSON.stringify(ra.semRespostasAutomaticas(conversa)) === JSON.stringify([conversa[0], conversa[2]]),
      "a conversa sem a resposta automática",
    );
    conferir(
      ra.semRespostasAutomaticas([{ de: "pessoa", texto: automaticas[2] }]).length === 1 &&
        ra.semRespostasAutomaticas([...conversa.slice(0, 1), { de: "pessoa", texto: automaticas[2] }]).length === 2,
      "a mensagem de agora e a primeira da conversa ficam",
    );
    const anuncio = { de: "pessoa", texto: "Oi, quero anunciar uma vaga" };
    const semAFechada = ra.semRespostasAutomaticas([{ de: "pessoa", texto: certas[3] }, anuncio]);
    conferir(
      JSON.stringify(semAFechada) === JSON.stringify([anuncio]),
      "a certa sai do que o atendimento lê, mesmo antes de uma mensagem do Publike",
    );
  }

  // o obrigado depois de publicar (migração 20271119120000)
  {
    const um = a.textoDoAgradecimento("Kele Oliveira Consultoria - Oliverh", "Vendedora(a)", 1, 0);
    conferir(
      um.startsWith("Oi, Kele! Obrigado por publicar a vaga de *Vendedora(a)* no Publike 🙏") &&
        um.includes("Ela já aparece para quem procura trabalho perto") &&
        um.includes("é só mandar a foto do anúncio aqui") &&
        um.length < 1024,
      "obrigado: uma vaga, sem candidatos, com o canal aberto",
      um,
    );
    const varias = a.textoDoAgradecimento(null, null, 3, 2);
    conferir(
      varias.startsWith("Oi! Obrigado por publicar as 3 vagas no Publike") &&
        varias.includes("2 pessoas já se candidataram") &&
        varias.includes("*Ver os candidatos*"),
      "obrigado: várias vagas, com candidatos",
      varias,
    );
    conferir(a.textoDoAgradecimento("Ana", "Caixa", 1, 1).includes("1 pessoa já se candidatou."), "obrigado: 1 candidato");
  }

  // --- O estágio (02/12/2026; migração 20271120120000): o que estuda agora na leitura e na prévia, e a pergunta do
  // período depois da candidatura ------------------------------------------------------------------------------------
  {
    const lc = await import("../src/lib/ia/curriculo-do-arquivo");
    const cvw = await import("../src/lib/curriculo-pelo-whatsapp");
    const cw = await import("../src/lib/servidor/candidatar-pelo-whatsapp");
    const ler = (estudando: unknown) =>
      lc.limparCurriculoLido({ e_curriculo: true, titulo: "Auxiliar", estudando } as never, "2026-12").estudando;
    conferir(
      JSON.stringify(ler({ situacao: "sim", nivel: "superior", curso: "Direito", periodo: 5, unidade: "periodo", turno: "" })) ===
        JSON.stringify({ situacao: "sim", nivel: "superior", curso: "Direito", periodo: 5, unidade: "periodo", em: null, turno: null }),
      "leitura: faço Direito, 5º período",
      ler({ situacao: "sim", nivel: "superior", curso: "Direito", periodo: 5, unidade: "periodo", turno: "" }),
    );
    const semNumero = ler({ situacao: "sim", nivel: "tecnico", curso: "Enfermagem", periodo: 0, unidade: "periodo", turno: "noite" });
    conferir(semNumero?.situacao === "sim" && semNumero.periodo === null && semNumero.turno === "noite", "leitura: sem o período (0)", semNumero);
    const demais = ler({ situacao: "sim", nivel: "superior", curso: "Direito", periodo: 15, unidade: "periodo", turno: "" });
    conferir(demais?.situacao === "sim" && demais.periodo === null, "leitura: o período fora da lista sai", demais);
    conferir(ler({ situacao: "sim", nivel: "superior", curso: "", periodo: 3, unidade: "periodo", turno: "" }) === null, "leitura: faculdade sem curso não serve");
    conferir(ler({ situacao: "sim", nivel: "superior", curso: "62 99999-0000", periodo: 3, unidade: "periodo", turno: "" }) === null, "leitura: o contato no curso sai");
    const medio = ler({ situacao: "sim", nivel: "medio", curso: "x", periodo: 2, unidade: "ano", turno: "manha" });
    conferir(medio?.situacao === "sim" && medio.curso === "" && medio.periodo === 2 && medio.unidade === "ano", "leitura: 2º ano do ensino médio", medio);
    conferir(JSON.stringify(ler({ situacao: "nao", nivel: "", curso: "", periodo: 0, unidade: "periodo", turno: "" })) === '{"situacao":"nao"}', "leitura: trancou");
    conferir(ler({ situacao: "", nivel: "", curso: "", periodo: 0, unidade: "periodo", turno: "" }) === null && ler(undefined) === null, "leitura: sem nada, null");
    // o currículo preparado guarda o já limpo: lido de novo, fica igual
    const guardado = ler({ situacao: "sim", nivel: "superior", curso: "Direito", periodo: 5, unidade: "periodo", turno: "" });
    conferir(JSON.stringify(ler(guardado)) === JSON.stringify(guardado), "leitura: o guardado lido de novo fica igual");
    conferir(
      lc.regraDoEstudando("dito").includes('"faço Direito, tô no 5º período"') && lc.regraDoEstudando("escrito").includes("não calcule pela data"),
      "leitura: a regra do estudando no pedido da IA",
    );
    conferir((lc.ESQUEMA_DO_CURRICULO.required as readonly string[]).includes("estudando"), "leitura: o esquema pede o estudando");

    const montado = {
      titulo: "Auxiliar administrativo",
      resumo: "",
      habilidades: [],
      escolaridade: "superior_incompleto",
      curso: "Direito",
      estudos: [],
      experiencias: [],
      cursos: [],
      cnh: "",
      disponibilidade: [],
      estudando: { situacao: "sim", nivel: "superior", curso: "Direito", periodo: 5, unidade: "periodo", em: null, turno: "noite" } as const,
    };
    const previa = cvw.previaDoCurriculo(montado, "2026-12");
    conferir(previa.includes("*Estuda agora:* Direito · 5º período · aulas à noite"), "prévia: o que estuda agora", previa);
    conferir(!cvw.previaDoCurriculo({ ...montado, estudando: null }, "2026-12").includes("Estuda agora"), "prévia: sem estudando, sem a linha");
    // a prévia que não cabe (02/12/2026, o currículo do Wilson): as listas encurtam antes, e a experiência mais recente
    // fica (o título "Experiência" nunca sozinho)
    const comprido = {
      ...montado,
      titulo: "Auxiliar administrativo",
      escolaridade: "superior_incompleto",
      curso: "Tecnologia em Gestão de Serviços Jurídicos Notariais e de Registro - UNIP Polo",
      estudando: null,
      experiencias: [
        { cargo: "Auxiliar administrativo", onde: "Escritório de contabilidade", inicio: "2024-03", fim: "", atual: true, descricao: "Lançamentos, arquivo de documentos, atendimento a clientes e conferência de notas fiscais." },
        { cargo: "Atendente de banco", onde: "Correspondente bancário", inicio: "2021-01", fim: "2023-12", atual: false, descricao: "Abertura de contas, empréstimos consignados e atendimento ao público." },
        { cargo: "Repositor", onde: "Supermercado", inicio: "2019-02", fim: "2020-10", atual: false, descricao: "Reposição de gôndolas e controle de validade." },
      ],
      cursos: ["Conhecimentos Bancários", "Departamento Pessoal", "Gestão de Recursos Humanos RH", "Investimento no Mercado Financeiro", "Administração de Mercado de Trabalho"],
      habilidades: ["Organização e responsabilidade", "Facilidade para aprender novas tarefas", "Procedimentos e relacionamento", "Organização documental", "Conhecimentos contábeis", "Conhecimentos bancários", "Interesse por tecnologia e informática", "Trabalho em equipe", "Comunicação", "Pacote Office"],
    };
    const curta = cvw.previaDoCurriculo(comprido, "2026-12", 560);
    conferir(
      curta.length <= 560 && curta.includes("*Experiência*\n• Auxiliar administrativo – Escritório de contabilidade") &&
        /\*Sabe fazer:\* .* e mais \d+/.test(curta) && !/\*Experiência\*\n\n/.test(curta) && !curta.endsWith("…"),
      "prévia que não cabe: as listas encurtam e a experiência mais recente fica",
      curta,
    );
    const semNada = cvw.previaDoCurriculo({ ...comprido, experiencias: [] }, "2026-12", 200);
    conferir(semNada.length <= 200 && !semNada.includes("*Experiência*"), "prévia sem experiência: sem o título", semNada);

    const contabil = { niveis: ["superior"], cursos: ["Ciências Contábeis"], parecidos: false, unidade: "periodo", de: 1, ate: 5 };
    const p1 = cw.perguntaDoEstagio(contabil, { escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudos: [], estudando: null }, "2026-12-02");
    conferir(
      p1?.botao === "Dizer o que estudo" && p1.texto.startsWith("🎓 *Você ainda está estudando?* Essa vaga é para estudantes de Ciências Contábeis") &&
        p1.texto.endsWith("Toque em *Dizer o que estudo*."),
      "candidatura: o currículo pela metade, a pergunta com o botão",
      p1,
    );
    const p2 = cw.perguntaDoEstagio(
      contabil,
      { escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudos: [], estudando: { situacao: "sim", nivel: "superior", curso: "Ciências Contábeis", periodo: null, unidade: "periodo", em: null, turno: null } },
      "2026-12-02",
    );
    conferir(p2?.botao === "Dizer o período" && p2.texto.includes("*Em que período você está?*"), "candidatura: sem o período", p2);
    const p3 = cw.perguntaDoEstagio(
      contabil,
      { escolaridade: "superior_incompleto", curso: "Ciências Contábeis", estudos: [], estudando: { situacao: "sim", nivel: "superior", curso: "Ciências Contábeis", periodo: 3, unidade: "periodo", em: "2026-11-01", turno: null } },
      "2026-12-02",
    );
    conferir(p3 === null, "candidatura: o período dito, nada", p3);
    conferir(cw.perguntaDoEstagio(contabil, { escolaridade: "superior", curso: "Ciências Contábeis" }, "2026-12-02") === null, "candidatura: formado, nada (a empresa decide)");
    conferir(cw.perguntaDoEstagio(null, { escolaridade: "superior_incompleto" }, "2026-12-02") === null, "candidatura: fora do estágio, nada");
    conferir(cw.perguntaDoEstagio(contabil, null, "2026-12-02") === null, "candidatura: sem currículo, nada");
  }

  // --- A comunidade (14/12/2026; claude/plano-comunidade.md): a dúvida já respondida no site vai para a IA, e o botão
  // leva à pergunta ------------------------------------------------------------------------------------------------
  {
    const golpe = {
      id: "c0de0001-0000-4000-8000-000000000002",
      area: "geral",
      texto: "Pediram R$ 89 pelo curso do Jovem Aprendiz. É normal?",
      resposta: "Não. No Jovem Aprendiz de verdade, o curso é de graça para o jovem. Se pedirem dinheiro, é golpe.",
    };
    const demissao = {
      id: "c0de0001-0000-4000-8000-000000000001",
      area: "geral",
      texto: "Pedi demissão. Tenho direito ao seguro-desemprego?",
      resposta: "Não. O seguro-desemprego é para quem foi demitido sem justa causa.",
    };
    const entrevista = {
      id: "c0de0001-0000-4000-8000-000000000007",
      area: "cozinha",
      texto: "Como é a entrevista para auxiliar de cozinha?",
      resposta: "Costuma ser rápida, no próprio restaurante, e muitas pedem um teste na hora.",
    };
    const lista = [demissao, golpe, entrevista];
    const parecidas = (t: string) => a.perguntasParecidas(t, lista).map((p) => p.id);
    conferir(parecidas("pediram 89 reais pelo curso do jovem aprendiz, é normal?")[0] === golpe.id, "comunidade: o curso pago acha o golpe");
    conferir(parecidas("pedi demissao, tenho direito ao seguro desemprego?")[0] === demissao.id, "comunidade: a demissão acha o seguro");
    conferir(parecidas("como é a entrevista de auxiliar de cozinha?")[0] === entrevista.id, "comunidade: a entrevista de cozinha");
    conferir(parecidas("tem vaga de motorista no setor bueno?").length === 0, "comunidade: vaga de motorista não puxa pergunta");
    conferir(parecidas("oi, tudo bem?").length === 0, "comunidade: o oi não puxa pergunta");

    comunidadeNoAr = lista;
    a.esquecerComunidade();
    // o número é o da lista que foi para a IA (só as parecidas: aqui, a do golpe)
    respostaIA = ia("Não é normal. No Jovem Aprendiz de verdade, o curso não é cobrado do jovem: não pague.", {
      perfil: "trabalho",
      comunidade: 1,
    });
    const pergunta = "pediram 89 reais pelo curso do jovem aprendiz, é normal?";
    r = await rodar(pergunta, { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: pergunta }] });
    const pedido = JSON.stringify([...pedidosIA, ...pedidosClaude]);
    conferir(
      pedido.includes("1. Pergunta: Pediram R$ 89 pelo curso") && !pedido.includes("Pergunta: Pedi demissão"),
      "comunidade: a pergunta parecida vai para a IA",
    );
    conferir(
      botao(r.msgs[0]) === "Ver na comunidade" &&
        String(r.msgs[0]?.interactive?.action?.parameters?.url ?? "").includes(`/comunidade/${golpe.id}`) &&
        corpo(r.msgs[0]).endsWith("Essa dúvida já foi respondida na comunidade do Publike, por quem é da área."),
      "comunidade: a resposta com o botão da pergunta",
      r.msgs,
    );
    // a IA não usou a comunidade: a resposta normal, sem o botão
    respostaIA = ia("Não é normal: não pague nada.", { perfil: "trabalho", comunidade: 0 });
    r = await rodar(pergunta, { perfil: "trabalho", historico: [...procurando, { de: "pessoa", texto: pergunta }] });
    conferir(botao(r.msgs[0]) !== "Ver na comunidade" && corpo(r.msgs[0]) === "Não é normal: não pague nada.", "comunidade: sem usar, sem botão", r.msgs);
    // quem contrata não recebe as perguntas
    respostaIA = ia("Certo.", { perfil: "contratar" });
    r = await rodar(pergunta, { perfil: "contratar", historico: [{ de: "pessoa", texto: pergunta }] });
    conferir(!JSON.stringify([...pedidosIA, ...pedidosClaude]).includes("1. Pergunta:"), "comunidade: quem contrata, sem as perguntas");
    comunidadeNoAr = [];
    a.esquecerComunidade();
  }

  // --- A correção da vaga preparada (15/12/2026; migração 20280117120000): a Kesley e a Maria Eduarda escreveram a
  // correção da vaga lida da foto e ouviram "Não achei uma vaga nessa mensagem" ---------------------------------------
  {
    const lv = await import("../src/lib/ia/ler-vagas");
    const vw = await import("../src/lib/vagas-pelo-whatsapp");
    const ldv = await import("../src/lib/leitura-de-vagas");
    vagasConfig = {
      ligado: true,
      fotos: true,
      pdf: true,
      texto: true,
      por_mensagem: 10,
      leituras_dia: 10,
      publicar_aqui: true,
      textos: {},
    };
    vagasDoLugar = [];
    const tokenAntes = "d".repeat(64);
    // o link da vaga nova (o banco de mentira dá "111…" à primeira vaga da leitura)
    const novoToken = "1".repeat(64);
    const vagaLida = (x: Record<string, unknown> = {}) => ({
      titulo: "Auxiliar de saúde bucal (ASB)",
      descricao: "Auxiliar o dentista no atendimento e cuidar da esterilização dos materiais.",
      categoria: "",
      oficio: "",
      regime: "clt",
      salario: null,
      salario_ate: null,
      unidade: "",
      ganhos: [],
      beneficios: [],
      outros_beneficios: [],
      escolaridade_minima: "",
      estagio: { niveis: [], cursos: [], parecidos: false, unidade: "periodo", de: null, ate: null },
      experiencia: "",
      cnh: "",
      jornada: "",
      modelo: "",
      pcd: "",
      escala: "6x1",
      dias: ["seg", "ter", "qua", "qui", "sex", "sab"],
      turnos: [{ inicio: "08:00", fim: "17:30" }],
      horario_obs: "Sábado das 8h às 12h",
      comeca_ja: false,
      cidade: "Goiânia",
      bairro: "Vila Nova",
      quantidade: 1,
      contratante: "",
      conferir: [],
      ...x,
    });
    const leituraDa = (vagas: unknown[], x: Record<string, unknown> = {}) => ({
      texto_lido: "",
      tipo: "vaga",
      motivo: "",
      empresa: { nome: "Clínica Sorriso", tipo: "empresa", whatsapp: [], telefones: [], email: "" },
      vagas,
      alertas: [],
      ...x,
    });
    const semana = ["seg", "ter", "qua", "qui", "sex"];
    const doisMil = { escala: "5x2", dias: semana, horario_obs: "", salario: 2000, unidade: "mes" };
    // a vaga preparada como ficou guardada: escala 5x2, R$ 2.000
    const antiga = lv.limparLeitura(leituraDa([vagaLida(doisMil)])).vagas[0];
    const dump = ldv.textoDasVagasPreparadas([antiga]);
    conferir(
      dump.startsWith("Auxiliar de saúde bucal (ASB)") &&
        dump.includes("2.000 / mês") &&
        dump.includes("Descrição:\nAuxiliar o dentista"),
      "a vaga preparada em texto, para ler de novo",
      dump,
    );
    const preparada = vw.respostaDasVagas({}, [antiga], 1, "", [], { publicarAqui: true });
    const daFoto = [
      { de: "pessoa", texto: "[a pessoa mandou uma foto]" },
      { de: "robo", texto: `${preparada.texto}\n\n[Botões: Sim, publicar · Conferir no site · Procuro emprego]` },
      { de: "pessoa", texto: "Conferir no site" },
      {
        de: "robo",
        texto: "Aqui você confere tudo, muda o que precisar e publica. É grátis e leva um minuto.\n\n[Botão: Conferir e publicar]",
      },
    ];
    const foto = (wamid: string, midia: string) => ({
      wamid,
      tipo: "imagem",
      midia,
      mime: "image/jpeg",
      legenda: null,
    });

    // a Kesley (09/12/2026): a correção depois do "Conferir no site" volta com a vaga corrigida e o "Sim, publicar"
    const kesley =
      "Por favor, corrija a prévia antes de publicar: a escala é 6x1, segunda a sexta das 8h às 17h30, e sábado das 8h às 12h. Deixe a remuneração como a combinar, sem valor.";
    paraCorrigir = {
      lote: "lote-antes",
      empresa: "Clínica Sorriso",
      vagas: [{ token: tokenAntes, rascunho: antiga }],
      midias: [foto("wf", "midia-foto")],
    };
    respostaIA = leituraDa([vagaLida()]);
    leituras = [];
    r = await rodar(kesley, { perfil: "contratar", historico: [...daFoto, { de: "pessoa", texto: kesley }] });
    const pedido = JSON.stringify(pedidosIA[0] ?? {});
    conferir(
      r.msgs.length === 1 &&
        corpo(r.msgs[0]).startsWith("Pronto! Corrigi a vaga:") &&
        corpo(r.msgs[0]).includes("Escala 6x1") &&
        corpo(r.msgs[0]).includes("Posso publicar assim?") &&
        !corpo(r.msgs[0]).includes("Faltou dizer o salário") &&
        (r.msgs[0]?.interactive?.action?.buttons ?? []).some((b: any) => b?.reply?.id === `a:publicar:${novoToken}`),
      "a correção da vaga da foto: a vaga corrigida, com o Sim, publicar da vaga nova",
      r.msgs.map(corpo),
    );
    conferir(
      pedidosIA.length === 1 &&
        pedido.includes("<correcao>") &&
        pedido.includes("a escala é 6x1") &&
        pedido.includes("<preparada>") &&
        pedido.includes("2.000 / mês") &&
        pedido.includes("data:image/jpeg"),
      "a correção: a IA lê a foto, a vaga como ficou e o que a pessoa escreveu",
      pedido.slice(0, 300),
    );
    conferir(
      leituras.length === 1 &&
        leituras[0].p_resultado === "vaga" &&
        leituras[0].p_motivo === "corrigida na conversa" &&
        leituras[0].p_fonte === "foto" &&
        saidas.some((s) => s.nome === "servidor_whatsapp_vagas_substituidas" && s.p_lote === "lote-novo"),
      "a correção: a leitura nova fica no lugar da de antes",
      { leituras, saidas: saidas.map((s) => s.nome) },
    );

    // a Maria Eduarda (15/12/2026): a correção na pergunta do lugar volta com a vaga corrigida e a pergunta de novo; a
    // foto que a Meta não guarda mais fica de fora
    const tecnico = {
      titulo: "Técnico(a) de análises clínicas",
      bairro: "",
      cidade: "",
      escala: "",
      dias: [],
      turnos: [],
    };
    const lida = (x: Record<string, unknown>) => lv.limparLeitura(leituraDa([vagaLida({ ...tecnico, ...x })])).vagas[0];
    const semLugar = lida({ horario_obs: "Seg a sáb, 7h às 17h" });
    const comLugar = vw.respostaDasVagas({}, [semLugar], 1, "", [], { perguntarLugar: true });
    const maria =
      "essa parte aqui está errada Horário: Seg a sáb, 7h às 17h · 44 horas semanais: seg a sex das 07h às 17h, com 2h de intervalo; sáb das 07h às 11h, sem intervalo. 36 horas semanais:";
    paraCorrigir = {
      lote: "lote-antes",
      empresa: null,
      vagas: [{ token: tokenAntes, rascunho: semLugar }],
      midias: [foto("w1", "midia-foto"), foto("w2", "midia-velha")],
    };
    const jornadas = "44h: seg a sex 7h–17h e sáb 7h–11h; 36h: seg a sex 7h–13h24 e sáb 7h–11h; 30h: seg a sex 7h–12h";
    respostaIA = leituraDa([vagaLida({ ...tecnico, horario_obs: jornadas })]);
    leituras = [];
    r = await rodar(maria, {
      perfil: "contratar",
      historico: [
        { de: "pessoa", texto: "[a pessoa mandou uma foto]" },
        { de: "pessoa", texto: "[a pessoa mandou uma foto]" },
        { de: "robo", texto: `${comLugar.texto}\n\n[Botões: Conferir no site · Procuro emprego]` },
        { de: "pessoa", texto: maria },
      ],
    });
    conferir(
      r.msgs.length === 1 &&
        corpo(r.msgs[0]).startsWith("Pronto! Corrigi a vaga:") &&
        corpo(r.msgs[0]).includes("30h: seg a sex 7h–12h") &&
        corpo(r.msgs[0]).includes("Para publicar aqui mesmo, só falta o lugar") &&
        !corpo(r.msgs[0]).includes("Faltou dizer") &&
        (r.msgs[0]?.interactive?.action?.buttons ?? []).some((b: any) => b?.reply?.title === "Conferir no site"),
      "a correção na pergunta do lugar: a vaga corrigida e a pergunta do lugar de novo, sem o que já faltava",
      r.msgs.map(corpo),
    );
    conferir(
      JSON.stringify(pedidosIA[0] ?? {}).split("data:image/jpeg").length === 2,
      "a foto que a Meta não guarda mais fica de fora",
    );

    // as 3 vagas montadas pela equipe: a correção volta com as 3 e o "Sim, publicar as 3", sem foto
    const jornada = (j: string, bairro = "Setor Aeroporto") => ({
      titulo: `${tecnico.titulo} (${j})`,
      bairro,
      cidade: "Goiânia",
    });
    const tres = ["44h", "36h", "30h"].map((j) => lida(jornada(j)));
    const doLote = vw.respostaDasVagas({}, tres, 3, "", [], { publicarAqui: true });
    paraCorrigir = {
      lote: "lote-antes",
      empresa: "IMD",
      vagas: tres.map((v, i) => ({ token: String(i + 7).repeat(64), rascunho: v })),
      midias: [],
    };
    const corrigidas = ["44h", "36h", "30h"].map((j) => jornada(j, j === "30h" ? "Setor Central" : undefined));
    respostaIA = leituraDa(corrigidas.map((x) => vagaLida({ ...tecnico, ...x })));
    leituras = [];
    const central = "A de 30 horas é no Setor Central";
    r = await rodar(central, {
      perfil: "contratar",
      historico: [
        { de: "robo", texto: `${doLote.texto}\n\n[Botões: Sim, publicar as 3 · Conferir no site · Procuro emprego]` },
        { de: "pessoa", texto: central },
      ],
    });
    conferir(
      corpo(r.msgs[0]).startsWith("Pronto! Corrigi as 3 vagas:") &&
        corpo(r.msgs[0]).includes("Setor Central") &&
        !corpo(r.msgs[0]).includes("faltou dizer") &&
        (r.msgs[0]?.interactive?.action?.buttons ?? []).some((b: any) => b?.reply?.title === "Sim, publicar as 3") &&
        leituras[0]?.p_fonte === "texto" &&
        !JSON.stringify(pedidosIA[0] ?? {}).includes("data:image"),
      "as vagas da equipe: a correção volta com as 3 e o Sim, publicar as 3",
      r.msgs.map(corpo),
    );

    // depois da vaga preparada da foto, a pessoa escreve
    const depoisDaFoto = (t: string) =>
      rodar(t, { perfil: "contratar", historico: [...daFoto.slice(0, 2), { de: "pessoa", texto: t }] });

    // a vaga ficou igual: o caminho para mudar no site, sem vaga nova
    paraCorrigir = { lote: "lote-antes", empresa: null, vagas: [{ token: tokenAntes, rascunho: antiga }], midias: [] };
    respostaIA = leituraDa([vagaLida(doisMil)]);
    leituras = [];
    const errado = "o horário está errado";
    r = await depoisDaFoto(errado);
    conferir(
      corpo(r.msgs[0]).startsWith("Li de novo com o que você escreveu, mas a vaga ficou igual.") &&
        botao(r.msgs[0]) === "Conferir e publicar" &&
        String(r.msgs[0]?.interactive?.action?.parameters?.url ?? "").includes(tokenAntes) &&
        leituras.length === 1 &&
        leituras[0].p_resultado === "outro" &&
        !saidas.some((s) => s.nome === "servidor_whatsapp_vagas_substituidas"),
      "a vaga ficou igual: o site, sem vaga nova",
      { msgs: r.msgs.map(corpo), leituras },
    );

    // o que não muda a vaga: a IA da conversa responde, sem ler como anúncio novo (sem o "Não achei uma vaga")
    respostaIA = {
      ...leituraDa([], { tipo: "outro", motivo: "avisa que vai publicar depois" }),
      ...ia("Combinado! Quando quiser, é só tocar em Sim, publicar.", { perfil: "contratar" }),
    };
    leituras = [];
    const depois = "Vou ver com a gerente e publico à tarde";
    r = await depoisDaFoto(depois);
    conferir(
      pedidosIA.length === 2 &&
        JSON.stringify(pedidosIA[0]).includes("<correcao>") &&
        leituras.length === 1 &&
        leituras[0].p_resultado === "outro" &&
        corpo(r.msgs[0]).startsWith("Combinado!") &&
        !r.msgs.some((x) => corpo(x).includes("Não achei uma vaga")) &&
        !saidas.some((s) => s.nome === "servidor_whatsapp_vagas_substituidas"),
      "o que não muda a vaga: a IA da conversa responde, sem anúncio novo",
      { msgs: r.msgs.map(corpo), ia: pedidosIA.length, leituras },
    );

    // a pergunta e o "ok" não passam pela correção
    respostaIA = ia("Pode sim! Toque em Conferir no site e mude o salário.", { perfil: "contratar" });
    leituras = [];
    for (const t of ["Pode mudar o salário para R$ 2.200?", "ok, obrigada"]) {
      r = await depoisDaFoto(t);
      conferir(!JSON.stringify(pedidosIA).includes("<correcao>") && leituras.length === 0, `sem a correção: ${t}`);
    }
    // o limite de leituras do dia: o site, sem ler
    leiturasHoje = 10;
    r = await depoisDaFoto(errado);
    conferir(
      corpo(r.msgs[0]).startsWith("Por hoje eu já li muitos anúncios deste número. Para corrigir, toque em *Conferir e publicar*") &&
        pedidosIA.length === 0,
      "a correção no limite do dia: o site, sem ler",
      r.msgs.map(corpo),
    );
    leiturasHoje = 0;
    // sem vaga esperando (publicada, ou de mais de 48 horas): como antes
    paraCorrigir = null;
    respostaIA = ia("Certo!", { perfil: "contratar" });
    leituras = [];
    r = await depoisDaFoto(errado);
    conferir(
      !JSON.stringify(pedidosIA).includes("<correcao>") && leituras.length === 0,
      "sem vaga esperando: sem a correção",
    );
    // e o texto que parece vaga, lido como anúncio, não ouve o "Não achei uma vaga" no meio da vaga preparada
    respostaIA = {
      ...leituraDa([], { tipo: "outro", motivo: "pede para corrigir" }),
      ...ia("Certo! Toque em Conferir no site.", { perfil: "contratar" }),
    };
    r = await rodar(kesley, { perfil: "contratar", historico: [...daFoto, { de: "pessoa", texto: kesley }] });
    conferir(
      leituras.length === 1 &&
        leituras[0].p_resultado === "outro" &&
        corpo(r.msgs[0]).startsWith("Certo!") &&
        !r.msgs.some((x) => corpo(x).includes("Não achei uma vaga")),
      "sem vaga esperando: o texto que não é vaga vai para a conversa, sem o Não achei uma vaga",
      { msgs: r.msgs.map(corpo), leituras },
    );
    vagasConfig = { ligado: false };
  }

  console.log(falhas ? `\n${falhas} de ${total} conferências falharam.` : `${total} conferências, todas certas.`);
  process.exit(falhas ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
