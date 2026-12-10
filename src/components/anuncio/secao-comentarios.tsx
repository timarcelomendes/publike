import { MessageCircle } from "lucide-react";
import { lerComentarios } from "@/lib/comentarios";
import { MODO_DEMO } from "@/lib/config";
import { comentariosDasVagas } from "@/lib/servidor/linha";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { ComentariosDaVaga } from "./comentarios";
import { IndicarNaJanela } from "./indicar-por-email";

/** A seção dos comentários da vaga (lida no servidor). Sem a migração 20270318120000, não aparece. */
export async function SecaoComentarios({ anuncioId, agora }: { anuncioId: string; agora: number }) {
  if (MODO_DEMO) return null;
  const { data, error } = await (await criarClienteServidor()).rpc("comentarios_da_vaga", { p_anuncio: anuncioId });
  if (error) return null;
  const dados = lerComentarios(data);
  if (!dados) return null;
  return <ComentariosDaVaga anuncioId={anuncioId} dados={dados} agora={agora} />;
}

/**
 * "Comentários (3)" (leva à seção), depois da descrição. O "Indicar a um amigo" (a janela do e-mail) foi para o alto da
 * vaga, ao lado do Compartilhar (10/12/2026; Marcelo: "ninguém fica descendo até o final quando quer compartilhar").
 */
export async function AtalhosDaVaga({
  anuncioId,
  titulo,
  logado,
  className = "mt-3",
  comIndicar = true,
}: {
  anuncioId: string;
  titulo: string;
  logado: boolean;
  className?: string;
  /** false: o Indicar já está no alto da vaga */
  comIndicar?: boolean;
}) {
  if (MODO_DEMO) return null;
  const n = (await comentariosDasVagas([anuncioId]).catch(() => new Map())).get(anuncioId)?.total ?? 0;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <a
        href="#comentarios"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-line-strong bg-surface-200 px-3.5 text-label text-ink transition-colors hover:bg-surface-300"
      >
        <MessageCircle aria-hidden className="size-[18px] shrink-0" />
        {n === 0 ? "Comentar" : `${n} ${n === 1 ? "comentário" : "comentários"}`}
      </a>
      {comIndicar && <IndicarNaJanela anuncioId={anuncioId} titulo={titulo} logado={logado} jeito="botao" />}
    </div>
  );
}
