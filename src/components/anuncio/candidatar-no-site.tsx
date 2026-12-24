"use client";

import { BellPlus, Check, ExternalLink, FileText, MessageCircle } from "lucide-react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useId, useState, type MouseEvent } from "react";
import { linkDoCurriculoParaAVaga, registrarIdaAoSite } from "@/lib/acoes/candidatura";
import { linkComOrigem } from "@/lib/candidatura";
import { pedirEntrar } from "../folha-de-entrar";
import { classesBotao } from "../ui/botao";
import { BotaoDoEmail, type VagaPorEmail } from "./candidatar-por-email";
import { NuncaPague } from "./nunca-pague";

// A vaga com candidatura no site da empresa (claude/plano-candidatura-no-site-da-empresa.md, parte 2): no lugar do
// Curtir, o botão que leva à página da vaga no site dela (Gupy, Inhire...), com a origem Publike no link. Quem está
// sem conta vê antes o convite para receber vagas assim (com "Agora não", que segue direto para o site); quem tem
// conta vai direto, e a vaga fica em Minhas curtidas ("Fui para o site").

const CHAVE_DEPOIS = "publike_convite_site_depois";
const SETE_DIAS = 7 * 24 * 3600 * 1000;

function conviteAdiado() {
  try {
    return Date.now() < Number(window.localStorage.getItem(CHAVE_DEPOIS) ?? 0);
  } catch {
    return false;
  }
}

function adiarConvite() {
  try {
    window.localStorage.setItem(CHAVE_DEPOIS, String(Date.now() + SETE_DIAS));
  } catch {}
}

const dataCurta = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

export function QuadroNoSite({
  anuncioId,
  link,
  site,
  logado,
  idaEm,
  area,
  whatsapp = null,
  temCurriculo = null,
  porEmail = null,
}: {
  anuncioId: string;
  /** o link da vaga no site da empresa (o botão acrescenta a origem Publike) */
  link: string;
  /** o nome do site de vagas ("Gupy"); null: o site da própria empresa */
  site: string | null;
  logado: boolean;
  /** quem tem conta e já foi para o site desta vaga: quando */
  idaEm: string | null;
  /** a área da vaga, para o convite ("vagas de Logística") */
  area: string;
  /**
   * a vaga vista no Instagram (migração 20280130120000): o WhatsApp do post, já com a mensagem pronta, e de quem é a
   * vaga (a empresa ou o @ da página). Com o site: o post também dá o link da vaga no site da empresa (migração
   * 20280207120000)
   */
  whatsapp?: { link: string; de: string; funcao: string; site?: string | null } | null;
  /** quem procura trabalho: se tem currículo no Publike (null: não procura, ou está sem conta) */
  temCurriculo?: boolean | null;
  /** o post também aceita o currículo por e-mail (migração 20280213120000) */
  porEmail?: VagaPorEmail | null;
}) {
  const router = useRouter();
  const [convite, setConvite] = useState(false);
  const [foi, setFoi] = useState(false);
  // a vaga vista: o currículo junto na mensagem, pelo link da cópia (migração 20280203120000)
  const [comCurriculo, setComCurriculo] = useState(true);
  const [preparando, setPreparando] = useState(false);
  const [erroCurriculo, setErroCurriculo] = useState<string | null>(null);
  const idCurriculo = useId();
  const mandaCurriculo = Boolean(whatsapp && logado && temCurriculo && comCurriculo);
  const destino = whatsapp ? whatsapp.link : linkComOrigem(link);
  const onde = site ? `na ${site}, o site de vagas da empresa` : "no site da empresa";
  const Icone = whatsapp ? MessageCircle : ExternalLink;

  function ir() {
    void registrarIdaAoSite(anuncioId);
    setConvite(false);
    setFoi(true);
  }

  function aoTocar(e: MouseEvent<HTMLAnchorElement>) {
    if (preparando) {
      e.preventDefault();
      return;
    }
    // sem conta: antes de sair, o convite (uma vez por semana neste aparelho)
    if (!logado && !conviteAdiado()) {
      e.preventDefault();
      setConvite(true);
      return;
    }
    if (mandaCurriculo && whatsapp) {
      e.preventDefault();
      void comOCurriculo(whatsapp);
      return;
    }
    ir();
  }

  /**
   * A mensagem com o link do currículo: a aba abre na hora do toque (o navegador do celular barra a que abre depois de
   * esperar) e vai para o WhatsApp quando o link fica pronto. Sem o link, vai a mensagem de sempre.
   */
  async function comOCurriculo(w: { link: string; funcao: string }) {
    const aba = window.open("", "_blank");
    setPreparando(true);
    setErroCurriculo(null);
    const r = await linkDoCurriculoParaAVaga(anuncioId, w.funcao).catch(() => null);
    setPreparando(false);
    let destinoFinal = w.link;
    if (r?.ok) {
      const texto = `Oi! Vi a vaga de ${w.funcao} no Publike e quero me candidatar. Meu currículo: ${r.link}`;
      destinoFinal = `${w.link.split("?")[0]}?text=${encodeURIComponent(texto)}`;
    } else {
      setErroCurriculo(
        `${r?.erro ?? "Não deu para preparar o link do currículo agora."} Abrimos o WhatsApp com a mensagem sem ele.`,
      );
    }
    if (aba) aba.location.href = destinoFinal;
    else window.open(destinoFinal, "_self");
    ir();
  }

  /** Sem conta, na vaga vista: entrar e voltar para a mesma vaga, com o "Mandar o meu currículo junto" já marcado. */
  function entrarParaMandar() {
    const proximo = `/anuncio/${anuncioId}`;
    const abriu = pedirEntrar({
      proximo,
      titulo: "Entre para mandar o seu currículo",
      texto: "Depois de entrar, você volta para esta vaga. É só tocar em “Chamar a empresa no WhatsApp”: o currículo vai junto.",
    });
    if (!abriu) router.push(`/entrar?next=${encodeURIComponent(proximo)}`);
  }

  function entrar() {
    const proximo = `/anuncio/${anuncioId}?avisar_area=1`;
    const abriu = pedirEntrar({
      proximo,
      titulo: "Entre para receber vagas assim",
      texto: `Avisamos no site e por e-mail quando abrir uma vaga nova de ${area}. Depois de entrar, você volta para esta vaga.`,
    });
    if (!abriu) router.push(`/entrar?next=${encodeURIComponent(proximo)}`);
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
      <div>
        <p className="font-display text-h3">Quer se candidatar?</p>
        <p className="mt-2 text-body">
          {whatsapp
            ? `A candidatura é pelo WhatsApp que ${whatsapp.de} divulgou. Toque no botão: a mensagem já vai pronta.`
            : `A candidatura desta vaga é feita ${onde}. Toque no botão para abrir a página dela lá.`}
        </p>
      </div>

      {convite ? (
        <div role="group" aria-label="Antes de ir" className="flex flex-col gap-3 rounded-md border-2 border-terra bg-terra-soft p-4">
          <p className="flex items-start gap-2.5 text-body">
            <BellPlus aria-hidden className="mt-0.5 size-5 shrink-0 text-terra-text" />
            <span>
              <strong className="font-semibold">Antes de ir: quer receber vagas assim?</strong> Entre e ligamos o aviso
              das vagas novas de {area}. Grátis, por e-mail e no sino do Publike.
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" onClick={entrar} className={classesBotao("primario")}>
              Entrar e ligar o aviso
            </button>
            <a
              href={destino}
              target="_blank"
              rel="noopener noreferrer nofollow"
              onClick={() => {
                adiarConvite();
                ir();
              }}
              className="inline-flex min-h-11 items-center gap-1.5 text-label text-ink underline underline-offset-2 hover:text-terra-text"
            >
              {whatsapp ? "Agora não, ir para o WhatsApp" : "Agora não, ir para o site"}
              <Icone aria-hidden className="size-4" />
              <span className="sr-only">(abre em outra aba)</span>
            </a>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <a
            href={destino}
            target="_blank"
            rel="noopener noreferrer nofollow"
            onClick={aoTocar}
            aria-disabled={preparando || undefined}
            data-acao-principal
            className={classesBotao("primario", "md", "w-full")}
          >
            {preparando
              ? "Preparando o currículo…"
              : whatsapp
                ? "Chamar a empresa no WhatsApp"
                : "Candidatar no site da empresa"}
            <Icone aria-hidden />
            <span className="sr-only">(abre em outra aba)</span>
          </a>
          {whatsapp && logado && temCurriculo && (
            <label htmlFor={idCurriculo} className="flex cursor-pointer items-start gap-2.5 text-body-sm">
              <input
                id={idCurriculo}
                type="checkbox"
                checked={comCurriculo}
                onChange={(e) => setComCurriculo(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-terra"
              />
              <span>
                <strong className="font-semibold">Mandar o meu currículo junto.</strong>{" "}
                <span className="text-ink-muted">
                  Vai um link na mensagem: a empresa abre o seu currículo do Publike, e você fica sabendo quando ela
                  abrir.
                </span>
              </span>
            </label>
          )}
          {whatsapp && !logado && (
            <div className="flex flex-col gap-2 rounded-md border border-line bg-surface-100 p-3">
              <p className="text-body-sm">
                <strong className="font-semibold">Quer mandar o seu currículo junto?</strong> A empresa vê o seu
                currículo na hora. Não tem currículo? Fazemos com você, grátis.
              </p>
              <button type="button" onClick={entrarParaMandar} className={classesBotao("secundario", "md", "w-full")}>
                <FileText aria-hidden />
                Mandar com o meu currículo
              </button>
            </div>
          )}
          {whatsapp && logado && temCurriculo === false && (
            <p className="flex items-start gap-2 text-body-sm text-ink-muted">
              <FileText aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>
                Quer mandar o currículo junto?{" "}
                <Link
                  href={`/perfil/curriculo?next=${encodeURIComponent(`/anuncio/${anuncioId}`)}`}
                  className="font-semibold text-ink underline underline-offset-2"
                >
                  Faça o seu grátis
                </Link>{" "}
                e volte para esta vaga.
              </span>
            </p>
          )}
          {erroCurriculo && (
            <p role="alert" className="text-body-sm text-danger">
              {erroCurriculo}
            </p>
          )}
        </div>
      )}

      {/* o post que dá os dois (migração 20280207120000): o site da empresa também, num botão à vista */}
      {whatsapp?.site && (
        <div className="flex flex-col gap-1.5">
          <p className="text-body-sm text-ink-muted">A empresa também recebe candidaturas no site dela:</p>
          <a
            href={linkComOrigem(whatsapp.site)}
            target="_blank"
            rel="noopener noreferrer"
            className={classesBotao("secundario", "md", "w-full")}
          >
            Candidatar no site da empresa
            <ExternalLink aria-hidden />
          </a>
        </div>
      )}

      {porEmail && (
        <div className="flex flex-col gap-1.5">
          <p className="text-body-sm text-ink-muted">A empresa também recebe o currículo por e-mail:</p>
          <BotaoDoEmail {...porEmail} />
        </div>
      )}

      {foi ? (
        <p role="status" className="flex items-start gap-2 text-body-sm">
          <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-cerrado-text" />
          <span>
            {whatsapp
              ? mandaCurriculo && !erroCurriculo
                ? "Abrimos o WhatsApp da empresa, com a mensagem pronta e o link do seu currículo."
                : "Abrimos o WhatsApp da empresa, com a mensagem pronta."
              : "Abrimos a página da vaga em outra aba."}
            {logado && " Ela fica em Minhas curtidas, em “Fui para o site”, para você voltar quando quiser."}
          </span>
        </p>
      ) : idaEm ? (
        <p className="flex items-start gap-2 text-body-sm text-ink-muted">
          <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            {whatsapp ? "Você chamou a empresa desta vaga" : "Você abriu o site desta vaga"} em {dataCurta(idaEm)}.
          </span>
        </p>
      ) : (
        <p className="text-body-sm text-ink-muted">
          {whatsapp
            ? "O Publike achou esta vaga no Instagram e não conferiu a empresa: confirme os detalhes com ela antes de ir."
            : "Você sai do Publike, e a resposta vem da empresa, pelo site dela."}
        </p>
      )}
      <NuncaPague />
    </div>
  );
}
