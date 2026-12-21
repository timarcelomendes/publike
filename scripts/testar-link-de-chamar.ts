// Quem chama primeiro depois do match (migração 20271109120000; 30/11/2026, Marcelo: "a empresa fica esperando e o
// candidato também"), sem banco e sem a Meta: o `fetch` é trocado por respostas prontas. Confere o link de um toque
// (/ir/<código>: a mensagem pronta de cada lado, o toque que conta e o do robô que não conta, o link que não abre
// mais), o modelo publike_chame_a_empresa (o texto, o botão e o cadastro na Meta), o botão que não passa pelo "entrar"
// e para onde levam os avisos 'chamar_empresa' e 'ainda_espera'. As regras do banco (quem recebe o lembrete, o "Ainda
// não") ficam no teste SQL da migração. Roda com `npx tsx scripts/testar-link-de-chamar.ts`.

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

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}

const VAGA = "b1000000-0000-4000-8000-000000000001";
const ANA = "d1000000-0000-4000-8000-000000000002";
const CODIGO = "3f9a1c0b7e4d2a8f6b1c0d2e";

// o banco de mentira: a resposta de servidor_link_de_chamar e o que o site pediu
let resposta: any = null;
let pedidos: any[] = [];
globalThis.fetch = (async (url: any, init: any) => {
  const u = String(url);
  if (u.includes("/rpc/servidor_link_de_chamar")) {
    pedidos.push(JSON.parse(init?.body ?? "{}"));
    return new Response(JSON.stringify(resposta), { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response("{}", { status: 404 });
}) as any;

const CHROME = "Mozilla/5.0 (Linux; Android 14; SM-A145M) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

async function main() {
  const l = await import("../src/lib/link-de-chamar");
  const w = await import("../src/lib/servidor/whatsapp");
  const t = await import("../src/lib/whatsapp-tipos");
  const d = await import("../src/lib/destino-aviso");
  const rota = await import("../src/app/ir/[codigo]/route");
  const { NextRequest } = await import("next/server");

  // 1. quem abriu: pessoa ou robô -------------------------------------------------------------------------------------
  conferir(l.abertoPorPessoa(CHROME), "1a o Chrome do Android conta");
  conferir(l.abertoPorPessoa(IPHONE), "1b o Safari do iPhone conta");
  conferir(l.abertoPorPessoa(`${IPHONE} [FBAN/FBIOS;FBAV/450.0]`), "1c o navegador de dentro do Facebook conta");
  conferir(l.abertoPorPessoa("Mozilla/5.0 (Linux; Android 10; CUBOT X30) AppleWebKit/537.36 Chrome/120 Mobile"), "1d o celular Cubot conta");
  conferir(!l.abertoPorPessoa("WhatsApp/2.23.20.0 A"), "1e a prévia do WhatsApp não conta");
  conferir(!l.abertoPorPessoa("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"), "1f o robô do Facebook não conta");
  conferir(!l.abertoPorPessoa("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"), "1g o Google não conta");
  conferir(!l.abertoPorPessoa("Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)"), "1h o Discord não conta");
  conferir(!l.abertoPorPessoa("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/120.0 Safari/537.36"), "1i o navegador sem tela não conta");
  conferir(!l.abertoPorPessoa("python-requests/2.31"), "1j o script não conta");
  conferir(!l.abertoPorPessoa(null), "1k sem navegador, não conta");

  // 2. a mensagem pronta ----------------------------------------------------------------------------------------------
  const base = {
    ok: true as const,
    numero: "5562988880001",
    anuncio_id: VAGA,
    perfil_id: ANA,
    titulo: "Atendente de padaria",
    servico: false,
    empresa: "Padaria Chamar",
    pessoa: "Ana Chamar Silva",
    com_curriculo: true,
  };
  const lembrete = l.mensagemDoLink({ ...base, lado: "pessoa", origem: "lembrete" });
  conferir(
    lembrete ===
      `Olá! Me candidatei à vaga “Atendente de padaria” pelo Publike. Podemos conversar?\nhttps://publike.org/anuncio/${VAGA}\nMeu currículo: https://publike.org/talentos/${ANA}`,
    "2a o lembrete: a mesma mensagem do match, com a vaga e o currículo",
    lembrete,
  );
  const semCv = l.mensagemDoLink({ ...base, lado: "pessoa", origem: "lembrete", com_curriculo: false });
  conferir(!semCv.includes("Meu currículo"), "2b sem o currículo à mostra, sem o link dele", semCv);
  const deNovo = l.mensagemDoLink({ ...base, lado: "pessoa", origem: "ainda_nao" });
  conferir(deNovo.startsWith("Olá! Me candidatei à vaga “Atendente de padaria” pelo Publike e queria saber se ela continua aberta."),
    "2c o \"Ainda não\": pergunta se a vaga continua", deNovo);
  const empresa = l.mensagemDoLink({ ...base, lado: "empresa", origem: "ainda_espera" });
  conferir(
    empresa === `Olá, Ana! Recebemos a sua candidatura para a vaga “Atendente de padaria” pelo Publike.\nhttps://publike.org/anuncio/${VAGA}`,
    "2d quem publicou: o primeiro nome e a vaga, sem o currículo",
    empresa,
  );
  conferir(
    l.mensagemDoLink({ ...base, lado: "empresa", origem: "ainda_espera", pessoa: null }).startsWith("Olá! Recebemos"),
    "2e sem o nome, só o olá",
  );

  // 3. o que o banco devolve ------------------------------------------------------------------------------------------
  conferir(!l.lerLinkDeChamar(null).ok, "3a nada: não abre");
  conferir(!l.lerLinkDeChamar({ ok: true, lado: "pessoa", numero: "abc" }).ok, "3b número estranho: não abre");
  const fechado = l.lerLinkDeChamar({ ok: false, motivo: "fechado", lado: "empresa", anuncio_id: VAGA, perfil_id: ANA });
  conferir(!fechado.ok && l.destinoSemWhatsapp(fechado as any) === `/painel/anuncio/${VAGA}/quadro?candidato=${ANA}`,
    "3c fechado, de quem publicou: o quadro da vaga", fechado);
  const venceu = l.lerLinkDeChamar({ ok: false, motivo: "venceu", lado: "pessoa", anuncio_id: VAGA });
  conferir(!venceu.ok && l.destinoSemWhatsapp(venceu as any) === `/anuncio/${VAGA}`, "3d vencido, da pessoa: a vaga");
  conferir(l.destinoSemWhatsapp({ ok: false, motivo: "nao_existe" }) === "/", "3e não existe: o início");

  // 4. a rota /ir/<código> --------------------------------------------------------------------------------------------
  const abrir = async (codigo: string, agente: string | null, extra: Record<string, string> = {}) => {
    const h: Record<string, string> = { ...extra };
    if (agente) h["user-agent"] = agente;
    const req = new NextRequest(`https://publike.org/ir/${codigo}`, { headers: h });
    return rota.GET(req, { params: Promise.resolve({ codigo }) });
  };
  resposta = { ...base, lado: "pessoa", origem: "lembrete" };
  pedidos = [];
  let r = await abrir(CODIGO, CHROME);
  const local = r.headers.get("location") ?? "";
  // sem o 9: fora dos DDDs 11 a 28 o WhatsApp guarda o celular assim (numeroDoWaMe, 21/12/2026)
  conferir(r.status === 302 && local.startsWith("https://wa.me/556288880001?text="), "4a abre o WhatsApp de quem publicou", local);
  conferir(decodeURIComponent(local.split("text=")[1] ?? "") === lembrete, "4b com a mensagem pronta");
  conferir(pedidos[0]?.p_tocar === true && pedidos[0]?.p_codigo === CODIGO && pedidos[0]?.p_agente === CHROME,
    "4c o toque de uma pessoa conta (com o navegador)", pedidos[0]);
  conferir(r.headers.get("cache-control") === "no-store", "4d sem guardar no cache");
  pedidos = [];
  r = await abrir(CODIGO, "WhatsApp/2.23.20.0 A");
  conferir(r.status === 302 && pedidos[0]?.p_tocar === false, "4e a prévia do WhatsApp abre e não conta", pedidos[0]);
  pedidos = [];
  r = await abrir(CODIGO, CHROME, { "next-router-prefetch": "1", rsc: "1" });
  conferir(pedidos[0]?.p_tocar === false, "4f o pré-carregamento do site não conta", pedidos[0]);
  pedidos = [];
  r = await abrir(CODIGO, CHROME, { "sec-purpose": "prefetch;prerender" });
  conferir(pedidos[0]?.p_tocar === false, "4g o pré-carregamento do navegador não conta", pedidos[0]);
  pedidos = [];
  r = await abrir("nao-e-codigo", CHROME);
  conferir(r.status === 302 && r.headers.get("location") === "https://publike.org/" && pedidos.length === 0,
    "4h código inválido: o início, sem perguntar ao banco");
  resposta = { ok: false, motivo: "fechado", lado: "pessoa", anuncio_id: VAGA, perfil_id: ANA };
  r = await abrir(CODIGO, CHROME);
  conferir(r.headers.get("location") === `https://publike.org/anuncio/${VAGA}`, "4i a candidatura fechada: a vaga", r.headers.get("location"));
  resposta = { ...base, lado: "empresa", origem: "ainda_espera", numero: "5562988880002" };
  r = await abrir(CODIGO, IPHONE);
  conferir((r.headers.get("location") ?? "").startsWith("https://wa.me/556288880002?text=Ol%C3%A1%2C%20Ana!"),
    "4j quem publicou abre o WhatsApp da pessoa", r.headers.get("location"));
  const head = rota.HEAD();
  conferir(head.status === 200, "4k o HEAD não consulta nada");

  // 5. o modelo e o aviso ---------------------------------------------------------------------------------------------
  const m = w.MODELOS.find((x: any) => x.nome === "publike_chame_a_empresa")!;
  conferir(Boolean(m) && m.aviso === "chamar_empresa" && !m.categoria, "5a o modelo existe, de utilidade");
  conferir(JSON.stringify(w.variaveisDoModelo(m)) === JSON.stringify(["nome", "vaga", "empresa"]), "5b as variáveis do corpo");
  conferir(m.corpo.length <= 1024 && !/\n/.test(m.corpo), "5c o corpo cabe e não quebra linha");
  const cad: any = w.cadastroDoModelo(m);
  const botao = cad.components.find((c: any) => c.type === "BUTTONS").buttons[0];
  conferir(botao.type === "URL" && botao.text === "Chamar no WhatsApp" && botao.url === "https://publike.org/{{1}}"
    && botao.example[0] === "https://publike.org/ir/3f9a1c0b7e4d2a8f6b1c0d2e", "5d o botão do link de um toque", botao);
  conferir(t.TIPOS_WHATSAPP.some((x) => x.tipo === "chamar_empresa" && x.para === "Candidato"), "5e o tipo no Admin e nas Preferências");
  conferir(t.avisosParaEscolher({ tipoConta: "pessoa", temServicos: false, doPublikeDesligados: [] })
    .some((x) => x.tipo === "chamar_empresa"), "5f a pessoa escolhe nas Preferências");

  const item = (tipo: string, link: string | null, conta_tipo = "pessoa"): any => ({
    id: 7,
    tipo,
    conta_id: ANA,
    numero: "5562988880002",
    quantos: 1,
    anuncio_id: VAGA,
    ator_id: null,
    tentativas: 0,
    aviso: { tipo, link, recado_id: null, texto: "…" },
    dados: { nome: "Ana", conta_tipo, vaga: "Atendente de padaria", anuncio_tipo: "vaga", empresa: "Padaria Chamar",
             ator: null, esperando: null, entrevista: null },
  });
  const montada: any = w.montarMensagem(item("chamar_empresa", `/ir/${CODIGO}`));
  conferir(montada.modelo === "publike_chame_a_empresa"
    && JSON.stringify(montada.params) === JSON.stringify({ nome: "Ana", vaga: "Atendente de padaria", empresa: "Padaria Chamar" }),
    "5g o lembrete sai pelo modelo novo", montada);
  conferir("pular" in w.montarMensagem(item("chamar_empresa", "/anuncio/x")), "5h sem o link de um toque, não sai");
  conferir("pular" in w.montarMensagem(item("chamar_empresa", `/ir/${CODIGO}`, "empresa")), "5i só para candidato");
  const fim = w.linkDoBotao(item("chamar_empresa", `/ir/${CODIGO}`));
  conferir(fim.startsWith(`ir/${CODIGO}`), "5j o botão leva ao link de um toque (sem o entrar)", fim);
  const fimEspera = w.linkDoBotao({ ...item("ainda_espera", `/ir/${CODIGO}`, "empresa"), ator_id: ANA });
  conferir(fimEspera.startsWith(`ir/${CODIGO}`), "5k o \"ainda espera\" leva ao WhatsApp do candidato", fimEspera);

  // 6. para onde levam os avisos (sino e celular) ---------------------------------------------------------------------
  const aviso = (tipo: string, link: string | null) => ({ tipo, anuncio_id: VAGA, ator_id: ANA, recado_id: null, link });
  conferir(d.destinoDoAviso(aviso("chamar_empresa", `/ir/${CODIGO}`), ANA) === `/ir/${CODIGO}`, "6a o sino: o link de um toque");
  conferir(d.destinoDoAviso(aviso("chamar_empresa", null), ANA) === `/anuncio/${VAGA}`, "6b o celular (sem o link): a vaga");
  conferir(d.destinoDoAviso(aviso("ainda_espera", `/ir/${CODIGO}`), ANA) === `/ir/${CODIGO}`, "6c o \"ainda espera\": o link");
  conferir(d.destinoDoAviso(aviso("ainda_espera", "/painel/x"), ANA) === `/painel/anuncio/${VAGA}/quadro?candidato=${ANA}`,
    "6d o \"ainda espera\" sem o link: o quadro, como antes");
  conferir(d.destinoDoAviso(aviso("chamar_empresa", "/ir/../../painel"), ANA) === `/anuncio/${VAGA}`,
    "6e um link estranho não passa");

  console.log(`${total - falhas} de ${total} conferências passaram.`);
  process.exit(falhas ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
