import { ResumoParaAsEmpresas } from "./resumo-para-as-empresas";
import { Lock, Sparkles } from "lucide-react";
import { IA } from "@/components/apelido-da-ia";
import Link from "@/components/link";
import { cursoGratisPara, cursosDaTrilha, detalhesDoCurso, jaNoCurriculo, trilha, trilhaDaFuncao } from "@/lib/cursos-gratis";
import { plural } from "@/lib/formato";
import { fonteDaFaixa, nomeDaRegiao, reaisDaFaixa } from "@/lib/salarios";
import {
  curriculoNoMercado,
  type CampoDaMudanca,
  type NivelDaNota,
  type NotaDoCurriculo,
} from "@/lib/servidor/curriculo-mercado";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Curriculo } from "@/lib/tipos";
import { TirarFuncaoIndicada } from "./tirar-funcao-indicada";

/** Os níveis da nota, com o começo e o fim de cada um (a barra é dividida assim). */
const NIVEIS: { nivel: NivelDaNota; de: number; ate: number }[] = [
  { nivel: "Comece por aqui", de: 0, ate: 40 },
  { nivel: "Quase lá", de: 40, ate: 70 },
  { nivel: "Bom", de: 70, ate: 85 },
  { nivel: "Ótimo", de: 85, ate: 101 },
];

/** Onde a mudança fica no formulário, e o convite (quem já tem só esqueceu de pôr). */
const NO_FORMULARIO: Record<CampoDaMudanca, { href: string; texto: string }> = {
  cnh: { href: "#cnh", texto: "Já tem? Pôr no currículo" },
  escolaridade: { href: "#escolaridade", texto: "Já tem? Pôr no currículo" },
  disponibilidade: { href: "#horarios", texto: "Pode? Marcar no currículo" },
  cursos: { href: "#cursos", texto: "Já fez? Pôr no currículo" },
};

/**
 * "Seu currículo no mercado" (claude/plano-salario-e-curriculo.md, parte 4), no alto de Meu currículo: a nota (só a
 * pessoa vê), a faixa de salário da função, as vagas que combinam e o que abre mais vagas. Sem dados, não aparece.
 */
export async function CurriculoNoMercado({
  pessoa,
  curriculo,
  agora,
  ia,
  pronto,
}: {
  pessoa: { id: string; cidade: string | null; bairro: string | null };
  curriculo: Curriculo;
  agora: number;
  /** a ajuda da IA está ligada: o convite para "Melhorar com a IA" */
  ia: boolean;
  /** a conta já começada pela página (vem junto com o formulário, sem Suspense; null: ficou de fora desta vez) */
  pronto?: Promise<Awaited<ReturnType<typeof curriculoNoMercado>>>;
}) {
  const m = await (pronto ?? curriculoNoMercado(pessoa, curriculo, agora));
  if (!m) return null;
  const { nota, faixa, funcao } = m;
  return (
    <section
      id="mercado"
      aria-labelledby="mercado-titulo"
      className="flex scroll-mt-24 flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="mercado-titulo" className="font-display text-h3">
          Seu currículo no mercado
        </h2>
        <p className="flex items-center gap-1.5 text-body-sm text-ink-muted">
          <Lock aria-hidden className="size-3.5 shrink-0" />
          Só você vê esta parte
        </p>
      </div>

      <Nota nota={nota} funcao={funcao?.nome ?? null} comProfissao={Boolean(curriculo.titulo?.trim())} />

      <LeituraDoCurriculo />

      {faixa && funcao && (
        <div className="flex flex-col gap-1 border-t border-line pt-4">
          <h3 className="text-label">Quanto se paga</h3>
          <p className="max-w-prose text-body">
            Para {funcao.nome} em {nomeDaRegiao(faixa.regiao)}, a maioria das contratações com carteira paga de{" "}
            {reaisDaFaixa(faixa.p25)} a {reaisDaFaixa(faixa.p75)} por mês; no meio, {reaisDaFaixa(faixa.p50)}.
          </p>
          <p className="text-body-sm text-ink-muted">{fonteDaFaixa(faixa)}.</p>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <p className="text-body">
          {m.combinam ? (
            <>
              <strong className="font-semibold">
                {m.combinam === 1 ? "1 vaga perto de você combina" : `${m.combinam} vagas perto de você combinam`}
              </strong>{" "}
              com o seu currículo (70% ou mais).{" "}
              <Link href="/?tipo=vaga&ordem=combina" className="text-label underline underline-offset-2">
                {m.combinam === 1 ? "Ver a vaga" : "Ver as vagas"}
              </Link>
            </>
          ) : (
            "Nenhuma vaga no ar perto de você combina 70% ou mais com o seu currículo agora."
          )}
        </p>
        {m.mudancas.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-label">O que abre mais vagas</h3>
            <ul className="flex flex-col gap-2">
              {m.mudancas.map((x) => (
                <li key={x.campo} className="rounded-md bg-surface-300 px-4 py-3 text-body-sm">
                  <strong className="font-semibold">{x.texto}</strong>: mais {plural(x.mais, "vaga", "vagas")}
                  {x.pagamMais ? `; elas pagam em média ${reaisDaFaixa(x.pagamMais)} a mais por mês` : ""}.{" "}
                  <a href={NO_FORMULARIO[x.campo].href} className="text-label underline underline-offset-2">
                    {NO_FORMULARIO[x.campo].texto}
                  </a>
                  <FazerGratis curso={x.curso} />
                </li>
              ))}
            </ul>
          </div>
        )}
        <CursosDaFuncao cbo={funcao?.cbo ?? null} cursos={curriculo.cursos} />
      </div>

      {ia && (
        <p className="flex items-start gap-2 border-t border-line pt-4 text-body-sm">
          <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
          <span>
            <a href="#melhorar-com-ia" className="text-label underline underline-offset-2">
              Melhorar <IA forma="com" />
            </a>
            : <IA /> lê o seu currículo e sugere textos e perguntas, só quando você pede.
          </span>
        </p>
      )}
    </section>
  );
}

/** A nota com a barra dos níveis e de onde ela vem. */
function Nota({
  nota,
  funcao,
  comProfissao,
}: {
  nota: NotaDoCurriculo;
  funcao: string | null;
  /** "O que você faz" preenchido: sem a função reconhecida, não adianta pedir a profissão de novo */
  comProfissao: boolean;
}) {
  const proximo = NIVEIS.find((n) => n.de > nota.valor);
  const cheio = nota.valor >= 70 ? "bg-cerrado" : "bg-ink";
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-h1 leading-none tabular-nums">{nota.valor}</span>
        <span className="text-body-sm text-ink-muted">de 100</span>
        <span className="text-label">
          {nota.nivel}
          {proximo ? (
            <span className="font-normal text-ink-muted">
              : {proximo.de - nota.valor === 1 ? "falta" : "faltam"}{" "}
              {plural(proximo.de - nota.valor, "ponto", "pontos")} para {proximo.nivel}
            </span>
          ) : null}
        </span>
      </p>
      <div role="img" aria-label={`Nota ${nota.valor} de 100, nível ${nota.nivel}`} className="flex flex-col gap-1.5">
        <div aria-hidden className="flex gap-0.5">
          {NIVEIS.map((n) => {
            const largura = Math.min(n.ate, 100) - n.de;
            const parte = Math.max(0, Math.min(1, (nota.valor - n.de) / largura));
            return (
              <span
                key={n.nivel}
                className="h-2.5 overflow-hidden rounded-pill bg-surface-300"
                style={{ width: `${largura}%` }}
              >
                <span className={`block h-full ${cheio}`} style={{ width: `${parte * 100}%` }} />
              </span>
            );
          })}
        </div>
        <div aria-hidden className="flex gap-0.5 text-[12px] leading-4">
          {NIVEIS.map((n) => (
            <span
              key={n.nivel}
              className={n.nivel === nota.nivel ? "font-semibold text-ink" : "text-ink-muted"}
              style={{ width: `${Math.min(n.ate, 100) - n.de}%` }}
            >
              {n.nivel}
            </span>
          ))}
        </div>
      </div>
      <p className="max-w-prose text-body-sm text-ink-muted">
        {nota.mercado
          ? `Metade da nota é o quanto o currículo está completo (${nota.completo} de 100). A outra metade vem das vagas ${funcao ? `de ${funcao}` : "da sua função"} perto de você nos últimos 60 dias: você atende tudo o que pedem ${nota.mercado.atende} de ${nota.mercado.vagas}.`
          : funcao
            ? `Ainda há poucas vagas de ${funcao} perto de você para comparar. Por enquanto, a nota é o quanto o currículo está completo.`
            : comProfissao
              ? "Ainda há poucas vagas da sua área perto de você para comparar. Por enquanto, a nota é o quanto o currículo está completo."
              : "Para comparar com as vagas, diga a sua profissão em “O que você faz” (como Auxiliar de cozinha ou Vendedora). Por enquanto, a nota é o quanto o currículo está completo."}
      </p>
    </div>
  );
}

type Leitura = {
  em_talentos: boolean;
  funcoes: { cbo: string; nome: string; nivel: "pronto" | "treinamento"; porque: string }[];
  melhorar: string[];
  lido_em: string | null;
  desatualizada: boolean;
  /** o resumo para as empresas (migração 20270901120000): o da leitura e o que a pessoa escreveu */
  resumo?: string;
  meu_resumo?: string | null;
};

/**
 * A leitura do currículo pela IA (migração 20270826120000; claude/plano-curriculos-qualificados.md): para que vagas a
 * pessoa está pronta e o que melhorar. Só para quem está em Talentos e já foi lido; a pessoa pode tirar uma função.
 * A nota da leitura não aparece aqui (a nota de cima é a do currículo no mercado): ela serve à equipe.
 */
async function LeituraDoCurriculo() {
  const c = await criarClienteServidor();
  const { data, error } = await c.rpc("minha_leitura_do_curriculo");
  if (error || !data) return null;
  const l = data as unknown as Leitura;
  if (!l.em_talentos || !l.lido_em || (!l.funcoes.length && !l.melhorar.length)) return null;
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <ResumoParaAsEmpresas automatico={l.resumo ?? ""} meu={l.meu_resumo ?? null} />
      <h3 className="text-label">Para que vagas você está pronto</h3>
      {l.funcoes.length ? (
        <ul className="flex flex-col gap-2">
          {l.funcoes.map((f) => (
            <li key={f.cbo} className="flex flex-col gap-0.5 rounded-md bg-surface-300 px-4 py-3">
              <span className="text-body">
                <strong className="font-semibold">{f.nome}</strong>
                <span className="text-ink-muted"> · {f.nivel === "pronto" ? "pronto para assumir" : "com treinamento"}</span>
              </span>
              {f.porque && <span className="text-body-sm text-ink-muted">{f.porque}</span>}
              <TirarFuncaoIndicada cbo={f.cbo} nome={f.nome} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-ink-muted">Ainda não deu para indicar uma função pelo que está no currículo.</p>
      )}
      <p className="text-body-sm text-ink-muted">
        As empresas acham você em Talentos por essas funções e, nas vagas delas, veem que você está pronto e o porquê.
        {l.desatualizada && " Você mudou o currículo: a leitura nova sai em instantes."}
      </p>
      {l.melhorar.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-label">O que mais ajudaria</h3>
          <ul className="list-disc pl-5 text-body-sm">
            {l.melhorar.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** O caminho de graça para o curso que abre vagas (claude/plano-cursos-gratis.md): "Fazer grátis: Excel na Prática". */
function FazerGratis({ curso }: { curso?: string }) {
  const c = cursoGratisPara(curso);
  if (!c) return null;
  return (
    <span className="mt-1 block">
      Não tem?{" "}
      <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-label underline underline-offset-2">
        Fazer grátis: {c.nome}
      </a>{" "}
      ({c.instituicao}, {detalhesDoCurso(c)}).
    </span>
  );
}

/** Três cursos grátis da trilha da função, os que ainda não estão no currículo, e o link da página. */
function CursosDaFuncao({ cbo, cursos }: { cbo: string | null; cursos: string[] }) {
  const t = trilha(trilhaDaFuncao(cbo));
  if (!t) return null;
  const lista = cursosDaTrilha(t.id)
    .filter((c) => !jaNoCurriculo(c, cursos))
    .slice(0, 3);
  if (!lista.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-label">Cursos grátis para a sua profissão</h3>
      <ul className="flex flex-col gap-1.5 text-body-sm">
        {lista.map((c) => (
          <li key={c.chave}>
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
              {c.nome}
            </a>{" "}
            <span className="text-ink-muted">
              · {c.instituicao} · {detalhesDoCurso(c)}
            </span>
          </li>
        ))}
      </ul>
      <Link href={`/cursos?trilha=${t.id}`} className="text-body-sm font-semibold underline underline-offset-2">
        Ver todos e pôr no currículo
      </Link>
    </div>
  );
}
