/**
 * O app Android do Publike (Play Store): o próprio site em tela cheia (Trusted Web Activity).
 * O Android só abre sem a barra do navegador quando o site prova que o app é dele, em
 * /.well-known/assetlinks.json, com o nome do pacote e a impressão digital SHA-256 das chaves
 * que assinam o app: a de envio (a do pacote gerado) e a da Play (Play Console › Integridade do app
 * › Assinatura de apps). As impressões digitais são públicas (não são senha).
 *
 * O app da loja é o da conta da organização (claude/app-android-novo-org.md), publicado em dezembro de 2026.
 */
export const PACOTE_ANDROID = "org.publike.android";

/**
 * O app antigo, da conta pessoal: ficou no teste fechado e nunca chegou à loja. Continua na lista até os 6
 * usuários dele passarem para o app da loja; enquanto isso, o app deles abre sem a barra do navegador.
 */
export const PACOTE_ANDROID_ANTIGO = "org.publike.app";

type AppAndroid = { pacote: string; digitais: string[] };

/** Formato "AA:BB:…" (32 pares). Sem impressão digital, a rota responde [] e o app abre com a barra do navegador. */
export const APPS_ANDROID: AppAndroid[] = [
  {
    pacote: PACOTE_ANDROID,
    digitais: [
      // a chave de assinatura do app, que o Google Play guarda (o app instalado pela Play)
      "5A:AC:59:22:9A:D2:04:A9:5E:CF:6C:5F:EE:C5:BE:51:1C:FE:39:09:8B:17:1C:58:A2:FD:97:16:58:92:58:06",
      // a chave de envio, a do pacote gerado no PWABuilder em 10/12/2026
      "62:77:E4:62:DE:C7:69:F0:46:EE:8B:E3:6D:79:99:9D:46:E5:28:F5:C9:6A:4B:7E:EF:19:42:77:0F:DA:33:50",
    ],
  },
  {
    pacote: PACOTE_ANDROID_ANTIGO,
    digitais: [
      // a chave de assinatura do app antigo, que o Google Play guarda
      "4F:79:DD:4D:A3:E5:CC:39:A7:45:5F:A1:18:BA:BA:47:A6:B1:D3:6A:62:C6:6A:F7:EA:9C:78:7B:A3:E8:E0:19",
      // a chave de envio, a do pacote gerado no PWABuilder em 26/10/2026
      "EF:13:CC:99:1A:29:FD:A6:64:AF:EE:C4:B3:9E:30:70:9B:0B:FA:82:5C:B2:7B:1A:78:7F:76:BB:43:C6:24:01",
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

// hl=pt-BR: a página da Play abre em português, mesmo com a conta ou o navegador em outra língua
export const APP_NA_PLAY = `https://play.google.com/store/apps/details?id=${PACOTE_ANDROID}&hl=pt-BR`;

/**
 * O endereço curto do app: o next.config.ts leva à Play (e o /testar-app, do teste fechado, para cá). Serve para o
 * comunicado no sino, que só aceita caminho do site.
 */
export const PAGINA_DO_APP = "/app";

/**
 * O app do Publike para Android no "está no ar" (15/12/2026; Marcelo: "adicione o link do app às mensagens que
 * enviamos, onde for possível"): os candidatos também chegam no app. Aqui, e não no servidor, desde o Achar a empresa
 * (16/12/2026), que monta a mensagem na tela.
 */
export const appParaQuemContrata = (site: string) =>
  `📲 No Android, acompanhe os candidatos também pelo app do Publike: ${site.replace(/\/+$/, "")}${PAGINA_DO_APP}`;
