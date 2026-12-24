import { BadgeCheck, Banknote, BriefcaseBusiness, ChevronRight, GraduationCap, type LucideIcon } from "lucide-react";
import Link from "@/components/link";
import { Simbolo } from "@/components/ui/basicos";
import {
  AREA_GERAL,
  atalhosDaArea,
  etiquetaDaPergunta,
  quemRespondeu,
  type AtalhoDaArea,
  type PerguntaRespondida,
} from "@/lib/comunidade";
import { FUNCOES_DESAFIO, funcaoNaFrase } from "@/lib/desafio";

// As peças da comunidade (claude/plano-comunidade.md), como no quadro "Comunidade Publike: telas", que o Marcelo
// aprovou.

/** A etiqueta da pergunta: a área ou, na geral, o assunto; golpe em terra, para chamar a atenção. */
export function EtiquetaDaPergunta({ p }: { p: { area: string; tema: string | null } }) {
  const golpe = p.area === "geral" && p.tema === "golpe";
  return (
    <span
      className={`self-start rounded-pill px-2.5 py-0.5 text-caption font-semibold tracking-normal ${
        golpe ? "bg-terra-soft text-terra-text" : "bg-surface-300 text-ink"
      }`}
    >
      {etiquetaDaPergunta(p)}
    </span>
  );
}

/** "Respondida por Carla D., Referência em atendimento", com o selo verde. */
export function QuemRespondeu({ p }: { p: { quem: string; da_equipe: boolean; funcao: string | null } }) {
  const q = quemRespondeu(p);
  return (
    <span className="flex items-start gap-1.5 text-body-sm text-ink-muted">
      <BadgeCheck aria-hidden className="mt-px size-[18px] shrink-0 text-cerrado-text" />
      <span>
        {q.antes} <strong className="font-semibold text-ink">{q.nome}</strong>
        {q.depois}
      </span>
    </span>
  );
}

/** O cartão de uma pergunta respondida, na lista. */
export function CartaoDaPergunta({ p }: { p: PerguntaRespondida }) {
  return (
    <Link
      href={`/comunidade/${p.id}`}
      className="flex flex-col gap-2 rounded-lg border border-line bg-surface-200 p-4 shadow-card transition-colors hover:border-line-strong"
    >
      <EtiquetaDaPergunta p={p} />
      <span className="font-display text-h3 text-balance">{p.texto}</span>
      <QuemRespondeu p={p} />
    </Link>
  );
}

/**
 * As áreas como filtro, numa linha que rola no celular: "Todas" e as 16 do Desafio (a da pessoa primeiro). A pergunta
 * geral aparece em todas.
 */
export function FiltroDeAreas({
  ativa,
  minhas,
  link,
}: {
  ativa: string | null;
  /** as áreas da pessoa (do currículo): vêm logo depois do "Todas" */
  minhas: readonly string[];
  link: (area: string | null) => string;
}) {
  const ordem = [
    ...minhas.filter((a) => FUNCOES_DESAFIO.some((f) => f.id === a)),
    ...FUNCOES_DESAFIO.map((f) => f.id as string).filter((a) => !minhas.includes(a)),
  ];
  const chip = (aceso: boolean) =>
    `inline-flex min-h-9 shrink-0 items-center rounded-pill px-3.5 text-label whitespace-nowrap transition-colors ${
      aceso ? "bg-ink text-surface-200" : "bg-surface-300 text-ink hover:bg-line"
    }`;
  return (
    <nav aria-label="Áreas" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex gap-2 pb-1 sm:flex-wrap">
        <li>
          <Link href={link(null)} aria-current={ativa === null ? "true" : undefined} className={chip(ativa === null)}>
            Todas
          </Link>
        </li>
        {ordem.map((a) => {
          const f = FUNCOES_DESAFIO.find((x) => x.id === a);
          if (!f) return null;
          return (
            <li key={a}>
              <Link href={link(a)} aria-current={ativa === a ? "true" : undefined} className={chip(ativa === a)}>
                {f.curto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const ICONES: Record<AtalhoDaArea["id"], LucideIcon> = {
  vagas: BriefcaseBusiness,
  salario: Banknote,
  cursos: GraduationCap,
};

/** Os atalhos da área em quadradinhos (a página da comunidade): vagas perto, quanto paga e cursos grátis. */
export function AtalhosDaArea({ area, cidade, titulo }: { area: string; cidade: string; titulo: string }) {
  const atalhos = atalhosDaArea(area, cidade);
  return (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <h2 className="text-label text-ink-muted">{titulo}</h2>
      <ul className={`grid gap-2 ${atalhos.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {atalhos.map((a) => {
          const Icone = ICONES[a.id];
          return (
            <li key={a.id} className="grid">
              <Link
                href={a.href}
                className="flex flex-col gap-1.5 rounded-md border border-line bg-surface-200 px-2.5 py-3 text-label transition-colors hover:border-line-strong"
              >
                <Icone aria-hidden className="size-[22px] text-terra-text" />
                {a.nome}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Os atalhos em linhas (a página da pergunta): "Vagas de cozinha perto de você", "Quanto paga em Goiânia". */
export function AtalhosEmLinhas({ area, cidade, titulo }: { area: string; cidade: string; titulo: string }) {
  const atalhos = atalhosDaArea(area, cidade).filter((a) => a.id !== "cursos");
  const nome = (a: AtalhoDaArea) =>
    a.id === "vagas"
      ? area === "geral"
        ? `Vagas em ${cidade}`
        : `Vagas de ${FUNCOES_DESAFIO.find((f) => f.id === area)?.curto.toLowerCase() ?? "trabalho"} perto de você`
      : a.id === "salario"
        ? `Quanto paga em ${cidade}`
        : a.nome;
  return (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <h2 className="text-label text-ink-muted">{titulo}</h2>
      <ul className="flex flex-col gap-2">
        {atalhos.map((a) => {
          const Icone = ICONES[a.id];
          return (
            <li key={a.id}>
              <Link
                href={a.href}
                className="flex min-h-13 items-center gap-2.5 rounded-md border border-line bg-surface-200 px-3.5 text-label transition-colors hover:border-line-strong"
              >
                <Icone aria-hidden className="size-5 shrink-0 text-terra-text" />
                <span className="flex-1">{nome(a)}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** O rosto da equipe numa resposta: o símbolo do Publike. */
export function RostoDaEquipe() {
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-surface-300">
      <Simbolo altura={22} />
    </span>
  );
}

/** O convite para virar Referência: quem tem 2 anos ou mais na área, pelo currículo, responde as perguntas dela. */
export function VirarReferencia({ area, logado }: { area: string | null; logado: boolean }) {
  return (
    <aside className="flex flex-col gap-1.5 rounded-md bg-terra-soft p-4">
      <p className="text-label text-ink">
        {area && area !== AREA_GERAL
          ? `Trabalha há 2 anos ou mais em ${funcaoNaFrase(area)}?`
          : "Trabalha há 2 anos ou mais numa área?"}
      </p>
      <p className="text-body-sm text-ink">
        Com isso no currículo, você vira Referência e responde as perguntas{" "}
        {area && area !== AREA_GERAL ? "da área" : "dela"}.
      </p>
      <Link href="/perfil/curriculo" className="self-start text-label text-terra-text underline-offset-2 hover:underline">
        {logado ? "Contar no currículo" : "Fazer meu currículo"}
      </Link>
    </aside>
  );
}
