import { ArrowLeft, ExternalLink, Eye, Megaphone, Wrench } from "lucide-react";
import { AcessoDaConta, AcessoPorWhatsapp } from "@/components/admin/acesso-conta";
import {
  BotaoAutomacoes,
  BotaoCopiloto,
  BotaoPaginaDeVagas,
  BotaoPlanoAgencia,
  BotaoTestes,
  BotaoVideo,
} from "@/components/admin/copiloto";
import { NOME_RECURSO } from "@/lib/recursos-pagos";
import { FormTipoDaConta } from "@/components/admin/tipo-da-conta";
import { FormNomeDaConta } from "@/components/admin/nome-da-conta";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  AcertarLogin,
  EnviarAcesso,
  ExcluirContaAdmin,
  ReativarConta,
  SeloVerificado,
  SuspenderConta,
} from "@/components/admin/acoes-conta";
import { DadosDaReceita } from "@/components/admin/dados-receita";
import { RecusarPedidoDoSelo, TirarSeloComMotivo } from "@/components/admin/selos";
import { EnviarEmailParaConta } from "@/components/admin/emails-da-conta";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { MensagemDaEquipe } from "@/components/admin/mensagem-equipe";
import { LinhaAnuncio } from "@/components/admin/linha-anuncio";
import { Dado, Secao } from "@/components/admin/ui";
import { Aviso, Avatar, Selo } from "@/components/ui/basicos";
import { classesBotao } from "@/components/ui/botao";
import { formatarCnpj, linkReceita } from "@/lib/cnpj";
import {
  advertenciasDe,
  aparelhoDoUsuario,
  maisRecente,
  contaApagada,
  contasDoCopiloto,
  emailsDoUsuario,
  paginaDeVagasDaConta,
  planoAgenciaDaConta,
  recursosDaConta,
  fichaUsuario,
  listarAnuncios,
  matchesDesfeitosDe,
  mensagensDaEquipeDe,
  modelosDeEmail,
  registroDaEquipe,
} from "@/lib/admin/dados";
import { baseDoSelo, type BaseDoSelo } from "@/lib/admin/selos";
import { descreverAparelho } from "@/lib/aparelho";
import { LIMITES_CONTA, nomeMotivoDesfazer } from "@/lib/constantes";
import { descreverAcao, NOMES_MODELOS_EMAIL, STATUS_EMAIL } from "@/lib/admin/textos";
import {
  ehParaSempre,
  formatarDataCurta,
  formatarDataHora,
  formatarLugar,
  formatarTelefone,
  nomeDoProvedor,
  primeiro,
  rotuloConta,
  tempoRelativo,
} from "@/lib/formato";
import { exigirAdminLocal } from "@/lib/supabase/admin";
import { IdentidadeDaConta } from "@/components/admin/identidade-da-conta";
import { quantoDurou, type ContaApagada } from "@/lib/conta-apagada";
import { dataHora } from "@/lib/planilha";
import { agoraDaRequisicao } from "@/lib/tempo";
import { UUID } from "@/lib/validacao";
import { TemVoltarProprio } from "@/components/voltar";

export const metadata: Metadata = { title: "Conta" };

export default function Conta({ params, searchParams }: PageProps<"/admin/usuarios/[id]">) {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      <Conteudo params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({
  params,
  searchParams,
}: {
  params: PageProps<"/admin/usuarios/[id]">["params"];
  searchParams: PageProps<"/admin/usuarios/[id]">["searchParams"];
}) {
  const c = await exigirAdminLocal();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const [u, anuncios, registro, advertencias, desfeitos, modelos, emails, agora, mensagens, aparelho, copiloto, recursos] =
    await Promise.all([
      fichaUsuario(c, id),
      listarAnuncios(c, { busca: null, status: "todos", tipo: null, autor: id, pagina: 1 }),
      registroDaEquipe(c, 20, id),
      advertenciasDe(c, id),
      matchesDesfeitosDe(c, id),
      modelosDeEmail(c),
      emailsDoUsuario(c, id),
      agoraDaRequisicao(),
      mensagensDaEquipeDe(c, id),
      aparelhoDoUsuario(c, id),
      contasDoCopiloto(c),
      recursosDaConta(c, id),
    ]);
  // a conta não existe mais: o rastro de quem apagou e quando (migração 20270113120000), no lugar da página vazia
  if (!u) return <ContaQueNaoExisteMais apagada={await contaApagada(c, id)} />;
  // o último acesso: o login ou a última página aberta (quem fica logado não passa pelo login de novo)
  const ultimoAcesso = maisRecente(u.ultimo_acesso, aparelho?.quando);
  const ultimoLogin = u.ultimo_login !== undefined ? u.ultimo_login : u.ultimo_acesso;
  // a página de carreiras (migração 20270117120000): só para quem contrata
  const paginaDeVagas = u.perfil && u.perfil.tipo !== "pessoa" ? await paginaDeVagasDaConta(c, id) : null;
  // o Plano Agência (migração 20270408120000): só para agência
  const planoAgencia = u.perfil?.tipo === "agencia" ? await planoAgenciaDaConta(c, id) : null;
  // o selo de verificado com base (migração 20271123120000): o CPF conferido ou o e-mail de domínio próprio; quem
  // tinha o selo antes de 02/12/2026 volta sem a base. Sem a migração, o botão fica como antes.
  const selo = u.perfil ? await baseDoSelo(c, id) : null;
  const semBase =
    !u.perfil || !selo || selo.antigo
      ? null
      : !u.perfil.cnpj
        ? "O selo é só para conta com CNPJ."
        : !selo.cpf && selo.emails.length === 0
          ? "Sem base para o selo: a conta precisa confirmar o CPF ou entrar com o e-mail da empresa."
          : null;

  const nome = u.perfil?.nome ?? u.email ?? u.telefone ?? "Conta sem nome";
  const s = u.suspensao;
  const banida = s?.tipo === "banimento" || ehParaSempre(s?.fim, agora);
  // O login (Supabase Auth) tem que bater com a suspensão.
  const bloqueadoAte = u.login_bloqueado_ate ? new Date(u.login_bloqueado_ate).getTime() : 0;
  const loginSolto = s ? bloqueadoAte < new Date(s.fim).getTime() - 60_000 : false;
  const loginPreso = !s && bloqueadoAte > agora;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/usuarios" className="inline-flex min-h-11 items-center gap-2 self-start text-label text-ink-muted hover:text-ink">
        <ArrowLeft aria-hidden className="size-4" />
        <TemVoltarProprio />
        Usuários
      </Link>

      <header className="flex flex-wrap items-center gap-4">
        <Avatar nome={nome} foto={u.perfil?.foto} tamanho={64} />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-h2 break-words">{nome}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {u.perfil ? <Selo>{rotuloConta(u.perfil.tipo)}</Selo> : <Selo variante="contorno">Sem perfil</Selo>}
            {u.moderador && <Selo>Moderador</Selo>}
            {u.perfil?.verificado && <Selo variante="match">Verificado</Selo>}
            {s && (banida ? <Selo variante="perigo">Banida</Selo> : <Selo variante="aviso">Suspensa</Selo>)}
          </div>
        </div>
      </header>

      {primeiro(sp.criada) === "1" && (
        <Aviso tipo="sucesso" titulo="Conta criada.">
          {primeiro(sp.acesso) === "1"
            ? "O e-mail de acesso já foi enviado."
            : primeiro(sp.acesso) === "0"
              ? `A conta foi criada, mas o e-mail de acesso não saiu: ${primeiro(sp.erro_acesso) ?? ""}`
              : "Agora publique as vagas ou monte a vitrine de serviços em nome dela e, no fim, mande o e-mail de acesso. Para quem só procura trabalho, já pode mandar o acesso."}
        </Aviso>
      )}
      {primeiro(sp.existente) === "1" && (
        <Aviso tipo="info" titulo="Já existe uma conta com este e-mail">
          Abrimos a conta que já existe. Daqui dá para publicar em nome dela e mandar o e-mail de acesso.
        </Aviso>
      )}
      {primeiro(sp.servicos) === "1" && (
        <Aviso tipo="sucesso" titulo="Vitrine de serviços salva.">
          <p>
            Os serviços já aparecem na busca. As fotos a pessoa coloca depois, em “Meus serviços”. Quando terminar,
            mande o e-mail de acesso.
          </p>
        </Aviso>
      )}
      {primeiro(sp.publicada) && (
        <Aviso tipo="sucesso" titulo="Vaga publicada em nome da conta.">
          <p>
            <Link href={`/anuncio/${primeiro(sp.publicada)}`} className="underline">
              Ver a vaga
            </Link>
            . Publique outra ou, quando terminar, mande o e-mail de acesso.
          </p>
        </Aviso>
      )}
      {Number(primeiro(sp.publicadas)) > 0 && (
        <Aviso tipo="sucesso" titulo={`${primeiro(sp.publicadas)} vagas publicadas em nome da conta.`}>
          Elas aparecem na lista de anúncios desta conta, logo abaixo. Quando terminar, mande o acesso.
        </Aviso>
      )}
      {primeiro(sp.sem_email) === "1" && (
        <Aviso tipo="alerta" titulo="A conta ainda não tem como entrar">
          O Publike entra só pelo e-mail, e esta conta foi criada sem e-mail. Use “Mandar o acesso pelo WhatsApp”, logo
          abaixo: a pessoa abre o link, coloca o e-mail dela e entra.
        </Aviso>
      )}

      {primeiro(sp.olhar) && (
        <Aviso tipo="alerta" titulo="Não deu para ver como o dono">
          {primeiro(sp.olhar)}
        </Aviso>
      )}

      {/* ver como o dono (migração 20270919120000): o painel da conta, só olhando, por 1 hora */}
      {u.perfil && (
        <Secao
          titulo="Ver como o dono"
          descricao="Abre o painel desta conta do jeito que o dono vê: as vagas, o status, os candidatos e as fichas. Só olhar: nada do que você tocar é salvo. Vale por 1 hora e fica no registro da equipe. Precisa estar logado no site com a sua conta publike.org."
          acoes={
            <form method="post" action="/admin/olhar">
              <input type="hidden" name="conta" value={u.id} />
              <button type="submit" className={classesBotao("secundario", "sm")}>
                <Eye aria-hidden />
                Ver o painel como o dono
              </button>
            </form>
          }
        >
          {null}
        </Secao>
      )}

      {(loginSolto || loginPreso) && (
        <Aviso tipo="alerta" titulo={loginSolto ? "O login ainda não está bloqueado" : "O login ainda está bloqueado"}>
          <p>
            {loginSolto
              ? "A conta está suspensa, mas o Supabase ainda deixa a pessoa entrar."
              : `A conta não está suspensa, mas o Supabase bloqueia o login até ${formatarDataHora(u.login_bloqueado_ate ?? "")}.`}
          </p>
          <AcertarLogin usuarioId={u.id} bloquear={loginSolto} />
        </Aviso>
      )}

      {!s && (
        <Secao
          titulo="Acesso e publicação"
          descricao="Para quem pediu ajuda: publique as vagas ou monte a vitrine de serviços em nome da conta e mande o link de entrar (sem senha) para o e-mail de login."
          acoes={
            u.perfil ? (
              <>
                <Link href={`/admin/usuarios/${u.id}/publicar`} className={classesBotao("secundario", "sm")}>
                  <Megaphone aria-hidden />
                  Publicar vaga em nome desta conta
                </Link>
                {u.perfil.tipo !== "agencia" && (
                  <Link href={`/admin/usuarios/${u.id}/servicos`} className={classesBotao("secundario", "sm")}>
                    <Wrench aria-hidden />
                    Montar a vitrine de serviços
                  </Link>
                )}
              </>
            ) : (
              // entrou mas não terminou o perfil: cria o perfil e publica na mesma página
              <Link href={`/admin/usuarios/${u.id}/publicar`} className={classesBotao("secundario", "sm")}>
                <Megaphone aria-hidden />
                Criar o perfil e publicar vaga
              </Link>
            )
          }
        >
          {u.email ? (
            <EnviarAcesso usuarioId={u.id} jaEntrou={Boolean(ultimoAcesso)} />
          ) : (
            <AcessoPorWhatsapp usuarioId={u.id} />
          )}
        </Secao>
      )}

      {!s && (
        <Secao
          titulo="Login e acesso"
          descricao="Para quem perdeu o acesso: troque o e-mail ou o celular com que a pessoa entra e mande o link de entrar. Confira antes que é mesmo a dona da conta (por exemplo, pelo WhatsApp de contato)."
        >
          <AcessoDaConta usuarioId={u.id} email={u.email} telefone={u.telefone} whatsappContato={u.contato.whatsapp} />
        </Secao>
      )}

      {s ? (
        <Secao titulo={banida ? "Conta banida" : "Conta suspensa"}>
          <Aviso tipo="alerta" titulo={banida ? "Banida de vez" : `Suspensa até ${formatarDataHora(s.fim)}`}>
            <p>Motivo: {s.motivo}</p>
            <p>
              Desde {formatarDataHora(s.inicio)}. A pessoa não consegue entrar, os anúncios estão fora do ar e o contato
              não aparece nos matches.
            </p>
          </Aviso>
          <ReativarConta usuarioId={u.id} />
        </Secao>
      ) : (
        <Secao
          titulo="Suspender ou banir"
          descricao="A pessoa sai do site na hora, os anúncios somem das buscas e o contato some dos matches. Quando a suspensão vence, tudo volta sozinho."
        >
          <SuspenderConta usuarioId={u.id} moderador={u.moderador} />
        </Secao>
      )}

      {u.perfil && mensagens && (
        <Secao
          titulo="Mensagem da equipe"
          descricao="Escreva para a conta: chega no sino e, se marcar, também no e-mail. A pessoa lê todas em Mensagens da equipe."
        >
          <MensagemDaEquipe
            contaId={u.id}
            nome={nome}
            temEmail={Boolean(u.email || u.contato.email)}
            enviadas={mensagens}
          />
        </Secao>
      )}

      <Secao titulo="E-mails" descricao="A pessoa diz que não recebeu? Escolha o modelo e mande de novo, na hora.">
        <EnviarEmailParaConta
          usuarioId={u.id}
          modelos={modelos
            // a mensagem da equipe tem a seção dela (o texto é escrito na hora)
            .filter((m) => m.grupo === "usuarios" && m.chave !== "mensagem_equipe")
            .map((m) => ({ chave: m.chave, nome: m.nome, descricao: m.descricao, variaveis: m.variaveis }))}
          sugerido={
            u.perfil?.tipo === "agencia"
              ? "boas_vindas_agencia"
              : u.perfil?.tipo !== "pessoa"
                ? "boas_vindas_empresa"
                : u.perfil.servicos.length > 0 || anuncios.itens.some((a) => a.tipo === "servico")
                  ? "boas_vindas_prestador"
                  : "boas_vindas_pessoa"
          }
        />
        {emails && emails.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <h3 className="text-label">Últimos e-mails</h3>
            <ul className="flex flex-col divide-y divide-line">
              {emails.map((e) => (
                <li key={e.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5 text-body-sm">
                  <span className="flex min-w-0 flex-col">
                    <span className="text-label">{NOMES_MODELOS_EMAIL[e.modelo] ?? e.modelo}</span>
                    <span className="break-all text-ink-muted">{e.para}</span>
                    {e.erro && <span className="text-danger">{e.erro}</span>}
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <Selo variante={e.status === "falhou" ? "perigo" : e.status === "enviado" ? "match" : "contorno"}>
                      {STATUS_EMAIL[e.status] ?? e.status}
                    </Selo>
                    <span className="text-ink-muted">{formatarDataHora(e.enviado_em ?? e.criado_em)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Secao>

      <Secao titulo="Dados da conta">
        <dl className="flex flex-col gap-3">
          <Dado rotulo="E-mail de login">{u.email ?? "—"}</Dado>
          {u.telefone && <Dado rotulo="Celular de login">{formatarTelefone(u.telefone)}</Dado>}
          <Dado rotulo="Entra com">
            {(u.provedores.length ? u.provedores : [u.provedor]).map(nomeDoProvedor).join(", ")}
          </Dado>
          <Dado rotulo="Conta criada">{formatarDataHora(u.criado_em)}</Dado>
          {/* o login ou a última página aberta (o aparelho), o que for mais recente */}
          <Dado rotulo="Último acesso">
            {ultimoAcesso ? tempoRelativo(ultimoAcesso, agora) : "Nunca entrou"}
            {ultimoLogin && ultimoAcesso !== ultimoLogin && (
              <span className="text-ink-muted"> · último login {tempoRelativo(ultimoLogin, agora)}</span>
            )}
          </Dado>
          {aparelho && (
            <Dado rotulo="Aparelho">
              <span title={aparelho.navegador}>{descreverAparelho(aparelho.navegador, aparelho.app)}</span>
              <span className="text-ink-muted"> · {tempoRelativo(aparelho.quando, agora)}</span>
            </Dado>
          )}
          <Dado rotulo="WhatsApp">{u.contato.whatsapp ? formatarTelefone(u.contato.whatsapp) : "—"}</Dado>
          <Dado rotulo="E-mail de contato">{u.contato.email ?? "—"}</Dado>
          <Dado rotulo="Avisos por e-mail">{u.contato.receber_emails ? "Recebe" : "Desligou"}</Dado>
        </dl>
      </Secao>

      {/* o CPF conferido e os registros de acesso (migrações 20271028120000 e 20271029120000) */}
      <IdentidadeDaConta c={c} conta={id} />

      {u.perfil && (
        <Secao
          titulo="Perfil"
          acoes={
            <Link href={`/perfil/${u.id}`} className="inline-flex min-h-10 items-center gap-1.5 text-label underline">
              Ver perfil público
              <ExternalLink aria-hidden className="size-4" />
            </Link>
          }
        >
          <FormNomeDaConta usuarioId={u.id} nome={u.perfil.nome} />
          {u.perfil.tipo !== "pessoa" && (
            <FormTipoDaConta
              key={`${u.perfil.tipo}:${u.perfil.cnpj ?? ""}`}
              usuarioId={u.id}
              tipo={u.perfil.tipo}
              cnpj={u.perfil.cnpj}
            />
          )}
          <dl className="flex flex-col gap-3">
            <Dado rotulo="Onde">{formatarLugar(u.perfil.bairro, u.perfil.cidade)}</Dado>
            <Dado rotulo="No Publike desde">{formatarDataCurta(u.perfil.criado_em)}</Dado>
            {u.perfil.servicos.length > 0 && <Dado rotulo="Faz">{u.perfil.servicos.join(", ")}</Dado>}
            {u.perfil.sobre && <Dado rotulo="Apresentação">{u.perfil.sobre}</Dado>}
            {(u.perfil.tipo === "agencia" || u.perfil.cnpj) && (
              <Dado rotulo="CNPJ">
                {u.perfil.cnpj ? (
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono">{formatarCnpj(u.perfil.cnpj)}</span>
                    <a
                      href={linkReceita(u.perfil.cnpj)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-1.5 text-label underline"
                    >
                      Conferir na Receita
                      <ExternalLink aria-hidden className="size-4" />
                    </a>
                  </span>
                ) : (
                  "—"
                )}
              </Dado>
            )}
          </dl>
          {u.perfil.cnpj && (
            <Suspense fallback={<p className="text-body-sm text-ink-muted">Consultando a Receita…</p>}>
              <DadosDaReceita cnpj={u.perfil.cnpj} agencia={u.perfil.tipo === "agencia"} />
            </Suspense>
          )}
          {u.perfil.tipo === "agencia" && !u.perfil.verificado && (
            <Aviso tipo="info" titulo="Agência sem o selo">
              Confira na Receita se o CNPJ está ativo, se o nome bate com o do perfil e se a atividade é de seleção,
              agenciamento ou locação de mão de obra (CNAE do grupo 78) ou de consultoria em RH, e se quem cuida da
              conta (o CPF ou o e-mail, abaixo) combina com a agência. Com o selo, a agência
              publica até {LIMITES_CONTA.agenciaVerificada.porDia} vagas por dia e pode assinar o Plano Agência (até{" "}
              {LIMITES_CONTA.comPlano.agencia} no ar).
            </Aviso>
          )}
          {selo && <BaseDoSeloNaFicha selo={selo} />}
          {selo?.pedido?.estado === "pendente" && !u.perfil.verificado && <RecusarPedidoDoSelo usuarioId={u.id} />}
          <SeloVerificado
            usuarioId={u.id}
            verificado={u.perfil.verificado}
            agencia={u.perfil.tipo === "agencia"}
            semBase={semBase}
          />
          {selo && u.perfil.verificado && (
            <details className="group rounded-md border border-line px-4 py-3">
              <summary className="cursor-pointer text-label text-ink-muted marker:text-ink-muted">
                Tirar o selo com o motivo (a conta recebe no sino e por e-mail)
              </summary>
              <div className="mt-3">
                <TirarSeloComMotivo
                  usuarioId={u.id}
                  motivoPadrao={
                    selo.suspensas.filter((v) => !v.antes_da_regra).length > 1
                      ? `${selo.suspensas.filter((v) => !v.antes_da_regra).length} vagas suspensas por falta de resposta aos candidatos nos últimos 90 dias.`
                      : ""
                  }
                />
              </div>
            </details>
          )}
        </Secao>
      )}

      {u.perfil && copiloto && (
        <Secao
          titulo="Recursos pagos"
          descricao="Recursos pagos. A conta pode experimentar cada um por 15 dias grátis, uma vez; aqui você libera sem prazo ou tira."
        >
          <div className="flex flex-col gap-4">
            {(["copiloto", "testes", "video", "automacoes"] as const).map((r) => {
              const estado = recursos?.[r] ?? null;
              // antes da migração 20261215120000, só o Copiloto, pela lista de antes
              const liberado = recursos ? Boolean(estado?.liberado) : r === "copiloto" && copiloto.some((x) => x.conta_id === u.id);
              const exp = recursos?.experimentos.find((e) => e.recurso === r);
              return (
                <div key={r} className="flex flex-col gap-2">
                  <p className="text-label">{NOME_RECURSO[r]}</p>
                  <p className="text-body-sm text-ink-muted">
                    {liberado ? (estado?.ate ? `Nos 15 dias grátis, até ${formatarDataCurta(estado.ate)}.` : "Liberado sem prazo.") : "Não tem."}
                    {exp
                      ? ` Experimentou de ${formatarDataCurta(exp.inicio)} a ${formatarDataCurta(exp.fim)}${exp.quer_continuar_em ? "; pediu para continuar " + tempoRelativo(exp.quer_continuar_em, agora) : ""}.`
                      : ""}
                  </p>
                  {r === "copiloto" ? (
                    <BotaoCopiloto contaId={u.id} liberado={liberado && !estado?.ate} />
                  ) : r === "testes" ? (
                    <BotaoTestes contaId={u.id} liberado={liberado && !estado?.ate} />
                  ) : r === "video" ? (
                    <BotaoVideo contaId={u.id} liberado={liberado && !estado?.ate} />
                  ) : (
                    <BotaoAutomacoes contaId={u.id} liberado={liberado && !estado?.ate} />
                  )}
                </div>
              );
            })}
          </div>
        </Secao>
      )}

      {u.perfil && u.perfil.tipo !== "pessoa" && paginaDeVagas && (
        <Secao
          titulo="Página de carreiras"
          descricao="Libera sozinha com 10 vagas publicadas ou com uma assinatura paga (a da própria página ou qualquer outra). Aqui você libera sem prazo (cortesia, teste) ou tira."
        >
          <div className="flex flex-col gap-2">
            <p className="text-body-sm text-ink-muted">
              {paginaDeVagas.pela_equipe
                ? "Liberada pela equipe, sem prazo."
                : paginaDeVagas.liberada
                  ? "Liberada pelas vagas ou pela assinatura."
                  : "Não liberada."}{" "}
              {paginaDeVagas.vagas_publicadas} vagas publicadas.
              {paginaDeVagas.apelido ? ` Endereço curto: /v/${paginaDeVagas.apelido}.` : ""}
            </p>
            <BotaoPaginaDeVagas contaId={u.id} liberado={paginaDeVagas.pela_equipe} />
          </div>
        </Secao>
      )}

      {planoAgencia && (
        <Secao
          titulo="Plano Agência"
          descricao="O que só o Plano Agência tem (por enquanto, o link dos finalistas com a marca da agência). Aqui você libera por cortesia, sem prazo, para testar."
        >
          <div className="flex flex-col gap-2">
            <p className="text-body-sm text-ink-muted">
              {planoAgencia.cortesia
                ? "Liberado pela equipe, sem prazo."
                : planoAgencia.tem
                  ? "Liberado pela assinatura."
                  : "Sem o Plano Agência."}
            </p>
            <BotaoPlanoAgencia contaId={u.id} liberado={planoAgencia.cortesia} />
          </div>
        </Secao>
      )}

      <Secao titulo="Números">
        <dl className="grid grid-cols-2 gap-3 text-body-sm sm:grid-cols-4">
          {[
            ["Anúncios", u.numeros.anuncios],
            ["No ar", u.numeros.no_ar],
            ["Curtidas feitas", u.numeros.curtidas_feitas],
            ["Curtidas recebidas", u.numeros.curtidas_recebidas],
            ["Matches", u.numeros.matches],
            ["Denúncias recebidas", u.numeros.denuncias_recebidas],
            ["Denúncias confirmadas", u.numeros.denuncias_procedentes],
            ["Denúncias que fez", u.numeros.denuncias_feitas],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="flex flex-col">
              <dt className="text-ink-muted">{rotulo}</dt>
              <dd className="font-display text-h3">{valor}</dd>
            </div>
          ))}
        </dl>
      </Secao>

      <Secao titulo={`Anúncios (${anuncios.total})`}>
        {anuncios.itens.length === 0 ? (
          <p className="text-body-sm text-ink-muted">Nenhum anúncio.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {anuncios.itens.map((a) => (
              <LinhaAnuncio key={a.id} a={a} agora={agora} mostrarAutor={false} />
            ))}
          </ul>
        )}
      </Secao>

      {advertencias.length > 0 && (
        <Secao
          titulo={`Advertências (${advertencias.length})`}
          descricao="Textos de avaliação retidos pela IA ou removidos pela equipe. Use para decidir uma suspensão."
        >
          <ul className="flex flex-col divide-y divide-line">
            {advertencias.map((a) => (
              <li key={a.id} className="flex flex-col gap-0.5 py-2.5 text-body-sm">
                <span>{a.motivo}</span>
                <span className="text-ink-muted">
                  {formatarDataHora(a.criado_em)} · {a.origem === "ia" ? "IA" : "Equipe"}
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {desfeitos.length > 0 && (
        <Secao
          titulo={`Matches desfeitos (${desfeitos.length})`}
          descricao="Os que a pessoa desfez e os que desfizeram com ela, com a justificativa escrita (a outra pessoa só vê o motivo)."
        >
          <ul className="flex flex-col divide-y divide-line">
            {desfeitos.map((d) => (
              <li key={d.id} className="flex flex-col gap-0.5 py-2.5 text-body-sm">
                <span className="text-label">
                  {d.fez ? "Desfez com " : "Desfeito por "}
                  {d.outro_id ? (
                    <Link href={`/admin/usuarios/${d.outro_id}`} className="underline">
                      {d.outro_nome ?? "conta apagada"}
                    </Link>
                  ) : (
                    "conta apagada"
                  )}{" "}
                  · {nomeMotivoDesfazer(d.motivo)}
                </span>
                <span className="text-ink-muted">
                  {d.fez
                    ? d.futuro
                      ? "Disse que topa negociar de novo."
                      : "Disse que não quer negociar de novo (a outra pessoa não consegue mais procurar)."
                    : d.futuro
                      ? "Quem desfez topa negociar de novo."
                      : "Quem desfez não quer negociar de novo (esta pessoa não consegue mais procurar)."}
                </span>
                <span>“{d.justificativa}”</span>
                <span className="text-ink-muted">
                  {formatarDataHora(d.criado_em)} · {d.tipo_anuncio === "servico" ? "serviço" : "vaga"} “{d.titulo}”
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {u.historico.length > 0 && (
        <Secao titulo="Suspensões">
          <ul className="flex flex-col divide-y divide-line">
            {u.historico.map((h) => (
              <li key={h.id} className="flex flex-col gap-0.5 py-2.5 text-body-sm">
                <span className="text-label">
                  {h.tipo === "banimento" ? "Banimento" : `Suspensão de ${h.dias} dias`}
                  {h.encerrada_em ? ` · encerrada em ${formatarDataCurta(h.encerrada_em)}` : ""}
                </span>
                <span>Motivo: {h.motivo}</span>
                <span className="text-ink-muted">
                  {formatarDataHora(h.inicio)} · por {h.aplicada_por ?? "Admin"}
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {registro.length > 0 && (
        <Secao titulo="Registro da equipe">
          <ul className="flex flex-col divide-y divide-line">
            {registro.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5 text-body-sm">
                <span>
                  <strong className="font-semibold">{r.quem}</strong> {descreverAcao(r.acao, true)}
                  {/* "corrigiu o nome:" pede o que mudou ("Ana → Ana Souza") */}
                  {descreverAcao(r.acao, true).endsWith(":") && r.rotulo && ` ${r.rotulo}`}
                  {typeof (r.detalhes as Record<string, unknown>)?.motivo === "string" &&
                    ` · “${(r.detalhes as Record<string, unknown>).motivo as string}”`}
                </span>
                <span className="text-ink-muted">{formatarDataHora(r.criado_em)}</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <ExcluirContaAdmin usuarioId={u.id} nome={nome} />
    </div>
  );
}

/** A página de uma conta apagada: quem apagou, quando, quanto durou e o motivo (sem nome nem contato). */
function ContaQueNaoExisteMais({ apagada }: { apagada: ContaApagada | null }) {
  const durou = apagada ? quantoDurou(apagada.criada_em, apagada.apagada_em) : null;
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Link
        href="/admin/usuarios"
        className="inline-flex min-h-11 items-center gap-2 self-start text-label text-ink-muted hover:text-ink"
      >
        <ArrowLeft aria-hidden className="size-4" />
        <TemVoltarProprio />
        Usuários
      </Link>
      <h2 className="text-h2">Esta conta não existe mais</h2>
      {apagada ? (
        <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5">
          <p className="text-body">
            {apagada.por === "pessoa" ? "A própria pessoa apagou a conta" : "A equipe apagou a conta"} em{" "}
            {dataHora(apagada.apagada_em)}
            {durou ? `, ${durou} depois de criar` : ""}.
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-body-sm">
            <dt className="text-ink-muted">Tipo</dt>
            <dd className="first-letter:uppercase">{apagada.tipo ? rotuloConta(apagada.tipo) : "Sem perfil"}</dd>
            <dt className="text-ink-muted">Cidade</dt>
            <dd>{apagada.cidade ?? "—"}</dd>
            <dt className="text-ink-muted">Criada em</dt>
            <dd>{apagada.criada_em ? dataHora(apagada.criada_em) : "—"}</dd>
            <dt className="text-ink-muted">Motivo</dt>
            <dd>
              {apagada.por === "pessoa" ? (apagada.motivo ?? "Não quis dizer.") : (apagada.motivo_da_equipe ?? "—")}
            </dd>
          </dl>
          <p className="text-caption text-ink-muted">
            O nome e o contato não ficam guardados depois que a conta é apagada (LGPD). Este registro some em 12 meses.
          </p>
        </section>
      ) : (
        <p className="text-body text-ink-muted">
          Não há registro de como ela foi apagada: foi antes de 1/11/2026, quando o registro começou, ou foi um cadastro
          desfeito na hora porque não deu certo.
        </p>
      )}
      <Link href="/admin/usuarios/apagadas" className="self-start text-label underline underline-offset-2">
        Ver todas as contas apagadas
      </Link>
    </div>
  );
}

/** Quem cuida da conta (a base do selo), o pedido, as vagas suspensas por falta de resposta e o último pedido do CPF. */
function BaseDoSeloNaFicha({ selo }: { selo: BaseDoSelo }) {
  const pedido = selo.pedido;
  return (
    <div className="flex flex-col gap-2 rounded-md bg-surface-300 p-4 text-body-sm">
      <p className="text-label">Quem cuida da conta (a base do selo)</p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        <li>
          CPF:{" "}
          {selo.cpf
            ? `${selo.cpf.nome}, final ${selo.cpf.final}, conferido na Receita em ${formatarDataCurta(selo.cpf.conferido_em)}`
            : "não confirmou"}
        </li>
        <li className="break-words">
          E-mail da empresa:{" "}
          {selo.emails.length
            ? selo.emails.map((e) => `${e.email}${e.da_conta ? "" : " (da equipe)"}`).join(", ")
            : "nenhum (Gmail, Hotmail e outros grátis não valem)"}
        </li>
        {selo.antigo && <li>Tinha o selo antes de 02/12/2026: volta sem a base.</li>}
        {pedido && (
          <li>
            Pedido do selo:{" "}
            {pedido.estado === "pendente"
              ? `esperando desde ${formatarDataCurta(pedido.pedido_em)}`
              : pedido.estado === "aprovado"
                ? `aprovado em ${formatarDataCurta(pedido.decidido_em ?? pedido.pedido_em)}`
                : `recusado em ${formatarDataCurta(pedido.decidido_em ?? pedido.pedido_em)}${pedido.motivo ? `: ${pedido.motivo}` : ""}`}
          </li>
        )}
        {selo.suspensas.length > 0 && (
          <li>
            Vagas suspensas por falta de resposta nos últimos 90 dias:{" "}
            {selo.suspensas
              .map((v) => `“${v.titulo}” (${formatarDataCurta(v.quando)}${v.antes_da_regra ? ", antes da regra do selo" : ""})`)
              .join(", ")}
            {selo.mantido_em ? `. A equipe manteve o selo em ${formatarDataCurta(selo.mantido_em)}.` : ""}
          </li>
        )}
        {selo.avisado_em && <li>Pedido do CPF ou do e-mail mandado em {formatarDataCurta(selo.avisado_em)}.</li>}
      </ul>
    </div>
  );
}
