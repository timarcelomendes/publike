import "server-only";
import { ImageResponse } from "next/og";
import { linhasDoCartaz, notaComVirgula } from "@/lib/desafio";
import { qrDataUrl } from "@/lib/qr";
import { lerFontes } from "./kit-imagens";

/* eslint-disable @next/next/no-img-element -- o ImageResponse (Satori) só desenha <img> */

// As imagens do Desafio Publike, fase 2 (claude/plano-desafio-resolve-ai.md, "Conexão e tendência"): o cartão para o status
// do WhatsApp (1080×1920), de quem ganhou a dourada ou tirou 7 ou mais, e o post #QuemVocêContrataria (1080×1350) que
// a equipe monta no Admin com duas respostas de quem deixou usar. Versão clara: o creme do site, o amarelo do ipê no
// cartaz e o dourado só na figurinha. Sem o nome de ninguém.

const COR = {
  fundo: "#fbf7ef",
  cartao: "#ffffff",
  borda: "#ece3d4",
  tinta: "#1f1a14",
  apagado: "#5c5246",
  ipe: "#f5b301",
  terra: "#a2441f",
  verde: "#1f6f4a",
};
const OURO = "linear-gradient(140deg, #f8d56b, #e0a100 55%, #f6cd52)";

// a estrela da dourada, desenhada (as letras do site não têm o "★")
const ESTRELA = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#3a2a00"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.1l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8z"/></svg>',
).toString("base64")}`;

// numa linha só: a quebra de linha da resposta (\r\n de quem digitou no computador) embaralhava as palavras na imagem
// (11/12/2026, a resposta A do "Troco errado")
const curto = (t: string, max: number) => {
  const limpo = t.replace(/\s+/g, " ").trim();
  return limpo.length > max ? `${limpo.slice(0, max - 1).trimEnd()}…` : limpo;
};

function Marca({ tamanho }: { tamanho: number }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
      <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: tamanho, color: COR.tinta }}>publike</div>
      <div style={{ display: "flex", fontSize: Math.round(tamanho * 0.55), fontWeight: 700, color: COR.terra }}>
        Desafio
      </div>
    </div>
  );
}

function Cartaz({ cartaz, fonte, largura }: { cartaz: string; fonte: number; largura: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: largura,
        background: COR.ipe,
        borderRadius: 28,
        padding: `${Math.round(fonte * 0.5)}px ${Math.round(fonte * 0.6)}px`,
        transform: "rotate(-2deg)",
        boxShadow: "0 8px 30px rgba(31,26,20,.12)",
      }}
    >
      {linhasDoCartaz(cartaz).map((l, i) => (
        <div
          key={i}
          style={{ display: "flex", fontFamily: "Bricolage", fontSize: fonte, lineHeight: 0.95, color: COR.tinta }}
        >
          {l.toUpperCase()}
        </div>
      ))}
    </div>
  );
}

function Convite({ link, texto }: { link: string; texto: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 36,
        background: COR.cartao,
        border: `3px solid ${COR.borda}`,
        borderRadius: 30,
        padding: 30,
      }}
    >
      <img src={qrDataUrl(link, { margem: 1 })} alt="" width={210} height={210} />
      <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 700, color: COR.tinta, lineHeight: 1.2 }}>{texto}</div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 46, color: COR.terra }}>publike.org/desafio</div>
      </div>
    </div>
  );
}

async function responder(jsx: React.ReactElement, size: { width: number; height: number }, arquivo: string) {
  return new ImageResponse(jsx, {
    ...size,
    fonts: await lerFontes(),
    headers: {
      "cache-control": "private, no-store",
      "content-disposition": `inline; filename="${arquivo}"`,
    },
  });
}

export type DadosDoStatus = {
  /** ganhou a dourada ou só a nota (7 ou mais) */
  dourada: boolean;
  nota: number;
  /** "atendimento e caixa" */
  funcao: string;
  numero: number;
  titulo: string;
  cartaz: string;
  cidade: string | null;
  link: string;
};

/** O cartão para o status do WhatsApp (1080×1920). */
export async function imagemDoStatus(d: DadosDoStatus) {
  const frase = d.dourada
    ? `Fiquei entre os melhores de ${d.funcao} ${d.cidade ? `em ${d.cidade}` : "no Publike"} nesta semana`
    : `Tirei ${notaComVirgula(d.nota)} no desafio de ${d.funcao} desta semana`;
  return responder(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: COR.fundo,
        padding: 80,
        color: COR.tinta,
        fontFamily: "Figtree",
      }}
    >
      <Marca tamanho={64} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 56 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 420,
            height: 560,
            borderRadius: 36,
            padding: 34,
            background: d.dourada ? OURO : COR.cartao,
            color: d.dourada ? "#3a2a00" : COR.tinta,
            border: d.dourada ? "none" : `3px solid ${COR.borda}`,
            transform: "rotate(-4deg)",
            boxShadow: "0 18px 50px rgba(31,26,20,.18)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 36, fontWeight: 700 }}>
            <div style={{ display: "flex" }}>{String(d.numero).padStart(2, "0")}</div>
            {d.dourada ? <img src={ESTRELA} alt="" width={44} height={44} /> : <div style={{ display: "flex" }} />}
          </div>
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 64, lineHeight: 1.02 }}>
            {curto(d.titulo, 28)}
          </div>
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 96, lineHeight: 1 }}>
            {notaComVirgula(d.nota)}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Bricolage",
            fontSize: frase.length > 60 ? 74 : 84,
            lineHeight: 1.05,
            textAlign: "center",
            justifyContent: "center",
            maxWidth: 920,
          }}
        >
          {frase}
        </div>
        {d.dourada && (
          <div
            style={{
              display: "flex",
              background: OURO,
              color: "#3a2a00",
              borderRadius: 999,
              padding: "14px 34px",
              fontSize: 38,
              fontWeight: 700,
              alignItems: "center",
              gap: 12,
            }}
          >
            <img src={ESTRELA} alt="" width={36} height={36} />
            {`Destaque em ${d.funcao}`}
          </div>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 34 }}>
          <Cartaz cartaz={d.cartaz} fonte={46} largura={400} />
          <div style={{ display: "flex", flex: 1, fontSize: 40, color: COR.apagado, lineHeight: 1.25 }}>
            Uma situação de trabalho por semana. Escolha as cartas e veja se acertou.
          </div>
        </div>
        <Convite link={d.link} texto="Topa resolver também?" />
      </div>
    </div>,
    { width: 1080, height: 1920 },
    "desafio-publike-status.png",
  );
}

export type DadosDoPost = {
  cartaz: string;
  funcao: string;
  situacao: string;
  a: { texto: string; falada: boolean };
  b: { texto: string; falada: boolean };
  link: string;
};

function Resposta({ letra, r }: { letra: string; r: { texto: string; falada: boolean } }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        flex: 1,
        background: COR.cartao,
        border: `3px solid ${COR.borda}`,
        borderRadius: 30,
        padding: 30,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 64,
            height: 64,
            borderRadius: 999,
            background: COR.ipe,
            fontFamily: "Bricolage",
            fontSize: 36,
          }}
        >
          {letra}
        </div>
        {r.falada && <div style={{ display: "flex", fontSize: 26, color: COR.apagado }}>resposta falada</div>}
      </div>
      <div style={{ display: "flex", fontSize: 31, lineHeight: 1.3, color: COR.tinta }}>{`“${curto(r.texto, 300)}”`}</div>
    </div>
  );
}

/** O post #QuemVocêContrataria (1080×1350): a situação e duas respostas reais, sem nome. */
export async function imagemDoPost(d: DadosDoPost) {
  return responder(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 34,
        background: COR.fundo,
        padding: 64,
        color: COR.tinta,
        fontFamily: "Figtree",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 58, color: COR.terra }}>
          #QuemVocêContrataria
        </div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 44 }}>publike</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
        <Cartaz cartaz={d.cartaz} fonte={44} largura={360} />
        <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: COR.terra }}>{d.funcao.toUpperCase()}</div>
          <div style={{ display: "flex", fontSize: 30, lineHeight: 1.3 }}>{curto(d.situacao, 220)}</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 24, flex: 1 }}>
        <Resposta letra="A" r={d.a} />
        <Resposta letra="B" r={d.b} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>Comente A ou B. E você, o que faria?</div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 36, color: COR.terra }}>publike.org/desafio</div>
      </div>
    </div>,
    { width: 1080, height: 1350 },
    "quem-voce-contrataria.png",
  );
}
