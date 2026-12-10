import { ChevronDown, Megaphone, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Selo, Vazio } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { STATUS_ANUNCIO } from "@/lib/constantes";
import { listarMeusAnuncios } from "@/lib/dados";
import { ateQuando, plural, semPrazo } from "@/lib/formato";
import { quemEsperaAConta } from "@/lib/servidor/quem-espera";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { agoraDaRequisicao } from "@/lib/tempo";
import type { MeuAnuncio, StatusAnuncio } from "@/lib/tipos";
import { CabecalhoDaPagina } from "../cabecalho-da-pagina";
import { AcoesAnuncio } from "@/components/painel/acoes";
import { ContrateiNaVaga } from "./contratei-na-vaga";
import { MenuDaVaga } from "../vagas/acoes-da-vaga";
import { CompartilharVaga } from "./compartilhar-vaga";

// As Vagas do painel simples (claude/plano-painel-simples-e-completo.md): cada vaga com quantos se candidataram,
// quantos esperam você e até quando fica no ar; "Ver candidatos" (a lista simples da vaga), "Compartilhar" e o resto
// (editar, pausar, encerrar, renovar, marcar como preenchida) no "⋯". As que saíram do ar, fechadas no fim.

const CINCO_DIAS = 5 * 24 * 3600e3;

type Linha = {
  a: MeuAnuncio;
  status: StatusAnuncio;
  esperam: number;
  podeRenovar: boolean;
  prazoDias: number | null;
  preenchida: boolean;
  /** quantas pessoas a vaga quer */
  quantas: number;
};

export async function VagasSimples({ contaId }: { contaId: string }) {
  const agora = await agoraDaRequisicao();
  const [anuncios, espera, extras] = await Promise.all([
    listarMeusAnuncios().catch((): MeuAnuncio[] => []),
    quemEsperaAConta().catch(() => null),
    // o prazo escolhido e a marcação de preenchida (o "⋯" da vaga)
    criarClienteServidor().then((c) =>
      c.from("anuncios").select("id, prazo_dias, preenchida_em, vagas").eq("autor_id", contaId).eq("tipo", "vaga"),
    ),
  ]);
  const extraDe = new Map((extras.data ?? []).map((e) => [e.id, e]));
  const esperamEm = new Map<string, number>();
  for (const e of espera ?? []) esperamEm.set(e.anuncio_id, (esperamEm.get(e.anuncio_id) ?? 0) + 1);

  const linhas: Linha[] = anuncios
    .filter((a) => a.tipo === "vaga")
    .map((a) => {
      const venceu = a.status === "ativo" && !semPrazo(a.expira_em) && Date.parse(a.expira_em) <= agora;
      const status = (venceu ? "expirado" : a.status in STATUS_ANUNCIO ? a.status : "ativo") as StatusAnuncio;
      const venceLogo = status === "ativo" && !semPrazo(a.expira_em) && Date.parse(a.expira_em) - agora < CINCO_DIAS;
      const extra = extraDe.get(a.id);
      return {
        a,
        status,
        esperam: esperamEm.get(a.id) ?? 0,
        podeRenovar: status === "expirado" || status === "encerrado" || venceLogo,
        prazoDias: extra ? extra.prazo_dias : 30,
        preenchida: Boolean(extra?.preenchida_em),
        quantas: Math.max(1, extra?.vagas ?? 1),
      };
    });
  // no ar (quem tem gente esperando primeiro), depois as preenchidas, as pausadas e as em análise; fora do ar, fechadas
  // no fim. A preenchida não conta como no ar (como no menu): não recebe candidatos novos
  const ordem = (l: Linha[]) =>
    [...l].sort((x, y) => y.esperam - x.esperam || Date.parse(y.a.criado_em) - Date.parse(x.a.criado_em));
  const ativas = ordem(linhas.filter((l) => l.status === "ativo" && !l.preenchida));
  const paradas = ordem(
    linhas.filter((l) => (l.status === "ativo" && l.preenchida) || ["pausado", "em_analise"].includes(l.status)),
  );
  const fora = ordem(linhas.filter((l) => ["expirado", "encerrado", "removido"].includes(l.status)));

  const publicar = (
    <BotaoLink href="/publicar" variante="primario" tamanho="sm">
      <Plus aria-hidden />
      Publicar vaga
    </BotaoLink>
  );

  if (!linhas.length) {
    return (
      <div className="flex flex-col gap-6">
        <CabecalhoDaPagina titulo="Vagas" />
        <Vazio icone={Megaphone} titulo="Nenhuma vaga ainda" acao={publicar}>
          Publique a primeira: leva uns minutos, e quem se candidatar aparece em Candidatos.
        </Vazio>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6" data-painel-simples>
      <CabecalhoDaPagina
        titulo="Vagas"
        descricao={
          ativas.length
            ? `${plural(ativas.length, "vaga no ar", "vagas no ar")}. Toque em Ver candidatos para chamar quem se candidatou.`
            : "Nenhuma vaga no ar agora. Reative uma vaga ou publique outra para receber candidatos."
        }
        acoes={publicar}
      />
      {[...ativas, ...paradas].length > 0 && (
        <ul className="flex flex-col gap-3">
          {[...ativas, ...paradas].map((l) => (
            <CartaoDaVaga key={l.a.id} l={l} />
          ))}
        </ul>
      )}
      {fora.length > 0 && (
        <details className="group rounded-lg border border-line bg-surface-200" open={!ativas.length && !paradas.length}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-label sm:px-5 [&::-webkit-details-marker]:hidden">
            Fora do ar
            <span className="font-semibold text-ink-muted">{fora.length}</span>
            <ChevronDown aria-hidden className="ml-auto size-5 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>
          <ul className="flex flex-col gap-3 border-t border-line p-3 sm:p-4">
            {fora.map((l) => (
              <CartaoDaVaga key={l.a.id} l={l} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function CartaoDaVaga({ l }: { l: Linha }) {
  const { a, status } = l;
  const noAr = status === "ativo" && !l.preenchida;
  const fatos: ReactNode[] = [
    plural(a.curtidas_total ?? 0, "se candidatou", "se candidataram"),
    l.esperam > 0 ? (
      <span key="esperam" className="font-semibold text-terra-text">
        {plural(l.esperam, "espera", "esperam")} você
      </span>
    ) : null,
    noAr ? `no ar ${ateQuando(a.expira_em)}` : null,
  ].filter(Boolean);
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="min-w-0 text-h3 break-words">{a.titulo}</h3>
        {l.preenchida && status === "ativo" ? (
          <Selo variante="aviso">Preenchida</Selo>
        ) : (
          <Selo variante={noAr ? "match" : status === "pausado" || status === "em_analise" ? "aviso" : "contorno"}>
            {STATUS_ANUNCIO[status]?.nome ?? status}
          </Selo>
        )}
      </div>
      <p className="text-body-sm text-ink-muted">
        {fatos.map((f, i) => (
          <span key={i}>
            {i > 0 && " · "}
            {f}
          </span>
        ))}
      </p>
      {/* tudo numa linha: Ver candidatos, compartilhar (só o ícone), o que muda a situação à vista, com o Contratei no
          lugar do Vaga preenchida (Marcelo, 10/12) e,
          no "⋯", ver como o candidato vê, editar e publicar parecida */}
      <AcoesAnuncio
        id={a.id}
        tipo="vaga"
        status={status}
        podeRenovar={l.podeRenovar}
        prazoDias={l.prazoDias}
        preenchida={l.preenchida}
        soSituacao
        contratei={<ContrateiNaVaga id={a.id} titulo={a.titulo} quantas={l.quantas} />}
        inicio={
          <>
            <BotaoLink href={`/painel/caixa?vaga=${a.id}`} tamanho="sm" variante={l.esperam ? "sucesso" : "secundario"}>
              Ver candidatos
            </BotaoLink>
            {noAr && <CompartilharVaga id={a.id} titulo={a.titulo} />}
          </>
        }
        fim={
          <MenuDaVaga
            id={a.id}
            titulo={a.titulo}
            status={status}
            podeRenovar={l.podeRenovar}
            prazoDias={l.prazoDias}
            preenchida={l.preenchida}
            simples
          />
        }
      />
    </li>
  );
}
