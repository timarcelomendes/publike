import { Check, ChevronDown, Eye } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { FUNCOES_DESAFIO, funcaoNaFrase, nomeDaReferencia, notaComVirgula } from "@/lib/desafio";
import { cartaExtraDaSituacao, cartasDaSituacao } from "@/lib/desafio-cartas";
import { plural } from "@/lib/formato";
import { falaDisponivel } from "@/lib/ia/transcrever";
import { meuAlbum, minhasCartas, minhasDicas, minhasReferencias } from "@/lib/servidor/desafio-dados";
import { BotaoLink } from "../ui/botao";
import { AcertosNaArea, CartaExtra, JogoDeCartas } from "./cartas";
import { Cartaz } from "./pecas";
import { ResponderDesafio } from "./responder";

// Uma situação por vez (06/12/2026; Marcelo, com o print da prévia: "aqui aparece uma por vez para o usuário?" e "a
// descrição, que de fato precisa ser lida, não está muito visível"). O cartaz amarelo fica menor, ao lado, e a situação
// vira o texto principal da tela: grande, no cartão branco. Serve à página do desafio (com o seletor das áreas) e à
// página de cada situação.

export type SituacaoNaTela = {
  id: string;
  funcao: string;
  numero: number;
  titulo: string;
  cartaz: string;
  texto: string;
  /** na semana no ar: as respostas ainda valem */
  aberto?: boolean;
  /** quantas pessoas responderam (na semana no ar) */
  respostas?: number;
};

/** O cartaz e a situação para ler: o texto da situação é o maior da tela, depois do cartaz. */
export function SituacaoLida({
  s,
  titulo = "h2",
  rodape,
  compacta = false,
}: {
  s: SituacaoNaTela;
  /** com as cartas embaixo: o texto um pouco menor no celular, para a mesa aparecer antes */
  compacta?: boolean;
  /** o nível do título (h1 na página da situação, h2 na do desafio, embaixo do nome) */
  titulo?: "h1" | "h2";
  rodape?: ReactNode;
}) {
  const Titulo = titulo;
  return (
    <section
      aria-labelledby={`situacao-${s.id}`}
      className="rounded-lg bg-surface-200 p-4 shadow-card sm:grid sm:grid-cols-[17rem_minmax(0,1fr)] sm:items-start sm:gap-7 sm:p-6"
    >
      {/* no computador, o cartaz médio na coluna da esquerda; no celular, pequeno ao lado do título, para a situação
          aparecer logo na primeira tela */}
      <div className="hidden sm:block">
        <Cartaz cartaz={s.cartaz} funcao={s.funcao} numero={s.numero} tamanho="medio" className="-rotate-2" />
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 sm:block">
          <div aria-hidden className="w-28 shrink-0 sm:hidden">
            <Cartaz cartaz={s.cartaz} funcao={s.funcao} tamanho="mini" className="-rotate-3" />
          </div>
          <Titulo id={`situacao-${s.id}`} className="font-display text-h2">
            {s.titulo}
          </Titulo>
        </div>
        <p
          className={`max-w-[60ch] text-ink sm:text-[21px] sm:leading-[1.6] ${
            compacta ? "text-[17px] leading-[1.5]" : "text-[19px] leading-[1.6]"
          }`}
        >
          {/* "R$ 12,90" sem quebrar a linha no meio */}
          {s.texto.replace(/R\$ (?=\d)/g, "R$\u00a0")}
        </p>
        {rodape && <div className="text-body-sm text-ink-muted">{rodape}</div>}
      </div>
    </section>
  );
}

export type AreaNoSeletor = {
  funcao: string;
  href: string;
  ativa: boolean;
  nota?: number | null;
  /** a situação e o gabarito das cartas: quem já jogou vê o visto e os acertos (do álbum ou do aparelho) */
  id?: string;
  gabarito?: boolean[] | null;
  acertos?: number | null;
};

/**
 * As áreas da semana (07/12/2026, Marcelo, com o print das 10 áreas numa fila que rolava de lado: "se a quantidade
 * aumentar muito esse tipo de filtro não funciona bem e precisa ser bonito e amigável"). No computador, todas à vista,
 * numa grade de 5 por linha; no celular, a área aberta e o "Trocar", que abre a grade. Cada área diz o que a pessoa já
 * fez: o visto com a nota, os acertos nas cartas ou "Jogar".
 */
export function SeletorDeArea({ areas }: { areas: AreaNoSeletor[] }) {
  if (areas.length < 2) return null;
  const ativa = areas.find((a) => a.ativa) ?? areas[0];
  const nomeDe = (a: AreaNoSeletor) => FUNCOES_DESAFIO.find((x) => x.id === a.funcao)?.curto ?? a.funcao;
  const feitas = areas.filter((a) => a.nota != null || a.acertos != null).length;
  const grade = (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {areas.map((a) => (
        <li key={a.funcao}>
          <Link
            href={a.href}
            scroll={false}
            aria-current={a.ativa ? "page" : undefined}
            className={`flex min-h-14 flex-col justify-center rounded-md border px-3 py-1.5 transition-colors ${
              a.ativa
                ? "border-ink bg-ink text-surface-100"
                : "border-line-strong bg-surface-200 text-ink hover:bg-surface-300"
            }`}
          >
            <span className="truncate text-label">{nomeDe(a)}</span>
            <span className={`text-body-sm ${a.ativa ? "text-surface-100/80" : "text-ink-muted"}`}>
              {a.nota != null ? (
                <span className={`inline-flex items-center gap-0.5 tabular-nums ${a.ativa ? "" : "text-cerrado-text"}`}>
                  <Check aria-hidden className="size-4" />
                  Nota {notaComVirgula(a.nota)}
                </span>
              ) : a.id && a.gabarito ? (
                <AcertosNaArea
                  situacaoId={a.id}
                  gabarito={a.gabarito}
                  ativa={a.ativa}
                  doAlbum={a.acertos}
                  vazio={a.ativa ? "Aberta agora" : "Jogar"}
                />
              ) : a.ativa ? (
                "Aberta agora"
              ) : (
                "Jogar"
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <nav aria-label="Áreas do desafio" className="flex flex-col gap-2">
      <p className="hidden text-label text-ink-muted sm:block">
        {areas.length} áreas nesta semana · {feitas} {feitas === 1 ? "feita" : "feitas"}
      </p>
      <div className="hidden sm:block">{grade}</div>
      {/* no celular: a área aberta e o "Trocar"; a grade abre embaixo (a página recarrega na área escolhida) */}
      <details key={ativa.funcao} className="group rounded-lg bg-surface-200 shadow-card sm:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-col">
            <span className="text-body-sm text-ink-muted">
              Área · {feitas} de {areas.length} {areas.length === 1 ? "feita" : "feitas"}
            </span>
            <span className="truncate font-display text-h3">{nomeDe(ativa)}</span>
          </span>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-pill border border-line-strong px-3 py-1.5 text-label">
            Trocar
            <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
          </span>
        </summary>
        <div className="px-3 pb-3">{grade}</div>
      </details>
    </nav>
  );
}

/**
 * A situação inteira: o cartaz e o texto e, embaixo, o que a pessoa faz (entrar, responder, a nota que já tirou). Na
 * prévia da equipe, a nota de verdade sem guardar. `aqui`: o endereço desta tela (para voltar depois de entrar);
 * `sair`: para onde o "Desistir" leva (null: a pessoa já está na página do desafio).
 */
export async function TelaDaSituacao({
  s,
  aqui,
  sair,
  titulo = "h2",
  previa = null,
}: {
  s: SituacaoNaTela;
  aqui: string;
  sair: string | null;
  titulo?: "h1" | "h2";
  /** a prévia da equipe: o estado da situação ("Sugerida: ainda falta aprovar no Admin") */
  previa?: string | null;
}) {
  const usuario = await obterUsuario();
  // o jogo de cartas (07/12/2026): primeiro as cartas (a figurinha, com os acertos); depois, a carta extra (a situação
  // complica), respondida com as palavras, valendo a nota e a dourada
  const cartas = cartasDaSituacao(s.id);
  const extra = cartas ? cartaExtraDaSituacao(s.id) : null;
  if (previa !== null) {
    const responder = (
      <ResponderDesafio
        key={s.id}
        situacao={{ id: s.id, titulo: s.titulo, numero: s.numero }}
        podeFalar={falaDisponivel()}
        resultadoEm="domingo, às 18h"
        guardada={null}
        previa
        sair={sair}
        compacto={Boolean(extra)}
      />
    );
    return (
      <div className="flex flex-col gap-4">
        <p className="flex items-start gap-2 rounded-md border-2 border-dashed border-line-strong p-3 text-body-sm">
          <Eye aria-hidden className="mt-0.5 size-4 shrink-0 text-terra-text" />
          <span>
            <span className="font-semibold">Prévia da equipe.</span> Só a equipe vê esta situação agora ({previa}). A
            nota é a que a IA daria de verdade, e nada fica guardado.
          </span>
        </p>
        {!cartas && <SituacaoLida s={s} titulo={titulo} />}
        {cartas ? (
          <JogoDeCartas
            situacaoId={s.id}
            cartas={cartas}
            extra={extra}
            situacao={<SituacaoLida s={s} titulo={titulo} compacta />}
          >
            {responder}
          </JogoDeCartas>
        ) : (
          responder
        )}
      </div>
    );
  }

  const [perfil, album, dicas, referencias, jogadas] = usuario
    ? await Promise.all([obterMeuPerfil(), meuAlbum(), minhasDicas(), minhasReferencias(), minhasCartas()])
    : [null, null, [], [], null];
  const referencia = referencias.some((r) => r.funcao === s.funcao) ? nomeDaReferencia(s.funcao) : null;
  const minha = album?.find((a) => a.situacao_id === s.id) ?? null;
  const pessoa = perfil?.tipo === "pessoa";
  const minhasJogadas = jogadas?.find((j) => j.situacao_id === s.id)?.escolhas ?? null;
  // com cartas, a figurinha vem na resposta falada (embaixo, "Valendo a dourada"): aqui, só quantos responderam
  const rodape = cartas ? (
    s.respostas ? (
      <>{plural(s.respostas, "pessoa respondeu", "pessoas responderam")}.</>
    ) : null
  ) : (
    <>
      Vale uma figurinha no álbum de {funcaoNaFrase(s.funcao)}
      {s.respostas ? ` · ${plural(s.respostas, "pessoa respondeu", "pessoas responderam")}` : ""}.
    </>
  );

  const depois = !usuario ? (
    <div className="flex flex-col gap-2 rounded-lg bg-surface-200 p-5 shadow-card">
      <p className="text-body">
        {extra ? (
          "Entre para responder a carta extra e ver a sua nota na hora. É grátis."
        ) : cartas ? (
          <>
            <span className="font-semibold">Valendo a dourada:</span> conte com as suas palavras o que você faria. Entre
            para responder e ver a sua nota na hora. É grátis.
          </>
        ) : (
          "Entre para responder e ver a sua nota na hora. É grátis."
        )}
      </p>
      <BotaoLink href={`/entrar?next=${encodeURIComponent(aqui)}`} variante="primario" className="self-start">
        Entrar e responder
      </BotaoLink>
    </div>
  ) : !pessoa ? (
    <p className="rounded-md bg-surface-300 p-4 text-body-sm">
      O desafio é para quem procura trabalho. Quem ganha a dourada aparece com o selo nos seus candidatos e em Talentos.
    </p>
  ) : !s.aberto && !minha ? (
    <p className="rounded-md bg-surface-300 p-4 text-body-sm">
      Não dá mais para responder esta. A próxima situação sai na segunda, às 12h.
    </p>
  ) : (
    <>
      {cartas && !extra && !minha && (
        <div className="flex flex-col gap-1">
          <h3 className="font-display text-h3">Valendo a dourada</h3>
          <p className="text-body-sm text-ink-muted">
            Agora conte com as suas palavras o que você faria. A nota sai na hora, e as melhores respostas da semana
            ganham a figurinha dourada no currículo.
          </p>
        </div>
      )}
      <ResponderDesafio
        key={s.id}
        situacao={{ id: s.id, titulo: s.titulo, numero: s.numero }}
        podeFalar={falaDisponivel()}
        resultadoEm="domingo, às 18h"
        referencia={referencia}
        sair={sair}
        compacto={Boolean(extra)}
        guardada={
          minha
            ? {
                respostaId: minha.resposta_id,
                nota: Number(minha.nota),
                bem: minha.bem,
                faltou: minha.faltou,
                texto: minha.texto,
                criterios: minha.criterios,
                empresasPodemVer: minha.empresas_podem_ver,
                podeNasRedes: Boolean(minha.pode_nas_redes),
                dicas: dicas.filter((d) => d.resposta_id === minha.resposta_id),
              }
            : null
        }
      />
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      {!(cartas && !minha) && <SituacaoLida s={s} titulo={titulo} rodape={rodape} />}
      {/* quem já respondeu a carta extra vê a pergunta e a resposta */}
      {extra && minha && <CartaExtra texto={extra} />}
      {/* quem já respondeu com as palavras (em outro aparelho) vê a resposta direto, sem as cartas na frente */}
      {cartas && !minha ? (
        <JogoDeCartas
          situacaoId={s.id}
          cartas={cartas}
          extra={extra}
          jogadas={minhasJogadas}
          logado={Boolean(usuario) && pessoa && Boolean(s.aberto)}
          entrar={!usuario && s.aberto ? `/entrar?next=${encodeURIComponent(aqui)}` : null}
          situacao={<SituacaoLida s={s} titulo={titulo} rodape={rodape} compacta />}
        >
          {depois}
        </JogoDeCartas>
      ) : (
        depois
      )}
    </div>
  );
}
