import { ExternalLink, FileText, Flag, Heart, PartyPopper, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { BotaoConversar } from "@/components/botao-conversar";
import { CaminhoDaCurtida } from "@/components/caminho-curtida";
import { AvisoSemCurriculo } from "@/components/curriculo/sem-curriculo";
import { dicaDoQueFazia } from "@/lib/curriculo-destaque";
import { BotaoCurtir } from "@/components/botao-curtir";
import { BotoesContato } from "@/components/contato";
import { BotaoBloquear, CurtirDeNovo, DesfazerMatch } from "@/components/desfazer-match";
import { CabecalhoDaPagina } from "@/components/painel/cabecalho-da-pagina";
import { andamento, etapaDaCurtida, paraFazerDeQuemProcura } from "@/components/painel/cartoes-de-quem-procura";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { ChipFiltro } from "@/components/painel/fluxo";
import { Etapas, NumeroHoje, ParaFazerAgora } from "@/components/painel/hoje";
import { SoComSupabase } from "@/components/so-com-supabase";
import { linkDoMatch, mensagemComLink } from "@/lib/link-do-match";
import { anunciosComContatoDireto } from "@/lib/servidor/contato-direto";
import { retornosRecebidos } from "@/lib/servidor/retorno";
import { minhasCandidaturasVistas } from "@/lib/servidor/visitas";
import { minhasIdasAoSite, type IdaAoSite } from "@/lib/servidor/idas-ao-site";
import { linkComOrigem } from "@/lib/candidatura";
import { Avatar, Aviso, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { MODO_DEMO } from "@/lib/config";
import {
  ETAPAS_CANDIDATO,
  ehInteresse,
  esperaCurriculo,
  esperaResposta,
  etapaParaQuemCurtiu,
  motivoParaOutro,
  nomeMotivoDesfazer,
  STATUS_ANUNCIO,
  type EtapaCandidato,
} from "@/lib/constantes";
import {
  listarMeusBloqueios,
  listarMeusDesfeitos,
  listarMinhasCurtidas,
  listarMinhasEtapas,
  meuCurriculoNaVitrine,
  minhasProximasEntrevistas,
  obterMeuCurriculo,
  vagasQuePedemCurriculo,
} from "@/lib/dados";
import {
  formatarLugar,
  formatarNumero,
  nomeCurtoDaConta,
  plural,
  primeiro,
  rotuloConta,
  rotuloModalidade,
  tempoRelativo,
  valorDoAnuncio,
} from "@/lib/formato";
import { ContratacaoPublica } from "@/components/social/botoes";
import { minhasContratacoesPublicas } from "@/lib/dados-social";
import { atividadesDoMenu } from "@/lib/servidor/modo";
import { exigirUsuario } from "@/lib/sessao";
import { agoraDaRequisicao } from "@/lib/tempo";
import type { MinhaCurtida, StatusAnuncio, TipoAnuncio } from "@/lib/tipos";

export const metadata: Metadata = { title: "Candidaturas" };

/**
 * Em que pé está cada curtida (os filtros da página; a visão geral do painel usa os mesmos).
 * "Falta o currículo": quem publicou aceitou, e a vaga espera o currículo para dar match.
 */
const SITUACOES = {
  aguardando: { nome: "Aguardando aceite", vale: esperaResposta },
  // a vaga pede currículo e a pessoa demonstrou interesse sem ter (migração 20271212120000): ainda não é candidatura
  interesse: { nome: "Interesse enviado", vale: ehInteresse },
  // a vaga sempre aberta (migração 20271017120000): na fila, até a empresa chamar
  reserva: { nome: "Na reserva", vale: (c: MinhaCurtida) => c.status === "reserva" },
  curriculo: { nome: "Falta o currículo", vale: esperaCurriculo },
  match: { nome: "Deu match", vale: (c: MinhaCurtida) => c.status === "match" },
  encerradas: { nome: "Encerradas", vale: (c: MinhaCurtida) => c.status === "dispensada" || c.status === "desfeito" },
} as const satisfies Record<string, { nome: string; vale: (c: MinhaCurtida) => boolean }>;
type Situacao = keyof typeof SITUACOES;
const naSituacao = (s: Situacao, c: MinhaCurtida) => SITUACOES[s].vale(c);

// o mesmo nome do menu (Candidaturas); com o filtro, o que a lista mostra
const TITULOS: Record<"todos" | TipoAnuncio, string> = {
  todos: "Candidaturas",
  vaga: "Suas candidaturas",
  servico: "Serviços que você pediu",
};

export default function MinhasCurtidas({ searchParams }: PageProps<"/painel/curtidas">) {
  return (
    <Suspense fallback={<EsqueletoLista />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/painel/curtidas">["searchParams"] }) {
  if (MODO_DEMO) return <SoComSupabase />;
  const usuario = await exigirUsuario("/painel/curtidas");
  const sp = await searchParams;
  const [curtidas, desfeitos, etapas, bloqueios, publicas, curriculo, vistas, atividades, idas] = await Promise.all([
    listarMinhasCurtidas(),
    listarMeusDesfeitos(),
    listarMinhasEtapas(),
    listarMeusBloqueios(),
    minhasContratacoesPublicas(),
    // undefined: não deu para ler (sem o aviso de "sem currículo")
    obterMeuCurriculo().catch(() => undefined),
    // as candidaturas que a empresa já abriu (Quem viu seu perfil)
    minhasCandidaturasVistas(),
    atividadesDoMenu(),
    // as vagas com candidatura no site da empresa que a pessoa abriu (migração 20270513120000)
    minhasIdasAoSite(),
  ]);
  const agora = await agoraDaRequisicao();
  // à mostra na aba Talentos: no contato direto, o link do currículo vai na mensagem do WhatsApp
  const curriculoNaVitrine = curriculo ? await meuCurriculoNaVitrine().catch(() => false) : false;
  // as entrevistas marcadas, para o andamento de cada candidatura ("Entrevista qui, 12/11 às 14h")
  const entrevistaDe = new Map(
    (await minhasProximasEntrevistas(agora).catch(() => [])).map((e) => [e.anuncio_id, e] as const),
  );
  // filtros: ?tipo=vaga|servico, ?situacao=aguardando|match|encerradas e ?etapa= (vêm da visão geral)
  const pedidoTipo = primeiro(sp.tipo);
  const tipo: TipoAnuncio | null = pedidoTipo === "vaga" || pedidoTipo === "servico" ? pedidoTipo : null;
  // quem procura trabalho: o "Para fazer agora" (aceites, entrevistas, mensagens) no alto das Candidaturas
  const paraFazer =
    atividades.includes("trabalhar") && tipo !== "servico" ? await paraFazerDeQuemProcura(curtidas, etapas, agora) : [];
  const fazerAgora = paraFazer.length > 0 && <ParaFazerAgora lista itens={paraFazer} vazio="" />;
  // sem currículo, o aviso no alto (a empresa vê só o nome e a foto)
  const semCurriculo = curriculo === null && atividades.includes("trabalhar") && tipo !== "servico" && (
    <AvisoSemCurriculo onde="candidaturas" />
  );
  // com currículo e trabalhos sem o "o que você fazia", com candidatura esperando: a empresa compara os candidatos pelo
  // currículo (o currículo que se destaca, 09/12/2026)
  const dica = curriculo && tipo !== "servico" ? dicaDoQueFazia(curriculo) : null;
  const paraContar = dica && curtidas.some((c) => c.tipo === "vaga" && esperaResposta(c)) && (
    <Aviso tipo="info" titulo="A empresa compara os candidatos pelo currículo">
      {dica}{" "}
      <Link href="/perfil/curriculo#experiencias" className="text-label underline">
        Contar agora
      </Link>
    </Aviso>
  );
  // sem currículo, as vagas que pedem um ganham o passo "Você manda o currículo" no caminho
  const [pedemCurriculo, diretos, retornos] = await Promise.all([
    curriculo
      ? new Set<string>()
      : vagasQuePedemCurriculo(curtidas.filter((c) => c.tipo === "vaga" && esperaResposta(c)).map((c) => c.anuncio_id)),
    // contato direto: o match saiu na hora (sem aceite); a mensagem do WhatsApp leva o link do anúncio
    anunciosComContatoDireto(curtidas.filter((c) => c.status === "match").map((c) => c.anuncio_id)),
    // o retorno de quem dispensou (migração 20261230120000), para "Não foi dessa vez"
    curtidas.some((c) => c.status === "dispensada") ? retornosRecebidos() : new Map<string, string>(),
  ]);

  const cabecalho = (
    <CabecalhoDaPagina
      titulo={TITULOS[tipo ?? "todos"]}
      descricao={
        tipo === "servico"
          ? "Você pede e o profissional decide se aceita. Se aceitar, vocês se conectam: a conversa e o WhatsApp aparecem aqui."
          : "Quem publicou decide se aceita. Se aceitar, vocês se conectam: a conversa e o WhatsApp aparecem aqui."
      }
    />
  );
  // as vagas do site da empresa: só na lista sem filtro (ou só de vagas)
  const fuiParaOSite = tipo !== "servico" && !primeiro(sp.situacao) && !primeiro(sp.etapa) && idas.length > 0 && (
    <FuiParaOSite idas={idas} agora={agora} />
  );
  if (curtidas.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {cabecalho}
        {semCurriculo}
        {fazerAgora}
        {fuiParaOSite || (
          <Vazio
            icone={Heart}
            titulo="Você ainda não curtiu nada"
            acao={<BotaoLink href="/">Ver oportunidades</BotaoLink>}
          >
            Curta as vagas que combinam com você ou peça um serviço a um profissional. Se a outra pessoa aceitar, dá
            match.
          </Vazio>
        )}
      </div>
    );
  }

  const pedidaSituacao = primeiro(sp.situacao);
  const situacao = pedidaSituacao && pedidaSituacao in SITUACOES ? (pedidaSituacao as Situacao) : null;
  const pedidaEtapa = primeiro(sp.etapa);
  const etapa =
    pedidaEtapa && pedidaEtapa !== "novo" && pedidaEtapa in ETAPAS_CANDIDATO ? (pedidaEtapa as EtapaCandidato) : null;

  // a etapa que quem publicou marcou (Em análise, Entrevista, Agendado…): só esperando
  // resposta (até "Em análise") ou depois do match; some se foi dispensada ou desfeita
  const etapaDe = (c: { anuncio_id: string; tipo: string; status: string }) => {
    const e = etapas.get(c.anuncio_id);
    const vale = etapaParaQuemCurtiu(c.tipo, c.status, e?.etapa);
    return e && vale ? { etapa: vale, atualizado_em: e.atualizado_em } : null;
  };

  const vagas = curtidas.filter((c) => c.tipo === "vaga").length;
  const servicos = curtidas.length - vagas;
  const doTipo = tipo ? curtidas.filter((c) => c.tipo === tipo) : curtidas;
  const lista = doTipo
    .filter((c) => !situacao || naSituacao(situacao, c))
    .filter((c) => !etapa || etapaDe(c)?.etapa === etapa)
    // as encerradas (não foi dessa vez, match desfeito, processo encerrado) por último, como no Hoje
    .map((c) => ({ c, fim: andamento(c, etapaDaCurtida(c, etapas), undefined).fim }))
    .sort((x, y) => Number(x.fim) - Number(y.fim))
    .map((x) => x.c);

  const link = (mudar: { tipo?: TipoAnuncio | null; situacao?: Situacao | null; etapa?: EtapaCandidato | null }) => {
    const q = new URLSearchParams();
    const t = "tipo" in mudar ? mudar.tipo : tipo;
    const s = "situacao" in mudar ? mudar.situacao : situacao;
    const e = "etapa" in mudar ? mudar.etapa : etapa;
    if (t) q.set("tipo", t);
    if (s) q.set("situacao", s);
    if (e) q.set("etapa", e);
    const texto = q.toString();
    return `/painel/curtidas${texto ? `?${texto}` : ""}`;
  };

  // os números no alto (as vagas; como os blocos do Hoje): cada um abre a lista com o filtro
  const dasVagas = curtidas.filter((c) => c.tipo === "vaga");
  const numeros = tipo !== "servico" && dasVagas.length > 0 && (
    <section aria-label="Números das suas candidaturas" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <NumeroHoje
        nome="Em andamento"
        valor={formatarNumero(dasVagas.filter((c) => !andamento(c, etapaDaCurtida(c, etapas), undefined).fim).length)}
        ajuda={`de ${plural(dasVagas.length, "candidatura", "candidaturas")}`}
        href={link({ tipo: "vaga", situacao: null, etapa: null })}
      />
      <NumeroHoje
        nome="Esperando resposta"
        valor={formatarNumero(dasVagas.filter(esperaResposta).length)}
        ajuda={(() => {
          const vistasN = dasVagas.filter((c) => esperaResposta(c) && vistas.has(c.anuncio_id)).length;
          return vistasN ? `${plural(vistasN, "vista", "vistas")} pela empresa` : "ninguém abriu ainda";
        })()}
        href={link({ tipo: "vaga", situacao: "aguardando", etapa: null })}
      />
      <NumeroHoje
        nome="Deu match"
        valor={formatarNumero(dasVagas.filter((c) => c.status === "match").length)}
        ajuda="conversa e WhatsApp liberados"
        href={link({ tipo: "vaga", situacao: "match", etapa: null })}
      />
      <NumeroHoje
        nome="Entrevistas"
        valor={formatarNumero(dasVagas.filter((c) => entrevistaDe.has(c.anuncio_id)).length)}
        ajuda="marcadas daqui para frente"
      />
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      {cabecalho}
      {semCurriculo}
      {paraContar}
      {numeros}
      {fazerAgora && (
        <>
          <div className="mb-1">{fazerAgora}</div>
          {/* depois do "Para fazer agora", a lista de sempre, com o título dela */}
          <h3 className="text-h3">{tipo === "vaga" ? "Todas as candidaturas" : "Tudo o que você curtiu"}</h3>
        </>
      )}

      <nav
        aria-label="Filtrar curtidas"
        // no celular, os filtros rolam de lado (uma linha só); no computador, quebram linha
        className="sem-barra -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {(tipo || (vagas > 0 && servicos > 0)) && (
          <>
            {/* trocar de tipo tira a etapa: vagas e serviços têm etapas diferentes */}
            <ChipFiltro
              href={link({ tipo: tipo === "vaga" ? null : "vaga", etapa: null })}
              ativo={tipo === "vaga"}
              nome="Vagas"
              numero={vagas}
            />
            <ChipFiltro
              href={link({ tipo: tipo === "servico" ? null : "servico", etapa: null })}
              ativo={tipo === "servico"}
              nome="Serviços"
              numero={servicos}
            />
            <span aria-hidden className="mx-1 h-6 w-px shrink-0 self-center bg-line-strong" />
          </>
        )}
        {(Object.keys(SITUACOES) as Situacao[]).map((s) => {
          const numero = doTipo.filter((c) => naSituacao(s, c)).length;
          // "Falta o currículo" e "Na reserva" só aparecem quando têm
          if ((s === "curriculo" || s === "reserva") && !numero && situacao !== s) return null;
          return (
            <ChipFiltro
              key={s}
              href={link({ situacao: situacao === s ? null : s })}
              ativo={situacao === s}
              nome={SITUACOES[s].nome}
              numero={numero}
            />
          );
        })}
        {etapa && (
          <ChipFiltro href={link({ etapa: null })} ativo nome={`Etapa: ${ETAPAS_CANDIDATO[etapa].paraQuemCurtiu}`} />
        )}
      </nav>

      {tipo === "servico" && doTipo.length === 0 ? (
        // nenhum pedido ainda: os dois caminhos de quem quer contratar um serviço
        <Vazio
          icone={Heart}
          titulo="Você ainda não pediu nenhum serviço"
          acao={
            <>
              <BotaoLink href="/?tipo=servico" variante="primario">
                Achar um profissional
              </BotaoLink>
              <BotaoLink href="/publicar">Publicar o pedido</BotaoLink>
            </>
          }
        >
          Ache quem faz perto de você e toque em Quero contratar, ou publique o pedido grátis: quem faz e mora perto
          curte, e você escolhe.
        </Vazio>
      ) : lista.length === 0 ? (
        <p className="text-body text-ink-muted">
          Nada aqui com esse filtro.{" "}
          <Link href="/painel/curtidas" className="font-semibold text-ink underline underline-offset-2">
            Ver todas
          </Link>
        </p>
      ) : (
        <ul aria-label="Lista de curtidas" className="flex flex-col gap-4">
          {lista.map((c) => {
            const noAr = c.anuncio_status === "ativo";
            const etapaVisivel = etapaDe(c);
            // a empresa já abriu a candidatura (só enquanto espera a resposta)
            const vista = esperaResposta(c) && vistas.has(c.anuncio_id);
            // vaga: o andamento em 4 passos, como no Hoje (claude/plano-candidaturas-no-celular.md); serviço: os selos
            const a =
              c.tipo === "vaga" ? andamento(c, etapaDaCurtida(c, etapas), entrevistaDe.get(c.anuncio_id)) : null;
            const anda = a && !a.fim && (a.feitas >= 2 || esperaCurriculo(c));
            const titulo = noAr ? (
              <Link href={`/anuncio/${c.anuncio_id}`} className="underline-offset-2 hover:underline">
                {c.titulo}
              </Link>
            ) : (
              c.titulo
            );
            return (
              <li
                key={c.anuncio_id}
                className={`flex flex-col gap-3 rounded-lg border border-line p-4 sm:p-5 ${
                  a?.fim ? "bg-surface-100" : "bg-surface-200 shadow-card"
                }`}
              >
                {a ? (
                  <>
                    <div className="flex items-start gap-3">
                      <Avatar
                        nome={c.autor_nome}
                        foto={c.autor_foto}
                        tamanho={44}
                        forma={c.autor_tipo === "pessoa" ? "redonda" : "quadrada"}
                        colorida
                        className={a.fim ? "opacity-60" : ""}
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <h3 className={`text-h3 ${a.fim ? "text-ink-muted" : ""}`}>{titulo}</h3>
                        <p className="text-body-sm text-ink-muted">
                          {c.autor_nome} · {formatarLugar(c.bairro, c.cidade)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <p
                        className={`text-body-sm ${anda ? "font-semibold text-cerrado-text" : a.fim ? "text-ink-muted" : "text-ink"}`}
                      >
                        {a.texto}
                      </p>
                      <span aria-hidden className={a.fim ? "opacity-50 grayscale" : ""}>
                        <Etapas feitas={a.feitas} atual={a.atual} rotulo={a.texto} />
                      </span>
                    </div>
                    {/* só o que a barra não diz ("Falta o currículo" já está na linha verde e no quadro de mandar) */}
                    {(vista || !noAr) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {vista && <Selo variante="contorno">Vista pela empresa</Selo>}
                        {!noAr && (
                          <Selo variante="contorno">
                            {STATUS_ANUNCIO[c.anuncio_status as StatusAnuncio]?.nome ?? "Fora do ar"}
                          </Selo>
                        )}
                      </div>
                    )}
                    {!a.fim && (
                      <p className="text-label">
                        {valorDoAnuncio(c)}
                        <span className="font-normal text-ink-muted"> · {rotuloModalidade(c.tipo, c.regime)}</span>
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      {c.status === "match" && <Selo variante="match">Deu match</Selo>}
                      {esperaResposta(c) && <Selo variante="like">Aguardando aceite</Selo>}
                      {c.status === "reserva" && <Selo variante="like">Na reserva</Selo>}
                      {vista && <Selo variante="contorno">Vista pela empresa</Selo>}
                      {esperaCurriculo(c) && <Selo variante="aviso">Falta o currículo</Selo>}
                      {ehInteresse(c) && <Selo variante="aviso">Interesse enviado · falta o currículo</Selo>}
                      {c.status === "dispensada" && <Selo variante="contorno">Não foi dessa vez</Selo>}
                      {c.status === "desfeito" && <Selo variante="contorno">Match desfeito</Selo>}
                      {etapaVisivel && (
                        <Selo
                          variante={
                            etapaVisivel.etapa === "contratado" || etapaVisivel.etapa === "concluido"
                              ? "match"
                              : etapaVisivel.etapa === "nao_seguiu"
                                ? "contorno"
                                : "aviso"
                          }
                        >
                          {ETAPAS_CANDIDATO[etapaVisivel.etapa].paraQuemCurtiu}
                        </Selo>
                      )}
                      <Selo>{rotuloModalidade(c.tipo, c.regime)}</Selo>
                      {!noAr && (
                        <Selo variante="contorno">
                          {STATUS_ANUNCIO[c.anuncio_status as StatusAnuncio]?.nome ?? "Fora do ar"}
                        </Selo>
                      )}
                    </div>
                    <h3 className="text-h3">{titulo}</h3>
                    <p className="text-body-sm text-ink-muted">
                      {c.autor_nome} · {rotuloConta(c.autor_tipo)} · {formatarLugar(c.bairro, c.cidade)}
                    </p>
                    <p className="text-label">{valorDoAnuncio(c)}</p>
                  </>
                )}
                {/* quem publicou decide se aceita; só com o aceite vocês se conectam */}
                {/* na vaga, a barra já mostra o caminho: o quadro só quando falta o currículo para seguir */}
                {(esperaResposta(c) || c.status === "dispensada") &&
                  (!a || (c.status === "pendente" && pedemCurriculo.has(c.anuncio_id))) && (
                  <CaminhoDaCurtida
                    situacao={c.status as "pendente" | "dispensada"}
                    quem={c.autor_nome}
                    servico={c.tipo === "servico"}
                    passoDoCurriculo={c.status === "pendente" && pedemCurriculo.has(c.anuncio_id)}
                    className="rounded-md border border-line bg-surface-100 p-3"
                  />
                )}
                {c.status === "dispensada" && retornos.get(c.anuncio_id) && (
                  <div className="flex flex-col gap-2 rounded-md bg-surface-300 p-3">
                    <p className="text-body-sm">{retornos.get(c.anuncio_id)}</p>
                    <Link
                      href={`/anuncio/${c.anuncio_id}/parecidas`}
                      className="inline-flex min-h-10 items-center self-start text-label underline underline-offset-2"
                    >
                      Ver vagas parecidas
                    </Link>
                  </div>
                )}
                {/* interesse sem currículo: ainda não é candidatura; com o currículo, vira candidatura na hora */}
                {ehInteresse(c) && (
                  <div className="flex flex-col gap-3 rounded-md border-2 border-terra bg-surface-100 p-3 sm:p-4">
                    <p className="text-body-sm">
                      <strong className="font-semibold">Ainda não é candidatura:</strong> falta o currículo.{" "}
                      {c.autor_nome} vê o seu interesse e pode chamar você, se quiser. Mande o currículo e a candidatura
                      sai na hora.
                    </p>
                    <BotaoLink
                      href={`/perfil/curriculo?next=${encodeURIComponent(`/anuncio/${c.anuncio_id}`)}`}
                      variante="primario"
                      className="self-start"
                    >
                      <FileText aria-hidden />
                      Fazer meu currículo
                    </BotaoLink>
                  </div>
                )}
                {/* aceito, falta o currículo: o próximo passo é com a pessoa */}
                {esperaCurriculo(c) && (
                  <div className="flex flex-col gap-3 rounded-md border-2 border-terra bg-surface-100 p-3 sm:p-4">
                    <p className="flex items-center gap-2 text-label">
                      <PartyPopper aria-hidden className="size-[18px] shrink-0 text-terra-text" />
                      {c.autor_nome} aceitou você! Falta só o seu currículo.
                    </p>
                    {/* na vaga, a barra já mostra o caminho */}
                    {!a && <CaminhoDaCurtida situacao="aceita" quem={c.autor_nome} />}
                    <BotaoLink
                      href={`/perfil/curriculo?next=${encodeURIComponent(`/anuncio/${c.anuncio_id}`)}`}
                      variante="primario"
                      className="self-start"
                    >
                      <FileText aria-hidden />
                      Mandar meu currículo
                    </BotaoLink>
                  </div>
                )}
                {c.mensagem && (
                  <p className="rounded-md bg-surface-300 p-3 text-body-sm italic">Sua mensagem: “{c.mensagem}”</p>
                )}
                {/* a nota do processo seletivo: com a resposta da empresa, ou depois de 7 dias esperando (migração 20270928120000) */}
                {c.tipo === "vaga" &&
                  (c.status !== "pendente" || agora - Date.parse(c.curtido_em) >= 7 * 24 * 3600_000) && (
                    <Link
                      href={`/anuncio/${c.anuncio_id}/avaliar`}
                      className="inline-flex min-h-11 items-center gap-2 self-start text-label text-terra-text underline-offset-2 hover:underline"
                    >
                      <Star aria-hidden className="size-4 text-ipe" fill="currentColor" strokeWidth={0} />
                      Avaliar o processo seletivo
                    </Link>
                  )}
                {etapaVisivel && (
                  <p className="text-body-sm text-ink-muted">
                    {nomeCurtoDaConta(c.autor_nome, c.autor_tipo)}{" "}
                    {etapaVisivel.etapa === "nao_seguiu" ? "encerrou o processo" : "atualizou a etapa"}{" "}
                    {tempoRelativo(etapaVisivel.atualizado_em, agora)}.
                  </p>
                )}
                {c.status === "match" && (
                  <div className="flex flex-col gap-2 rounded-md bg-surface-300 p-3">
                    {/* na vaga, a linha verde da barra já diz */}
                    {!a && <p className="text-label text-cerrado-text">Deu match! Agora é só conversar.</p>}
                    <p className="text-body-sm">
                      {diretos.has(c.anuncio_id)
                        ? `${c.autor_nome} libera o contato para quem se interessa: vocês estão conectados.`
                        : `${c.autor_nome} aceitou e vocês estão conectados.`}
                    </p>
                    {c.autor_id && <BotaoConversar outroId={c.autor_id} />}
                    <BotoesContato
                      whatsapp={c.autor_whatsapp}
                      email={c.autor_email}
                      soChat={Boolean(c.so_chat)}
                      // o link: o aceite (a ficha, para quem publicou) ou, no contato direto, o anúncio
                      mensagem={mensagemComLink(
                        `Olá! Deu match no Publike em “${c.titulo}”. Podemos conversar?`,
                        linkDoMatch({
                          anuncioId: c.anuncio_id,
                          perfilId: usuario.id,
                          para: "quem_publicou",
                          direto: diretos.has(c.anuncio_id),
                          servico: c.tipo === "servico",
                        }),
                        // no contato direto, quem publicou pode nunca ter entrado: o link do currículo vai junto
                        c.tipo !== "servico" && diretos.has(c.anuncio_id) && curriculoNaVitrine ? usuario.id : null,
                      )}
                      // o toque da pessoa no contato de quem publicou (Admin › Curtidas; migração 20270219120000)
                      candidatura={{ anuncioId: c.anuncio_id, perfilId: usuario.id }}
                    />
                    {/* desfazer e denunciar na mesma linha (o formulário do desfazer abre embaixo) */}
                    <div className="flex flex-wrap items-start gap-x-1">
                      <DesfazerMatch anuncioId={c.anuncio_id} perfilId={usuario.id} outroNome={c.autor_nome} />
                      <Link
                        href={`/anuncio/${c.anuncio_id}/denunciar`}
                        className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-label text-danger underline-offset-2 hover:underline"
                      >
                        <Flag aria-hidden className="size-4" />
                        Denunciar
                        <span className="sr-only"> {c.tipo === "servico" ? "o serviço" : "a vaga"} {c.titulo}</span>
                      </Link>
                    </div>
                  </div>
                )}
                {c.status === "match" && c.tipo === "vaga" && etapaVisivel?.etapa === "contratado" && (
                  <ContratacaoPublica
                    anuncioId={c.anuncio_id}
                    perfilId={usuario.id}
                    lado="pessoa"
                    okEmpresa={publicas.get(`${c.anuncio_id}:${usuario.id}`)?.ok_empresa ?? false}
                    okPessoa={publicas.get(`${c.anuncio_id}:${usuario.id}`)?.ok_pessoa ?? false}
                    outro={c.autor_nome}
                  />
                )}
                {/* a empresa da vaga confidencial aparece desde o match: no desfeito, ela já é conhecida */}
                {c.status === "desfeito" && c.autor_id && (
                  <div className="flex flex-col gap-2">
                    <p className="text-body-sm text-ink-muted">
                      {desfeitos.get(c.anuncio_id)?.porMim
                        ? `Você desfez o match. Motivo: ${nomeMotivoDesfazer(desfeitos.get(c.anuncio_id)?.motivo).toLowerCase()}.`
                        : `${nomeCurtoDaConta(c.autor_nome, c.autor_tipo)} desfez o match. Motivo: ${motivoParaOutro(desfeitos.get(c.anuncio_id)?.motivo)}.`}
                      {bloqueios.get(c.autor_id)?.ele
                        ? ` ${nomeCurtoDaConta(c.autor_nome, c.autor_tipo)} preferiu não negociar de novo.`
                        : noAr
                          ? ` Se quiser, dá para ${c.tipo === "servico" ? "pedir" : "curtir"} de novo.`
                          : ""}
                    </p>
                    {!bloqueios.get(c.autor_id)?.ele && noAr && (
                      <CurtirDeNovo anuncioId={c.anuncio_id} servico={c.tipo === "servico"} />
                    )}
                    <BotaoBloquear
                      outroId={c.autor_id}
                      outroNome={c.autor_nome}
                      bloqueado={Boolean(bloqueios.get(c.autor_id)?.eu)}
                    />
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-body-sm text-ink-muted">
                  <span>
                    {c.tipo === "servico" ? "Você pediu" : "Você curtiu"} {tempoRelativo(c.curtido_em, agora)}
                  </span>
                  {esperaResposta(c) && noAr && <BotaoCurtir anuncioId={c.anuncio_id} status="pendente" logado />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {fuiParaOSite}
    </div>
  );
}

/**
 * "Fui para o site": as vagas em que a pessoa tocou em "Candidatar no site da empresa". Sem aceite e sem match: a
 * candidatura é no site da empresa (claude/plano-candidatura-no-site-da-empresa.md).
 */
function FuiParaOSite({ idas, agora }: { idas: IdaAoSite[]; agora: number }) {
  return (
    <section aria-labelledby="fui-para-o-site" className="flex flex-col gap-3">
      <div>
        <h2 id="fui-para-o-site" className="text-h3">
          Fui para o site
        </h2>
        <p className="text-body-sm text-ink-muted">
          Vagas em que você tocou em “Candidatar no site da empresa”. A candidatura é feita lá, e a resposta vem da
          empresa, pelo site dela.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface-200">
        {idas.map((i) => {
          const noAr = i.status === "ativo";
          return (
            <li key={i.anuncio_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-label">
                  {noAr ? (
                    <Link href={`/anuncio/${i.anuncio_id}`} className="underline-offset-2 hover:underline">
                      {i.titulo}
                    </Link>
                  ) : (
                    i.titulo
                  )}
                </p>
                <p className="text-body-sm text-ink-muted">
                  {i.empresa} · você foi {tempoRelativo(i.em, agora)}
                  {!noAr && " · a vaga saiu do ar"}
                </p>
              </div>
              {noAr && (
                <a
                  href={linkComOrigem(i.link)}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md border border-line-strong px-3 text-label hover:bg-surface-300"
                >
                  Abrir o site
                  <ExternalLink aria-hidden className="size-4" />
                  <span className="sr-only">(abre em outra aba)</span>
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
