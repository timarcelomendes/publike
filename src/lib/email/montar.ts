import { PAGINA_DO_APP } from "@/lib/android";
import { PRACA_PADRAO } from "@/lib/pracas";
// Monta o e-mail (assunto, HTML e texto) a partir do modelo editado no admin.
// Sem dependências do servidor: o admin usa a mesma função na prévia.

export type ModeloEmail = {
  modelo: string;
  grupo: string;
  assunto: string;
  corpo: string;
  botao: string | null;
};

export type EmailMontado = { assunto: string; html: string; texto: string };

const VARIAVEL = /\{\{\s*([a-z_]+)\s*\}\}/g;

const CORES = {
  fundo: "#fbf7ef",
  cartao: "#ffffff",
  linha: "#e3d9c8",
  tinta: "#1f1a14",
  apagado: "#6b6052",
  terra: "#c2410c",
};

/**
 * Logo no topo dos e-mails: uma plaquinha creme (a cor do fundo do e-mail),
 * sempre com 44 px de altura; a imagem tem 3x esse tamanho, para ficar nítida
 * no celular. Sem imagem própria escolhida no admin, vale a do Publike.
 */
export const LOGO_EMAIL = {
  altura: 44,
  larguraMaxima: 240,
  escala: 3,
  // ?v= muda quando a imagem muda: o Gmail guarda a imagem pelo endereço (v=2: check branco)
  caminhoPadrao: "/logo/publike-logo-email.png?v=2",
  /** Imagem enviada no admin: até 800 KB (o limite das ações do servidor é 1 MB). */
  arquivoMaximo: 800 * 1024,
} as const;

/** A logo do Publike, servida pelo próprio site. */
export function logoPadraoDoEmail(siteUrl: string) {
  return `${siteUrl.replace(/\/+$/, "")}${LOGO_EMAIL.caminhoPadrao}`;
}

export function escaparHtml(texto: string) {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * O admin só abre no computador do dono (`npm run dev`), nunca no site publicado: os avisos para a
 * equipe que levam ao admin (/admin/...) apontam para o endereço local. `PUBLIKE_ENDERECO_ADMIN` troca
 * (ex.: outra porta); a moderação, que os moderadores abrem no site, continua no endereço do site.
 */
const ENDERECO_DO_ADMIN = (process.env.PUBLIKE_ENDERECO_ADMIN || "http://localhost:3000").replace(/\/+$/, "");
const NO_SITE_PUBLICADO = /^\/admin\/(denuncias|anuncios)(\/|$|[?#])/;

const DICA_ADMIN_LOCAL =
  "Abre no seu computador, com o admin ligado (npm run dev). Se pedir, entre pelo link que aparece no terminal.";

/** O link vai para o admin no computador do dono (e não para o site publicado)? */
export function linkDoAdminLocal(link: string) {
  return link.startsWith(`${ENDERECO_DO_ADMIN}/admin`);
}

/** Valores das variáveis como texto (o link é montado com o endereço do site). */
export function valoresDoEmail(dados: unknown, siteUrl: string): Record<string, string> {
  const valores: Record<string, string> = {};
  if (dados && typeof dados === "object" && !Array.isArray(dados)) {
    for (const [chave, valor] of Object.entries(dados as Record<string, unknown>)) {
      if (valor == null) continue;
      valores[chave] = typeof valor === "string" ? valor : String(valor);
    }
  }
  const caminho =
    valores.caminho && valores.caminho.startsWith("/") && !valores.caminho.startsWith("//") ? valores.caminho : "/";
  const doAdmin = caminho.startsWith("/admin") && !NO_SITE_PUBLICADO.test(caminho);
  valores.link = `${doAdmin ? ENDERECO_DO_ADMIN : siteUrl.replace(/\/+$/, "")}${caminho}`;
  return valores;
}

function preencher(texto: string, valores: Record<string, string>) {
  return texto.replace(VARIAVEL, (_, nome: string) => valores[nome] ?? "");
}

/** Parágrafo com variável vazia some (ex.: "Motivo: {{motivo}}" sem motivo). */
function paragrafos(corpo: string, valores: Record<string, string>) {
  return corpo
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => {
      const usadas = [...p.matchAll(VARIAVEL)].map((m) => m[1]);
      return usadas.every((nome) => (valores[nome] ?? "").trim() !== "");
    })
    .map((p) => preencher(p, valores));
}

/** A chave e o grupo do "parar de receber" que a fila põe nos dados (os avisos da conta e da moderação não têm). */
export type ParaSair = { chave: string; grupo: string };

const CHAVE_SAIR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GRUPO_SAIR = /^[a-z_]{3,20}$/;

export function paraSair(dados: unknown): ParaSair | null {
  if (!dados || typeof dados !== "object") return null;
  const { sair, grupo_aviso: grupo } = dados as Record<string, unknown>;
  if (typeof sair !== "string" || !CHAVE_SAIR.test(sair) || typeof grupo !== "string" || !GRUPO_SAIR.test(grupo))
    return null;
  return { chave: sair.toLowerCase(), grupo };
}

/**
 * O endereço do "parar de receber": a página (o link do rodapé) ou a rota que desliga com um toque, sem
 * abrir nada (o cabeçalho List-Unsubscribe, que o Gmail e o Yahoo usam).
 */
export function linkParaSair(siteUrl: string, sair: ParaSair, jeito: "pagina" | "um_toque" = "pagina") {
  const site = siteUrl.replace(/\/+$/, "");
  const busca = new URLSearchParams({ c: sair.chave, g: sair.grupo });
  return `${site}${jeito === "um_toque" ? "/api/avisos/sair" : "/avisos/sair"}?${busca}`;
}

/** O código do "parar de receber indicações" (o e-mail da vaga indicada para quem não tem conta). */
export function paraSairDaIndicacao(dados: unknown): string | null {
  if (!dados || typeof dados !== "object") return null;
  const { sair_indicacao: codigo } = dados as Record<string, unknown>;
  return typeof codigo === "string" && /^[0-9a-f]{64}$/.test(codigo) ? codigo : null;
}

/** O endereço do "parar de receber indicações": a página (rodapé) ou a rota de um toque (List-Unsubscribe). */
export function linkParaSairDaIndicacao(siteUrl: string, codigo: string, jeito: "pagina" | "um_toque" = "pagina") {
  const site = siteUrl.replace(/\/+$/, "");
  return `${site}${jeito === "um_toque" ? "/api/indicacao/sair" : "/indicacao/sair"}?c=${codigo}`;
}

/** O rodapé do e-mail, em texto e em HTML (com os links do "parar de receber" quando o aviso tem grupo). */
function rodape(
  modelo: ModeloEmail,
  siteUrl: string,
  sair: ParaSair | null,
  indicacao: { codigo: string; quem: string } | null = null,
): { texto: string; html: string } {
  const site = siteUrl.replace(/\/+$/, "");
  const so = (texto: string) => ({ texto, html: escaparHtml(texto) });
  // a vaga indicada para quem não tem conta: por que recebeu e como parar
  if (modelo.modelo === "indicacao_vaga") {
    const motivo = `Você recebeu este e-mail porque ${indicacao?.quem || "alguém com conta no Publike"} indicou uma vaga para você. O Publike não guarda o seu e-mail depois de 14 dias.`;
    if (!indicacao) return so(motivo);
    const parar = linkParaSairDaIndicacao(site, indicacao.codigo);
    return {
      texto: `${motivo}\nNão conhece quem indicou ou não quer receber indicações? Parar de receber: ${parar}`,
      html:
        `${escaparHtml(motivo)} ${escaparHtml("Não conhece quem indicou ou não quer receber indicações? ")}` +
        `<a href="${escaparHtml(parar)}" style="color:${CORES.apagado};text-decoration:underline;">Parar de receber</a>.`,
    };
  }
  if (modelo.grupo === "equipe")
    return so("Aviso para a equipe do Publike. Quem recebe estes avisos é escolhido no admin.");
  if (modelo.grupo === "sistema") return so("Mensagem de teste enviada pelo admin do Publike.");
  if (modelo.modelo.startsWith("conta_")) return so("Este é um aviso sobre a sua conta no Publike.");
  if (modelo.modelo === "mensagem_equipe")
    return so("Mensagem da equipe do Publike para a sua conta. Para responder, é só responder este e-mail.");
  const escolher = `${site}/perfil/preferencias#avisos`;
  if (!sair) {
    return so(
      `Você recebeu este e-mail porque tem uma conta no Publike. Para não receber mais e-mails, desligue em Preferências: ${escolher}`,
    );
  }
  // o "parar de receber" claro, em todo e-mail (04/12/2026, Marcelo: "uma opção clara, se o usuário deseja deixar de
  // receber o e-mail"): todos os e-mails num toque, em destaque; só este tipo e as Preferências, embaixo
  const todos = linkParaSair(site, { chave: sair.chave, grupo: "todos" });
  const soEste = sair.grupo !== "todos" ? linkParaSair(site, sair) : null;
  const link = (href: string, texto: string, cor: string = CORES.apagado) =>
    `<a href="${escaparHtml(href)}" style="color:${cor};text-decoration:underline;">${escaparHtml(texto)}</a>`;
  return {
    // no texto, um link por linha (o ponto final não gruda no endereço)
    texto: [
      `Não quer mais receber e-mails do Publike? Pare aqui: ${todos}`,
      "Você recebeu este e-mail porque tem uma conta no Publike. Este endereço não recebe respostas.",
      soEste ? `Ou pare só este tipo de aviso: ${soEste}` : null,
      `Escolher o que chega no e-mail e no celular: ${escolher}`,
    ]
      .filter(Boolean)
      .join("\n"),
    html:
      `<span style="display:block;margin:0 0 8px;font-size:14px;color:${CORES.tinta};">` +
      `${escaparHtml("Não quer mais receber e-mails do Publike? ")}` +
      `<a href="${escaparHtml(todos)}" style="color:${CORES.tinta};font-weight:600;text-decoration:underline;">` +
      `${escaparHtml("Parar de receber e-mails")}</a></span>` +
      `${escaparHtml("Você recebeu este e-mail porque tem uma conta no Publike. Este endereço não recebe respostas.")} ` +
      (soEste ? `${link(soEste, "Parar só este tipo de aviso")} · ` : "") +
      `${link(escolher, "Escolher o que chega no e-mail e no celular")}.`,
  };
}

/** Link a mais embaixo do botão (ex.: "Adicionar ao Google Agenda" no e-mail da entrevista). */
export type LinkExtra = { rotulo: string; link: string };

/** Uma resposta de um toque no e-mail ("Contratei Ana S.", "Ainda não contratei"), com o endereço já montado. */
export type OpcaoDoEmail = { rotulo: string; link: string; secundaria: boolean };

/**
 * As respostas de um toque que a fila põe nos dados (`opcoes`: rótulo e caminho do site; migração 20271006120000, o
 * "Quem você contratou?" com o nome de cada aceito). Só caminho do site e no máximo 10; o resto é ignorado.
 */
export function opcoesDoEmail(dados: unknown, siteUrl: string): OpcaoDoEmail[] {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return [];
  const lista = (dados as Record<string, unknown>).opcoes;
  if (!Array.isArray(lista)) return [];
  const site = siteUrl.replace(/\/+$/, "");
  const opcoes: OpcaoDoEmail[] = [];
  for (const o of lista) {
    if (!o || typeof o !== "object") continue;
    const { rotulo, caminho, tom } = o as Record<string, unknown>;
    if (typeof rotulo !== "string" || typeof caminho !== "string") continue;
    const texto = rotulo.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!texto || !caminho.startsWith("/") || caminho.startsWith("//") || /[\s"'<>\\]/.test(caminho)) continue;
    opcoes.push({ rotulo: texto, link: `${site}${caminho}`, secundaria: tom === "secundario" });
    if (opcoes.length >= 10) break;
  }
  return opcoes;
}

/**
 * `logo`: endereço da imagem do topo (null = só o nome, em texto). Precisa ser
 * um endereço público: o e-mail é aberto no celular de quem recebe.
 */
/**
 * O app do Publike para Android (15/12/2026; Marcelo: "adicione o link do app às mensagens que enviamos, onde for
 * possível"): uma linha no rodapé, acima do "parar de receber". Fica de fora dos e-mails da equipe, do teste, da
 * mensagem da equipe e dos da conta, que vão limpos.
 */
function linhaDoApp(modelo: ModeloEmail, siteUrl: string): { texto: string; html: string } | null {
  if (["equipe", "sistema"].includes(modelo.grupo) || modelo.modelo.startsWith("conta_")) return null;
  if (modelo.modelo === "mensagem_equipe") return null;
  const link = `${siteUrl.replace(/\/+$/, "")}${PAGINA_DO_APP}`;
  return {
    texto: `Baixe o app do Publike para Android, grátis no Google Play: ${link}`,
    html:
      `<span style="display:block;margin:0 0 8px;font-size:14px;color:${CORES.tinta};">📲 ` +
      `<a href="${escaparHtml(link)}" style="color:${CORES.tinta};font-weight:600;text-decoration:underline;">` +
      `${escaparHtml("Baixe o app do Publike")}</a>${escaparHtml(" para Android, grátis no Google Play.")}</span>`,
  };
}

export function montarEmail(
  modelo: ModeloEmail,
  dados: unknown,
  siteUrl: string,
  logo: string | null = null,
  extras: LinkExtra[] = [],
): EmailMontado {
  const valores = valoresDoEmail(dados, siteUrl);
  // assunto numa linha só (nada de quebra de linha no cabeçalho)
  const assunto = preencher(modelo.assunto, valores).replace(/\s+/g, " ").trim().slice(0, 200);
  const partes = paragrafos(modelo.corpo, valores);
  const botao = modelo.botao?.trim() ? preencher(modelo.botao, valores).trim() : null;
  const link = valores.link;
  // o admin é local: o botão só abre no computador com o Publike rodando
  const dicaDoAdmin = botao && linkDoAdminLocal(link) ? DICA_ADMIN_LOCAL : null;
  const codigoIndicacao = paraSairDaIndicacao(dados);
  const textoRodape = rodape(
    modelo,
    siteUrl,
    paraSair(dados),
    codigoIndicacao ? { codigo: codigoIndicacao, quem: valores.quem ?? "" } : null,
  );
  const app = linhaDoApp(modelo, siteUrl);

  const links = extras.filter((x) => x.rotulo.trim() && /^https:\/\/[^\s"'<>\\]+$/.test(x.link));
  // as respostas de um toque, antes do botão (o botão abre a página com todas)
  const opcoes = opcoesDoEmail(dados, siteUrl);
  const texto = [
    ...partes,
    opcoes.length ? opcoes.map((o) => `${o.rotulo}: ${o.link}`).join("\n") : null,
    botao ? `${botao}: ${link}` : null,
    dicaDoAdmin,
    ...links.map((x) => `${x.rotulo}: ${x.link}`),
    "—",
    app?.texto,
    textoRodape.texto,
  ]
    .filter(Boolean)
    .join("\n\n");

  const htmlParagrafos = partes
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${CORES.tinta};">${escaparHtml(p).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
  // uma resposta por linha, do tamanho da caixa (fácil de tocar no celular); as secundárias com contorno
  const htmlOpcoes = opcoes.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 12px;">` +
      opcoes
        .map(
          (o) =>
            `<tr><td style="padding:0 0 8px;"><a href="${escaparHtml(o.link)}" style="display:block;padding:12px 16px;font-size:16px;font-weight:600;text-decoration:none;border-radius:8px;` +
            (o.secundaria
              ? `color:${CORES.tinta};background:${CORES.cartao};border:1px solid ${CORES.linha};`
              : `color:${CORES.tinta};background:${CORES.fundo};border:1px solid ${CORES.terra};`) +
            `">${escaparHtml(o.rotulo)}</a></td></tr>`,
        )
        .join("") +
      `</table>`
    : "";
  const htmlBotao = botao
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 4px;"><tr><td style="border-radius:8px;background:${CORES.terra};">` +
      `<a href="${escaparHtml(link)}" style="display:inline-block;padding:12px 20px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">${escaparHtml(botao)}</a>` +
      `</td></tr></table>`
    : "";
  const htmlDica = dicaDoAdmin
    ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:${CORES.apagado};">${escaparHtml(dicaDoAdmin)}</p>`
    : "";
  const htmlExtras = links
    .map(
      (x) =>
        `<p style="margin:12px 0 0;font-size:15px;line-height:1.5;"><a href="${escaparHtml(x.link)}" style="color:${CORES.terra};font-weight:600;">${escaparHtml(x.rotulo)}</a></p>`,
    )
    .join("");

  // Com a imagem bloqueada (Outlook no computador), aparece o texto "Publike".
  const cabecalho =
    logo && /^https?:\/\/[^\s"'<>\\]+$/.test(logo)
      ? `<tr><td style="padding:0 0 14px;"><img src="${escaparHtml(logo)}" alt="Publike" height="${LOGO_EMAIL.altura}" ` +
        `style="display:block;height:${LOGO_EMAIL.altura}px;width:auto;max-width:${LOGO_EMAIL.larguraMaxima}px;border:0;outline:none;text-decoration:none;font-size:22px;font-weight:800;color:${CORES.tinta};"></td></tr>`
      : `<tr><td style="padding:0 4px 16px;font-size:22px;font-weight:800;letter-spacing:-0.5px;color:${CORES.tinta};">Publike<span style="color:${CORES.terra};">.</span></td></tr>`;

  const html = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escaparHtml(assunto)}</title></head>
<body style="margin:0;padding:0;background:${CORES.fundo};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CORES.fundo};padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
${cabecalho}
<tr><td style="background:${CORES.cartao};border:1px solid ${CORES.linha};border-radius:12px;padding:28px 24px;">
${htmlParagrafos}${htmlOpcoes}${htmlBotao}${htmlDica}${htmlExtras}
</td></tr>
<tr><td style="padding:16px 4px 0;font-size:13px;line-height:1.5;color:${CORES.apagado};">${app?.html ?? ""}${textoRodape.html}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { assunto, html, texto };
}

/** Dados de exemplo para a prévia no admin. */
export const EXEMPLOS_EMAIL: Record<string, string> = {
  nome: "Ana",
  quem: "Bruno Silva",
  titulo: "Auxiliar de cozinha para a noite",
  motivo: "O anúncio pedia pagamento para a pessoa se cadastrar.",
  ate: "15/10/2026 às 14:30",
  total: "2",
  tipo: "comércio",
  cidade: PRACA_PADRAO.cidade,
  origem: "o anúncio recebeu denúncias de três pessoas diferentes.",
  quando: "08/10/2026 às 13:00",
  caminho: "/painel",
  // as vagas e os talentos da semana
  quantas: "3 vagas combinam",
  // "Volte a contratar" e o resumo das vagas (20270130120000)
  vaga: "Atendente de loja",
  resumo:
    "• Atendente de loja: 23 visitas, 4 curtidas, 2 esperando resposta\n• Auxiliar de cozinha: 8 visitas, ainda sem curtida",
  destaque: "2 pessoas esperam sua resposta",
  lista:
    "• Auxiliar de cozinha, Padaria Pão Quente, Setor Sul: 88% de match\n• Atendente de balcão, Padaria Pão Quente, Setor Sul: 81% de match\n• Repositor, Supermercado Bom Preço, Campinas: 74% de match",
};

/** As respostas de um toque de exemplo, para a prévia no admin (por modelo). */
export const EXEMPLOS_OPCOES_EMAIL: Record<string, { rotulo: string; caminho: string; tom?: string }[]> = {
  quem_contratou: [
    { rotulo: "Contratei Ana S.", caminho: "/quem-contratou/exemplo?p=1" },
    { rotulo: "Contratei Bruno C.", caminho: "/quem-contratou/exemplo?p=2" },
    { rotulo: "Ainda não contratei", caminho: "/quem-contratou/exemplo?r=ainda", tom: "secundario" },
    { rotulo: "Não contratei ninguém daqui", caminho: "/quem-contratou/exemplo?r=ninguem", tom: "secundario" },
  ],
  // o vencimento com um toque (migração 20271010120000)
  vaga_vence: [
    { rotulo: "Prorrogar por 30 dias", caminho: "/vaga-vence/exemplo?r=prorrogar" },
    { rotulo: "Já preenchi", caminho: "/vaga-vence/exemplo?r=preenchi", tom: "secundario" },
    { rotulo: "Não preciso mais", caminho: "/vaga-vence/exemplo?r=encerrar", tom: "secundario" },
  ],
  vaga_venceu: [
    { rotulo: "Prorrogar por 30 dias", caminho: "/vaga-vence/exemplo?r=prorrogar" },
    { rotulo: "Já preenchi", caminho: "/vaga-vence/exemplo?r=preenchi", tom: "secundario" },
    { rotulo: "Não preciso mais", caminho: "/vaga-vence/exemplo?r=encerrar", tom: "secundario" },
  ],
};
