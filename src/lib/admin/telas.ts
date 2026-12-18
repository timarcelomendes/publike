import {
  BriefcaseBusiness,
  Mail,
  Megaphone,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

// As telas do Admin num lugar só (o menu, a lista "Quem vê cada tela" e a equipe no site no ar).

export type Secao = { href: string; nome: string };

/**
 * As seções do admin, em grupos (claude/plano-avisos-de-liberacao-e-menu-admin.md, parte 2): o menu da coluna da
 * esquerda no computador e o "Seções" no celular. Os endereços são os de sempre.
 */
export const GRUPOS_ADMIN: {
  nome: string | null;
  icone?: LucideIcon;
  secoes: Secao[];
}[] = [
  { nome: null, secoes: [{ href: "/admin", nome: "Painel" }] },
  {
    nome: "Contas",
    icone: Users,
    secoes: [
      { href: "/admin/usuarios", nome: "Usuários" },
      { href: "/admin/empresas", nome: "Empresas" },
      // o selo de verificado com base: os pedidos, quem não responde os candidatos e os selos sem base
      // (migração 20271123120000)
      { href: "/admin/selos", nome: "Selos" },
      { href: "/admin/convites", nome: "Convites" },
      // quem publicou vaga e parou: chamar pelo WhatsApp de quem olha (migração 20280120120000)
      { href: "/admin/ainda-contratando", nome: "Ainda contratando?" },
      // o telefone e o e-mail de quem tem vaga, pelo nome na Base da Receita (migração 20280121120000)
      { href: "/admin/achar-empresa", nome: "Achar a empresa" },
      { href: "/admin/receita", nome: "Base da Receita" },
      { href: "/admin/moderadores", nome: "Moderadores" },
    ],
  },
  {
    nome: "Vagas e candidatos",
    icone: BriefcaseBusiness,
    secoes: [
      { href: "/admin/anuncios", nome: "Anúncios" },
      // a vaga vista numa página conhecida do Instagram, pela conta oficial (migração 20280130120000)
      { href: "/admin/vagas-vistas", nome: "Vagas vistas" },
      { href: "/admin/curtidas", nome: "Curtidas" },
      { href: "/admin/matches", nome: "Matches" },
      { href: "/admin/esperando", nome: "Esperando" },
      { href: "/admin/entrevistas", nome: "Entrevistas" },
      { href: "/admin/vagas-paradas", nome: "Vagas paradas" },
      { href: "/admin/procuradas", nome: "Procuradas sem vaga" },
      { href: "/admin/qualificados", nome: "Qualificados" },
      { href: "/admin/desafio", nome: "Desafio Publike" },
      { href: "/admin/comunidade", nome: "Comunidade" },
      { href: "/admin/triagem", nome: "Triagem com IA" },
      { href: "/admin/aderencia", nome: "Nota de aderência" },
      { href: "/admin/retorno", nome: "Retorno" },
      { href: "/admin/salarios", nome: "Salários" },
    ],
  },
  {
    nome: "Moderação",
    icone: ShieldCheck,
    secoes: [
      { href: "/admin/denuncias", nome: "Denúncias" },
      { href: "/admin/testes", nome: "Testes" },
      { href: "/admin/falhas", nome: "Falhas" },
      { href: "/admin/sugestoes", nome: "Sugestões" },
      // o CPF de quem publica sem CNPJ e os registros de acesso (migrações 20271028120000 e 20271029120000)
      { href: "/admin/cpf", nome: "CPF e acessos" },
    ],
  },
  {
    nome: "Comunicação",
    icone: Mail,
    secoes: [
      { href: "/admin/emails", nome: "E-mails" },
      { href: "/admin/comunicados", nome: "Comunicados" },
      { href: "/admin/novidades", nome: "Novidades" },
      { href: "/admin/noticias", nome: "Notícias" },
      { href: "/admin/conteudos", nome: "Conteúdos" },
      { href: "/admin/whatsapp", nome: "WhatsApp" },
      { href: "/admin/publicar-pelo-whatsapp", nome: "Publicar pelo WhatsApp" },
      { href: "/admin/email-empresas", nome: "E-mail às empresas" },
    ],
  },
  {
    nome: "Divulgação",
    icone: Megaphone,
    secoes: [
      { href: "/admin/vagas-do-dia", nome: "Vagas do dia" },
      { href: "/admin/campanhas", nome: "Campanhas" },
      { href: "/admin/banners", nome: "Banners" },
      { href: "/admin/impulsos", nome: "Impulsos" },
    ],
  },
  {
    nome: "Dinheiro",
    icone: Wallet,
    secoes: [
      { href: "/admin/pagamentos", nome: "Pagamentos" },
      { href: "/admin/recursos-pagos", nome: "Recursos pagos" },
    ],
  },
  {
    nome: "Sistema",
    icone: Settings,
    secoes: [
      { href: "/admin/ia", nome: "IA" },
      { href: "/admin/chaves", nome: "Chaves" },
      { href: "/admin/telas", nome: "Quem vê cada tela" },
      { href: "/admin/velocidade", nome: "Velocidade" },
      { href: "/admin/documentacao", nome: "Documentação técnica" },
    ],
  },
];

/**
 * As telas que já abrem no site no ar (o código delas não usa a chave secreta), na ordem das abas da equipe, e quem
 * precisa ser para abrir: moderador (as funções do banco conferem), equipe publike.org, ou um dos dois. A marca
 * "Somente publike.org" (Admin › Quem vê cada tela) decide, além disso, se o moderador vê. As outras telas seguem só no
 * computador do dono, até o código delas ficar pronto para o site.
 */
export const TELAS_DO_SITE: {
  href: string;
  nome: string;
  precisa: "moderador" | "equipe" | "qualquer";
}[] = [
  { href: "/admin/numeros", nome: "Números", precisa: "qualquer" },
  { href: "/admin/denuncias", nome: "Denúncias", precisa: "moderador" },
  { href: "/admin/anuncios", nome: "Anúncios", precisa: "moderador" },
  // os stories e o carrossel do dia, também pelo celular (só vagas no ar, que já são públicas)
  { href: "/admin/vagas-do-dia", nome: "Vagas do dia", precisa: "moderador" },
  // as curtidas também no site no ar (a função moderacao_curtidas, só para moderador)
  { href: "/admin/curtidas", nome: "Curtidas", precisa: "moderador" },
  { href: "/admin/telas", nome: "Quem vê cada tela", precisa: "equipe" },
  // o impulso da vaga, também pelo site (migração 20270425120000; só a equipe publike.org)
  { href: "/admin/impulsos", nome: "Impulsos", precisa: "equipe" },
  // o retorno aos candidatos e "A empresa respondeu o candidato?" (migração 20270531120000; só a equipe publike.org)
  { href: "/admin/retorno", nome: "Retorno", precisa: "equipe" },
  // as empresas com gente esperando e a mensagem pronta (migração 20270915130000; só a equipe publike.org)
  { href: "/admin/esperando", nome: "Esperando", precisa: "equipe" },
  // quem publicou vaga e parou, com a mensagem pronta (migração 20280120120000; só a equipe publike.org)
  { href: "/admin/ainda-contratando", nome: "Ainda contratando?", precisa: "equipe" },
  // o telefone e o e-mail de quem tem vaga, pela Base da Receita (migração 20280121120000; só a equipe publike.org)
  { href: "/admin/achar-empresa", nome: "Achar a empresa", precisa: "equipe" },
  // a entrevista marcada pelo WhatsApp: a agenda da vaga (migração 20271013120000; só a equipe publike.org)
  { href: "/admin/entrevistas", nome: "Entrevistas", precisa: "equipe" },
  // a base de empresas da Receita (migração 20270602120000; só a equipe publike.org)
  { href: "/admin/receita", nome: "Base da Receita", precisa: "equipe" },
  // o WhatsApp oficial (migração 20270619120000; só a equipe publike.org)
  { href: "/admin/whatsapp", nome: "WhatsApp", precisa: "equipe" },
  // a vaga mandada pelo WhatsApp: os números e os ajustes (migração 20270806120000; só a equipe publike.org)
  {
    href: "/admin/publicar-pelo-whatsapp",
    nome: "Publicar pelo WhatsApp",
    precisa: "equipe",
  },
  // o e-mail às empresas (migração 20270722120000; só a equipe publike.org)
  {
    href: "/admin/email-empresas",
    nome: "E-mail às empresas",
    precisa: "equipe",
  },
  // a velocidade de verdade de quem abre o site (migração 20270709120000; só a equipe publike.org)
  { href: "/admin/velocidade", nome: "Velocidade", precisa: "equipe" },
  // quem usa os recursos pagos e a promoção de lançamento (migração 20270918120000; só a equipe publike.org)
  { href: "/admin/recursos-pagos", nome: "Recursos pagos", precisa: "equipe" },
];

/** Todas as telas da lista, com o nome (as do menu e as que só existem no site, como Números). */
export const TODAS_AS_TELAS: Secao[] = [
  ...GRUPOS_ADMIN.flatMap((g) => g.secoes),
  { href: "/admin/numeros", nome: "Números" },
];
