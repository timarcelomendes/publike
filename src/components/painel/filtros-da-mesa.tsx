import { Check, X } from "lucide-react";
import Link from "@/components/link";
import type { ReactNode } from "react";
import { FiltrosQueAbrem } from "@/components/painel/filtros-que-abrem";
import { OrdemDaCaixa } from "@/components/painel/ordem-caixa";
import { SeletorDeLinks } from "@/components/painel/seletor-de-links";
import { CLASSE_DA_LISTA_DOS_FILTROS, type FraseDosFiltros } from "@/lib/filtros-da-mesa";
import { ORDENS, type Ordem } from "@/lib/servidor/caixa";

// Os filtros da tela Candidatos com o nome de cada um (lib/filtros-da-mesa.ts): Vaga, Currículo e Ordem, uma linha
// cada (no celular, o nome em cima). Cada escolha é um link (troca o endereço); a escolhida fica escura, com o ✓.

export type OpcaoDoFiltro = { nome: string; numero?: number; href: string; ativo: boolean };

export function FiltrosDaMesa({
  abertos,
  dica,
  frase,
  limpar,
  vaga,
  curriculo,
  ordem,
  className,
}: {
  abertos: boolean;
  /** de que os filtros estão ali, para quem nunca abriu (dicaDosFiltros) */
  dica: { titulo: string; texto: string } | null;
  frase: FraseDosFiltros;
  /** o endereço de "Limpar filtros"; null: nenhum filtro ligado */
  limpar: string | null;
  /** a linha Vaga (no menu Candidatos, com mais de uma vaga); com mais de 4 vagas, uma lista que abre */
  vaga: { opcoes: OpcaoDoFiltro[]; emLista: boolean } | null;
  /** a linha Currículo (quando separa alguém, ou ligada): Todos, Mandou currículo, Ainda não mandou */
  curriculo: OpcaoDoFiltro[] | null;
  /** a linha Ordem; `base` é o endereço da página sem a ordem */
  ordem: { atual: Ordem; base: string } | null;
  className?: string;
}) {
  return (
    <FiltrosQueAbrem
      abertos={abertos}
      dica={dica}
      className={className}
      frase={
        <>
          {frase.antes}
          <strong className="font-semibold">{frase.numeros}</strong>
          {frase.depois}
        </>
      }
      limpar={
        limpar ? (
          <Link
            href={limpar}
            scroll={false}
            className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-1.5 px-1 text-label text-terra-text underline underline-offset-3 hover:text-ink"
          >
            <X aria-hidden className="size-4" strokeWidth={2.5} />
            Limpar filtros
          </Link>
        ) : null
      }
    >
      <div className="flex flex-col gap-3.5 sm:grid sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-center sm:gap-x-4">
        {vaga && (
          <Linha nome="Vaga" id="filtro-vaga">
            {vaga.emLista ? (
              <SeletorDeLinks
                rotulo="Vaga"
                atual={vaga.opcoes.find((o) => o.ativo)?.href ?? vaga.opcoes[0].href}
                opcoes={vaga.opcoes.map((o) => ({
                  nome: o.numero === undefined ? o.nome : `${o.nome} (${o.numero})`,
                  href: o.href,
                }))}
                classe={CLASSE_DA_LISTA_DOS_FILTROS}
              />
            ) : (
              <Escolhas rotulo="filtro-vaga" opcoes={vaga.opcoes} />
            )}
          </Linha>
        )}
        {curriculo && (
          <Linha nome="Currículo" id="filtro-curriculo">
            <Escolhas rotulo="filtro-curriculo" opcoes={curriculo} />
          </Linha>
        )}
        {ordem && (
          <Linha nome="Ordem" id="filtro-ordem" controle="ordem-caixa">
            <OrdemDaCaixa ordens={ORDENS} ordem={ordem.atual} base={ordem.base} />
          </Linha>
        )}
      </div>
    </FiltrosQueAbrem>
  );
}

/** O nome do filtro e as escolhas: lado a lado a partir do tablet (a grade do pai), um embaixo do outro no celular. */
function Linha({
  nome,
  id,
  controle,
  children,
}: {
  nome: string;
  id: string;
  /** o id da lista que abre, quando é uma (o nome vira o rótulo dela) */
  controle?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:contents">
      {controle ? (
        <label id={id} htmlFor={controle} className="text-label text-ink">
          {nome}
        </label>
      ) : (
        <span id={id} className="text-label text-ink">
          {nome}
        </span>
      )}
      {/* flex: a lista que abre fica do tamanho dela, com a setinha junto (não no fim da linha) */}
      <div className="flex min-w-0">{children}</div>
    </div>
  );
}

function Escolhas({ rotulo, opcoes }: { rotulo: string; opcoes: OpcaoDoFiltro[] }) {
  return (
    <div role="group" aria-labelledby={rotulo} className="flex min-w-0 flex-wrap gap-2">
      {opcoes.map((o) => (
        <Link
          key={o.href}
          href={o.href}
          scroll={false}
          aria-current={o.ativo ? "true" : undefined}
          className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-pill border py-2 text-label transition-colors ${
            o.ativo ? "border-ink bg-ink pr-4 pl-3 text-surface-100" : "border-line-strong px-4 text-ink hover:bg-surface-300"
          }`}
        >
          {o.ativo && <Check aria-hidden className="size-[1.125rem] shrink-0" strokeWidth={2.5} />}
          <span className="min-w-0">{o.nome}</span>
          {o.numero !== undefined && (
            <span className={`tabular-nums ${o.ativo ? "text-surface-100/80" : "text-ink-muted"}`}>{o.numero}</span>
          )}
        </Link>
      ))}
    </div>
  );
}
