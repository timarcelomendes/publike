import "server-only";

// As imagens do Instagram saem em JPG (09/12/2026, claude/resultado-vagas-do-dia-patrocinado.md): é o formato que
// todo lugar da Meta aceita (o app, o Meta Business Suite, o Gerenciador de Anúncios e a API de publicação, que só
// aceita JPEG). O desenho (ImageResponse) sai em PNG com transparência; aqui vira JPG sem transparência, no sRGB, com a
// cor cheia (4:4:4, sem borrar o texto colorido) e em linha (baseline, que qualquer leitor abre).

/** A qualidade do JPG: o texto fica nítido e o arquivo, leve (perto de 200 KB). */
const QUALIDADE = 92;

/** O PNG em JPG, com o fundo dado no lugar da transparência. null: sem o sharp neste servidor (fica o PNG). */
export async function pngParaJpg(png: Uint8Array, fundo: string): Promise<Buffer | null> {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(png)
      .flatten({ background: fundo })
      .toColourspace("srgb")
      .jpeg({ quality: QUALIDADE, chromaSubsampling: "4:4:4", progressive: false, optimiseCoding: true })
      .toBuffer();
  } catch (e) {
    console.error(`Publike: não deu para passar a imagem para JPG (${e instanceof Error ? e.message : String(e)}).`);
    return null;
  }
}

/** "01-capa.png" com a extensão do formato que saiu ("01-capa.jpg"). */
export function comExtensao(arquivo: string, extensao: "jpg" | "png") {
  return `${arquivo.replace(/\.(png|jpe?g)$/i, "")}.${extensao}`;
}
