"use client";

import { Award, CheckCircle2, ExternalLink } from "lucide-react";
import Link from "@/components/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Botao, classesBotao } from "@/components/ui/botao";
import { chamarAcao } from "@/lib/acao-segura";
import { contarPaginaDeCursos, contarToqueNoCurso, porCursoNoCurriculo } from "@/lib/acoes/cursos";
import { detalhesDoCurso, type CursoGratis } from "@/lib/cursos-gratis";

/**
 * Um curso grátis (claude/plano-cursos-gratis.md): o site oficial em outra aba e o "Já fiz: pôr no currículo".
 * `noCurriculo`: o currículo já tem o curso (sem conta, null: o botão leva a entrar).
 */
export function CartaoCurso({ curso, noCurriculo }: { curso: CursoGratis; noCurriculo: boolean | null }) {
  const [feito, setFeito] = useState(noCurriculo === true);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string; ir?: string } | null>(null);
  const [enviando, iniciar] = useTransition();

  function porNoCurriculo() {
    setAviso(null);
    iniciar(async () => {
      const r = await chamarAcao(() => porCursoNoCurriculo(curso.chave));
      if (!r.ok) {
        setAviso({ erro: true, texto: r.erro, ir: "ir" in r && typeof r.ir === "string" ? r.ir : undefined });
        return;
      }
      setFeito(true);
      setAviso({ erro: false, texto: r.mensagem ?? "Pronto." });
    });
  }

  return (
    <li className="flex h-full flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card">
      <div className="flex flex-col gap-1">
        <span className="text-body-sm text-ink-muted">{curso.instituicao}</span>
        <h3 className="text-label">{curso.nome}</h3>
        <p className="text-body-sm">{curso.sobre}</p>
      </div>
      <p className="flex items-center gap-1.5 text-body-sm text-ink-muted">
        <Award aria-hidden className="size-4 shrink-0 text-cerrado-text" />
        {detalhesDoCurso(curso)} · grátis
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        <a
          href={curso.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void contarToqueNoCurso().catch(() => {})}
          className={classesBotao("primario", "sm")}
        >
          Fazer o curso
          <ExternalLink aria-hidden className="size-4" />
        </a>
        {feito ? (
          <span className="inline-flex items-center gap-1.5 px-2 text-body-sm text-cerrado-text">
            <CheckCircle2 aria-hidden className="size-4" />
            No seu currículo
          </span>
        ) : noCurriculo === null ? (
          <Link href="/entrar?next=/cursos" className={classesBotao("fantasma", "sm")}>
            Já fiz: pôr no currículo
          </Link>
        ) : (
          <Botao variante="fantasma" tamanho="sm" onClick={porNoCurriculo} disabled={enviando}>
            {enviando ? "Pondo…" : "Já fiz: pôr no currículo"}
          </Botao>
        )}
      </div>
      {aviso && (
        <p role={aviso.erro ? "alert" : "status"} className={`text-body-sm ${aviso.erro ? "text-danger" : ""}`}>
          {aviso.texto}
          {aviso.ir && (
            <>
              {" "}
              <Link href={aviso.ir} className="font-semibold underline underline-offset-2">
                Abrir
              </Link>
            </>
          )}
        </p>
      )}
    </li>
  );
}

/** Conta a página aberta, uma vez (só o número do dia). */
export function ContarPaginaDeCursos() {
  const contou = useRef(false);
  useEffect(() => {
    if (contou.current) return;
    contou.current = true;
    void contarPaginaDeCursos().catch(() => {});
  }, []);
  return null;
}
