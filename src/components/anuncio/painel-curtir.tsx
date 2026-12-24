"use client";

import { Check, FileText, Heart, HeartCrack, Hourglass, MessagesSquare, PartyPopper, Star, Trophy, Zap } from "lucide-react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { avisarDeuMatch, pedirConversa } from "@/lib/abrir-conversa";
import { chamarAcao } from "@/lib/acao-segura";
import { caminhoConversa } from "@/lib/conversas";
import { avisarPassoDoImpulso } from "@/lib/impulso-passos";
import {
  curtirAnuncio,
  descurtirAnuncio,
  responderReserva,
  salvarMeuWhatsapp,
  type AvisoLigado,
  type ContatoDaCurtida,
  type ConversaDoMatch,
} from "@/lib/acoes/curtidas";
import { motivoParaOutro, nomeMotivoDesfazer } from "@/lib/constantes";
import { funcaoNaFrase } from "@/lib/desafio";
import { linkDoMatch, mensagemComLink } from "@/lib/link-do-match";
import type { Pergunta, Respostas } from "@/lib/vaga-extra";
import { LinhaDoAvisoLigado } from "../aviso-ligado";
import { pedirEntrar, tirarPedidoDoEndereco } from "../folha-de-entrar";
import { NuncaPague } from "./nunca-pague";
import { CaminhoDaCurtida } from "../caminho-curtida";
import { BotoesContato } from "../contato";
import { ContarContato } from "../contar-contato";
import { EntrevistaDoCandidato, type EntrevistaDoCandidato as Entrevista } from "./entrevista-candidato";
import { CamposDasPerguntas, faltandoResponder, SuasRespostas } from "./perguntas-da-vaga";
import { CurtirDeNovo, DesfazerMatch } from "../desfazer-match";
import { Aviso } from "../ui/basicos";
import { Botao, BotaoLink } from "../ui/botao";
import { classesEntrada } from "../ui/campo";
import { AceiteWhatsapp } from "../whatsapp/aceite-whatsapp";
import { linkDoCurriculoDaVaga, PassoDoCurriculo } from "../curriculo/passo-do-curriculo";
import { ComoAEmpresaVeNaVaga } from "../curriculo/como-a-empresa-ve";
import type { ComoAEmpresaVe } from "@/lib/curriculo-destaque";

type Props = {
  idCampo: string;
  anuncioId: string;
  titulo: string;
  tipo: string;
  status: string | null;
  mensagem: string | null;
  logado: boolean;
  contato: { whatsapp: string | null; email: string | null } | null;
  /** vaga que pede currículo */
  pedeCurriculo?: boolean;
  /** a pessoa logada já preencheu o currículo (null: não logada) */
  temCurriculo?: boolean | null;
  /** sem currículo e sem o bairro no perfil: o currículo em três toques pergunta o bairro */
  semBairro?: boolean;
  /** o currículo dela está à mostra na aba Talentos: no contato direto, o link vai na mensagem do WhatsApp */
  curriculoNaVitrine?: boolean;
  /** quem publicou já aceitou, e falta só o currículo (a vaga pede; a regra de antes de 12/12/2026) */
  aceita?: boolean;
  /** demonstrou interesse sem currículo (a vaga pede): ainda não é candidatura (migração 20271212120000) */
  interesse?: boolean;
  /** quem está vendo (para desfazer o match) */
  usuarioId?: string | null;
  /** nome de quem publicou */
  autorNome?: string;
  /** match desfeito: por quem e por quê */
  desfeito?: { porMim: boolean; motivo: string | null; futuro: boolean; bloqueadoPeloOutro?: boolean } | null;
  /** vaga com perguntas da empresa: o candidato responde ao curtir */
  perguntas?: Pergunta[];
  /** o que a pessoa respondeu (depois de curtir) */
  minhasRespostas?: Respostas;
  /** veio do cartão ou do Descobrir sem responder: avisa em cima das perguntas */
  pedirRespostas?: boolean;
  /** tocou em Curtir sem conta, entrou e voltou (?curtir=1): o quadro aparece com o botão à mão */
  continuarCurtida?: boolean;
  /** voltou da folha de entrar (?curtir=auto): sem perguntas da empresa, a curtida sai sozinha */
  curtirSozinho?: boolean;
  /** quem publicou: depois do match, a conversa no Chat do Publike é com ele */
  autorId?: string | null;
  /** depois do match: a entrevista que a empresa marcou */
  entrevista?: Entrevista | null;
  /** quem publicou liberou o contato: curtir já é match */
  contatoDireto?: boolean;
  /** a vaga é só pelo chat do Publike: depois do match, a conversa é no chat (sem o WhatsApp de quem publicou) */
  soChat?: boolean;
  /** vaga sempre aberta, o banco de reserva (migração 20271017120000): curtir é entrar na fila */
  reserva?: boolean;
  /** na reserva: quando a empresa chamou ("ainda tem interesse?"); null, ainda não chamou */
  chamadaEm?: string | null;
  /** o Desafio Publike da mesma função, depois da candidatura (src/lib/servidor/desafio-dados.ts) */
  desafio?: { id: string; funcao: string; titulo: string } | null;
  /** o que o currículo mostra da função da vaga (o currículo que se destaca); null: não dá para dizer */
  comoTeVe?: ComoAEmpresaVe | null;
};

/** As curtidas que já saíram sozinhas nesta visita (o quadro aparece duas vezes e o efeito pode rodar de novo). */
const curtidasSozinhas = new Set<string>();

/** O currículo, que volta para a vaga depois de salvar. */
const linkDoCurriculo = linkDoCurriculoDaVaga;

/** O quadro "Curtir" da página do anúncio, com mensagem opcional. */
export function PainelCurtir({
  idCampo,
  anuncioId,
  titulo,
  tipo,
  status,
  mensagem,
  logado,
  contato,
  pedeCurriculo = false,
  temCurriculo = null,
  semBairro = false,
  curriculoNaVitrine = false,
  aceita = false,
  interesse = false,
  usuarioId = null,
  autorNome = "",
  desfeito = null,
  perguntas = [],
  minhasRespostas = {},
  pedirRespostas = false,
  continuarCurtida = false,
  curtirSozinho = false,
  autorId = null,
  entrevista = null,
  contatoDireto = false,
  soChat = false,
  reserva = false,
  chamadaEm = null,
  desafio = null,
  comoTeVe = null,
}: Props) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [respostas, setRespostas] = useState<Respostas>({});
  const [faltando, setFaltando] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  // o perfil que nasceu pela rede não tem WhatsApp: o número aqui mesmo, e a curtida sai junto
  const [pedeWhatsapp, setPedeWhatsapp] = useState(false);
  const [numero, setNumero] = useState("");
  const campoWhatsapp = useRef<HTMLInputElement>(null);
  // a vaga pede currículo e a pessoa não tem (04/12/2026, claude/plano-tenho-interesse.md): uma pergunta por vez, sim
  // ou não, antes de curtir. "Tem currículo?" › "Vamos fazer?" › "Quer demonstrar interesse mesmo assim?"
  const [passo, setPasso] = useState<"tem" | "fazer" | "interesse">("tem");
  // respondeu "Sim, quero" na última pergunta: a curtida vai como interesse
  const comoInteresse = useRef(false);
  // a primeira curtida numa vaga liga o aviso de vaga nova da mesma área
  const [aviso, setAviso] = useState<AvisoLigado | null>(null);
  const [pendente, iniciar] = useTransition();
  const servico = tipo === "servico";
  const quadro = useRef<HTMLDivElement>(null);
  const botaoCurtir = useRef<HTMLButtonElement>(null);
  // voltou de "Entrar" para curtir: termina o que a pessoa começou (o quadro na tela, o botão com o foco)
  const continuar = continuarCurtida && logado && (status === null || status === "desfeito");
  useEffect(() => {
    const el = quadro.current;
    // a página tem o quadro duas vezes (celular e computador): só o que está à mostra
    if (!continuar || !el || el.offsetParent === null) return;
    // voltou com a conta aberta: o passo "entrou" do caminho do impulso (a vaga com perguntas não curte sozinha)
    avisarPassoDoImpulso(anuncioId, "entrou");
    el.scrollIntoView({ block: "center" });
    botaoCurtir.current?.focus({ preventScroll: true });
  }, [continuar, anuncioId]);
  // voltou da folha de entrar (?curtir=auto) e a vaga não tem perguntas: a curtida que a pessoa pediu sai sozinha, uma
  // vez, pelo quadro que está à mostra (a página tem o quadro duas vezes: celular e computador)
  // (sem currículo numa vaga que pede, não: as perguntas vêm antes)
  const semCurriculoNaVaga = tipo !== "servico" && pedeCurriculo && temCurriculo === false;
  const sozinha = continuar && curtirSozinho && perguntas.length === 0 && !semCurriculoNaVaga;
  useEffect(() => {
    const el = quadro.current;
    if (!sozinha || !el || el.offsetParent === null) return;
    if (curtidasSozinhas.has(anuncioId)) return;
    curtidasSozinhas.add(anuncioId);
    tirarPedidoDoEndereco("curtir");
    curtir();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma vez, na volta da folha de entrar
  }, [sozinha, anuncioId]);
  // quem decide se aceita (e, com o aceite, vocês se conectam)
  const quem = autorNome || (servico ? "O profissional" : "Quem publicou");
  // vaga que pede currículo, para quem ainda não mandou: entra o passo do currículo
  const passoDoCurriculo = !servico && pedeCurriculo && temCurriculo === false;

  /** guarda o WhatsApp e curte em seguida */
  function salvarECurtir() {
    setErro(null);
    iniciar(async () => {
      const r = await chamarAcao(() => salvarMeuWhatsapp(numero));
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      setPedeWhatsapp(false);
      avisarPassoDoImpulso(anuncioId, "respondeu");
      curtir();
    });
  }

  function curtir() {
    setErro(null);
    // o caminho de quem chegou pelo anúncio do impulso (src/lib/impulso-passos.ts): cada passo conta uma vez
    avisarPassoDoImpulso(anuncioId, "tocou");
    if (!logado) {
      // a folha de entrar por cima da página; sem ela, o /entrar (no serviço, "Entre para pedir o serviço")
      const proximo = `/anuncio/${anuncioId}?curtir=auto${servico ? "&servico=1" : ""}`;
      if (!pedirEntrar({ proximo })) router.push(`/entrar?next=${encodeURIComponent(proximo)}`);
      return;
    }
    avisarPassoDoImpulso(anuncioId, "entrou");
    if (perguntas.length) {
      avisarPassoDoImpulso(anuncioId, "pedido");
      const falta = faltandoResponder(perguntas, respostas);
      setFaltando(falta);
      if (!falta.length) avisarPassoDoImpulso(anuncioId, "respondeu");
      if (falta.length) {
        setErro(falta.length === 1 ? "Responda à pergunta marcada para curtir." : "Responda às perguntas marcadas para curtir.");
        return;
      }
    }
    iniciar(async () => {
      const r = await chamarAcao(() =>
        curtirAnuncio(anuncioId, texto, perguntas.length ? respostas : null, comoInteresse.current),
      );
      if (!r.ok) {
        if ("pedirWhatsapp" in r && r.pedirWhatsapp) {
          avisarPassoDoImpulso(anuncioId, "pedido");
          setPedeWhatsapp(true);
          window.setTimeout(() => campoWhatsapp.current?.focus(), 50);
        } else if ("ir" in r && r.ir) router.push(r.ir);
        else setErro(r.erro);
      } else {
        if ("aviso" in r && r.aviso) setAviso(r.aviso as AvisoLigado);
        // deu match na hora (contato direto): "Quer falar agora?" com o WhatsApp de quem publicou e, depois, a
        // conversa no Chat
        const contatoNovo = "contato" in r && r.contato ? (r.contato as ContatoDaCurtida) : null;
        const conversa = "conversa" in r && r.conversa ? (r.conversa as ConversaDoMatch) : null;
        avisarDeuMatch(
          {
            conversa: conversa && {
              ...conversa,
              outroNome: conversa.outroNome || quem,
              titulo: conversa.titulo || titulo,
            },
            whatsapp: contatoNovo?.whatsapp ?? null,
            mensagem: contatoNovo?.mensagem ?? "",
            anuncioId,
            perfilId: contatoNovo?.perfilId ?? "",
            servico,
            semCurriculo: "semCurriculo" in r && r.semCurriculo === true,
          },
          (caminho) => router.push(caminho),
        );
      }
    });
  }

  function desfazer() {
    setErro(null);
    iniciar(async () => {
      const r = await chamarAcao(() => descurtirAnuncio(anuncioId));
      if (!r.ok) setErro(r.erro);
    });
  }

  if (status === "match") {
    return (
      <div className="flex flex-col gap-4 rounded-lg bg-cerrado p-5 text-on-cerrado">
        <p className="flex items-center gap-2 font-display text-h3">
          <PartyPopper aria-hidden className="size-5" />
          Deu match! Agora é só conversar.
        </p>
        <p className="text-body-sm opacity-90">
          {soChat
            ? `${contatoDireto ? `${quem} conversa com quem se interessa` : `${quem} aceitou`}: a conversa de vocês é pelo chat do Publike.`
            : contatoDireto
              ? `${quem} libera o contato para quem se interessa: vocês estão conectados.`
              : `${quem} aceitou e vocês estão conectados.`}{" "}
          {servico
            ? "Combinem o serviço, o endereço, o preço e o melhor dia."
            : "Mande uma mensagem e se apresente: combinem os detalhes, o endereço e o melhor horário."}
        </p>
        {/* o toque no WhatsApp ou no e-mail fica no histórico da candidatura (Admin › Curtidas) */}
        <ContarContato />
        {entrevista && <EntrevistaDoCandidato e={entrevista} vaga={titulo} empresa={autorNome} anuncioId={anuncioId} />}
        {autorId && (
          // no Chat do canto da tela, sem sair da página (sem o Chat, a conversa em tela cheia)
          <Link
            href={caminhoConversa(autorId)}
            onClick={(e) => {
              if (pedirConversa({ outroId: autorId, outroNome: autorNome || quem, titulo })) e.preventDefault();
            }}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-pill bg-surface-200 px-5 text-label text-ink hover:bg-surface-300"
          >
            <MessagesSquare aria-hidden className="size-5 text-cerrado-text" />
            Conversar pelo chat do Publike
          </Link>
        )}
        {/* só pelo chat: sem os botões de contato (o chat fica logo acima) */}
        {!soChat && (
          <div className="rounded-md bg-surface-200 p-3">
            <BotoesContato
              whatsapp={contato?.whatsapp ?? null}
              email={contato?.email ?? null}
              // o link: o aceite (a ficha, para quem publicou) ou, no contato direto, o anúncio
              mensagem={mensagemComLink(
                `Olá! Deu match no Publike em “${titulo}”. Podemos conversar?`,
                linkDoMatch({
                  anuncioId,
                  perfilId: usuarioId ?? "",
                  para: "quem_publicou",
                  direto: contatoDireto,
                  servico,
                }),
                // no contato direto, quem publicou pode nunca ter entrado: o link do currículo vai junto
                !servico && contatoDireto && curriculoNaVitrine ? usuarioId : null,
              )}
              candidatura={usuarioId ? { anuncioId, perfilId: usuarioId } : undefined}
            />
          </div>
        )}
        {/* sem currículo: o WhatsApp vem primeiro (o encontro não espera); o currículo, logo embaixo */}
        {!servico && temCurriculo === false && (
          // no contato direto pelo WhatsApp, o link do currículo vai na mensagem; nos outros, quem publicou vê no painel
          <PassoDoCurriculo
            anuncioId={anuncioId}
            quem={autorNome}
            jeito={contatoDireto && !soChat ? "match" : "quadro"}
            secundario
          />
        )}
        {servico && (
          <Link
            href={`/anuncio/${anuncioId}/avaliar`}
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-pill bg-surface-200 px-4 text-label text-ink hover:bg-surface-300"
          >
            <Star aria-hidden className="size-4 text-ipe" fill="currentColor" strokeWidth={0} />
            Avaliar o serviço
          </Link>
        )}
        {!servico && (
          <Link
            href={`/anuncio/${anuncioId}/avaliar`}
            className="inline-flex min-h-11 items-center gap-2 self-start text-label text-terra-text underline-offset-2 hover:underline"
          >
            <Star aria-hidden className="size-4 text-ipe" fill="currentColor" strokeWidth={0} />
            Avaliar o processo seletivo
          </Link>
        )}
        {perguntas.length > 0 && (
          <SuasRespostas anuncioId={anuncioId} perguntas={perguntas} iniciais={minhasRespostas} claro />
        )}
        {usuarioId && (
          <DesfazerMatch anuncioId={anuncioId} perfilId={usuarioId} outroNome={autorNome || "quem publicou"} claro />
        )}
      </div>
    );
  }

  if (status === "desfeito") {
    // o cliente ainda pode avaliar quando foi o profissional quem desfez
    const podeAvaliar = servico && desfeito && !desfeito.porMim;
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5">
        <p className="flex items-center gap-2 font-display text-h3">
          <HeartCrack aria-hidden className="size-5 text-ink-muted" />
          Match desfeito
        </p>
        <p className="text-body-sm text-ink-muted">
          {desfeito?.porMim
            ? `Você desfez este match. Motivo: ${nomeMotivoDesfazer(desfeito.motivo).toLowerCase()}.`
            : `${servico ? "O profissional" : "Quem publicou"} desfez o match. Motivo: ${motivoParaOutro(desfeito?.motivo)}.`}{" "}
          O contato não aparece mais.
          {desfeito?.bloqueadoPeloOutro
            ? ` ${servico ? "O profissional" : "Quem publicou"} preferiu não negociar de novo.`
            : ` Se ainda tiver interesse, ${servico ? "peça" : "curta"} de novo.`}
        </p>
        {!desfeito?.bloqueadoPeloOutro && <CurtirDeNovo anuncioId={anuncioId} servico={servico} />}
        {podeAvaliar && (
          <Link
            href={`/anuncio/${anuncioId}/avaliar`}
            className="inline-flex min-h-11 items-center gap-2 self-start text-label text-terra-text underline-offset-2 hover:underline"
          >
            <Star aria-hidden className="size-4 text-ipe" fill="currentColor" strokeWidth={0} />
            Avaliar o serviço
          </Link>
        )}
        {!servico && (
          <Link
            href={`/anuncio/${anuncioId}/avaliar`}
            className="inline-flex min-h-11 items-center gap-2 self-start text-label text-terra-text underline-offset-2 hover:underline"
          >
            <Star aria-hidden className="size-4 text-ipe" fill="currentColor" strokeWidth={0} />
            Avaliar o processo seletivo
          </Link>
        )}
        <Link href={servico ? "/?tipo=servico" : "/"} className="text-label text-terra-text underline">
          {servico ? "Ver outros profissionais" : "Ver outras oportunidades"}
        </Link>
      </div>
    );
  }

  if (status === "dispensada") {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5">
        <p className="font-display text-h3">Não foi dessa vez</p>
        <CaminhoDaCurtida situacao="dispensada" quem={quem} servico={servico} />
        <p className="text-body-sm text-ink-muted">
          {servico
            ? "O profissional não pode atender agora. Tem outros perto de você."
            : "Quem publicou escolheu outra pessoa. Continue curtindo: tem muita oportunidade perto de você."}
        </p>
        {/* o que fortalece o currículo para a próxima (o currículo que se destaca) */}
        {!servico && temCurriculo === false ? (
          <p className="text-body-sm">
            <strong className="font-semibold">Para a próxima:</strong> sem currículo, a empresa vê só o seu nome.{" "}
            <Link href="/perfil/curriculo" className="font-semibold text-terra-text underline underline-offset-2">
              Fazer meu currículo
            </Link>
          </p>
        ) : !servico && (comoTeVe === "fraco" || comoTeVe === "parte") ? (
          <p className="text-body-sm">
            <strong className="font-semibold">Para a próxima:</strong> a empresa escolhe quem o currículo mostra que já
            fez o trabalho. Conte o que você fazia em cada emprego.{" "}
            <Link
              href="/perfil/curriculo#experiencias"
              className="font-semibold text-terra-text underline underline-offset-2"
            >
              Melhorar meu currículo
            </Link>
          </p>
        ) : null}
        {!servico && (
          <Link
            href={`/anuncio/${anuncioId}/avaliar`}
            className="inline-flex min-h-11 items-center gap-2 self-start text-label text-terra-text underline-offset-2 hover:underline"
          >
            <Star aria-hidden className="size-4 text-ipe" fill="currentColor" strokeWidth={0} />
            Avaliar o processo seletivo
          </Link>
        )}
        <Link href={servico ? "/?tipo=servico" : "/"} className="text-label text-terra-text underline">
          {servico ? "Ver outros profissionais" : "Ver outras oportunidades"}
        </Link>
      </div>
    );
  }

  // quem publicou aceitou e falta só o currículo: o próximo passo é com a pessoa
  if (status === "pendente" && aceita) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border-2 border-terra bg-surface-200 p-5 shadow-card">
        <div className="flex flex-col gap-1.5">
          {/* 03/12/2026 (Marcelo: "o candidato fica bem ciente de que a candidatura dele não será válida sem o
              currículo?"): o "aceitou você! 🎉" parecia o fim, e ninguém voltava para mandar. Agora diz que está parada */}
          <p className="flex items-center gap-2 font-display text-h3">
            <FileText aria-hidden className="size-5 shrink-0 text-terra-text" />
            Falta o seu currículo
          </p>
          <p className="text-body-sm">
            A sua candidatura <strong className="font-semibold">ainda está parada</strong>: esta vaga pede currículo, e{" "}
            {quem} só recebe o seu contato depois dele. Mande o seu e o match sai na hora, com a conversa
            {soChat ? " no chat do Publike" : " e o WhatsApp de vocês aqui"}.
          </p>
        </div>
        <div className="rounded-md border border-line bg-surface-100 p-3">
          <CaminhoDaCurtida situacao="aceita" quem={quem} soChat={soChat} />
        </div>
        <div className="flex flex-col gap-1.5">
          <BotaoLink href={linkDoCurriculo(anuncioId)} variante="primario" className="min-h-12 w-full">
            <FileText aria-hidden />
            Mandar meu currículo
          </BotaoLink>
          <p className="text-center text-body-sm text-ink-muted">
            {temCurriculo
              ? "Confira o seu currículo e salve para mandar."
              : "Você preenche uma vez e ele vale para as próximas vagas."}
          </p>
        </div>
        {perguntas.length > 0 && (
          <SuasRespostas anuncioId={anuncioId} perguntas={perguntas} iniciais={minhasRespostas} />
        )}
        <div>
          <Botao variante="fantasma" tamanho="sm" onClick={desfazer} disabled={pendente}>
            Desfazer curtida
          </Botao>
        </div>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
      </div>
    );
  }

  // na reserva da vaga sempre aberta: a fila, o chamado ("ainda tem interesse?") e sair quando quiser
  if (status === "reserva") {
    const responder = (tenho: boolean) => {
      setErro(null);
      iniciar(async () => {
        const r = await chamarAcao(() => responderReserva(anuncioId, tenho));
        if (!r.ok) setErro(r.erro);
      });
    };
    return (
      <div className="flex flex-col gap-3 rounded-lg bg-like-soft p-5 text-ink">
        <p className="flex items-center gap-2 font-display text-h3 text-like-text">
          <Hourglass aria-hidden className="size-5" />
          {chamadaEm ? `${quem} abriu a vaga!` : "Você está na reserva"}
        </p>
        {chamadaEm ? (
          <>
            <p className="text-body">
              {quem} precisa de gente agora e chamou quem está na reserva. <strong>Ainda tem interesse?</strong> Quem
              confirma primeiro é visto primeiro.
            </p>
            <div className="flex flex-wrap gap-2">
              <Botao variante="primario" onClick={() => responder(true)} disabled={pendente}>
                <Heart aria-hidden />
                Tenho interesse
              </Botao>
              <Botao variante="fantasma" onClick={() => responder(false)} disabled={pendente}>
                Não procuro mais
              </Botao>
            </div>
          </>
        ) : (
          <>
            <p className="text-body-sm">
              Esta é uma vaga sempre aberta: {quem} junta interessados e chama quando abre vaga. Quando isso acontecer,
              você recebe um aviso para confirmar se ainda tem interesse.
            </p>
            {!servico && temCurriculo === false && (
              <PassoDoCurriculo
                anuncioId={anuncioId}
                quem={autorNome}
                jeito="quadro"
                pede={pedeCurriculo}
                mini={{ funcao: titulo, pedirBairro: semBairro }}
              />
            )}
            {!servico && temCurriculo && <p className="text-body-sm">Seu currículo está junto, para a hora do chamado.</p>}
            {!servico && (
              <AceiteWhatsapp
                origem="curtir"
                rotulo="Quero receber pelo WhatsApp quando abrir a vaga e as vagas que combinam comigo"
                esconderSeAceito
              />
            )}
            <div>
              <Botao variante="fantasma" tamanho="sm" onClick={desfazer} disabled={pendente}>
                Sair da reserva
              </Botao>
            </div>
          </>
        )}
        {!servico && <NuncaPague />}
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
      </div>
    );
  }

  // demonstrou interesse sem currículo: ainda não é candidatura; com o currículo, vira candidatura na hora
  if (status === "pendente" && interesse) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border-2 border-terra bg-surface-200 p-5 shadow-card">
        <div className="flex flex-col gap-1.5">
          <p className="flex items-center gap-2 font-display text-h3">
            <Heart aria-hidden className="size-5 shrink-0 text-like" />
            Interesse enviado
          </p>
          <p className="text-body-sm">
            <strong className="font-semibold">Ainda não é candidatura:</strong> falta o currículo. {quem} vê o seu
            interesse e pode chamar você, se quiser. Mande o currículo e a candidatura sai na hora.
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <BotaoLink href={linkDoCurriculo(anuncioId)} variante="primario" className="min-h-12 w-full">
            <FileText aria-hidden />
            Fazer meu currículo
          </BotaoLink>
          <p className="text-center text-body-sm text-ink-muted">
            Pode ser de papel: você manda a foto. Ele vale para as próximas vagas.
          </p>
        </div>
        {aviso && <LinhaDoAvisoLigado aviso={aviso} />}
        {!servico && <NuncaPague />}
        {!servico && (
          <AceiteWhatsapp
            origem="curtir"
            rotulo="Quero receber pelo WhatsApp se a empresa me chamar e as vagas que combinam comigo"
            esconderSeAceito
          />
        )}
        {perguntas.length > 0 && (
          <SuasRespostas anuncioId={anuncioId} perguntas={perguntas} iniciais={minhasRespostas} />
        )}
        <div>
          <Botao variante="fantasma" tamanho="sm" onClick={desfazer} disabled={pendente}>
            Desfazer interesse
          </Botao>
        </div>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
      </div>
    );
  }

  if (status === "pendente") {
    return (
      <div className="flex flex-col gap-3 rounded-lg bg-like-soft p-5 text-ink">
        <p className="flex items-center gap-2 font-display text-h3 text-like-text">
          <Heart aria-hidden className="size-5 text-like" fill="currentColor" />
          {servico ? "Pedido enviado" : "Você se candidatou"}
        </p>
        <div className="rounded-md bg-surface-200 p-3">
          <CaminhoDaCurtida
            situacao="pendente"
            quem={quem}
            servico={servico}
            passoDoCurriculo={passoDoCurriculo}
            soChat={soChat}
          />
        </div>
        <p className="text-body-sm">
          {passoDoCurriculo
            ? `Quando ${quem} responder, você recebe um aviso.`
            : `Quando ${quem} responder, você recebe um aviso e o contato aparece aqui e no seu painel.`}
        </p>
        {/* sem currículo: o próximo passo, logo depois da curtida (claude/plano-mais-curriculos.md) */}
        {!servico && temCurriculo === false && (
          <PassoDoCurriculo
            anuncioId={anuncioId}
            quem={autorNome}
            jeito="quadro"
            pede={pedeCurriculo}
            mini={{ funcao: titulo, pedirBairro: semBairro }}
          />
        )}
        {!servico && temCurriculo && <CurriculoJunto quem={quem} comoTeVe={comoTeVe ?? null} anuncioId={anuncioId} />}
        {!servico && desafio && <ConviteDoDesafio desafio={desafio} />}
        {aviso && <LinhaDoAvisoLigado aviso={aviso} />}
        {!servico && <NuncaPague />}
        {!servico && (
          <AceiteWhatsapp
            origem="curtir"
            rotulo="Quero receber pelo WhatsApp o andamento e as vagas que combinam comigo"
            esconderSeAceito
          />
        )}
        {mensagem && <p className="rounded-md bg-surface-200 p-3 text-body-sm italic">“{mensagem}”</p>}
        {perguntas.length > 0 && (
          <SuasRespostas anuncioId={anuncioId} perguntas={perguntas} iniciais={minhasRespostas} />
        )}
        <div>
          <Botao variante="fantasma" tamanho="sm" onClick={desfazer} disabled={pendente}>
            {servico ? "Desfazer pedido" : "Desfazer curtida"}
          </Botao>
        </div>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
      </div>
    );
  }

  return (
    <div
      ref={quadro}
      className={`flex flex-col gap-4 rounded-lg border bg-surface-200 p-5 shadow-card ${
        continuar ? "border-like ring-2 ring-like/30" : "border-line"
      }`}
    >
      {continuar && (
        <p role="status" className="rounded-md bg-like-soft px-3 py-2 text-label text-like-text">
          {pendente || (sozinha && !erro && !pedeWhatsapp)
            ? `Pronto, você entrou. Enviando ${servico ? "o seu pedido" : "a sua curtida"}…`
            : `Pronto, você entrou. Falta só tocar em “${servico ? "Quero contratar" : "Quero esta vaga"}”.`}
        </p>
      )}
      <div>
        <p className="font-display text-h3">{servico ? "Quer contratar?" : "Quer se candidatar?"}</p>
        {reserva && !servico ? (
          // o banco de reserva: deixar claro que não é emprego para já (quem procura não fica esperando resposta)
          <div className="mt-3 flex items-start gap-3 rounded-md border-2 border-ink/20 bg-surface-100 p-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-pill bg-ink text-surface-200">
              <Hourglass aria-hidden className="size-5" />
            </span>
            <p className="min-w-0 text-body">
              <span className="block text-label">Banco de reserva</span>
              <strong className="font-semibold">{quem}</strong> contrata para esta função o tempo todo. Ao curtir, você
              entra na fila e é chamado quando abrir vaga: aí é só confirmar que ainda tem interesse.
            </p>
          </div>
        ) : contatoDireto && !passoDoCurriculo ? (
          // o que mais pesa na decisão: em destaque, no verde do match
          <div className="mt-3 flex items-start gap-3 rounded-md border-2 border-cerrado bg-cerrado/10 p-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-pill bg-cerrado text-on-cerrado">
              <Zap aria-hidden className="size-5" />
            </span>
            <p className="min-w-0 text-body">
              <span className="block text-label text-cerrado-text">Contato direto</span>
              {servico ? "Ao tocar em Quero contratar" : "Ao curtir"}, você e{" "}
              <strong className="font-semibold">{quem}</strong>{" "}
              {soChat ? "começam a conversar no chat do Publike" : "trocam o WhatsApp"}{" "}
              <strong className="font-semibold">na hora</strong>, sem esperar o aceite.
            </p>
          </div>
        ) : passoDoCurriculo ? null : (
          <CaminhoDaCurtida situacao="antes" quem={quem} servico={servico} soChat={soChat} className="mt-3" />
        )}
        {!servico && pedeCurriculo && temCurriculo ? (
          <p className="mt-2 flex items-start gap-2 text-body-sm">
            <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
            <span>Esta vaga pede currículo. O seu vai junto quando você curtir.</span>
          </p>
        ) : !servico && pedeCurriculo && !passoDoCurriculo ? (
          // sem entrar: o que acontece sem ele, sem o "pode mandar depois" (03/12/2026: das 172 candidaturas aceitas
          // que esperavam o currículo em 30 dias, nenhuma pessoa mandou). Entrando sem currículo, as perguntas abaixo
          <div className="mt-3 flex items-start gap-3 rounded-md border-2 border-terra bg-terra-soft/40 p-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-pill bg-terra text-on-terra">
              <FileText aria-hidden className="size-5" />
            </span>
            <p className="min-w-0 text-body">
              <span className="block text-label text-terra-text">Esta vaga pede currículo</span>
              Sem ele, não dá para se candidatar. Leva uns 3 minutos: conte falando, mande a foto do currículo de papel
              ou o PDF.
            </p>
          </div>
        ) : null}
      </div>
      {/* antes de se candidatar: o que a empresa vai ver da função no currículo (o currículo que se destaca) */}
      {!servico && temCurriculo && comoTeVe && <ComoAEmpresaVeNaVaga como={comoTeVe} anuncioId={anuncioId} />}
      {perguntas.length > 0 && (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-surface-100 p-3">
          <p className="text-label">A empresa quer saber</p>
          {pedirRespostas && (
            <p className="-mt-1 text-body-sm text-terra-text">Responda para curtir: as respostas vão junto da curtida.</p>
          )}
          <CamposDasPerguntas
            perguntas={perguntas}
            respostas={respostas}
            mudar={(id, v) => {
              setRespostas((r) => ({ ...r, [id]: v }));
              setFaltando((f) => f.filter((x) => x !== id));
              setErro(null);
            }}
            faltando={faltando}
          />
        </div>
      )}
      {logado && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={idCampo} className="text-label">
            Mensagem <span className="font-normal text-ink-muted">(opcional)</span>
          </label>
          <textarea
            id={idCampo}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={280}
            rows={3}
            placeholder={
              servico
                ? "Ex.: Preciso rebocar um muro de 12 metros no Setor Bueno. Pode ser sábado?"
                : "Ex.: Tenho 2 anos de experiência e moro perto."
            }
            className={`${classesEntrada} resize-y`}
          />
          <p className="text-right text-body-sm text-ink-muted">{texto.length}/280</p>
        </div>
      )}
      {pedeWhatsapp && (
        <div className="flex flex-col gap-1.5 rounded-md border border-like/40 bg-like-soft/50 p-3">
          <label htmlFor={`${idCampo}-whatsapp`} className="text-label">
            Seu WhatsApp, para a empresa chamar você
          </label>
          <input
            ref={campoWhatsapp}
            id={`${idCampo}-whatsapp`}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            value={numero}
            onChange={(e) => setNumero(mascaraDoWhatsapp(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                salvarECurtir();
              }
            }}
            placeholder="(62) 99999-0000"
            className={classesEntrada}
          />
          <p className="text-body-sm text-ink-muted">A empresa só vê o número quando der match. Fica no seu perfil.</p>
        </div>
      )}
      {passoDoCurriculo && !pedeWhatsapp ? (
        <PerguntasSemCurriculo
          passo={passo}
          irPara={setPasso}
          titulo={titulo}
          quem={quem}
          linkDoCurriculo={linkDoCurriculo(anuncioId)}
          pendente={pendente}
          interessar={() => {
            comoInteresse.current = true;
            curtir();
          }}
        />
      ) : (
        <button
          ref={botaoCurtir}
          type="button"
          // a barra fixa do celular some quando este botão aparece (BarraCurtirCelular)
          data-acao-principal
          onClick={pedeWhatsapp ? salvarECurtir : curtir}
          disabled={pendente || (pedeWhatsapp && numero.replace(/\D/g, "").length < 10)}
          // cheio, na cor do coração: é a ação da página (04/12/2026, plano-redesenho-para-o-publico)
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-pill bg-like px-5 text-label text-on-like transition-[filter] hover:brightness-110 disabled:opacity-60"
        >
          <Heart aria-hidden className="size-5" />
          {pendente
            ? "Enviando…"
            : pedeWhatsapp
              ? `Salvar e ${
                  servico ? "pedir o serviço" : comoInteresse.current ? "demonstrar interesse" : "me candidatar"
                }`
              : servico
                ? "Quero contratar"
                : reserva
                  ? "Entrar na reserva"
                  : "Quero esta vaga"}
        </button>
      )}
      {!logado && <p className="text-center text-body-sm text-ink-muted">Entrar é rápido, sem senha e grátis.</p>}
      {!servico && <NuncaPague />}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </div>
  );
}

/**
 * A vaga pede currículo e a pessoa não tem (04/12/2026, claude/plano-tenho-interesse.md; Marcelo: "Demonstrar
 * interesse" é necessário e perigoso para o público menos digital, e no WhatsApp confundem com o interesse no
 * currículo). Uma pergunta por vez, sim ou não, e o interesse só aparece depois de "Não tenho" e "Agora não": quem tem
 * currículo (até de papel) vai mandar o currículo, não demonstrar interesse.
 */
function PerguntasSemCurriculo({
  passo,
  irPara,
  titulo,
  quem,
  linkDoCurriculo,
  pendente,
  interessar,
}: {
  passo: "tem" | "fazer" | "interesse";
  irPara: (p: "tem" | "fazer" | "interesse") => void;
  titulo: string;
  quem: string;
  linkDoCurriculo: string;
  pendente: boolean;
  interessar: () => void;
}) {
  const pergunta = useRef<HTMLParagraphElement>(null);
  const primeira = useRef(true);
  // a pergunta nova recebe o foco (quem usa leitor de tela ouve a pergunta), menos na primeira vez
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    pergunta.current?.focus();
  }, [passo]);
  const grande = "min-h-12 w-full justify-center";
  return (
    // a barra fixa do celular some quando o quadro aparece (BarraCurtirCelular)
    <div data-acao-principal className="flex flex-col gap-3 rounded-md border-2 border-terra bg-terra-soft/40 p-4">
      {passo === "tem" ? (
        <>
          <p ref={pergunta} tabIndex={-1} className="font-display text-h3 outline-none">
            Esta vaga pede currículo. Você tem currículo?
          </p>
          <p className="-mt-1 text-body-sm">Pode ser de papel: você manda a foto.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <BotaoLink href={linkDoCurriculo} variante="primario" className={grande}>
              <FileText aria-hidden />
              Tenho currículo
            </BotaoLink>
            <Botao variante="secundario" className={grande} onClick={() => irPara("fazer")}>
              Não tenho
            </Botao>
          </div>
        </>
      ) : passo === "fazer" ? (
        <>
          <p ref={pergunta} tabIndex={-1} className="font-display text-h3 outline-none">
            Sem currículo, não dá para se candidatar a esta vaga. Vamos fazer o seu agora?
          </p>
          <p className="-mt-1 text-body-sm">
            Leva uns 3 minutos: você pode contar falando. Ele vale para as próximas vagas.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <BotaoLink href={linkDoCurriculo} variante="primario" className={grande}>
              <FileText aria-hidden />
              Fazer meu currículo
            </BotaoLink>
            <Botao variante="secundario" className={grande} onClick={() => irPara("interesse")}>
              Agora não
            </Botao>
          </div>
        </>
      ) : (
        <>
          <p ref={pergunta} tabIndex={-1} className="font-display text-h3 outline-none">
            Quer demonstrar interesse na vaga de {titulo} mesmo assim?
          </p>
          <p className="-mt-1 text-body-sm">
            Ainda não é candidatura: falta o currículo. {quem} vê que você tem interesse e pode chamar você, se quiser.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Botao variante="secundario" className={grande} onClick={interessar} disabled={pendente}>
              <Heart aria-hidden className="text-like" />
              {pendente ? "Enviando…" : "Sim, quero"}
            </Botao>
            <Botao variante="fantasma" className={grande} onClick={() => irPara("tem")} disabled={pendente}>
              Não
            </Botao>
          </div>
        </>
      )}
    </div>
  );
}

/** "62999990000" → "(62) 99999-0000", enquanto digita */
function mascaraDoWhatsapp(valor: string) {
  const d = valor.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
}

/** Depois da candidatura: o Desafio Publike da mesma função (a dourada aparece para a empresa na ficha). */
function ConviteDoDesafio({ desafio }: { desafio: { id: string; funcao: string; titulo: string } }) {
  return (
    <Link
      href={`/desafio/${desafio.id}`}
      className="flex items-center gap-3 rounded-md bg-surface-200 p-3 hover:bg-surface-300"
    >
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-md bg-ipe text-on-ipe">
        <Trophy className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-label">Enquanto espera: resolva o desafio da semana</span>
        <span className="text-body-sm text-ink-muted">
          “{desafio.titulo}”, de {funcaoNaFrase(desafio.funcao)}. As melhores respostas ganham o
          selo de destaque que a empresa vê.
        </span>
      </span>
    </Link>
  );
}

/**
 * Depois da candidatura, o currículo que foi junto e o que ele mostra da função da vaga (o currículo que se destaca,
 * 09/12/2026): mostra o trabalho, o reforço; não mostra, ou mostra só em parte, o caminho para contar, que volta para a
 * vaga depois de salvar.
 */
function CurriculoJunto({
  quem,
  comoTeVe,
  anuncioId,
}: {
  quem: string;
  comoTeVe: ComoAEmpresaVe | null;
  anuncioId: string;
}) {
  if (comoTeVe === "forte")
    return (
      <p className="flex items-start gap-2 text-body-sm">
        <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-pill bg-cerrado text-on-cerrado">
          <Check aria-hidden className="size-3" strokeWidth={3} />
        </span>
        <span>
          Seu currículo foi junto e mostra que você já fez esse trabalho: é o que {quem} procura primeiro.
        </span>
      </p>
    );
  if (comoTeVe === "fraco" || comoTeVe === "parte")
    return (
      <div className="flex flex-col gap-1 rounded-md border-l-4 border-ipe bg-surface-200 px-3.5 py-3 text-body-sm">
        <p>
          Seu currículo foi junto. <strong className="font-semibold">{quem} compara os candidatos pelo currículo</strong>
          {comoTeVe === "parte"
            ? ", e o seu mostra só uma parte desse trabalho. Conte o que você fazia em cada emprego."
            : ", e o seu ainda não mostra esse trabalho. Se você já fez, conte onde e o que fazia."}
        </p>
        <Link
          href={`${linkDoCurriculoDaVaga(anuncioId)}#experiencias`}
          className="inline-flex min-h-10 items-center self-start font-semibold text-terra-text underline underline-offset-2"
        >
          Contar no meu currículo
        </Link>
      </div>
    );
  return <p className="text-body-sm">Seu currículo foi junto com a candidatura.</p>;
}
