import { CalendarClock, ChevronRight, Columns3, Send, Sparkles, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CabecalhoDaVaga, OrdemQuemChamar, VistaDosCandidatos } from "@/components/painel/cabecalho-da-vaga";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { QuadroCandidatos } from "@/components/painel/quadro-candidatos";
import { FaixaDosProntos } from "@/components/talentos/prontos-para-a-vaga";
import { SeloCortesia } from "@/components/selo-cortesia";
import { SoComSupabase } from "@/components/so-com-supabase";
import { Selo, Vazio } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { MODO_DEMO } from "@/lib/config";
import { obterAnuncio, obterMeuPerfil, recursosPagos } from "@/lib/dados";
import { formatarLugar } from "@/lib/formato";
import { marcaDoRecurso, podeUsar } from "@/lib/recursos-pagos";
import { clienteDaVagaComNome } from "@/lib/servidor/clientes";
import { ordemDoCopiloto, triagemDosCandidatos } from "@/lib/servidor/copiloto";
import { montarQuadro } from "@/lib/servidor/quadro";
import { sugestoesDeCompetencias } from "@/lib/avaliacao-time";
import { avaliacoesTimeDaVaga, fichaDaVaga } from "@/lib/servidor/avaliacao-time";
import { aoVivoAberto, aoVivoDoMes } from "@/lib/servidor/ao-vivo";
import { meetLigado } from "@/lib/servidor/google-meet";
import { etapasProprias, ondeEstaDesde } from "@/lib/servidor/etapas-proprias";
import { respostasDoChatDaVaga } from "@/lib/servidor/perguntas-do-match";
import { propostasDaVaga } from "@/lib/servidor/proposta";
import { padroesDaConta } from "@/lib/servidor/processo";
import { videosDaVaga } from "@/lib/servidor/entrevista-video";
import { retornoDaConta } from "@/lib/servidor/retorno";
import { saudeDasVagas } from "@/lib/servidor/saude";
import { resultadosDosTestes, testesDaVaga } from "@/lib/servidor/testes";
import { exigirUsuario } from "@/lib/sessao";
import { agoraDaRequisicao } from "@/lib/tempo";
import { compararParaChamar, porqueChamar } from "@/lib/quem-chamar";
import { faixaDoTeste, nomeCurtoDoTeste, type FaixaDoTeste } from "@/lib/testes";
import type { StatusAnuncio } from "@/lib/tipos";

export const metadata: Metadata = { title: "Quadro de candidatos" };

export default function Quadro({ params, searchParams }: PageProps<"/painel/anuncio/[id]/quadro">) {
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
  params: PageProps<"/painel/anuncio/[id]/quadro">["params"];
  searchParams: PageProps<"/painel/anuncio/[id]/quadro">["searchParams"];
}) {
  if (MODO_DEMO) return <SoComSupabase />;
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // ?candidato=<id>: abre já o cartão dessa pessoa (link da tela Candidatos)
  const abrir = typeof sp.candidato === "string" ? sp.candidato : null;
  const usuario = await exigirUsuario(`/painel/anuncio/${id}/quadro`);
  const [anuncio, perfil, recursos, aoVivoNoMes] = await Promise.all([
    obterAnuncio(id),
    obterMeuPerfil(),
    recursosPagos(),
    aoVivoDoMes(),
  ]);
  if (!anuncio || anuncio.autor_id !== usuario.id || anuncio.tipo !== "vaga") notFound();
  const agora = await agoraDaRequisicao();
  // as etapas próprias e o tempo na etapa (migração 20270108120000; sem ela, null) e as propostas
  const proprias = Promise.all([
    etapasProprias(),
    ondeEstaDesde(id),
    propostasDaVaga(id),
    respostasDoChatDaVaga(id),
    // o teste "Antes da entrevista" da vaga e o padrão da proposta (migração 20270315120000)
    testesDaVaga(id),
    padroesDaConta(),
  ]);
  const [{ cartoes: daVaga, modelos }, posicoes, resultados, triagem, retorno, videos, ficha, avaliacoes] =
    await Promise.all([
      montarQuadro(anuncio, agora),
      ordemDoCopiloto(id),
      resultadosDosTestes(id),
      triagemDosCandidatos(id),
      retornoDaConta(),
      // a entrevista em vídeo (migração 20270105120000; sem ela, null)
      videosDaVaga(id),
      // a avaliação do time (migração 20270107120000; sem ela, null)
      fichaDaVaga(id),
      avaliacoesTimeDaVaga(id),
    ]);
  const [etapas, desde, propostas, chat, testesDaVagaLista, padroes] = await proprias;
  // quem ainda não fez o teste que a vaga pede antes da entrevista: "Falta o teste" no cartão
  const antesDaEntrevista = testesDaVagaLista.filter((t) => t.obrigatoria).map((t) => t.modelo_id);
  const feitosPor = new Map<string, Set<string>>();
  for (const r of resultados)
    if (r.status === "feita") feitosPor.set(r.perfil_id, (feitosPor.get(r.perfil_id) ?? new Set()).add(r.modelo_id));
  // o Teste Prático de cada candidato: o resultado numa palavra no cartão e o "Ordenar pelo teste"
  const testesDe = new Map<string, { titulo: string; faixa: FaixaDoTeste; nota: number }[]>();
  for (const r of resultados) {
    const faixa = r.status === "feita" ? faixaDoTeste(r.tipo, r.pontos, r.maximo) : null;
    if (!faixa || !r.maximo) continue;
    const item = { titulo: nomeCurtoDoTeste(r.titulo), faixa, nota: (r.pontos ?? 0) / r.maximo };
    testesDe.set(r.perfil_id, [...(testesDe.get(r.perfil_id) ?? []), item]);
  }
  // "Quem chamar primeiro" (?ordem=chamar; os links antigos ?ordem=copiloto e ?ordem=teste dão a mesma ordem):
  // a Triagem, o Teste Prático, o % de match e quem espera há mais tempo, com o porquê no cartão
  const peloChamar = sp.ordem === "chamar" || sp.ordem === "copiloto" || sp.ordem === "teste";
  const cartoes = daVaga.map((c) => ({
    ...c,
    copiloto: null,
    testes: (testesDe.get(c.perfil_id) ?? []).map(({ titulo, faixa }) => ({ titulo, faixa })),
    triagem: triagem?.get(c.perfil_id) ?? null,
    video: videos?.get(c.perfil_id) ?? null,
    avaliacao: avaliacoes?.get(c.perfil_id) ?? null,
    subetapa: desde?.get(c.perfil_id)?.subetapa ?? null,
    desde: desde?.get(c.perfil_id)?.desde ?? null,
    // a proposta (migração 20270110120000; sem ela, undefined e a ficha não mostra)
    proposta: propostas ? (propostas.get(c.perfil_id) ?? null) : undefined,
    // as respostas às perguntas do match (migração 20270202120000)
    chat: chat?.get(c.perfil_id) ?? [],
    faltaTeste:
      antesDaEntrevista.length > 0 &&
      (c.status === "match" || c.status === "pendente") &&
      antesDaEntrevista.some((m) => !feitosPor.get(c.perfil_id)?.has(m)),
  }));
  if (peloChamar) cartoes.sort(compararParaChamar);
  const ordenados = cartoes.map((c, i) =>
    peloChamar
      ? {
          ...c,
          // a Triagem e o teste já têm linha própria no cartão: aqui vai o resto do porquê (match, espera)
          chamar: {
            posicao: i + 1,
            porque: porqueChamar(c, agora)
              .filter((m) => !m.startsWith("atende") && !m.startsWith("teste:"))
              .join(" · "),
          },
        }
      : c,
  );
  // a busca em Talentos é da Triagem paga: aqui, sem o grátis do mês ("Recurso pago", "15 dias grátis")
  const marcaCopiloto = marcaDoRecurso(recursos?.copiloto, agora).curto;
  const saude = (
    await saudeDasVagas(
      [anuncio],
      cartoes.map((c) => ({
        anuncio_id: id,
        status: c.status,
        aceita_em: c.aceita ? c.curtido_em : null,
        curtido_em: c.curtido_em,
      })),
      agora,
    )
  ).get(id);
  const status = anuncio.status as StatusAnuncio;
  const agencia = anuncio.autor_tipo === "agencia";
  const finalistas = cartoes.filter((c) => c.finalista).length;
  const endereco = [anuncio.endereco, formatarLugar(anuncio.bairro, anuncio.cidade)].filter(Boolean).join(", ");

  // agência: quem deu match e ainda não está na lista de finalistas (pode ir para o cliente)
  const prontos = cartoes.filter(
    (c) => c.status === "match" && !c.finalista && c.etapa !== "contratado" && c.etapa !== "nao_seguiu",
  ).length;
  const cliente = agencia ? await clienteDaVagaComNome(id) : null;

  // quantos são e quem espera a resposta já estão na linha dos números do alto (CabecalhoDaVaga)
  const extra = finalistas > 0 ? `${finalistas} ${agencia ? "com o cliente" : "nos finalistas"}` : null;

  return (
    <div className="flex flex-col gap-5">
      <CabecalhoDaVaga
        anuncio={anuncio}
        aba="candidatos"
        extra={extra}
        saude={saude}
        cliente={cliente}
        nota={
          agencia && anuncio.contratante_confidencial ? (
            <p className="mt-1 text-body-sm text-ink-muted">O nome do cliente fica em sigilo na vaga.</p>
          ) : null
        }
        acoes={
          agencia ? (
            <BotaoLink
              href={`/painel/anuncio/${id}/finalistas`}
              tamanho="sm"
              variante={prontos ? "primario" : "secundario"}
            >
              <Send aria-hidden />
              {prontos
                ? `Mandar finalistas ao cliente · ${prontos} ${prontos === 1 ? "pronto" : "prontos"}`
                : finalistas
                  ? `Finalistas para o cliente (${finalistas})`
                  : "Finalistas para o cliente"}
            </BotaoLink>
          ) : finalistas ? (
            <BotaoLink href={`/painel/anuncio/${id}/finalistas`} tamanho="sm" variante="secundario">
              <Send aria-hidden />
              Finalistas para avaliar ({finalistas})
            </BotaoLink>
          ) : null
        }
      />
      {cartoes.length === 0 && status === "ativo" && (
        <Link
          href={`/painel/anuncio/${id}/copiloto`}
          className="group flex items-center gap-3 rounded-lg border border-terra/40 bg-terra-soft p-4 hover:border-terra"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-surface-200">
            <Sparkles aria-hidden className="size-5 text-terra-text" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 text-label">
              Ninguém se candidatou ainda? A Triagem com IA busca para você.
              <SeloCortesia curto texto={marcaCopiloto} />
            </span>
            <span className="block text-body-sm text-ink-muted">
              Ele procura em Talentos quem combina com esta vaga e mostra o trecho do currículo que comprova.
            </span>
          </span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-terra-text" />
        </Link>
      )}
      {status === "ativo" && (
        <Suspense fallback={null}>
          <FaixaDosProntos anuncioId={id} />
        </Suspense>
      )}
      {status === "ativo" && cartoes.length > 0 && (
        <Link
          href={`/painel/anuncio/${id}/agenda`}
          className="group flex items-center gap-3 rounded-lg border border-line bg-surface-100 p-4 hover:border-line-strong"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-cerrado/10">
            <CalendarClock aria-hidden className="size-5 text-cerrado-text" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 text-label">
              Marcar as entrevistas pelo WhatsApp
              <Selo variante="novo" desde="2026-11-27">Novo</Selo>
            </span>
            <span className="block text-body-sm text-ink-muted">
              Passe os horários livres e escolha quem chamar: cada pessoa escolhe o horário na conversa e recebe os
              lembretes.
            </span>
          </span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <VistaDosCandidatos id={id} atual="quadro" />
        {etapas && (
          <Link
            href="/painel/configuracoes?aba=processo#etapas"
            className="inline-flex min-h-10 items-center gap-1.5 text-label text-ink-muted underline-offset-2 hover:text-ink hover:underline"
          >
            <Columns3 aria-hidden className="size-4" />
            {etapas.length ? "Etapas do quadro" : "Criar etapas suas"}
            <Selo variante="novo" desde="2026-11-27">Novo</Selo>
          </Link>
        )}
        {cartoes.length > 1 && (
          <div className="ml-auto">
            <OrdemQuemChamar
              ativo={peloChamar}
              href={peloChamar ? `/painel/anuncio/${id}/quadro` : `/painel/anuncio/${id}/quadro?ordem=chamar`}
            />
          </div>
        )}
        {!posicoes && cartoes.length > 0 && recursos?.copiloto.liberado && (
          <Link
            href={`/painel/anuncio/${id}/copiloto?ver=candidatos`}
            className="inline-flex min-h-10 items-center gap-1.5 text-label text-terra-text underline-offset-2 hover:underline"
          >
            <Sparkles aria-hidden className="size-4" />
            Ler os candidatos com a Triagem com IA
          </Link>
        )}
      </div>
      {cartoes.length === 0 ? (
        <Vazio icone={Users} titulo="Ninguém se candidatou ainda">
          Quem curtir a vaga aparece aqui, na coluna Novos. Copie o link da vaga ali em cima, ou mande a sua página de
          vagas (em Página de vagas). Recebeu um currículo por fora? Use “Chamar candidato de fora”, em Mais. Ou{" "}
          <Link href={`/painel/anuncio/${id}/convidar#chamar-de-novo`} className="underline underline-offset-2">
            chame quem já se candidatou às suas vagas
          </Link>
          .
        </Vazio>
      ) : (
        <QuadroCandidatos
          anuncioId={id}
          vaga={anuncio.titulo}
          empresa={perfil?.nome ?? anuncio.autor_nome}
          endereco={endereco}
          cartoes={ordenados}
          modelos={modelos}
          agora={agora}
          abrir={abrir}
          agencia={agencia}
          contatoDireto={Boolean(anuncio.contato_direto)}
          retorno={retorno}
          video={
            videos && recursos && !recursos.video.indisponivel
              ? {
                  // pago ou no grátis do mês (o banco confere o que sobra)
                  liberado: podeUsar(recursos.video),
                  aoVivo: aoVivoAberto(aoVivoNoMes),
                  aoVivoNoMes,
                  meet: meetLigado(),
                }
              : null
          }
          time={ficha ? { ficha, sugestoes: sugestoesDeCompetencias(anuncio.titulo) } : null}
          etapas={etapas}
          padroes={
            padroes
              ? {
                  proposta: padroes.proposta,
                  documentos: padroes.documentos,
                  taxa: padroes.taxa,
                  garantia_dias: padroes.garantia_dias,
                }
              : null
          }
        />
      )}
    </div>
  );
}
