import {
  Clock,
  History,
  MessageCircleQuestion,
  MessageSquareText,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AcoesModeracaoAnuncio, AgendarRemocao, ReabrirDenuncias, type RemocaoAgendada } from "@/components/admin/acoes-anuncio";
import { AcoesDenunciaConversa } from "@/components/admin/acoes-denuncia-conversa";
import { ConversaModeracao } from "@/components/conversa-moderacao";
import { conversasDaModeracao, explicacoesPendentes } from "@/lib/servidor/conversa-moderacao";
import { AcoesModeracaoAvaliacao } from "@/components/admin/acoes-avaliacao";
import { AcoesModeracaoComentario, AcoesModeracaoRecado, RevisarFilaAgora } from "@/components/admin/acoes-recado";
import { Estrelas } from "@/components/avaliacoes";
import { SeloStatus } from "@/components/admin/ui";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { Selo, Vazio } from "@/components/ui/basicos";
import { filaDaModeracao, filaDeAvaliacoes, filaDeComentarios, filaDeRecados } from "@/lib/admin/dados";
import { CATEGORIAS_IA } from "@/lib/admin/textos";
import { MOTIVOS_DENUNCIA } from "@/lib/constantes";
import { formatarLugar, primeiro, tempoRelativo, urlDaFotoRecado } from "@/lib/formato";
import { acessoDaEquipe } from "@/lib/supabase/admin";
import { agoraDaRequisicao } from "@/lib/tempo";

export const metadata: Metadata = { title: "Denúncias" };

const NOME_MOTIVO: Record<string, string> = Object.fromEntries(MOTIVOS_DENUNCIA.map((m) => [m.valor, m.nome]));

// sub-abas: o que cada fila tem para uma pessoa olhar; "Esperando a IA" junta o que a revisão não pegou
const ABAS = [
  { id: "anuncios", nome: "Anúncios", icone: Tag },
  // a denúncia de uma pessoa pela conversa do site ou pelo WhatsApp do Publike (migração 20271102120000)
  { id: "conversas", nome: "Conversas", icone: MessagesSquare },
  { id: "avaliacoes", nome: "Avaliações", icone: Star },
  { id: "recados", nome: "Recados", icone: MessageSquareText },
  { id: "comentarios", nome: "Comentários", icone: MessageCircleQuestion },
  { id: "esperando", nome: "Esperando a IA", icone: Clock },
  // o que já foi decidido (migração 20270527120000)
  { id: "historico", nome: "Histórico", icone: History },
] as const;
type Aba = (typeof ABAS)[number]["id"];

export default function Denuncias({ searchParams }: PageProps<"/admin/denuncias">) {
  return (
    <>
      <p className="mb-6 max-w-3xl text-body text-ink-muted">
        Anúncios com denúncias abertas, os que a IA tirou do ar e os que ela não conseguiu revisar, e as avaliações e os
        recados que precisam de uma pessoa. Com três denúncias de pessoas diferentes, de contas com pelo menos 3 dias, o
        anúncio sai do ar sozinho até alguém decidir. Denúncias de contas mais novas aparecem aqui, mas sozinhas não
        tiram do ar.
      </p>
      <Suspense fallback={<EsqueletoLista />}>
        {searchParams.then((sp) => {
          const pedida = primeiro(sp.aba);
          const aba = ABAS.some((a) => a.id === pedida) ? (pedida as Aba) : null;
          return <Conteudo pedida={aba} />;
        })}
      </Suspense>
    </>
  );
}

function SubAbas({ ativa, numeros }: { ativa: Aba; numeros: Record<Aba, number> }) {
  return (
    <nav aria-label="Moderação" className="sem-barra -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {ABAS.map(({ id, nome, icone: Icone }) => {
        const atual = id === ativa;
        const n = numeros[id];
        return (
          <Link
            key={id}
            href={`/admin/denuncias?aba=${id}`}
            scroll={false}
            aria-current={atual ? "page" : undefined}
            className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-pill border px-3.5 text-label transition-colors ${
              atual
                ? "border-ink bg-ink text-surface-100"
                : "border-line bg-surface-300 text-ink hover:border-line-strong"
            }`}
          >
            <Icone aria-hidden className="size-4" />
            {nome}
            {n > 0 && (
              <span
                className={`rounded-pill px-1.5 text-caption tabular-nums ${
                  id === "esperando" ? "bg-danger text-on-terra" : atual ? "bg-surface-100 text-ink" : "bg-surface-100"
                }`}
              >
                {n}
                <span className="sr-only"> para olhar</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

async function Conteudo({ pedida }: { pedida: Aba | null }) {
  const acesso = await acessoDaEquipe("/admin/denuncias");
  if (!acesso) notFound();
  const [fila, todasAvaliacoes, todosRecados, comentarios, agora, denunciasConversa] = await Promise.all([
    filaDaModeracao(acesso.cliente),
    filaDeAvaliacoes(acesso.cliente),
    filaDeRecados(acesso.cliente),
    filaDeComentarios(acesso.cliente),
    agoraDaRequisicao(),
    // sem a migração 20271102120000, a aba fica vazia
    acesso.cliente
      .rpc("admin_denuncias_conversa", { p_status: "todas" })
      .then(({ data, error }) => (error || !Array.isArray(data) ? [] : (data as unknown as DenunciaConversa[]))),
  ]);
  // a conversa com quem publicou (migração 20270405120000): a dos anúncios da fila e os removidos que pedem resposta
  const [conversas, pendentes, agendadas] = await Promise.all([
    conversasDaModeracao(acesso.cliente, fila.map((f) => f.anuncio_id)),
    explicacoesPendentes(acesso.cliente),
    // a remoção agendada (migração 20270525120000; sem ela, nada aparece)
    fila.length
      ? acesso.cliente
          .rpc("remocoes_agendadas", { p_anuncios: fila.map((f) => f.anuncio_id) })
          .then(({ data }) => new Map(((data ?? []) as (RemocaoAgendada & { anuncio_id: string })[]).map((r) => [r.anuncio_id, r])))
      : Promise.resolve(new Map<string, RemocaoAgendada & { anuncio_id: string }>()),
  ]);
  const conversasPendentes = await conversasDaModeracao(
    acesso.cliente,
    pendentes.map((p) => p.anuncio_id),
  );
  const esperando = (s: string) => s === "esperando_ia";
  const avaliacoes = todasAvaliacoes.filter((a) => !esperando(a.situacao));
  const recados = todosRecados.filter((r) => !esperando(r.situacao));
  const avaliacoesEsperando = todasAvaliacoes.filter((a) => esperando(a.situacao));
  const recadosEsperando = todosRecados.filter((r) => esperando(r.situacao));
  const conversasAbertas = denunciasConversa.filter((d) => d.status === "aberta");
  const numeros: Record<Aba, number> = {
    anuncios: fila.length + pendentes.length,
    conversas: conversasAbertas.length,
    avaliacoes: avaliacoes.length,
    recados: recados.length,
    comentarios: comentarios.length,
    esperando: avaliacoesEsperando.length + recadosEsperando.length,
    historico: 0,
  };
  // sem aba no endereço: a primeira com alguma coisa (o que espera a IA primeiro, porque está escondido)
  const aba: Aba =
    pedida ??
    (numeros.esperando
      ? "esperando"
      : ((["anuncios", "conversas", "avaliacoes", "recados", "comentarios"] as const).find((a) => numeros[a] > 0) ?? "anuncios"));

  return (
    <div className="flex flex-col gap-6">
      <SubAbas ativa={aba} numeros={numeros} />
      {aba === "anuncios" && (
        <section className="flex flex-col gap-4">
          <h2 className="text-h3">Anúncios</h2>
          {pendentes.length > 0 && (
            <div className="flex flex-col gap-3">
              <h3 className="text-label">Removidos com explicação de quem publicou</h3>
              <ul className="flex flex-col gap-4">
                {pendentes.map((p) => (
                  <li
                    key={p.anuncio_id}
                    className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card sm:p-5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <SeloStatus status="removido" />
                      <Selo variante="aviso">
                        <MessageSquareText aria-hidden />
                        Quem publicou explicou
                      </Selo>
                    </div>
                    <h2 className="text-h3">
                      <Link href={`/admin/anuncios/${p.anuncio_id}`} className="underline-offset-2 hover:underline">
                        {p.titulo}
                      </Link>
                    </h2>
                    <p className="text-body-sm text-ink-muted">
                      Por{" "}
                      {acesso.admin ? (
                        <Link href={`/admin/usuarios/${p.autor_id}`} className="underline">
                          {p.autor_nome}
                        </Link>
                      ) : (
                        p.autor_nome
                      )}{" "}
                      · {formatarLugar(p.bairro, p.cidade)} · escreveu {tempoRelativo(p.ultima, agora)}
                    </p>
                    {p.nota_moderacao && (
                      <p className="rounded-md bg-surface-300 p-3 text-body-sm">Motivo da remoção: {p.nota_moderacao}</p>
                    )}
                    <ConversaModeracao
                      anuncioId={p.anuncio_id}
                      mensagens={conversasPendentes.get(p.anuncio_id) ?? []}
                      lado="equipe"
                      status="removido"
                    />
                    <div className="border-t border-line pt-3">
                      <AcoesModeracaoAnuncio anuncioId={p.anuncio_id} status="removido" />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {fila.length === 0 && pendentes.length > 0 ? null : fila.length === 0 ? (
            <Vazio icone={ShieldCheck} titulo="Nenhuma denúncia aberta">
              Tudo em ordem por aqui.
            </Vazio>
          ) : (
            <ul className="flex flex-col gap-4">
              {fila.map((item) => (
                <li
                  key={item.anuncio_id}
                  className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card sm:p-5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <SeloStatus status={item.status} />
                    {item.denuncias_abertas > 0 && (
                      <Selo variante="aviso">
                        {item.denuncias_abertas} {item.denuncias_abertas === 1 ? "denúncia" : "denúncias"}
                      </Selo>
                    )}
                    {item.ia_retido && (
                      <Selo variante="aviso">
                        <Sparkles aria-hidden />
                        Retido pela IA
                      </Selo>
                    )}
                    {item.ia_falhou && (
                      <Selo variante="contorno">
                        <Sparkles aria-hidden />A IA não conseguiu revisar
                      </Selo>
                    )}
                    {conversas.get(item.anuncio_id)?.at(-1)?.de === "autor" && (
                      <Selo variante="aviso">
                        <MessageSquareText aria-hidden />
                        Quem publicou explicou
                      </Selo>
                    )}
                  </div>
                  <h2 className="text-h3">
                    <Link href={`/admin/anuncios/${item.anuncio_id}`} className="underline-offset-2 hover:underline">
                      {item.titulo}
                    </Link>
                  </h2>
                  <p className="text-body-sm text-ink-muted">
                    Por{" "}
                    {acesso.admin ? (
                      <Link href={`/admin/usuarios/${item.autor_id}`} className="underline">
                        {item.autor_nome}
                      </Link>
                    ) : (
                      item.autor_nome
                    )}{" "}
                    · {formatarLugar(item.bairro, item.cidade)} · publicado {tempoRelativo(item.criado_em, agora)}
                  </p>
                  {item.ia_falhou && (
                    <p className="rounded-md bg-surface-300 p-3 text-body-sm">
                      O anúncio continua no ar, mas ninguém conferiu o texto. Leia e, se estiver tudo certo, marque como
                      revisado.
                    </p>
                  )}
                  {item.ia_retido && (
                    <div className="flex flex-col gap-2 rounded-md bg-terra-soft p-3 text-body-sm">
                      <div className="flex flex-wrap gap-2">
                        {item.ia_categorias.map((c) => (
                          <Selo key={c} variante="contorno">
                            {CATEGORIAS_IA[c] ?? c}
                          </Selo>
                        ))}
                      </div>
                      {item.ia_explicacao && <p>IA: {item.ia_explicacao}</p>}
                    </div>
                  )}
                  {item.motivos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {item.motivos.map((m) => (
                        <Selo key={m} variante="contorno">
                          {NOME_MOTIVO[m] ?? m}
                        </Selo>
                      ))}
                    </div>
                  )}
                  {item.detalhes.length > 0 && (
                    <ul className="flex flex-col gap-2">
                      {item.detalhes.map((d, i) => (
                        <li key={i} className="rounded-md bg-surface-300 p-3 text-body-sm">
                          “{d}”
                        </li>
                      ))}
                    </ul>
                  )}
                  <ConversaModeracao
                    anuncioId={item.anuncio_id}
                    mensagens={conversas.get(item.anuncio_id) ?? []}
                    lado="equipe"
                    status={item.status}
                  />
                  <div className="border-t border-line pt-3">
                    <AcoesModeracaoAnuncio
                      anuncioId={item.anuncio_id}
                      status={item.status}
                      denunciasAbertas={item.denuncias_abertas}
                      iaFalhou={item.ia_falhou}
                    />
                  </div>
                  {item.status !== "removido" && (
                    <div className="border-t border-line pt-3">
                      <AgendarRemocao anuncioId={item.anuncio_id} agendada={agendadas.get(item.anuncio_id) ?? null} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {aba === "conversas" && (
        <DenunciasDasConversas
          abertas={conversasAbertas}
          decididas={denunciasConversa.filter((d) => d.status !== "aberta").slice(0, 15)}
          admin={acesso.admin}
          agora={agora}
        />
      )}

      {aba === "esperando" && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-h3">Esperando a IA</h2>
            <p className="mt-1 max-w-3xl text-body-sm text-ink-muted">
              Recados e avaliações que estão na fila da IA há mais de 15 minutos. Enquanto esperam, só quem escreveu vê.
              Normalmente a IA libera em segundos: se eles param aqui, a revisão não está rodando no site publicado
              (confira a chave do servidor e a chave da IA na hospedagem). Dá para liberar ou remover à mão.
            </p>
          </div>
          {acesso.admin && numeros.esperando > 0 && <RevisarFilaAgora />}
          {numeros.esperando === 0 ? (
            <Vazio icone={ShieldCheck} titulo="Nada esperando a IA">
              A revisão está em dia.
            </Vazio>
          ) : (
            <>
              {recadosEsperando.length > 0 && (
                <ListaDeRecados recados={recadosEsperando} admin={acesso.admin} agora={agora} />
              )}
              {avaliacoesEsperando.length > 0 && (
                <ListaDeAvaliacoes avaliacoes={avaliacoesEsperando} admin={acesso.admin} agora={agora} />
              )}
            </>
          )}
        </section>
      )}

      {aba === "avaliacoes" && (
        <section id="avaliacoes" className="flex scroll-mt-24 flex-col gap-4">
          <div>
            <h2 className="text-h3">Avaliações</h2>
            <p className="mt-1 max-w-3xl text-body-sm text-ink-muted">
              Textos que a IA reteve (ofensa, ameaça, discriminação, dados pessoais), que ela não conseguiu revisar ou
              que o profissional denunciou. Publicar tira a advertência que a IA deu; remover mantém. Em caso grave ou
              repetido, suspenda ou bana a conta de quem escreveu.
            </p>
          </div>
          {avaliacoes.length === 0 ? (
            <Vazio icone={ShieldCheck} titulo="Nenhuma avaliação para revisar" />
          ) : (
            <ListaDeAvaliacoes avaliacoes={avaliacoes} admin={acesso.admin} agora={agora} />
          )}
        </section>
      )}

      {aba === "recados" && (
        <section id="recados" className="flex scroll-mt-24 flex-col gap-4">
          <div>
            <h2 className="text-h3">Posts</h2>
            <p className="mt-1 max-w-3xl text-body-sm text-ink-muted">
              Recados da linha do tempo que a IA reteve, que ela não conseguiu revisar ou que receberam denúncia. Com
              três denúncias de contas com pelo menos 3 dias, o recado sai do ar sozinho até alguém decidir. Remover
              tira de todo lugar e avisa quem escreveu com o motivo.
            </p>
          </div>
          {recados.length === 0 ? (
            <Vazio icone={ShieldCheck} titulo="Nenhum post para revisar" />
          ) : (
            <ListaDeRecados recados={recados} admin={acesso.admin} agora={agora} />
          )}
        </section>
      )}

      {aba === "historico" && <Historico cliente={acesso.cliente} agora={agora} />}
      {aba === "comentarios" && (
        <section id="comentarios" className="flex scroll-mt-24 flex-col gap-4">
          <div>
            <h2 className="text-h3">Comentários das vagas</h2>
            <p className="mt-1 max-w-3xl text-body-sm text-ink-muted">
              Comentários que a IA reteve, que ela não conseguiu revisar, que receberam denúncia ou que quem publicou
              escondeu. Com três denúncias, o comentário sai do ar até alguém decidir. Liberar põe no ar (e as
              denúncias ficam improcedentes); remover tira de vez.
            </p>
          </div>
          {comentarios.length === 0 ? (
            <Vazio icone={ShieldCheck} titulo="Nenhum comentário para revisar" />
          ) : (
            <ListaDeComentarios comentarios={comentarios} admin={acesso.admin} agora={agora} />
          )}
        </section>
      )}
    </div>
  );
}

type ItemComentario = Awaited<ReturnType<typeof filaDeComentarios>>[number];

function ListaDeComentarios({
  comentarios,
  admin,
  agora,
}: {
  comentarios: ItemComentario[];
  admin: boolean;
  agora: number;
}) {
  return (
    <ul className="flex flex-col gap-4">
      {comentarios.map((c) => (
        <li
          key={c.comentario_id}
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card sm:p-5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Selo variante={c.situacao === "retido" ? "aviso" : "contorno"}>
              {c.situacao === "retido"
                ? "Fora do ar"
                : c.situacao === "escondido"
                  ? "Escondido por quem publicou"
                  : c.situacao === "denunciado"
                    ? "No ar, com denúncia"
                    : "A IA não conseguiu revisar"}
            </Selo>
            {c.denuncias_abertas > 0 && (
              <Selo variante="aviso">
                {c.denuncias_abertas} {c.denuncias_abertas === 1 ? "denúncia" : "denúncias"}
              </Selo>
            )}
          </div>
          <p className="text-body-sm text-ink-muted">
            De{" "}
            {admin ? (
              <Link href={`/admin/usuarios/${c.autor_id}`} className="underline">
                {c.autor_nome}
              </Link>
            ) : (
              c.autor_nome
            )}{" "}
            · na vaga{" "}
            <Link href={`/anuncio/${c.anuncio_id}#comentario-${c.comentario_id}`} className="underline">
              {c.anuncio_titulo}
            </Link>{" "}
            · {tempoRelativo(c.criado_em, agora)}
          </p>
          <blockquote className="rounded-md bg-surface-300 p-3 text-body whitespace-pre-line">“{c.texto}”</blockquote>
          {(c.ia_categorias.length > 0 || c.ia_explicacao) && (
            <div className="flex flex-col gap-2 rounded-md bg-terra-soft p-3 text-body-sm">
              <div className="flex flex-wrap gap-2">
                {c.ia_categorias.map((x) => (
                  <Selo key={x} variante="contorno">
                    {CATEGORIAS_IA[x] ?? x}
                  </Selo>
                ))}
              </div>
              {c.ia_explicacao && <p>IA: {c.ia_explicacao}</p>}
            </div>
          )}
          {c.motivos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {c.motivos.map((m) => (
                <Selo key={m} variante="contorno">
                  {NOME_MOTIVO[m] ?? m}
                </Selo>
              ))}
            </div>
          )}
          <div className="border-t border-line pt-3">
            <AcoesModeracaoComentario id={c.comentario_id} />
          </div>
        </li>
      ))}
    </ul>
  );
}

type ItemAvaliacao = Awaited<ReturnType<typeof filaDeAvaliacoes>>[number];
type ItemRecado = Awaited<ReturnType<typeof filaDeRecados>>[number];

function ListaDeAvaliacoes({
  avaliacoes,
  admin,
  agora,
}: {
  avaliacoes: ItemAvaliacao[];
  admin: boolean;
  agora: number;
}) {
  return (
    <ul className="flex flex-col gap-4">
      {avaliacoes.map((a) => (
        <li
          key={`${a.avaliacao_id}-${a.parte}`}
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card sm:p-5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Selo variante={a.situacao === "retida" ? "aviso" : "contorno"}>
              {a.situacao === "retida"
                ? "Retida pela IA"
                : a.situacao === "denunciada"
                  ? "Denunciada pelo profissional"
                  : a.situacao === "esperando_ia"
                    ? "Esperando a IA"
                    : "A IA não conseguiu revisar"}
            </Selo>
            <Selo variante="contorno">{a.parte === "resposta" ? "Resposta do profissional" : "Comentário"}</Selo>
            {a.escritor_advertencias > 0 && (
              <Selo variante="perigo">
                {a.escritor_advertencias} {a.escritor_advertencias === 1 ? "advertência" : "advertências"}
              </Selo>
            )}
          </div>
          <p className="flex flex-wrap items-center gap-2 text-body-sm text-ink-muted">
            <Estrelas nota={a.nota} tamanho={14} />
            {a.titulo_servico} · de{" "}
            {admin ? (
              <Link href={`/admin/usuarios/${a.escritor_id}`} className="underline">
                {a.escritor_nome}
              </Link>
            ) : (
              a.escritor_nome
            )}{" "}
            {a.parte === "resposta" ? "(o profissional)" : `para ${a.profissional_nome}`} ·{" "}
            {tempoRelativo(a.criado_em, agora)}
          </p>
          {a.texto && (
            <blockquote className="rounded-md bg-surface-300 p-3 text-body whitespace-pre-line">“{a.texto}”</blockquote>
          )}
          {(a.ia_categorias.length > 0 || a.ia_explicacao) && a.situacao === "retida" && (
            <div className="flex flex-col gap-2 rounded-md bg-terra-soft p-3 text-body-sm">
              <div className="flex flex-wrap gap-2">
                {a.ia_categorias.map((c) => (
                  <Selo key={c} variante="contorno">
                    {CATEGORIAS_IA[c] ?? c}
                  </Selo>
                ))}
              </div>
              {a.ia_explicacao && <p>IA: {a.ia_explicacao}</p>}
            </div>
          )}
          {a.motivo_denuncia && (
            <p className="rounded-md bg-surface-300 p-3 text-body-sm">Profissional: “{a.motivo_denuncia}”</p>
          )}
          <div className="flex flex-wrap items-start justify-between gap-3 border-t border-line pt-3">
            <AcoesModeracaoAvaliacao id={a.avaliacao_id} parte={a.parte === "resposta" ? "resposta" : "comentario"} />
            {admin && (
              <Link
                href={`/admin/usuarios/${a.escritor_id}`}
                className="text-label text-danger underline-offset-2 hover:underline"
              >
                Suspender ou banir quem escreveu
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ListaDeRecados({ recados, admin, agora }: { recados: ItemRecado[]; admin: boolean; agora: number }) {
  return (
    <ul className="flex flex-col gap-4">
      {recados.map((r) => {
        const foto = urlDaFotoRecado(r.foto);
        return (
          <li
            key={r.recado_id}
            className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card sm:p-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Selo variante={r.situacao === "retido" ? "aviso" : "contorno"}>
                {r.situacao === "retido"
                  ? "Fora do ar"
                  : r.situacao === "denunciado"
                    ? "No ar, com denúncia"
                    : r.situacao === "esperando_ia"
                      ? "Esperando a IA (só quem escreveu vê)"
                      : "A IA não conseguiu revisar"}
              </Selo>
              {r.denuncias_abertas > 0 && (
                <Selo variante="aviso">
                  {r.denuncias_abertas} {r.denuncias_abertas === 1 ? "denúncia" : "denúncias"}
                </Selo>
              )}
            </div>
            <p className="text-body-sm text-ink-muted">
              De{" "}
              {admin ? (
                <Link href={`/admin/usuarios/${r.autor_id}`} className="underline">
                  {r.autor_nome}
                </Link>
              ) : (
                r.autor_nome
              )}{" "}
              · {formatarLugar(r.bairro, r.cidade)} · {tempoRelativo(r.criado_em, agora)}
              {r.anuncio_titulo && ` · cita “${r.anuncio_titulo}”`}
            </p>
            <blockquote className="rounded-md bg-surface-300 p-3 text-body whitespace-pre-line">“{r.texto}”</blockquote>
            {foto && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto} alt="Foto do post" className="max-h-48 w-fit rounded-md object-cover" />
            )}
            {(r.ia_categorias.length > 0 || r.ia_explicacao) && (
              <div className="flex flex-col gap-2 rounded-md bg-terra-soft p-3 text-body-sm">
                <div className="flex flex-wrap gap-2">
                  {r.ia_categorias.map((c) => (
                    <Selo key={c} variante="contorno">
                      {CATEGORIAS_IA[c] ?? c}
                    </Selo>
                  ))}
                </div>
                {r.ia_explicacao && <p>IA: {r.ia_explicacao}</p>}
              </div>
            )}
            {r.motivos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {r.motivos.map((m) => (
                  <Selo key={m} variante="contorno">
                    {NOME_MOTIVO[m] ?? m}
                  </Selo>
                ))}
              </div>
            )}
            {r.detalhes.map((t, i) => (
              <p key={i} className="rounded-md bg-surface-300 p-3 text-body-sm">
                “{t}”
              </p>
            ))}
            <div className="border-t border-line pt-3">
              <AcoesModeracaoRecado id={r.recado_id} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Histórico (migração 20270527120000): o que aconteceu com os anúncios na moderação nos últimos 30 dias.

type EventoDoHistorico = {
  em: string;
  acao: string;
  anuncio_id: string;
  quem: string;
  nota: string | null;
  horas: number | null;
  titulo: string;
  status: string;
  tipo: string;
  autor: string | null;
  denuncias: number;
  dispensadas: number;
  abertas: number;
  motivos: string[];
};

function oQueAconteceu(e: EventoDoHistorico) {
  switch (e.acao) {
    case "remover_anuncio":
      return "Removido";
    case "liberar_anuncio":
      return e.denuncias > 0 ? "Liberado, denúncias dispensadas" : "Liberado";
    case "agendar_remocao":
      return e.horas ? `Remoção agendada para ${e.horas >= 72 ? `${e.horas / 24} dias` : `${e.horas} h`} depois` : "Remoção agendada";
    case "cancelar_remocao":
      return "Remoção agendada cancelada";
    case "remocao_nao_precisou":
      return "Não precisou remover: os candidatos tiveram resposta";
    case "editar_anuncio":
      return "Texto corrigido";
    case "perguntar_anunciante":
      return "Pergunta a quem publicou";
    case "encerrar_repetido":
      return "Encerrado por ser repetido";
    case "reabrir_denuncias":
      return "Denúncias reabertas";
    case "retido_ia":
      return "Retido pela IA";
    default:
      return e.acao;
  }
}

const DIA_DO_HISTORICO = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const HORA_DO_HISTORICO = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

async function Historico({
  cliente,
  agora,
}: {
  cliente: NonNullable<Awaited<ReturnType<typeof acessoDaEquipe>>>["cliente"];
  agora: number;
}) {
  const { data, error } = await cliente.rpc("moderacao_historico", { p_dias: 30, p_limite: 200 });
  const eventos = (data ?? []) as unknown as EventoDoHistorico[];
  // por dia, o mais novo primeiro
  const dias = new Map<string, EventoDoHistorico[]>();
  for (const e of eventos) {
    const d = DIA_DO_HISTORICO.format(new Date(e.em));
    dias.set(d, [...(dias.get(d) ?? []), e]);
  }
  // o "Reabrir" só no evento mais novo de cada anúncio
  const ultimo = new Set<string>();
  const vistos = new Set<string>();
  for (const e of eventos) {
    if (!vistos.has(e.anuncio_id)) ultimo.add(`${e.anuncio_id}:${e.em}`);
    vistos.add(e.anuncio_id);
  }
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-h3">Histórico</h2>
        <p className="mt-1 max-w-3xl text-body-sm text-ink-muted">
          O que aconteceu com os anúncios na moderação nos últimos 30 dias: removidos, liberados, denúncias dispensadas,
          remoções agendadas, textos corrigidos, perguntas a quem publicou e o que a IA reteve. Dispensou sem querer? Use
          Reabrir: o anúncio volta para a fila.
        </p>
      </div>
      {error ? (
        <p className="text-body-sm text-danger">
          {error.code === "PGRST202"
            ? "Falta a migração 20270527120000_historico_da_moderacao.sql neste banco."
            : "Não deu para ler o histórico agora."}
        </p>
      ) : eventos.length === 0 ? (
        <Vazio icone={History} titulo="Nada na moderação nos últimos 30 dias" />
      ) : (
        [...dias].map(([dia, lista]) => (
          <div key={dia} className="flex flex-col gap-2">
            <h3 className="text-label first-letter:uppercase">{dia}</h3>
            <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface-200">
              {lista.map((e) => (
                <li key={`${e.anuncio_id}:${e.acao}:${e.em}`} className="flex flex-col gap-1.5 p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-body-sm tabular-nums text-ink-muted">{HORA_DO_HISTORICO.format(new Date(e.em))}</span>
                    <span className="text-label">{oQueAconteceu(e)}</span>
                    <span className="text-body-sm text-ink-muted">por {e.quem}</span>
                    <SeloStatus status={e.status} />
                  </div>
                  <p className="text-body">
                    <Link href={`/admin/anuncios/${e.anuncio_id}`} className="underline-offset-2 hover:underline">
                      {e.titulo}
                    </Link>
                    {e.autor && <span className="text-body-sm text-ink-muted"> · {e.autor}</span>}
                  </p>
                  {e.nota && <p className="text-body-sm break-words text-ink-muted">“{e.nota}”</p>}
                  {e.denuncias > 0 && (
                    <p className="text-body-sm text-ink-muted">
                      {e.denuncias === 1 ? "1 denúncia" : `${e.denuncias} denúncias`} (
                      {e.motivos.map((m) => NOME_MOTIVO[m] ?? m).join(", ")})
                      {e.abertas > 0 ? `, ${e.abertas} aberta${e.abertas > 1 ? "s" : ""}` : ""}
                    </p>
                  )}
                  {e.dispensadas > 0 && e.abertas === 0 && e.acao === "liberar_anuncio" && ultimo.has(`${e.anuncio_id}:${e.em}`) && (
                    <ReabrirDenuncias anuncioId={e.anuncio_id} quantas={e.dispensadas} />
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      {eventos.length >= 200 && (
        <p className="text-body-sm text-ink-muted">Mostrando os 200 mais recentes ({tempoRelativo(eventos.at(-1)!.em, agora)}).</p>
      )}
    </section>
  );
}

// --- Conversas (migração 20271102120000) ------------------------------------------------------------------------------

type DenunciaConversa = {
  id: number;
  /** "automatico": a mensagem de quem contrata pediu pagamento (o aviso de golpe no chat, migração 20271124120000) */
  canal: "site" | "whatsapp" | "automatico";
  motivo: string;
  motivo_nome: string;
  detalhes: string | null;
  status: "aberta" | "procedente" | "improcedente";
  nota: string | null;
  criado_em: string;
  analisada_em: string | null;
  denunciante: string | null;
  denunciante_nome: string | null;
  denunciado: string | null;
  denunciado_nome: string | null;
  anuncio_id: string | null;
  anuncio_titulo: string | null;
  whatsapp_conversa: string | null;
  whatsapp_nome: string | null;
  outras: number;
};

/** A pessoa, com o link para a conta (só no Admin com acesso aos usuários). */
function Pessoa({ id, nome, admin }: { id: string | null; nome: string | null; admin: boolean }) {
  if (!id) return <>{nome ?? "alguém sem conta"}</>;
  return admin ? (
    <Link href={`/admin/usuarios/${id}`} className="underline">
      {nome ?? "sem nome"}
    </Link>
  ) : (
    <>{nome ?? "sem nome"}</>
  );
}

function DenunciasDasConversas({
  abertas,
  decididas,
  admin,
  agora,
}: {
  abertas: DenunciaConversa[];
  decididas: DenunciaConversa[];
  admin: boolean;
  agora: number;
}) {
  const item = (d: DenunciaConversa) => (
    <li key={d.id} className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Selo variante={d.status === "aberta" ? "aviso" : d.status === "procedente" ? "perigo" : "contorno"}>
          {d.status === "aberta" ? "Aberta" : d.status === "procedente" ? "Procede" : "Não procede"}
        </Selo>
        <Selo variante="contorno">
          {d.canal === "whatsapp" ? "WhatsApp do Publike" : d.canal === "automatico" ? "Aviso automático do chat" : "Conversa do site"}
        </Selo>
        {d.motivo !== "outro" && <Selo variante="contorno">{d.motivo_nome}</Selo>}
        {d.outras > 0 && (
          <Selo variante="perigo">
            {d.outras === 1 ? "Mais 1 denúncia contra a mesma pessoa" : `Mais ${d.outras} denúncias contra a mesma pessoa`}
          </Selo>
        )}
      </div>
      <p className="text-body-sm">
        {d.canal === "automatico" ? (
          <>
            O Publike marcou uma mensagem de <Pessoa id={d.denunciado} nome={d.denunciado_nome} admin={admin} /> para
            um candidato: parece pedir pagamento. O candidato viu o aviso de golpe na conversa.
          </>
        ) : (
          <>
            <Pessoa id={d.denunciante} nome={d.denunciante_nome ?? d.whatsapp_nome} admin={admin} /> denunciou{" "}
            {d.denunciado ? (
              <Pessoa id={d.denunciado} nome={d.denunciado_nome} admin={admin} />
            ) : (
              "pelo WhatsApp (quem, está no relato)"
            )}
          </>
        )}
        {" · "}
        <span className="text-ink-muted">{tempoRelativo(d.criado_em, agora)}</span>
      </p>
      {d.anuncio_id && (
        <p className="text-body-sm">
          Vaga:{" "}
          <Link href={`/admin/anuncios/${d.anuncio_id}`} className="underline">
            {d.anuncio_titulo ?? "a vaga"}
          </Link>
        </p>
      )}
      {d.detalhes && <p className="rounded-md bg-surface-300 p-3 text-body-sm whitespace-pre-line">“{d.detalhes}”</p>}
      {d.whatsapp_conversa && (
        <p className="text-body-sm">
          <Link href={`/admin/whatsapp?aba=conversas&c=${d.whatsapp_conversa}`} className="underline">
            Abrir a conversa no WhatsApp
          </Link>
        </p>
      )}
      {d.nota && <p className="text-body-sm text-ink-muted">Nota da equipe: {d.nota}</p>}
      <div className="border-t border-line pt-3">
        <AcoesDenunciaConversa id={d.id} status={d.status} />
      </div>
    </li>
  );
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-h3">Conversas</h2>
        <p className="mt-1 max-w-3xl text-body-sm text-ink-muted">
          Denúncias de uma pessoa feitas na conversa do site ou pelo WhatsApp do Publike. A do WhatsApp passa a conversa
          para a equipe: responda em Admin › WhatsApp › Conversas. Quando a pessoa denunciada publicou a vaga da
          conversa, a vaga recebe a denúncia também, na aba Anúncios. O “Aviso automático do chat” é a mensagem de quem
          contrata que parece pedir pagamento (Pix, taxa, curso, uniforme, exame): no máximo um por conta por dia.
        </p>
      </div>
      {abertas.length === 0 ? (
        <Vazio icone={ShieldCheck} titulo="Nenhuma denúncia aberta nas conversas">
          Tudo em ordem por aqui.
        </Vazio>
      ) : (
        <ul className="flex flex-col gap-4">{abertas.map(item)}</ul>
      )}
      {decididas.length > 0 && (
        <details className="flex flex-col gap-3">
          <summary className="cursor-pointer text-label">As últimas decididas</summary>
          <ul className="mt-3 flex flex-col gap-4">{decididas.map(item)}</ul>
        </details>
      )}
    </section>
  );
}
