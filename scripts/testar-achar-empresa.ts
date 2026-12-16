// O E-mail às empresas com imagem e links e o Admin › Achar a empresa (migração 20280121120000): o e-mail (a imagem
// depois do texto, o botão, o WhatsApp, o Instagram e o app, no HTML e no texto puro) e a mensagem do WhatsApp da
// empresa achada (com o link da candidatura na Gupy; o WhatsApp do Publike e o app nos outros lugares).
// Roda com `npx tsx scripts/testar-achar-empresa.ts`.

/* eslint-disable @typescript-eslint/no-explicit-any */

import { createRequire } from "node:module";

const exigir = createRequire(__filename);
const servidorSo = exigir.resolve("server-only");
exigir.cache[servidorSo] = { id: servidorSo, filename: servidorSo, loaded: true, exports: {} } as any;
process.env.NEXT_PUBLIC_SITE_URL = "https://publike.org";
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://supabase.falso";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";

let falhas = 0;
let total = 0;
function conferir(ok: boolean, nome: string, detalhe?: unknown) {
  total++;
  if (!ok) {
    falhas++;
    console.error(`✗ ${nome}${detalhe === undefined ? "" : `\n    ${JSON.stringify(detalhe)}`}`);
  }
}

async function main() {
  const e = await import("../src/lib/email-empresas");
  const a = await import("../src/lib/admin/achar-empresa");
  const m = await import("../src/lib/achar-empresa-mensagem");

  // o e-mail
  const site = "https://publike.org";
  const email = e.montarEmailEmpresas(
    {
      assunto: "{empresa}: podemos publicar a vaga de {vaga}?",
      texto: "Olá! Tudo bem?\n\nVi a vaga de {vaga} que vocês divulgaram{onde}.\n\nPara autorizar, toque no botão.",
      remetenteNome: "Marcelo, do Publike",
    },
    { empresa: "Padaria <Boa>", token: "a".repeat(64), site, vaga: "AUXILIAR DE COZINHA", onde: "na Gupy" },
  );
  conferir(
    email.assunto === "Padaria <Boa>: podemos publicar a vaga de auxiliar de cozinha?",
    "assunto",
    email.assunto,
  );
  const h = email.html;
  const posicao = (s: string) => h.indexOf(s);
  conferir(h.includes("Vi a vaga de auxiliar de cozinha que vocês divulgaram na Gupy."), "texto com a vaga e o onde");
  conferir(h.includes(`<img src="${site}/convites/email-empresas.jpg" width="560"`), "a imagem, com 560", h);
  conferir(h.includes(`<a href="${site}/empresas"><img`), "a imagem leva a /empresas");
  conferir(h.includes('alt="Publike: suas vagas na frente de quem mora perto.'), "o texto da imagem");
  conferir(
    posicao("toque no botão.") < posicao("<img") && posicao("<img") < posicao("Sim, podem publicar"),
    "a ordem: o texto, a imagem e o botão",
  );
  conferir(
    h.includes(`<a href="${site}/whatsapp?m=publicar" style="color:#1f1b16;white-space:nowrap">(62) 98477-1907</a>`),
    "o WhatsApp com o link",
  );
  conferir(posicao("Sim, podem publicar") < posicao("98477-1907"), "o WhatsApp depois do botão");
  conferir(
    h.includes(`Instagram: <a href="https://www.instagram.com/publike.br" style="color:#1f1b16">@publike.br</a>`),
    "o Instagram",
  );
  conferir(
    h.includes(`App para Android: <a href="${site}/app" style="color:#1f1b16">publike.org/app</a>`),
    "o app",
  );
  conferir(h.includes(`Publike · <a href="${site}" style="color:#1f1b16">publike.org</a>`), "o site");
  conferir(h.includes(`${site}/empresas/resposta/${"a".repeat(64)}?sair=1`), "o não quero receber");
  conferir(!h.includes("Padaria <Boa>"), "o nome da empresa escapado no HTML (não entra no corpo deste texto)");
  conferir(h.includes("max-width:560px"), "a largura do e-mail");

  const t = email.texto;
  conferir(t.includes(`Sim, podem publicar: ${site}/empresas/resposta/${"a".repeat(64)}`), "texto: o botão");
  conferir(
    t.includes(
      "Se preferir, mande a foto ou o texto da vaga para o WhatsApp do Publike, (62) 98477-1907: o Publike prepara " +
        `tudo e manda o botão para vocês conferirem e publicarem. ${site}/whatsapp?m=publicar`,
    ),
    "texto: o WhatsApp",
    t,
  );
  conferir(t.includes("Instagram: https://www.instagram.com/publike.br"), "texto: o Instagram");
  conferir(t.includes(`App para Android: ${site}/app`), "texto: o app");
  conferir(t.includes("Marcelo\nPublike · publike.org"), "texto: a assinatura");
  conferir(!t.includes("<img"), "texto: sem a imagem");

  // o HTML escapa o texto do Admin
  const comTag = e.montarEmailEmpresas(
    { assunto: "x", texto: "Oi <b>{empresa}</b> & cia", remetenteNome: "Ana" },
    { empresa: "Loja", token: "b".repeat(64), site },
  );
  conferir(comTag.html.includes("Oi &lt;b&gt;Loja&lt;/b&gt; &amp; cia"), "escapa o texto", comTag.html);
  conferir(comTag.html.includes("Ana<br>Publike"), "a assinatura com o primeiro nome");

  // o "na Gupy" está nas opções de onde a vaga foi vista
  conferir((e.ONDE_VIU as readonly string[]).includes("na Gupy"), "na Gupy no onde viu");
  conferir(e.cargoNaFrase("Analista de TI") === "analista de TI", "cargo: a sigla fica");
  conferir(e.cargoNaFrase("OPERADOR DE CAIXA") === "operador de caixa", "cargo: tudo maiúsculo");

  // a mensagem do WhatsApp da empresa achada (montada na tela, fora do servidor)
  conferir(m.candidaturaNoSite("na Gupy") && !m.candidaturaNoSite("no Instagram"), "a candidatura no site");
  const gupy = m.mensagemAcharEmpresa({ vaga: "Operador de caixa", onde: "na Gupy" }, "https://publike.org/");
  conferir(
    gupy ===
      "Olá! Vi a vaga de operador de caixa que vocês divulgaram na Gupy. Sou o Marcelo, do Publike, o site de vagas " +
        "de Goiânia e Anápolis.\n\nPodemos publicar as vagas de vocês no Publike, com o link da candidatura de vocês? " +
        "É de graça, sem plano e sem limite de candidatos, e o processo continua o mesmo. Se puder, é só responder " +
        "“sim”.",
    "mensagem: Gupy",
    gupy,
  );
  const insta = m.mensagemAcharEmpresa({ vaga: "", onde: "no Instagram" }, "https://publike.org");
  conferir(
    insta ===
      "Olá! Vi que vocês estão contratando no Instagram. Sou o Marcelo, do Publike, o site de vagas de Goiânia e " +
        "Anápolis.\n\nVocês podem publicar a vaga no Publike de graça, sem plano e sem limite de candidatos: toque no " +
        "link e mande a foto ou o texto da vaga, que o Publike prepara tudo e manda o botão para conferir e publicar. " +
        "https://publike.org/whatsapp?m=publicar\n\n" +
        "📲 No Android, acompanhe os candidatos também pelo app do Publike: https://publike.org/app",
    "mensagem: Instagram, sem a vaga",
    insta,
  );
  const semNada = m.mensagemAcharEmpresa({ vaga: "", onde: "" }, "https://publike.org");
  conferir(semNada.startsWith("Olá! Vi que vocês estão contratando. Sou o Marcelo"), "mensagem: sem vaga e sem onde");
  conferir(semNada.includes("/whatsapp?m=publicar"), "mensagem: sem onde leva o WhatsApp");

  // o DDD de fora de Goiás (a sede ou o contador)
  conferir(a.dddDeFora("(11) 3411-5000") === "11", "DDD de São Paulo");
  conferir(a.dddDeFora("(62) 3212-0001") === null, "DDD de Goiânia");
  conferir(a.dddDeFora("(61) 3333-0000") === null, "DDD do Entorno");
  conferir(a.dddDeFora(null) === null && a.dddDeFora("3212-0001") === null, "sem telefone ou sem DDD");

  console.log(`${total - falhas} de ${total} conferências passaram.`);
  if (falhas) process.exit(1);
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
