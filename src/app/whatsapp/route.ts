import { WHATSAPP_OFICIAL } from "@/lib/whatsapp-oficial";

// Abre a conversa com o WhatsApp do Publike (28/11/2026; Marcelo: "na notificação não tem como o número já abrir o
// WhatsApp, como link?"). Os links do sino, das Novidades e dos comunicados só aceitam caminho do site: este caminho
// leva ao wa.me. Sem texto pronto (quem contrata encaminha o currículo direto); `?m=` escolhe um texto da lista, nunca
// um texto livre.

const TEXTOS: Record<string, string> = {
  entrar: "entrar",
  oi: "Oi",
};

export function GET(request: Request) {
  const m = new URL(request.url).searchParams.get("m") ?? "";
  const texto = Object.hasOwn(TEXTOS, m) ? TEXTOS[m] : null;
  const destino = `https://wa.me/${WHATSAPP_OFICIAL.numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
  return new Response(null, { status: 302, headers: { location: destino, "cache-control": "no-store" } });
}
