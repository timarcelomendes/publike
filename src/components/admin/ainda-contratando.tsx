"use client";

import { Check, Copy, MessageCircle, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { avisarAindaContratando, marcarChamadaAindaContratando } from "@/lib/acoes/admin-ainda-contratando";
import { numeroDoWaMe, plural } from "@/lib/formato";
import { classesBotao } from "../ui/botao";

/**
 * Admin › Ainda contratando?: abre o WhatsApp de quem chama com a mensagem pronta e guarda a hora
 * (`marcarChamadaAindaContratando`). Sem WhatsApp na conta, dá para copiar e mandar por outro lugar.
 */
export function ChamarAindaContratando({
  contaId,
  whatsapp,
  mensagem,
  deNovo = false,
}: {
  contaId: string;
  whatsapp: string | null;
  mensagem: string;
  deNovo?: boolean;
}) {
  const [chamada, setChamada] = useState(false);
  const [copiada, setCopiada] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function marcar() {
    const r = await chamarAcao(() => marcarChamadaAindaContratando(contaId));
    if (r.ok) setChamada(true);
    else setErro(r.erro);
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        {whatsapp ? (
          <a
            href={`https://wa.me/${numeroDoWaMe(whatsapp)}?text=${encodeURIComponent(mensagem)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void marcar()}
            className={classesBotao(deNovo ? "secundario" : "primario", "sm")}
          >
            <MessageCircle aria-hidden />
            {deNovo ? "Chamar de novo" : "Chamar no WhatsApp"}
          </a>
        ) : (
          <p className="self-center text-body-sm text-ink-muted">
            Sem WhatsApp no cadastro: copie e mande por outro lugar.
          </p>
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
      {chamada && (
        <p role="status" className="flex items-center gap-1.5 text-body-sm text-cerrado-text">
          <Check aria-hidden className="size-4" />
          Guardado: chamada agora.
        </p>
      )}
      {erro && (
        <p role="alert" className="text-body-sm text-danger">
          {erro}
        </p>
      )}
    </div>
  );
}

/**
 * O "Mandar" do sino e do e-mail: pergunta antes, porque sai na hora para as `quantas` contas e não dá para desfazer.
 */
export function AvisarAindaContratando({ quantas }: { quantas: number }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [confirmar, setConfirmar] = useState(false);
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const contas = plural(quantas, "conta", "contas");
  return (
    <div className="flex flex-col items-start gap-2">
      {quantas > 0 && !confirmar && (
        <button
          type="button"
          className={classesBotao("primario", "sm")}
          onClick={() => {
            setResposta(null);
            setConfirmar(true);
          }}
        >
          <Send aria-hidden />
          Mandar para {contas}
        </button>
      )}
      {quantas > 0 && confirmar && (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-surface-100 p-4">
          <p className="text-body-sm">
            Mandar agora o aviso para {contas}, no sino e por e-mail? Cada conta recebe uma vez só.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pendente}
              className={classesBotao("primario", "sm")}
              onClick={() =>
                iniciar(async () => {
                  const r = await chamarAcao(() => avisarAindaContratando());
                  setResposta(r.ok ? { ok: true, texto: r.mensagem } : { ok: false, texto: r.erro });
                  setConfirmar(false);
                  if (r.ok) router.refresh();
                })
              }
            >
              {pendente ? "Mandando…" : "Sim, mandar"}
            </button>
            <button
              type="button"
              disabled={pendente}
              className={classesBotao("fantasma", "sm")}
              onClick={() => setConfirmar(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {quantas === 0 && !resposta && (
        <p className="text-body-sm text-ink-muted">Todas as contas da lista já receberam.</p>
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
