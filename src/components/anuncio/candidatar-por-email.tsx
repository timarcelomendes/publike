"use client";

import { Check, Copy, FileText, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import Link from "@/components/link";
import { linkDoCurriculoParaAVaga, registrarIdaAoSite } from "@/lib/acoes/candidatura";
import { emailDaVagaVista } from "@/lib/candidatura";
import { pedirEntrar } from "../folha-de-entrar";
import { classesBotao } from "../ui/botao";
import { NuncaPague } from "./nunca-pague";

// O post que pede o currículo por e-mail (24/12/2026; migração 20280213120000): o botão abre o e-mail da pessoa já
// escrito, com o assunto que o post pede e o link do currículo do Publike (o link do e-mail não leva anexo). O endereço
// fica à vista, com "Copiar", para quem não tem o aplicativo de e-mail no aparelho.

export type VagaPorEmail = {
  anuncioId: string;
  funcao: string;
  /** a página da vaga, que vai na mensagem */
  url: string;
  email: string;
  assunto: string | null;
  logado: boolean;
  /** quem procura trabalho: se tem currículo no Publike (null: não procura, ou está sem conta) */
  temCurriculo: boolean | null;
};

/** Só o e-mail: o quadro inteiro, no lugar do botão do WhatsApp ou do site. */
export function QuadroPorEmail({ de, idaEm, ...v }: VagaPorEmail & { de: string; idaEm: string | null }) {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
      <div>
        <p className="font-display text-h3">Quer se candidatar?</p>
        <p className="mt-2 text-body">
          O currículo vai por e-mail, no endereço que {de} divulgou. Toque no botão: a mensagem já vai pronta.
        </p>
      </div>
      <BotaoDoEmail {...v} principal />
      <p className="text-body-sm text-ink-muted">
        {idaEm
          ? `Você abriu o e-mail desta vaga em ${new Date(idaEm).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "2-digit",
              timeZone: "America/Sao_Paulo",
            })}.`
          : "O Publike achou esta vaga no Instagram e não conferiu a empresa: confirme os detalhes com ela antes de ir."}
      </p>
      <NuncaPague />
    </div>
  );
}

export function BotaoDoEmail({
  anuncioId,
  funcao,
  url,
  email,
  assunto,
  logado,
  temCurriculo,
  principal = false,
}: VagaPorEmail & { principal?: boolean }) {
  const router = useRouter();
  const [comCurriculo, setComCurriculo] = useState(true);
  const [preparando, setPreparando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [foi, setFoi] = useState(false);
  const [copiado, setCopiado] = useState<"email" | "assunto" | null>(null);
  const idCurriculo = useId();
  const assuntoFinal = assunto || `Vaga de ${funcao}`;
  const manda = Boolean(logado && temCurriculo && comCurriculo);

  async function abrir() {
    setAviso(null);
    let curriculo: string | null = null;
    if (manda) {
      setPreparando(true);
      const r = await linkDoCurriculoParaAVaga(anuncioId, funcao).catch(() => null);
      setPreparando(false);
      if (r?.ok) curriculo = r.link;
      else
        setAviso(
          `${r?.erro ?? "Não deu para preparar o link do currículo agora."} Anexe o seu currículo no e-mail.`,
        );
    }
    void registrarIdaAoSite(anuncioId);
    setFoi(true);
    window.location.href = emailDaVagaVista({ email, assunto: assuntoFinal, funcao, url, curriculo });
  }

  async function copiar(o: "email" | "assunto", valor: string) {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(o);
      if (o === "email") void registrarIdaAoSite(anuncioId);
    } catch {
      setAviso("Não deu para copiar. Segure o dedo no texto para copiar.");
    }
  }

  function entrarParaMandar() {
    const proximo = `/anuncio/${anuncioId}`;
    const abriu = pedirEntrar({
      proximo,
      titulo: "Entre para mandar o seu currículo",
      texto: "Depois de entrar, você volta para esta vaga. É só tocar em “Mandar currículo por e-mail”: o link dele vai junto.",
    });
    if (!abriu) router.push(`/entrar?next=${encodeURIComponent(proximo)}`);
  }

  const linha = (o: "email" | "assunto", rotulo: string, valor: string) => (
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0 text-body-sm">
        <span className="block text-ink-muted">{rotulo}</span>
        <span className="font-semibold break-all select-all">{valor}</span>
      </p>
      <button
        type="button"
        onClick={() => copiar(o, valor)}
        aria-label={`Copiar ${o === "email" ? "o e-mail" : "o assunto"}`}
        className={classesBotao("fantasma", "sm", "shrink-0")}
      >
        {copiado === o ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copiado === o ? "Copiado" : "Copiar"}
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={abrir}
        disabled={preparando}
        data-acao-principal={principal || undefined}
        className={classesBotao(principal ? "primario" : "secundario", "md", "w-full")}
      >
        {preparando ? "Preparando o currículo…" : "Mandar currículo por e-mail"}
        <Mail aria-hidden />
      </button>
      <div className="flex flex-col gap-2 rounded-md border border-line bg-surface-100 p-3">
        {linha("email", "E-mail da empresa", email)}
        {linha("assunto", assunto ? "Assunto que a empresa pede" : "Assunto", assuntoFinal)}
      </div>
      {logado && temCurriculo && (
        <label htmlFor={idCurriculo} className="flex cursor-pointer items-start gap-2.5 text-body-sm">
          <input
            id={idCurriculo}
            type="checkbox"
            checked={comCurriculo}
            onChange={(e) => setComCurriculo(e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-terra"
          />
          <span>
            <strong className="font-semibold">Pôr o link do meu currículo.</strong>{" "}
            <span className="text-ink-muted">
              A empresa abre e baixa o seu currículo do Publike, e você fica sabendo quando ela abrir.
            </span>
          </span>
        </label>
      )}
      {/* com o WhatsApp ou o site, o quadro de cima já faz estes convites */}
      {principal && !logado && (
        <button type="button" onClick={entrarParaMandar} className={classesBotao("secundario", "md", "w-full")}>
          <FileText aria-hidden />
          Mandar com o meu currículo
        </button>
      )}
      {principal && logado && temCurriculo === false && (
        <p className="text-body-sm text-ink-muted">
          Não tem currículo?{" "}
          <Link
            href={`/perfil/curriculo?next=${encodeURIComponent(`/anuncio/${anuncioId}`)}`}
            className="font-semibold text-ink underline underline-offset-2"
          >
            Faça o seu grátis
          </Link>{" "}
          e volte para esta vaga.
        </p>
      )}
      {aviso && (
        <p role="alert" className="text-body-sm text-danger">
          {aviso}
        </p>
      )}
      {foi && !preparando && (
        <p role="status" className="flex items-start gap-2 text-body-sm">
          <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-cerrado-text" />
          <span>
            Confira a mensagem e toque em enviar. O e-mail não abriu? Copie o endereço e o assunto e mande pelo seu
            e-mail.
          </span>
        </p>
      )}
    </div>
  );
}
