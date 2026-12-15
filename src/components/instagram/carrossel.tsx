"use client";

import { ArrowDown, ArrowUp, Download, Images, Megaphone, MessageCircle, Plus, Share2, Smartphone, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BotaoCopiar } from "../painel/pagina-de-vagas";
import { classesBotao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";
import { REGIMES } from "@/lib/constantes";
import { formatarLugar, tempoRelativo } from "@/lib/formato";
import type { Regime } from "@/lib/tipos";
import {
  emTrios,
  FORMATOS_DO_ANUNCIO,
  legendaDoDia,
  MAX_VAGAS_DO_DIA,
  postDoCanal,
  textosDoAnuncioDaVaga,
  textosDoAnuncioDoDia,
  tituloDaEmpresa,
  valorDaVagaDoDia,
  type TextosDoAnuncio,
  type VagaDoDia,
} from "@/lib/vagas-do-dia";

/** As partes da tela: o post do feed, os stories e, no Admin, o patrocinado e o post do canal no WhatsApp. */
const ABAS = [
  { valor: "feed", nome: "Feed", icone: Images },
  { valor: "stories", nome: "Stories", icone: Smartphone },
  { valor: "patrocinado", nome: "Patrocinado", icone: Megaphone },
  { valor: "canal", nome: "Canal do WhatsApp", icone: MessageCircle },
] as const;
type Aba = (typeof ABAS)[number]["valor"];

/**
 * O carrossel e os stories do Instagram, montados com as vagas no ar: escolher e ordenar (a ordem é a do carrossel
 * e da legenda), ver as imagens que o site desenha, copiar a legenda e os links e baixar tudo num .zip. Em Admin ›
 * Vagas do dia (assinatura do Publike, com o patrocinado) e no kit de divulgação (a da empresa). A escolha e a aba
 * ficam no endereço (?v= e ?ver=): recarregar a página não perde nada.
 */
export function CarrosselDoInstagram({
  candidatas,
  iniciais,
  dia,
  agora,
  rotas,
  links,
  nomeDaConta,
  ajudaDaBio,
  doPost,
  abaInicial,
}: {
  candidatas: VagaDoDia[];
  iniciais: string[];
  dia: string;
  agora: number;
  /**
   * de onde vêm as imagens ("/admin/vagas-do-dia/imagem") e o .zip; `anuncio`: o .zip do patrocinado (só no Admin:
   * sem ele, a aba Patrocinado não aparece)
   */
  rotas: { imagens: string; baixar: string; anuncio?: string };
  /**
   * o link da bio e o de cada story (o começo e o fim, em volta do código da vaga); no Admin, os do botão do anúncio
   * (todas as vagas e o de uma vaga)
   */
  links: {
    bio: string;
    story: [string, string];
    fimDosStories?: string;
    patrocinado?: { todas: string; vaga: [string, string] };
    /** no Admin: o começo do link curto de cada vaga no post do canal ("https://publike.org/c/"; sem ele, sem a aba) */
    canal?: string;
  };
  /** no kit: o nome da conta (a legenda diz "X está contratando", e o nome não se repete em cada vaga); sem ele, a
   * legenda é a do Publike ("Vagas do dia em Goiânia e região") */
  nomeDaConta?: string;
  ajudaDaBio?: ReactNode;
  /**
   * Admin › Vagas do dia: o que vai junto no endereço das capas e do .zip (o título, a praça, o período e as áreas,
   * "&titulo=…&cidade=…"), a primeira linha da legenda, as hashtags (com a da área) e o título e o lugar da capa (os
   * textos do anúncio)
   */
  doPost?: { consulta: string; titulo: string; hashtags: string; capa: { titulo: string; lugar: string } };
  /** a aba do endereço (?ver=stories ou patrocinado); sem ela, o feed */
  abaInicial?: string | null;
}) {
  const IMAGENS = rotas.imagens;
  const linkDoStory = (id: string) => `${links.story[0]}${id}${links.story[1]}`;
  const [ordem, setOrdem] = useState<string[]>(iniciais);
  // as imagens seguem a escolha com um respiro: cada clique não pede todas de novo ao servidor
  const [estavel, setEstavel] = useState<string[]>(iniciais);
  useEffect(() => {
    const t = window.setTimeout(() => setEstavel(ordem), 700);
    const url = new URL(window.location.href);
    if (ordem.length) url.searchParams.set("v", ordem.join(","));
    else url.searchParams.delete("v");
    // as vírgulas ficam legíveis no endereço (o servidor lê igual)
    window.history.replaceState(window.history.state, "", url.toString().replace(/%2C/gi, ","));
    return () => window.clearTimeout(t);
  }, [ordem]);

  const comPatrocinado = Boolean(rotas.anuncio && links.patrocinado && doPost);
  const abas = ABAS.filter(
    (a) => (a.valor !== "patrocinado" || comPatrocinado) && (a.valor !== "canal" || Boolean(links.canal)),
  );
  const [aba, setAba] = useState<Aba>(() => abas.find((a) => a.valor === abaInicial)?.valor ?? "feed");
  const trocarAba = (nova: Aba) => {
    setAba(nova);
    const url = new URL(window.location.href);
    if (nova === "feed") url.searchParams.delete("ver");
    else url.searchParams.set("ver", nova);
    window.history.replaceState(window.history.state, "", url.toString().replace(/%2C/gi, ","));
  };

  const porId = useMemo(() => new Map(candidatas.map((v) => [v.id, v])), [candidatas]);
  const escolhidas = ordem.flatMap((id) => porId.get(id) ?? []);
  const outras = candidatas.filter((v) => !ordem.includes(v.id));
  const cheio = ordem.length >= MAX_VAGAS_DO_DIA;
  const nasImagens = estavel.flatMap((id) => porId.get(id) ?? []);
  const total = nasImagens.length;
  const legenda = legendaDoDia(
    escolhidas,
    dia,
    nomeDaConta ? tituloDaEmpresa(nomeDaConta, escolhidas.length) : doPost?.titulo,
    doPost?.hashtags,
  );
  const extra = doPost?.consulta ?? "";
  // o post do canal de vagas no WhatsApp (14/12/2026): as mesmas vagas, na mesma ordem, com o link curto de cada uma
  const doCanal = links.canal
    ? postDoCanal(escolhidas, doPost?.titulo ?? `Vagas do dia em Goiânia e região (${dia})`, (id) => `${links.canal}${id.slice(0, 8)}`)
    : "";
  // os stories: um por vaga ou três por story (a pilha de vagas da inicial do site); só no Admin › Vagas do dia
  const [porStory, setPorStory] = useState<1 | 3>(1);
  // o "1/3" no selo de cada story de três vagas (opcional)
  const [comNumero, setComNumero] = useState(true);
  const semNumero = comNumero ? "" : "&numero=0";
  // o "Arraste para o lado" na capa do carrossel (opcional: postada sozinha, a capa não tem para onde arrastar)
  const [comArraste, setComArraste] = useState(true);
  const semArraste = comArraste ? "" : "&arraste=0";
  const trios = doPost && porStory === 3 ? emTrios(nasImagens) : [];
  const bio = links.bio;

  const tirar = (id: string) => setOrdem((o) => o.filter((x) => x !== id));
  const por = (id: string) =>
    setOrdem((o) => (o.length >= MAX_VAGAS_DO_DIA || o.includes(id) ? o : [...o, id]));
  const mover = (id: string, passo: -1 | 1) =>
    setOrdem((o) => {
      const i = o.indexOf(id);
      const j = i + passo;
      if (i < 0 || j < 0 || j >= o.length) return o;
      const nova = [...o];
      [nova[i], nova[j]] = [nova[j], nova[i]];
      return nova;
    });

  const detalhe = (v: VagaDoDia) =>
    [
      v.regime ? REGIMES[v.regime as Regime]?.selo : null,
      valorDaVagaDoDia(v),
      formatarLugar(v.bairro, v.cidade),
      nomeDaConta
        ? v.quem && v.quem !== nomeDaConta
          ? v.quem === "Empresa confidencial"
            ? v.quem
            : `Para ${v.quem}`
          : null
        : null,
      nomeDaConta ? tempoRelativo(v.criado_em, agora) : null,
    ]
      .filter(Boolean)
      .join(" · ");
  // no admin, numa linha só dela (no celular, o fim da linha de cima some): quem publicou, quando e as curtidas
  // (15/12/2026, Marcelo: "e exibir o nome de quem publicou")
  const quemPublicou = (v: VagaDoDia) => {
    const nome = v.publicou ?? v.quem ?? "Pessoa física";
    if (v.quem === "Empresa confidencial") return `${nome} (confidencial)`;
    return v.quem && v.publicou && v.quem !== v.publicou ? `${nome}, para ${v.quem}` : nome;
  };
  const daConta = (v: VagaDoDia) =>
    nomeDaConta
      ? null
      : [
          quemPublicou(v),
          tempoRelativo(v.criado_em, agora),
          v.curtidas === undefined ? null : v.curtidas === 1 ? "1 curtida" : `${v.curtidas} curtidas`,
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    // no celular, uma coluna que não cresce com os títulos (sem o minmax, a lista passava da tela)
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h3 className="flex items-baseline justify-between gap-2 text-label">
            No carrossel, nesta ordem
            <span className="text-body-sm font-normal text-ink-muted tabular-nums">
              {ordem.length} de {MAX_VAGAS_DO_DIA}
            </span>
          </h3>
          {escolhidas.length === 0 ? (
            <p className="rounded-md border border-dashed border-line-strong px-4 py-6 text-center text-body-sm text-ink-muted">
              Toque em “Pôr” nas vagas abaixo para montar o carrossel.
            </p>
          ) : (
            <ol className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface-100">
              {escolhidas.map((v, i) => (
                <li key={v.id} className="flex items-center gap-2 py-2 pr-1.5 pl-3">
                  <span className="w-6 shrink-0 text-center text-label text-ink-muted tabular-nums">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    {/* a função inteira em até duas linhas: cortada numa só, "Auxiliar de cozi…" não dizia qual era */}
                    <p className="line-clamp-2 text-label break-words">{v.titulo}</p>
                    <p className="truncate text-body-sm text-ink-muted">{detalhe(v)}</p>
                    {daConta(v) && <p className="text-body-sm break-words text-ink-muted">{daConta(v)}</p>}
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => mover(v.id, -1)}
                      disabled={i === 0}
                      className={classesBotao("fantasma", "sm", "px-2")}
                      aria-label={`Subir: ${v.titulo}`}
                    >
                      <ArrowUp aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => mover(v.id, 1)}
                      disabled={i === escolhidas.length - 1}
                      className={classesBotao("fantasma", "sm", "px-2")}
                      aria-label={`Descer: ${v.titulo}`}
                    >
                      <ArrowDown aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => tirar(v.id)}
                      className={classesBotao("fantasma", "sm", "px-2")}
                      aria-label={`Tirar do carrossel: ${v.titulo}`}
                    >
                      <X aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <p className="text-body-sm text-ink-muted">
            As 4 primeiras aparecem na capa (e as 3 primeiras, no patrocinado). Comece pelas que dizem quanto pagam.
          </p>
        </div>

        {outras.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="flex items-baseline justify-between gap-2 text-label">
              Outras vagas do período
              <span className="text-body-sm font-normal text-ink-muted tabular-nums">{outras.length}</span>
            </h3>
            <ul className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface-100">
              {outras.map((v) => (
                <li key={v.id} className="flex items-center gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-label break-words">{v.titulo}</p>
                    <p className="truncate text-body-sm text-ink-muted">{detalhe(v)}</p>
                    {daConta(v) && <p className="text-body-sm break-words text-ink-muted">{daConta(v)}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => por(v.id)}
                    disabled={cheio}
                    className={classesBotao("secundario", "sm", "shrink-0")}
                    aria-label={`Pôr no carrossel: ${v.titulo}`}
                    title={cheio ? `O carrossel tem no máximo ${MAX_VAGAS_DO_DIA} vagas` : undefined}
                  >
                    <Plus aria-hidden />
                    Pôr
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {escolhidas.length > 0 && (
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <a
                href={`${rotas.baixar}?ids=${ordem.join(",")}${extra}${semArraste}${trios.length ? `&stories=3${semNumero}` : ""}`}
                download
                className={classesBotao("primario", "md")}
              >
                <Download aria-hidden />
                Baixar tudo (.zip)
              </a>
              <BotaoCopiar texto={legenda} rotulo="Copiar a legenda" />
            </div>
            <p className="text-body-sm text-ink-muted">
              O .zip traz o carrossel na ordem de postar, os stories (a capa, {trios.length ? "três vagas em cada" : "um por vaga"}{" "}
              e o “mais vagas”){comPatrocinado ? ", o patrocinado nos 3 tamanhos com os textos do anúncio" : ""}, a legenda e
              os links. Tudo em JPG, o formato que o Instagram e o Gerenciador de Anúncios aceitam.
            </p>
          </div>

          <Abas abas={abas} aba={aba} trocar={trocarAba} />

          {aba === "feed" && (
            <div role="tabpanel" id="dia-painel-feed" aria-labelledby="dia-aba-feed" className="flex flex-col gap-6">
              <section aria-labelledby="dia-carrossel" className="flex flex-col gap-3">
                <h3 id="dia-carrossel" className="text-label">
                  Carrossel do feed{" "}
                  <span className="font-normal text-ink-muted">
                    · {total + 2} imagens de 1080 × 1350 (4:5)
                  </span>
                </h3>
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 self-start text-label">
                  <input
                    type="checkbox"
                    checked={comArraste}
                    onChange={(e) => setComArraste(e.target.checked)}
                    className="size-5 accent-[var(--pk-ink)]"
                  />
                  “Arraste para o lado” na capa
                </label>
                <Grade>
                  <Previa
                    src={`${IMAGENS}/capa?ids=${estavel.join(",")}${extra}${semArraste}`}
                    nome="1 · Capa"
                    proporcao="aspect-[4/5]"
                  />
                  {nasImagens.map((v, i) => (
                    <Previa
                      key={`${v.id}-${i}-${total}`}
                      src={`${IMAGENS}/vaga?id=${v.id}&n=${i + 1}&total=${total}`}
                      nome={`${i + 2} · ${v.titulo}`}
                      proporcao="aspect-[4/5]"
                    />
                  ))}
                  <Previa
                    src={`${IMAGENS}/fim?total=${total}`}
                    nome={`${total + 2} · Como se candidatar`}
                    proporcao="aspect-[4/5]"
                  />
                </Grade>
              </section>

              <section aria-labelledby="dia-legenda" className="flex flex-col gap-2">
                {/* o copiar junto da legenda: no celular, o botão do alto fica longe daqui */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id="dia-legenda" className="text-label">
                    Legenda
                  </h3>
                  <BotaoCopiar texto={legenda} rotulo="Copiar a legenda" />
                </div>
                <label htmlFor="dia-legenda-texto" className="sr-only">
                  Legenda pronta
                </label>
                <textarea
                  id="dia-legenda-texto"
                  readOnly
                  rows={10}
                  value={legenda}
                  onFocus={(e) => e.currentTarget.select()}
                  className={`${classesEntrada} resize-y text-body-sm`}
                />
                <p className="text-body-sm text-ink-muted">
                  {legenda.length.toLocaleString("pt-BR")} de 2.200 letras. Os números da lista são os das imagens.
                </p>
              </section>

              <section aria-labelledby="dia-bio" className="flex flex-col gap-2">
                <h3 id="dia-bio" className="text-label">
                  Link da bio
                </h3>
                <label htmlFor="dia-bio-link" className="sr-only">
                  Link da bio
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="dia-bio-link"
                    readOnly
                    value={bio}
                    onFocus={(e) => e.currentTarget.select()}
                    className={`${classesEntrada} min-w-0 flex-1 basis-56 text-body-sm`}
                  />
                  <BotaoCopiar texto={bio} rotulo="Copiar o link" />
                </div>
                {ajudaDaBio && <p className="text-body-sm text-ink-muted">{ajudaDaBio}</p>}
              </section>

              <Passos titulo="Como postar">
                <li>
                  No celular, “Postar” em cada imagem abre o compartilhar: escolha Instagram › Feed. Para o carrossel
                  inteiro, baixe tudo e, no Instagram, toque em + › Post e marque as imagens na ordem dos números (01,
                  02…). Depois, cole a legenda.
                </li>
                <li>Do computador, o Meta Business Suite publica e agenda o carrossel.</li>
                <li>Comente e responda quem perguntar: comentário faz o post chegar a mais gente.</li>
                <li>Mesmo horário todo dia ajuda quem segue a criar o hábito de olhar.</li>
                {comPatrocinado && (
                  <li>
                    Para pagar e alcançar mais gente, use a aba{" "}
                    <button type="button" onClick={() => trocarAba("patrocinado")} className="text-ink underline underline-offset-2">
                      Patrocinado
                    </button>
                    : ela tem as peças nos tamanhos que a Meta aceita.
                  </li>
                )}
              </Passos>
            </div>
          )}

          {aba === "stories" && (
            <div role="tabpanel" id="dia-painel-stories" aria-labelledby="dia-aba-stories" className="flex flex-col gap-3">
              <h3 className="text-label">
                Stories{" "}
                <span className="font-normal text-ink-muted">
                  · a capa, {trios.length ? "três vagas por story" : "um por vaga"} e o “mais vagas”, 1080 × 1920 (9:16)
                </span>
              </h3>
              {doPost && (
                <div role="group" aria-label="Vagas em cada story" className="flex flex-wrap gap-2">
                  {([1, 3] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={porStory === n}
                      onClick={() => setPorStory(n)}
                      className={`min-h-10 rounded-pill border px-3.5 text-label transition-colors ${
                        porStory === n
                          ? "border-ink bg-ink text-surface-100"
                          : "border-line bg-surface-200 text-ink hover:bg-surface-300"
                      }`}
                    >
                      {n === 1 ? "Uma vaga por story" : "3 vagas por story"}
                    </button>
                  ))}
                  {trios.length > 1 && (
                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 px-1 text-label">
                      <input
                        type="checkbox"
                        checked={comNumero}
                        onChange={(e) => setComNumero(e.target.checked)}
                        className="size-5 accent-[var(--pk-ink)]"
                      />
                      Numerar (1/{trios.length}, 2/{trios.length}…)
                    </label>
                  )}
                </div>
              )}
              <p className="text-body-sm text-ink-muted">
                Poste nesta ordem.{" "}
                {trios.length
                  ? "Em cada story, ponha o adesivo Link em cima da seta, com o link de todas as vagas (são três vagas em cada um)."
                  : "Em cada vaga, ponha o adesivo Link em cima da seta, com o link da vaga: ele abre a página onde a pessoa curte. No último, o link de todas as vagas."}{" "}
                A capa não leva link. No celular, “Postar” copia o link e abre o compartilhar: escolha Instagram › Story e
                cole o link no adesivo.
              </p>
              {comPatrocinado && (
                <p className="rounded-md border border-line bg-surface-100 px-3 py-2 text-body-sm text-ink-muted">
                  Story com adesivo de link não pode ser turbinado. Para patrocinar um story, use a peça 9:16 da aba{" "}
                  <button type="button" onClick={() => trocarAba("patrocinado")} className="text-ink underline underline-offset-2">
                    Patrocinado
                  </button>
                  , sem o adesivo: o anúncio ganha o botão sozinho.
                </p>
              )}
              <Grade>
                <Previa
                  src={`${IMAGENS}/story-capa?ids=${estavel.join(",")}${extra}`}
                  nome="Capa"
                  proporcao="aspect-[9/16]"
                />
                {trios.length
                  ? trios.map((t, i) => (
                      <Previa
                        key={t.map((v) => v.id).join()}
                        src={`${IMAGENS}/story-trio?ids=${t.map((v) => v.id).join(",")}&n=${i + 1}&total=${trios.length}${extra}${semNumero}`}
                        nome={`${i + 1} · ${t.length === 1 ? "1 vaga" : `${t.length} vagas`}`}
                        proporcao="aspect-[9/16]"
                        // são três vagas: o adesivo leva a todas
                        copia={{ texto: links.fimDosStories ?? bio, rotulo: "Link", oQue: "o link do adesivo" }}
                      />
                    ))
                  : nasImagens.map((v) => (
                      <Previa
                        key={v.id}
                        src={`${IMAGENS}/story?id=${v.id}`}
                        nome={v.titulo}
                        proporcao="aspect-[9/16]"
                        copia={{ texto: linkDoStory(v.id), rotulo: "Link", oQue: "o link do adesivo" }}
                      />
                    ))}
                <Previa
                  src={`${IMAGENS}/story-fim?total=${total}`}
                  nome="Mais vagas"
                  proporcao="aspect-[9/16]"
                  copia={{ texto: links.fimDosStories ?? bio, rotulo: "Link", oQue: "o link do adesivo" }}
                />
              </Grade>
            </div>
          )}

          {aba === "canal" && links.canal && (
            <div role="tabpanel" id="dia-painel-canal" aria-labelledby="dia-aba-canal" className="flex flex-col gap-6">
              <section aria-labelledby="dia-canal" className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id="dia-canal" className="text-label">
                    Texto do post
                  </h3>
                  <BotaoCopiar texto={doCanal} rotulo="Copiar o texto" />
                </div>
                <label htmlFor="dia-canal-texto" className="sr-only">
                  Texto do post do canal
                </label>
                <textarea
                  id="dia-canal-texto"
                  readOnly
                  rows={12}
                  value={doCanal}
                  onFocus={(e) => e.currentTarget.select()}
                  className={`${classesEntrada} resize-y text-body-sm`}
                />
                <p className="text-body-sm text-ink-muted">
                  Cada vaga vai com o link curto dela. Quem criar a conta por ele aparece em Admin › Campanhas como
                  whatsapp:canal.
                </p>
              </section>
              <section aria-labelledby="dia-canal-capa" className="flex flex-col gap-3">
                <h3 id="dia-canal-capa" className="text-label">
                  Capa <span className="font-normal text-ink-muted">· opcional</span>
                </h3>
                <Grade>
                  <Previa
                    src={`${IMAGENS}/capa?ids=${estavel.join(",")}${extra}&arraste=0`}
                    nome="Capa do post"
                    proporcao="aspect-[4/5]"
                    copia={{ texto: doCanal, rotulo: "Texto", oQue: "o texto do post" }}
                  />
                </Grade>
              </section>
              <Passos titulo="Como postar no canal">
                <li>No celular, abra o canal na aba Atualizações do WhatsApp.</li>
                <li>Com a capa: toque no clipe, escolha a imagem e mande. Em seguida, cole o texto e mande.</li>
                <li>Sem a capa: só cole o texto e mande. O WhatsApp mostra a prévia do primeiro link.</li>
                <li>Um post por dia, no mesmo horário, ajuda quem segue a criar o hábito de olhar.</li>
              </Passos>
            </div>
          )}

          {aba === "patrocinado" && comPatrocinado && doPost && links.patrocinado && rotas.anuncio && (
            <Patrocinado
              vagas={nasImagens}
              ids={estavel}
              imagens={IMAGENS}
              zip={rotas.anuncio}
              extra={extra}
              capa={doPost.capa}
              links={links.patrocinado}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** As abas da tela (o Feed, os Stories e o Patrocinado), com as setas do teclado. */
function Abas({ abas, aba, trocar }: { abas: readonly (typeof ABAS)[number][]; aba: Aba; trocar: (a: Aba) => void }) {
  const lista = useRef<HTMLDivElement>(null);
  const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = abas.findIndex((a) => a.valor === aba);
    const j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? abas.length - 1 : -2;
    if (j === -2) return;
    e.preventDefault();
    const nova = abas[(j + abas.length) % abas.length]!;
    trocar(nova.valor);
    lista.current?.querySelector<HTMLButtonElement>(`#dia-aba-${nova.valor}`)?.focus();
  };
  return (
    <div
      ref={lista}
      role="tablist"
      aria-label="O que postar"
      onKeyDown={teclas}
      className="sem-barra -mx-1 flex overflow-x-auto px-1 sm:mx-0 sm:self-start sm:px-0"
    >
      <div className="inline-flex min-w-max items-center gap-0.5 rounded-pill bg-surface-300 p-0.5">
        {abas.map((item) => {
          const ativa = item.valor === aba;
          const Icone = item.icone;
          return (
            <button
              key={item.valor}
              id={`dia-aba-${item.valor}`}
              type="button"
              role="tab"
              aria-selected={ativa}
              // só a aba aberta tem o painel na página
              aria-controls={ativa ? `dia-painel-${item.valor}` : undefined}
              tabIndex={ativa ? 0 : -1}
              onClick={() => trocar(item.valor)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-pill px-3.5 text-label whitespace-nowrap transition-colors [&_svg]:size-4 [&_svg]:shrink-0 ${
                ativa ? "bg-ink text-surface-100 shadow-card" : "text-ink-muted hover:bg-surface-100/60 hover:text-ink"
              }`}
            >
              <Icone aria-hidden />
              {item.nome}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * O patrocinado (o anúncio da Meta): a peça com as vagas ou com uma vaga, nos três tamanhos que cada lugar do anúncio
 * aceita (feed 4:5, quadrado 1:1 e Stories e Reels 9:16, em JPG), os textos que o Gerenciador de Anúncios pede e o
 * passo a passo para turbinar ou anunciar. Antes, a imagem do story (9:16) no feed e o story com adesivo de link
 * davam "não é compatível".
 */
function Patrocinado({
  vagas,
  ids,
  imagens,
  zip,
  extra,
  capa,
  links,
}: {
  vagas: VagaDoDia[];
  ids: string[];
  imagens: string;
  zip: string;
  extra: string;
  capa: { titulo: string; lugar: string };
  links: { todas: string; vaga: [string, string] };
}) {
  // "dia": o anúncio com as vagas escolhidas; ou o código de uma vaga
  const [peca, setPeca] = useState<string>("dia");
  const vaga = peca === "dia" ? null : (vagas.find((v) => v.id === peca) ?? null);
  const textos: TextosDoAnuncio = vaga
    ? textosDoAnuncioDaVaga(vaga, `${links.vaga[0]}${vaga.id}${links.vaga[1]}`)
    : textosDoAnuncioDoDia(vagas, capa, links.todas);
  const src = (formato: string) =>
    vaga
      ? `${imagens}/anuncio-vaga?id=${vaga.id}&formato=${formato}`
      : `${imagens}/anuncio?ids=${ids.join(",")}&formato=${formato}${extra}`;
  const baixarAs3 = vaga ? `${zip}?id=${vaga.id}` : `${zip}?ids=${ids.join(",")}${extra}`;

  return (
    <div role="tabpanel" id="dia-painel-patrocinado" aria-labelledby="dia-aba-patrocinado" className="flex flex-col gap-6">
      <section aria-labelledby="dia-patrocinado" className="flex flex-col gap-3">
        <h3 id="dia-patrocinado" className="text-label">
          Patrocinado <span className="font-normal text-ink-muted">· a mesma peça nos 3 tamanhos da Meta, em JPG</span>
        </h3>
        <p className="text-body-sm text-ink-muted">
          Para turbinar no Instagram ou anunciar no Gerenciador de Anúncios. Cada lugar do anúncio aceita um formato: o
          feed do Instagram só vai de 1,91:1 até 4:5 (a imagem do story, 9:16, é recusada ali) e story com adesivo de link
          não pode ser turbinado. Estas peças não falam em “link da bio” (o anúncio tem o botão) e, no 9:16, deixam livres
          as bordas que o Instagram cobre.
        </p>
        <label className="flex max-w-md flex-col gap-1 text-label" htmlFor="dia-peca-do-anuncio">
          O que patrocinar
          <select
            id="dia-peca-do-anuncio"
            value={vaga ? vaga.id : "dia"}
            onChange={(e) => setPeca(e.target.value)}
            className={`${classesEntrada} font-normal`}
          >
            <option value="dia">
              {vagas.length === 1 ? "A vaga escolhida (resumo)" : `As ${vagas.length} vagas (as 3 primeiras na imagem)`}
            </option>
            {vagas.map((v, i) => (
              <option key={v.id} value={v.id}>
                {`Só a vaga ${i + 1}: ${v.titulo}`}
              </option>
            ))}
          </select>
        </label>
        {/* as três de pé na mesma linha de base: os botões ficam alinhados, mesmo com alturas diferentes */}
        <div className="grid grid-cols-2 items-end gap-x-3 gap-y-4 sm:grid-cols-3">
          {FORMATOS_DO_ANUNCIO.map((f) => (
            <Previa
              key={`${peca}-${f.valor}`}
              src={src(f.valor)}
              nome={`${f.nome} · ${f.proporcao}`}
              detalhe={f.curto}
              proporcao={f.valor === "feed" ? "aspect-[4/5]" : f.valor === "quadrado" ? "aspect-square" : "aspect-[9/16]"}
              copia={{ texto: textos.principal, rotulo: "Texto", oQue: "o texto do anúncio" }}
              soNoPostar
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={baixarAs3} download className={classesBotao("primario", "md")}>
            <Download aria-hidden />
            Baixar os 3 tamanhos (.zip)
          </a>
        </div>
      </section>

      <section aria-labelledby="dia-textos-do-anuncio" className="flex flex-col gap-3">
        <h3 id="dia-textos-do-anuncio" className="text-label">
          Textos do anúncio
        </h3>
        <TextoParaCopiar
          id="dia-anuncio-principal"
          nome="Texto principal"
          ajuda="Também é a legenda do post que você vai turbinar."
          texto={textos.principal}
          linhas={3}
        />
        <TextoParaCopiar id="dia-anuncio-titulo" nome="Título" texto={textos.titulo} />
        <TextoParaCopiar id="dia-anuncio-descricao" nome="Descrição" texto={textos.descricao} />
        <TextoParaCopiar
          id="dia-anuncio-link"
          nome="Link do botão"
          ajuda="Destino Site, botão Saiba mais. Quem criar a conta por ele aparece em Admin › Campanhas como meta-ads:patrocinado."
          texto={textos.link}
        />
      </section>

      <Passos titulo="Turbinar no Instagram" aberto>
        <li>
          No celular, toque em “Postar” na peça Feed (4:5) e escolha Instagram › Feed. Poste como imagem única (o
          “Postar” já copia o texto principal: cole na legenda).
        </li>
        <li>
          No post, toque em Turbinar. Destino: seu site, com o link do botão, ou mensagens no WhatsApp. Se a Meta
          perguntar, marque a categoria especial Emprego.
        </li>
        <li>
          Para um story patrocinado, poste a peça Stories e Reels (9:16) sem adesivo de link e turbine. Story com adesivo
          de link, enquete ou música não pode ser turbinado.
        </li>
      </Passos>
      <Passos titulo="No Gerenciador de Anúncios" aberto>
        <li>
          Anúncio de imagem única: suba a Feed (4:5) e a Stories e Reels (9:16). A de feed vai nos feeds; a 9:16, em
          Stories, Status e Reels. Nunca a 9:16 no feed: ali a Meta recusa essa proporção.
        </li>
        <li>O Quadrado (1:1) serve no carrossel de anúncio, no Marketplace, na coluna da direita e na pesquisa.</li>
        <li>Cole o texto principal, o título e a descrição daqui. As vagas mudam: troque a imagem quando elas saírem do ar.</li>
      </Passos>
    </div>
  );
}

/** Um texto do anúncio, para ver e copiar. */
function TextoParaCopiar({
  id,
  nome,
  texto,
  ajuda,
  linhas = 1,
}: {
  id: string;
  nome: string;
  texto: string;
  ajuda?: string;
  linhas?: number;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-label">
          {nome} <span className="font-normal text-ink-muted tabular-nums">· {texto.length} letras</span>
        </label>
        <BotaoCopiar texto={texto} rotulo="Copiar" />
      </div>
      {linhas > 1 ? (
        <textarea
          id={id}
          readOnly
          rows={linhas}
          value={texto}
          onFocus={(e) => e.currentTarget.select()}
          className={`${classesEntrada} resize-y text-body-sm`}
        />
      ) : (
        <input
          id={id}
          readOnly
          value={texto}
          onFocus={(e) => e.currentTarget.select()}
          className={`${classesEntrada} text-body-sm`}
        />
      )}
      {ajuda && <p className="text-body-sm text-ink-muted">{ajuda}</p>}
    </div>
  );
}

/** O passo a passo de cada aba, fechado (ou aberto, no patrocinado: é ali que a Meta recusava). */
function Passos({ titulo, aberto = false, children }: { titulo: string; aberto?: boolean; children: ReactNode }) {
  return (
    <details open={aberto} className="group rounded-md border border-line bg-surface-100">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2 text-label marker:hidden">
        {titulo}
        <ArrowDown aria-hidden className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <ol className="flex list-decimal flex-col gap-1.5 border-t border-line px-4 py-3 pl-8 text-body-sm text-ink-muted">
        {children}
      </ol>
    </details>
  );
}

/** As prévias lado a lado: 2 no celular, 3 no computador (maiores que as 4 de antes, que mal dava para ler). */
function Grade({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 items-start gap-x-3 gap-y-4 sm:grid-cols-3">{children}</div>;
}

function Previa({
  src,
  nome,
  detalhe,
  proporcao,
  copia,
  soNoPostar = false,
}: {
  src: string;
  nome: string;
  /** embaixo do nome, onde a peça vai (o patrocinado) */
  detalhe?: string;
  proporcao: string;
  /** o que o "Postar" copia antes de abrir o compartilhar (o link do adesivo, o texto do anúncio) */
  copia?: { texto: string; rotulo: string; oQue: string };
  /** o que se copia vai só no "Postar" (o texto do anúncio tem o próprio botão de copiar, embaixo) */
  soNoPostar?: boolean;
}) {
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <a
        href={src}
        target="_blank"
        rel="noopener"
        className={`block overflow-hidden rounded-md border border-line bg-surface-300 ${proporcao}`}
        aria-label={`Ver a imagem: ${nome}`}
      >
        {/* desenhada na hora pelo servidor (as vagas de agora), sem passar pelo otimizador */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      </a>
      <figcaption className="flex min-w-0 flex-col gap-1.5">
        <span className="truncate text-body-sm" title={nome}>
          {nome}
        </span>
        {detalhe && <span className="text-body-sm text-ink-muted">{detalhe}</span>}
        <div className="flex flex-col gap-1.5">
          <PostarNoCelular src={src} nome={nome} copia={copia} />
          <a href={`${src}&baixar=1`} download className={classesBotao("secundario", "sm", "w-full")}>
            <Download aria-hidden />
            Baixar
          </a>
          {copia && !soNoPostar && <BotaoCopiarLargo texto={copia.texto} rotulo={copia.rotulo} />}
        </div>
      </figcaption>
    </figure>
  );
}

/** O copiar da prévia, da largura dela (os botões ficam um embaixo do outro). */
function BotaoCopiarLargo({ texto, rotulo }: { texto: string; rotulo: string }) {
  return (
    <span className="flex [&>button]:w-full">
      <BotaoCopiar texto={texto} rotulo={rotulo} />
    </span>
  );
}

/** O celular sabe mandar imagem para outro app (o Instagram) pelo compartilhar do aparelho. */
function compartilhaImagem() {
  try {
    return (
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [new File([new Uint8Array(1)], "teste.jpg", { type: "image/jpeg" })] })
    );
  } catch {
    return false;
  }
}

/** "1 · Capa" → "1-capa.jpg", com a extensão do que o servidor mandou (JPG; PNG só sem o sharp lá). */
function nomeDoArquivo(nome: string, tipo: string) {
  const base = nome.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").toLowerCase() || "imagem";
  return `${base}.${tipo === "image/png" ? "png" : "jpg"}`;
}

/**
 * No celular, "Postar": copia o que a imagem pede (o link do adesivo do story, o texto do anúncio) e abre o
 * compartilhar do aparelho com a imagem (escolha o Instagram). Sem o compartilhar com arquivo (o computador), não
 * aparece. A imagem é desenhada na hora: se ela demorar e o aparelho não deixar abrir o compartilhar depois da espera,
 * o botão pede um segundo toque, já com a imagem pronta.
 */
function PostarNoCelular({ src, nome, copia }: { src: string; nome: string; copia?: { texto: string; oQue: string } }) {
  const [pode, setPode] = useState(false);
  const [estado, setEstado] = useState<"pronto" | "carregando" | "de-novo">("pronto");
  const [arquivo, setArquivo] = useState<{ src: string; f: File } | null>(null);
  useEffect(() => {
    // depois de montar: no servidor e no 1º desenho, sem o botão (o mesmo HTML dos dois lados)
    const t = window.setTimeout(() => setPode(compartilhaImagem()), 0);
    return () => window.clearTimeout(t);
  }, []);
  if (!pode) return null;

  async function compartilhar(f: File) {
    try {
      await navigator.share({ files: [f] });
      setEstado("pronto");
    } catch (e) {
      // sem a permissão do toque (a imagem demorou): o próximo toque abre na hora
      setEstado(e instanceof DOMException && e.name === "NotAllowedError" ? "de-novo" : "pronto");
    }
  }

  async function postar() {
    if (copia) navigator.clipboard?.writeText(copia.texto).catch(() => {});
    // a imagem guardada vale para o mesmo endereço (a escolha das vagas muda o endereço)
    if (arquivo?.src === src) return compartilhar(arquivo.f);
    setEstado("carregando");
    try {
      const r = await fetch(src, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const blob = await r.blob();
      const tipo = blob.type || "image/jpeg";
      const f = new File([blob], nomeDoArquivo(nome, tipo), { type: tipo });
      setArquivo({ src, f });
      await compartilhar(f);
    } catch {
      setEstado("pronto");
    }
  }

  return (
    <button
      type="button"
      onClick={postar}
      disabled={estado === "carregando"}
      className={classesBotao("primario", "sm", "w-full")}
      aria-label={`Postar: ${nome}${copia ? ` (copia ${copia.oQue})` : ""}`}
    >
      <Share2 aria-hidden />
      {estado === "carregando" ? "Abrindo…" : estado === "de-novo" ? "Toque para postar" : "Postar"}
    </button>
  );
}
