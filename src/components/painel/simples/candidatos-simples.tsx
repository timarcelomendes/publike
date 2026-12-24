import { CalendarClock, ChevronDown, Megaphone, MessagesSquare } from "lucide-react";
import Link from "@/components/link";
import type { ReactNode } from "react";
import { ConviteNotificacoes } from "@/components/convite-notificacoes";
import { CurriculoResumo } from "@/components/curriculo-resumo";
import { SeloVerificado } from "@/components/selo-verificado";
import { Aviso, Avatar, Vazio } from "@/components/ui/basicos";
import { BotaoLink, classesChip } from "@/components/ui/botao";
import { AceiteWhatsapp } from "@/components/whatsapp/aceite-whatsapp";
import { meuWhatsapp } from "@/lib/acoes/whatsapp";
import { esperaResposta } from "@/lib/constantes";
import { caminhoConversa } from "@/lib/conversas";
import { listarMeusAnuncios, obterMeuPerfil } from "@/lib/dados";
import { formatarLugar, linkWhatsApp, plural, tempoRelativo } from "@/lib/formato";
import { linkDoMatch, mensagemComLink } from "@/lib/link-do-match";
import { estudoEmUmaLinha, experienciaEmUmaLinha, mensagemDoChamado, pertoDaVaga } from "@/lib/painel-simples";
import { enderecoCompleto, quandoDaEntrevista } from "@/lib/recrutamento";
import { vapidPublica } from "@/lib/servidor/ambiente";
import { abaDe, montarCaixa, ordenar, type ItemCaixa } from "@/lib/servidor/caixa";
import { anunciosComContatoDireto } from "@/lib/servidor/contato-direto";
import { avisoDoSimplesPendente } from "@/lib/servidor/visao-do-painel";
import { agoraDaRequisicao } from "@/lib/tempo";
import type { MeuAnuncio } from "@/lib/tipos";
import { mensagemDoMomento } from "@/lib/whatsapp";
import { CabecalhoDaPagina } from "../cabecalho-da-pagina";
import { JanelaDoCurriculo } from "../janela-curriculo";
import {
  AcoesDaEspera,
  AcoesDoChamado,
  AvisoDoSimples,
  LinkDoWhatsapp,
  PessoaNaLista,
  ProvedorDoSimples,
} from "./acoes-simples";

// O painel simples de quem contrata (10/12/2026, claude/plano-painel-simples-e-completo.md; Marcelo: "uma opção
// simplificada, que a empresa faça tudo de maneira rápida"). A tela de entrada (/painel e /painel/caixa): quem espera
// você, por vaga, com três botões (Chamar no WhatsApp, Ver currículo, Não serve); quem você já chamou (Contratei,
// Não deu certo, Marcar entrevista); e, fechados no fim, os contratados e quem não serviu. Sem etapas, quadro,
// porcentagens nem ferramentas: tudo isso fica no completo, e os dois mexem nos mesmos candidatos.

type Grupo = "espera" | "interesse" | "chamados" | "contratados" | "naoServiram";

/** Onde cada pessoa fica no simples. */
function grupoDe(c: ItemCaixa): Grupo {
  if (c.status === "dispensada" || c.status === "desfeito") return "naoServiram";
  const aba = abaDe(c);
  if (aba === "nao_seguiu") return "naoServiram";
  if (aba === "contratados") return "contratados";
  // demonstrou interesse sem currículo: não é candidatura, não espera resposta (dá para chamar)
  if (c.interesse) return "interesse";
  // a candidatura sem resposta e quem você aceitou e não procurou há 5 dias (o número do menu)
  if (esperaResposta(c) || c.espera) return "espera";
  return "chamados";
}

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;

export async function CandidatosSimples({
  destaque = null,
  vaga = null,
  naEntrada = false,
}: {
  /** "anúncio:perfil" (o link do aviso de candidato novo): rola até a pessoa e marca */
  destaque?: string | null;
  /** só os candidatos de uma vaga (o "Ver candidatos" de Vagas) */
  vaga?: string | null;
  /** aberto em /painel (o "Publicar vaga" do menu já é o botão terra da tela) */
  naEntrada?: boolean;
}) {
  const agora = await agoraDaRequisicao();
  const [todos, perfil, anuncios, avisoPendente, whatsapp] = await Promise.all([
    montarCaixa(agora, { semAderencia: true }),
    obterMeuPerfil().catch(() => null),
    listarMeusAnuncios().catch((): MeuAnuncio[] => []),
    avisoDoSimplesPendente(),
    meuWhatsapp().catch(() => null),
  ]);
  const vagas = anuncios.filter((a) => a.tipo === "vaga");
  const noAr = vagas.filter((a) => a.status === "ativo" && Date.parse(a.expira_em) > agora);
  const daVaga = vaga ? (vagas.find((v) => v.id === vaga) ?? null) : null;
  const aviso = avisoPendente ? <AvisoDoSimples /> : null;

  if (!todos) {
    return (
      <div className="flex flex-col gap-6">
        {aviso}
        <CabecalhoDaPagina titulo="Candidatos" />
        <Aviso tipo="alerta" titulo="Não deu para carregar os candidatos agora">
          Tente de novo em instantes.
        </Aviso>
      </div>
    );
  }

  // a conta sem vaga: publicar é o começo
  if (!vagas.length && !todos.length) {
    return (
      <div className="flex flex-col gap-6">
        {aviso}
        <Vazio
          icone={Megaphone}
          titulo="Publique sua primeira vaga"
          acao={
            <BotaoLink href="/publicar" variante={naEntrada ? "secundario" : "primario"}>
              Publicar vaga
            </BotaoLink>
          }
        >
          Leva uns minutos. Quem se candidatar aparece aqui, e você chama no WhatsApp com um toque.
        </Vazio>
      </div>
    );
  }

  const itens = daVaga ? todos.filter((c) => c.anuncio_id === daVaga.id) : todos;
  const por: Record<Grupo, ItemCaixa[]> = { espera: [], interesse: [], chamados: [], contratados: [], naoServiram: [] };
  for (const c of itens) por[grupoDe(c)].push(c);

  // quem espera, por vaga: a vaga de quem espera há mais tempo primeiro e, nela, quem espera há mais tempo
  const espera = ordenar("espera", por.espera);
  const porVaga = new Map<string, ItemCaixa[]>();
  for (const c of espera) porVaga.set(c.anuncio_id, [...(porVaga.get(c.anuncio_id) ?? []), c]);
  // quem você chamou: com entrevista primeiro (a mais perto), depois quem chegou por último
  const chamados = [...por.chamados].sort(
    (a, b) =>
      Number(Boolean(b.entrevista)) - Number(Boolean(a.entrevista)) ||
      (a.entrevista && b.entrevista ? Date.parse(a.entrevista.quando) - Date.parse(b.entrevista.quando) : 0) ||
      Date.parse(b.curtido_em) - Date.parse(a.curtido_em),
  );
  const recentes = (l: ItemCaixa[]) =>
    [...l].sort((a, b) => Date.parse(b.etapa_em ?? b.curtido_em) - Date.parse(a.etapa_em ?? a.curtido_em));

  // os contratados de cada vaga (o "Contratei" que completa a vaga pergunta se fecha)
  const contratadosDa = new Map<string, number>();
  for (const c of todos)
    if (grupoDe(c) === "contratados") contratadosDa.set(c.anuncio_id, (contratadosDa.get(c.anuncio_id) ?? 0) + 1);
  const comWhatsapp = [...chamados, ...por.contratados].filter((c) => c.whatsapp);
  const diretas = await anunciosComContatoDireto([...new Set(comWhatsapp.map((c) => c.anuncio_id))]);
  const empresa = perfil?.nome ?? null;
  const hoje = new Date(agora - 3 * 3600e3).toISOString().slice(0, 7);

  /** O WhatsApp de quem já foi chamado, com a mensagem do momento (a primeira conversa, a entrevista, o primeiro dia). */
  const whatsappDe = (c: ItemCaixa) => {
    if (!c.whatsapp) return null;
    const contratado = grupoDe(c) === "contratados";
    const link = linkDoMatch({
      anuncioId: c.anuncio_id,
      perfilId: c.perfil_id,
      para: "quem_curtiu",
      direto: diretas.has(c.anuncio_id),
    });
    if (!contratado && !c.entrevista) {
      const texto = mensagemDoChamado({ primeiro: primeiroNome(c.nome), empresa, vaga: c.anuncio_titulo });
      return linkWhatsApp(c.whatsapp, mensagemComLink(texto, link));
    }
    const m = mensagemDoMomento({
      nome: c.nome,
      empresa: empresa ?? "empresa",
      vaga: c.anuncio_titulo,
      coluna: contratado ? "contratado" : "entrevista",
      entrevista: c.entrevista,
    });
    return linkWhatsApp(c.whatsapp, m.comLink ? mensagemComLink(m.texto, link) : m.texto);
  };

  /** O "Ver currículo": a janela com o currículo e as respostas da vaga (sem currículo, só as respostas). */
  const verCurriculo = (c: ItemCaixa, tamanho: "sm" | "md" = "md", leve = false) => {
    const respostas = c.respostas.filter((r) => r.resposta);
    if (!c.curriculo && !respostas.length) return undefined;
    return (
      <JanelaDoCurriculo
        nome={primeiroNome(c.nome)}
        rotulo={leve ? (c.curriculo ? "Currículo" : "Respostas") : c.curriculo ? "Ver currículo" : "Ver respostas"}
        tamanho={tamanho}
        leve={leve}
      >
        <div className="flex flex-col gap-5">
          {c.curriculo && (
            <CurriculoResumo
              curriculo={c.curriculo}
              linkPdf={c.curriculo.link_pdf}
              hoje={hoje}
              baixar={`/api/painel/curriculo/${c.anuncio_id}/${c.perfil_id}`}
            />
          )}
          {respostas.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-label">Respostas da vaga</h3>
              <dl className="flex flex-col gap-2 text-body-sm">
                {respostas.map((r) => (
                  <div key={r.pergunta}>
                    <dt className="text-ink-muted">{r.pergunta}</dt>
                    <dd>{r.resposta}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </JanelaDoCurriculo>
    );
  };

  const total = espera.length;
  const titulo = daVaga
    ? daVaga.titulo
    : total
      ? `${plural(total, "pessoa espera", "pessoas esperam")} você`
      : itens.length
        ? "Ninguém esperando você agora"
        : "Ainda ninguém se candidatou";
  const descricao = daVaga
    ? total
      ? `${plural(total, "pessoa espera", "pessoas esperam")} você nesta vaga.`
      : "Ninguém desta vaga espera você agora."
    : total
      ? "Chame quem combina pelo WhatsApp. Quem não serve recebe uma resposta educada do Publike, sem você escrever nada."
      : itens.length
        ? "Quando alguém se candidatar, aparece aqui. Embaixo, quem você já chamou."
        : noAr.length
          ? "Quem se candidatar às suas vagas aparece aqui. Divulgue a vaga no WhatsApp e nos grupos do bairro para chegar mais gente."
          : "Suas vagas estão fora do ar. Publique ou reative uma vaga para receber candidatos.";

  return (
    <ProvedorDoSimples>
      <div className="flex flex-col gap-8" data-painel-simples>
        {aviso}
        <CabecalhoDaPagina
          titulo={titulo}
          descricao={descricao}
          voltar={daVaga ? { href: "/painel/anuncios?tipo=vaga", nome: "Vagas" } : undefined}
          acoes={
            daVaga ? (
              <BotaoLink href="/painel/caixa" tamanho="sm">
                Todas as vagas
              </BotaoLink>
            ) : undefined
          }
        />

        {espera.length > 0 && (
          <section aria-label="Esperam você" className="flex flex-col gap-8">
            {[...porVaga.entries()].map(([id, pessoas]) => (
              <section key={id} aria-labelledby={`vaga-${id}`} className="flex flex-col gap-3">
                {!daVaga && (
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 id={`vaga-${id}`} className="text-h3">
                      {pessoas[0].anuncio_titulo}
                    </h3>
                    <span className="text-body-sm font-semibold text-terra-text">
                      {plural(pessoas.length, "espera", "esperam")} você
                    </span>
                    <Link
                      href={`/anuncio/${id}`}
                      className="ml-auto text-body-sm font-semibold underline underline-offset-2 hover:text-ink-muted"
                    >
                      Ver a vaga
                    </Link>
                  </div>
                )}
                {daVaga && (
                  <h3 id={`vaga-${id}`} className="sr-only">
                    Esperam você
                  </h3>
                )}
                <ul className="flex flex-col gap-3">
                  {pessoas.map((c) => (
                    <CartaoDeQuemEspera
                      key={c.chave}
                      c={c}
                      agora={agora}
                      hoje={hoje}
                      destaque={destaque === c.chave}
                      ver={verCurriculo(c)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </section>
        )}

        {chamados.length > 0 && (
          <section aria-labelledby="ja-chamou" className="flex flex-col gap-3">
            <div className="flex items-baseline gap-2">
              <h3 id="ja-chamou" className="text-h3">
                Você já chamou
              </h3>
              <span className="text-body-sm font-semibold text-ink-muted">{chamados.length}</span>
            </div>
            <p className="text-body-sm text-ink-muted">
              Depois da conversa, diga como foi: Contratei ou Não deu certo. A entrevista é opcional.
            </p>
            <ul className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface-200">
              {chamados.map((c) => {
                const zap = whatsappDe(c);
                const contratados = contratadosDa.get(c.anuncio_id) ?? 0;
                return (
                  <PessoaNaLista
                    key={c.chave}
                    chave={`chamados:${c.chave}`}
                    destaque={destaque === c.chave}
                    className="flex flex-col gap-3 border-b border-line px-4 py-4 last:border-b-0 sm:px-5"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar nome={c.nome} foto={c.foto} tamanho={40} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-label">
                          <span className="truncate">{c.nome}</span>
                          {c.verificado && <SeloVerificado />}
                        </p>
                        <p className="text-body-sm text-ink-muted">
                          {daVaga ? estadoDoChamado(c, agora) : `${c.anuncio_titulo} · ${estadoDoChamado(c, agora)}`}
                        </p>
                      </div>
                    </div>
                    {/* as ações alinhadas com o nome (o avatar tem 40 px e o espaço, 12) */}
                    <div className="sm:pl-[52px]">
                      <AcoesDoChamado
                        chave={`chamados:${c.chave}`}
                        anuncioId={c.anuncio_id}
                        perfilId={c.perfil_id}
                        primeiro={primeiroNome(c.nome)}
                        etapa={c.etapa ?? "novo"}
                        endereco={enderecoCompleto(c.endereco) ? c.endereco : ""}
                        comEntrevista={Boolean(c.entrevista)}
                        podeContratar={c.status === "match"}
                        completaAoContratar={c.vagaNoAr && !c.vagaPreenchida && contratados + 1 >= c.vagaQuantas}
                        vaga={c.anuncio_titulo}
                        contato={
                          <>
                            {zap ? (
                              <LinkDoWhatsapp href={zap} anuncioId={c.anuncio_id} perfilId={c.perfil_id} />
                            ) : c.status === "match" ? (
                              <Link href={caminhoConversa(c.perfil_id)} className={classesChip}>
                                <MessagesSquare aria-hidden />
                                Mensagem
                              </Link>
                            ) : null}
                            {verCurriculo(c, "sm", true)}
                          </>
                        }
                      />
                    </div>
                  </PessoaNaLista>
                );
              })}
            </ul>
          </section>
        )}

        {por.interesse.length > 0 && (
          <Fechado
            titulo="Interessados sem currículo"
            numero={por.interesse.length}
            texto="Demonstraram interesse, mas ainda não mandaram o currículo que a vaga pede. Não precisam de resposta: chame se quiser."
            aberto={por.interesse.some((c) => c.chave === destaque)}
          >
            <ul className="flex flex-col gap-3">
              {ordenar("espera", por.interesse).map((c) => (
                <CartaoDeQuemEspera
                  key={c.chave}
                  c={c}
                  agora={agora}
                  hoje={hoje}
                  destaque={destaque === c.chave}
                  comVaga={!daVaga}
                />
              ))}
            </ul>
          </Fechado>
        )}

        {(por.contratados.length > 0 || por.naoServiram.length > 0) && (
          <div className="flex flex-col gap-3">
            {por.contratados.length > 0 && (
              <Fechado
                titulo="Contratados"
                numero={por.contratados.length}
                aberto={por.contratados.some((c) => c.chave === destaque)}
              >
                <ListaCurta
                  pessoas={recentes(por.contratados)}
                  comVaga={!daVaga}
                  destaque={destaque}
                  estado={() => "Contratado"}
                  depois={(c) => {
                    const zap = whatsappDe(c);
                    return zap ? <LinkDoWhatsapp href={zap} anuncioId={c.anuncio_id} perfilId={c.perfil_id} /> : null;
                  }}
                />
              </Fechado>
            )}
            {por.naoServiram.length > 0 && (
              <Fechado
                titulo="Não serviram"
                numero={por.naoServiram.length}
                aberto={por.naoServiram.some((c) => c.chave === destaque)}
              >
                <ListaCurta
                  pessoas={recentes(por.naoServiram)}
                  comVaga={!daVaga}
                  destaque={destaque}
                  estado={(c) =>
                    c.status === "dispensada" ? "Não serve" : c.status === "desfeito" ? "Desfeito" : "Não seguiu"
                  }
                />
              </Fechado>
            )}
          </div>
        )}

        {/* os candidatos no WhatsApp, na hora (para quem tem vaga no ar e ainda não aceitou; o toque é o aceite) */}
        {noAr.length > 0 && whatsapp?.pode && !whatsapp.aceito && (
          <AceiteWhatsapp
            inicial={whatsapp}
            origem="painel"
            rotulo="Receber os candidatos novos no WhatsApp"
            esconderSeAceito
            cartao={{ vaga: noAr[0].titulo, empresa, titulo: "Receba os próximos candidatos no WhatsApp" }}
          />
        )}
        <div className="lg:hidden">
          <ConviteNotificacoes
            vapid={vapidPublica()}
            titulo="Saiba na hora quando alguém se candidatar"
            texto="Candidatos e mensagens chegam no celular, mesmo com o Publike fechado."
          />
        </div>
      </div>
    </ProvedorDoSimples>
  );
}

/** Onde está quem você já chamou: a entrevista, o currículo que falta ou quando se candidatou. */
function estadoDoChamado(c: ItemCaixa, agora: number) {
  if (c.aceita) return "Esperando o currículo que a vaga pede";
  if (c.entrevista) {
    const quando = quandoDaEntrevista(c.entrevista);
    return Date.parse(c.entrevista.quando) < agora ? `Entrevista foi ${quando}: como foi?` : `Entrevista ${quando}`;
  }
  return `Candidatou-se ${tempoRelativo(c.curtido_em, agora)}`;
}

/** Uma pessoa que espera você (ou que demonstrou interesse): quem é, de onde, o que fez e o que disse. */
function CartaoDeQuemEspera({
  c,
  agora,
  hoje,
  destaque,
  ver,
  comVaga = false,
}: {
  c: ItemCaixa;
  agora: number;
  hoje: string;
  destaque: boolean;
  ver?: ReactNode;
  comVaga?: boolean;
}) {
  const primeiro = primeiroNome(c.nome);
  const lugar = formatarLugar(c.bairro, c.cidade);
  const perto = pertoDaVaga({ cidade: c.cidade, bairro: c.bairro }, { cidade: c.vagaCidade, bairro: c.vagaBairro });
  const estudo = estudoEmUmaLinha(c.curriculo);
  const retorno = c.espera === "retorno";
  const naModeracao = c.anuncio_status === "em_analise" || c.anuncio_status === "removido";
  const jeito = c.interesse ? "interesse" : retorno ? "retorno" : "resposta";
  return (
    <PessoaNaLista
      chave={`${c.interesse ? "interesse" : "espera"}:${c.chave}`}
      destaque={destaque}
      className="rounded-lg border border-line bg-surface-200 p-4 shadow-card sm:p-5"
    >
      <div className="flex gap-3 sm:gap-4">
        <Avatar nome={c.nome} foto={c.foto} tamanho={48} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h4 className="flex min-w-0 items-center gap-1.5 text-h3">
              <span className="break-words">{c.nome}</span>
              {c.verificado && <SeloVerificado />}
            </h4>
            <span className="text-body-sm text-ink-muted sm:ml-auto">
              {c.interesse ? "Demonstrou interesse" : "Candidatou-se"} {tempoRelativo(c.curtido_em, agora)}
            </span>
          </div>
          {comVaga && <p className="text-body-sm font-semibold">{c.anuncio_titulo}</p>}
          <p className="text-body-sm">
            {lugar}
            {perto && <span className="text-ink-muted"> · {perto}</span>}
          </p>
          <p className="text-body-sm">
            {c.curriculo ? (
              <>
                {experienciaEmUmaLinha(c.curriculo.experiencias, hoje)}
                {estudo && <span className="text-ink-muted"> · {estudo}</span>}
              </>
            ) : c.curriculoFalhou ? (
              <span className="text-ink-muted">Não deu para abrir o currículo agora.</span>
            ) : (
              <span className="text-ink-muted">Ainda sem currículo no Publike.</span>
            )}
          </p>
          {c.mensagem && <p className="text-body-sm text-ink-muted italic">“{c.mensagem}”</p>}
          {retorno && (
            <p className="mt-1 rounded-md bg-terra-soft px-3 py-2 text-body-sm">
              <span className="font-semibold text-terra-text">{primeiro} espera o seu retorno.</span> Você aceitou, mas
              ainda não falou. Chame no WhatsApp ou, se não for seguir, toque em Não seguiu.
            </p>
          )}
          <div className="mt-2">
            {naModeracao ? (
              <p className="text-body-sm text-ink-muted">
                <CalendarClock aria-hidden className="mr-1 inline size-4" />
                Esta vaga está com a moderação. Responda depois que ela for liberada.
              </p>
            ) : (
              <AcoesDaEspera
                chave={`${c.interesse ? "interesse" : "espera"}:${c.chave}`}
                anuncioId={c.anuncio_id}
                perfilId={c.perfil_id}
                primeiro={primeiro}
                jeito={jeito}
                etapa={c.etapa ?? "novo"}
                ver={ver}
              />
            )}
          </div>
        </div>
      </div>
    </PessoaNaLista>
  );
}

/** Uma seção que começa fechada (Contratados, Não serviram): o nome e o número; tocar abre. */
function Fechado({
  titulo,
  numero,
  texto,
  aberto = false,
  children,
}: {
  titulo: string;
  numero: number;
  texto?: string;
  aberto?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={aberto} className="group rounded-lg border border-line bg-surface-200">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-label sm:px-5 [&::-webkit-details-marker]:hidden">
        {titulo}
        <span className="font-semibold text-ink-muted">{numero}</span>
        <ChevronDown aria-hidden className="ml-auto size-5 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 border-t border-line px-4 py-4 sm:px-5">
        {texto && <p className="text-body-sm text-ink-muted">{texto}</p>}
        {children}
      </div>
    </details>
  );
}

/** Os contratados e quem não serviu: o nome, a vaga e o estado, numa linha. */
function ListaCurta({
  pessoas,
  comVaga,
  destaque,
  estado,
  depois,
}: {
  pessoas: ItemCaixa[];
  comVaga: boolean;
  destaque: string | null;
  estado: (c: ItemCaixa) => string;
  depois?: (c: ItemCaixa) => ReactNode;
}) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {pessoas.map((c) => (
        <li
          key={c.chave}
          data-pessoa={c.chave}
          className={`flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 ${destaque === c.chave ? "font-semibold" : ""}`}
        >
          <Avatar nome={c.nome} foto={c.foto} tamanho={32} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body-sm font-semibold">{c.nome}</span>
            <span className="block truncate text-body-sm text-ink-muted">
              {comVaga ? `${c.anuncio_titulo} · ` : ""}
              {estado(c)}
            </span>
          </span>
          {depois?.(c)}
        </li>
      ))}
    </ul>
  );
}
