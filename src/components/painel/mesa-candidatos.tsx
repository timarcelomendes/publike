import { ArrowLeft, BadgeCheck, ChevronRight } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { DesafioNoCurriculo } from "@/components/desafio/no-curriculo";
import { BotaoConectar } from "@/components/conexoes/botao-conectar";
import { FichaCandidato } from "@/components/painel/ficha-candidato";
import { FiltrosDaMesa, type OpcaoDoFiltro } from "@/components/painel/filtros-da-mesa";
import { ItemDaLista } from "@/components/painel/item-caixa";
import { RecolherLista } from "@/components/painel/recolher-lista";
import { RegistrarVisitaPerfil } from "@/components/visitas/registrar-visita";
import {
  COOKIE_FILTROS_DA_MESA,
  dicaDosFiltros,
  estadoDosFiltros,
  filtroDoCurriculo,
  fraseDosFiltros,
  type FiltroDoCurriculo,
} from "@/lib/filtros-da-mesa";
import { plural, primeiro } from "@/lib/formato";
import { anunciosComContatoDireto } from "@/lib/servidor/contato-direto";
import { estadosDeConexao } from "@/lib/servidor/conexoes";
import { empresasDosTrabalhos } from "@/lib/servidor/empresas";
import {
  ABA_ANTIGA,
  ABAS,
  abaDe,
  naAba,
  ORDENS,
  ordenar,
  type Aba,
  type ItemCaixa,
  type Ordem,
} from "@/lib/servidor/caixa";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { ExtrasDaFicha } from "@/components/painel/controles-ficha";
import { recursosPagos } from "@/lib/dados";
import { podeUsar } from "@/lib/recursos-pagos";
import { conversaCom } from "@/lib/servidor/conversas";
import { aoVivoAberto, aoVivoDoMes } from "@/lib/servidor/ao-vivo";
import { meetLigado } from "@/lib/servidor/google-meet";
import { videosDaVaga } from "@/lib/servidor/entrevista-video";
import { propostasDaVaga } from "@/lib/servidor/proposta";
import { padroesDaConta, processoDaConta } from "@/lib/servidor/processo";
import { testesDaVaga } from "@/lib/servidor/testes";
import { UUID } from "@/lib/validacao";
import { linkDosProntos, prontosDasMinhasVagas, quemCombina, vagasDeEstagioComProntos } from "@/lib/servidor/prontos";
import { feitasDasRegras } from "@/lib/servidor/regras-tela";
import { DicaUmaVez } from "../ui/dica-uma-vez";

// A mesa de candidatos (claude/plano-fluxo-contratar.md, parte 1): a mesma tela no menu Candidatos (todas as vagas,
// com o filtro de vaga) e na aba Candidatos de cada vaga (já filtrada). As etapas ficam numa linha no alto, na ordem
// do caminho (Novos → Em análise → Entrevista → Contratados, e Não seguiu à parte), com quantos tem em cada uma; a
// etapa escolhida (`?aba=`, ou `?etapa=` na vaga) lista os candidatos embaixo, um por linha, e a ficha de quem está
// aberto fica ao lado (no celular, a lista e a ficha viram duas telas). Sem etapa pedida, abre na que pede ação.
//
// Antes das etapas, "Esperam você" (`?aba=espera`; 04/12/2026, Marcelo: o número do menu Candidatos é o mesmo da
// saudação do Início, e tocar nele mostra essas pessoas): de todas as etapas, quem espera a sua resposta (a
// candidatura sem decisão) ou o seu retorno (aceita há 5 dias ou mais sem uma palavra sua), quem espera há mais
// tempo primeiro. É a lista que abre quando alguém espera, e a dos avisos.

type Busca = Record<string, string | string[] | undefined>;

/** A lista aberta: uma etapa ou "Esperam você". */
type Lista = Aba | "espera";

/** O que cada seção diz, embaixo do nome da etapa. */
const O_QUE_FAZER: Record<Aba, string> = {
  novos: "esperam a sua resposta",
  entrevista: "marque, confirme e decida",
  analise: "você está olhando",
  contratados: "fim do caminho",
  nao_seguiu: "dispensados e quem não seguiu",
};

/** As etapas no alto, na ordem do caminho; Não seguiu fica à parte, no fim. */
const CAMINHO: Aba[] = ["novos", "analise", "entrevista", "contratados"];

/** Na Entrevista: o horário que já passou, o que vem, quem escolhe o horário e quem ainda não tem data. */
function grupoDaEntrevista(c: ItemCaixa, agora: number): "passou" | "marcada" | "sem_data" {
  if (!c.entrevista) return "sem_data";
  if (c.entrevista.situacao === "escolher") return "sem_data";
  return new Date(c.entrevista.quando).getTime() < agora ? "passou" : "marcada";
}
const GRUPOS_DA_ENTREVISTA = [
  { valor: "passou" as const, nome: "Já aconteceu: decida" },
  { valor: "marcada" as const, nome: "Marcadas" },
  { valor: "sem_data" as const, nome: "Escolhendo o horário ou sem data" },
];

export async function MesaDeCandidatos({
  itens,
  sp,
  agora,
  comIA,
  base,
  vagaFixa = null,
  acima,
  euId,
}: {
  /** quem age (a conta): para a conversa dentro da ficha */
  euId: string;
  itens: ItemCaixa[];
  sp: Busca;
  agora: number;
  comIA: boolean;
  /** a página da mesa: "/painel/caixa" ou "/painel/anuncio/<id>" */
  base: string;
  /** dentro da vaga: só os candidatos dela, sem o filtro de vaga */
  vagaFixa?: string | null;
  /** o que vai no alto, à direita do filtro (Triagem rápida, planilha) */
  acima?: ReactNode;
}) {
  // as vagas que têm candidato, para o filtro
  const vagas = new Map<string, { id: string; titulo: string; total: number }>();
  for (const c of itens) {
    const v = vagas.get(c.anuncio_id) ?? { id: c.anuncio_id, titulo: c.anuncio_titulo, total: 0 };
    v.total++;
    vagas.set(c.anuncio_id, v);
  }
  const pedidaVaga = primeiro(sp.vaga);
  const vaga = vagaFixa ?? (pedidaVaga && UUID.test(pedidaVaga) && vagas.has(pedidaVaga) ? pedidaVaga : null);
  const daVagaToda = vaga ? itens.filter((c) => c.anuncio_id === vaga) : itens;
  // o currículo (02/12/2026; Marcelo: "precisa ter um filtro por candidatos com currículo"): só quem mandou
  // (`?curriculo=com`) ou só quem ainda não mandou (`sem`), nas etapas e na lista; os números são da vaga escolhida
  const comCurriculo = daVagaToda.filter((c) => c.tem_curriculo).length;
  const semCurriculo = daVagaToda.length - comCurriculo;
  const curriculo = filtroDoCurriculo(primeiro(sp.curriculo));
  const daVaga = curriculo
    ? daVagaToda.filter((c) => Boolean(c.tem_curriculo) === (curriculo === "com"))
    : daVagaToda;

  // ?aba= (Candidatos) ou ?etapa= (a vaga e os números do alto): uma etapa só, ou "espera"
  const pedidaAba = primeiro(sp.aba) ?? primeiro(sp.etapa) ?? "";
  const ETAPA_ANTIGA: Record<string, Aba> = { ...ABA_ANTIGA, novo: "novos", contratado: "contratados" };
  const so: Lista | null =
    pedidaAba === "espera"
      ? "espera"
      : ABAS.some((a) => a.valor === pedidaAba)
        ? (pedidaAba as Aba)
        : (ETAPA_ANTIGA[pedidaAba] ?? null);
  const pedidaOrdem = primeiro(sp.ordem) ?? "";
  const ordem: Ordem = ORDENS.some((o) => o.valor === pedidaOrdem) ? (pedidaOrdem as Ordem) : "";
  const porEtapa = Object.fromEntries(
    ABAS.map((a) => [a.valor, ordenar(a.valor, daVaga.filter(naAba[a.valor]), ordem)]),
  ) as Record<Aba, ItemCaixa[]>;
  // quem espera você, de todas as etapas (com a vaga e o currículo escolhidos; sem filtro, o número do menu)
  const esperamVoce = ordenar("espera", daVaga.filter((c) => c.espera), ordem);
  const pedido = primeiro(sp.c);
  const escolhido = Boolean(pedido && itens.some((c) => c.chave === pedido));
  const daPessoa = escolhido ? (itens.find((c) => c.chave === pedido) ?? null) : null;
  // a lista: a pedida; senão a etapa de quem foi aberto; senão a que pede ação (quem espera você, os novos, a
  // entrevista que já passou), e por fim a primeira etapa com alguém
  const passou = porEtapa.entrevista.some((c) => grupoDaEntrevista(c, agora) === "passou");
  const atual: Lista =
    so ??
    (daPessoa ? abaDe(daPessoa) : null) ??
    (esperamVoce.length
      ? "espera"
      : porEtapa.novos.length
        ? "novos"
        : passou
          ? "entrevista"
          : ((["analise", "entrevista", "contratados", "nao_seguiu"] as Aba[]).find((a) => porEtapa[a].length) ??
            "novos"));
  // a ordem de passar (anterior e próximo): a da lista aberta
  const emOrdem = atual === "espera" ? esperamVoce : porEtapa[atual];
  const aberto: ItemCaixa | null = escolhido
    ? (itens.find((c) => c.chave === pedido) ?? null)
    : (emOrdem.find((c) => c.espera) ?? emOrdem[0] ?? null);
  const nomeDaLista = atual === "espera" ? "Esperam você" : (ABAS.find((a) => a.valor === atual)?.nome ?? atual);
  const posicao = aberto ? emOrdem.findIndex((c) => c.chave === aberto.chave) : -1;

  const href = (mudar: { aba?: Lista | null; c?: string | null }) => {
    const q = new URLSearchParams();
    const aba = mudar.aba !== undefined ? mudar.aba : atual;
    if (aba) q.set(vagaFixa ? "etapa" : "aba", aba);
    if (vaga && !vagaFixa) q.set("vaga", vaga);
    if (ordem) q.set("ordem", ordem);
    if (curriculo) q.set("curriculo", curriculo);
    if (mudar.c) q.set("c", mudar.c);
    const texto = q.toString();
    return texto ? `${base}?${texto}` : base;
  };
  // trocar o filtro do currículo ou limpar os filtros: a etapa pedida e a ordem ficam, a ficha aberta sai (a pessoa
  // pode ficar de fora)
  const hrefDosFiltros = (mudar: { vaga: string | null; curriculo: FiltroDoCurriculo }) => {
    const q = new URLSearchParams();
    if (so) q.set(vagaFixa ? "etapa" : "aba", so);
    if (mudar.vaga && !vagaFixa) q.set("vaga", mudar.vaga);
    if (ordem) q.set("ordem", ordem);
    if (mudar.curriculo) q.set("curriculo", mudar.curriculo);
    const texto = q.toString();
    return texto ? `${base}?${texto}` : base;
  };
  const hrefDoCurriculo = (valor: FiltroDoCurriculo) => hrefDosFiltros({ vaga, curriculo: valor });
  // a linha do currículo só aparece quando separa alguém (uns com currículo e outros sem), ou ligada (para desligar)
  const mostrarCurriculo = curriculo !== null || (comCurriculo > 0 && semCurriculo > 0);
  const anterior = posicao > 0 ? href({ c: emOrdem[posicao - 1].chave }) : null;
  const proximo = posicao >= 0 && posicao < emOrdem.length - 1 ? href({ c: emOrdem[posicao + 1].chave }) : null;
  // depois de responder, abre o próximo que ainda espera (ou o anterior, se era o último)
  const seguinte = posicao >= 0 ? (emOrdem[posicao + 1] ?? emOrdem[posicao - 1] ?? null) : (emOrdem[0] ?? null);
  const depois = href({ c: seguinte && seguinte.chave !== aberto?.chave ? seguinte.chave : null });

  const [conexao, direto, empresas, extras] = aberto
    ? await Promise.all([
        estadosDeConexao([aberto.perfil_id]).then((m) => m.get(aberto.perfil_id) ?? null),
        anunciosComContatoDireto([aberto.anuncio_id]).then((s) => s.has(aberto.anuncio_id)),
        aberto.curriculo
          ? criarClienteServidor().then((s) => empresasDosTrabalhos(s, aberto.curriculo!.experiencias))
          : Promise.resolve({}),
        extrasDaFicha(aberto, itens, agora),
      ])
    : [null, false, {}, null];
  const listaDeVagas = [...vagas.values()].sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));

  // os filtros com o nome de cada um, num quadro que abre e fecha (lib/filtros-da-mesa.ts): Vaga (no menu
  // Candidatos, com mais de uma vaga), Currículo (quando separa alguém) e Ordem (com mais de um candidato)
  const opcoesDaVaga: OpcaoDoFiltro[] | null =
    !vagaFixa && vagas.size > 1
      ? [
          { nome: "Todas as vagas", numero: itens.length, href: vagaHref(base, null, ordem, curriculo), ativo: !vaga },
          ...listaDeVagas.map((v) => ({
            nome: v.titulo,
            numero: v.total,
            href: vagaHref(base, v.id, ordem, curriculo),
            ativo: vaga === v.id,
          })),
        ]
      : null;
  const opcoesDoCurriculo: OpcaoDoFiltro[] | null = mostrarCurriculo
    ? [
        { nome: "Todos", numero: daVagaToda.length, href: hrefDoCurriculo(null), ativo: !curriculo },
        { nome: "Mandou currículo", numero: comCurriculo, href: hrefDoCurriculo("com"), ativo: curriculo === "com" },
        { nome: "Ainda não mandou", numero: semCurriculo, href: hrefDoCurriculo("sem"), ativo: curriculo === "sem" },
      ].filter((o) => o.numero > 0 || o.ativo)
    : null;
  const mostrarOrdem = daVaga.length > 1;
  const filtrado = Boolean((vaga && !vagaFixa) || curriculo);
  // aberto ou fechado, como a pessoa deixou neste aparelho (fechado na primeira vez, com a dica de que estão ali)
  const { abertos, conhece } = estadoDosFiltros((await cookies()).get(COOKIE_FILTROS_DA_MESA)?.value);
  const dica = conhece
    ? null
    : dicaDosFiltros({ vaga: Boolean(opcoesDaVaga), curriculo: Boolean(opcoesDoCurriculo), ordem: mostrarOrdem });

  return (
    <div className="flex flex-col gap-4">
      {acima && (
        <div className={`flex flex-wrap items-center justify-end gap-2 ${escolhido ? "max-lg:hidden" : ""}`}>
          {acima}
        </div>
      )}
      {opcoesDaVaga || opcoesDoCurriculo || mostrarOrdem ? (
        <FiltrosDaMesa
          abertos={abertos}
          dica={dica}
          frase={fraseDosFiltros({
            mostrando: daVaga.length,
            total: itens.length,
            vaga: vaga && !vagaFixa ? (vagas.get(vaga)?.titulo ?? null) : null,
            curriculo,
          })}
          limpar={filtrado ? hrefDosFiltros({ vaga: null, curriculo: null }) : null}
          vaga={opcoesDaVaga ? { opcoes: opcoesDaVaga, emLista: listaDeVagas.length > 4 } : null}
          curriculo={opcoesDoCurriculo}
          ordem={mostrarOrdem ? { atual: ordem, base: href({}) } : null}
          // no celular, com alguém aberto, os filtros saem e a ficha sobe
          className={escolhido ? "max-lg:hidden" : ""}
        />
      ) : null}

      {!escolhido && (
        <DicaUmaVez chave="publike_dica_mesa">
          toque no nome para abrir a ficha. Embaixo dela fica o próximo passo (Chamar para entrevista, Contratar,
          Dispensar), e tudo tem Desfazer. Quem espera você vem primeiro.
        </DicaUmaVez>
      )}

      <EtapasNoAlto
        porEtapa={porEtapa}
        esperamVoce={esperamVoce}
        agora={agora}
        atual={atual}
        href={(aba) => href({ aba, c: null })}
        esconderNoCelular={escolhido}
      />

      {/* a lista fica estreita (de 17rem a 22rem, pela largura que sobra) e a ficha leva o resto; "Recolher a lista",
          no pé dela, deixa só as fotos e a ficha quase na largura toda (recolher-lista.tsx) */}
      <div
        data-mesa-grade
        className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[clamp(17rem,27%,22rem)_minmax(0,1fr)]"
      >
        <div className={escolhido ? "hidden lg:block" : ""}>
          <div
            aria-label={atual === "espera" ? "Candidatos que esperam você" : `Candidatos em ${nomeDaLista}`}
            role="region"
            className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface-200 lg:max-h-[calc(100dvh-13rem)] lg:overflow-y-auto"
          >
            {emOrdem.length === 0 ? (
              <p data-mesa-texto className="px-4 py-6 text-body-sm text-ink-muted">
                {curriculo ? (
                  <>
                    {curriculo === "com"
                      ? `Ninguém com currículo ${atual === "espera" ? "esperando você" : "nesta etapa"}.`
                      : `Ninguém sem currículo ${atual === "espera" ? "esperando você" : "nesta etapa"}.`}{" "}
                    <Link
                      href={hrefDoCurriculo(null)}
                      scroll={false}
                      className="text-ink underline underline-offset-2"
                    >
                      Mostrar todos
                    </Link>
                  </>
                ) : atual === "espera" ? (
                  "Ninguém espera você agora: todos tiveram a sua resposta. Quem se candidatar aparece aqui."
                ) : (
                  ABAS.find((a) => a.valor === atual)?.vazio
                )}
              </p>
            ) : atual === "entrevista" ? (
              GRUPOS_DA_ENTREVISTA.map((g) => {
                const doGrupo = emOrdem.filter((c) => grupoDaEntrevista(c, agora) === g.valor);
                if (!doGrupo.length) return null;
                return (
                  <div key={g.valor} className="relative border-b border-line last:border-b-0">
                    <p
                      data-mesa-texto
                      className={`px-4 pt-2.5 pb-1 text-caption ${
                        g.valor === "passou" ? "font-semibold text-terra-text" : "text-ink-muted"
                      }`}
                    >
                      {g.nome}
                    </p>
                    <ul className="flex flex-col divide-y divide-line">
                      {doGrupo.map((c) => (
                        <ItemDaLista
                          key={c.chave}
                          c={c}
                          agora={agora}
                          href={href({ c: c.chave })}
                          aberto={c === aberto}
                          comVaga={!vaga}
                        />
                      ))}
                    </ul>
                  </div>
                );
              })
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {emOrdem.map((c) => (
                  <ItemDaLista
                    key={c.chave}
                    c={c}
                    agora={agora}
                    href={href({ c: c.chave })}
                    aberto={c === aberto}
                    comVaga={!vaga}
                  />
                ))}
              </ul>
            )}
            {/* o fim dos novos: quem está pronto para assumir e ainda não curtiu (migração 20270922120000) */}
            {atual === "novos" && <MaisGentePronta vaga={vaga} />}
            {/* no pé da lista (como o "Recolher o menu"), sempre à vista quando a lista rola */}
            <div className="sticky bottom-0 mt-auto hidden border-t border-line bg-surface-200 lg:block">
              <RecolherLista />
            </div>
          </div>
        </div>

        <div className={escolhido ? "flex flex-col gap-3" : "hidden lg:flex lg:flex-col lg:gap-3"}>
          {escolhido && (
            <Link
              href={href({ c: null })}
              scroll={false}
              className="inline-flex min-h-11 items-center gap-2 self-start text-label text-ink-muted hover:text-ink lg:hidden"
            >
              <ArrowLeft aria-hidden className="size-4" />
              Voltar à lista
            </Link>
          )}
          {aberto && (
            // a empresa abriu a candidatura: a pessoa fica sabendo (só quando a ficha aparece na tela)
            <RegistrarVisitaPerfil
              key={aberto.chave}
              perfilId={aberto.perfil_id}
              onde="candidatura"
              anuncioId={aberto.anuncio_id}
            />
          )}
          {aberto ? (
            // uma ficha por pessoa: trocar de candidato (outra aba, outro nome, anterior e próximo) começa a ficha do
            // zero, sem levar a etapa, a anotação ou o rascunho da pessoa aberta antes
            <FichaCandidato
              key={`ficha:${aberto.chave}`}
              c={aberto}
              empresas={empresas}
              direto={direto}
              agora={agora}
              anterior={anterior}
              proximo={proximo}
              depois={depois}
              comIA={comIA}
              base={base}
              extras={extras?.ficha ?? null}
              conversa={extras?.conversa ?? null}
              euId={euId}
              desafio={
                <Suspense fallback={null}>
                  <DesafioNoCurriculo key={aberto.perfil_id} perfilId={aberto.perfil_id} empresa />
                </Suspense>
              }
              conectar={
                <BotaoConectar
                  key={aberto.perfil_id}
                  outroId={aberto.perfil_id}
                  outroNome={aberto.nome}
                  estado={conexao}
                  logado
                  voltar={href({ c: aberto.chave })}
                  para="talento"
                  jeito="cartao"
                />
              }
            />
          ) : (
            <p className="rounded-lg border border-dashed border-line-strong px-4 py-10 text-center text-body-sm text-ink-muted">
              Ninguém por aqui ainda. Quem se candidatar aparece na lista.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * O que a ficha de quem está aberto precisa além do item: a etapa, a entrevista, a vaga (quantas pessoas, quantos
 * contratados), a chamada pelo Publike, a entrevista gravada, os testes da vaga, a proposta e a conversa.
 */
async function extrasDaFicha(aberto: ItemCaixa, itens: ItemCaixa[], agora: number) {
  const [recursos, videos, testes, propostas, conversa, regras, processo, padroes, aoVivoNoMes] = await Promise.all([
    recursosPagos(),
    videosDaVaga(aberto.anuncio_id),
    testesDaVaga(aberto.anuncio_id),
    propostasDaVaga(aberto.anuncio_id),
    aberto.status === "match" ? conversaCom(aberto.perfil_id) : Promise.resolve(null),
    feitasDasRegras(aberto.anuncio_id, aberto.perfil_id),
    // as regras do processo e o padrão da proposta (Configurações; migração 20270315120000)
    processoDaConta(),
    padroesDaConta(),
    // as entrevistas ao vivo do mês (migração 20270420120000)
    aoVivoDoMes(),
  ]);
  // pago ou no grátis do mês (migração 20270730120000; o banco confere o que sobra)
  const videoLiberado = podeUsar(recursos?.video);
  const ficha: ExtrasDaFicha = {
    aba: abaDe(aberto),
    entrevista: aberto.entrevista,
    agora,
    vaga: {
      titulo: aberto.anuncio_titulo,
      noAr: aberto.vagaNoAr,
      preenchida: aberto.vagaPreenchida,
      quantas: aberto.vagaQuantas,
      contratados: itens.filter((c) => c.anuncio_id === aberto.anuncio_id && abaDe(c) === "contratados").length,
    },
    endereco: aberto.endereco,
    aoVivo: videoLiberado && aoVivoAberto(aoVivoNoMes),
    aoVivoNoMes: videoLiberado ? aoVivoNoMes : null,
    meet: meetLigado(),
    video: { liberado: videoLiberado, atual: videos?.get(aberto.perfil_id) ?? null },
    testes: testes.map((t) => ({ id: t.modelo_id, titulo: t.titulo })),
    proposta: propostas?.get(aberto.perfil_id) ?? null,
    regras,
    processo,
    padroes: padroes ? { proposta: padroes.proposta, documentos: padroes.documentos } : null,
  };
  return {
    ficha,
    conversa: conversa
      ? { conversaId: conversa.conversaId, mensagens: conversa.mensagens, verLida: conversa.verLida }
      : null,
  };
}

/** Trocar de vaga: a etapa volta à que pede ação; a ordem e o filtro do currículo vão junto. */
function vagaHref(base: string, vaga: string | null, ordem: Ordem, curriculo: FiltroDoCurriculo) {
  const q = new URLSearchParams();
  if (vaga) q.set("vaga", vaga);
  if (ordem) q.set("ordem", ordem);
  if (curriculo) q.set("curriculo", curriculo);
  const texto = q.toString();
  return texto ? `${base}?${texto}` : base;
}

/**
 * As etapas numa linha no alto, na ordem do caminho, com quantos tem em cada uma (e quantos esperam você em cada uma);
 * a escolhida fica marcada e lista os candidatos embaixo. Não seguiu fica à parte, depois de um traço. No celular, a
 * linha rola de lado dentro dela mesma. Antes das etapas, "Esperam você" (quando alguém espera): a lista de quem
 * espera a sua resposta ou o seu retorno, de todas as etapas.
 */
function EtapasNoAlto({
  porEtapa,
  esperamVoce,
  agora,
  atual,
  href,
  esconderNoCelular,
}: {
  porEtapa: Record<Aba, ItemCaixa[]>;
  esperamVoce: ItemCaixa[];
  agora: number;
  atual: Lista;
  href: (aba: Lista) => string;
  esconderNoCelular: boolean;
}) {
  const item = (aba: Aba) => {
    const nome = ABAS.find((a) => a.valor === aba)?.nome ?? aba;
    const lista = porEtapa[aba];
    const esperam = lista.filter((c) => c.espera).length;
    const ativa = aba === atual;
    return (
      <Link
        href={href(aba)}
        scroll={false}
        aria-current={ativa ? "page" : undefined}
        className={`flex min-h-16 min-w-[8.5rem] shrink-0 snap-start flex-col justify-center gap-0.5 rounded-md px-3.5 py-2 transition-colors lg:min-w-0 lg:flex-1 ${
          ativa ? "bg-ink text-surface-100" : "hover:bg-surface-300"
        }`}
      >
        <span className="flex items-baseline gap-2">
          <span className="font-display text-h3 tabular-nums">{lista.length}</span>
          <span className="text-label">{nome}</span>
        </span>
        <span className={`text-caption ${ativa ? "text-surface-100/80" : "text-ink-muted"}`}>
          {esperam > 0 ? (
            <span className={ativa ? "font-semibold" : "font-semibold text-terra-text"}>
              {esperam === 1 ? "1 espera você" : `${esperam} esperam você`}
            </span>
          ) : (
            O_QUE_FAZER[aba]
          )}
        </span>
      </Link>
    );
  };

  // "Esperam você": quantos e há quanto tempo espera quem espera há mais tempo
  const n = esperamVoce.length;
  const naEspera = atual === "espera";
  const maisAntiga = n ? Math.min(...esperamVoce.map((c) => Date.parse(c.curtido_em))) : agora;
  const dias = Math.max(0, Math.floor((agora - maisAntiga) / 864e5));
  const espera =
    n > 0 || naEspera ? (
      <div
        className={`shrink-0 rounded-lg border p-1.5 lg:w-60 ${
          naEspera ? "border-line bg-surface-200" : "border-terra/40 bg-terra-soft"
        }`}
      >
        <Link
          href={href("espera")}
          scroll={false}
          aria-current={naEspera ? "page" : undefined}
          className={`flex min-h-16 items-center gap-3 rounded-md px-3.5 py-2 transition-colors ${
            naEspera ? "bg-ink text-surface-100" : "hover:bg-surface-100/60"
          }`}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-baseline gap-2">
              <span className={`font-display text-h3 tabular-nums ${naEspera ? "" : "text-terra-text"}`}>{n}</span>
              <span className="text-label">{n === 1 ? "Espera você" : "Esperam você"}</span>
            </span>
            <span className={`text-caption ${naEspera ? "text-surface-100/80" : "text-ink-muted"}`}>
              {n === 0
                ? "ninguém agora"
                : dias >= 1
                  ? `${n === 1 ? "há" : "a mais antiga há"} ${plural(dias, "dia", "dias")}`
                  : n === 1
                    ? "chegou hoje"
                    : "chegaram hoje"}
            </span>
          </span>
          {!naEspera && <ChevronRight aria-hidden className="size-5 shrink-0 text-terra-text lg:hidden" />}
        </Link>
      </div>
    ) : null;

  return (
    <div className={`flex flex-col gap-3 lg:flex-row lg:items-end ${esconderNoCelular ? "max-lg:hidden" : ""}`}>
      {espera}
      {/* o nome em cima, como nos filtros: quem nunca viu a tela sabe o que é a linha */}
      <nav aria-labelledby="etapas-da-mesa" className="flex min-w-0 flex-1 flex-col gap-2">
        <p id="etapas-da-mesa" className="text-label text-ink-muted">
          Etapa do processo
        </p>
        <div className="flex snap-x items-stretch gap-1 overflow-x-auto rounded-lg border border-line bg-surface-200 p-1.5 [scrollbar-width:thin]">
          {CAMINHO.map((aba, i) => (
            <div key={aba} className="flex shrink-0 items-center gap-1 lg:min-w-0 lg:flex-1">
              {i > 0 && <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />}
              {item(aba)}
            </div>
          ))}
          <span aria-hidden className="mx-1 w-px shrink-0 self-stretch bg-line" />
          <div className="flex shrink-0 lg:min-w-0 lg:flex-1">{item("nao_seguiu")}</div>
        </div>
      </nav>
    </div>
  );
}

/**
 * No fim da fila dos novos: "Quer mais gente?" com as pessoas prontas para assumir a vaga (a escolhida, ou a que tem
 * mais prontas). Leva a Talentos › Para a sua vaga, na lista dos prontos.
 */
async function MaisGentePronta({ vaga }: { vaga: string | null }) {
  const [prontos, estagios] = await Promise.all([prontosDasMinhasVagas(), vagasDeEstagioComProntos()]);
  const alvo = vaga ?? [...prontos.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const n = alvo ? (prontos.get(alvo) ?? 0) : 0;
  if (!alvo || !n) return null;
  const estagio = estagios.has(alvo);
  return (
    <Link
      href={linkDosProntos(alvo)}
      data-mesa-texto
      className="flex items-start gap-2.5 border-t border-line bg-surface-300/60 px-4 py-3.5 text-body-sm hover:bg-surface-300"
    >
      <BadgeCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-cerrado-text" />
      <span className="flex flex-col gap-0.5">
        <span className="font-semibold text-ink">Quer mais gente?</span>
        <span className="text-ink-muted">
          {quemCombina(n, estagio)} {vaga ? "para esta vaga" : "para uma das suas vagas"}. Não são candidatos: ainda não{" "}
          {n === 1 ? "se candidatou" : "se candidataram"}. Ver e convidar
        </span>
      </span>
      <ChevronRight aria-hidden className="mt-0.5 ml-auto size-4 shrink-0 text-ink-muted" />
    </Link>
  );
}
