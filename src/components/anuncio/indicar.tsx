import { Briefcase, Send, UsersRound } from "lucide-react";
import { linkComIndicacao } from "@/lib/indicacao";
import { classesBotao } from "../ui/botao";
import { IndicarPorEmail } from "./indicar-por-email";

/**
 * Indicar alguém pelo WhatsApp: vaga de bairro anda no boca a boca, e o
 * boca a boca vira candidato. Link comum (funciona sem JavaScript); o
 * utm (whatsapp:indicacao, whatsapp:compartilhar) fica como origem da conta
 * nova em Admin › Campanhas. Com o código de quem indica (?i=, quem tem conta), a
 * curtida guarda quem indicou e a empresa vê "Indicado por" (src/lib/indicacao.ts).
 */
export function linkDeIndicacao({
  url,
  titulo,
  lugar,
  vaga,
  proprio,
  codigo,
}: {
  url: string;
  titulo: string;
  lugar: string;
  vaga: boolean;
  /** quem publicou pedindo indicação */
  proprio: boolean;
  /** o código de quem indica (quem tem conta: "p.<perfil>") */
  codigo?: string;
}) {
  const link = codigo ? linkComIndicacao(url, codigo) : `${url}?utm_source=whatsapp&utm_campaign=indicacao`;
  const texto = proprio
    ? vaga
      ? `Estou contratando: ${titulo} (${lugar}). Conhece alguém? Pode se candidatar de graça pelo Publike: ${link}`
      : `Estou atendendo: ${titulo} (${lugar}). Se conhecer quem precise, me indica: ${link}`
    : vaga
      ? `Lembrei de você: ${titulo} (${lugar}). É de graça para se candidatar no Publike: ${link}`
      : `Conhece quem precise? ${titulo} (${lugar}), no Publike: ${link}`;
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}

/** "Mandar no grupo": a vaga com o valor e o lugar, para o grupo do bairro ou da família. */
export function linkDoGrupo({
  url,
  titulo,
  lugar,
  valor,
}: {
  url: string;
  titulo: string;
  lugar: string;
  valor: string | null;
}) {
  const link = `${url}?utm_source=whatsapp&utm_campaign=compartilhar`;
  const quanto = valor && valor !== "A combinar" ? `, ${valor}` : "";
  const texto = `Vaga: ${titulo}${quanto}, ${lugar}. Candidate-se grátis pelo Publike: ${link}`;
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}

/**
 * "Postar no LinkedIn": a vaga de quem publicou (08/12/2026, a vaga parada: a de escritório, fora da base do Publike,
 * acha gente lá). O LinkedIn só recebe o endereço; o cartão sai da imagem da vaga.
 */
export function linkDoLinkedin(url: string) {
  const link = `${url}?utm_source=linkedin&utm_campaign=compartilhar`;
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`;
}

/** O quadro "Conhece quem faria essa vaga?" da página do anúncio. */
export function QuadroIndicar(
  props: Parameters<typeof linkDeIndicacao>[0] & {
    valor?: string | null;
    /** com a vaga e o login, aparece o "Mandar por e-mail" (migração 20270317120000) */
    anuncioId?: string;
    logado?: boolean;
  },
) {
  const { vaga, proprio, valor = null, anuncioId, logado = false, ...resto } = props;
  return (
    <div id="indicar" className="flex scroll-mt-24 flex-col gap-2 rounded-lg border border-line bg-surface-200 p-4">
      <p className="text-label">
        {proprio
          ? "Peça indicações"
          : vaga
            ? "Conhece quem faria essa vaga?"
            : "Conhece quem precisa desse serviço?"}
      </p>
      <p className="text-body-sm text-ink-muted">
        {proprio
          ? vaga
            ? "Mande para amigos e grupos do bairro, ou poste no LinkedIn. Indicação de conhecido costuma trazer gente boa."
            : "Mande para amigos e grupos do bairro. Indicação de conhecido costuma trazer gente boa."
          : resto.codigo && vaga
            ? "Mande pelo WhatsApp. Se a pessoa se candidatar pelo seu link, a empresa vê que foi indicação sua."
            : "Mande pelo WhatsApp. Uma indicação sua pode ser o próximo emprego de alguém."}
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={linkDeIndicacao({ ...resto, vaga, proprio })}
          target="_blank"
          rel="noopener noreferrer"
          className={classesBotao("secundario", "sm")}
        >
          <Send aria-hidden />
          {proprio ? "Pedir indicação no WhatsApp" : "Indicar alguém"}
        </a>
        {vaga && (
          <a
            href={linkDoGrupo({ url: resto.url, titulo: resto.titulo, lugar: resto.lugar, valor })}
            target="_blank"
            rel="noopener noreferrer"
            className={classesBotao("secundario", "sm")}
          >
            <UsersRound aria-hidden />
            Mandar no grupo
          </a>
        )}
        {vaga && proprio && (
          <a
            href={linkDoLinkedin(resto.url)}
            target="_blank"
            rel="noopener noreferrer"
            className={classesBotao("secundario", "sm")}
          >
            <Briefcase aria-hidden />
            Postar no LinkedIn
          </a>
        )}
      </div>
      {vaga && !proprio && anuncioId && <IndicarPorEmail anuncioId={anuncioId} logado={logado} />}
    </div>
  );
}
