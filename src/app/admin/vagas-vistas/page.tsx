import { AtSign, Ban, CircleCheck, Eye, History, Inbox } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { SubAbasAdmin } from "@/components/admin/sub-abas";
import { Secao } from "@/components/admin/ui";
import {
  AtivarFonte,
  BloquearEmpresa,
  EditarEmpresaDaVagaVista,
  EditarContatoDaVagaVista,
  EditarOrigemDaVagaVista,
  LiberarNaoPublicar,
  NovaFonte,
  RejeitarPedido,
  RenovarVagaVista,
  ResolverPedido,
  TirarVagaVista,
} from "@/components/admin/vagas-vistas";
import { Aviso, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { CIDADES } from "@/lib/constantes";
import { formatarData, formatarNumero, formatarTelefone, primeiro, tempoRelativo } from "@/lib/formato";
import { exigirAdminLocal } from "@/lib/supabase/admin";
import { agoraDaRequisicao } from "@/lib/tempo";

export const metadata: Metadata = { title: "Vagas vistas" };

// As vagas vistas no Instagram (18/12/2026; migração 20280130120000; claude/plano-vagas-vistas-no-instagram.md): a
// equipe colhe a vaga numa página conhecida e publica pela conta oficial do Publike; o botão da vaga abre o WhatsApp
// do post. Aqui: as páginas da lista, as vagas com os toques, os pedidos do "Esta vaga é sua?" e quem pediu para não
// aparecer. A medida do teste (2 semanas): os toques por vaga, quantas empresas assumem e quantas pedem para tirar.
// Em sub-abas (19/12/2026, Marcelo: "melhore, organize essa tela, em abas"): os números ficam no alto, sempre.

const ABAS = [
  { id: "no-ar", nome: "No ar", icone: CircleCheck },
  { id: "encerradas", nome: "Encerradas", icone: History },
  { id: "pedidos", nome: "Esta vaga é sua?", icone: Inbox },
  { id: "paginas", nome: "Páginas", icone: AtSign },
  { id: "nao-aparecer", nome: "Não aparecer", icone: Ban },
] as const;
type Aba = (typeof ABAS)[number]["id"];

type Fonte = { handle: string; cidade: string; ativa: boolean; vagas: number; chamadas: number };
type Vaga = {
  id: string;
  titulo: string;
  contratante: string | null;
  handle: string;
  link: string;
  status: string;
  bairro: string;
  cidade: string;
  criado_em: string;
  expira_em: string;
  /** o WhatsApp do post, só os números; null na vaga com o link (site; migração 20280206120000) */
  whatsapp: string | null;
  site?: string | null;
  /** o e-mail do post e o assunto que ele pede (migração 20280213120000) */
  email?: string | null;
  assunto?: string | null;
  chamadas: number;
};
type Pedido = {
  id: number;
  anuncio_id: string;
  titulo: string;
  contratante: string | null;
  autor_id: string;
  tipo: "tirar" | "assumir";
  numero: string | null;
  mesmo_numero: boolean | null;
  motivo: string | null;
  criado_em: string;
  usado_em: string | null;
  /** não era da empresa (migração 20280212120000) */
  rejeitado_em?: string | null;
  resolvido_em: string | null;
};
type NaoPublicar = {
  id: number;
  whatsapp: string | null;
  handle: string | null;
  /** o nome em quem contrata (migração 20280208150000) */
  empresa?: string | null;
  motivo: string | null;
  criado_em: string;
};
type Painel = {
  conta: { id: string; nome: string } | null;
  fontes: Fonte[];
  vagas: Vaga[];
  pedidos: Pedido[];
  nao_publicar: NaoPublicar[];
};

const SITUACAO: Record<string, string> = {
  ativo: "No ar",
  expirado: "Venceu",
  encerrado: "Tirada",
  removido: "Removida",
  pausado: "Pausada",
  em_analise: "Em análise",
};

export default function VagasVistas({ searchParams }: PageProps<"/admin/vagas-vistas">) {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      {searchParams.then((sp) => {
        const pedida = primeiro(sp.aba);
        const aba: Aba = ABAS.some((a) => a.id === pedida) ? (pedida as Aba) : "no-ar";
        return (
          <Conteudo
            aba={aba}
            publicada={primeiro(sp.publicada) ?? null}
            publicadas={Number(primeiro(sp.publicadas)) || 0}
          />
        );
      })}
    </Suspense>
  );
}

async function Conteudo({ aba, publicada, publicadas }: { aba: Aba; publicada: string | null; publicadas: number }) {
  const c = await exigirAdminLocal();
  const [{ data, error }, agora] = await Promise.all([c.rpc("admin_vagas_vistas"), agoraDaRequisicao()]);
  if (error || !data) {
    return (
      <Aviso tipo="alerta" titulo="Rode a migração das vagas vistas">
        Falta a migração 20280130120000_vagas_vistas.sql neste banco.
      </Aviso>
    );
  }
  const p = data as unknown as Painel;
  const ativas = p.fontes.filter((f) => f.ativa);
  const estaNoAr = (v: Vaga) => v.status === "ativo" && Date.parse(v.expira_em) > agora;
  const noAr = p.vagas.filter(estaNoAr);
  const encerradas = p.vagas.filter((v) => !estaNoAr(v));
  const toques = p.vagas.reduce((t, v) => t + v.chamadas, 0);
  const assumiram = p.pedidos.filter((x) => x.tipo === "assumir" && x.usado_em).length;
  const tiraram = p.pedidos.filter((x) => x.tipo === "tirar").length;
  const abertos = p.pedidos.filter((x) => !x.resolvido_em);

  return (
    <div className="flex flex-col gap-8">
      {publicadas > 1 && (
        <Aviso tipo="sucesso" titulo={`${publicadas} vagas vistas publicadas.`}>
          Elas ficam 7 dias no ar e aparecem na lista abaixo.
        </Aviso>
      )}
      {publicada && (
        <Aviso tipo="sucesso" titulo="Vaga vista publicada.">
          Ela fica 7 dias no ar.{" "}
          <Link href={`/anuncio/${publicada}`} className="underline underline-offset-2">
            Ver a vaga
          </Link>
        </Aviso>
      )}
      <Secao
        titulo="Vagas vistas"
        descricao="A vaga vista numa página conhecida do Instagram sai pela conta oficial do Publike, com o selo “Vista no Instagram” e o link do post. O botão abre o WhatsApp do post com a mensagem pronta (ou, sem WhatsApp, o link da vaga), e cada toque conta. Fica 7 dias no ar e fora do Google."
        acoes={
          p.conta && ativas.length > 0 ? (
            <BotaoLink variante="primario" href="/admin/vagas-vistas/publicar">
              Publicar vaga vista
            </BotaoLink>
          ) : null
        }
      >
        {!p.conta && (
          <Aviso tipo="alerta" titulo="Falta a conta oficial do Publike">
            Em privado.config_vagas_vistas, ponha o perfil “Publike” que publica as vagas vistas.
          </Aviso>
        )}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["No ar", noAr.length],
            ["Toques na candidatura", toques],
            ["Assumidas pela empresa", assumiram],
            ["Pedidos para tirar", tiraram],
          ].map(([rotulo, n]) => (
            <div key={rotulo} className="rounded-lg border border-line bg-surface-100 p-3">
              <dt className="text-caption text-ink-muted">{rotulo}</dt>
              <dd className="text-h3 tabular-nums">{formatarNumero(Number(n))}</dd>
            </div>
          ))}
        </dl>
      </Secao>

      <SubAbasAdmin
        rotulo="Vagas vistas"
        base="/admin/vagas-vistas"
        ativa={aba}
        abas={ABAS.map((x) =>
          x.id === "pedidos"
            ? { ...x, alerta: { n: abertos.length, leitor: "sem o Visto" } }
            : x.id === "no-ar"
              ? { ...x, nome: `No ar (${noAr.length})` }
              : x.id === "encerradas"
                ? { ...x, nome: `Encerradas (${encerradas.length})` }
                : x,
        )}
      />

      {aba === "no-ar" &&
        (noAr.length === 0 ? (
          <Vazio icone={Eye} titulo="Nenhuma vaga vista no ar">
            {ativas.length > 0
              ? "Publique a próxima pelo botão Publicar vaga vista."
              : "Ponha as páginas na lista, na aba Páginas, e publique a primeira."}
          </Vazio>
        ) : (
          <ListaDeVagas vagas={noAr} agora={agora} paginas={ativas.map((f) => f.handle)} />
        ))}

      {aba === "encerradas" &&
        (encerradas.length === 0 ? (
          <p className="text-body-sm text-ink-muted">Nenhuma vaga vista saiu do ar ainda.</p>
        ) : (
          <ListaDeVagas vagas={encerradas} agora={agora} paginas={ativas.map((f) => f.handle)} />
        ))}

      {aba === "pedidos" && (
        <Secao
          titulo="Esta vaga é sua?"
          descricao="Os pedidos que chegam pela vaga (tirar do ar, na hora) e pelo WhatsApp do Publike (assumir). Do mesmo número da vaga, o robô manda o link que passa a vaga para a conta da empresa; de outro número, veja a conversa e, se não for da empresa, rejeite."
        >
          {p.pedidos.length === 0 ? (
            <p className="text-body-sm text-ink-muted">Nenhum pedido ainda.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {p.pedidos.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2 text-body-sm">
                  <span className="font-semibold">
                    {x.tipo === "tirar"
                      ? "Tirou do ar"
                      : x.usado_em
                        ? "Assumiu"
                        : x.rejeitado_em
                          ? "Rejeitado"
                          : x.mesmo_numero
                            ? "Pediu para assumir (mesmo número)"
                            : "Pediu para assumir (outro número)"}
                  </span>
                  <Link href={`/anuncio/${x.anuncio_id}`} className="underline underline-offset-2">
                    {x.titulo}
                  </Link>
                  {x.numero && <span>{formatarTelefone(x.numero)}</span>}
                  {x.motivo && <span className="text-ink-muted">“{x.motivo}”</span>}
                  <span className="text-ink-muted">{tempoRelativo(x.criado_em, agora)}</span>
                  {x.usado_em && (
                    <Link href={`/admin/usuarios/${x.autor_id}`} className="underline underline-offset-2">
                      A conta
                    </Link>
                  )}
                  {x.numero && (
                    <Link
                      href={`/admin/whatsapp?aba=conversas&c=${encodeURIComponent(x.numero)}`}
                      className="underline underline-offset-2"
                    >
                      Ver a conversa
                    </Link>
                  )}
                  {!x.resolvido_em && <ResolverPedido id={x.id} />}
                  {x.tipo === "assumir" && !x.usado_em && !x.rejeitado_em && (
                    <RejeitarPedido id={x.id} conversa={x.numero} titulo={x.titulo} anuncioId={x.anuncio_id} />
                  )}
                </li>
              ))}
            </ul>
          )}
          {abertos.length > 0 && (
            <p className="text-body-sm text-ink-muted">
              {abertos.length === 1 ? "1 pedido" : `${abertos.length} pedidos`} sem o “Visto”.
            </p>
          )}
        </Secao>
      )}

      {aba === "paginas" && (
        <Secao
          titulo="As páginas da lista"
          descricao="Só sai vaga vista das páginas da lista: locais, conhecidas e com gente de verdade. A página que pedir para não aparecer fica bloqueada na hora (Bloquear): continua aqui, para ninguém pôr de novo, mas não sai mais vaga dela."
        >
          <NovaFonte cidades={CIDADES} />
          {p.fontes.length > 0 && (
            <ul className="flex flex-col gap-2">
              {p.fontes.map((f) => (
                <li key={f.handle} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2 text-body-sm">
                  <a
                    href={`https://www.instagram.com/${f.handle}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline underline-offset-2"
                  >
                    @{f.handle}
                  </a>
                  <span className="text-ink-muted">{f.cidade}</span>
                  {!f.ativa && <Selo variante="aviso">Bloqueada</Selo>}
                  <span>
                    {formatarNumero(f.vagas)} {f.vagas === 1 ? "vaga" : "vagas"} · {formatarNumero(f.chamadas)}{" "}
                    {f.chamadas === 1 ? "toque" : "toques"}
                  </span>
                  <AtivarFonte handle={f.handle} cidade={f.cidade} ativa={f.ativa} />
                </li>
              ))}
            </ul>
          )}
        </Secao>
      )}

      {aba === "nao-aparecer" && (
        <Secao
          titulo="Pediram para não aparecer"
          descricao="O WhatsApp de quem tirou uma vaga do ar e as empresas bloqueadas pelo nome. As vagas delas não entram mais, de nenhuma página. Liberar só se a empresa pedir."
        >
          <BloquearEmpresa />
          {p.nao_publicar.length === 0 ? (
            <p className="text-body-sm text-ink-muted">Ninguém pediu ainda.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {p.nao_publicar.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2 text-body-sm">
                  <span className="font-semibold">
                    {n.empresa ?? (n.whatsapp ? formatarTelefone(n.whatsapp) : `@${n.handle}`)}
                  </span>
                  {n.motivo && <span className="text-ink-muted">“{n.motivo}”</span>}
                  <span className="text-ink-muted">{formatarData(n.criado_em)}</span>
                  <LiberarNaoPublicar id={n.id} />
                </li>
              ))}
            </ul>
          )}
        </Secao>
      )}
    </div>
  );
}

function ListaDeVagas({ vagas, agora, paginas }: { vagas: Vaga[]; agora: number; paginas: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {vagas.map((v) => {
        const noArAgora = v.status === "ativo" && Date.parse(v.expira_em) > agora;
        const pelo = v.whatsapp ? "no WhatsApp" : !v.site && v.email ? "no e-mail" : "no site";
        return (
          <li key={v.id} className="flex flex-col gap-2 rounded-lg border border-line bg-surface-100 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/anuncio/${v.id}`} className="text-label underline-offset-2 hover:underline">
                {v.titulo}
              </Link>
              <Selo variante={noArAgora ? "match" : "contorno"}>
                {noArAgora ? "No ar" : (SITUACAO[v.status] ?? v.status)}
              </Selo>
            </div>
            <p className="text-body-sm text-ink-muted">
              {v.contratante ?? "Sem o nome da empresa"} · {v.bairro}, {v.cidade} · vista em{" "}
              <a href={v.link} target="_blank" rel="noopener noreferrer" className="underline">
                @{v.handle}
              </a>{" "}
              ·{" "}
              {v.whatsapp ? `WhatsApp ${formatarTelefone(v.whatsapp)}` : null}
              {v.whatsapp && v.site ? " · " : null}
              {v.site ? (
                <a href={v.site} target="_blank" rel="noopener noreferrer" className="underline">
                  Site {nomeDoSite(v.site)}
                </a>
              ) : v.whatsapp || v.email ? null : (
                "Candidatura no site"
              )}
              {v.email && `${v.whatsapp || v.site ? " · " : ""}E-mail ${v.email}`}
            </p>
            <p className="text-body-sm">
              <strong className="tabular-nums">{formatarNumero(v.chamadas)}</strong>{" "}
              {v.chamadas === 1 ? "toque" : "toques"} {pelo} · publicada {tempoRelativo(v.criado_em, agora)}
              {noArAgora ? ` · sai em ${formatarData(v.expira_em)}` : ""}
            </p>
            {(v.status === "ativo" || v.status === "expirado") && (
              <div className="flex flex-wrap items-start gap-2">
                <RenovarVagaVista id={v.id} />
                {v.status === "ativo" && <TirarVagaVista id={v.id} />}
                <EditarEmpresaDaVagaVista key={v.contratante ?? ""} id={v.id} empresa={v.contratante} />
                <EditarOrigemDaVagaVista
                  key={`${v.handle}-${v.link}`}
                  id={v.id}
                  handle={v.handle}
                  link={v.link}
                  paginas={paginas}
                />
                <EditarContatoDaVagaVista
                  key={`${v.whatsapp ?? ""}-${v.site ?? ""}-${v.email ?? ""}-${v.assunto ?? ""}`}
                  id={v.id}
                  whatsapp={v.whatsapp}
                  site={v.site ?? null}
                  email={v.email ?? null}
                  assunto={v.assunto ?? null}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** "vrmobilidade.rhgestor.com.br", sem o https:// e a barra do fim */
function nomeDoSite(link: string) {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
}
