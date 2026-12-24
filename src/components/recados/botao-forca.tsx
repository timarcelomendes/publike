"use client";

import { BicepsFlexed } from "lucide-react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { darForca } from "@/lib/acoes/recados";
import { ACAO_DO_POST, ACAO_DO_POST_SOLTA } from "./acao-do-post";

/**
 * A Força de um recado (a reação: no Publike, "Curtir" é candidatar-se). Muda na hora e volta
 * atrás se o servidor recusar. No próprio recado, só o número. Sem conta, leva para entrar.
 * Discreta como as outras ações do post; quem deu Força vê o botão no amarelo dos posts.
 */
export function BotaoForca({
  recadoId,
  forcas: forcasIniciais,
  dei: deiInicial,
  proprio,
  logado,
}: {
  recadoId: string;
  forcas: number;
  dei: boolean;
  proprio: boolean;
  logado: boolean;
}) {
  const router = useRouter();
  const [forcas, setForcas] = useState(forcasIniciais);
  const [dei, setDei] = useState(deiInicial);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const rotulo = forcas === 1 ? "1 Força" : `${forcas} Força`;

  if (proprio) {
    return (
      <span className={`${ACAO_DO_POST} text-ink-muted`}>
        <BicepsFlexed aria-hidden className="size-4" />
        {forcas > 0 ? rotulo : "Sem Força ainda"}
      </span>
    );
  }
  const classe = `${ACAO_DO_POST} ${dei ? "bg-tom-recado text-ink hover:brightness-[0.97]" : ACAO_DO_POST_SOLTA}`;
  if (!logado) {
    return (
      <Link rel="nofollow" href={`/entrar?next=${encodeURIComponent(`/post/${recadoId}`)}`} className={classe}>
        <BicepsFlexed aria-hidden className="size-4" />
        Força{forcas > 0 && <span className="tabular-nums">{forcas}</span>}
      </Link>
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        aria-pressed={dei}
        // um toque por vez: o segundo, antes da resposta, desfazia a conta da mudança na hora
        disabled={pendente}
        onClick={() => {
          const antes = { forcas, dei };
          setErro(null);
          setDei(!dei);
          setForcas(Math.max(0, forcas + (dei ? -1 : 1)));
          iniciar(async () => {
            const r = await chamarAcao(() => darForca(recadoId));
            if (!r.ok) {
              setForcas(antes.forcas);
              setDei(antes.dei);
              setErro(r.erro);
              if ("ir" in r && r.ir) router.push(r.ir);
              return;
            }
            if ("forcas" in r) {
              setForcas(r.forcas);
              setDei(r.dei);
            }
          });
        }}
        className={classe}
      >
        <BicepsFlexed aria-hidden className="size-4" />
        Força
        {forcas > 0 && <span className="tabular-nums">{forcas}</span>}
        <span className="sr-only">{dei ? " (você deu Força)" : ""}</span>
      </button>
      {erro && (
        <span role="alert" className="text-body-sm text-danger">
          {erro}
        </span>
      )}
    </span>
  );
}
