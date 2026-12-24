import { Briefcase, ChevronRight, Clock, EyeOff, FileUser, Wrench } from "lucide-react";
import Link from "@/components/link";
import type { ReactNode } from "react";
import { formatarLugar, urlDaFotoRecado, valorCurto } from "@/lib/formato";
import { postPelaMetade } from "@/lib/modelos-do-post";
import type { Recado } from "@/lib/servidor/recados";
import { Avatar } from "../ui/basicos";
import type { EstadoConexao } from "@/lib/conexoes";
import { BotaoConectarCompacto } from "../conexoes/botao-conectar-compacto";
import { SeloVerificado } from "../selo-verificado";
import { BotaoForca } from "./botao-forca";
import { BotaoIndicar } from "./botao-indicar";
import { FotoDoRecado } from "./foto-do-recado";
import { MenuDoRecado } from "./menu-do-recado";

/** O que quem escreveu faz, embaixo do nome, no post sem modelo ("procura trabalho", "está contratando"). */
export function oQueFaz(tipo: string) {
  if (tipo === "pessoa") return "procura trabalho";
  if (tipo === "agencia") return "agência, está contratando";
  return "está contratando";
}

/**
 * A vaga ou o serviço citado: um tíquete pequeno, que leva ao anúncio. O corpo creme (o cartão do post é branco) e o
 * canhoto no tom do tipo, como os tíquetes da linha do tempo.
 */
function Citacao({ r }: { r: Recado }) {
  if (!r.anuncio_id || !r.anuncio_titulo) return null;
  const servico = r.anuncio_tipo === "servico";
  const Icone = servico ? Wrench : Briefcase;
  return (
    <div
      className={`tiquete tiquete-pequeno grid min-w-0 self-stretch [--corpo:var(--pk-surface-100)] sm:grid-cols-[minmax(0,1fr)_var(--canhoto)] ${
        servico ? "[--tom:var(--pk-tom-servico)]" : "[--tom:var(--pk-tom-vaga)]"
      }`}
    >
      <span aria-hidden className="tiquete-fundo" />
      <span aria-hidden className="tiquete-picote" />
      <div className="flex min-w-0 items-center gap-2.5 px-3 py-2.5">
        <span
          aria-hidden
          className={`grid size-8 shrink-0 place-items-center rounded-pill ${
            servico ? "bg-tom-servico text-cerrado-text" : "bg-tom-vaga text-terra-text"
          }`}
        >
          <Icone className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-[15px] leading-5 font-bold">
            <Link
              href={`/anuncio/${r.anuncio_id}`}
              className="outline-none after:absolute after:inset-0 after:z-[1] after:content-[''] focus-visible:underline"
            >
              {r.anuncio_titulo}
            </Link>
          </p>
          <p className="truncate text-body-sm text-ink-muted">
            {/* no celular, sem o canhoto, o valor vem na frente (no fim, o corte da linha o escondia) */}
            <span className="font-semibold text-ink sm:hidden">
              {valorCurto(r.anuncio_valor, r.anuncio_unidade)} ·{" "}
            </span>
            {r.anuncio_autor}
            {r.anuncio_cidade && ` · ${formatarLugar(r.anuncio_bairro, r.anuncio_cidade)}`}
          </p>
        </div>
      </div>
      <p className="hidden items-center justify-center px-2 font-display text-[15px] leading-5 font-extrabold whitespace-nowrap tabular-nums sm:flex">
        {valorCurto(r.anuncio_valor, r.anuncio_unidade)}
      </p>
    </div>
  );
}

/**
 * O currículo no post, que leva ao currículo. O de outra pessoa (a aba Talentos): a foto, o nome curto, o cargo e o
 * bairro. O de quem escreveu ("Procuro trabalho"): o nome e o bairro já estão no alto, então o cargo vem na frente.
 */
function CurriculoCompartilhado({ r }: { r: Recado }) {
  if (!r.talento_id || !r.talento_nome) return null;
  const proprio = r.talento_id === r.autor_id;
  const primeiroNome = r.talento_nome.split(" ")[0] ?? r.talento_nome;
  const titulo = proprio ? (r.talento_titulo ?? `Currículo de ${primeiroNome}`) : r.talento_nome;
  const linha = proprio
    ? r.talento_titulo
      ? `Currículo de ${primeiroNome}`
      : null
    : `${r.talento_titulo ?? "Procura trabalho"}${
        r.talento_cidade ? ` · ${formatarLugar(r.talento_bairro, r.talento_cidade)}` : ""
      }`;
  return (
    <div className="relative flex min-w-0 items-center gap-2.5 self-stretch rounded-[14px] border border-line bg-surface-100 px-3 py-2.5 transition-colors hover:border-line-strong">
      {proprio ? (
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-pill bg-tom-recado text-ink">
          <FileUser className="size-4" />
        </span>
      ) : (
        <Avatar nome={r.talento_nome} foto={r.talento_foto} tamanho={32} forma="redonda" colorida />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[15px] leading-5 font-bold">
          <Link
            href={`/talentos/${r.talento_id}`}
            className="outline-none after:absolute after:inset-0 after:z-[1] after:content-[''] focus-visible:underline"
          >
            {titulo}
          </Link>
        </p>
        {linha && <p className="truncate text-body-sm text-ink-muted">{linha}</p>}
      </div>
      <span className="hidden shrink-0 items-center gap-1.5 text-label font-semibold text-ink sm:inline-flex">
        <FileUser aria-hidden className="size-4" />
        Ver currículo
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted sm:hidden" />
    </div>
  );
}

/** O selo do modelo do post, ao lado do nome (o "do meu jeito" fica sem selo): curto, no tom dos posts. */
const SELO_DO_MODELO: Record<string, string> = {
  procuro: "Procura trabalho",
  contratando: "Contratando",
  dica: "Dica",
  bastidores: "Bastidores",
};

/**
 * O post: um cartão branco, como os outros da linha do tempo (04/12/2026, Marcelo: "os posts não estão bonitos,
 * amigáveis, não conversam com a tela"; era um balão amarelo). A foto e o nome de quem escreveu, o selo do modelo no
 * tom amarelo dos posts, o lugar, o texto, a foto, a vaga citada (tíquete pequeno) e o currículo; embaixo, a Força, o
 * Indicar, o Conectar e o menu, discretos como as ações embaixo da vaga. O texto que ficou só com o começo do modelo
 * ("Procuro trabalho de") não aparece: o selo e o currículo já dizem o que é. O próprio post em revisão aparece só para
 * quem escreveu, com "Em revisão".
 */
export function BalaoDoRecado({
  r,
  logado,
  hora = null,
  horaNoCanto = "celular",
  acoes = null,
  conexao,
}: {
  r: Recado;
  logado: boolean;
  hora?: string | null;
  /** a hora no canto do cartão: na linha do tempo, só no celular (no computador, ela fica na coluna da hora) */
  horaNoCanto?: "celular" | "sempre";
  /** o que vem depois da Força (Indicar) */
  acoes?: ReactNode;
  /**
   * a conexão com quem escreveu: com ela (mesmo null, sem conexão), o Conectar fica no rodapé;
   * sem (na página do próprio perfil, que já tem o Conectar), fica no menu
   */
  conexao?: EstadoConexao | null;
}) {
  const foto = urlDaFotoRecado(r.foto);
  const proprio = Boolean(r.meu);
  const selo = r.modelo ? SELO_DO_MODELO[r.modelo] : undefined;
  const pelaMetade = postPelaMetade(r.texto) !== null;
  // o lugar de quem escreveu (e, sem selo, o que a pessoa faz): "Jardim América, Goiânia · 1,4 km"
  const sobre = [
    selo ? null : oQueFaz(r.autor_tipo),
    r.bairro ? formatarLugar(r.bairro, r.cidade) : null,
    r.distancia_km != null && !proprio ? `${String(r.distancia_km).replace(".", ",")} km` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const forma = r.autor_tipo === "pessoa" ? "redonda" : "quadrada";
  return (
    <article
      id={`recado-${r.id}`}
      className="relative flex min-w-0 flex-col gap-2 rounded-[18px] border border-line bg-surface-200 px-4 pt-3.5 pb-1.5 shadow-card sm:px-5"
    >
      <header className="flex items-start gap-3">
        {/* a foto também leva ao perfil (para o toque; no teclado, o nome já leva) */}
        <Link href={`/perfil/${r.autor_id}`} tabIndex={-1} aria-hidden className="relative z-10 shrink-0">
          <Avatar nome={r.autor_nome} foto={r.autor_foto} tamanho={40} forma={forma} colorida />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex min-w-0 items-center gap-1">
              <Link
                href={`/perfil/${r.autor_id}`}
                className="relative z-10 text-[15px] leading-5 font-bold text-ink hover:underline"
              >
                {r.autor_nome}
              </Link>
              {r.autor_verificado && <SeloVerificado agencia={r.autor_tipo === "agencia"} />}
            </span>
            {selo && (
              <span className="rounded-pill bg-tom-recado px-2.5 py-0.5 text-[13px] leading-[18px] font-semibold text-ink">
                {selo}
              </span>
            )}
          </p>
          {sobre && <p className="mt-0.5 text-body-sm text-ink-muted">{sobre}</p>}
        </div>
        {hora && (
          <span
            className={`shrink-0 pt-0.5 text-body-sm font-semibold text-ink-muted tabular-nums ${
              horaNoCanto === "celular" ? "sm:hidden" : ""
            }`}
          >
            {hora}
          </span>
        )}
      </header>

      {/* o corpo: no celular, na largura do cartão (o texto respira); no computador, alinhado com o nome */}
      <div className="flex min-w-0 flex-col items-start gap-2.5 empty:hidden sm:pl-[52px]">
        {r.status === "revisao" && (
          <p className="inline-flex items-center gap-1.5 rounded-pill bg-surface-100 px-2.5 py-0.5 text-[13px] leading-[18px] font-semibold text-ink-muted">
            <Clock aria-hidden className="size-3.5" />
            Em revisão. Só você vê por enquanto.
          </p>
        )}
        {r.status === "retido" && (
          <p className="flex items-start gap-1.5 self-stretch rounded-md bg-surface-100 px-2.5 py-1.5 text-body-sm text-danger">
            <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
            Não publicado. {r.motivo ?? "A moderação vai analisar."}
          </p>
        )}

        {/* só o começo do modelo: para os outros, o texto sai; quem escreveu vê o texto e o que falta */}
        {(!pelaMetade || proprio) && (
          <div className="self-stretch">
            <p className="text-body break-words whitespace-pre-line text-ink">{r.texto}</p>
            {pelaMetade && (
              <p className="mt-1 text-body-sm text-ink-muted">
                Seu post ficou só com o começo. Para completar, toque em <span aria-hidden>⋯</span>
                <span className="sr-only">Mais opções do post</span> e em Editar post.
              </p>
            )}
          </div>
        )}

        {foto && <FotoDoRecado src={foto} autor={r.autor_nome} />}

        <Citacao r={r} />
        <CurriculoCompartilhado r={r} />
      </div>

      <footer className="flex items-center gap-1 sm:pl-[52px]">
        <div className="-ml-2.5 flex min-w-0 flex-1 flex-wrap items-center">
          {r.status === "no_ar" && (
            <BotaoForca recadoId={r.id} forcas={r.forcas} dei={r.dei_forca} proprio={proprio} logado={logado} />
          )}
          {r.status === "no_ar" && <BotaoIndicar recadoId={r.id} autor={r.autor_nome} />}
          {r.status === "no_ar" && conexao !== undefined && logado && !proprio && (
            <BotaoConectarCompacto
              outro={{ id: r.autor_id, nome: r.autor_nome, tipo: r.autor_tipo }}
              estado={conexao}
              voltar={`/post/${r.id}`}
            />
          )}
          {r.status === "no_ar" && acoes}
        </div>
        <span className="-mr-2 shrink-0">
          <MenuDoRecado
            recadoId={r.id}
            texto={r.texto}
            proprio={proprio}
            logado={logado}
            autor={conexao === undefined ? { id: r.autor_id, nome: r.autor_nome } : undefined}
          />
        </span>
      </footer>
    </article>
  );
}
