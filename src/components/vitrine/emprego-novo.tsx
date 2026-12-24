"use client";

import { Briefcase, CheckCircle2, PartyPopper } from "lucide-react";
import Link from "@/components/link";
import { useState, useTransition } from "react";
import { Botao, BotaoLink } from "@/components/ui/botao";
import { chamarAcao } from "@/lib/acao-segura";
import { empregoNoCurriculo } from "@/lib/acoes/vitrine";
import { formatarMesAno } from "@/lib/formato";
import type { EmpregoNovo as Emprego } from "@/lib/servidor/vitrine";

/**
 * O trabalho novo no currículo, com um toque, e o "aberto a propostas" (ligado de saída: quem acabou de começar escolhe
 * se quer ouvir propostas melhores). Sem currículo, o caminho é fazer o currículo.
 */
export function EmpregoNovo({ emprego, temCurriculo, aberto }: { emprego: Emprego; temCurriculo: boolean; aberto: boolean }) {
  const [querAberto, setQuerAberto] = useState(aberto || !emprego.no_curriculo);
  const [feito, setFeito] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const empresa = emprego.empresa ?? "Empresa (confidencial)";
  const desde = emprego.desde ? formatarMesAno(emprego.desde) : null;

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const r = await chamarAcao(() => empregoNoCurriculo(emprego.anuncio_id, querAberto));
      if (!r.ok) return setErro("erro" in r && r.erro ? r.erro : "Não foi possível agora. Tente de novo.");
      setFeito("mensagem" in r && r.mensagem ? r.mensagem : "Pronto.");
    });
  }

  if (feito) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card">
        <p className="flex items-center gap-2 font-display text-h3">
          <CheckCircle2 aria-hidden className="size-6 text-cerrado-text" />
          Currículo em dia
        </p>
        <p role="status" className="text-body">
          {feito}
        </p>
        <div className="flex flex-wrap gap-2">
          <BotaoLink href="/perfil/curriculo" variante="secundario">
            Ver o currículo
          </BotaoLink>
          <BotaoLink href="/painel/conexoes" variante="fantasma">
            Ir para Conexões
          </BotaoLink>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 overflow-hidden rounded-lg border border-line bg-surface-200 shadow-card">
      <div className="flex flex-col gap-2 bg-hero px-5 py-5 text-on-hero">
        <PartyPopper aria-hidden className="size-7 text-ipe" />
        <h1 className="font-display text-h2">Parabéns pelo trabalho novo!</h1>
        <p className="text-body text-on-hero-muted">
          Deixe o currículo em dia: quem trabalha e mantém o currículo atualizado recebe as melhores propostas.
        </p>
      </div>

      <div className="flex flex-col gap-4 px-5 pb-5">
        <div className="flex items-start gap-3 rounded-md border border-line bg-surface-100 p-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-terra-soft">
            <Briefcase aria-hidden className="size-5 text-terra-text" />
          </span>
          <div className="min-w-0">
            <p className="text-label">{emprego.cargo}</p>
            <p className="text-body-sm text-ink-muted">
              {empresa}
              {desde ? ` · desde ${desde}` : ""} · trabalho atual
            </p>
            {emprego.no_curriculo && <p className="mt-1 text-body-sm text-cerrado-text">Já está no seu currículo.</p>}
          </div>
        </div>

        {temCurriculo ? (
          <>
            <label className="flex cursor-pointer items-start gap-3 rounded-md border border-line p-3.5 has-[:checked]:border-ipe has-[:checked]:bg-ipe/10">
              <input
                type="checkbox"
                checked={querAberto}
                onChange={(e) => setQuerAberto(e.target.checked)}
                className="mt-1 size-5 shrink-0 accent-[var(--color-ipe)]"
              />
              <span className="min-w-0">
                <span className="block text-label">Ficar aberto a propostas melhores</span>
                <span className="block text-body-sm text-ink-muted">
                  O seu currículo continua na aba Talentos com o selo “Trabalhando · aberto a propostas”. {empresa} não
                  vê o selo. Dá para desligar quando quiser, em Conexões.
                </span>
              </span>
            </label>
            <Botao variante="primario" onClick={salvar} disabled={enviando} className="min-h-12 w-full">
              {enviando ? "Salvando…" : emprego.no_curriculo ? "Salvar" : "Pôr no currículo"}
            </Botao>
          </>
        ) : (
          <>
            <p className="text-body">
              Você ainda não tem currículo no Publike. Faça o seu (leva uns 3 minutos) e volte aqui para pôr o trabalho
              novo com um toque.
            </p>
            <BotaoLink
              href={`/perfil/curriculo?next=${encodeURIComponent("/perfil/trabalho-novo")}`}
              variante="primario"
              className="min-h-12 w-full"
            >
              Fazer meu currículo
            </BotaoLink>
          </>
        )}
        {erro && (
          <p role="alert" className="text-body-sm text-danger">
            {erro}
          </p>
        )}
        <Link href="/painel/conexoes" className="text-center text-body-sm text-ink-muted underline underline-offset-2">
          Agora não
        </Link>
      </div>
    </div>
  );
}
