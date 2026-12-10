// Os atributos que marcam um link de contato com um candidato (o WhatsApp, o telefone, o e-mail): o ouvinte do
// painel (src/components/contar-contato.tsx) avisa o servidor quando a empresa toca nele, para Admin › Retorno.
export function marcaDeContato(anuncioId: string, perfilId: string, canal: "whatsapp" | "telefone" | "email") {
  return { "data-contato": `${anuncioId}:${perfilId}`, "data-canal": canal };
}

/**
 * No navegador: avisa o servidor do toque no contato de um candidato (/api/contato-candidato), como o ouvinte faz com os
 * links marcados. Para quando o próprio site abre o WhatsApp (o "Chamar no WhatsApp" do painel simples). O
 * sendBeacon chega mesmo indo para outro app.
 */
export function avisarContato(anuncio: string, perfil: string, canal: string) {
  const corpo = new Blob([JSON.stringify({ anuncio, perfil, canal })], { type: "application/json" });
  try {
    if (!navigator.sendBeacon?.("/api/contato-candidato", corpo)) throw new Error("sem beacon");
  } catch {
    fetch("/api/contato-candidato", { method: "POST", body: corpo, keepalive: true }).catch(() => {});
  }
}

/**
 * No navegador: o mesmo aviso, esperando o servidor anotar (o "Chamar no WhatsApp" do painel simples atualiza a lista
 * depois: quem esperava o retorno sai de "esperam você"). Não falha: sem rede, só não anota.
 */
export async function registrarContato(anuncio: string, perfil: string, canal: string) {
  try {
    await fetch("/api/contato-candidato", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ anuncio, perfil, canal }),
      keepalive: true,
    });
  } catch {}
}
