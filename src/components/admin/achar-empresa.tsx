"use client";

import { Check, Copy, Mail, MessageCircle } from "lucide-react";
import { useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { mandarEmailAcharEmpresa, marcarChamadaAcharEmpresa } from "@/lib/acoes/admin-achar-empresa";
import { whatsappDaReceita } from "@/lib/whatsapp-oficial";
import { classesBotao } from "../ui/botao";

/**
 * Admin › Achar a empresa: abre o WhatsApp de quem chama com a mensagem pronta e guarda a hora
 * (`marcarChamadaAcharEmpresa`), copia a mensagem e põe o e-mail na fila de "Quem anunciou vaga".
 */
export function AcoesDaEmpresaAchada({
  cnpj,
  nome,
  telefone,
  mensagem,
  vaga,
  onde,
  email,
  chamada: chamadaAntes,
}: {
  cnpj: string;
  nome: string;
  telefone: string | null;
  mensagem: string;
  vaga: string;
  onde: string;
  /** o e-mail que pode ir para a fila (null: sem e-mail que sirva) */
  email: string | null;
  chamada: boolean;
}) {
  const [chamada, setChamada] = useState(false);
  const [copiada, setCopiada] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const zap = whatsappDaReceita(telefone);

  async function marcar() {
    const r = await chamarAcao(() => marcarChamadaAcharEmpresa(cnpj, vaga));
    if (r.ok) setChamada(true);
    else setResposta({ ok: false, texto: r.erro });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        {zap && (
          <a
            href={`https://wa.me/${zap.numero}?text=${encodeURIComponent(mensagem)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void marcar()}
            className={classesBotao(zap.celular && !chamadaAntes ? "primario" : "secundario", "sm")}
          >
            <MessageCircle aria-hidden />
            {chamadaAntes ? "Chamar de novo" : zap.celular ? "Chamar no WhatsApp" : "Tentar no WhatsApp"}
          </a>
        )}
        {email && (
          <button
            type="button"
            disabled={pendente || !vaga.trim()}
            className={classesBotao("secundario", "sm")}
            onClick={() =>
              iniciar(async () => {
                const r = await chamarAcao(() => mandarEmailAcharEmpresa({ nome, email, vaga, onde }));
                setResposta(r.ok ? { ok: true, texto: r.mensagem } : { ok: false, texto: r.erro });
              })
            }
          >
            <Mail aria-hidden />
            {pendente ? "Pondo na fila…" : "Mandar o e-mail"}
          </button>
        )}
        <button
          type="button"
          className={classesBotao("fantasma", "sm")}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(mensagem);
              setCopiada(true);
              void marcar();
            } catch {
              setCopiada(false);
            }
          }}
        >
          <Copy aria-hidden />
          {copiada ? "Copiada" : "Copiar a mensagem"}
        </button>
      </div>
      {email && !vaga.trim() && (
        <p className="text-body-sm text-ink-muted">
          Para mandar o e-mail, escreva a vaga no alto: o e-mail cita a vaga.
        </p>
      )}
      {chamada && (
        <p role="status" className="flex items-center gap-1.5 text-body-sm text-cerrado-text">
          <Check aria-hidden className="size-4" />
          Guardado: chamada agora.
        </p>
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
