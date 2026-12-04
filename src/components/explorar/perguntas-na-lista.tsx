"use client";

import { useId, useState } from "react";
import type { Filtros } from "@/lib/filtros";
import { tipoDaIntencao, type Intencao } from "@/lib/intencao";
import { AVISOS_GPS, pedirPosicao, useIrPara } from "./barra-busca";
import { CartaoIntencao, FaixaIntencao, type ProximoPasso } from "./intencao";
import { PainelOndeMora, PerguntaOndeMora, usePerguntaAdiada } from "./onde-mora";
import { esquecerPerto } from "@/lib/perto-guardado";

/**
 * As perguntas da primeira visita, uma por vez: "O que você procura no Publike?" (no meio da lista, depois dos dois
 * primeiros anúncios: o Explorar põe), depois "Onde você mora?" e, respondidas, o próximo passo para a resposta
 * (currículo, vitrine, publicar), com o "Mudar", em cima da lista. "Agora não" deixa para a próxima visita (as abas
 * da busca fazem o resto) e também deixa o "Onde você mora?" para depois.
 */
export function PerguntasNaLista({
  filtros,
  intencao,
  temLocal,
  proximoPasso,
  cidade,
}: {
  filtros: Filtros;
  intencao: Intencao | null;
  /** a cidade de quem vê (`cidadeDaVisita`) */
  cidade: string;
  /** a pessoa já disse onde mora (CEP, bairro ou o bairro do perfil) */
  temLocal: boolean;
  proximoPasso: ProximoPasso;
}) {
  const [ir] = useIrPara(filtros);
  const [adiada, adiar] = usePerguntaAdiada();
  // a resposta tocada agora vale na hora, antes de o servidor devolver a página
  const [escolhidaAgora, setEscolhidaAgora] = useState<Intencao | null>(null);
  const [semCep, setSemCep] = useState(false);
  const [avisoGps, setAvisoGps] = useState<string | null>(null);
  const painel = useId();
  const intencaoAtual = escolhidaAgora ?? intencao;

  // Procuro trabalho → Vagas; Quero contratar um serviço → Serviços; Ofereço serviços fica em
  // Tudo (Procuro funcionário vai para a aba Talentos: a própria pergunta leva, em intencao.tsx)
  function escolher(i: Intencao) {
    setEscolhidaAgora(i);
    const tipo = tipoDaIntencao(i);
    ir({ tipo, tudo: !tipo, regime: tipo === "servico" ? null : filtros.regime }, true);
  }

  // quem acabou de dizer onde mora quer ver a partir de casa, não de onde está agora
  function contarDeCasa() {
    esquecerPerto();
    if (filtros.origem !== "centro") ir({ origem: "centro" }, true);
  }

  function usarLocalizacao() {
    setAvisoGps(null);
    pedirPosicao(
      ({ lat, lng }) => ir({ lat, lng, origem: "gps", ordem: "perto" }),
      (motivo) => setAvisoGps(AVISOS_GPS[motivo]),
    );
  }

  // na chegada, numa janela por cima. Quem chega numa busca pronta (o botão de um banner, um link com a
  // palavra ou as vagas novas) já disse o que quer ver: a janela fica para a próxima visita
  const buscaPronta = Boolean(filtros.q.trim()) || filtros.ordem === "recentes";
  if (!intencaoAtual && buscaPronta) return null;
  if (!intencaoAtual) {
    // "Agora não": a pergunta volta na próxima visita
    // no meio da lista, sem cobrir as vagas (04/12/2026; o Explorar põe depois dos dois primeiros anúncios)
    return adiada ? null : <CartaoIntencao aoEscolher={escolher} aoAdiar={adiar} />;
  }

  // quem procura funcionário não vai buscar vaga perto de casa: vai direto para o "Publicar vaga grátis"
  if (!temLocal && filtros.origem === "centro" && !adiada && intencaoAtual !== "contratar_pessoa") {
    // "Não sei o CEP": cidade e bairro, aqui mesmo
    if (semCep) {
      return (
        <PainelOndeMora
          id={painel}
          local={null}
          cidadePadrao={cidade}
          fechar={() => setSemCep(false)}
          aoSalvar={contarDeCasa}
        />
      );
    }
    return (
      <div className="flex flex-col gap-2">
        <PerguntaOndeMora
          usarLocalizacao={usarLocalizacao}
          escolherBairro={() => setSemCep(true)}
          aoSalvar={contarDeCasa}
        />
        {avisoGps && (
          <p role="status" className="text-body-sm text-terra-text">
            {avisoGps}
          </p>
        )}
      </div>
    );
  }

  // respondidas: o próximo passo vem do servidor para a resposta dele (some até ele confirmar a nova)
  const passo = escolhidaAgora && escolhidaAgora !== intencao ? null : proximoPasso;
  if (!passo) return null;
  return (
    <div className="rounded-lg border border-line bg-surface-300 px-3 py-1.5 sm:px-4">
      <FaixaIntencao intencao={intencaoAtual} proximoPasso={passo} aoEscolher={escolher} />
    </div>
  );
}
