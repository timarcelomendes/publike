import { ChevronDown, Download, ExternalLink, FileText, Heart, Sparkles } from "lucide-react";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LinkVoltar } from "@/components/painel/cabecalho-da-pagina";
import { RespostasDoCandidato } from "@/components/painel/respostas-candidato";
import { perguntasDoBanco, type Respostas } from "@/lib/vaga-extra";
import { QuadroIndicar } from "@/components/anuncio/indicar";
import { ComentariosNoPainel } from "@/components/painel/comentarios-no-painel";
import { ConquistasNoPainel } from "@/components/conquistas/conquistas-no-painel";
import { BotaoConversar } from "@/components/botao-conversar";
import { BotoesContato } from "@/components/contato";
import { linkDoMatch, mensagemComLink } from "@/lib/link-do-match";
import { CurriculoResumo } from "@/components/curriculo-resumo";
import { BotaoBloquear, DesfazerMatch } from "@/components/desfazer-match";
import { AcoesInteressado } from "@/components/painel/acoes";
import { EtapaDoCandidato } from "@/components/painel/etapa-candidato";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { MesaDeCandidatos } from "@/components/painel/mesa-candidatos";
import { CabecalhoDaVaga, OrdemPeloCopiloto, VistaDosCandidatos } from "@/components/painel/cabecalho-da-vaga";
import { AvisoDaModeracaoNaVaga } from "@/components/painel/vaga-na-moderacao";
import { ReservaDaVaga } from "@/components/painel/reserva-da-vaga";
import { AnterioresDaVaga } from "@/components/painel/anteriores-da-vaga";
import { LinhaDoCliente } from "@/components/painel/linha-do-cliente";
import { SoComSupabase } from "@/components/so-com-supabase";
import { Aviso, Avatar, Selo, Vazio } from "@/components/ui/basicos";
import { MODO_DEMO, SITE_URL } from "@/lib/config";
import {
  abaDaEtapa,
  ETAPAS_CANDIDATO,
  ehInteresse,
  esperaCurriculo,
  etapaQueVale,
  etapasDoTipo,
  motivoParaOutro,
  nomeMotivoDesfazer,
  STATUS_ANUNCIO,
  type EtapaCandidato,
} from "@/lib/constantes";
import {
  listarCurriculosDosInteressados,
  listarDesfeitosDoAnuncio,
  listarEtapasDosCandidatos,
  listarInteressados,
  listarMeusBloqueios,
  listarRespostasDosCandidatos,
  ajudaDaIADisponivel,
  obterAnuncio,
} from "@/lib/dados";
import { formatarLugar, formatarMesAno, rotuloConta, tempoRelativo } from "@/lib/formato";
import { minhasContratacoesPublicas } from "@/lib/dados-social";
import { ordemDoCopiloto } from "@/lib/servidor/copiloto";
import { empresasDosTrabalhos } from "@/lib/servidor/empresas";
import { saudeDasVagas } from "@/lib/servidor/saude";
import { montarCaixa } from "@/lib/servidor/caixa";
import { exigirUsuario } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { agoraDaRequisicao } from "@/lib/tempo";
import type { CurriculoDoInteressado, StatusAnuncio } from "@/lib/tipos";
import { SeloVerificado } from "@/components/selo-verificado";
import { candidaturaNoSite } from "@/lib/candidatura";
import { idasAoSiteDasVagas, type IdasDaVaga } from "@/lib/servidor/idas-ao-site";

/**
 * A vaga com a candidatura no site da empresa (migração 20270513120000): ninguém curte pelo Publike, e quem publicou
 * vê quantos foram para o site.
 */
function VazioDoSite({ link, idas }: { link: string | null; idas: IdasDaVaga | null }) {
  return (
    <Vazio icone={ExternalLink} titulo="A candidatura desta vaga é no seu site">
      Quem procura toca em “Candidatar no site da empresa” e vai para a página da vaga lá, onde se candidata.{" "}
      {idas && idas.total > 0
        ? `Pelo Publike, foram ${idas.total} ${idas.total === 1 ? "clique" : "cliques"} (${idas.semana} nos últimos 7 dias).`
        : "Ninguém clicou ainda."}
      {link && (
        <>
          {" "}
          <a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
            Abrir a vaga no seu site
          </a>
        </>
      )}
    </Vazio>
  );
}

type AbaDaEtapa = ReturnType<typeof abaDaEtapa>;

/** As etapas da vaga, com os nomes de Candidatos. */
const ETAPAS_DA_VAGA: { valor: AbaDaEtapa; nome: string }[] = [
  { valor: "novos", nome: "Novos" },
  { valor: "analise", nome: "Em análise" },
  { valor: "entrevista", nome: "Entrevista" },
  { valor: "contratados", nome: "Contratados" },
  { valor: "nao_seguiu", nome: "Não seguiu" },
];

export default function Interessados({ params, searchParams }: PageProps<"/painel/anuncio/[id]">) {
  return (
    <Suspense fallback={<EsqueletoLista />}>
      <Conteudo params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({
  params,
  searchParams,
}: {
  params: PageProps<"/painel/anuncio/[id]">["params"];
  searchParams: PageProps<"/painel/anuncio/[id]">["searchParams"];
}) {
  if (MODO_DEMO) return <SoComSupabase />;
  const { id } = await params;
  const sp = await searchParams;
  const pedida = sp.etapa;
  const filtro = typeof pedida === "string" && pedida in ETAPAS_CANDIDATO ? (pedida as EtapaCandidato) : null;
  const usuario = await exigirUsuario(`/painel/anuncio/${id}`);
  const anuncio = await obterAnuncio(id);
  if (!anuncio || anuncio.autor_id !== usuario.id) notFound();
  const servico = anuncio.tipo === "servico";
  // a vaga de empresa e comércio: a mesma mesa de Candidatos, já filtrada (claude/plano-fluxo-contratar.md, parte 1);
  // a agência continua com esta lista (o cliente e os finalistas), e o serviço também
  if (!servico && anuncio.autor_tipo !== "agencia") return <MesaDaVaga anuncio={anuncio} sp={sp} euId={usuario.id} />;
  const perguntas = servico ? [] : perguntasDoBanco(anuncio.perguntas);
  const [todos, curriculos, desfeitos, etapas, bloqueios, publicas, respostas] = await Promise.all([
    listarInteressados(id),
    servico ? Promise.resolve(new Map<string, CurriculoDoInteressado>()) : listarCurriculosDosInteressados(id),
    listarDesfeitosDoAnuncio(id),
    listarEtapasDosCandidatos(id),
    listarMeusBloqueios(),
    minhasContratacoesPublicas(),
    perguntas.length ? listarRespostasDosCandidatos([id]) : Promise.resolve(new Map<string, Respostas>()),
  ]);
  // Cada interessado tem uma etapa (só quem publicou anota; quem curtiu vê a etapa); dá
  // para filtrar por ela. Esperando resposta, etapa adiante de "Em análise" não vale.
  const etapaDe = (p: { perfil_id: string; status: string }): EtapaCandidato =>
    etapaQueVale(anuncio.tipo, p.status, etapas.get(p.perfil_id)?.etapa ?? "novo");
  const contagem = new Map<EtapaCandidato, number>();
  for (const p of todos) contagem.set(etapaDe(p), (contagem.get(etapaDe(p)) ?? 0) + 1);
  // vaga: as mesmas etapas de Candidatos e do quadro (Novos, Em análise, Entrevista, Contratados, Não seguiu;
  // claude/plano-painel-simples.md, parte 3); ?etapa=novo e =contratado (links antigos) valem também
  const ETAPA_ANTIGA: Record<string, AbaDaEtapa> = { novo: "novos", contratado: "contratados" };
  const abaDe = (p: { perfil_id: string; status: string }) => abaDaEtapa({ status: p.status, etapa: etapaDe(p) });
  const pedidaNaVaga =
    typeof pedida === "string" ? (ETAPAS_DA_VAGA.find((e) => e.valor === pedida)?.valor ?? ETAPA_ANTIGA[pedida]) : null;
  const filtroVaga = servico ? null : (pedidaNaVaga ?? null);
  const naEtapa = new Map<AbaDaEtapa, number>();
  for (const p of todos) naEtapa.set(abaDe(p), (naEtapa.get(abaDe(p)) ?? 0) + 1);
  const filtrados = servico
    ? filtro
      ? todos.filter((p) => etapaDe(p) === filtro)
      : todos
    : filtroVaga
      ? todos.filter((p) => abaDe(p) === filtroVaga)
      : todos;
  const agora = await agoraDaRequisicao();
  // "Ordenar pelo Copiloto" (a vaga já lida) e a saúde da vaga, para a etiqueta no alto
  const [posicoes, saude] = servico
    ? [null, null]
    : await Promise.all([
        ordemDoCopiloto(id),
        saudeDasVagas(
          [anuncio],
          todos.map((p) => ({ anuncio_id: id, status: p.status, aceita_em: p.aceita_em, curtido_em: p.curtido_em })),
          agora,
        ).then((m) => m.get(id) ?? null),
      ]);
  const peloCopiloto = Boolean(posicoes) && sp.ordem === "copiloto";
  const posicao = (p: { perfil_id: string }) => (peloCopiloto ? (posicoes?.get(p.perfil_id) ?? null) : null);
  const interessados = peloCopiloto
    ? [...filtrados].sort((a, b) => (posicao(a) ?? Infinity) - (posicao(b) ?? Infinity))
    : filtrados;
  const linkDaEtapa = (e: AbaDaEtapa | null, ordem = peloCopiloto) => {
    const q = new URLSearchParams();
    if (e) q.set("etapa", e);
    if (ordem) q.set("ordem", "copiloto");
    const t = q.toString();
    return `/painel/anuncio/${id}${t ? `?${t}` : ""}`;
  };
  const hoje = new Date(agora).toISOString().slice(0, 7);
  const status = anuncio.status as StatusAnuncio;
  // as empresas dos currículos com conta no Publike: o logo e o link
  const empresas = curriculos.size
    ? await empresasDosTrabalhos(
        await criarClienteServidor(),
        [...curriculos.values()].flatMap((c) => c.experiencias),
      )
    : {};

  return (
    <div className="flex flex-col gap-6">
      {servico ? (
        <div>
          <LinkVoltar href="/painel/anuncios">Meus anúncios</LinkVoltar>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Selo variante={status === "ativo" ? "match" : "contorno"}>{STATUS_ANUNCIO[status]?.nome ?? status}</Selo>
          </div>
          <h2 className="mt-2 text-h2">{anuncio.titulo}</h2>
          <p className="mt-1 text-body-sm text-ink-muted">
            <Link href={`/anuncio/${anuncio.id}`} className="underline">
              Ver anúncio
            </Link>{" "}
            ·{" "}
            <Link href="/painel/servicos" className="underline">
              Editar
            </Link>
          </p>
        </div>
      ) : (
        <>
          <CabecalhoDaVaga
            anuncio={anuncio}
            aba="candidatos"
            saude={saude}
            nota={
              anuncio.autor_tipo === "agencia" ? (
                <LinhaDoCliente anuncioId={anuncio.id} confidencial={anuncio.contratante_confidencial} />
              ) : null
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <VistaDosCandidatos id={anuncio.id} atual="lista" />
            {posicoes && <OrdemPeloCopiloto ativo={peloCopiloto} href={linkDaEtapa(filtroVaga, !peloCopiloto)} />}
          </div>
        </>
      )}

      <AvisoDaModeracaoNaVaga
        status={status}
        anuncioId={id}
        servico={servico}
        natureza={Boolean(anuncio.natureza_da_atividade)}
      />
      {!servico && <ReservaDaVaga anuncioId={id} />}
      {!servico && (
        <AnterioresDaVaga
          anuncioId={id}
          noAr={status === "ativo" && !anuncio.preenchida_em && new Date(anuncio.expira_em).getTime() > agora}
        />
      )}

      {todos.length > 0 && (
        <div className="flex flex-col gap-3">
          {!servico ? (
            <nav aria-label="Etapas" className="sem-barra -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0">
              {[null, ...ETAPAS_DA_VAGA.map((e) => e.valor)].map((e) => {
                const ativo = filtroVaga === e;
                const total = e ? (naEtapa.get(e) ?? 0) : todos.length;
                return (
                  <Link
                    key={e ?? "todos"}
                    href={linkDaEtapa(e)}
                    aria-current={ativo ? "page" : undefined}
                    scroll={false}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-pill border px-3.5 text-label whitespace-nowrap transition-colors ${
                      ativo
                        ? "border-ink bg-ink text-surface-100"
                        : "border-line bg-surface-300 text-ink hover:border-line-strong"
                    } ${!ativo && e && !total ? "text-ink-muted" : ""}`}
                  >
                    {e ? ETAPAS_DA_VAGA.find((x) => x.valor === e)?.nome : "Todos"}
                    {total > 0 && <span className={ativo ? "text-surface-100/80" : "text-ink-muted"}>{total}</span>}
                  </Link>
                );
              })}
            </nav>
          ) : (
            <nav aria-label="Filtrar por etapa" className="flex flex-wrap gap-2">
              {[null, ...etapasDoTipo(anuncio.tipo)].map((e) => {
                const ativo = filtro === e;
                const total = e ? (contagem.get(e) ?? 0) : todos.length;
                return (
                  <Link
                    key={e ?? "todos"}
                    href={e ? `/painel/anuncio/${anuncio.id}?etapa=${e}` : `/painel/anuncio/${anuncio.id}`}
                    aria-current={ativo ? "page" : undefined}
                    scroll={false}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-pill border px-3.5 text-label transition-colors ${
                      ativo
                        ? "border-ink bg-ink text-surface-100"
                        : "border-line bg-surface-300 text-ink hover:border-line-strong"
                    }`}
                  >
                    {e ? ETAPAS_CANDIDATO[e].nome : "Todos"}
                    <span className={ativo ? "text-surface-100/80" : "text-ink-muted"}>{total}</span>
                  </Link>
                );
              })}
            </nav>
          )}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-ink-muted">
            <span>
              {servico ? "Quem pediu" : "Quem curtiu"} vê a etapa e recebe um aviso quando ela muda. A anotação é só
              sua.
            </span>
            {!servico && (
              <a
                href={`/painel/anuncio/${anuncio.id}/planilha`}
                className="inline-flex min-h-10 items-center gap-1.5 text-label text-ink underline underline-offset-2"
              >
                <Download aria-hidden className="size-4" />
                Baixar planilha
              </a>
            )}
          </p>
        </div>
      )}

      {todos.length > 0 && interessados.length === 0 ? (
        <p className="text-body text-ink-muted">Ninguém nesta etapa.</p>
      ) : interessados.length === 0 && candidaturaNoSite(anuncio) ? (
        <VazioDoSite
          link={anuncio.link_candidatura ?? null}
          idas={(await idasAoSiteDasVagas([anuncio.id])).get(anuncio.id) ?? null}
        />
      ) : interessados.length === 0 ? (
        <Vazio icone={Heart} titulo={servico ? "Ninguém pediu ainda" : "Ninguém curtiu ainda"}>
          {servico
            ? "Quando alguém quiser contratar você, chega um aviso e a pessoa aparece aqui. Fotos de trabalhos e preço ajudam a ser escolhido."
            : "Quando alguém curtir, você recebe um aviso e a pessoa aparece aqui. Compartilhar o anúncio no WhatsApp ajuda a chegar em mais gente."}
        </Vazio>
      ) : null}
      {status === "ativo" && interessados.length < 3 && todos.length === interessados.length && (
        <QuadroIndicar
          url={`${SITE_URL}/anuncio/${anuncio.id}`}
          titulo={anuncio.titulo}
          lugar={formatarLugar(anuncio.bairro, anuncio.cidade)}
          vaga={!servico}
          proprio
        />
      )}
      {!servico && (
        <Suspense fallback={null}>
          <ConquistasNoPainel anuncioId={anuncio.id} />
        </Suspense>
      )}
      {!servico && (
        <Suspense fallback={null}>
          <ComentariosNoPainel anuncioId={anuncio.id} />
        </Suspense>
      )}
      {interessados.length > 0 && (
        <>
          <p className="text-body text-ink-muted">
            {servico
              ? "Quem quer contratar você. Você decide se aceita: o aceite conecta vocês, e a conversa e o WhatsApp aparecem para os dois."
              : "Você decide quem aceitar. Aceitar conecta vocês: a conversa e o WhatsApp aparecem para os dois."}
          </p>
          <ul className="flex flex-col gap-4">
            {interessados.map((p) => {
              const primeiroNome = p.nome.split(" ")[0];
              const curriculo = curriculos.get(p.perfil_id);
              // vaga que pede currículo: o match espera a pessoa preencher
              const semCurriculo = !servico && anuncio.pede_curriculo && !curriculo ? primeiroNome : null;
              const desfeito = p.status === "desfeito" ? desfeitos.get(p.perfil_id) : undefined;
              return (
                <li
                  key={p.perfil_id}
                  // o aviso "currículo recebido" abre a lista já neste candidato
                  id={`candidato-${p.perfil_id}`}
                  className={`flex scroll-mt-24 flex-col gap-3 rounded-lg border bg-surface-200 p-4 shadow-card sm:p-5 ${
                    p.status === "match" ? "border-cerrado" : "border-line"
                  } ${p.status === "dispensada" || p.status === "desfeito" ? "opacity-70" : ""}`}
                >
                  <div className="flex gap-3">
                    <Avatar nome={p.nome} foto={p.foto} tamanho={56} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 font-display text-h3">
                        <Link href={`/perfil/${p.perfil_id}`} className="truncate underline-offset-2 hover:underline">
                          {p.nome}
                        </Link>
                        {p.verificado && <SeloVerificado agencia={p.tipo === "agencia"} />}
                      </p>
                      {posicao(p) != null && (
                        <p className="flex items-center gap-1 text-label text-terra-text">
                          <Sparkles aria-hidden className="size-4" />
                          {posicao(p)}º na triagem
                        </p>
                      )}
                      <p className="text-body-sm text-ink-muted">
                        {rotuloConta(p.tipo)} · {formatarLugar(p.bairro, p.cidade)} · no Publike desde{" "}
                        {formatarMesAno(p.membro_desde)}
                      </p>
                      <p className="text-body-sm text-ink-muted">
                        {servico ? "Pediu" : "Candidatou-se"} {tempoRelativo(p.curtido_em, agora)}
                      </p>
                    </div>
                    {p.status === "match" && <Selo variante="match">{servico ? "Deu match" : "Aceito"}</Selo>}
                    {esperaCurriculo(p) && semCurriculo && <Selo>Esperando currículo</Selo>}
                    {ehInteresse(p) && <Selo>Interesse · sem currículo</Selo>}
                    {p.status === "dispensada" && (
                      <Selo variante="contorno">{servico ? "Recusado" : "Dispensado"}</Selo>
                    )}
                    {p.status === "desfeito" && (
                      <Selo variante="contorno">{servico ? "Match desfeito" : "Desfez o aceite"}</Selo>
                    )}
                  </div>
                  {p.mensagem && (
                    <blockquote className="rounded-md bg-surface-300 p-3 text-body-sm">“{p.mensagem}”</blockquote>
                  )}
                  <RespostasDoCandidato perguntas={perguntas} respostas={respostas.get(`${id}:${p.perfil_id}`)} />
                  {p.servicos.length > 0 && (
                    <div className="flex flex-wrap gap-1.5" aria-label="O que faz">
                      {p.servicos.map((s) => (
                        <Selo key={s} variante="contorno">
                          {s}
                        </Selo>
                      ))}
                    </div>
                  )}
                  {p.sobre && <p className="line-clamp-3 text-body-sm text-ink-muted">{p.sobre}</p>}
                  {!servico &&
                    (curriculo ? (
                      <details className="group rounded-md border border-line bg-surface-100">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-label [&::-webkit-details-marker]:hidden">
                          <FileText aria-hidden className="size-4 shrink-0 text-ink-muted" />
                          Ver currículo
                          <ChevronDown
                            aria-hidden
                            className="ml-auto size-4 text-ink-muted transition-transform group-open:rotate-180"
                          />
                        </summary>
                        <div className="border-t border-line p-3">
                          <CurriculoResumo
                            curriculo={curriculo}
                            linkPdf={curriculo.link_pdf}
                            hoje={hoje}
                            empresas={empresas}
                            baixar={`/api/painel/curriculo/${anuncio.id}/${p.perfil_id}`}
                          />
                        </div>
                      </details>
                    ) : (
                      anuncio.pede_curriculo &&
                      p.status !== "pendente" && (
                        <p className="flex items-center gap-2 text-body-sm text-ink-muted">
                          <FileText aria-hidden className="size-4 shrink-0" />
                          {primeiroNome} ainda não preencheu o currículo.
                        </p>
                      )
                    ))}
                  {
                    <EtapaDoCandidato
                      tipo={anuncio.tipo}
                      status={p.status}
                      anuncioId={anuncio.id}
                      perfilId={p.perfil_id}
                      etapa={etapaDe(p)}
                      nota={etapas.get(p.perfil_id)?.nota ?? null}
                      publico={{
                        okEmpresa: publicas.get(`${anuncio.id}:${p.perfil_id}`)?.ok_empresa ?? false,
                        okPessoa: publicas.get(`${anuncio.id}:${p.perfil_id}`)?.ok_pessoa ?? false,
                        nome: p.nome,
                      }}
                    />
                  }
                  <div className="border-t border-line pt-3">
                    {p.status === "desfeito" ? (
                      <div className="flex flex-col gap-2">
                        <p className="text-body-sm text-ink-muted">
                          {desfeito?.porMim
                            ? `Você desfez o match. Motivo: ${nomeMotivoDesfazer(desfeito.motivo).toLowerCase()}.`
                            : `${primeiroNome} desfez o match. Motivo: ${motivoParaOutro(desfeito?.motivo)}.`}{" "}
                          {bloqueios.get(p.perfil_id)?.ele
                            ? `${primeiroNome} preferiu não negociar de novo.`
                            : "Se quiserem, dá para dar match de novo."}
                        </p>
                        {!bloqueios.get(p.perfil_id)?.ele && (
                          <AcoesInteressado
                            anuncioId={anuncio.id}
                            perfilId={p.perfil_id}
                            status="desfeito"
                            servico={servico}
                            semCurriculo={semCurriculo}
                          />
                        )}
                        <BotaoBloquear
                          outroId={p.perfil_id}
                          outroNome={p.nome}
                          bloqueado={Boolean(bloqueios.get(p.perfil_id)?.eu)}
                        />
                      </div>
                    ) : p.status === "match" ? (
                      <div className="flex flex-col gap-2">
                        <BotaoConversar outroId={p.perfil_id} />
                        <BotoesContato
                          whatsapp={p.whatsapp}
                          email={p.email}
                          candidatura={{ anuncioId: anuncio.id, perfilId: p.perfil_id }}
                          // o link: o pedido ou a curtida aceita (para a pessoa) ou, no contato direto, o anúncio
                          mensagem={mensagemComLink(
                            servico
                              ? `Olá, ${primeiroNome}! Aceitei seu pedido para “${anuncio.titulo}” no Publike. Vamos combinar?`
                              : `Olá, ${primeiroNome}! Vi que você curtiu “${anuncio.titulo}” no Publike. Vamos conversar?`,
                            linkDoMatch({
                              anuncioId: anuncio.id,
                              perfilId: p.perfil_id,
                              para: "quem_curtiu",
                              direto: Boolean(anuncio.contato_direto),
                              servico,
                            }),
                          )}
                        />
                        <DesfazerMatch
                          anuncioId={anuncio.id}
                          perfilId={p.perfil_id}
                          outroNome={p.nome}
                          autorDaVaga={!servico}
                        />
                      </div>
                    ) : (
                      <AcoesInteressado
                        anuncioId={anuncio.id}
                        perfilId={p.perfil_id}
                        status={p.status}
                        servico={servico}
                        semCurriculo={semCurriculo}
                        aceita={esperaCurriculo(p)}
                        interesse={ehInteresse(p)}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/** A aba Candidatos da vaga (Lista): a mesa de Candidatos só com os candidatos desta vaga. */
async function MesaDaVaga({
  anuncio,
  sp,
  euId,
}: {
  euId: string;
  anuncio: NonNullable<Awaited<ReturnType<typeof obterAnuncio>>>;
  sp: Awaited<PageProps<"/painel/anuncio/[id]">["searchParams"]>;
}) {
  const agora = await agoraDaRequisicao();
  const [todos, comIA] = await Promise.all([montarCaixa(agora), ajudaDaIADisponivel()]);
  const itens = (todos ?? []).filter((c) => c.anuncio_id === anuncio.id);
  const saude = (
    await saudeDasVagas(
      [anuncio],
      itens.map((c) => ({
        anuncio_id: anuncio.id,
        status: c.status,
        aceita_em: c.aceita_em,
        curtido_em: c.curtido_em,
      })),
      agora,
    )
  ).get(anuncio.id);
  return (
    <div className="flex flex-col gap-5">
      <CabecalhoDaVaga anuncio={anuncio} aba="candidatos" saude={saude} />
      <VistaDosCandidatos id={anuncio.id} atual="lista" />
      <AvisoDaModeracaoNaVaga
        status={anuncio.status}
        anuncioId={anuncio.id}
        natureza={Boolean(anuncio.natureza_da_atividade)}
      />
      <ReservaDaVaga anuncioId={anuncio.id} />
      <AnterioresDaVaga
        anuncioId={anuncio.id}
        noAr={anuncio.status === "ativo" && !anuncio.preenchida_em && new Date(anuncio.expira_em).getTime() > agora}
      />
      {!todos ? (
        <Aviso tipo="alerta" titulo="Não deu para carregar os candidatos agora">
          Tente de novo em instantes.
        </Aviso>
      ) : itens.length === 0 && candidaturaNoSite(anuncio) ? (
        <VazioDoSite
          link={anuncio.link_candidatura ?? null}
          idas={(await idasAoSiteDasVagas([anuncio.id])).get(anuncio.id) ?? null}
        />
      ) : itens.length === 0 ? (
        <>
          <Vazio icone={Heart} titulo="Ninguém se candidatou ainda">
            Quem se candidatar aparece aqui, pelo que fazer agora. Leve a vaga para os seus grupos e para o LinkedIn.
          </Vazio>
          {/* a vaga parada (08/12/2026): o aviso abre aqui, então os botões de levar a vaga para fora ficam à mão */}
          {anuncio.status === "ativo" && anuncio.tipo === "vaga" && (
            <QuadroIndicar
              url={`${SITE_URL}/anuncio/${anuncio.id}`}
              titulo={anuncio.titulo}
              lugar={formatarLugar(anuncio.bairro, anuncio.cidade)}
              vaga
              proprio
            />
          )}
        </>
      ) : (
        <MesaDeCandidatos
          itens={itens}
          sp={sp}
          agora={agora}
          comIA={comIA}
          base={`/painel/anuncio/${anuncio.id}`}
          vagaFixa={anuncio.id}
          euId={euId}
        />
      )}
    </div>
  );
}
