import { Eye } from "lucide-react";
import type { ReactNode } from "react";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { FUNCOES_DESAFIO, funcaoNaFrase, nomeDaReferencia } from "@/lib/desafio";
import type { CartaDoDesafio } from "@/lib/desafio-cartas";
import { plural } from "@/lib/formato";
import { falaDisponivel } from "@/lib/ia/transcrever";
import { meuAlbum, minhasCartas, minhasDicas, minhasReferencias, situacoesDoBanco } from "@/lib/servidor/desafio-dados";
import { BotaoLink } from "../ui/botao";
import { EscolherArea } from "./areas";
import { CartaExtra, JogoDeCartas } from "./cartas";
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
  /** dá para jogar e responder (a da semana com as respostas abertas, ou qualquer uma do banco) */
  aberto?: boolean;
  /** vale a dourada: a da semana no ar (sem isso, é treino; 11/12/2026) */
  valendo?: boolean;
  /** quantas pessoas responderam */
  respostas?: number;
  /** as cartas e a carta extra (do banco); sem cartas, só a resposta falada */
  cartas?: CartaDoDesafio[] | null;
  extra?: string | null;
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
  /** a área do currículo da pessoa (vem primeiro) e as vagas dela abertas na região (desempatam) */
  minha?: boolean;
  vagas?: number;
};

/**
 * As áreas da semana, na ordem da pessoa (07/12/2026, Marcelo: "se tiver 50, como fica?"): primeiro a do currículo,
 * depois as que ela já começou, depois as com mais vagas na região. A escolha (src/components/desafio/areas.tsx) mostra
 * 6 e guarda o resto na busca.
 */
export function SeletorDeArea({ areas }: { areas: AreaNoSeletor[] }) {
  if (areas.length < 2) return null;
  const peso = (a: AreaNoSeletor) => (a.minha ? 0 : a.nota != null || a.acertos != null ? 1 : 2);
  const ordem = areas
    .map((a, i) => ({ a, i }))
    .sort((x, y) => peso(x.a) - peso(y.a) || (y.a.vagas ?? 0) - (x.a.vagas ?? 0) || x.i - y.i)
    .map(({ a }) => ({
      funcao: a.funcao,
      nome: FUNCOES_DESAFIO.find((x) => x.id === a.funcao)?.curto ?? a.funcao,
      href: a.href,
      ativa: a.ativa,
      nota: a.nota ?? null,
      id: a.id,
      gabarito: a.gabarito ?? null,
      acertos: a.acertos ?? null,
    }));
  return <EscolherArea areas={ordem} />;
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
  const cartas = s.cartas ?? null;
  const extra = cartas ? (s.extra ?? null) : null;
  // a da semana vale a dourada; as outras do banco são treino (a figurinha e a nota)
  const valendo = s.valendo ?? Boolean(s.aberto);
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
            sair={sair}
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

  const [perfil, album, dicas, referencias, jogadas, banco] = usuario
    ? await Promise.all([
        obterMeuPerfil(),
        meuAlbum(),
        minhasDicas(),
        minhasReferencias(),
        minhasCartas(),
        situacoesDoBanco(),
      ])
    : [null, null, [], [], null, null];
  // o passatempo (11/12/2026, Marcelo: "ser um passatempo que agrega valor"): depois de responder, a próxima da área que
  // a pessoa ainda não jogou, a um toque
  const feitas = new Set([...(album ?? []).map((a) => a.situacao_id), ...(jogadas ?? []).map((j) => j.situacao_id), s.id]);
  const proximaDaArea =
    (banco ?? [])
      .filter((b) => b.funcao === s.funcao && !b.da_semana && !feitas.has(b.id))
      .sort((a, b) => a.numero - b.numero)[0] ?? null;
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
          <h3 className="font-display text-h3">{valendo ? "Valendo a dourada" : "Com as suas palavras"}</h3>
          <p className="text-body-sm text-ink-muted">
            {valendo
              ? "Agora conte com as suas palavras o que você faria. A nota sai na hora, e as melhores respostas da semana ganham a figurinha dourada no currículo."
              : "Agora conte com as suas palavras o que você faria. A nota sai na hora."}
          </p>
        </div>
      )}
      <ResponderDesafio
        key={s.id}
        situacao={{ id: s.id, titulo: s.titulo, numero: s.numero }}
        podeFalar={falaDisponivel()}
        resultadoEm={valendo ? "domingo, às 18h" : null}
        proxima={proximaDaArea ? { id: proximaDaArea.id, titulo: proximaDaArea.titulo } : null}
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
      {extra && minha && <CartaExtra texto={extra} valendo={valendo} />}
      {/* quem já respondeu com as palavras (em outro aparelho) vê a resposta direto, sem as cartas na frente */}
      {cartas && !minha ? (
        <JogoDeCartas
          situacaoId={s.id}
          cartas={cartas}
          extra={extra}
          valendo={valendo}
          jogadas={minhasJogadas}
          logado={Boolean(usuario) && pessoa && Boolean(s.aberto)}
          entrar={!usuario && s.aberto ? `/entrar?next=${encodeURIComponent(aqui)}` : null}
          sair={sair}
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
