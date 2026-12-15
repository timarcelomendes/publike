import { PAGINA_DO_APP } from "@/lib/android";

// Os comunicados que o admin manda no sino (Admin › Comunicados): o público, o texto e o link do site.

export const PUBLICOS_COMUNICADO = [
  { id: "todos", nome: "Todas as contas" },
  { id: "pessoas", nome: "Pessoas (procuram trabalho ou serviço)" },
  { id: "pessoas_sem_curriculo", nome: "Pessoas sem currículo no Publike" },
  { id: "empresas", nome: "Empresas e comércios" },
  { id: "agencias", nome: "Agências" },
  { id: "android", nome: "Quem usa Android no navegador (fora do app)" },
  { id: "iphone", nome: "Quem usa iPhone" },
  { id: "computador", nome: "Quem usa computador" },
] as const;
export type PublicoComunicado = (typeof PUBLICOS_COMUNICADO)[number]["id"];

export function nomeDoPublico(id: string) {
  return PUBLICOS_COMUNICADO.find((p) => p.id === id)?.nome ?? id;
}

/** Comunicados prontos, para abrir o formulário preenchido (?modelo=). */
export const MODELOS_COMUNICADO: Record<
  string,
  { publico: PublicoComunicado; texto: string; link: string; nome?: string }
> = {
  // 06/11/2026 (claude/plano-rodape-e-comunicados-organicos.md): os com nome aparecem em "Começar de um pronto"
  indique_curriculo_simples: {
    nome: "Indique o currículo simples",
    publico: "pessoas",
    texto:
      "Conhece alguém procurando emprego? Mande o currículo simples grátis do Publike: preenche e baixa em PDF, sem cadastro.",
    link: "/curriculo-simples",
  },
  monte_seu_curriculo: {
    nome: "Monte seu currículo",
    publico: "pessoas_sem_curriculo",
    texto:
      "As empresas de Goiânia procuram pelo currículo no Publike. Monte o seu em 5 minutos: fica salvo e você se candidata com um toque.",
    link: "/perfil/curriculo",
  },
  // 15/12/2026: o app chegou ao Google Play. O /app leva à página dele na Play (next.config.ts).
  app_na_play: {
    nome: "O app está no Google Play",
    publico: "android",
    texto: "O app do Publike chegou ao Google Play! Instale grátis e abra as vagas direto da tela inicial.",
    link: PAGINA_DO_APP,
  },
};
