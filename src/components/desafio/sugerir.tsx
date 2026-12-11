"use client";

import { Lightbulb } from "lucide-react";
import { useState, useTransition } from "react";
import { sugerirAoDesafio } from "@/lib/acoes/desafio";
import { Aviso } from "../ui/basicos";
import { Botao, BotaoLink } from "../ui/botao";
import { Campo, classesEntrada, ligarCampo } from "../ui/campo";

// Sugerir áreas e situações (06/12/2026, Marcelo: "colocar uma opção para sugerir temas/áreas"; migração
// 20271218120000). Fechado por padrão, para não ocupar a tela do celular: abre no toque. Só a equipe lê, no Admin.

export function SugerirAoDesafio({ logado, aqui }: { logado: boolean; aqui: string }) {
  const [aberto, setAberto] = useState(false);
  const [area, setArea] = useState("");
  const [situacao, setSituacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const curta = situacao.trim().length > 0 && situacao.trim().length < 10;
  const pode = area.trim().length >= 2 && !curta && !enviando;

  return (
    <section aria-labelledby="sugerir-ao-desafio" className="flex flex-col gap-3 rounded-lg bg-surface-200 p-4 shadow-card sm:p-5">
      <div className="flex items-start gap-3">
        <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0 text-terra-text" />
        <div className="flex flex-col gap-1">
          <h2 id="sugerir-ao-desafio" className="text-h3">
            Falta a sua área?
          </h2>
          <p className="text-body-sm text-ink-muted">
            Sugira uma área ou uma situação que acontece no seu trabalho. A equipe lê todas antes de escolher as próximas.
          </p>
        </div>
      </div>

      {!logado ? (
        <BotaoLink href={`/entrar?next=${encodeURIComponent(aqui)}`} variante="secundario" className="self-start">
          Entrar para sugerir
        </BotaoLink>
      ) : feito ? (
        <div className="flex flex-col gap-2">
          <Aviso tipo="sucesso">{feito}</Aviso>
          <Botao
            variante="fantasma"
            className="self-start"
            onClick={() => {
              setFeito(null);
              setArea("");
              setSituacao("");
            }}
          >
            Sugerir outra
          </Botao>
        </div>
      ) : !aberto ? (
        <Botao variante="secundario" className="self-start" onClick={() => setAberto(true)}>
          Sugerir uma área ou situação
        </Botao>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!pode) return;
            setErro(null);
            iniciar(async () => {
              const r = await sugerirAoDesafio(area, situacao);
              if (r.ok) setFeito(r.mensagem ?? "Sugestão enviada.");
              else setErro(r.erro);
            });
          }}
        >
          <Campo rotulo="Área de atuação" nome="sugestao-area" ajuda="Por exemplo: recepção, estoque, motorista, salão de beleza.">
            <input
              {...ligarCampo("sugestao-area", undefined, true)}
              className={classesEntrada}
              value={area}
              maxLength={60}
              autoComplete="off"
              onChange={(e) => setArea(e.target.value)}
            />
          </Campo>
          <Campo
            rotulo="Uma situação dessa área"
            nome="sugestao-situacao"
            opcional
            erro={curta ? "Conte um pouco mais: pelo menos 10 letras." : undefined}
            ajuda="O que acontece e pede jogo de cintura. Sem nomes de pessoas nem de empresas."
          >
            <textarea
              {...ligarCampo("sugestao-situacao", curta ? "curta" : undefined, true)}
              className={`${classesEntrada} min-h-24`}
              value={situacao}
              maxLength={400}
              rows={3}
              onChange={(e) => setSituacao(e.target.value)}
            />
          </Campo>
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <div className="flex flex-wrap gap-2">
            <Botao type="submit" variante="primario" disabled={!pode}>
              {enviando ? "Enviando…" : "Enviar sugestão"}
            </Botao>
            <Botao type="button" variante="fantasma" onClick={() => setAberto(false)} disabled={enviando}>
              Agora não
            </Botao>
          </div>
        </form>
      )}
    </section>
  );
}
