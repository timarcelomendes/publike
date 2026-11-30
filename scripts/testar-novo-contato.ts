// O novo contato com as empresas e os números de quem procura (migração 20271110120000; 30/11/2026, Marcelo: "esse
// contato não convida apenas para publicar, ele deve mostrar quantas pessoas já curtiram a mesma vaga ou semelhante nos
// últimos 7 dias..."; o canal: "Número oficial"), sem banco e sem a Meta: o `fetch` é trocado por respostas prontas.
// Confere a frase dos números (o mínimo de cada um, a função e a área), o modelo novo, a escolha da mensagem pelo
// grupo do teste e o robô das filas: o grupo com números sai pelo modelo novo; o outro, pelo de sempre, com os números
// guardados; sem o modelo novo aprovado, o convite novo sai pelo de sempre e o novo contato espera. As regras do banco
// (quem volta e quando) ficam no teste SQL da migração. Roda com `npx tsx scripts/testar-novo-contato.ts`.

/* eslint-disable @typescript-eslint/no-explicit-any */

import { createRequire } from "node:module";

const exigir = createRequire(__filename);
const servidorSo = exigir.resolve("server-only");
exigir.cache[servidorSo] = { id: servidorSo, filename: servidorSo, loaded: true, exports: {} } as any;

process.env.NEXT_PUBLIC_SUPABASE_URL = "http://supabase.falso";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
process.env.NEXT_PUBLIC_SITE_URL = "https://publike.org";
process.env.WHATSAPP_TOKEN = "token-falso";
process.env.WHATSAPP_PHONE_ID = "1234567";
process.env.PUBLIKE_CHAVE_SERVIDOR = "c".repeat(40);
delete process.env.OPENAI_API_KEY;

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

const CONVITE = "c3000000-0000-4000-8000-000000000002";
let fila: any[] = [];
let modelos: Record<string, unknown> = {};
let numerosDoBanco: any = null;
let enviados: any[] = [];
let mandados: any[] = [];
let pedidosDeNumeros: any[] = [];
let vagasPreparadas = 0;

const json = (x: unknown, status = 200) =>
  new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });

globalThis.fetch = (async (url: any, init: any) => {
  const u = String(url);
  const corpo = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (u.includes("graph.facebook.com") && u.includes("/messages")) {
    enviados.push(corpo);
    return json({ messages: [{ id: `wamid.${enviados.length}` }], contacts: [{ wa_id: "556295555002" }] });
  }
  if (u.includes("/rpc/servidor_convites_para_whatsapp")) return json(fila);
  if (u.includes("/rpc/servidor_whatsapp_config"))
    return json({ ativo: true, para_todos: true, conferidos_em: new Date().toISOString(), modelos });
  if (u.includes("/rpc/servidor_convite_vaga_whatsapp") && ++vagasPreparadas)
    return json({
      token: "f".repeat(32),
      rascunho: {
        titulo: "Vendedor de loja",
        descricao: "Atender clientes na loja.",
        categoria: "comercio",
        regime: "clt",
        salario: 1800,
        salario_ate: null,
        unidade: "mes",
        beneficios: [],
        cidade: "Goiânia",
        bairro: "Centro",
        quantidade: 1,
      },
    });
  if (u.includes("/rpc/servidor_numeros_do_convite")) {
    pedidosDeNumeros.push(corpo);
    return json(numerosDoBanco);
  }
  if (u.includes("/rpc/servidor_convite_whatsapp_mandado")) {
    mandados.push(corpo);
    return json(null);
  }
  if (u.includes("/rpc/")) return json(null);
  return json(null);
}) as typeof fetch;

function limpar() {
  enviados = [];
  mandados = [];
  pedidosDeNumeros = [];
  vagasPreparadas = 0;
}

const APROVADO = { status: "APPROVED", categoria: "MARKETING" };

async function main() {
  const n = await import("../src/lib/convite-numeros");
  const w = await import("../src/lib/servidor/whatsapp");
  const cw = await import("../src/lib/servidor/convites-whatsapp");

  // 1. a frase dos números --------------------------------------------------------------------------------------------
  const base = { cidade: "Goiânia", categoria: "comercio", cbo: "521110", curtiram_funcao: 28, curtiram_area: 40,
    combinam: 45, prontos: 6 };
  conferir(
    n.fraseDosNumeros(base) ===
      "28 pessoas se candidataram a vagas parecidas com a de vocês em Goiânia nos últimos 7 dias, 45 têm o perfil dessa vaga e 6 já têm experiência na função",
    "1a os três números",
    n.fraseDosNumeros(base),
  );
  conferir(
    n.fraseDosNumeros({ ...base, prontos: 4 }) ===
      "28 pessoas se candidataram a vagas parecidas com a de vocês em Goiânia nos últimos 7 dias e 45 têm o perfil dessa vaga",
    "1b a experiência abaixo do mínimo fica de fora",
  );
  conferir(!n.fraseDosNumeros({ ...base, combinam: 20 })?.includes("perfil"),
    "1c o perfil que não soma (menos que as candidaturas) fica de fora");
  conferir(
    n.fraseDosNumeros({ ...base, curtiram_funcao: 6 }) ===
      "40 pessoas se candidataram a vagas de comércio e vendas em Goiânia nos últimos 7 dias",
    "1d sem o mínimo na função: a área, sem os outros números",
    n.fraseDosNumeros({ ...base, curtiram_funcao: 6 }),
  );
  conferir(n.fraseDosNumeros({ ...base, curtiram_funcao: 6, curtiram_area: 9 }) === null, "1e abaixo do mínimo nas duas: sem números");
  conferir(n.fraseDosNumeros({ ...base, curtiram_funcao: null, categoria: "outros" }) === null, "1f a área \"outros\" não serve");
  conferir(Boolean(n.fraseDosNumeros({ ...base, cidade: null })?.includes("em Goiânia e região")), "1g sem a cidade: Goiânia e região");
  conferir(n.fraseDosNumeros(null) === null, "1h sem os números do banco: nada");
  const lidos = n.lerNumerosDoConvite({ ...base, curtiram_funcao: "28", prontos: 6.7 });
  conferir(lidos?.curtiram_funcao === null && lidos?.prontos === 6, "1i a leitura só aceita número", lidos);

  // 2. o modelo novo e a escolha da mensagem --------------------------------------------------------------------------
  const m = w.MODELOS.find((x) => x.nome === cw.MODELO_COM_NUMEROS)!;
  conferir(Boolean(m) && m.categoria === "MARKETING", "2a o modelo com os números existe, de marketing");
  conferir(JSON.stringify(w.variaveisDoModelo(m)) === JSON.stringify(["empresa", "numeros", "vaga"]), "2b as variáveis");
  const antigo = w.MODELOS.find((x) => x.nome === cw.MODELO_DO_CONVITE)!;
  conferir(JSON.stringify(m.botoes) === JSON.stringify(antigo.botoes), "2c os mesmos botões do convite de sempre");
  conferir(m.corpo.length <= 1024 && m.exemplo.numeros === n.fraseDosNumeros({ ...base, combinam: 0 }),
    "2d o exemplo é uma frase de verdade", m.exemplo.numeros);
  const cad: any = w.cadastroDoModelo(m);
  conferir(cad.category === "MARKETING" && cad.components[0].example.body_text_named_params.length === 3, "2e o cadastro na Meta");
  const todos = { [cw.MODELO_DO_CONVITE]: APROVADO, [cw.MODELO_COM_NUMEROS]: APROVADO } as any;
  conferir(cw.escolherMensagemDoConvite("com_numeros", "28 pessoas", todos) === cw.MODELO_COM_NUMEROS, "2f o grupo com números");
  conferir(cw.escolherMensagemDoConvite("sem_numeros", "28 pessoas", todos) === cw.MODELO_DO_CONVITE, "2g o outro grupo");
  conferir(cw.escolherMensagemDoConvite("com_numeros", null, todos) === cw.MODELO_DO_CONVITE, "2h sem a frase: a de sempre");
  conferir(
    cw.escolherMensagemDoConvite("com_numeros", "28 pessoas", {
      [cw.MODELO_DO_CONVITE]: APROVADO,
      [cw.MODELO_COM_NUMEROS]: { status: "PENDING" },
    } as any) === cw.MODELO_DO_CONVITE,
    "2i o modelo novo em análise: a de sempre",
  );
  const texto = cw.textoDoConviteDoModelo("Loja", "Vendedor", "publicar?convite=x", "https://publike.org",
    "28 pessoas se candidataram");
  conferir(texto.includes("No Publike, o site grátis de vagas de Goiânia e região, 28 pessoas se candidataram.") && !texto.includes("{{"),
    "2j o texto guardado com os números", texto);
  conferir(!cw.textoDoConviteDoModelo("Loja", "Vendedor", "publicar?convite=x", "https://publike.org").includes("{{"),
    "2k e sem eles");
  const maior = m.corpo
    .replace("{{empresa}}", "x".repeat(60))
    .replace("{{numeros}}", "x".repeat(m.limites?.numeros ?? 120))
    .replace("{{vaga}}", "x".repeat(120));
  conferir(maior.length <= 1024, "2l o corpo, com as variáveis no tamanho máximo, cabe nas 1.024 letras da Meta", maior.length);
  const longa = n.fraseDosNumeros({ ...base, cidade: "Aparecida de Goiânia", curtiram_funcao: 1234, combinam: 2345, prontos: 1234 })!;
  conferir(longa.length <= (m.limites?.numeros ?? 120), "2m a frase mais longa cabe no limite da variável", longa.length);

  // 3. o robô das filas ----------------------------------------------------------------------------------------------
  const daFila = (x: any = {}) => ({
    id: CONVITE,
    nome: "Loja Dois",
    vaga: "Vendedor de loja",
    numero: "5562955550002",
    token: "a".repeat(64),
    motivo: "novo_contato",
    grupo: "com_numeros",
    ...x,
  });
  modelos = todos;
  numerosDoBanco = base;
  fila = [daFila()];
  limpar();
  let r = await cw.enviarConvitesPeloWhatsapp(20);
  conferir(r.enviados === 1 && r.comNumeros === 1, "3a o novo contato saiu com os números", r);
  conferir(enviados[0]?.template?.name === cw.MODELO_COM_NUMEROS, "3b pelo modelo novo", enviados[0]?.template?.name);
  const corpo = enviados[0]?.template?.components?.find((c: any) => c.type === "body");
  const paramNumeros = corpo?.parameters?.find((p: any) => p.parameter_name === "numeros");
  conferir(paramNumeros?.text === n.fraseDosNumeros(base), "3c a frase vai na mensagem", corpo);
  conferir(pedidosDeNumeros[0]?.p_cbo?.startsWith("5211") && pedidosDeNumeros[0]?.p_convite === CONVITE,
    "3d a função da vaga pelo título (vendedor)", pedidosDeNumeros[0]);
  conferir(mandados[0]?.p_motivo === "novo_contato" && mandados[0]?.p_com_numeros === true
    && mandados[0]?.p_numeros?.frase === n.fraseDosNumeros(base) && mandados[0]?.p_numeros?.grupo === "com_numeros",
    "3e o envio anotado com o motivo, os números e o grupo", mandados[0]);
  conferir(String(mandados[0]?.p_texto ?? "").includes(n.fraseDosNumeros(base)!), "3f a conversa guarda o que a empresa recebeu");

  fila = [daFila({ grupo: "sem_numeros", motivo: "convite" })];
  limpar();
  r = await cw.enviarConvitesPeloWhatsapp(20);
  conferir(r.enviados === 1 && r.comNumeros === 0 && enviados[0]?.template?.name === cw.MODELO_DO_CONVITE,
    "3g o outro grupo: a mensagem de sempre", enviados[0]?.template?.name);
  conferir(mandados[0]?.p_motivo === "convite" && mandados[0]?.p_com_numeros === false
    && mandados[0]?.p_numeros?.frase === n.fraseDosNumeros(base),
    "3h os números ficam guardados para comparar", mandados[0]);

  modelos = { [cw.MODELO_DO_CONVITE]: APROVADO };
  fila = [daFila({ motivo: "convite" })];
  limpar();
  r = await cw.enviarConvitesPeloWhatsapp(20);
  conferir(r.enviados === 1 && enviados[0]?.template?.name === cw.MODELO_DO_CONVITE && mandados[0]?.p_com_numeros === false,
    "3i o modelo novo ainda na Meta: o convite novo sai pelo de sempre, sem esperar");
  fila = [daFila()];
  limpar();
  r = await cw.enviarConvitesPeloWhatsapp(20);
  conferir(r.enviados === 0 && r.esperando === 1 && !enviados.length && !mandados.length && !vagasPreparadas,
    "3l o modelo novo ainda na Meta: o novo contato espera (nem prepara a vaga)", r);
  fila = [daFila({ grupo: "sem_numeros" })];
  limpar();
  r = await cw.enviarConvitesPeloWhatsapp(20);
  conferir(r.enviados === 0 && r.esperando === 1, "3m e o outro grupo do teste espera junto", r);
  fila = [daFila({ motivo: "reenvio" })];
  limpar();
  r = await cw.enviarConvitesPeloWhatsapp(20);
  conferir(r.enviados === 1 && mandados[0]?.p_motivo === "reenvio", "3n o reenvio não espera", mandados[0]);

  modelos = todos;
  numerosDoBanco = { ...base, curtiram_funcao: 3, curtiram_area: 4 };
  fila = [daFila()];
  limpar();
  r = await cw.enviarConvitesPeloWhatsapp(20);
  conferir(enviados[0]?.template?.name === cw.MODELO_DO_CONVITE && mandados[0]?.p_numeros?.frase === null,
    "3j números baixos: a de sempre");

  // sem a migração (os números não existem): o convite sai do mesmo jeito
  numerosDoBanco = undefined;
  fila = [{ id: CONVITE, nome: "Loja", vaga: "Vendedor", numero: "5562955550002", token: "a".repeat(64) }];
  limpar();
  r = await cw.enviarConvitesPeloWhatsapp(20);
  conferir(r.enviados === 1 && enviados[0]?.template?.name === cw.MODELO_DO_CONVITE && mandados[0]?.p_motivo === "convite",
    "3k a fila de antes (sem motivo nem grupo) continua saindo", mandados[0]);

  // 4. a vaga nova da empresa que já estava na lista ----------------------------------------------------------------
  const vn = await import("../src/lib/convite-vaga-nova");
  const agora = new Date("2026-11-30T20:00:00Z");
  const rascunho = (titulo: string) => ({ titulo, descricao: "", categoria: "comercio", regime: "clt", salario: null,
    salario_ate: null, unidade: "mes", beneficios: [], cidade: "Goiânia", bairro: "", quantidade: 1 });
  const atual = (x: any = {}) => ({ id: CONVITE, status: "enviada", usuario_id: null, whatsapp: ["62955550002"],
    vagas: ["Vendedor de loja"], rascunho: rascunho("Vendedor de loja"), ...x });
  const novo = (x: any = {}) => ({ nome: "Loja Dois", tipo: "empresa", vagas: ["Caixa"], whatsapp: ["62955550099"],
    telefones: [], email: null, observacao: null, rascunho: rascunho("Caixa"), origem: "imagem", ...x });
  const t1: any = vn.vagaNovaNoConvite(atual(), novo() as any, agora);
  conferir(t1?.tipo === "trocar" && t1.novoContato && t1.mudanca.vaga_nova_em === agora.toISOString()
    && t1.mudanca.rascunho.titulo === "Caixa", "4a o convite enviado ganha a vaga nova e volta", t1);
  conferir(JSON.stringify(t1?.mudanca.whatsapp) === JSON.stringify(["62955550002", "62955550099"])
    && JSON.stringify(t1?.mudanca.vagas) === JSON.stringify(["Caixa", "Vendedor de loja"]), "4b os números e as vagas se juntam");
  const t2: any = vn.vagaNovaNoConvite(atual(), novo({ rascunho: rascunho("  VENDEDOR de loja! ") }) as any, agora);
  conferir(t2?.tipo === "trocar" && !t2.novoContato && !t2.naFila && !t2.mudanca.vaga_nova_em,
    "4c a mesma vaga lida de novo não é vaga nova", t2);
  const t3: any = vn.vagaNovaNoConvite(atual({ status: "a_enviar" }), novo() as any, agora);
  conferir(t3?.naFila && !t3.mudanca.vaga_nova_em, "4d o convite que ainda não saiu sai com a vaga nova");
  const t4: any = vn.vagaNovaNoConvite(atual({ status: "sem_contato", whatsapp: [] }), novo() as any, agora);
  conferir(t4?.naFila && t4.mudanca.status === "a_enviar", "4e sem contato e com o número novo: vai para a fila");
  conferir(vn.vagaNovaNoConvite(atual({ status: "autorizou" }), novo() as any, agora)?.tipo === "com_conta", "4f já publica: fica");
  conferir(vn.vagaNovaNoConvite(atual({ usuario_id: "u" }), novo() as any, agora)?.tipo === "com_conta", "4g já tem conta: fica");
  conferir(vn.vagaNovaNoConvite(atual({ status: "recusou" }), novo() as any, agora)?.tipo === "recusou", "4h recusou: fica");
  conferir(vn.vagaNovaNoConvite(atual(), novo({ rascunho: null }) as any, agora) === null, "4i sem vaga lida: nada muda");
  const muitos: any = vn.vagaNovaNoConvite(atual({ whatsapp: ["1", "2", "3", "4", "5"] }), novo({ whatsapp: ["6"] }) as any, agora);
  conferir(muitos?.mudanca.whatsapp.length === 5, "4j até 5 números");
  const t5: any = vn.vagaNovaNoConvite(atual({ whatsapp: [] }), novo({ whatsapp: [] }) as any, agora);
  conferir(t5?.tipo === "trocar" && !t5.novoContato && t5.semWhatsapp && t5.mudanca.vaga_nova_em === agora.toISOString(),
    "4k a vaga nova sem WhatsApp: troca, mas o novo contato não promete sair", t5);
  conferir(!t1.semWhatsapp && !t3.semWhatsapp, "4l com WhatsApp, nada de aviso");

  console.log(`${total - falhas} de ${total} conferências passaram.`);
  process.exit(falhas ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
