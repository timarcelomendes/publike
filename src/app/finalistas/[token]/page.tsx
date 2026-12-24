import { Eye, FileText, MapPin } from "lucide-react";
import Link from "@/components/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CurriculoResumo } from "@/components/curriculo-resumo";
import { AvaliarPeloLink } from "@/components/avaliacao/avaliar-pelo-link";
import { BotaoImprimir, RespostaDoCliente } from "@/components/finalistas/resposta-cliente";
import type { Competencia } from "@/lib/avaliacao-time";
import { SeloVerificado } from "@/components/selo-verificado";
import { Aviso, Avatar, Container, Esqueleto } from "@/components/ui/basicos";
import { MODO_DEMO } from "@/lib/config";
import { REGIMES } from "@/lib/constantes";
import { DECISOES_CLIENTE, lerDadosDoLink, lerMarca, type DadosDoLink, type FinalistaDoLink } from "@/lib/finalistas";
import { formatarLugar } from "@/lib/formato";
import { corLegivel } from "@/lib/marca";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { agoraDaRequisicao } from "@/lib/tempo";
import type { Regime } from "@/lib/tipos";

export const metadata: Metadata = { title: "Finalistas da vaga", robots: { index: false, follow: false } };

// A página que a agência manda ao cliente, ou a empresa ao gestor (sem conta, pelo link): os finalistas da vaga
// com o currículo (sem contato), as respostas e o parecer; quem recebe responde cada um.
// Dá para imprimir ou salvar em PDF (só o conteúdo, sem o topo e o rodapé do site).

export default function FinalistasDoCliente({ params }: PageProps<"/finalistas/[token]">) {
  return (
    <Container className="max-w-3xl py-8" data-imprimir>
      <Suspense fallback={<Esqueleto className="h-96 w-full rounded-lg" />}>
        {params.then(({ token }) => (
          <Conteudo token={token} />
        ))}
      </Suspense>
    </Container>
  );
}

async function Conteudo({ token }: { token: string }) {
  if (MODO_DEMO || !/^[0-9a-f]{64}$/.test(token)) return <LinkQueNaoVale />;
  // com o login de quem abriu: a própria agência vê a prévia (sem contar como o cliente abrindo)
  const supabase = await criarClienteServidor();
  const [{ data, error }, { data: marcaDoBanco }] = await Promise.all([
    supabase.rpc("finalistas_do_link", { p_token: token }),
    // com o Plano Agência (migração 20270408120000): a cor e a foto da Página de carreiras da agência
    supabase.rpc("marca_dos_finalistas", { p_token: token }),
  ]);
  if (error) {
    return (
      <Aviso tipo="alerta" titulo="Não deu para abrir a lista agora">
        Tente de novo em instantes.
      </Aviso>
    );
  }
  const d = lerDadosDoLink(data);
  if (!d) return <LinkQueNaoVale />;
  if (d.situacao === "expirado") {
    return (
      <Aviso tipo="alerta" titulo="Este link venceu">
        Peça um link novo para {d.agencia.nome}.
      </Aviso>
    );
  }
  if (d.situacao !== "valido" || !d.vaga) {
    return (
      <Aviso tipo="alerta" titulo="Esta lista não está mais disponível">
        Fale com {d.agencia.nome} para saber dos finalistas.
      </Aviso>
    );
  }
  const agora = await agoraDaRequisicao();
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" })
    .format(new Date(agora))
    .slice(0, 7);
  return <Lista d={d} token={token} hoje={hoje} marca={lerMarca(marcaDoBanco)} />;
}

function LinkQueNaoVale() {
  return (
    <Aviso tipo="alerta" titulo="Este link não vale">
      Confira se copiou o link inteiro ou peça um novo para quem mandou.
    </Aviso>
  );
}

function Lista({
  d,
  token,
  hoje,
  marca,
}: {
  d: DadosDoLink;
  token: string;
  hoje: string;
  marca: { cor: string | null; foto: string | null; plano: boolean } | null;
}) {
  const vaga = d.vaga!;
  const regime = vaga.regime && vaga.regime in REGIMES ? REGIMES[vaga.regime as Regime].nome : null;
  const n = d.finalistas.length;
  const ehAgencia = d.agencia.ehAgencia;
  return (
    <div className="flex flex-col gap-6">
      {d.previa && (
        <p data-nao-imprimir className="flex items-start gap-2 rounded-md bg-surface-300 px-4 py-3 text-body-sm">
          <Eye aria-hidden className="mt-0.5 size-4 shrink-0" />
          {ehAgencia
            ? "Você está vendo como o cliente vê. Só o cliente responde; as respostas dele aparecem no seu painel."
            : "Você está vendo como o gestor vê. Só quem recebe o link responde; as respostas aparecem no seu painel."}
        </p>
      )}
      <header
        className={`flex flex-col gap-4 border-b border-line pb-5 ${marca?.cor || marca?.foto ? "overflow-hidden rounded-lg border bg-surface-200 p-5 sm:p-6" : ""}`}
        style={marca?.cor && !marca.foto ? { borderTop: `6px solid ${marca.cor}` } : undefined}
      >
        {marca?.foto && (
          // a foto é da Página de carreiras da agência (Storage público), sem o otimizador de imagens
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={marca.foto}
            alt=""
            className="-mx-5 -mt-5 aspect-[4/1] w-[calc(100%+2.5rem)] max-w-none object-cover sm:-mx-6 sm:-mt-6 sm:w-[calc(100%+3rem)]"
            style={marca.cor ? { borderBottom: `4px solid ${marca.cor}` } : undefined}
          />
        )}
        <div className="flex items-center gap-3">
          <Avatar nome={d.agencia.nome} foto={d.agencia.foto} tamanho={48} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-label">
              {d.agencia.nome}
              {d.agencia.verificado && <SeloVerificado agencia={ehAgencia} />}
            </p>
            <p className="text-body-sm text-ink-muted">
              {ehAgencia ? "Seleção de candidatos" : "Finalistas para avaliar"}
            </p>
          </div>
        </div>
        <div>
          <p className="text-caption text-ink-muted uppercase">
            Finalistas{vaga.cliente ? ` para ${vaga.cliente}` : ""}
          </p>
          <h1
            className="mt-1 text-h1 break-words"
            style={marca?.cor ? { color: corLegivel(marca.cor) } : undefined}
          >
            {vaga.titulo}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden className="size-4" />
              {formatarLugar(vaga.bairro, vaga.cidade)}
            </span>
            {regime && <span>{regime}</span>}
            <span>{n === 1 ? "1 finalista" : `${n} finalistas`}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-body-sm text-ink-muted" data-nao-imprimir>
            Veja cada pessoa e responda “Quero entrevistar” ou “Não seguir”. A resposta vai na hora para{" "}
            {d.agencia.nome}, que cuida do contato e marca as entrevistas.
          </p>
          <BotaoImprimir />
        </div>
      </header>

      {n === 0 ? (
        <Aviso tipo="info" titulo="Nenhum finalista na lista agora">
          {d.agencia.nome} ainda está escolhendo. Volte a este link mais tarde.
        </Aviso>
      ) : (
        <ol className="flex flex-col gap-5">
          {d.finalistas.map((f, i) => (
            <Finalista
              key={f.id}
              f={f}
              numero={i + 1}
              token={token}
              hoje={hoje}
              previa={d.previa}
              remetente={ehAgencia ? "a agência" : d.agencia.nome}
              competencias={d.competencias}
              dossie={marca?.plano === true}
            />
          ))}
        </ol>
      )}

      <footer className="border-t border-line pt-4 text-caption text-ink-muted">
        <p>
          Lista enviada por {d.agencia.nome} pelo Publike. Os dados destes candidatos são para esta seleção: não repasse
          a outras pessoas nem use para outra finalidade (LGPD). Telefone e e-mail ficam com{" "}
          {ehAgencia ? "a agência" : d.agencia.nome}.
        </p>
      </footer>
    </div>
  );
}

function Finalista({
  f,
  numero,
  token,
  hoje,
  previa,
  remetente,
  competencias,
  dossie,
}: {
  f: FinalistaDoLink;
  /** com o Plano Agência: o link para o dossiê do finalista (migração 20270411120000) */
  dossie: boolean;
  competencias: Competencia[];
  numero: number;
  token: string;
  hoje: string;
  previa: boolean;
  /** "a agência" ou o nome da empresa */
  remetente: string;
}) {
  const decisao = f.decisao ? DECISOES_CLIENTE[f.decisao] : null;
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-line bg-surface-200 p-4 sm:p-6 print:break-inside-avoid print:border-line-strong">
      <div className="flex items-start gap-3">
        <span className="mt-1 text-label text-ink-muted tabular-nums">{numero}.</span>
        <Avatar nome={f.nome} foto={f.foto} tamanho={56} />
        <div className="min-w-0 flex-1">
          <h2 className="text-h3 break-words">{f.nome}</h2>
          <p className="text-body-sm text-ink-muted">{formatarLugar(f.bairro, f.cidade)}</p>
          {f.curriculo?.titulo && <p className="mt-1 text-body-sm">{f.curriculo.titulo}</p>}
        </div>
        {dossie && (
          <Link
            href={`/finalistas/${token}/${f.id}`}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-label underline underline-offset-2"
            data-nao-imprimir
          >
            <FileText aria-hidden className="size-4" />
            Ver o dossiê
          </Link>
        )}
      </div>

      {f.parecer && (
        <section className="flex flex-col gap-1.5 rounded-md bg-surface-300 p-4">
          <h3 className="text-caption text-ink-muted uppercase">
            {remetente === "a agência" ? "Parecer da agência" : "Parecer"}
          </h3>
          <p className="text-body whitespace-pre-line">{f.parecer}</p>
        </section>
      )}

      {f.curriculo ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-label">Currículo</h3>
          <CurriculoResumo curriculo={f.curriculo} linkPdf={null} hoje={hoje} />
        </section>
      ) : (
        <p className="text-body-sm text-ink-muted">Sem currículo preenchido no Publike.</p>
      )}

      {f.respostas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-label">Respostas às perguntas da vaga</h3>
          <dl className="flex flex-col gap-1.5 text-body-sm">
            {f.respostas.map((r) => (
              <div key={r.pergunta}>
                <dt className="text-ink-muted">{r.pergunta}</dt>
                <dd className="font-semibold">{r.resposta}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {!previa && (
        <div className="flex flex-col gap-4 border-t border-line pt-4">
          <RespostaDoCliente
            token={token}
            id={f.id}
            nome={f.nome}
            inicial={{ decisao: f.decisao, comentario: f.comentario, quem: f.quem }}
            remetente={remetente}
          />
          {competencias.length > 0 && (
            <AvaliarPeloLink token={token} id={f.id} nome={f.nome} competencias={competencias} />
          )}
        </div>
      )}
      {previa && (decisao || f.comentario) && (
        <p className="border-t border-line pt-4 text-body-sm">
          Resposta: <span className="font-semibold">{decisao?.nome ?? "sem resposta"}</span>
          {f.comentario ? ` · “${f.comentario}”` : ""}
        </p>
      )}
    </li>
  );
}
