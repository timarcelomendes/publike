"use client";

import { Check, Copy, Mail, MessageCircle } from "lucide-react";
import Link from "@/components/link";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { candidaturaNoSite, mensagemAcharEmpresa } from "@/lib/achar-empresa-mensagem";
import { mandarEmailAcharEmpresa, marcarChamadaAcharEmpresa } from "@/lib/acoes/admin-achar-empresa";
import { ONDE_VIU } from "@/lib/email-empresas";
import { whatsappDaReceita } from "@/lib/whatsapp-oficial";
import { classesBotao } from "../ui/botao";
import { Campo, classesEntrada } from "../ui/campo";
import { numeroDoWaMe } from "@/lib/formato";

// Admin › Achar a empresa: a vaga que a equipe viu e onde a viu valem na hora (16/12/2026; Marcelo: "o botao de
// enviar email nao fica habilitado em nenhuma situacao"), na mensagem do WhatsApp, no e-mail e no "Ver as unidades",
// sem buscar de novo. Os campos continuam no formulário da busca, que leva os dois no endereço.

type Vaga = { vaga: string; onde: string };
const Contexto = createContext<{ atual: Vaga; mudar: (v: Partial<Vaga>) => void; site: string } | null>(null);

function useVaga() {
  const c = useContext(Contexto);
  if (!c) throw new Error("Os campos e os botões do Achar a empresa ficam dentro de VagaDaBusca.");
  return c;
}

/** A vaga e onde ela foi vista, do endereço da busca e do que a equipe escreve depois. */
export function VagaDaBusca({ inicial, site, children }: { inicial: Vaga; site: string; children: ReactNode }) {
  const [atual, setAtual] = useState(inicial);
  return (
    <Contexto.Provider value={{ atual, mudar: (v) => setAtual((a) => ({ ...a, ...v })), site }}>
      {children}
    </Contexto.Provider>
  );
}

/** Os campos da vaga no formulário da busca (os nomes "vaga" e "onde" vão no endereço). */
export function CamposDaVaga() {
  const { atual, mudar } = useVaga();
  return (
    <>
      <Campo
        rotulo="Vaga que você viu"
        nome="vaga"
        opcional
        ajuda="Só entra na mensagem e no e-mail: não filtra a busca."
      >
        <input
          id="vaga"
          name="vaga"
          value={atual.vaga}
          maxLength={80}
          onChange={(e) => mudar({ vaga: e.target.value })}
          placeholder="Como operador de caixa"
          className={classesEntrada}
        />
      </Campo>
      <Campo rotulo="Onde viu" nome="onde" opcional>
        <select
          id="onde"
          name="onde"
          value={atual.onde}
          onChange={(e) => mudar({ onde: e.target.value })}
          className={classesEntrada}
        >
          <option value="">Não dizer</option>
          {ONDE_VIU.map((o) => (
            <option key={o} value={o}>
              {o.charAt(0).toUpperCase() + o.slice(1)}
            </option>
          ))}
        </select>
      </Campo>
    </>
  );
}

/** A mensagem do WhatsApp como ela sai agora, com a vaga e onde ela foi vista. */
export function MensagemDaBusca() {
  const { atual, site } = useVaga();
  return (
    <details className="rounded-lg border border-line bg-surface-100 p-4">
      <summary className="cursor-pointer text-body-sm font-semibold underline-offset-2 hover:underline">
        Ver a mensagem do WhatsApp
      </summary>
      <p className="mt-2 rounded-md border border-line bg-surface-200 p-3 text-body-sm whitespace-pre-wrap">
        {mensagemAcharEmpresa(atual, site)}
      </p>
      <p className="mt-2 text-body-sm text-ink-muted">
        {candidaturaNoSite(atual.onde)
          ? "Com a candidatura no site da empresa, a mensagem pede o “sim” para publicar com o link dela: depois, puxe a vaga em Admin › Usuários › Publicar vaga."
          : "A mensagem leva o link que abre a conversa com o WhatsApp do Publike: a empresa manda a vaga e o robô prepara tudo."}{" "}
        O e-mail sai com a vaga, quando você escreve; sem ela, vai o e-mail de sempre (“Podemos publicar as vagas…”).
      </p>
    </details>
  );
}

/** As unidades da mesma raiz de CNPJ, levando a vaga e onde ela foi vista. */
export function LinkDasUnidades({ raiz, unidades, cidade }: { raiz: string; unidades: number; cidade: string }) {
  const { atual } = useVaga();
  const busca = Object.entries({ q: raiz, cidade, vaga: atual.vaga.trim(), onde: atual.onde }).filter(([, v]) => v);
  return (
    <Link href={`/admin/achar-empresa?${new URLSearchParams(busca)}`} className="underline underline-offset-2">
      Ver as {unidades.toLocaleString("pt-BR")} unidades{cidade ? ` em ${cidade}` : ""}
    </Link>
  );
}

/**
 * Admin › Achar a empresa: abre o WhatsApp de quem chama com a mensagem pronta e guarda a hora
 * (`marcarChamadaAcharEmpresa`), copia a mensagem e põe o e-mail na fila do E-mail às empresas: com a vaga, o de quem
 * anunciou vaga; sem ela, o de sempre.
 */
export function AcoesDaEmpresaAchada({
  cnpj,
  nome,
  telefone,
  email,
  chamada: chamadaAntes,
}: {
  cnpj: string;
  nome: string;
  telefone: string | null;
  /** o e-mail que pode ir para a fila (null: sem e-mail que sirva) */
  email: string | null;
  chamada: boolean;
}) {
  const { atual, site } = useVaga();
  const [chamada, setChamada] = useState(false);
  const [copiada, setCopiada] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const zap = whatsappDaReceita(telefone);
  const mensagem = mensagemAcharEmpresa(atual, site);

  async function marcar() {
    const r = await chamarAcao(() => marcarChamadaAcharEmpresa(cnpj, atual.vaga));
    if (r.ok) setChamada(true);
    else setResposta({ ok: false, texto: r.erro });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        {zap && (
          <a
            href={`https://wa.me/${numeroDoWaMe(zap.numero)}?text=${encodeURIComponent(mensagem)}`}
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
            disabled={pendente}
            className={classesBotao("secundario", "sm")}
            onClick={() =>
              iniciar(async () => {
                const r = await chamarAcao(() =>
                  mandarEmailAcharEmpresa({ nome, email, vaga: atual.vaga, onde: atual.onde }),
                );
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
