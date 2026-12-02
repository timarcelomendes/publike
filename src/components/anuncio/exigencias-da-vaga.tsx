"use client";

import { Check, Scale } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  GRUPOS_AFIRMATIVOS,
  grupoAfirmativo,
  grupoResolvido,
  NATUREZA_MAX,
  NATUREZA_MIN,
  nomeDaExigencia,
  semOTrecho,
  textoDoAceite,
  tituloNeutro,
  type CampoDaVaga,
  type Exigencia,
  type GrupoAfirmativo,
} from "@/lib/exigencias";
import type { EstadoForm } from "@/lib/tipos";
import { Botao } from "../ui/botao";
import { classesEntrada, Seletor } from "../ui/campo";

// O que a lei não deixa pôr na vaga, no formulário (exigencias.ts; 02/12/2026, Marcelo: "o anunciante quando citar algo
// discriminatório, seja barrado, e homem ou mulher, masculino ou feminino, exigir que coloque vaga afirmativa, seria um
// aceite da empresa para qualquer alegação jurídica"). O servidor acha o trecho, e a tela abre a escolha: tirar o
// trecho com um toque, declarar a vaga afirmativa (o mesmo grupo) ou dizer que a natureza da atividade exige, cada uma
// com o aceite. A equipe só tira o trecho.

/** A declaração no formulário: a escolha, o grupo, o motivo e o aceite marcado agora. */
export type DeclaracaoNoForm = {
  escolha: "afirmativa" | "natureza" | null;
  grupo: GrupoAfirmativo;
  natureza: string;
  aceite: boolean;
};

/** O pedido do servidor (os trechos) ou null: a escolha aberta pelo "Mudar", sem trecho. */
export type PedidoDasExigencias = NonNullable<EstadoForm["exigencias"]>;

const limpar = (t: string) => t.replace(/\s+/g, " ").trim();

/** A declaração que a vaga já tem (ao editar); a vaga nova começa sem. */
export function declaracaoInicial(inicial: {
  afirmativa?: string | null;
  natureza_da_atividade?: string | null;
}): DeclaracaoNoForm {
  const g = grupoAfirmativo(inicial.afirmativa);
  return {
    escolha: g ? "afirmativa" : inicial.natureza_da_atividade ? "natureza" : null,
    grupo: g?.valor ?? "mulheres",
    natureza: inicial.natureza_da_atividade ?? "",
    aceite: false,
  };
}

/** A declaração é outra que a gravada na vaga (e por isso pede o aceite)? */
export function declaracaoMudou(d: DeclaracaoNoForm, gravada: DeclaracaoNoForm) {
  if (d.escolha === null) return false;
  if (d.escolha !== gravada.escolha) return true;
  return d.escolha === "afirmativa" ? d.grupo !== gravada.grupo : limpar(d.natureza) !== limpar(gravada.natureza);
}

/** O trecho ainda está no texto (sem ligar para espaço a mais)? */
export function temOTrecho(texto: string, trecho: string) {
  return limpar(texto).includes(limpar(trecho));
}

/** O texto sem o trecho (o "Tirar"); com espaço a mais no meio, tira do texto arrumado. */
export function tirarOTrecho(texto: string, trecho: string) {
  if (texto.includes(trecho)) return semOTrecho(texto, trecho);
  return semOTrecho(limpar(texto), limpar(trecho));
}

/**
 * Os campos que o servidor lê (exigencias_enviado, afirmativa, natureza_da_atividade) e o aceite, quando a declaração
 * mudou e foi aceita agora. Só no formulário que pode declarar (nunca o da equipe), e só com declaração agora ou na
 * vaga: sem nenhuma, as colunas ficam como estão (e a vaga sai mesmo antes da migração 20271121120000).
 */
export function CamposDaDeclaracao({ declaracao, gravada }: { declaracao: DeclaracaoNoForm; gravada: DeclaracaoNoForm }) {
  const { escolha } = declaracao;
  if (!escolha && !gravada.escolha) return null;
  return (
    <>
      <input type="hidden" name="exigencias_enviado" value="1" />
      <input type="hidden" name="afirmativa" value={escolha === "afirmativa" ? declaracao.grupo : ""} />
      <input type="hidden" name="natureza_da_atividade" value={escolha === "natureza" ? declaracao.natureza : ""} />
      {escolha && declaracao.aceite && declaracaoMudou(declaracao, gravada) && (
        <input type="hidden" name={escolha === "afirmativa" ? "aceite_afirmativa" : "aceite_natureza"} value="1" />
      )}
    </>
  );
}

const ONDE: Record<CampoDaVaga, string> = {
  titulo: "No título",
  descricao: "Na descrição",
  beneficios: "Nos benefícios",
  horario: "No horário",
};

/**
 * A escolha, por cima do formulário (no celular, de baixo para cima). Tocar fora ou no Esc volta ao formulário sem
 * gravar. `pedido` null: aberta pelo "Mudar" da declaração (sem trecho), e o botão principal só fecha.
 */
export function EscolhaDasExigencias({
  aberta,
  pedido,
  podeDeclarar,
  declaracao,
  mudarDeclaracao,
  gravada,
  textoDoCampo,
  tirar,
  editar,
  rotuloPublicar,
  enviando,
  aoPublicar,
  aoFechar,
}: {
  aberta: boolean;
  pedido: PedidoDasExigencias | null;
  /** o formulário de quem publica (a equipe e o admin em nome da conta não declaram) */
  podeDeclarar: boolean;
  declaracao: DeclaracaoNoForm;
  mudarDeclaracao: (d: DeclaracaoNoForm) => void;
  /** a declaração gravada na vaga (ao editar): a que não mudou não pede o aceite de novo */
  gravada: DeclaracaoNoForm;
  /** o texto do campo agora (para saber o que já foi tirado) */
  textoDoCampo: (campo: CampoDaVaga) => string;
  tirar: (e: Exigencia) => void;
  /** fecha e leva ao campo, para mudar o texto à mão */
  editar: (campo: CampoDaVaga) => void;
  /** "Publicar vaga", "Salvar alterações"…: o que o botão de baixo do formulário diz */
  rotuloPublicar: string;
  enviando: boolean;
  aoPublicar: () => void;
  aoFechar: () => void;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  // aberta pelo "Mudar": "Voltar" desfaz o que mudou ali
  const aoAbrir = useRef(declaracao);
  useEffect(() => {
    const d = janela.current;
    if (!d) return;
    if (aberta && !d.open) {
      aoAbrir.current = declaracao;
      d.showModal();
    }
    if (!aberta && d.open) d.close();
    // só quando abre ou fecha
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta]);

  const manual = pedido === null;
  const soTirar = !podeDeclarar || Boolean(pedido?.soTirar);
  const achados = pedido?.achados ?? [];
  const presente = (e: Exigencia) => temOTrecho(textoDoCampo(e.campo), e.trecho);
  const mudar = (parte: Partial<DeclaracaoNoForm>) => mudarDeclaracao({ ...declaracao, ...parte });

  const natureza = limpar(declaracao.natureza);
  const naturezaCerta = natureza.length >= NATUREZA_MIN && natureza.length <= NATUREZA_MAX;
  const escolha = soTirar ? null : declaracao.escolha;
  const resolvido = (e: Exigencia) =>
    !soTirar &&
    grupoResolvido(e, escolha === "afirmativa" ? declaracao.grupo : null, escolha === "natureza" && naturezaCerta);
  const pendentes = achados.filter((e) => presente(e) && !resolvido(e));
  // os trechos que a declaração pode manter (sexo e grupo)
  const declaraveis = achados.filter((e) => !e.barrada && presente(e));
  const soHomens = declaraveis.length > 0 && declaraveis.every((e) => e.grupo === "homens");
  const mostrarDeclaracao = !soTirar && (declaraveis.length > 0 || declaracao.escolha !== null);
  const mudou = declaracaoMudou(declaracao, gravada);
  const faltaNatureza = escolha === "natureza" && !naturezaCerta;
  const faltaAceite = escolha !== null && mudou && !declaracao.aceite;
  const pronto = pendentes.length === 0 && !faltaNatureza && !faltaAceite;
  const oQueFalta = pendentes.some((e) => e.barrada)
    ? pendentes.length > 1
      ? "Tire os trechos marcados para continuar."
      : "Tire o trecho marcado para continuar."
    : pendentes.length
      ? soTirar
        ? "Tire o trecho para continuar."
        : "Tire o trecho ou escolha como mantê-lo."
      : faltaNatureza
        ? `Escreva o motivo, com pelo menos ${NATUREZA_MIN} letras.`
        : faltaAceite
          ? "Marque a declaração para continuar."
          : null;
  const varios = achados.length > 1;
  const grupoEscolhido = grupoAfirmativo(declaracao.grupo);

  function voltar() {
    if (manual) mudarDeclaracao(aoAbrir.current);
    aoFechar();
  }

  return (
    <dialog
      ref={janela}
      aria-labelledby="exigencias-titulo"
      onClose={() => {
        if (aberta) voltar();
      }}
      onClick={(e) => {
        // toque fora do quadro: volta ao formulário, sem gravar
        if (e.target === e.currentTarget) voltar();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-lg border border-line-strong bg-surface-200 p-0 text-ink shadow-raised backdrop:bg-veu sm:m-auto sm:max-h-[88dvh] sm:max-w-lg sm:rounded-lg"
    >
      <div className="flex flex-col gap-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-7">
        <div className="flex flex-col gap-2">
          <Scale aria-hidden className="size-6 text-terra-text" />
          <h2 id="exigencias-titulo" className="text-h2 text-balance">
            {manual ? "Para quem é a vaga" : varios ? "Confira estes trechos da vaga" : "Confira este trecho da vaga"}
          </h2>
          {!manual && (
            <p className="text-body text-ink-muted">
              A lei não deixa a vaga escolher quem trabalha por sexo, idade, cor, aparência, estado civil, gravidez,
              religião ou orientação sexual (CLT, art. 373-A, e Lei 9.029/1995).
              {soTirar && " Pela equipe, só dá para tirar o trecho: a vaga afirmativa só a própria empresa declara."}
            </p>
          )}
        </div>

        {achados.length > 0 && (
          <div className="flex flex-col gap-2">
            <ul className="flex flex-col gap-2">
              {achados.map((e, i) => {
                const tirado = !presente(e);
                const fica = !tirado && resolvido(e);
                return (
                  <li
                    key={`${e.campo}-${i}`}
                    className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface-100 p-3"
                  >
                    <span className="min-w-0">
                      <span className={`block text-label break-words ${tirado ? "text-ink-muted line-through" : ""}`}>
                        “{e.trecho}”
                      </span>
                      <span className="block text-body-sm text-ink-muted">
                        {ONDE[e.campo]}, por {nomeDaExigencia(e)}
                        {e.barrada && !tirado ? ": não pode ficar" : ""}
                      </span>
                    </span>
                    {tirado ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-body-sm text-cerrado-text">
                        <Check aria-hidden className="size-4" />
                        Tirado
                      </span>
                    ) : fica ? (
                      <span className="shrink-0 text-body-sm text-ink-muted">Fica, com a declaração</span>
                    ) : (
                      <Botao tamanho="sm" variante="secundario" onClick={() => tirar(e)} className="shrink-0">
                        Tirar
                      </Botao>
                    )}
                  </li>
                );
              })}
            </ul>
            {pendentes.length > 0 && (
              <button
                type="button"
                onClick={() => editar(pendentes[0].campo)}
                className="self-start text-body-sm text-ink-muted underline underline-offset-2 hover:text-ink"
              >
                Prefere mudar o texto você mesmo? Abrir o {pendentes[0].campo === "titulo" ? "título" : "texto"}
              </button>
            )}
          </div>
        )}

        {mostrarDeclaracao && (
          <fieldset className="flex flex-col gap-3 border-t border-line pt-5">
            <legend className="sr-only">Como manter o trecho</legend>
            <p className="text-label">
              {manual ? "A vaga é para um grupo de pessoas por um destes motivos:" : "Para manter o trecho:"}
            </p>
            <label
              className={`flex items-start gap-3 rounded-md border border-line bg-surface-200 p-4 transition-colors has-[:checked]:border-ink has-[:checked]:shadow-raised has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus ${soHomens ? "opacity-60" : "cursor-pointer"}`}
            >
              <input
                type="radio"
                name="escolha_da_exigencia"
                value="afirmativa"
                checked={declaracao.escolha === "afirmativa"}
                disabled={soHomens}
                // o grupo que os trechos sugerem já vem marcado ("Vaga para pessoas negras": Pessoas negras)
                onChange={() => mudar({ escolha: "afirmativa", grupo: pedido?.grupo ?? declaracao.grupo, aceite: false })}
                className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
              />
              <span>
                <span className="block text-label">É uma vaga afirmativa</span>
                <span className="block text-body-sm text-ink-muted">
                  {soHomens
                    ? "Vaga só para homens não é vaga afirmativa: tire o trecho ou diga por que a atividade exige."
                    : "Para ampliar o acesso de um grupo ao trabalho. A vaga mostra o selo “Vaga afirmativa”."}
                </span>
              </span>
            </label>
            {declaracao.escolha === "afirmativa" && (
              <label className="flex flex-col gap-1.5 pl-1">
                <span className="text-body-sm text-ink-muted">Para quem é a vaga afirmativa</span>
                <Seletor
                  value={declaracao.grupo}
                  onChange={(ev) => mudar({ grupo: ev.target.value as GrupoAfirmativo, aceite: false })}
                  className={classesEntrada}
                >
                  {GRUPOS_AFIRMATIVOS.map((g) => (
                    <option key={g.valor} value={g.valor}>
                      {g.nome}
                    </option>
                  ))}
                </Seletor>
              </label>
            )}
            <label className="flex cursor-pointer items-start gap-3 rounded-md border border-line bg-surface-200 p-4 transition-colors has-[:checked]:border-ink has-[:checked]:shadow-raised has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus">
              <input
                type="radio"
                name="escolha_da_exigencia"
                value="natureza"
                checked={declaracao.escolha === "natureza"}
                onChange={() => mudar({ escolha: "natureza", aceite: false })}
                className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
              />
              <span>
                <span className="block text-label">A natureza da atividade exige</span>
                <span className="block text-body-sm text-ink-muted">
                  Quando o trabalho só pode ser feito por quem é do grupo, como o papel de uma personagem num comercial.
                  A equipe do Publike confere antes de a vaga ir ao ar.
                </span>
              </span>
            </label>
            {declaracao.escolha === "natureza" && (
              <label className="flex flex-col gap-1.5 pl-1">
                <span className="text-body-sm text-ink-muted">Por que a atividade exige?</span>
                <textarea
                  value={declaracao.natureza}
                  onChange={(ev) => mudar({ natureza: ev.target.value, aceite: false })}
                  rows={3}
                  maxLength={NATUREZA_MAX}
                  placeholder="Ex.: o papel no comercial é de uma personagem mulher, mãe de duas crianças."
                  className={`${classesEntrada} resize-y`}
                />
                <span className="self-end text-body-sm text-ink-muted">
                  {natureza.length}/{NATUREZA_MAX}
                </span>
              </label>
            )}
            {declaracao.escolha !== null &&
              (mudou ? (
                <label className="flex cursor-pointer items-start gap-3 rounded-md bg-surface-300 p-4">
                  <input
                    type="checkbox"
                    checked={declaracao.aceite}
                    onChange={(ev) => mudar({ aceite: ev.target.checked })}
                    className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
                  />
                  <span className="text-body-sm">
                    {textoDoAceite(declaracao.escolha, declaracao.escolha === "afirmativa" ? grupoEscolhido?.valor : null)}
                  </span>
                </label>
              ) : (
                <p className="text-body-sm text-ink-muted">Você já declarou isso nesta vaga.</p>
              ))}
            {declaracao.escolha !== null && (
              <button
                type="button"
                onClick={() => mudar({ escolha: null, aceite: false })}
                className="self-start text-body-sm text-ink-muted underline underline-offset-2 hover:text-ink"
              >
                Não é vaga afirmativa nem natureza da atividade
              </button>
            )}
          </fieldset>
        )}

        {/* presos embaixo: com a declaração aberta, a janela rola e o botão continua à vista */}
        <div className="sticky bottom-0 -mx-5 -mb-[calc(1.25rem+env(safe-area-inset-bottom))] flex flex-col gap-3 border-t border-line bg-surface-200 px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:-mx-7 sm:-mb-7 sm:px-7 sm:pb-7">
          {oQueFalta && <p className="text-body-sm text-ink-muted">{oQueFalta}</p>}
          <Botao
            variante="primario"
            disabled={!pronto || enviando}
            onClick={manual ? aoFechar : aoPublicar}
            className="w-full"
          >
            {manual ? "Pronto" : rotuloPublicar}
          </Botao>
          <Botao variante="secundario" onClick={voltar} className="w-full">
            Voltar ao formulário
          </Botao>
        </div>
      </div>
    </dialog>
  );
}

/** A declaração da vaga, no formulário (perto do PCD): o que foi declarado e o "Mudar". */
export function DeclaracaoNaVaga({ declaracao, aoMudar }: { declaracao: DeclaracaoNoForm; aoMudar: () => void }) {
  if (!declaracao.escolha) return null;
  const grupo = grupoAfirmativo(declaracao.grupo);
  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-line bg-surface-300 p-4">
      <span className="text-label">
        {declaracao.escolha === "afirmativa"
          ? `Vaga afirmativa para ${grupo?.texto ?? "um grupo"}`
          : "A natureza da atividade exige o que está no anúncio"}
      </span>
      <span className="text-body-sm text-ink-muted">
        {declaracao.escolha === "afirmativa"
          ? "A vaga mostra o selo, e você assumiu a responsabilidade por ela."
          : `“${limpar(declaracao.natureza)}”. A equipe do Publike confere antes de a vaga ir ao ar, e de novo quando o título ou a descrição mudam.`}
      </span>
      <Botao tamanho="sm" variante="secundario" onClick={aoMudar}>
        Mudar
      </Botao>
    </div>
  );
}

/**
 * O título no neutro, embaixo do campo ("Vendedora" → "Vendedor(a)"): uma sugestão com um toque, que nunca trava
 * (02/12/2026, Marcelo escolheu "Sugerir o neutro"). Some quando o título já é neutro ou quem publica fecha.
 */
export function TituloNeutro({ titulo, usar, fechar }: { titulo: string; usar: (t: string) => void; fechar: () => void }) {
  const neutro = tituloNeutro(titulo);
  if (!neutro) return null;
  return (
    <div className="-mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-body-sm text-ink-muted">
      <span>Com “(a)”, fica claro que a vaga é para qualquer pessoa.</span>
      <span className="flex items-center gap-2">
        <Botao tamanho="sm" variante="secundario" onClick={() => usar(neutro)}>
          Usar “{neutro}”
        </Botao>
        <button
          type="button"
          onClick={fechar}
          className="min-h-10 px-1 underline underline-offset-2 hover:text-ink"
        >
          Deixar como está
        </button>
      </span>
    </div>
  );
}
