"use client";

import { Clock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { diaDaAbertura, funcaoDoDesafio } from "@/lib/desafio";
import { BotaoLink } from "../ui/botao";

// A espera pelo próximo desafio (07/12/2026, Marcelo: "quero que as pessoas saibam que vai estar disponível às 12 [...]
// ao entrar ele é convidado a esperar"): o dia e a hora certos, quanto falta e as áreas. No servidor sai a data por
// extenso; no navegador, o "hoje" e a contagem. Na hora, a página se atualiza sozinha e mostra o desafio.

const PASSO = 15_000;
const acompanhar = (aviso: () => void) => {
  const t = setInterval(aviso, 5_000);
  return () => clearInterval(t);
};
// muda a cada 15 s (o mesmo valor entre um e outro, como o React pede)
const instante = () => Math.floor(Date.now() / PASSO);

function dataEmBrasilia(ms: number) {
  return new Date(ms).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

function quantoFalta(ms: number) {
  const min = Math.ceil(ms / 60_000);
  if (min <= 1) return "Falta menos de 1 minuto";
  const dias = Math.floor(min / 1440);
  const horas = Math.floor((min % 1440) / 60);
  const minutos = min % 60;
  if (dias > 0) return `Faltam ${dias} ${dias === 1 ? "dia" : "dias"}${horas ? ` e ${horas} h` : ""}`;
  if (horas > 0) return `Faltam ${horas} h${minutos ? ` ${minutos} min` : ""}`;
  return `Faltam ${minutos} min`;
}

export function EsperaDoDesafio({
  abreEm,
  areas,
  visitante,
  pessoa,
}: {
  abreEm: string;
  areas: string[];
  visitante: boolean;
  /** quem procura trabalho (o currículo e o aviso); quem contrata só vê quando sai */
  pessoa: boolean;
}) {
  const router = useRouter();
  const agora = useSyncExternalStore(acompanhar, instante, () => null);
  const abre = new Date(abreEm).getTime();
  const falta = agora === null ? null : abre - agora * PASSO;

  // passou da hora: a página busca de novo e mostra o desafio no ar
  useEffect(() => {
    if (falta !== null && falta <= 0) router.refresh();
  }, [falta, router]);

  const quando =
    agora === null
      ? diaDaAbertura(abreEm)
      : dataEmBrasilia(abre) === dataEmBrasilia(agora * PASSO)
        ? "hoje"
        : dataEmBrasilia(abre) === dataEmBrasilia(agora * PASSO + 86_400_000)
          ? "amanhã"
          : diaDaAbertura(abreEm);

  return (
    <section aria-labelledby="proximo-desafio" className="flex flex-col gap-4 rounded-lg bg-surface-200 p-5 shadow-card sm:p-7">
      <div className="flex flex-col gap-1">
        <h2 id="proximo-desafio" className="flex items-center gap-2 font-display text-h2">
          <Clock aria-hidden className="size-6 shrink-0 text-terra-text" />
          {falta !== null && falta <= 0 ? "O desafio está saindo agora" : `O próximo desafio sai ${quando}, às 12h`}
        </h2>
        {falta !== null && falta > 0 && (
          <p className="font-display text-[30px] leading-tight font-extrabold text-terra-text tabular-nums sm:text-h1" aria-live="off">
            {quantoFalta(falta)}
          </p>
        )}
      </div>

      {areas.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-body-sm text-ink-muted">{areas.length > 1 ? "Uma situação para cada área:" : "A situação é da área:"}</p>
          <ul className="flex flex-wrap gap-2">
            {areas.map((a) => (
              <li key={a} className="rounded-pill bg-surface-300 px-3 py-1.5 text-body-sm">
                {funcaoDoDesafio(a).nome}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(pessoa || visitante) && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <p className="text-body">
            Enquanto isso, deixe o currículo pronto. Quem tem currículo recebe o aviso quando sair, e só quem tem currículo
            pode ganhar a dourada.
          </p>
          <BotaoLink href="/perfil/curriculo" variante="primario" className="self-start">
            {visitante ? "Fazer meu currículo" : "Ver meu currículo"}
          </BotaoLink>
        </div>
      )}
    </section>
  );
}
