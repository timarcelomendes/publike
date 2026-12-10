/**
 * O app Android do Publike (Play Store): o próprio site em tela cheia (Trusted Web Activity).
 * O Android só abre sem a barra do navegador quando o site prova que o app é dele, em
 * /.well-known/assetlinks.json, com o nome do pacote e a impressão digital SHA-256 das chaves
 * que assinam o app: a de envio (a do pacote gerado) e a da Play (Play Console › Integridade do app
 * › Assinatura de apps). As impressões digitais são públicas (não são senha).
 */
export const PACOTE_ANDROID = "org.publike.app";

/**
 * O app novo, criado na conta da organização em 10/12/2026: o antigo veio transferido da conta pessoal e
 * ficou preso no pedido de produção. Enquanto os dois existem, o site prova que é dos dois. Quando o novo
 * estiver na loja, PACOTE_ANDROID passa a ser este e o antigo sai da lista.
 */
export const PACOTE_ANDROID_NOVO = "org.publike.android";

type AppAndroid = { pacote: string; digitais: string[] };

/** Formato "AA:BB:…" (32 pares). Sem impressão digital, a rota responde [] e o app abre com a barra do navegador. */
export const APPS_ANDROID: AppAndroid[] = [
  {
    pacote: PACOTE_ANDROID,
    digitais: [
      // a chave de assinatura do app, que o Google Play guarda (o app instalado pela Play)
      "4F:79:DD:4D:A3:E5:CC:39:A7:45:5F:A1:18:BA:BA:47:A6:B1:D3:6A:62:C6:6A:F7:EA:9C:78:7B:A3:E8:E0:19",
      // a chave de envio, a do pacote gerado no PWABuilder em 26/10/2026
      "EF:13:CC:99:1A:29:FD:A6:64:AF:EE:C4:B3:9E:30:70:9B:0B:FA:82:5C:B2:7B:1A:78:7F:76:BB:43:C6:24:01",
    ],
  },
  {
    pacote: PACOTE_ANDROID_NOVO,
    digitais: [
      // a chave de assinatura do app novo, que o Google Play guarda
      "5A:AC:59:22:9A:D2:04:A9:5E:CF:6C:5F:EE:C5:BE:51:1C:FE:39:09:8B:17:1C:58:A2:FD:97:16:58:92:58:06",
      // a chave de envio, a do pacote gerado no PWABuilder em 10/12/2026
      "62:77:E4:62:DE:C7:69:F0:46:EE:8B:E3:6D:79:99:9D:46:E5:28:F5:C9:6A:4B:7E:EF:19:42:77:0F:DA:33:50",
    ],
  },
];

/** O site aberto por um dos apps do Publike (o referer vem como android-app://pacote). */
export function abertoPeloApp(referer: string | null | undefined) {
  const texto = referer ?? "";
  if (!texto.startsWith("android-app://")) return false;
  const pacote = texto.slice("android-app://".length).split(/[/?#]/)[0];
  return APPS_ANDROID.some((a) => a.pacote === pacote);
}

/**
 * O teste fechado da Play (conta pessoal: 12 testadores por 14 dias antes da produção). Quem entra no
 * Grupo do Google vira testador; depois aceita o teste na Play e instala. A página /testar-app explica.
 */
/**
 * Enquanto o teste fechado junta os testadores: no Android, o "Instalar app" e o convite de instalar levam
 * ao /testar-app, e o Painel mostra o convite para testar. Depois da produção, desligue (false): o Android
 * volta a instalar o site como app.
 */
export const TESTE_FECHADO = true;
export const PAGINA_DO_TESTE = "/testar-app";

// hl=pt-BR: as páginas do Google abrem em português, mesmo com a conta ou o navegador em outra língua
export const GRUPO_TESTADORES = "https://groups.google.com/g/testadores-publike?hl=pt-BR";
export const ACEITAR_TESTE = `https://play.google.com/apps/testing/${PACOTE_ANDROID}?hl=pt-BR`;
export const APP_NA_PLAY = `https://play.google.com/store/apps/details?id=${PACOTE_ANDROID}&hl=pt-BR`;
