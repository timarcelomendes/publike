// Admin › Ainda contratando? (migração 20280120120000): a mensagem do WhatsApp de quem chama (empresa e pessoa, o mês
// no fuso de Goiânia, o link que abre a conversa com o WhatsApp do Publike e o app) e o /whatsapp?m=publicar.
// Roda com `npx tsx scripts/testar-ainda-contratando.ts`.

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
  const a = await import("../src/lib/admin/ainda-contratando");
  const rota = await import("../src/app/whatsapp/route");
  const { WHATSAPP_OFICIAL } = await import("../src/lib/whatsapp-oficial");

  const empresa = a.mensagemAindaContratando(
    { nome: "Padaria Boa", tipo: "empresa", ultima: { id: "x", titulo: "Padeiro", em: "2026-11-16T15:00:00Z" } },
    "https://publike.org/",
  );
  conferir(
    empresa ===
      "Oi, Padaria Boa! Aqui é o Marcelo, do Publike. Vocês publicaram a vaga “Padeiro” com a gente em novembro. " +
        "Ainda estão contratando? Se tiver vaga nova, toque no link e mande a foto ou o texto da vaga: o Publike " +
        "prepara tudo e te manda o botão para conferir e publicar. https://publike.org/whatsapp?m=publicar\n\n" +
        "📲 No Android, acompanhe os candidatos também pelo app do Publike: https://publike.org/app",
    "a mensagem da empresa, com o link do WhatsApp do Publike e o app",
    empresa,
  );

  // 31/10 às 23h30 em UTC ainda é outubro em Goiânia; a pessoa recebe no singular e pelo primeiro nome
  const pessoa = a.mensagemAindaContratando(
    { nome: "Gabriela Souza", tipo: "pessoa", ultima: { id: "y", titulo: "Babá", em: "2026-10-31T23:30:00Z" } },
    "https://publike.org",
  );
  conferir(
    pessoa.startsWith(
      "Oi, Gabriela! Aqui é o Marcelo, do Publike. Você publicou a vaga “Babá” com a gente em outubro. " +
        "Ainda está contratando?",
    ),
    "a mensagem da pessoa: singular, primeiro nome e o mês no fuso de Goiânia",
    pessoa,
  );

  const publicar = rota.GET(new Request("https://publike.org/whatsapp?m=publicar"));
  conferir(
    publicar.status === 302 &&
      publicar.headers.get("location") ===
        `https://wa.me/${WHATSAPP_OFICIAL.numero}?text=${encodeURIComponent("Olá! Quero publicar uma vaga no Publike.")}`,
    "/whatsapp?m=publicar abre a conversa com o texto de publicar",
    publicar.headers.get("location"),
  );
  const livre = rota.GET(new Request("https://publike.org/whatsapp?m=qualquer%20coisa"));
  conferir(
    livre.headers.get("location") === `https://wa.me/${WHATSAPP_OFICIAL.numero}`,
    "texto fora da lista: a conversa abre sem texto",
    livre.headers.get("location"),
  );

  console.log(falhas ? `\n${falhas} de ${total} conferências falharam.` : `${total} conferências, todas certas.`);
  process.exit(falhas ? 1 : 0);
}

void main();
