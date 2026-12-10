import { APPS_ANDROID } from "@/lib/android";

// Digital Asset Links: diz ao Android que os apps do Publike (org.publike.app e org.publike.android) são deste
// site (o app abre em tela cheia, sem a barra do navegador). App sem impressão digital fica de fora. Não lê nada
// da requisição: o Next guarda a resposta pronta.

const DIGITAL = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

export function GET() {
  const corpo = APPS_ANDROID.map((app) => ({ ...app, digitais: app.digitais.filter((d) => DIGITAL.test(d)) }))
    .filter((app) => app.digitais.length)
    .map((app) => ({
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: app.pacote, sha256_cert_fingerprints: app.digitais },
    }));
  return Response.json(corpo, { headers: { "cache-control": "public, max-age=3600" } });
}
