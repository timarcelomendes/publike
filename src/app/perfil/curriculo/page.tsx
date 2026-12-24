import { ArrowLeft, ArrowRight, MapPinned, PartyPopper } from "lucide-react";
import { dicaDoQueFazia } from "@/lib/curriculo-destaque";
import { RolarParaAncora } from "@/components/ui/rolar-para-ancora";
import { DesafioNoCurriculo } from "@/components/desafio/no-curriculo";
import { JeitoDeTrabalhar } from "@/components/jeito-de-trabalhar";
import { meuJeitoDeTrabalhar } from "@/lib/servidor/jeito-de-trabalhar";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { CaminhoDaCurtida } from "@/components/caminho-curtida";
import { CurriculoNoMercado } from "@/components/curriculo-no-mercado";
import { VagasQueCombinamAgora } from "@/components/home/combinam";
import { AvisarBusca } from "@/components/explorar/avisar-busca";
import { FormCurriculo } from "@/components/form-curriculo";
import { AceiteWhatsapp } from "@/components/whatsapp/aceite-whatsapp";
import { TrocarEmail } from "@/components/trocar-email";
import { meuWhatsapp } from "@/lib/acoes/whatsapp";
import { Aviso, Container, Esqueleto } from "@/components/ui/basicos";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { esperaCurriculo } from "@/lib/constantes";
import { TOKEN_CONVITE } from "@/lib/convite-candidato";
import {
  ajudaDaIADisponivel,
  linkDoMeuPdf,
  listarMinhasCurtidas,
  meuCurriculoNaVitrine,
  meuCurriculoVisivel,
  minhasBuscasSalvas,
  obterMeuCurriculo,
  obterUsuario,
} from "@/lib/dados";
import { faltaData } from "@/lib/experiencia";
import { falaDisponivel } from "@/lib/ia/transcrever";
import { caminhoSeguro, plural, primeiro, tempoRelativo } from "@/lib/formato";
import { nomeNaLista } from "@/lib/servidor/contas-perto";
import { curriculoDoConvite, dadosDoConvite } from "@/lib/servidor/convites-candidato";
import { meuContatoNoConvite } from "@/lib/servidor/contato-no-convite";
import { meuBairroSugerido } from "@/lib/servidor/bairro-sugerido";
import { meuPdfNaoSalvo } from "@/lib/servidor/curriculo-pendente";
import { curriculoNoMercado, funcaoDaPessoa } from "@/lib/servidor/curriculo-mercado";
import { cursosDaTrilha, detalhesDoCurso, jaNoCurriculo, trilhaDaFuncao } from "@/lib/cursos-gratis";
import { curriculoPreparado } from "@/lib/servidor/curriculo-pelo-whatsapp";
import { comPrazo } from "@/lib/servidor/prazo";
import type { MinhaCurtida } from "@/lib/tipos";
import { exigirPerfilCompleto } from "@/lib/sessao";
import { agoraDaRequisicao } from "@/lib/tempo";
import { TemVoltarProprio } from "@/components/voltar";

export const metadata: Metadata = {
  title: "Meu currículo",
  robots: { index: false },
};

// A tela do currículo (claude/plano-tela-do-curriculo.md): o formulário e, ao lado no computador (no celular, no
// alto ou antes de salvar), o cartão da aba Talentos que muda enquanto a pessoa preenche. Os avisos do alto e
// "Seu currículo no mercado" vão para a coluna do formulário.

export default function PaginaCurriculo({ searchParams }: PageProps<"/perfil/curriculo">) {
  return (
    <Container className="max-w-2xl py-8 lg:max-w-6xl">
      <Link href="/perfil" className="inline-flex min-h-11 items-center gap-2 text-label text-ink-muted hover:text-ink">
        <ArrowLeft aria-hidden className="size-4" />
        <TemVoltarProprio />
        Meu perfil
      </Link>
      <h1 className="mt-1 text-h2 sm:text-h1">Meu currículo</h1>
      {/* a dourada do Desafio Publike, como as empresas veem (só quem ganhou: para os outros, nada muda de lugar) */}
      <Suspense fallback={null}>
        <MinhaDourada />
      </Suspense>
      {/* Quem contrata perto em destaque (15/11/2026, Marcelo: a linha de texto "não está chamando a atenção") */}
      <Link
        href="/quem-contrata-perto"
        className="group mt-4 flex items-center gap-4 rounded-lg border border-terra/30 bg-terra-soft p-4 text-ink transition-colors hover:border-terra sm:p-5"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-terra text-surface-100">
          <MapPinned aria-hidden className="size-6" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-h3">Quem contrata perto de você?</span>
          <span className="text-body-sm text-ink-muted sm:text-body">
            Veja no mapa os lugares perto de casa que contratam a sua função e as vagas abertas no Publike. Diga que quer
            trabalhar lá em um toque, ou leve o currículo impresso com QR code.
          </span>
        </span>
        <span className="hidden shrink-0 items-center gap-1 rounded-md bg-ink px-4 py-2.5 text-label text-surface-100 sm:inline-flex">
          Ver no mapa
          <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
      <div className="mt-2">
        <Suspense fallback={<Esqueleto className="mt-4 h-[56rem] w-full rounded-lg" />}>
          <Conteudo searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}

async function MinhaDourada() {
  const usuario = await obterUsuario().catch(() => null);
  if (!usuario) return null;
  return (
    <div className="mt-4 empty:hidden">
      <DesafioNoCurriculo perfilId={usuario.id} empresa={false} />
    </div>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/perfil/curriculo">["searchParams"] }) {
  const sp = await searchParams;
  const hoje = new Date(await agoraDaRequisicao()).toISOString().slice(0, 7);
  const proximo = caminhoSeguro(primeiro(sp.next), "");

  if (MODO_DEMO) {
    return (
      <FormCurriculo
        inicial={null}
        usuarioId="00000000-0000-0000-0000-000000000000"
        linkPdf={null}
        hoje={hoje}
        demo
        avisos={
          <Aviso tipo="alerta" titulo="Modo demonstração">
            {MENSAGEM_DEMO}
          </Aviso>
        }
      />
    );
  }

  // veio de "Cadastrar meu currículo" (aba Talentos): o passo a passo no alto
  const paraTalentos = primeiro(sp.para) === "talentos";
  // veio do convite de quem publicou a vaga (candidato de fora): o currículo vem pronto
  const tokenConvite = primeiro(sp.convite);
  const convite = tokenConvite && TOKEN_CONVITE.test(tokenConvite) ? tokenConvite : null;
  // veio do "Conferir e salvar" do currículo montado no WhatsApp (migração 20270902120000): o formulário já preenchido
  const tokenPreparado = primeiro(sp.preparado);
  const preparado = !convite && tokenPreparado && /^[0-9a-f]{64}$/.test(tokenPreparado) ? tokenPreparado : null;
  const doWhatsapp = preparado ? await curriculoPreparado(preparado, hoje) : null;
  // sem conta: dá para preencher; o salvar guarda no aparelho e pede para entrar (o convite pede conta)
  if (!convite && !(await obterUsuario())) {
    return (
      <FormCurriculo
        key={doWhatsapp ? "whatsapp" : "novo"}
        inicial={null}
        lido={doWhatsapp}
        usuarioId=""
        linkPdf={null}
        hoje={hoje}
        rotuloSalvar="Entrar e salvar o currículo"
        semConta
        avisos={
          doWhatsapp ? (
            <Aviso tipo="info" titulo="Seu currículo do WhatsApp já veio preenchido">
              Confira tudo e corrija o que precisar. No fim, toque em “Entrar e salvar o currículo”: você entra com o seu
              WhatsApp e o currículo volta preenchido para salvar.
            </Aviso>
          ) : (
            <Aviso tipo="info" titulo="Preencha agora, entre só para salvar">
              O que você preencher fica guardado neste aparelho. No fim, toque em “Entrar e salvar o currículo”: depois de
              entrar, ele volta preenchido para você conferir e salvar.
            </Aviso>
          )
        }
      />
    );
  }
  const { usuario, perfil } = await exigirPerfilCompleto(
    proximo
      ? `/perfil/curriculo?next=${encodeURIComponent(proximo)}`
      : paraTalentos
        ? "/perfil/curriculo?para=talentos"
        : convite
          ? `/perfil/curriculo?convite=${convite}`
          : preparado
            ? `/perfil/curriculo?preparado=${preparado}`
            : "/perfil/curriculo",
  );
  // currículo é de pessoa: comércio, empresa e agência contratam (quem age pela agência também cai aqui)
  if (perfil.tipo !== "pessoa") {
    return (
      <Aviso tipo="info" titulo="Currículo é para quem procura trabalho" className="mt-4 max-w-2xl">
        <p>
          Esta conta é de {perfil.tipo === "agencia" ? "agência" : perfil.tipo === "empresa" ? "empresa" : "comércio"}:
          aqui não tem currículo. Para procurar trabalho, entre com a sua conta de pessoa.
        </p>
        <p className="mt-2">
          <Link href="/painel" className="text-label underline">
            Ir para o painel
          </Link>
        </p>
      </Aviso>
    );
  }
  const [curriculo, curtidas, visivel, vitrine, ia, dadosConvite, jeito, contatoNoConvite, whatsapp, bairroSugerido] =
    await Promise.all([
    obterMeuCurriculo(),
    listarMinhasCurtidas().catch(() => []),
    meuCurriculoVisivel(),
    meuCurriculoNaVitrine(),
    ajudaDaIADisponivel().catch(() => false),
    convite ? dadosDoConvite(convite).catch(() => null) : null,
    meuJeitoDeTrabalhar(usuario.id),
    // o contato no convite (migração 20270626120000): o terceiro interruptor de "Quem vê seu currículo"
    meuContatoNoConvite(),
    // o WhatsApp (18/11/2026, Marcelo: "precisamos alcancar mais pessoas"): quem tem currículo e ainda não aceitou vê o
    // pedido aqui, no alto do formulário (migração 20270718120000, origem "curriculo")
    meuWhatsapp().catch(() => null),
    // sem bairro no perfil: o que a pessoa disse ao pedir vaga pelo WhatsApp (migração 20271117120000)
    perfil.bairro ? null : meuBairroSugerido().catch(() => null),
  ]);
  const agora = await agoraDaRequisicao();
  // acabou de salvar: o curso grátis da profissão (claude/plano-cursos-gratis.md; 04/12/2026, o momento em que a pessoa
  // está mais perto de voltar), o primeiro da trilha que ainda não está no currículo
  const cursoDaVez =
    primeiro(sp.salvo) === "1" && curriculo
      ? await funcaoDaPessoa(curriculo)
          .catch(() => null)
          .then((f) => {
            const t = trilhaDaFuncao(f?.cbo);
            const c = cursosDaTrilha(t).find((x) => !jaNoCurriculo(x, curriculo.cursos));
            return c ? { curso: c, trilha: t } : null;
          })
      : null;
  // "Seu currículo no mercado" começa já e vem junto com o formulário (17/11/2026, "deixe a performance invejável"):
  // num Suspense, chegava depois, maior que o esqueleto, e empurrava o formulário para baixo (0,37 de CLS no celular,
  // no Admin › Velocidade). Até 1,5 s; passou disso, fica de fora desta vez
  const mercado = curriculo
    ? comPrazo(curriculoNoMercado({ id: usuario.id, cidade: perfil.cidade, bairro: perfil.bairro }, curriculo, agora), 1500)
    : null;
  const lido = convite && !curriculo && dadosConvite?.meu ? await curriculoDoConvite(convite, hoje) : (!curriculo && doWhatsapp) || null;
  // já tem currículo salvo: o do WhatsApp entra só se a pessoa pedir ("Usar o do WhatsApp"), por cima dos campos
  const trocarPeloWhatsapp = Boolean(curriculo && doWhatsapp && primeiro(sp.trocar) === "1");
  const inicial =
    curriculo && doWhatsapp && trocarPeloWhatsapp
      ? {
          ...curriculo,
          titulo: doWhatsapp.titulo || curriculo.titulo,
          habilidades: doWhatsapp.habilidades.length ? doWhatsapp.habilidades : curriculo.habilidades,
          escolaridade: doWhatsapp.escolaridade || curriculo.escolaridade,
          curso: doWhatsapp.escolaridade ? doWhatsapp.curso : curriculo.curso,
          estudos: doWhatsapp.estudos.length ? doWhatsapp.estudos : curriculo.estudos,
          experiencias: doWhatsapp.experiencias.length
            ? doWhatsapp.experiencias.map((x) => ({ ...x, fim: x.fim || null }))
            : curriculo.experiencias,
          cursos: doWhatsapp.cursos.length ? doWhatsapp.cursos : curriculo.cursos,
          cnh: doWhatsapp.cnh || curriculo.cnh,
          disponibilidade: doWhatsapp.disponibilidade.length ? doWhatsapp.disponibilidade : curriculo.disponibilidade,
        }
      : curriculo;
  // acabou de salvar e ainda não tem nenhum aviso de vaga: o convite para avisar de vagas do que a pessoa faz
  const oQueFaz =
    curriculo?.titulo?.trim().slice(0, 60) || curriculo?.experiencias[0]?.cargo?.trim().slice(0, 60) || "";
  const semAviso =
    primeiro(sp.salvo) === "1" && oQueFaz ? (await minhasBuscasSalvas().catch(() => [null])).length === 0 : false;
  // mandou o PDF e o currículo não foi salvo: o formulário já vem com ele
  const pdfNaoSalvo = !curriculo && !lido ? await meuPdfNaoSalvo() : null;
  const linkPdf = await linkDoMeuPdf(curriculo?.arquivo ?? pdfNaoSalvo?.caminho ?? null);
  // as vagas que já aceitaram a pessoa e só esperam o currículo
  const aceitas = curtidas.filter((c) => c.tipo === "vaga" && esperaCurriculo(c));
  // quem veio para a aba Talentos, ao salvar, cai direto na opção de aparecer nela
  const depoisDeSalvar =
    proximo || (paraTalentos && !vitrine && !aceitas.length ? "/perfil/curriculo?salvo=1#quem-acha" : "");

  const avisos = (
    <>
      {aceitas.length > 0 && <AceitasEsperando aceitas={aceitas} temCurriculo={curriculo !== null} />}
      {paraTalentos && !vitrine && (
        <Aviso tipo="info" titulo="Para aparecer na aba Talentos">
          {curriculo ? (
            // já tem currículo, mas escondeu da aba: o caminho é ligar de novo
            <p>
              Seu currículo está escondido da aba. Em “Quem vê seu currículo”, no fim da página, ligue{" "}
              <a href="#quem-acha" className="text-label underline">
                “Aparecer na aba Talentos”
              </a>
              .
            </p>
          ) : (
            <p>
              {ia
                ? "Envie o PDF ou a foto do seu currículo (o Publike preenche) ou preencha aqui, e toque em “Salvar currículo”."
                : "Preencha o currículo e toque em “Salvar currículo”."}{" "}
              Pronto: ele já aparece na aba Talentos.
            </p>
          )}
          <p className="mt-2">
            As empresas da região veem seu currículo e podem convidar você para vagas. Telefone e e-mail ficam
            escondidos até o match.
          </p>
        </Aviso>
      )}
      {paraTalentos && vitrine && (
        <Aviso tipo="sucesso" titulo="Você já aparece na aba Talentos">
          <Link href={`/talentos/${usuario.id}`} className="text-label underline">
            Ver como você aparece
          </Link>
        </Aviso>
      )}
      {pdfNaoSalvo && (
        <Aviso tipo="alerta" titulo="Seu currículo ainda não foi salvo">
          <p>
            Você mandou o PDF{pdfNaoSalvo.enviadoEm ? ` ${tempoRelativo(pdfNaoSalvo.enviadoEm, agora)}` : ""}, mas o
            currículo não chegou a ser salvo. O PDF já está aqui embaixo.
            {ia ? " Toque em “Preencher com esse PDF”, confira" : " Preencha"} e toque em “Salvar currículo”, no fim da
            página.
          </p>
        </Aviso>
      )}
      {doWhatsapp && !curriculo && (
        <Aviso tipo="info" titulo="Seu currículo do WhatsApp já veio preenchido">
          Escrevemos só o que você contou na conversa. Confira tudo, corrija o que precisar e toque em “Salvar currículo”, no
          fim da página.
        </Aviso>
      )}
      {doWhatsapp && curriculo && !trocarPeloWhatsapp && (
        <Aviso tipo="info" titulo="Você já tem um currículo salvo">
          <p>O currículo que você montou no WhatsApp ficou guardado. Quer usar ele no lugar do que está aqui?</p>
          <p className="mt-2">
            <Link href={`/perfil/curriculo?preparado=${preparado}&trocar=1`} className="text-label underline">
              Usar o do WhatsApp
            </Link>
          </p>
        </Aviso>
      )}
      {trocarPeloWhatsapp && (
        <Aviso tipo="info" titulo="O currículo do WhatsApp está no formulário">
          Confira e toque em “Salvar currículo”, no fim da página. Se sair sem salvar, fica o currículo de antes.
        </Aviso>
      )}
      {lido && dadosConvite && (
        <Aviso tipo="info" titulo="Seu currículo já veio preenchido">
          {dadosConvite.quem.nome} montou com o currículo que você mandou. Confira tudo, corrija o que precisar e salve
          no fim da página.
        </Aviso>
      )}
      {primeiro(sp.salvo) === "1" && (
        <Aviso tipo="sucesso" titulo="Currículo salvo!">
          <p>
            Agora é só curtir as vagas que combinam com você. Quem anunciou vê seu currículo e, se curtir de volta, o
            WhatsApp dos dois aparece.
          </p>
          {vitrine ? (
            <p className="mt-2">
              Seu currículo já aparece para as empresas da região e na aba Talentos, sem telefone e e-mail (
              <Link href={`/talentos/${usuario.id}`} className="text-label underline">
                ver como aparece
              </Link>
              ). Prefere não aparecer? Desligue em{" "}
              <a href="#quem-acha" className="text-label underline">
                Quem vê seu currículo
              </a>
              .
            </p>
          ) : (
            <p className="mt-2">
              Quer que as empresas achem você? Ligue{" "}
              <a href="#quem-acha" className="text-label underline">
                “Aparecer na aba Talentos”
              </a>{" "}
              em Quem vê seu currículo.
            </p>
          )}
          {cursoDaVez && (
            <p className="mt-2">
              Quer turbinar? Faça grátis{" "}
              <a href={cursoDaVez.curso.url} target="_blank" rel="noopener noreferrer" className="text-label underline">
                {cursoDaVez.curso.nome}
              </a>{" "}
              ({cursoDaVez.curso.instituicao}, {detalhesDoCurso(cursoDaVez.curso)}) e depois ponha no currículo com um
              toque.{" "}
              <Link href={`/cursos?trilha=${cursoDaVez.trilha}`} className="text-label underline">
                Ver os cursos grátis da sua profissão
              </Link>
            </p>
          )}
          {/* trabalhos sem o "o que você fazia": o que mais separa um currículo dos outros (o currículo que se destaca) */}
          {curriculo && dicaDoQueFazia(curriculo) && (
            <p className="mt-2">
              <strong className="font-semibold">Para se destacar:</strong> {dicaDoQueFazia(curriculo)}{" "}
              <a href="#experiencias" className="text-label underline">
                Contar agora
              </a>
            </p>
          )}
          {/* salvou sem dizer até onde estudou (não trava o salvar): o lembrete fica aqui */}
          {curriculo && !curriculo.escolaridade && (
            <p className="mt-2">
              Falta dizer até onde você estudou: muitas vagas pedem.{" "}
              <a href="#escolaridade" className="text-label underline">
                Pôr agora
              </a>
            </p>
          )}
          {/* salvou experiência sem as datas (não trava): o lembrete fica aqui */}
          {curriculo && curriculo.experiencias.some(faltaData) && (
            <p className="mt-2">
              Faltam as datas de{" "}
              {plural(curriculo.experiencias.filter(faltaData).length, "experiência", "experiências")}. Com elas, quem
              contrata vê quanto tempo você ficou em cada trabalho.{" "}
              <a href="#experiencias" className="text-label underline">
                Pôr agora
              </a>
            </p>
          )}
          {semAviso && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2">
              <span>Quer saber quando sair vaga de {oQueFaz} perto de você?</span>
              <AvisarBusca caminho={`/?tipo=vaga&q=${encodeURIComponent(oQueFaz)}`} salvaId={null} logado />
            </p>
          )}
          <p className="mt-3">
            <Link href="/?tipo=vaga" className="text-label underline">
              Ver vagas perto de mim
            </Link>
          </p>
        </Aviso>
      )}
      {primeiro(sp.salvo) === "1" && curriculo && (
        <Suspense fallback={<Esqueleto className="h-40 w-full rounded-lg" />}>
          <VagasQueCombinamAgora perfil={{ id: usuario.id, cidade: perfil.cidade, bairro: perfil.bairro }} />
        </Suspense>
      )}
      {curriculo && whatsapp?.pode && !whatsapp.aceito && (
        <div className="rounded-lg border border-line bg-surface-200 p-4">
          <AceiteWhatsapp
            inicial={whatsapp}
            origem="curriculo"
            rotulo="Receber pelo WhatsApp as vagas que combinam com você e as respostas das empresas"
            esconderSeAceito
          />
        </div>
      )}
      {/* quem entrou pelo celular e não tem e-mail: o currículo pede (19/12/2026), para as vagas chegarem por lá */}
      {curriculo && !usuario.email && usuario.papel === "dono" && (
        <TrocarEmail atual={null} pendente={null} confirmado={false} noCurriculo />
      )}
      {primeiro(sp.apagado) === "1" && (
        <Aviso tipo="info" titulo="Currículo apagado">
          Ninguém mais vê. Se quiser, preencha de novo abaixo.
        </Aviso>
      )}
    </>
  );

  return (
    <>
      <FormCurriculo
        key={curriculo ? `${curriculo.atualizado_em}${trocarPeloWhatsapp ? "-whatsapp" : ""}` : lido ? (doWhatsapp ? "whatsapp" : "convite") : "novo"}
        inicial={inicial}
        lido={lido}
        usuarioId={usuario.id}
        linkPdf={linkPdf}
        proximo={depoisDeSalvar}
        hoje={hoje}
        rotuloSalvar={aceitas.length ? "Salvar e mandar o currículo" : undefined}
        lerArquivo={ia}
        ouvirFala={ia && falaDisponivel()}
        pdfGuardado={pdfNaoSalvo?.caminho ?? null}
        melhorarComIA={ia}
        // o cartão como as empresas veem: o nome encurtado (como no banco) e o lugar do perfil
        pessoa={{
          id: usuario.id,
          nome: nomeNaLista({ nome: perfil.nome, tipo: "pessoa" }),
          bairro: perfil.bairro,
          cidade: perfil.cidade,
        }}
        bairroSugerido={bairroSugerido}
        quemVe={curriculo ? { visivel, vitrine } : null}
        contatoNoConvite={curriculo && contatoNoConvite.disponivel ? contatoNoConvite : null}
        salvo={curriculo ? tempoRelativo(curriculo.atualizado_em, agora) : null}
        avisos={avisos}
        depoisDoFormulario={curriculo && jeito !== null ? <JeitoDeTrabalhar inicial={jeito} /> : null}
        mercado={
          // a nota, a faixa de salário e o que abre mais vagas (só a pessoa vê), já começada lá em cima
          curriculo &&
          mercado && (
            <CurriculoNoMercado
              pessoa={{ id: usuario.id, cidade: perfil.cidade, bairro: perfil.bairro }}
              curriculo={curriculo}
              agora={agora}
              ia={ia}
              pronto={mercado}
            />
          )
        }
      />
      {/* o formulário chega dentro do Suspense: o #experiencias (ou o ?ir=, do WhatsApp) leva até a parte */}
      <RolarParaAncora />
    </>
  );
}

/** Quem já aceitou a pessoa e só espera o currículo: salvando aqui, dá match na hora. */
function AceitasEsperando({ aceitas, temCurriculo }: { aceitas: MinhaCurtida[]; temCurriculo: boolean }) {
  const uma = aceitas.length === 1 ? aceitas[0] : null;
  const fazer = temCurriculo ? "confira e salve" : "preencha e salve";
  return (
    <section
      aria-labelledby="aceitas-titulo"
      className="flex flex-col gap-3 rounded-lg border-2 border-terra bg-surface-200 p-4 shadow-card sm:p-5"
    >
      <h2 id="aceitas-titulo" className="flex items-center gap-2 font-display text-h3">
        <PartyPopper aria-hidden className="size-5 shrink-0 text-terra-text" />
        {uma ? `${uma.autor_nome} aceitou você!` : `${aceitas.length} vagas aceitaram você!`}
      </h2>
      <p className="text-body-sm">
        {uma ? (
          <>
            Na vaga “{uma.titulo}”. Falta só o seu currículo: {fazer} aqui embaixo e dá match na hora.
          </>
        ) : (
          <>Falta só o seu currículo: {fazer} aqui embaixo e dá match em todas de uma vez.</>
        )}
      </p>
      {uma ? (
        <CaminhoDaCurtida
          situacao="aceita"
          quem={uma.autor_nome}
          className="rounded-md border border-line bg-surface-100 p-3"
        />
      ) : (
        <ul className="flex flex-col gap-1.5 rounded-md border border-line bg-surface-100 p-3 text-body-sm">
          {aceitas.map((c) => (
            <li key={c.anuncio_id}>
              <Link href={`/anuncio/${c.anuncio_id}`} className="font-semibold underline underline-offset-2">
                {c.titulo}
              </Link>{" "}
              <span className="text-ink-muted">· {c.autor_nome}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
