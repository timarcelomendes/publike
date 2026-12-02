"use client";

import { GraduationCap } from "lucide-react";
import { useActionState, useState } from "react";
import { protegerAcao } from "@/lib/acao-segura";
import { salvarMeuEstudo } from "@/lib/acoes/curriculo";
import type { Estudando } from "@/lib/estagio";
import type { EstadoForm } from "@/lib/tipos";
import { EstudandoAgora } from "../curriculo/estudando-agora";
import { Botao } from "../ui/botao";

// A vaga de estágio e o currículo de quem vê (02/12/2026; claude/plano-estagio-por-periodo.md): a pergunta, quando falta
// o período ou o currículo só mostra o estudo pela metade ("Superior incompleto"), e o aviso antes de se candidatar,
// quando a pessoa não combina (já se formou, estuda outra coisa ou está fora do período). Dá para seguir: o dado pode
// estar velho, e a empresa decide. O que ela responde vai só para o "Está estudando agora?" do currículo; salvo, a
// página da vaga volta com a nota e o aviso de agora (e o "Pronto" no alto).

const salvarProtegido = protegerAcao(salvarMeuEstudo);
const INICIAL: EstadoForm = { ok: false };

export function EstudoDoEstagio({
  anuncioId,
  aviso,
  inicial,
  escolaridade,
  curso,
  hoje,
  className = "",
}: {
  anuncioId: string;
  aviso: { modo: "pergunta" | "aviso"; titulo: string; texto: string; botao: string };
  inicial: Estudando | null;
  /** "Até onde você estudou" e o curso do currículo: o começo da resposta */
  escolaridade: string;
  curso: string;
  /** mês atual ("2026-12") */
  hoje: string;
  className?: string;
}) {
  const [estado, acao, enviando] = useActionState(salvarProtegido, INICIAL);
  // a pergunta já vem aberta; o aviso abre no botão
  const [aberto, setAberto] = useState(aviso.modo === "pergunta");

  return (
    <section
      aria-labelledby="estudo-do-estagio-titulo"
      className={`flex flex-col gap-3 rounded-lg border p-4 sm:p-5 ${
        aviso.modo === "aviso" ? "border-ipe bg-ipe/10" : "border-line bg-surface-200"
      } ${className}`}
    >
      <div className="flex gap-3">
        <GraduationCap aria-hidden className="mt-0.5 size-5 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="estudo-do-estagio-titulo" className="text-label">
            {aviso.titulo}
          </h2>
          <p className="text-body-sm">{aviso.texto}</p>
        </div>
      </div>
      {aberto ? (
        <form action={acao} className="flex flex-col gap-3">
          <input type="hidden" name="anuncio" value={anuncioId} />
          <EstudandoAgora
            inicial={inicial}
            escolaridade={escolaridade}
            curso={curso}
            hoje={hoje}
            erro={estado.erros?.estudando}
            compacto
          />
          {estado.erro && !estado.erros?.estudando && <p className="text-body-sm text-danger">{estado.erro}</p>}
          <div className="flex flex-wrap gap-2">
            <Botao type="submit" disabled={enviando}>
              {enviando ? "Salvando…" : "Salvar no currículo"}
            </Botao>
            {aviso.modo === "aviso" && (
              <Botao variante="fantasma" onClick={() => setAberto(false)}>
                Agora não
              </Botao>
            )}
          </div>
        </form>
      ) : (
        <div>
          <Botao tamanho="sm" onClick={() => setAberto(true)}>
            {aviso.botao}
          </Botao>
        </div>
      )}
    </section>
  );
}
