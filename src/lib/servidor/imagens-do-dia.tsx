import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BENEFICIOS, REGIMES } from "@/lib/constantes";
import { nomeDoBairro, plural, urlDaFoto } from "@/lib/formato";
import { corLegivel, corValida, textoSobre } from "@/lib/marca";
import { comExtensao, pngParaJpg } from "@/lib/servidor/jpg";
import { lerFontes, nomeDeArquivo } from "@/lib/servidor/kit-imagens";
import { montarZip, type ArquivoDoZip } from "@/lib/servidor/zip";
import type { Regime } from "@/lib/tipos";
import { valorEmDuas } from "@/lib/valor-do-tiquete";
import { WHATSAPP_OFICIAL } from "@/lib/whatsapp-oficial";
import {
  emTrios,
  FORMATOS_DO_ANUNCIO,
  textoDosLinks,
  textoDosLinksDosTrios,
  valorCurtoDaVaga,
  type FormatoDoAnuncio,
  type TextoDaCapa,
  type VagaDoDia,
} from "@/lib/vagas-do-dia";

/* eslint-disable @next/next/no-img-element -- o ImageResponse (Satori) só desenha <img> */

// O carrossel e os stories do Instagram (src/lib/vagas-do-dia.ts): o carrossel do feed em 1080 × 1350 (a capa,
// uma vaga por imagem e o "como se candidatar") e um story por vaga em 1080 × 1920, com o espaço do adesivo de
// link embaixo e o conteúdo longe das bordas que o Instagram cobre. Duas assinaturas: a do Publike (Admin › Vagas
// do dia, "Vagas do dia") e a da empresa (o kit de divulgação, "Estamos contratando", com a logo, o nome e a cor da
// marca quando a página de carreiras está liberada). As letras são as do site, as mesmas do kit.
// E o patrocinado (09/12/2026): o anúncio com as vagas, ou com uma vaga, em 4:5, 1:1 e 9:16 (anuncioDoDia e
// anuncioDaVaga). Tudo do Instagram sai em JPG (src/lib/servidor/jpg.ts).

const COR = {
  fundo: "#fbf7ef",
  cartao: "#ffffff",
  borda: "#e3d9c8",
  tinta: "#1f1a14",
  apagado: "#6b6052",
  terra: "#c2410c",
  terraTexto: "#a8380a",
  terraSuave: "#fbe3d4",
  selo: "#f2ebdf",
  ipe: "#f5b301",
  cerrado: "#1f6f4a",
  like: "#b3121f",
};

const FEED = { width: 1080, height: 1350 };
const STORY = { width: 1080, height: 1920 };

/** Quem assina as imagens: o Publike ou a empresa (com o endereço curto da página de vagas, "publike.org/v/…"). */
export type Assinatura =
  | { tipo: "publike" }
  | { tipo: "empresa"; nome: string; foto: string | null; cor: string | null; endereco: string };

export const DO_PUBLIKE: Assinatura = { tipo: "publike" };

/** A cor de destaque: a da marca (legível no creme) ou a terracota do Publike. */
function destaque(a: Assinatura) {
  return a.tipo === "empresa" && corValida(a.cor) ? corLegivel(a.cor) : COR.terraTexto;
}
/** O fundo do número dos passos e da faixa do topo: a cor da marca como ela é. */
function corCheia(a: Assinatura) {
  return a.tipo === "empresa" && corValida(a.cor) ? a.cor : COR.terra;
}
const endereco = (a: Assinatura) => (a.tipo === "empresa" ? a.endereco : "publike.org");

// a logo do Publike (pino e palavra em tinta, check branco) e o pino sozinho, cada um lido uma vez
const lidas = new Map<string, Promise<string>>();
function lerDaPastaDaLogo(arquivo: string) {
  let lida = lidas.get(arquivo);
  if (!lida) {
    lida = readFile(join(process.cwd(), "public/logo", arquivo))
      .then((svg) => `data:image/svg+xml;base64,${svg.toString("base64")}`)
      .catch((e) => {
        lidas.delete(arquivo);
        throw e;
      });
    lidas.set(arquivo, lida);
  }
  return lida;
}
const lerLogo = () => lerDaPastaDaLogo("publike-logo.svg");
/** A logo do Publike só na assinatura dele. */
const logoDa = async (a: Assinatura) => (a.tipo === "publike" ? lerLogo() : "");
/** A logo tem 659 × 217. */
const larguraDaLogo = (altura: number) => Math.round((altura * 659) / 217);

// ícones do lucide, desenhados como imagem
function icone(corpo: string, cor: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${cor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${corpo}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
const pino = (cor: string) =>
  icone(
    '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    cor,
  );
const CONFERIDA = icone('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>', COR.cerrado);
const paraOLado = (cor: string) => icone('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', cor);
const paraBaixo = (cor: string) => icone('<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>', cor);
const conversa = (cor: string) => icone('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>', cor);

/**
 * O WhatsApp e o app do Publike nos stories do Vagas do dia (15/12/2026, Marcelo: "Dá pra falar aqui o WhatsApp e o
 * endereço do app?" e "Precisa ficar bonito e atraente"): um cartão escuro com os dois lados, o WhatsApp num círculo
 * verde e o app com o ícone dele, logo acima do "Toque no link". O pé fica livre para o adesivo de link e a resposta do
 * Instagram. Só nos stories do Publike: os das empresas (o kit) não levam.
 */
async function contatosDoPublike(a: Assinatura) {
  if (a.tipo !== "publike") return null;
  const lado = (icone: React.ReactNode, rotulo: string, valor: string) => (
    <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
      {icone}
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ display: "flex", fontSize: 28, color: "#d9cfbf" }}>{rotulo}</div>
        <div style={{ display: "flex", fontSize: 38, fontWeight: 700, color: "#ffffff" }}>{valor}</div>
      </div>
    </div>
  );
  const quadro = { display: "flex", alignItems: "center", justifyContent: "center", width: 76, height: 76 } as const;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 24,
        background: COR.tinta,
        borderRadius: 40,
        padding: "26px 34px",
        boxShadow: "0 18px 40px rgba(31, 26, 20, 0.18)",
      }}
    >
      {lado(
        <div style={{ ...quadro, borderRadius: 999, background: "#25d366" }}>
          <img src={conversa("#ffffff")} alt="" width={42} height={42} />
        </div>,
        "Peça vagas no WhatsApp",
        WHATSAPP_OFICIAL.exibicao,
      )}
      <div style={{ display: "flex", width: 2, height: 72, background: "rgba(255, 255, 255, 0.18)" }} />
      {lado(
        <div style={{ ...quadro, borderRadius: 22, background: "#ffffff" }}>
          <img src={await lerDaPastaDaLogo("publike-simbolo.svg")} alt="" width={38} height={53} />
        </div>,
        "App para Android",
        "publike.org/app",
      )}
    </div>
  );
}

/**
 * O pé dos stories que levam o adesivo de link: o "Toque no link", a seta e, embaixo, `lugar` livre para o adesivo.
 * No Publike, o cartão do WhatsApp e do app vem em cima e a seta vai ao lado do texto, para tudo caber.
 */
async function peComLink(a: Assinatura, texto: string, lugar: number) {
  const chamada = <div style={{ display: "flex", fontSize: 46, fontWeight: 700, color: destaque(a) }}>{texto}</div>;
  const seta = <img src={paraBaixo(destaque(a))} alt="" width={64} height={64} />;
  const contatos = await contatosDoPublike(a);
  if (!contatos) {
    // 137: o texto (55), o espaço (18) e a seta (64)
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, minHeight: 137 + lugar }}>
        {chamada}
        {seta}
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {contatos}
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 12, paddingBottom: lugar }}>
        {chamada}
        {seta}
      </div>
    </div>
  );
}

/** As palavras que não terminam um texto cortado ("Vendedora de loja de calçados no…" vira "…de calçados…"). */
const LIGACAO_NO_FIM = /\s+(de|da|do|das|dos|e|em|no|na|nos|nas|com|para|por|a|o|as|os|ao|à|um|uma)$/i;

/**
 * Corta no fim de uma palavra ("…Internet, Aparecida…"), sem deixar vírgula, traço ou palavra de ligação pendurada
 * antes das reticências.
 */
function curto(t: string, max: number) {
  if (t.length <= max) return t;
  const corte = t.slice(0, max - 1);
  // o corte caiu bem no fim de uma palavra ("…de calçados| no shopping"): ela fica inteira
  const espaco = /\s/.test(t.charAt(max - 1)) ? corte.length : corte.lastIndexOf(" ");
  let texto = (espaco > max * 0.6 ? corte.slice(0, espaco) : corte).replace(/[\s,.;:–-]+$/, "");
  while (LIGACAO_NO_FIM.test(texto) && texto.replace(LIGACAO_NO_FIM, "").length >= max * 0.5) {
    texto = texto.replace(LIGACAO_NO_FIM, "").replace(/[\s,.;:–-]+$/, "");
  }
  return `${texto}…`;
}
const maiuscula = (t: string) => t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1);
const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "P";

/** "Setor Bueno, Goiânia" (no Instagram, a cidade sempre vai junto). */
function lugar(v: VagaDoDia) {
  return !v.bairro || v.bairro === v.cidade ? v.cidade : `${nomeDoBairro(v.bairro)}, ${v.cidade}`;
}

/** O valor grande e, embaixo, o que ele quer dizer ("até R$ 2.100 · por mês", "+ comissão"). */
function valor(v: VagaDoDia) {
  const d = valorEmDuas({ ...v, tipo: "vaga" });
  const extra = v.comissao && d.unidade ? " + comissão" : "";
  return { grande: d.valor, embaixo: d.unidade ? `${d.unidade}${extra}` : null };
}

/** CLT, "Começa já" e "3 vagas". */
function selosDa(v: VagaDoDia) {
  return [
    v.regime ? (REGIMES[v.regime as Regime]?.selo ?? null) : null,
    v.comeca_ja ? "Começa já" : null,
    v.vagas > 1 ? `${v.vagas} vagas` : null,
  ].filter((s): s is string => Boolean(s));
}

/** Até 4 benefícios marcados, pelo nome. */
function beneficiosDa(v: VagaDoDia) {
  return v.beneficios_lista
    .map((b) => BENEFICIOS.find((x) => x.valor === b)?.nome)
    .filter((b): b is (typeof BENEFICIOS)[number]["nome"] => Boolean(b))
    .slice(0, 4);
}

/** O título grande: quanto mais comprido, menor a letra. */
function tamanhoDoTitulo(titulo: string, maior: number) {
  if (titulo.length <= 18) return maior;
  if (titulo.length <= 30) return Math.round(maior * 0.84);
  if (titulo.length <= 46) return Math.round(maior * 0.7);
  return Math.round(maior * 0.6);
}

function Etiqueta({ texto, fonte, forte = false }: { texto: string; fonte: number; forte?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        fontSize: fonte,
        fontWeight: 700,
        background: forte ? COR.tinta : COR.selo,
        color: forte ? COR.fundo : COR.tinta,
        borderRadius: 999,
        padding: `${Math.round(fonte * 0.28)}px ${Math.round(fonte * 0.75)}px`,
      }}
    >
      {texto}
    </div>
  );
}

/** A logo da empresa (a foto do perfil) ou as iniciais na cor da marca. */
function LogoDaEmpresa({ a, tamanho }: { a: Extract<Assinatura, { tipo: "empresa" }>; tamanho: number }) {
  const foto = urlDaFoto(a.foto);
  const raio = Math.round(tamanho * 0.22);
  if (foto) {
    return (
      <div
        style={{
          display: "flex",
          width: tamanho,
          height: tamanho,
          borderRadius: raio,
          background: "#fff",
          border: `3px solid ${COR.borda}`,
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        <img src={foto} alt="" width={tamanho} height={tamanho} style={{ objectFit: "cover" }} />
      </div>
    );
  }
  const fundo = corCheia(a);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: tamanho,
        height: tamanho,
        borderRadius: raio,
        background: fundo,
        color: textoSobre(fundo),
        fontFamily: "Bricolage",
        fontSize: Math.round(tamanho * 0.4),
        flexShrink: 0,
      }}
    >
      {iniciais(a.nome)}
    </div>
  );
}

/** O alto de cada imagem: a logo do Publike (`logo`, lida antes: o Satori não espera) ou a logo e o nome da empresa. */
function Topo({ a, altura, direita, logo }: { a: Assinatura; altura: number; direita: React.ReactNode; logo: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
      {a.tipo === "publike" ? (
        <img src={logo} alt="" width={larguraDaLogo(altura)} height={altura} />
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: Math.round(altura * 0.3), flex: 1, minWidth: 0 }}>
          <LogoDaEmpresa a={a} tamanho={Math.round(altura * 1.5)} />
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: Math.round(altura * 0.72), lineHeight: 1.05 }}>
            {curto(a.nome, 30)}
          </div>
        </div>
      )}
      {direita}
    </div>
  );
}

/** O miolo de uma vaga, igual no feed e no story; `escala` aumenta tudo no story. */
function Vaga({ v, escala, a }: { v: VagaDoDia; escala: number; a: Assinatura }) {
  const t = (n: number) => Math.round(n * escala);
  const titulo = curto(v.titulo, 70);
  const selos = selosDa(v);
  const beneficios = beneficiosDa(v);
  const { grande, embaixo } = valor(v);
  // na imagem da empresa, o nome dela já está no alto: aqui fica só o cliente da agência
  const daMarca = a.tipo === "empresa";
  const quem = daMarca && v.quem === a.nome ? null : v.quem;
  const agencia = daMarca ? null : v.agencia;
  const conferida = !daMarca && v.verificada && !v.agencia && v.quem !== "Empresa confidencial";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: t(30) }}>
      {selos.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: t(12) }}>
          {selos.map((s, i) => (
            <Etiqueta key={s} texto={s} fonte={t(30)} forte={i === 0} />
          ))}
        </div>
      )}
      <div
        style={{
          display: "flex",
          fontFamily: "Bricolage",
          fontSize: tamanhoDoTitulo(titulo, t(118)),
          lineHeight: 1,
          letterSpacing: -2,
        }}
      >
        {titulo}
      </div>
      {(quem || agencia) && (
        <div style={{ display: "flex", flexDirection: "column", gap: t(6) }}>
          {quem && (
            <div style={{ display: "flex", alignItems: "center", gap: t(12) }}>
              <div style={{ display: "flex", fontSize: t(40), fontWeight: 700 }}>
                {daMarca && quem !== "Empresa confidencial" ? `Para ${curto(quem, 36)}` : curto(quem, 40)}
              </div>
              {conferida && <img src={CONFERIDA} alt="" width={t(38)} height={t(38)} />}
            </div>
          )}
          {agencia && (
            <div style={{ display: "flex", alignItems: "center", gap: t(10) }}>
              <div style={{ display: "flex", fontSize: t(32), color: COR.apagado }}>
                {`Pela agência ${curto(agencia, 30)}`}
              </div>
              {v.verificada && <img src={CONFERIDA} alt="" width={t(30)} height={t(30)} />}
            </div>
          )}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: t(4) }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: t(88), lineHeight: 1.05 }}>{grande}</div>
        {embaixo && <div style={{ display: "flex", fontSize: t(36), color: COR.apagado }}>{embaixo}</div>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: t(14) }}>
        <img src={pino(destaque(a))} alt="" width={t(44)} height={t(44)} />
        <div style={{ display: "flex", fontSize: t(42), fontWeight: 700 }}>{curto(lugar(v), 44)}</div>
      </div>
      {beneficios.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: t(12) }}>
          {beneficios.map((b) => (
            <Etiqueta key={b} texto={b} fonte={t(28)} />
          ))}
        </div>
      )}
    </div>
  );
}

/** O fundo creme; com a cor da marca, uma faixa dela no alto. */
const fundo = (padding: string | number, a: Assinatura) =>
  ({
    ...(a.tipo === "empresa" && corValida(a.cor) ? { borderTop: `18px solid ${a.cor}` } : {}),
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background: COR.fundo,
    padding,
    color: COR.tinta,
    fontFamily: "Figtree",
  }) as const;

function Pilula({ texto, fonte, cor = "branca" }: { texto: string; fonte: number; cor?: "branca" | "ipe" }) {
  return (
    <div
      style={{
        display: "flex",
        flexShrink: 0,
        fontSize: fonte,
        fontWeight: 700,
        letterSpacing: cor === "ipe" ? 1 : 0,
        background: cor === "ipe" ? COR.ipe : COR.cartao,
        border: cor === "ipe" ? "none" : `3px solid ${COR.borda}`,
        borderRadius: 999,
        padding: `${Math.round(fonte * 0.3)}px ${Math.round(fonte * 0.8)}px`,
      }}
    >
      {texto}
    </div>
  );
}

/**
 * A imagem desenhada, pronta para mandar. As do Instagram (`jpg`) saem em JPG, o formato que todo lugar da Meta aceita
 * (sem o sharp no servidor, ficam em PNG); o banner e a matéria do mês, em PNG. O nome do arquivo baixado ganha a
 * extensão do que saiu.
 */
async function imagem(
  jsx: React.ReactElement,
  tamanho: { width: number; height: number },
  arquivo: string | null,
  formato: "jpg" | "png" = "png",
) {
  const png = new Uint8Array(await new ImageResponse(jsx, { ...tamanho, fonts: await lerFontes() }).arrayBuffer());
  const jpg = formato === "jpg" ? await pngParaJpg(png, COR.fundo) : null;
  return new Response(jpg ? new Uint8Array(jpg) : png, {
    headers: {
      "content-type": jpg ? "image/jpeg" : "image/png",
      // desenhada na hora, com as vagas de agora
      "cache-control": "private, no-store",
      ...(arquivo ? { "content-disposition": `attachment; filename="${comExtensao(arquivo, jpg ? "jpg" : "png")}"` } : {}),
    },
  });
}

/** A extensão do arquivo pelo que a imagem é ("jpg" ou "png"), para os nomes do .zip. */
const extensaoDe = (r: Response) => (r.headers.get("content-type") === "image/jpeg" ? "jpg" : "png");

/** A capa do carrossel: "Vagas do dia" (Publike) ou "Estamos contratando" (empresa), quantas e as 4 primeiras. */
export async function capaDoDia(
  vagas: VagaDoDia[],
  dia: string,
  a: Assinatura = DO_PUBLIKE,
  arquivo: string | null = null,
  /** o título, onde e quando (Admin › Vagas do dia; sem ele, "Vagas do dia" em Goiânia e região, hoje) */
  texto?: TextoDaCapa,
  /** o "Arraste para o lado" no pé (opcional: num post de uma imagem só, não faz sentido) */
  arraste = true,
) {
  const titulo = texto?.titulo ?? "Vagas do dia";
  const onde = texto?.lugar ?? "Goiânia e região";
  const mostradas = vagas.slice(0, 4);
  const resto = vagas.length - mostradas.length;
  const publike = a.tipo === "publike";
  const quantas = vagas.length ? plural(vagas.length, publike ? "vaga" : "vaga aberta", publike ? "vagas" : "vagas abertas") : "";
  return imagem(
    <div style={fundo(72, a)}>
      <Topo
        logo={await logoDa(a)}
        a={a}
        altura={publike ? 62 : 56}
        direita={<Pilula texto={publike ? "GRÁTIS PARA SE CANDIDATAR" : "CANDIDATE-SE DE GRAÇA"} fonte={26} cor="ipe" />}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Bricolage",
            fontSize: publike ? tamanhoDoTitulo(titulo, 150) : 128,
            lineHeight: 0.92,
            letterSpacing: -4,
          }}
        >
          {publike ? titulo : "Estamos contratando"}
        </div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 56, color: destaque(a), lineHeight: 1.1 }}>
          {publike ? (quantas ? `${quantas} em ${onde}` : `em ${onde}`) : quantas}
        </div>
        <div style={{ display: "flex", fontSize: 38, color: COR.apagado }}>{maiuscula(texto?.quando ?? dia)}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {mostradas.map((v) => (
          <div
            key={v.id}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              background: COR.cartao,
              border: `3px solid ${COR.borda}`,
              borderRadius: 28,
              padding: "20px 30px",
            }}
          >
            <div style={{ display: "flex", fontSize: 40, fontWeight: 700, lineHeight: 1.15 }}>{curto(v.titulo, 38)}</div>
            <div style={{ display: "flex", fontSize: 31, color: COR.apagado }}>
              {curto(`${valorCurtoDaVaga(v)} · ${lugar(v)}`, 56)}
            </div>
          </div>
        ))}
        {resto > 0 && (
          <div style={{ display: "flex", fontSize: 36, fontWeight: 700, color: destaque(a), paddingLeft: 8 }}>
            {`e mais ${plural(resto, "vaga", "vagas")}`}
          </div>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        {arraste ? (
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: destaque(a) }}>Arraste para o lado</div>
            <img src={paraOLado(destaque(a))} alt="" width={48} height={48} />
          </div>
        ) : (
          <div style={{ display: "flex" }} />
        )}
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 36 }}>{endereco(a)}</div>
      </div>
    </div>,
    FEED,
    arquivo,
    "jpg",
  );
}

/** Uma vaga do carrossel, com "Vaga 3 de 12" (o número da legenda) e o convite embaixo. */
export async function vagaDoDia(
  v: VagaDoDia,
  n: number,
  total: number,
  a: Assinatura = DO_PUBLIKE,
  arquivo: string | null = null,
) {
  return imagem(
    <div style={fundo(72, a)}>
      <Topo logo={await logoDa(a)} a={a} altura={a.tipo === "publike" ? 52 : 44} direita={<Pilula texto={`Vaga ${n} de ${total}`} fonte={30} />} />
      <Vaga v={v} escala={1} a={a} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 24,
          background: COR.cartao,
          border: `3px solid ${COR.borda}`,
          borderRadius: 30,
          padding: "26px 34px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
          <div style={{ display: "flex", fontSize: 38, fontWeight: 700 }}>Quer essa vaga?</div>
          <div style={{ display: "flex", fontSize: 30, color: COR.apagado }}>
            {a.tipo === "publike" ? "Toque no link da bio e curta a vaga. É de graça." : "Toque no link da bio. É de graça."}
          </div>
        </div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: a.tipo === "publike" ? 38 : 30, color: destaque(a) }}>
          {endereco(a)}
        </div>
      </div>
    </div>,
    FEED,
    arquivo,
    "jpg",
  );
}

const PASSOS = [
  { titulo: "Toque no link da bio", texto: "As vagas estão no Publike, perto de você." },
  { titulo: "Entre de graça", texto: "Sem senha e sem taxa nenhuma." },
  { titulo: "Curta a vaga", texto: "A empresa recebe na hora. Se aceitar, vocês conversam." },
];

/** O fechamento do carrossel: como se candidatar, o pedido para mandar a quem procura e o aviso contra golpe. */
export async function fimDoDia(a: Assinatura = DO_PUBLIKE, arquivo: string | null = null) {
  const cheia = corCheia(a);
  return imagem(
    <div style={fundo(72, a)}>
      <Topo logo={await logoDa(a)} a={a} altura={a.tipo === "publike" ? 56 : 44} direita={null} />
      <div style={{ display: "flex", flexDirection: "column", gap: 44 }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 112, lineHeight: 0.95, letterSpacing: -3 }}>
          Como se candidatar
        </div>
        {PASSOS.map((p, i) => (
          <div key={p.titulo} style={{ display: "flex", alignItems: "center", gap: 30 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 92,
                height: 92,
                borderRadius: 999,
                background: cheia,
                color: textoSobre(cheia),
                fontFamily: "Bricolage",
                fontSize: 52,
                flexShrink: 0,
              }}
            >
              {String(i + 1)}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
              <div style={{ display: "flex", fontSize: 48, fontWeight: 700 }}>{p.titulo}</div>
              <div style={{ display: "flex", fontSize: 34, color: COR.apagado }}>
                {i === 2 && a.tipo === "empresa" ? "Recebemos na hora e respondemos por lá." : p.texto}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          background: COR.terraSuave,
          borderRadius: 32,
          padding: "30px 38px",
        }}
      >
        <div style={{ display: "flex", fontSize: 42, fontWeight: 700 }}>Conhece alguém procurando trabalho?</div>
        <div style={{ display: "flex", fontSize: 34 }}>Mande este post. Indicar ajuda muito.</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
        <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: COR.like }}>
          Nunca pague para conseguir trabalho.
        </div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: a.tipo === "publike" ? 40 : 30 }}>
          {endereco(a)}
        </div>
      </div>
    </div>,
    FEED,
    arquivo,
    "jpg",
  );
}

/**
 * O story de uma vaga (1080 × 1920). O Instagram cobre o alto (o nome do perfil) e o pé (a resposta): o conteúdo
 * fica no meio, e embaixo do "Toque no link" sobra o lugar do adesivo de link, que leva à página da vaga.
 */
export async function storyDoDia(v: VagaDoDia, a: Assinatura = DO_PUBLIKE, arquivo: string | null = null) {
  return imagem(
    <div style={fundo("210px 72px 110px", a)}>
      <Topo
        logo={await logoDa(a)}
        a={a}
        altura={a.tipo === "publike" ? 70 : 56}
        direita={<Pilula texto={a.tipo === "publike" ? "VAGA DO DIA" : "VAGA ABERTA"} fonte={32} cor="ipe" />}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          background: COR.cartao,
          border: `4px solid ${COR.borda}`,
          borderRadius: 52,
          padding: "60px 56px",
        }}
      >
        <Vaga v={v} escala={1.08} a={a} />
      </div>
      {await peComLink(a, "Toque no link e candidate-se", 223)}
    </div>,
    STORY,
    arquivo,
    "jpg",
  );
}

/** As cores das iniciais de quem publicou, quando não tem logo (a mesma conta, sempre a mesma cor). */
const CORES_DAS_INICIAIS = [COR.terra, COR.cerrado, "#7c3aed", "#0f766e", "#b45309", "#1d4ed8"];
function corDasIniciais(nome: string) {
  let soma = 0;
  for (const letra of nome) soma = (soma * 31 + (letra.codePointAt(0) ?? 0)) % 9973;
  return CORES_DAS_INICIAIS[soma % CORES_DAS_INICIAIS.length]!;
}

/** A logo de quem publicou (a foto do perfil) ou as iniciais coloridas; pessoa física, redonda e sem nome. */
function LogoDaVaga({ v, tamanho }: { v: VagaDoDia; tamanho: number }) {
  const foto = urlDaFoto(v.foto ?? null);
  const nome = (v.quem ?? v.titulo).replace(/^@/, "");
  const raio = v.quem ? Math.round(tamanho * 0.24) : tamanho;
  if (foto) {
    return (
      <div
        style={{
          display: "flex",
          width: tamanho,
          height: tamanho,
          borderRadius: raio,
          background: "#fff",
          border: `3px solid ${COR.borda}`,
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        <img src={foto} alt="" width={tamanho} height={tamanho} style={{ objectFit: "cover" }} />
      </div>
    );
  }
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: tamanho,
        height: tamanho,
        borderRadius: raio,
        background: corDasIniciais(nome),
        color: "#fff",
        fontFamily: "Bricolage",
        fontSize: Math.round(tamanho * 0.4),
        flexShrink: 0,
      }}
    >
      {iniciais(nome)}
    </div>
  );
}

/** Os giros dos cartões, como a pilha de vagas do alto da inicial do site. */
const GIROS_DO_TRIO = [-2, 1.5, -1];

/**
 * Três vagas num story só (1080 × 1920), como a pilha de vagas do alto da inicial do site: cada uma num cartão
 * levemente girado, com a logo de quem publicou, o título, quem e onde, e o valor. O adesivo de link vai embaixo,
 * com o link de todas as vagas (são três: não há uma página só). `n` e `total`: "1/4" no selo (opcional: com
 * `numero` false, ou com um story só, o selo do período, "HOJE" ou "VAGAS NOVAS").
 */
export async function storyTrioDoDia(
  vagas: VagaDoDia[],
  n: number,
  total: number,
  a: Assinatura = DO_PUBLIKE,
  arquivo: string | null = null,
  texto?: TextoDaCapa,
  numero = true,
) {
  const publike = a.tipo === "publike";
  const titulo = texto?.titulo ?? "Vagas do dia";
  return imagem(
    <div style={fundo("210px 72px 110px", a)}>
      <Topo
        logo={await logoDa(a)}
        a={a}
        altura={publike ? 70 : 56}
        direita={<Pilula texto={numero && total > 1 ? `${n}/${total}` : (texto?.selo ?? "HOJE")} fonte={32} cor="ipe" />}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Bricolage",
            fontSize: tamanhoDoTitulo(publike ? titulo : "Estamos contratando", 112),
            lineHeight: 0.95,
            letterSpacing: -3,
          }}
        >
          {publike ? titulo : "Estamos contratando"}
        </div>
        {publike && (
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 50, color: destaque(a), lineHeight: 1.1 }}>
            em {texto?.lugar ?? "Goiânia e região"}
          </div>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 34, padding: "0 6px" }}>
        {vagas.slice(0, 3).map((v, i) => {
          const quem = publike ? v.quem : null;
          return (
            <div
              key={v.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 30,
                background: COR.cartao,
                border: `3px solid ${COR.borda}`,
                borderRadius: 40,
                padding: "34px 34px",
                boxShadow: "0 18px 40px rgba(31, 26, 20, 0.12)",
                transform: `rotate(${GIROS_DO_TRIO[i]}deg)`,
              }}
            >
              <LogoDaVaga v={v} tamanho={112} />
              <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 50, lineHeight: 1.05 }}>
                  {curto(v.titulo, 40)}
                </div>
                <div style={{ display: "flex", fontSize: 32, color: COR.apagado }}>
                  {curto(quem ? `${quem} · ${lugar(v)}` : lugar(v), 44)}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignSelf: "flex-start",
                    marginTop: 6,
                    background: COR.selo,
                    color: COR.cerrado,
                    borderRadius: 999,
                    padding: "6px 20px",
                    fontSize: 32,
                    fontWeight: 700,
                  }}
                >
                  {curto(valorCurtoDaVaga(v), 30)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {/* no Publike, com o cartão dos contatos, o lugar do adesivo encolhe para três títulos de duas linhas caberem */}
      {await peComLink(a, "Toque no link e veja as vagas", publike ? 120 : 163)}
    </div>,
    STORY,
    arquivo,
    "jpg",
  );
}

/**
 * A capa dos stories (1080 × 1920), antes do primeiro: "Vagas de hoje" (Publike) ou "Estamos contratando" (empresa),
 * quantas e as primeiras, com o "toque para ver" (no story, tocar passa para o próximo). No Publike, com o cartão do
 * WhatsApp e do app em cima do "toque para ver" e, para caber, cinco vagas na lista em vez de seis.
 */
export async function storyCapaDoDia(
  vagas: VagaDoDia[],
  dia: string,
  a: Assinatura = DO_PUBLIKE,
  arquivo: string | null = null,
  /** o título, onde, quando e o selo (Admin › Vagas do dia; sem ele, "Vagas de hoje" em Goiânia e região) */
  texto?: TextoDaCapa,
) {
  const titulo = texto?.titulo ?? "Vagas de hoje";
  const onde = texto?.lugar ?? "Goiânia e região";
  const publike = a.tipo === "publike";
  const mostradas = vagas.slice(0, publike ? 5 : 6);
  const resto = vagas.length - mostradas.length;
  const quantas = vagas.length
    ? plural(vagas.length, publike ? "vaga" : "vaga aberta", publike ? "vagas" : "vagas abertas")
    : "";
  return imagem(
    <div style={fundo("210px 72px 150px", a)}>
      <Topo
        logo={await logoDa(a)}
        a={a}
        altura={publike ? 70 : 56}
        direita={<Pilula texto={publike ? (texto?.selo ?? "HOJE") : "VAGAS ABERTAS"} fonte={32} cor="ipe" />}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Bricolage",
            fontSize: publike ? tamanhoDoTitulo(titulo, 132) : 128,
            lineHeight: 0.95,
            letterSpacing: -4,
          }}
        >
          {publike ? titulo : "Estamos contratando"}
        </div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 60, color: destaque(a), lineHeight: 1.1 }}>
          {publike ? (quantas ? `${quantas} em ${onde}` : `em ${onde}`) : quantas}
        </div>
        <div style={{ display: "flex", fontSize: 40, color: COR.apagado }}>{maiuscula(texto?.quando ?? dia)}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {mostradas.map((v) => (
          <div
            key={v.id}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              background: COR.cartao,
              border: `3px solid ${COR.borda}`,
              borderRadius: 30,
              padding: "22px 32px",
            }}
          >
            <div style={{ display: "flex", fontSize: 44, fontWeight: 700, lineHeight: 1.15 }}>{curto(v.titulo, 34)}</div>
            <div style={{ display: "flex", fontSize: 33, color: COR.apagado }}>
              {curto(`${valorCurtoDaVaga(v)} · ${lugar(v)}`, 50)}
            </div>
          </div>
        ))}
        {resto > 0 && (
          <div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: destaque(a), paddingLeft: 8 }}>
            {`e mais ${plural(resto, "vaga", "vagas")}`}
          </div>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        {await contatosDoPublike(a)}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 48, fontWeight: 700, color: destaque(a) }}>
            Toque para ver cada uma
          </div>
          <img src={paraOLado(destaque(a))} alt="" width={60} height={60} />
        </div>
      </div>
    </div>,
    STORY,
    arquivo,
    "jpg",
  );
}

/**
 * O último story (1080 × 1920): "Mais vagas perto de você" (Publike) ou "Veja todas as nossas vagas" (empresa), os
 * três passos e, embaixo, o lugar do adesivo de link (o link da bio: todas as vagas).
 */
export async function storyFimDoDia(a: Assinatura = DO_PUBLIKE, arquivo: string | null = null) {
  const publike = a.tipo === "publike";
  const cheia = corCheia(a);
  return imagem(
    <div style={fundo("210px 72px 110px", a)}>
      <Topo logo={await logoDa(a)} a={a} altura={publike ? 70 : 56} direita={null} />
      <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 132, lineHeight: 0.95, letterSpacing: -3 }}>
          {publike ? "Mais vagas perto de você" : "Veja todas as nossas vagas"}
        </div>
        {PASSOS.map((p, i) => (
          <div key={p.titulo} style={{ display: "flex", alignItems: "center", gap: 30 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 88,
                height: 88,
                borderRadius: 999,
                background: cheia,
                color: textoSobre(cheia),
                fontFamily: "Bricolage",
                fontSize: 50,
                flexShrink: 0,
              }}
            >
              {String(i + 1)}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
              <div style={{ display: "flex", fontSize: 46, fontWeight: 700 }}>
                {i === 0 ? "Toque no link abaixo" : p.titulo}
              </div>
              <div style={{ display: "flex", fontSize: 34, color: COR.apagado }}>
                {i === 2 && !publike ? "Recebemos na hora e respondemos por lá." : p.texto}
              </div>
            </div>
          </div>
        ))}
        <div style={{ display: "flex", fontSize: 36, fontWeight: 700, color: COR.like }}>
          Nunca pague para conseguir trabalho.
        </div>
      </div>
      {await peComLink(a, publike ? "Toque no link e veja todas" : "Toque no link", 223)}
    </div>,
    STORY,
    arquivo,
    "jpg",
  );
}

/**
 * As medidas do patrocinado em cada formato (FORMATOS_DO_ANUNCIO em src/lib/vagas-do-dia.ts). No 9:16, a margem é a
 * área segura dos Stories e Reels: 14% em cima (270 px), 35% embaixo (672 px) e 6% nos lados, onde a Meta põe o
 * nome do perfil, a legenda e o botão do anúncio.
 */
const MEDIDAS_DO_ANUNCIO = {
  feed: {
    tamanho: FEED,
    margem: "72px",
    logo: 56,
    pilula: 26,
    titulo: 132,
    sub: 54,
    entreCartoes: 24,
    resto: 34,
    rodape: 40,
    escalaVaga: 1,
    cartao: { logo: 104, titulo: 46, maxTitulo: 30, linha: 30, maxLinha: 44, valor: 30, padding: "28px 32px", raio: 36 },
  },
  quadrado: {
    tamanho: { width: 1080, height: 1080 },
    margem: "60px 64px",
    logo: 50,
    pilula: 24,
    titulo: 108,
    sub: 46,
    entreCartoes: 16,
    resto: 30,
    rodape: 36,
    escalaVaga: 0.8,
    cartao: { logo: 84, titulo: 40, maxTitulo: 38, linha: 27, maxLinha: 50, valor: 27, padding: "20px 28px", raio: 30 },
  },
  vertical: {
    tamanho: STORY,
    margem: "270px 72px 672px",
    logo: 62,
    pilula: 28,
    titulo: 120,
    sub: 52,
    entreCartoes: 20,
    resto: 32,
    rodape: 40,
    escalaVaga: 0.92,
    cartao: { logo: 92, titulo: 42, maxTitulo: 34, linha: 28, maxLinha: 44, valor: 28, padding: "24px 30px", raio: 34 },
  },
} as const;

/** Giros bem leves, como a pilha de vagas da inicial do site. */
const GIROS_DO_ANUNCIO = [-1.4, 1.1, -0.7];

type MedidasDoCartao = (typeof MEDIDAS_DO_ANUNCIO)[FormatoDoAnuncio]["cartao"];

/** Uma vaga no anúncio com várias: a logo de quem publicou, a função, quem e onde, e o valor com a faixa. */
function CartaoDoAnuncio({ v, m, giro, publike }: { v: VagaDoDia; m: MedidasDoCartao; giro: number; publike: boolean }) {
  const quem = publike ? v.quem : null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: Math.round(m.logo * 0.28),
        background: COR.cartao,
        border: `3px solid ${COR.borda}`,
        borderRadius: m.raio,
        padding: m.padding,
        boxShadow: "0 14px 32px rgba(31, 26, 20, 0.10)",
        transform: `rotate(${giro}deg)`,
      }}
    >
      <LogoDaVaga v={v} tamanho={m.logo} />
      <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: m.titulo, lineHeight: 1.05 }}>
          {curto(v.titulo, m.maxTitulo)}
        </div>
        <div style={{ display: "flex", fontSize: m.linha, color: COR.apagado }}>
          {curto(quem ? `${quem} · ${lugar(v)}` : lugar(v), m.maxLinha)}
        </div>
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            marginTop: 4,
            background: COR.selo,
            color: COR.cerrado,
            borderRadius: 999,
            padding: `4px ${Math.round(m.valor * 0.6)}px`,
            fontSize: m.valor,
            fontWeight: 700,
          }}
        >
          {curto(valorCurtoDaVaga(v), 30)}
        </div>
      </div>
    </div>
  );
}

/**
 * O pé do anúncio: o convite e o endereço, sem "link da bio" nem seta (quem vê o anúncio toca no botão dele) e sem
 * nada com cara de botão (a Meta recusa botão que não funciona na imagem).
 */
function RodapeDoAnuncio({ a, fonte }: { a: Assinatura; fonte: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
      <div style={{ display: "flex", fontSize: fonte, fontWeight: 700, color: destaque(a) }}>Candidate-se de graça</div>
      <div
        style={{
          display: "flex",
          fontFamily: "Bricolage",
          fontSize: a.tipo === "publike" ? Math.round(fonte * 0.92) : Math.round(fonte * 0.7),
        }}
      >
        {endereco(a)}
      </div>
    </div>
  );
}

/**
 * No 9:16, embaixo da área segura (onde os Reels põem a legenda e os Stories, o botão), só o que pode ficar coberto:
 * o aviso contra golpe, que nos Stories aparece em cima do botão.
 */
function PeDoVertical() {
  return (
    <div
      style={{
        position: "absolute",
        left: 72,
        right: 72,
        top: 1310,
        display: "flex",
        justifyContent: "center",
        fontSize: 32,
        fontWeight: 700,
        color: COR.like,
      }}
    >
      Nunca pague para conseguir trabalho.
    </div>
  );
}

/**
 * O patrocinado com as vagas escolhidas (as 3 primeiras em cartões e "e mais N"), em 4:5, 1:1 ou 9:16: o título, quantas
 * e onde, e o convite. Sem a data: o anúncio fica no ar mais de um dia.
 */
export async function anuncioDoDia(
  vagas: VagaDoDia[],
  formato: FormatoDoAnuncio,
  a: Assinatura = DO_PUBLIKE,
  arquivo: string | null = null,
  /** o título e onde (Admin › Vagas do dia; sem ele, "Vagas do dia" em Goiânia e região) */
  texto?: TextoDaCapa,
) {
  const m = MEDIDAS_DO_ANUNCIO[formato];
  const publike = a.tipo === "publike";
  const titulo = publike ? (texto?.titulo ?? "Vagas do dia") : "Estamos contratando";
  const onde = texto?.lugar ?? "Goiânia e região";
  const mostradas = vagas.slice(0, 3);
  const resto = vagas.length - mostradas.length;
  const quantas = vagas.length ? plural(vagas.length, publike ? "vaga" : "vaga aberta", publike ? "vagas" : "vagas abertas") : "";
  return imagem(
    <div style={{ ...fundo(m.margem, a), position: "relative" }}>
      <Topo
        logo={await logoDa(a)}
        a={a}
        altura={m.logo}
        direita={<Pilula texto={publike ? "GRÁTIS PARA SE CANDIDATAR" : "CANDIDATE-SE DE GRAÇA"} fonte={m.pilula} cor="ipe" />}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Bricolage",
            fontSize: tamanhoDoTitulo(titulo, m.titulo),
            lineHeight: 0.95,
            letterSpacing: -3,
          }}
        >
          {titulo}
        </div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: m.sub, color: destaque(a), lineHeight: 1.1 }}>
          {publike ? (quantas ? `${quantas} em ${onde}` : `em ${onde}`) : quantas}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: m.entreCartoes, padding: "0 4px" }}>
        {mostradas.map((v, i) => (
          <CartaoDoAnuncio key={v.id} v={v} m={m.cartao} giro={GIROS_DO_ANUNCIO[i] ?? 0} publike={publike} />
        ))}
        {/* no 9:16 não cabe sem apertar, e o "6 vagas" de cima já diz que há mais */}
        {resto > 0 && formato !== "vertical" && (
          <div style={{ display: "flex", fontSize: m.resto, fontWeight: 700, color: destaque(a), paddingLeft: 8, marginTop: 4 }}>
            {publike ? `e mais ${plural(resto, "vaga", "vagas")} no Publike` : `e mais ${plural(resto, "vaga", "vagas")}`}
          </div>
        )}
      </div>
      <RodapeDoAnuncio a={a} fonte={m.rodape} />
      {formato === "vertical" && <PeDoVertical />}
    </div>,
    m.tamanho,
    arquivo,
    "jpg",
  );
}

/**
 * O patrocinado de uma vaga, em 4:5, 1:1 ou 9:16: a vaga inteira (os selos, a função, quem, o valor, onde e os
 * benefícios) e o convite. No 9:16, num cartão dentro da área segura.
 */
export async function anuncioDaVaga(
  v: VagaDoDia,
  formato: FormatoDoAnuncio,
  a: Assinatura = DO_PUBLIKE,
  arquivo: string | null = null,
) {
  const m = MEDIDAS_DO_ANUNCIO[formato];
  const miolo = <Vaga v={v} escala={m.escalaVaga} a={a} />;
  return imagem(
    <div style={{ ...fundo(m.margem, a), position: "relative" }}>
      <Topo
        logo={await logoDa(a)}
        a={a}
        altura={m.logo}
        direita={<Pilula texto={a.tipo === "publike" ? "VAGA ABERTA" : "ESTAMOS CONTRATANDO"} fonte={m.pilula} cor="ipe" />}
      />
      {formato === "vertical" ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: COR.cartao,
            border: `4px solid ${COR.borda}`,
            borderRadius: 48,
            padding: "44px 46px",
          }}
        >
          {miolo}
        </div>
      ) : (
        miolo
      )}
      <RodapeDoAnuncio a={a} fonte={m.rodape} />
      {formato === "vertical" && <PeDoVertical />}
    </div>,
    m.tamanho,
    arquivo,
    "jpg",
  );
}

/** O nome do arquivo de cada formato do patrocinado ("patrocinado-01-feed-4x5"), sem a extensão. */
export function arquivoDoAnuncio(formato: FormatoDoAnuncio, prefixo = "patrocinado") {
  const i = FORMATOS_DO_ANUNCIO.findIndex((f) => f.valor === formato);
  return `${prefixo}-${doisDigitos(i + 1)}-${FORMATOS_DO_ANUNCIO[i]!.arquivo}`;
}

/** As três peças do patrocinado (a com as vagas ou a de uma vaga), uma por vez, com o nome de cada uma. */
export async function pecasDoAnuncio(desenhar: (formato: FormatoDoAnuncio) => Promise<Response>, pasta = "") {
  const arquivos: ArquivoDoZip[] = [];
  const nomes = {} as Record<FormatoDoAnuncio, string>;
  for (const f of FORMATOS_DO_ANUNCIO) {
    const r = await desenhar(f.valor);
    const nome = `${doisDigitos(arquivos.length + 1)}-${f.arquivo}.${extensaoDe(r)}`;
    nomes[f.valor] = nome;
    arquivos.push({ nome: `${pasta}${nome}`, dados: new Uint8Array(await r.arrayBuffer()) });
  }
  return { arquivos, nomes };
}

function doisDigitos(n: number) {
  return String(n).padStart(2, "0");
}

/**
 * O "Baixar tudo": o carrossel numerado na ordem de postar (carrossel/01-capa.jpg … o "como se candidatar" por
 * último), os stories (stories/: a capa, um por vaga e o "mais vagas"), no Admin o patrocinado (patrocinado/: os três
 * tamanhos e os textos do anúncio), a legenda e os links dos adesivos, num .zip.
 */
export async function pacoteDoDia(
  vagas: VagaDoDia[],
  dia: string,
  a: Assinatura,
  textos: { legenda: string; bio: string; linkDoStory: (id: string) => string; fimDosStories?: string },
  quando: Date,
  /** o título, onde e quando das capas (Admin › Vagas do dia) */
  capa?: TextoDaCapa,
  /** 3: os stories com três vagas cada (a pilha da inicial), em vez de um por vaga */
  porStory: 1 | 3 = 1,
  /** o "1/4" no selo dos stories de três vagas (opcional) */
  numero = true,
  /** o "Arraste para o lado" na capa do carrossel (opcional) */
  arraste = true,
  /**
   * Admin › Vagas do dia: o patrocinado com as vagas (a pasta patrocinado/, nos três tamanhos) e o texto dos
   * anúncios (`textoDoArquivo`, com os nomes de cada imagem)
   */
  patrocinado?: (nomes: Record<FormatoDoAnuncio, string>) => string,
) {
  const total = vagas.length;
  const arquivos: ArquivoDoZip[] = [];
  // uma imagem por vez: o desenho usa o processador, e em paralelo não fica mais rápido. O nome ganha a extensão do
  // que saiu (JPG; PNG só sem o sharp no servidor)
  const por = async (nome: string, pedido: Promise<Response>) => {
    const r = await pedido;
    arquivos.push({ nome: `${nome}.${extensaoDe(r)}`, dados: new Uint8Array(await r.arrayBuffer()) });
  };
  await por("carrossel/01-capa", capaDoDia(vagas, dia, a, null, capa, arraste));
  for (const [i, v] of vagas.entries()) {
    await por(`carrossel/${doisDigitos(i + 2)}-${nomeDeArquivo(v.titulo)}`, vagaDoDia(v, i + 1, total, a));
  }
  await por(`carrossel/${doisDigitos(total + 2)}-como-se-candidatar`, fimDoDia(a));
  // os stories: a capa (00), um por vaga e o fim, com o link da bio
  await por("stories/00-capa", storyCapaDoDia(vagas, dia, a, null, capa));
  const trios = porStory === 3 ? emTrios(vagas) : [];
  if (trios.length) {
    for (const [i, trio] of trios.entries()) {
      await por(`stories/${doisDigitos(i + 1)}-tres-vagas`, storyTrioDoDia(trio, i + 1, trios.length, a, null, capa, numero));
    }
  } else {
    for (const [i, v] of vagas.entries()) {
      await por(`stories/${doisDigitos(i + 1)}-${nomeDeArquivo(v.titulo)}`, storyDoDia(v, a));
    }
  }
  const ultimo = trios.length ? trios.length + 1 : total + 1;
  await por(`stories/${doisDigitos(ultimo)}-mais-vagas`, storyFimDoDia(a));
  const texto = new TextEncoder();
  if (patrocinado) {
    const pecas = await pecasDoAnuncio((f) => anuncioDoDia(vagas, f, a, null, capa), "patrocinado/");
    arquivos.push(...pecas.arquivos);
    arquivos.push({ nome: "patrocinado/textos-do-anuncio.txt", dados: texto.encode(patrocinado(pecas.nomes)) });
  }
  arquivos.push({ nome: "legenda.txt", dados: texto.encode(`${textos.legenda}\n`) });
  arquivos.push({
    nome: "links-dos-stories.txt",
    dados: texto.encode(
      trios.length
        ? textoDosLinksDosTrios(trios, textos.fimDosStories ?? textos.bio, textos.bio)
        : textoDosLinks(vagas, textos.linkDoStory, textos.bio, textos.fimDosStories),
    ),
  });
  return montarZip(arquivos, quando);
}

const BANNER = { width: 1600, height: 900 };

/** As medidas dos cartões do banner, por quantas vagas vão nele (a imagem toda, 1320 px de largura útil). */
const MEDIDAS_DO_BANNER = {
  1: { largura: 1320, logo: 140, titulo: 112, maxTitulo: 52, linha: 50, maxLinha: 48, valor: 64, padding: "56px 64px" },
  2: { largura: 640, logo: 120, titulo: 84, maxTitulo: 40, linha: 42, maxLinha: 24, valor: 54, padding: "48px 48px" },
  3: { largura: 414, logo: 100, titulo: 66, maxTitulo: 32, linha: 36, maxLinha: 18, valor: 46, padding: "40px 36px" },
} as const;

/** Giros bem leves: o cartão alto, girado demais, sai da imagem. */
const GIROS_DO_BANNER = [-1.2, 0.9, -0.7];

/**
 * A imagem de um banner com 1, 2 ou 3 vagas (claude/plano-banner-com-vagas.md), em 1600 × 900: só os cartões, da
 * altura da imagem e com letras grandes (no cartão do site ela fica com uns 300 px de largura). Sem a faixa do alto
 * (o banner já diz "Do Publike") e com 140 px de folga nos lados, que o cartão do site corta para caber.
 */
export async function bannerDeVagas(vagas: VagaDoDia[], arquivo: string | null = null) {
  const lista = vagas.slice(0, 3);
  const quantas = Math.max(1, lista.length) as 1 | 2 | 3;
  const m = MEDIDAS_DO_BANNER[quantas];
  return imagem(
    <div
      style={{
        display: "flex",
        alignItems: "stretch",
        justifyContent: "center",
        gap: 40,
        width: "100%",
        height: "100%",
        padding: "64px 140px",
        background: COR.fundo,
        color: COR.tinta,
        fontFamily: "Figtree",
      }}
    >
      {lista.map((v, i) => {
        const { grande } = valor(v);
        return (
          <div
            key={v.id}
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: m.largura,
              background: COR.cartao,
              border: `3px solid ${COR.borda}`,
              borderRadius: 44,
              padding: m.padding,
              boxShadow: "0 18px 40px rgba(31, 26, 20, 0.12)",
              transform: `rotate(${GIROS_DO_BANNER[i]}deg)`,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
                <LogoDaVaga v={v} tamanho={m.logo} />
                {v.quem && (
                  <div style={{ display: "flex", fontSize: m.linha, fontWeight: 700, color: COR.apagado, lineHeight: 1.15 }}>
                    {curto(v.quem, quantas === 1 ? 40 : 28)}
                  </div>
                )}
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Bricolage",
                  fontSize: quantas === 1 ? tamanhoDoTitulo(v.titulo, m.titulo) : m.titulo,
                  lineHeight: 1.02,
                  letterSpacing: -2,
                }}
              >
                {curto(v.titulo, m.maxTitulo)}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 18 }}>
              <div style={{ display: "flex", fontSize: m.linha, color: COR.apagado, lineHeight: 1.15 }}>
                {curto(quantas === 1 ? lugar(v) : nomeDoBairro(v.bairro || v.cidade), quantas === 1 ? m.maxLinha : m.maxLinha + 4)}
              </div>
              <div
                style={{
                  display: "flex",
                  background: COR.selo,
                  color: COR.cerrado,
                  borderRadius: 999,
                  padding: `8px ${Math.round(m.valor * 0.55)}px`,
                  fontSize: m.valor,
                  fontWeight: 700,
                }}
              >
                {curto(grande, 22)}
              </div>
            </div>
          </div>
        );
      })}
    </div>,
    BANNER,
    arquivo,
  );
}

/**
 * O story da matéria do mês (claude/plano-base-de-empresas-da-receita.md, parte 6): "Abriram em <cidade> em <mês>",
 * o total, os bairros e os ramos que mais abriram, e o convite para a Rota do currículo. Nunca diz que há vaga.
 */
export async function storyAbriramNoMes(
  d: { cidade: string; mes: string; empresas: number; bairros: string[]; ramos: string[] },
  arquivo: string | null = null,
) {
  const a = DO_PUBLIKE;
  const lista = (titulo: string, itens: string[]) =>
    itens.length ? (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", fontSize: 34, color: COR.apagado }}>{titulo}</div>
        {itens.slice(0, 4).map((t) => (
          <div key={t} style={{ display: "flex", fontSize: 42, fontWeight: 700 }}>
            {curto(t, 34)}
          </div>
        ))}
      </div>
    ) : null;
  return imagem(
    <div style={fundo("210px 72px 150px", a)}>
      <Topo logo={await logoDa(a)} a={a} altura={70} direita={<Pilula texto={d.mes.toUpperCase()} fonte={32} cor="ipe" />} />
      <div style={{ display: "flex", flexDirection: "column", gap: 44 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 220, lineHeight: 0.9, color: COR.terra }}>
            {d.empresas.toLocaleString("pt-BR")}
          </div>
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 76, lineHeight: 1, letterSpacing: -2 }}>
            {`negócios abriram em ${d.cidade}`}
          </div>
        </div>
        {lista("Os bairros com mais aberturas", d.bairros)}
        {lista("Os ramos que mais abriram", d.ramos)}
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>
          Lugar novo costuma contratar. Leve o seu currículo.
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, minHeight: 300 }}>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 700, color: destaque(a) }}>
          Veja quem contrata perto no Publike
        </div>
        <img src={paraBaixo(destaque(a))} alt="" width={64} height={64} />
      </div>
    </div>,
    STORY,
    arquivo,
  );
}
