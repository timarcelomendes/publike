// O patrocinado de Admin › Vagas do dia (09/12/2026; Marcelo: "que tenha como pegar a imagem e postar no insta na
// opção de patrocinado, hoje ele dá mensagem de que a imagem não é compatível"), sem banco: os textos do anúncio
// (dentro do que a Meta mostra inteiro), o valor com a faixa, o link com a origem paga e as imagens de verdade. Cada
// peça é desenhada e conferida: JPG, sem transparência, no sRGB, no tamanho e na proporção de cada lugar do anúncio
// (feed 4:5, quadrado 1:1, Stories e Reels 9:16) e, no 9:16, sem nada nas bordas que o Instagram cobre (14% em cima,
// 35% embaixo, fora o aviso contra golpe, e 6% nos lados). As peças do carrossel e dos stories também saem em JPG.
// Roda com `npx tsx scripts/testar-patrocinado.ts`.

/* eslint-disable @typescript-eslint/no-explicit-any */

import { createRequire } from "node:module";

const exigir = createRequire(__filename);
const servidorSo = exigir.resolve("server-only");
exigir.cache[servidorSo] = { id: servidorSo, filename: servidorSo, loaded: true, exports: {} } as any;

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}

type Vaga = import("../src/lib/vagas-do-dia").VagaDoDia;
const vaga = (n: number, v: Partial<Vaga>): Vaga => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  titulo: "Vaga",
  categoria: "alimentacao",
  regime: "clt",
  pagamento_valor: null,
  pagamento_unidade: null,
  pagamento_ate: null,
  comissao: false,
  cidade: "Goiânia",
  bairro: "Setor Bueno",
  vagas: 1,
  beneficios_lista: [],
  comeca_ja: false,
  criado_em: "2026-12-09T12:00:00.000Z",
  quem: "Cozinha da Vila",
  agencia: null,
  verificada: true,
  foto: null,
  ...v,
});

const VAGAS: Vaga[] = [
  vaga(1, { titulo: "Auxiliar de cozinha", pagamento_valor: 1850, pagamento_unidade: "mes", comeca_ja: true, vagas: 3, beneficios_lista: ["vale_transporte", "vale_refeicao", "plano_saude", "cesta_basica"] }),
  vaga(2, { titulo: "Vendedora de loja de calçados no shopping com experiência em atendimento ao cliente", categoria: "comercio", pagamento_valor: 1600, pagamento_ate: 2400, pagamento_unidade: "mes", comissao: true, quem: "Calçados Centro", bairro: "Jardim Goiás" }),
  vaga(3, { titulo: "Diarista", categoria: "limpeza", regime: "diaria", pagamento_valor: 150, pagamento_unidade: "dia", quem: null, verificada: false, bairro: "Setor Marista" }),
  vaga(4, { titulo: "Assistente contábil", categoria: "financeiro", quem: "Empresa confidencial", agencia: "Rhesultai RH", cidade: "Anápolis", bairro: "Centro" }),
  vaga(5, { titulo: "Motorista entregador", categoria: "logistica", pagamento_valor: 2300, pagamento_unidade: "mes", quem: "Distribuidora Ipê", bairro: "Setor Campinas" }),
];

/** O real sai com o espaço que não quebra a linha ("R$\u00a01.850"): nas conferências, um espaço comum. */
const sem = (t: string) => t.replace(/\u00a0/g, " ");

async function textos() {
  const v = await import("../src/lib/vagas-do-dia");
  const o = await import("../src/lib/origem");
  const site = "https://publike.org";

  // o valor curto das listas: a faixa inteira, não só o começo
  conferir(sem(v.valorCurtoDaVaga(VAGAS[1]!)) === "R$ 1.600 a 2.400/mês", "faixa no valor curto", v.valorCurtoDaVaga(VAGAS[1]!));
  conferir(sem(v.valorCurtoDaVaga(VAGAS[0]!)) === "R$ 1.850/mês", "valor sem faixa", v.valorCurtoDaVaga(VAGAS[0]!));
  conferir(v.valorCurtoDaVaga(VAGAS[3]!) === "A combinar", "sem valor", v.valorCurtoDaVaga(VAGAS[3]!));
  conferir(sem(v.valorCurtoDaVaga({ ...VAGAS[0]!, pagamento_ate: 1850 })) === "R$ 1.850/mês", "faixa igual ao valor");

  // os formatos
  conferir(v.lerFormatoDoAnuncio("vertical") === "vertical", "formato do endereço");
  conferir(v.lerFormatoDoAnuncio("qualquer") === "feed", "formato desconhecido vira feed");
  conferir(v.lerFormatoDoAnuncio(null) === "feed", "sem formato, o feed");
  for (const f of v.FORMATOS_DO_ANUNCIO) {
    const r = f.largura / f.altura;
    // o feed do Instagram aceita de 4:5 (0,8) até 1,91:1; Stories e Reels, 9:16
    if (f.valor === "vertical") conferir(Math.abs(r - 9 / 16) < 0.001, "o vertical é 9:16", r);
    else conferir(r >= 0.8 - 0.001 && r <= 1.91, `${f.valor} cabe no feed do Instagram`, r);
  }

  // o link do botão: anúncio pago em Admin › Campanhas
  const link = v.linkDoPatrocinadoDaVaga(site, VAGAS[0]!.id);
  conferir(link === `${site}/anuncio/${VAGAS[0]!.id}?utm_source=meta-ads&utm_campaign=patrocinado`, "link da vaga", link);
  const origem = o.origemDoLink(new URL(link).searchParams);
  conferir(origem === "meta-ads:patrocinado", "origem do link", origem);
  conferir(o.canalDaOrigem(origem!) === "pago", "conta como anúncio pago", o.canalDaOrigem(origem!));
  conferir(o.nomeDaOrigem(origem!) === "Patrocinado do Instagram (Vagas do dia)", "nome da origem", o.nomeDaOrigem(origem!));

  // os textos com as vagas
  const capa = { titulo: "Vagas do dia", lugar: "Goiânia e região" };
  const dia = v.textosDoAnuncioDoDia(VAGAS, capa, v.linkDoPatrocinadoDoDia(site));
  conferir(dia.principal.length <= 125, "texto principal cabe em 125 letras", dia.principal);
  conferir(dia.principal.startsWith("5 vagas novas em Goiânia e região: Auxiliar de cozinha, Vendedora de loja e mais 3."), "texto principal com as vagas", dia.principal);
  conferir(dia.principal.endsWith("Candidate-se grátis pelo Publike."), "texto principal com o convite", dia.principal);
  conferir(dia.titulo === "Vagas do dia em Goiânia", "título com a cidade", dia.titulo);
  conferir(dia.descricao.length <= 30, "descrição cabe em 30 letras", dia.descricao);
  conferir(dia.link === `${site}/?tipo=vaga&utm_source=meta-ads&utm_campaign=patrocinado`, "link de todas as vagas", dia.link);
  const duas = v.textosDoAnuncioDoDia(VAGAS, { titulo: "Vagas da semana", lugar: "Goiânia, Anápolis e região" }, dia.link);
  conferir(duas.titulo === "Vagas da semana em Goiânia e Anápolis", "título com as duas cidades", duas.titulo);
  const uma = v.textosDoAnuncioDoDia(VAGAS.slice(0, 1), capa, dia.link);
  conferir(uma.principal === "1 vaga nova em Goiânia e região: Auxiliar de cozinha. Candidate-se grátis pelo Publike.", "uma vaga só", uma.principal);
  const tres = v.textosDoAnuncioDoDia([VAGAS[0]!, VAGAS[2]!, VAGAS[4]!], capa, dia.link);
  conferir(tres.principal.includes("Auxiliar de cozinha, Diarista e Motorista entregador."), "três vagas com o “e”", tres.principal);
  const longo = v.textosDoAnuncioDoDia(VAGAS, { titulo: "Vagas de comércio e vendas hoje", lugar: "Goiânia, Anápolis e região" }, dia.link);
  conferir(longo.titulo.length <= 40, "título comprido fica em 40 letras", longo.titulo);

  // os textos de uma vaga
  for (const x of VAGAS) {
    const t = v.textosDoAnuncioDaVaga(x, v.linkDoPatrocinadoDaVaga(site, x.id));
    conferir(t.principal.length <= 125, `texto principal de ${x.titulo} em 125 letras`, t.principal);
    conferir(t.titulo.length <= 40 && !t.titulo.endsWith("…"), `título de ${x.titulo} em 40 letras, sem reticências`, t.titulo);
    conferir(t.descricao.length <= 30, `descrição de ${x.titulo} em 30 letras`, t.descricao);
  }
  const auxiliar = v.textosDoAnuncioDaVaga(VAGAS[0]!, link);
  conferir(
    sem(auxiliar.principal) === "Vaga de Auxiliar de cozinha · Setor Bueno, Goiânia · R$ 1.850 por mês. Candidate-se grátis pelo Publike.",
    "texto da vaga",
    auxiliar.principal,
  );
  conferir(auxiliar.titulo === "Vaga de Auxiliar de cozinha", "título da vaga", auxiliar.titulo);
  conferir(sem(auxiliar.descricao) === "R$ 1.850 por mês", "o valor na descrição", auxiliar.descricao);
  const vendedora = v.textosDoAnuncioDaVaga(VAGAS[1]!, link);
  conferir(vendedora.titulo === "Vendedora de loja de calçados", "título cortado sem palavra de ligação no fim", vendedora.titulo);
  conferir(!/ (de|no|com|em) ·/.test(vendedora.principal), "texto cortado sem palavra de ligação no fim", vendedora.principal);
  const semValor = v.textosDoAnuncioDaVaga(VAGAS[3]!, link);
  conferir(!semValor.principal.includes("combinar") && semValor.descricao === "Candidate-se grátis", "sem valor, sem “A combinar”", semValor);

  // o arquivo dos textos diz o que é cada imagem e por que a 9:16 não vai no feed
  const arquivo = v.textoDoArquivoDoAnuncio(dia, "Vagas do dia", {
    feed: "01-feed-4x5.jpg",
    quadrado: "02-quadrado-1x1.jpg",
    vertical: "03-stories-e-reels-9x16.jpg",
  });
  conferir(arquivo.includes("03-stories-e-reels-9x16.jpg: Stories, Reels e Status, nunca no feed (9:16)"), "arquivo com o nome de cada imagem", arquivo);
  conferir(arquivo.includes("Nunca a 9:16 no feed"), "arquivo explica a 9:16", arquivo);
}

/** O que a área livre da borda tem de diferente do fundo (#fbf7ef): a maior diferença num canal. */
function maiorDiferenca(px: Buffer, largura: number, canais: number, x0: number, y0: number, x1: number, y1: number) {
  const fundo = [0xfb, 0xf7, 0xef];
  let maior = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * largura + x) * canais;
      for (let c = 0; c < 3; c++) maior = Math.max(maior, Math.abs(px[i + c]! - fundo[c]!));
    }
  }
  return maior;
}

async function imagens() {
  const sharp = (await import("sharp")).default;
  const m = await import("../src/lib/servidor/imagens-do-dia");
  const capa = { titulo: "Vagas do dia", lugar: "Goiânia e região", quando: "quarta, 9 de dezembro", selo: "HOJE" };
  const pecas: [string, "feed" | "quadrado" | "vertical", () => Promise<Response>][] = [];
  for (const f of ["feed", "quadrado", "vertical"] as const) {
    pecas.push([`anúncio com as vagas (${f})`, f, () => m.anuncioDoDia(VAGAS, f, m.DO_PUBLIKE, "x.png", capa)]);
    for (const x of [VAGAS[0]!, VAGAS[1]!]) pecas.push([`anúncio de ${x.titulo.slice(0, 20)} (${f})`, f, () => m.anuncioDaVaga(x, f)]);
  }
  const tamanhos = { feed: [1080, 1350], quadrado: [1080, 1080], vertical: [1080, 1920] } as const;
  for (const [nome, formato, desenhar] of pecas) {
    const r = await desenhar();
    const dados = Buffer.from(await r.arrayBuffer());
    const meta = await sharp(dados).metadata();
    const [w, h] = tamanhos[formato];
    conferir(r.headers.get("content-type") === "image/jpeg", `${nome}: JPG`, r.headers.get("content-type"));
    conferir(meta.format === "jpeg" && !meta.hasAlpha && meta.space === "srgb", `${nome}: JPEG sem transparência, sRGB`, meta);
    conferir(meta.width === w && meta.height === h, `${nome}: ${w} × ${h}`, [meta.width, meta.height]);
    conferir(dados.length < 1024 * 1024, `${nome}: menos de 1 MB`, dados.length);
    if (nome.startsWith("anúncio com as vagas")) {
      const disp = r.headers.get("content-disposition") ?? "";
      conferir(disp.includes('filename="x.jpg"'), `${nome}: o arquivo baixado ganha .jpg`, disp);
    }
    if (formato === "vertical") {
      const { data, info } = await sharp(dados).raw().toBuffer({ resolveWithObject: true });
      const d = (x0: number, y0: number, x1: number, y1: number) => maiorDiferenca(data, info.width, info.channels, x0, y0, x1, y1);
      // 14% em cima (o nome do perfil e o fechar), 6% nos lados e 35% embaixo (a legenda e o botão), menos a faixa do
      // aviso contra golpe, que pode ficar coberta
      conferir(d(0, 0, 1080, 268) <= 10, `${nome}: nada nos 14% de cima`, d(0, 0, 1080, 268));
      conferir(d(0, 0, 64, 1920) <= 14 && d(1016, 0, 1080, 1920) <= 14, `${nome}: nada nos 6% dos lados`, [d(0, 0, 64, 1920), d(1016, 0, 1080, 1920)]);
      conferir(d(0, 1252, 1080, 1295) <= 14 && d(0, 1370, 1080, 1920) <= 10, `${nome}: nada nos 35% de baixo (fora o aviso)`, [d(0, 1252, 1080, 1295), d(0, 1370, 1080, 1920)]);
    }
  }

  // o carrossel e os stories do dia também saem em JPG
  const organicas: [string, Promise<Response>, number, number][] = [
    ["capa do carrossel", m.capaDoDia(VAGAS, "quarta, 9 de dezembro", m.DO_PUBLIKE, null, capa), 1080, 1350],
    ["vaga do carrossel", m.vagaDoDia(VAGAS[0]!, 1, 5), 1080, 1350],
    ["story da vaga", m.storyDoDia(VAGAS[0]!), 1080, 1920],
    ["story de três vagas", m.storyTrioDoDia(VAGAS.slice(0, 3), 1, 2), 1080, 1920],
  ];
  for (const [nome, pedido, w, h] of organicas) {
    const r = await pedido;
    const meta = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
    conferir(meta.format === "jpeg" && !meta.hasAlpha && meta.width === w && meta.height === h, `${nome}: JPG ${w} × ${h}`, meta);
  }

  // o .zip das três peças: os nomes com a extensão de verdade
  const { arquivos, nomes } = await m.pecasDoAnuncio((f) => m.anuncioDaVaga(VAGAS[0]!, f));
  conferir(
    arquivos.map((a) => a.nome).join(",") === "01-feed-4x5.jpg,02-quadrado-1x1.jpg,03-stories-e-reels-9x16.jpg",
    "nomes das três peças",
    arquivos.map((a) => a.nome),
  );
  conferir(nomes.vertical === "03-stories-e-reels-9x16.jpg", "nome da 9:16 para o texto", nomes);
}

async function main() {
  await textos();
  await imagens();
  if (falhas) {
    console.error(`\n${falhas} de ${total} conferências falharam.`);
    process.exit(1);
  }
  console.log(`✓ ${total} conferências do patrocinado`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
