"use client";

import { BellRing, EyeOff, PhoneOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Aviso } from "@/components/ui/basicos";
import { Botao } from "@/components/ui/botao";
import { Campo, classesEntrada, ligarCampo, Seletor } from "@/components/ui/campo";
import { chamarAcao } from "@/lib/acao-segura";
import { fazerPergunta } from "@/lib/acoes/comunidade";
import { AREA_GERAL, nomeDaArea, PERGUNTA_MAXIMA, PERGUNTA_MINIMA } from "@/lib/comunidade";
import { FUNCOES_DESAFIO } from "@/lib/desafio";

// Fazer uma pergunta (quadro "Comunidade Publike: telas", tela "Fazer uma pergunta"). Quem não entrou escreve, toca em
// enviar e entra; a pergunta fica guardada neste aparelho e volta preenchida.

const RASCUNHO = "publike_pergunta_rascunho";
type Rascunho = { texto?: string; area?: string };
const OUTRA = "outra";

// o rascunho guardado antes de entrar (no servidor e sem armazenamento, nenhum); lido uma vez, sem acompanhar
const semAviso = () => () => {};
function lerRascunho(): string | null {
  try {
    return window.sessionStorage.getItem(RASCUNHO);
  } catch {
    return null;
  }
}
function rascunhoDe(bruto: string | null): Rascunho | null {
  try {
    return bruto ? (JSON.parse(bruto) as Rascunho) : null;
  } catch {
    return null;
  }
}

export function FazerPergunta({
  logado,
  areaInicial,
  minhas,
}: {
  logado: boolean;
  /** a área do filtro de onde a pessoa veio, ou a do currículo */
  areaInicial: string | null;
  /** as áreas do currículo: aparecem primeiro */
  minhas: readonly string[];
}) {
  const router = useRouter();
  // a pergunta escrita antes de entrar volta preenchida: o rascunho vale até a pessoa mexer (null: não mexeu)
  const salvo = rascunhoDe(useSyncExternalStore(semAviso, lerRascunho, () => null));
  const [textoMexido, setTexto] = useState<string | null>(null);
  const [areaMexida, setArea] = useState<string | null>(null);
  const texto = textoMexido ?? salvo?.texto ?? "";
  const area = areaMexida ?? salvo?.area ?? areaInicial;
  const [outra, setOutra] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  // as áreas à vista: a de onde veio, as do currículo e as que mais têm vaga, até 5; "Todas as áreas" e "Outra área"
  const comuns = ["atendimento", "vendas", "cozinha", "saude", "administrativo"];
  const aVista = [...new Set([areaInicial, ...minhas, ...comuns])]
    .filter((a): a is string => !!a && a !== AREA_GERAL)
    .slice(0, 5);
  const escolhidaFora = area && area !== AREA_GERAL && !aVista.includes(area);
  const tamanho = texto.replace(/\s+/g, " ").trim().length;
  const pode = tamanho >= PERGUNTA_MINIMA && tamanho <= PERGUNTA_MAXIMA && !!area && area !== OUTRA && !enviando;

  const chip = (aceso: boolean) =>
    `inline-flex min-h-9 items-center rounded-pill px-3.5 text-label transition-colors ${
      aceso ? "bg-ink text-surface-200" : "bg-surface-300 text-ink hover:bg-line"
    }`;

  function enviar() {
    if (!pode || !area) return;
    setErro(null);
    if (!logado) {
      try {
        window.sessionStorage.setItem(RASCUNHO, JSON.stringify({ texto, area }));
      } catch {}
      router.push(`/entrar?next=${encodeURIComponent(`/comunidade/perguntar?area=${area}`)}`);
      return;
    }
    iniciar(async () => {
      const r = await chamarAcao(() => fazerPergunta(area, texto, null));
      if (!r.ok) {
        if ("ir" in r && r.ir) router.push(r.ir);
        else setErro(r.erro);
        return;
      }
      try {
        window.sessionStorage.removeItem(RASCUNHO);
      } catch {}
      router.push("id" in r && r.id ? `/comunidade/${r.id}?enviada=1` : "/comunidade");
    });
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <Campo
        rotulo="Sua pergunta"
        nome="pergunta"
        erro={tamanho > PERGUNTA_MAXIMA ? `A pergunta vai até ${PERGUNTA_MAXIMA} letras.` : undefined}
      >
        <textarea
          {...ligarCampo("pergunta", tamanho > PERGUNTA_MAXIMA ? "longa" : undefined)}
          className={`${classesEntrada} min-h-30 resize-none`}
          value={texto}
          rows={4}
          maxLength={PERGUNTA_MAXIMA + 50}
          placeholder="Ex.: Precisa de experiência para ser repositor?"
          onChange={(e) => setTexto(e.target.value)}
        />
      </Campo>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-label">Área</legend>
        <div className="flex flex-wrap gap-2">
          {aVista.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={area === a}
              className={chip(area === a)}
              onClick={() => {
                setArea(a);
                setOutra(false);
              }}
            >
              {nomeDaArea(a)}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={area === AREA_GERAL}
            className={chip(area === AREA_GERAL)}
            onClick={() => {
              setArea(AREA_GERAL);
              setOutra(false);
            }}
          >
            Todas as áreas
          </button>
          <button
            type="button"
            aria-pressed={outra || !!escolhidaFora}
            className={chip(outra || !!escolhidaFora)}
            onClick={() => {
              setOutra(true);
              if (!escolhidaFora) setArea(OUTRA);
            }}
          >
            {escolhidaFora ? nomeDaArea(area ?? "") : "Outra área"}
          </button>
        </div>
        {(outra || escolhidaFora) && (
          <Seletor
            aria-label="Escolha a área"
            className={classesEntrada}
            value={escolhidaFora ? (area ?? "") : ""}
            onChange={(e) => setArea(e.target.value || OUTRA)}
          >
            <option value="">Escolha a área</option>
            {FUNCOES_DESAFIO.filter((f) => !aVista.includes(f.id)).map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </Seletor>
        )}
        <p className="text-body-sm text-ink-muted">
          {area === AREA_GERAL
            ? "Para o que vale em qualquer trabalho: direitos, golpe, escala, primeiro emprego."
            : "Quem responde é quem trabalha nessa área há 2 anos ou mais."}
        </p>
      </fieldset>

      <ul className="flex flex-col gap-2.5 text-body-sm text-ink-muted">
        <li className="flex items-start gap-2">
          <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
          Sua pergunta aparece sem o seu nome.
        </li>
        <li className="flex items-start gap-2">
          <BellRing aria-hidden className="mt-0.5 size-4 shrink-0" />
          Você recebe um aviso quando alguém responder.
        </li>
        <li className="flex items-start gap-2">
          <PhoneOff aria-hidden className="mt-0.5 size-4 shrink-0" />
          Não escreva telefone, link nem o nome da empresa.
        </li>
      </ul>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      <Botao type="submit" variante="primario" disabled={!pode} className="w-full sm:w-auto sm:self-start">
        {enviando ? "Enviando…" : logado ? "Enviar pergunta" : "Entrar e enviar a pergunta"}
      </Botao>
    </form>
  );
}
