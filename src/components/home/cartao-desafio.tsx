import Link from "next/link";
import { Cartaz } from "@/components/desafio/pecas";
import { obterMeuPerfil } from "@/lib/dados";
import { notaComVirgula } from "@/lib/desafio";
import { meuAlbum, minhaArea, situacoesDaPrevia, situacoesDaSemana } from "@/lib/servidor/desafio-dados";

/**
 * O "Desafio da semana" no alto da linha de quem procura trabalho (Desafio Publike, claude/plano-desafio-resolve-ai.md): o
 * cartaz da primeira situação que falta responder. Respondeu todas, some até a próxima segunda. Sem a migração ou fora
 * da semana, nada.
 */
export async function CartaoDoDesafio() {
  const perfil = await obterMeuPerfil().catch(() => null);
  const [situacoes, album] = await Promise.all([situacoesDaSemana(), perfil?.tipo === "pessoa" ? meuAlbum() : null]);
  const abertas = (situacoes ?? []).filter((s) => s.aberto);
  // a equipe vê o cartão mesmo com a semana vazia (ou sem ser pessoa): a prévia (migração 20271216120000)
  if (!abertas.length || perfil?.tipo !== "pessoa") {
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
            a próxima situação de cada função e veja a nota que a IA daria.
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
  // primeiro a da área da pessoa (pelo currículo), depois a primeira que falta
  const area = await minhaArea();
  const falta =
    abertas.find((s) => s.funcao === area && !respondidas.has(s.id)) ?? abertas.find((s) => !respondidas.has(s.id));
  if (!falta) return null;
  const feitas = abertas.filter((s) => respondidas.has(s.id));
  return (
    <section className="mb-6 flex items-center gap-4 rounded-lg border border-line bg-surface-200 p-4 shadow-card">
      <Link href={`/desafio?area=${falta.funcao}&topar=1`} aria-hidden tabIndex={-1} className="w-28 shrink-0 -rotate-2 sm:w-32">
        <Cartaz cartaz={falta.cartaz} funcao={falta.funcao} tamanho="mini" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h2 className="text-label">Desafio Publike da semana</h2>
        <p className="text-body-sm text-ink-muted">
          {feitas.length
            ? `Sua nota em ${feitas[0].titulo.toLowerCase()}: ${notaComVirgula(respondidas.get(feitas[0].id)?.nota)}. Falta ${falta.titulo.toLowerCase()}.`
            : "Conte em 1 minuto o que você faria. A nota sai na hora, e as melhores ganham a dourada no currículo."}
        </p>
        <Link
          href={`/desafio?area=${falta.funcao}&topar=1`}
          className="inline-flex min-h-10 items-center self-start rounded-pill bg-terra px-4 text-label text-on-terra hover:bg-terra-hover"
        >
          Responder
        </Link>
      </div>
    </section>
  );
}
