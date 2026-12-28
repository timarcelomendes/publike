"use client";

import { Check, MessageCircle } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { tirarVagaVista } from "@/lib/acoes/vagas-vistas";
import { WHATSAPP_OFICIAL } from "@/lib/whatsapp-oficial";
import { classesBotao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";

// "Esta vaga é sua?" na vaga vista no Instagram (claude/plano-vagas-vistas-no-instagram.md; migração 20280130120000):
// a empresa assume pelo WhatsApp do Publike, do mesmo número que está na vaga, ou qualquer pessoa tira do ar na hora.
// Em 24/12/2026 um candidato leu "Assumir a vaga" como "quero esta vaga": o título e o botão dizem que é da empresa.
// A vaga com o link do site no lugar do WhatsApp (peloSite; migração 20280205130000): a equipe confere quem pede.

/** Por que tirar do ar: só "não quero aparecer" põe o WhatsApp da vaga em "não publicar" (migração 20280216120000). */
const MOTIVOS = [
  { id: "preenchida", nome: "A vaga já foi preenchida" },
  { id: "errada", nome: "Tem informação errada" },
  { id: "nao_quero", nome: "Não queremos as nossas vagas no Publike" },
  { id: "outro", nome: "Outro motivo" },
] as const;

export function EstaVagaESua({
  anuncioId,
  codigo,
  peloSite = false,
}: {
  anuncioId: string;
  codigo: string;
  peloSite?: boolean;
}) {
  const [tirando, setTirando] = useState(false);
  const [motivo, setMotivo] = useState<(typeof MOTIVOS)[number]["id"] | null>(null);
  const [conte, setConte] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [tirada, setTirada] = useState(false);
  const [enviando, iniciar] = useTransition();
  const idMotivo = useId();
  const assumir = `https://wa.me/${WHATSAPP_OFICIAL.numero}?text=${encodeURIComponent(
    `Sou da empresa e quero assumir a vaga ${codigo}`,
  )}`;

  function tirar() {
    const escolhido = MOTIVOS.find((m) => m.id === motivo);
    if (!escolhido) return setErro("Escolha o motivo.");
    setErro(null);
    iniciar(async () => {
      const texto = [escolhido.nome, conte.trim()].filter(Boolean).join(": ");
      const r = await tirarVagaVista(anuncioId, texto, escolhido.id === "nao_quero");
      if (r.ok) setTirada(true);
      else setErro(r.erro ?? "Não deu para tirar agora.");
    });
  }

  if (tirada) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-lg border border-line bg-surface-100 p-4 text-body-sm">
        <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-cerrado-text" />
        <span>
          {motivo !== "nao_quero"
            ? "Pronto: a vaga saiu do ar. Obrigado por avisar!"
            : peloSite
              ? "Pronto: a vaga saiu do ar, e a equipe do Publike viu o seu pedido."
              : "Pronto: a vaga saiu do ar, e as vagas deste WhatsApp não aparecem mais no Publike."}
        </span>
      </p>
    );
  }

  return (
    <section aria-label="Você é da empresa que anunciou?" className="flex flex-col gap-3 rounded-lg border border-line bg-surface-100 p-4">
      <p className="text-label">Você é da empresa que anunciou?</p>
      <p className="text-body-sm text-ink-muted">
        {peloSite
          ? "Qualquer pessoa da empresa pode pedir: mande a mensagem pronta para o WhatsApp do Publike, e a equipe " +
            "confere antes de passar a vaga para a conta de vocês. Grátis."
          : "Mande a mensagem pronta do mesmo WhatsApp que está na vaga: ela passa para a conta de vocês, com quem " +
            "chamou pelo Publike. De outro número da empresa, a equipe confere antes. Grátis."}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href={assumir} target="_blank" rel="noopener noreferrer" className={classesBotao("secundario")}>
          <MessageCircle aria-hidden />
          Sou da empresa
        </a>
        {!tirando && (
          <button
            type="button"
            onClick={() => setTirando(true)}
            className="inline-flex min-h-11 items-center text-label text-ink-muted underline underline-offset-2 hover:text-ink"
          >
            Tirar do ar
          </button>
        )}
      </div>
      {tirando && (
        <div className="flex flex-col gap-2">
          <fieldset className="flex flex-col">
            <legend className="mb-1 text-label">Por que tirar do ar?</legend>
            {MOTIVOS.map((m) => (
              <label key={m.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-body-sm">
                <input
                  type="radio"
                  name={idMotivo}
                  checked={motivo === m.id}
                  onChange={() => {
                    setErro(null);
                    setMotivo(m.id);
                  }}
                  className="size-5 shrink-0 accent-terra"
                />
                {m.nome}
              </label>
            ))}
          </fieldset>
          {(motivo === "errada" || motivo === "outro") && (
            <input
              value={conte}
              onChange={(e) => setConte(e.target.value)}
              maxLength={200}
              aria-label={motivo === "errada" ? "O que está errado?" : "Qual motivo?"}
              placeholder={motivo === "errada" ? "O que está errado?" : "Qual motivo?"}
              className={classesEntrada}
            />
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" onClick={tirar} disabled={enviando} className={classesBotao("primario")}>
              {enviando ? "Tirando…" : "Tirar do ar agora"}
            </button>
            <button
              type="button"
              onClick={() => setTirando(false)}
              className="inline-flex min-h-11 items-center text-label text-ink-muted hover:text-ink"
            >
              Cancelar
            </button>
          </div>
          {erro && (
            <p role="alert" className="text-body-sm text-danger">
              {erro}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
