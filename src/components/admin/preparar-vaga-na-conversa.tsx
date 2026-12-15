"use client";

import { BriefcaseBusiness, Send } from "lucide-react";
import { useState, useTransition } from "react";
import {
  lerVagasDaEquipe,
  mandarVagasDaEquipeNaConversa,
  type VagasDaEquipe,
} from "@/lib/acoes/admin-vaga-na-conversa";
import { classesBotao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";
import { TextoDoWhatsapp } from "./conversa-whatsapp-visual";

// Admin › WhatsApp › Conversas › Preparar vaga (15/12/2026): a equipe cola o texto das vagas, confere o que a pessoa
// vai receber (a mensagem com os botões e o resumo de cada vaga) e manda. Ela publica com um toque, pelo automático.

const EXEMPLO =
  "Ex.: Técnico(a) em análises clínicas (44h). Seg a sex, 7h às 17h, e sáb, 7h às 11h. Setor Aeroporto, Goiânia. Salário a combinar. Vale-transporte e vale-alimentação. Pede curso técnico e experiência em coleta.";

export function PrepararVagaNaConversa({
  conversa,
  aberta,
  depois,
}: {
  conversa: string;
  /** a janela de 24 horas está aberta (sem ela, a Meta só deixa mandar modelo) */
  aberta: boolean;
  /** depois de mandar (a conversa se atualiza) */
  depois?: () => void | Promise<void>;
}) {
  const [texto, setTexto] = useState("");
  const [lidas, setLidas] = useState<VagasDaEquipe | null>(null);
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendente, iniciar] = useTransition();

  const ler = () =>
    iniciar(async () => {
      setResposta(null);
      setLidas(null);
      const r = await lerVagasDaEquipe(texto);
      if (!r.ok) return setResposta({ ok: false, texto: r.erro });
      setLidas(r.lidas);
    });
  const mandar = () =>
    iniciar(async () => {
      if (!lidas) return;
      setResposta(null);
      const r = await mandarVagasDaEquipeNaConversa(conversa, lidas.vagas, lidas.empresa);
      if (!r.ok) return setResposta({ ok: false, texto: r.erro });
      setResposta({ ok: true, texto: r.mensagem ?? "Mandada." });
      setLidas(null);
      setTexto("");
      await depois?.();
    });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body-sm text-ink-muted">
        Cole o texto das vagas (o cargo, o horário, o bairro e a cidade, o salário e o que a vaga pede). Uma vaga por
        parágrafo quando muda o lugar, o salário ou a jornada. Você confere antes, e a pessoa recebe com o botão de
        publicar.
      </p>
      <textarea
        rows={6}
        maxLength={6000}
        value={texto}
        onChange={(ev) => {
          setTexto(ev.target.value);
          setLidas(null);
        }}
        placeholder={EXEMPLO}
        aria-label="Texto das vagas"
        className={classesEntrada}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pendente || texto.trim().length < 20}
          onClick={ler}
          className={classesBotao("secundario", "sm")}
        >
          <BriefcaseBusiness aria-hidden />
          {pendente && !lidas ? "Lendo…" : lidas ? "Ler de novo" : "Ler as vagas"}
        </button>
      </div>

      {lidas && (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-surface-100 p-3">
          <p className="text-label">A pessoa vai receber</p>
          <div className="flex max-w-[92%] flex-col gap-1 self-end rounded-lg rounded-tr-sm bg-tom-servico px-3 py-2 text-body-sm shadow-card">
            <TextoDoWhatsapp texto={lidas.mensagem.texto} />
            {lidas.mensagem.botoes.length > 0 && (
              <span className="mt-1 flex flex-col gap-1 border-t border-line pt-1.5">
                {lidas.mensagem.botoes.map((b) => (
                  <span key={b} className="text-center text-label text-cerrado-text">
                    {b}
                  </span>
                ))}
              </span>
            )}
          </div>
          {lidas.vagas.length > 1 && (
            <div className="flex flex-col gap-2">
              <p className="text-label">Cada vaga, como vai para o site</p>
              <ol className="flex flex-col gap-2">
                {lidas.resumos.map((r, i) => (
                  <li key={i} className="rounded-md border border-line bg-surface-200 px-3 py-2 text-body-sm">
                    <TextoDoWhatsapp texto={r} />
                  </li>
                ))}
              </ol>
            </div>
          )}
          {lidas.avisos.length > 0 && (
            <ul className="flex flex-col gap-1 text-body-sm text-ink">
              {lidas.avisos.map((a) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pendente || !aberta}
              onClick={mandar}
              className={classesBotao("primario", "sm")}
            >
              <Send aria-hidden />
              {pendente
                ? "Mandando…"
                : lidas.vagas.length > 1
                  ? `Mandar as ${lidas.vagas.length} vagas`
                  : "Mandar a vaga"}
            </button>
            {!aberta && (
              <span className="text-caption text-ink">
                Passaram 24 horas desde a última mensagem da pessoa: dá para mandar quando ela escrever de novo.
              </span>
            )}
          </div>
        </div>
      )}
      {resposta && (
        <p
          role={resposta.ok ? "status" : "alert"}
          className={`text-body-sm ${resposta.ok ? "text-cerrado-text" : "text-danger"}`}
        >
          {resposta.texto}
        </p>
      )}
    </div>
  );
}
