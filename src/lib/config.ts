// Configuração lida das variáveis de ambiente (.env.local).
// Sem as chaves do Supabase o site roda em "modo demonstração".

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_CHAVE =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const MODO_DEMO = !(SUPABASE_URL && SUPABASE_CHAVE);

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export const MAPA_ESTILO =
  process.env.NEXT_PUBLIC_MAPA_ESTILO || "https://tiles.openfreemap.org/styles/positron";

export const CONTATO_EMAIL = process.env.NEXT_PUBLIC_CONTATO_EMAIL || "";

/** As páginas do Publike nas redes: no rodapé (siga o Publike) e para o Google (sameAs da organização). */
export const REDES_DO_PUBLIKE = {
  instagram: "https://www.instagram.com/publike.br",
  facebook: "https://www.facebook.com/profile.php?id=61595104667647",
} as const;

/**
 * O canal de vagas do Publike no WhatsApp (14/12/2026; Marcelo, sobre as comunidades por profissão do Apna: "A ideia
 * de comunidades eu curti"). É de mão única e fica fora do número do atendimento: não paga por mensagem nem mexe na
 * nota do número na Meta. O post de cada dia sai de Admin › Vagas do dia › Canal do WhatsApp. Sem ele (null), o fim
 * das primeiras vagas do atendimento convida para o Instagram, e o rodapé não mostra o canal.
 */
export const CANAL_DE_VAGAS_NO_WHATSAPP: string | null = null;

/** Formas de entrar. E-mail sempre funciona; as outras precisam ser ativadas no Supabase (veja o README). */
export const LOGIN_GOOGLE = process.env.NEXT_PUBLIC_LOGIN_GOOGLE === "true";
export const LOGIN_FACEBOOK = process.env.NEXT_PUBLIC_LOGIN_FACEBOOK === "true";
export const LOGIN_LINKEDIN = process.env.NEXT_PUBLIC_LOGIN_LINKEDIN === "true";
export const LOGIN_CELULAR = process.env.NEXT_PUBLIC_LOGIN_CELULAR === "true";
/**
 * ID do cliente OAuth do Google (é público). Com ele, o login do Google usa o
 * botão oficial no próprio site, e a janela do Google mostra o Publike em vez
 * do endereço do Supabase. Sem ele, o botão leva para a página do Google.
 */
export const GOOGLE_CLIENT_ID = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "").trim();

// Chave pública do Cloudflare Turnstile (verificação contra robôs no pedido do
// link de acesso e do código por SMS). Vazia: o formulário funciona sem ela.
// A chave secreta fica só no Supabase (Authentication > Attack Protection).
export const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();

/** Praça Cívica, centro de Goiânia: ponto de partida das buscas. */
export const CENTRO_GOIANIA = { lat: -16.6806, lng: -49.2563 } as const;
export const CENTRO_ANAPOLIS = { lat: -16.3286, lng: -48.9534 } as const;

/**
 * Caixa do Publike (a mesma regra do banco). Era de -17,5 a -15,9; em 18/12/2026, cresceu ao norte e ao sul para
 * Pirenópolis e Pontalina (migração 20280201120000).
 */
export const REGIAO = { latMin: -17.6, latMax: -15.7, lngMin: -50.3, lngMax: -48.4 } as const;

/**
 * Caixa de Anápolis e região (Abadiânia, Campo Limpo, Ouro Verde, Petrolina, Damolândia e, desde 18/12/2026, as
 * cidades ao norte até 100 km de Goiânia, mais perto de Anápolis: de Corumbá a Itaguari, e Pirenópolis). Fica dentro
 * da caixa do banco (a de cima).
 */
export const REGIAO_ANAPOLIS = { latMin: -16.5, latMax: -15.7, lngMin: -49.65, lngMax: -48.55 } as const;

export const MENSAGEM_DEMO =
  "Este é o modo demonstração: nada é salvo. Para publicar de verdade, conecte o Supabase (veja o README).";

/** Cookies da sessão do Supabase: no site publicado, só por HTTPS ("Secure"). */
export const COOKIES_DA_SESSAO = { secure: process.env.NODE_ENV === "production" };
