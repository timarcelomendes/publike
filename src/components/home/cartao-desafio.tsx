import { Star } from "lucide-react";
import Link from "@/components/link";
import { Cartaz } from "@/components/desafio/pecas";
import { obterMeuPerfil } from "@/lib/dados";
import { funcaoNaFrase, notaComVirgula, vagasNaFrase } from "@/lib/desafio";
import {
  meuAlbum,
  meusPontos,
  minhasAreas,
  minhasCartas,
  situacoesDaPrevia,
  situacoesDaSemana,
  situacoesDoBanco,
  vagasPorArea,
} from "@/lib/servidor/desafio-dados";

/**
 * O "Desafio da semana" no alto da linha de quem procura trabalho (Desafio Publike, claude/plano-desafio-resolve-ai.md):
 * o cartaz da primeira situação das áreas da pessoa que falta responder. Respondeu as dela, some até a próxima segunda.
 * Sem a migração ou fora da semana, nada.
 */
export async function CartaoDoDesafio() {
  const perfil = await obterMeuPerfil().catch(() => null);
  const pessoa = perfil?.tipo === "pessoa";
  // as vagas da praça começam junto (a lista fica guardada por 15 minutos: não pesa)
  const vagasDaPraca = pessoa ? vagasPorArea(perfil.cidade).catch(() => null) : null;
  const [situacoes, album] = await Promise.all([situacoesDaSemana(), pessoa ? meuAlbum() : null]);
  const abertas = (situacoes ?? []).filter((s) => s.aberto);
  // a equipe vê o cartão mesmo com a semana vazia (ou sem ser pessoa): a prévia (migração 20271216120000)
  if (!abertas.length || !pessoa) {
    const previa = perfil ? await situacoesDaPrevia() : [];
    if (!previa.length) return null;
    return (
      <section className="mb-6 flex items-center gap-4 rounded-lg border-2 border-dashed border-line-strong bg-surface-200 p-4">
        <Link href={abertas.length ? "/desafio?previa=1" : "/desafio"} aria-hidden tabIndex={-1} className="w-28 shrink-0 -rotate-2 sm:w-32">
          <Cartaz cartaz={previa[0].cartaz} funcao={previa[0].funcao} tamanho="mini" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h2 className="text-label">Desafio Publike: prévia da equipe</h2>
          <p className="text-body-sm text-ink-muted">
            Só a equipe vê. {abertas.length ? "O desafio da semana está no ar." : "Ainda não tem desafio no ar."} Simule
            a próxima situação de cada área e veja a nota que a IA daria.
          </p>
          <Link
            href={abertas.length ? "/desafio?previa=1" : "/desafio"}
            className="inline-flex min-h-10 items-center self-start rounded-pill bg-terra px-4 text-label text-on-terra hover:bg-terra-hover"
          >
            Simular
          </Link>
        </div>
      </section>
    );
  }
  const respondidas = new Map((album ?? []).map((a) => [a.situacao_id, a]));
  // só as áreas da pessoa (08/12/2026, Marcelo, Product Manager, com o cartaz da cozinha: "deveria ser aderente ao
  // campo de trabalho do usuario logado"): as do currículo e, depois, as que já jogou (a mais recente primeiro). A
  // situação é a primeira dessas que falta responder; respondeu as dela, o cartão some até a próxima segunda. Sem área
  // nenhuma (sem currículo e sem jogar), o convite para escolher a área, sem cartaz de área.
  const [doCurriculo, vagas] = await Promise.all([minhasAreas(), vagasDaPraca]);
  const jogadas = [...(album ?? [])].sort((a, b) => b.criada_em.localeCompare(a.criada_em)).map((a) => a.funcao);
  const areas = [...new Set([...doCurriculo, ...jogadas])];
  const falta = areas.map((f) => abertas.find((s) => s.funcao === f && !respondidas.has(s.id))).find(Boolean) ?? null;
  if (areas.length && !falta) return <JogarOutra areas={areas} jaRespondidas={[...respondidas.keys()]} />;
  const feita =
    abertas.find((s) => areas.includes(s.funcao) && respondidas.has(s.id)) ?? abertas.find((s) => respondidas.has(s.id));
  const nota = feita ? respondidas.get(feita.id)?.nota : null;
  // as vagas abertas da área (ou da praça toda, se a área tem poucas), na praça da pessoa
  const quantas = vagasNaFrase(vagas, falta?.funcao);
  const href = falta ? `/desafio?area=${falta.funcao}&topar=1` : "/desafio";
  return (
    // 07/12/2026, Marcelo: "empresas contratam gente com habilidades, prove as suas [...] mostre para os candidatos que
    // pretendentes tem muitos, e tem muitas vagas, as empresas querem as pessoas certas", e depois "os textos podem ser
    // melhores e o design também" e "jogar frango estranho não pega bem". A faixa escura da casa (bg-hero) com o cartaz
    // amarelo: o único cartão escuro da linha. A frase grande diz a concorrência e o que fazer; o número de vagas (da
    // área, ou da praça toda) mostra que vaga tem; o botão é o mesmo convite do /desafio ("Topar o desafio").
    <section className="mb-6 grid grid-cols-[7rem_1fr] items-center gap-x-4 gap-y-3 rounded-lg bg-hero p-4 text-on-hero shadow-card sm:grid-cols-[9rem_1fr] sm:gap-x-7 sm:gap-y-2.5 sm:p-6">
      <div className="col-span-2 row-start-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:col-span-1 sm:col-start-2">
        <h2 className="text-label text-on-hero-muted">Desafio Publike da semana</h2>
        {/* o motivo para jogar (07/12/2026, Marcelo: "adiciona uma label que vai para o currículo, quem contrata vê") */}
        <span
          title="As melhores respostas da semana ganham a figurinha dourada, que as empresas veem no seu currículo. A nota e a resposta só aparecem se você deixar."
          className="inline-flex items-center gap-1 rounded-pill bg-[linear-gradient(140deg,#f8d56b,#e8ad0f)] px-2.5 py-0.5 text-caption font-semibold text-[#3a2a00]"
        >
          <Star aria-hidden className="size-3.5 shrink-0 fill-current" />
          Vai para o currículo
        </span>
      </div>
      <Link href={href} aria-hidden tabIndex={-1} className="col-start-1 row-start-2 -rotate-3 sm:row-span-4 sm:row-start-1">
        <Cartaz cartaz={falta?.cartaz ?? "Qual é|a sua|área?"} funcao={falta?.funcao ?? abertas[0].funcao} tamanho="mini" />
      </Link>
      <p className="col-start-2 row-start-2 font-display text-[20px] leading-[1.15] font-bold text-balance sm:text-h2">
        {/* no computador, uma frase por linha */}
        <span className="sm:block">Muita gente quer a vaga.</span> <span className="sm:block">Mostre que a pessoa certa é você.</span>
      </p>
      <p className="col-span-2 row-start-3 text-body-sm text-on-hero-muted sm:col-span-1 sm:col-start-2 sm:text-body">
        {quantas ? (
          <>
            São <strong className="font-semibold text-on-hero">{quantas} abertas</strong> em {vagas?.praca} agora, e as
            empresas escolhem quem sabe resolver.
          </>
        ) : (
          "As empresas escolhem quem sabe resolver. Uma situação real, do dia a dia da sua área."
        )}
      </p>
      <div className="col-span-2 row-start-4 flex flex-col gap-2 sm:col-span-1 sm:col-start-2 sm:flex-row sm:items-center sm:gap-4 sm:pt-1">
        <Link
          href={href}
          className="inline-flex min-h-11 items-center justify-center rounded-pill bg-ipe px-6 text-label text-on-ipe transition-opacity hover:opacity-90"
        >
          {falta ? "Topar o desafio" : "Escolher a minha área"}
        </Link>
        <span className="text-center text-body-sm text-on-hero-muted sm:text-left">
          {feita ? (
            nota != null ? (
              <>
                Você tirou <strong className="font-semibold text-on-hero tabular-nums">{notaComVirgula(nota)}</strong> em{" "}
                {funcaoNaFrase(feita.funcao)}.
              </>
            ) : (
              `Você já jogou ${funcaoNaFrase(feita.funcao)}.`
            )
          ) : (
            "Leva 3 minutos."
          )}
        </span>
      </div>
    </section>
  );
}

/**
 * Quem já jogou a da semana da sua área (11/12/2026, o banco de situações): os pontos da semana e o "Jogar outra", para o
 * treino. Sem situação para treinar e sem pontos, o cartão some até a próxima segunda.
 */
async function JogarOutra({ areas, jaRespondidas }: { areas: string[]; jaRespondidas: string[] }) {
  const [banco, pontos, cartas] = await Promise.all([situacoesDoBanco(), meusPontos(), minhasCartas()]);
  const feitas = new Set([...jaRespondidas, ...(cartas ?? []).map((c) => c.situacao_id)]);
  const paraTreinar = (banco ?? []).filter((s) => !s.da_semana && areas.includes(s.funcao) && !feitas.has(s.id));
  if (!paraTreinar.length && !pontos?.semana) return null;
  return (
    <section className="mb-6 flex flex-col gap-3 rounded-lg bg-hero p-4 text-on-hero shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-label text-on-hero-muted">Desafio Publike</h2>
        <p className="text-body">
          Você já jogou a situação da semana.
          {pontos?.semana ? (
            <>
              {" "}
              São <strong className="font-semibold tabular-nums">{pontos.semana} pontos</strong> nesta semana.
            </>
          ) : null}
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {paraTreinar.length > 0 && (
          <Link
            href={`/desafio?area=${paraTreinar[0].funcao}#para-treinar`}
            className="inline-flex min-h-11 items-center justify-center rounded-pill bg-ipe px-6 text-label text-on-ipe transition-opacity hover:opacity-90"
          >
            Jogar outra
          </Link>
        )}
        <Link
          href="/desafio#ranking"
          className="inline-flex min-h-11 items-center justify-center rounded-pill px-4 text-label text-on-hero underline-offset-2 hover:underline"
        >
          Ver o ranking
        </Link>
      </div>
    </section>
  );
}
