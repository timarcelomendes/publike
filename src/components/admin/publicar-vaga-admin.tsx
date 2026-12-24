"use client";

import { Check, ClipboardPaste, Copy, ImageUp, Layers, Link2, Sparkles, X } from "lucide-react";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type ComponentProps } from "react";
import { FormAnuncio, type ValoresAnuncio } from "@/components/form-anuncio";
import { publicarVariasEmNomeDe, type OutraVaga, type ResultadoVarias } from "@/lib/acoes/admin-contas";
import {
  importarVagasDaGupyEmNomeDe,
  listarVagasDaGupyDaConta,
  puxarVagaDoLink,
  type VagaPuxada,
} from "@/lib/acoes/admin-candidatura";
import { linkLimpoDaGupy, paginaDeVagasDaGupy } from "@/lib/gupy";
import type { ListaParaImportar } from "@/lib/importar-gupy";
import { ImportarDaGupy } from "../anuncio/importar-da-gupy";
import { importarVagas } from "@/lib/acoes/admin-importar";
import type { VagaImportada } from "@/lib/ia/importar-vaga";
import { Aviso, Selo } from "../ui/basicos";
import { Botao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";

// Admin › Publicar vaga em nome de uma conta: antes do formulário, três atalhos. "Importar com a
// IA" lê a foto de um anúncio (ou o texto colado) e preenche o formulário; com várias vagas na
// mesma foto, elas ficam numa lista (guardada nesta aba do navegador, para publicar uma depois da
// outra). "Copiar uma vaga" traz uma vaga já publicada (desta conta ou de qualquer outra). "Puxar do
// link" lê a vaga da Gupy e preenche com a candidatura no site da empresa; com o link da página de vagas
// da empresa, lista todas para publicar as escolhidas de uma vez (claude/plano-candidatura-no-site-da-empresa.md).

export type VagaDaConta = { id: string; titulo: string; situacao: string; bairro: string | null };

type Importacao = { vagas: VagaImportada[]; usadas: number[] };

const LADO_MAXIMO = 1800;
const BYTES_MAXIMOS = 900 * 1024;
/** as fotos do mesmo anúncio (o carrossel do post, 19/12/2026), lidas juntas como uma vaga só */
const FOTOS_MAXIMAS = 4;

/**
 * Diminui a foto no navegador e manda em JPEG. O servidor aceita até ~1 MB por envio: com várias fotos, cada uma fica
 * com a sua parte.
 */
async function encolher(arquivo: File, bytesMaximos = BYTES_MAXIMOS): Promise<File> {
  const bitmap = await createImageBitmap(arquivo);
  let lado = LADO_MAXIMO;
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    if (blob && (blob.size <= bytesMaximos || tentativa === 5)) {
      return new File([blob], "anuncio.jpg", { type: "image/jpeg" });
    }
    lado = Math.round(lado * 0.75);
  }
  return arquivo;
}

const plural = (n: number) => (n === 1 ? "1 vaga da lista" : `${n} vagas da lista`);

/** A vaga lida pela IA no lugar dos campos do formulário (o lugar da conta fica, se a foto não disser). */
function aplicarImportada(v: VagaImportada, base: ValoresAnuncio, agencia: boolean): ValoresAnuncio {
  return {
    ...base,
    id: undefined,
    tipo: "vaga",
    titulo: v.titulo,
    descricao: v.descricao,
    categoria: v.categoria,
    regime: v.regime,
    pagamento_valor: v.pagamento_valor,
    pagamento_ate: v.pagamento_ate,
    pagamento_unidade: v.pagamento_unidade,
    combinar: v.pagamento_valor == null,
    vagas: v.vagas,
    beneficios: null,
    beneficios_lista: v.beneficios_lista,
    beneficios_extras: v.beneficios_extras,
    escolaridade_minima: v.escolaridade_minima,
    experiencia: v.experiencia,
    cnh: v.cnh,
    jornada: v.jornada,
    horario: null,
    horario_detalhe: v.horario_detalhe,
    bairro: v.bairro ?? base.bairro,
    // outro bairro: o ponto do mapa da conta não vale mais
    ...(v.bairro && v.bairro !== base.bairro ? { lat: null, lng: null, cep: null, endereco: null } : {}),
    contratante: agencia ? (v.contratante ?? base.contratante ?? null) : base.contratante,
  };
}

export function PublicarVagaAdmin({
  contaId,
  inicial,
  copiada,
  vagasDaConta,
  ia,
  linkGupyInicial = null,
  aoLerVaga,
  publicarVarias = (dados, outras) => publicarVariasEmNomeDe(contaId, dados, outras),
  depoisDeTodas = (n) => `/admin/usuarios/${contaId}?publicadas=${n}`,
  ...form
}: {
  contaId: string;
  inicial: ValoresAnuncio;
  /** a vaga copiada (título e de quem), quando o formulário veio preenchido por ela */
  copiada: { titulo: string; de: string } | null;
  vagasDaConta: VagaDaConta[];
  ia: boolean;
  /** a página de vagas da Gupy que veio do convite: o "Puxar do link" começa com ela e já busca a lista */
  linkGupyInicial?: string | null;
  /** a vaga que a IA leu e foi para o formulário (a vaga vista usa o WhatsApp e a empresa do anúncio) */
  aoLerVaga?: (vaga: VagaImportada) => void;
  /** o "Publicar todas de uma vez" (a vaga vista publica todas com a fonte do alto) e para onde vai depois */
  publicarVarias?: (dados: FormData, outras: OutraVaga[]) => Promise<ResultadoVarias>;
  depoisDeTodas?: (publicadas: number) => string;
} & Omit<ComponentProps<typeof FormAnuncio>, "inicial" | "ia">) {
  const agencia = Boolean(form.agencia);
  const chave = `publike_admin_importadas_${contaId}`;
  const [valores, setValores] = useState(inicial);
  const [versao, setVersao] = useState(0);
  const [importacao, setImportacao] = useState<Importacao | null>(null);
  const [usando, setUsando] = useState<number | null>(null);
  const [lendo, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [fotos, setFotos] = useState<{ arquivo: File; previa: string }[]>([]);
  const [texto, setTexto] = useState("");
  const campoFoto = useRef<HTMLInputElement>(null);
  const idTexto = useId();
  // "Puxar do link": a vaga lida da Gupy (o que conferir) ou o erro
  const [linkGupy, setLinkGupy] = useState(linkGupyInicial ?? "");
  const [puxando, iniciarPuxar] = useTransition();
  const [puxada, setPuxada] = useState<VagaPuxada | null>(null);
  const [erroPuxar, setErroPuxar] = useState<string | null>(null);
  // o link da página de vagas da empresa: a lista de todas, para publicar de uma vez
  const [listaGupy, setListaGupy] = useState<Extract<ListaParaImportar, { ok: true }> | null>(null);
  const [vezDaLista, setVezDaLista] = useState(0);

  function puxar() {
    setErroPuxar(null);
    const pagina = !linkLimpoDaGupy(linkGupy) && paginaDeVagasDaGupy(linkGupy);
    iniciarPuxar(async () => {
      if (pagina) {
        const lista = await listarVagasDaGupyDaConta(contaId, linkGupy);
        if (!lista.ok) {
          setErroPuxar(lista.erro);
          return;
        }
        setListaGupy(lista);
        setVezDaLista((n) => n + 1);
        requestAnimationFrame(() =>
          document.getElementById("vagas-da-gupy")?.scrollIntoView({ behavior: "smooth", block: "start" }),
        );
        return;
      }
      const r = await puxarVagaDoLink(linkGupy);
      if (!r.ok) {
        setErroPuxar(r.erro);
        return;
      }
      setPuxada(r.vaga);
      setUsando(null);
      setValores({ ...inicial, ...r.vaga.campos });
      setVersao((n) => n + 1);
      requestAnimationFrame(() => document.getElementById("formulario-vaga")?.scrollIntoView({ behavior: "smooth" }));
    });
  }

  // veio do convite com a página de vagas da Gupy: a lista é buscada uma vez, ao abrir
  const buscouDoConvite = useRef(false);
  useEffect(() => {
    if (!linkGupyInicial || buscouDoConvite.current) return;
    buscouDoConvite.current = true;
    puxar();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir, com o link que veio do convite
  }, [linkGupyInicial]);

  // as vagas que sobraram de uma foto com várias (depois de publicar uma, a página volta aqui)
  useEffect(() => {
    try {
      const guardada = window.sessionStorage.getItem(chave);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lido do navegador depois de montar
      if (guardada) setImportacao(JSON.parse(guardada) as Importacao);
    } catch {
      // sem armazenamento: a lista some ao sair da página
    }
  }, [chave]);

  function guardar(i: Importacao | null) {
    setImportacao(i);
    try {
      if (i && i.usadas.length < i.vagas.length) window.sessionStorage.setItem(chave, JSON.stringify(i));
      else window.sessionStorage.removeItem(chave);
    } catch {
      // sem armazenamento: fica só nesta tela
    }
  }

  function escolherFotos(arquivos: (File | null | undefined)[]) {
    const novas = arquivos.filter((a): a is File => Boolean(a?.type.startsWith("image/")));
    if (!novas.length) return;
    setErro(null);
    setFotos((antigas) => {
      const cabem = novas.slice(0, Math.max(0, FOTOS_MAXIMAS - antigas.length));
      if (cabem.length < novas.length) setErro(`Até ${FOTOS_MAXIMAS} fotos do mesmo anúncio.`);
      return [...antigas, ...cabem.map((arquivo) => ({ arquivo, previa: URL.createObjectURL(arquivo) }))];
    });
    if (campoFoto.current) campoFoto.current.value = "";
  }

  function tirarFoto(i: number) {
    setFotos((antigas) => {
      URL.revokeObjectURL(antigas[i].previa);
      return antigas.filter((_, j) => j !== i);
    });
  }

  function usar(i: number, lista: Importacao) {
    setValores(aplicarImportada(lista.vagas[i], inicial, agencia));
    aoLerVaga?.(lista.vagas[i]);
    setVersao((n) => n + 1);
    setUsando(i);
    guardar(lista);
    requestAnimationFrame(() => document.getElementById("formulario-vaga")?.scrollIntoView({ behavior: "smooth" }));
  }

  function ler() {
    setErro(null);
    iniciar(async () => {
      const dados = new FormData();
      for (const f of fotos) dados.append("imagem", await encolher(f.arquivo, BYTES_MAXIMOS / fotos.length));
      dados.set("texto", texto);
      const r = await importarVagas(dados);
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      const nova = { vagas: r.vagas, usadas: [] };
      guardar(nova);
      if (r.vagas.length === 1) usar(0, nova);
      else setUsando(null);
    });
  }

  const vagaEmUso = importacao && usando !== null ? importacao.vagas[usando] : null;

  // "Publicar todas de uma vez": a do formulário e as que ainda não foram publicadas da lista
  const router = useRouter();
  const [publicando, iniciarTodas] = useTransition();
  const [resultadoTodas, setResultadoTodas] = useState<string | null>(null);
  const faltam =
    importacao && usando !== null
      ? importacao.vagas.map((v, i) => ({ v, i })).filter(({ i }) => i !== usando && !importacao.usadas.includes(i))
      : [];
  const salarios = new Set(importacao?.vagas.map((v) => `${v.pagamento_valor ?? ""}-${v.pagamento_ate ?? ""}`));

  function publicarTodas() {
    const form = document.querySelector<HTMLFormElement>("#formulario-vaga form");
    if (!form || !importacao || usando === null) return;
    setResultadoTodas(null);
    const dados = new FormData(form);
    iniciarTodas(async () => {
      const r = await publicarVarias(
        dados,
        faltam.map(({ v }) => ({ titulo: v.titulo, descricao: v.descricao, categoria: v.categoria, vagas: v.vagas })),
      );
      if (!r.ok) {
        setResultadoTodas(
          r.campos?.length
            ? `A vaga do formulário não passou: confira ${r.campos.join(", ")}. Dica: clique em “Publicar” no formulário para ver os campos marcados.`
            : r.erro,
        );
        return;
      }
      if (r.falhas.length) {
        // as que deram certo saem da lista; as que falharam ficam para publicar uma a uma
        const falharam = new Set(r.falhas.map((f) => f.titulo));
        const usadas = importacao.vagas
          .map((_, i) => i)
          .filter((i) => !falharam.has(importacao.vagas[i].titulo || "Vaga sem título"));
        guardar({ ...importacao, usadas });
        setUsando(null);
        setResultadoTodas(
          `${r.publicadas} publicadas. Não deu: ${r.falhas.map((f) => `${f.titulo} (${f.erro})`).join("; ")}. Elas ficaram na lista.`,
        );
        return;
      }
      guardar(null);
      router.push(depoisDeTodas(r.publicadas));
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-2">
        {ia && (
          <section
            aria-labelledby="importar-titulo"
            className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4"
            // colar um print (Ctrl+V) em qualquer lugar do quadro
            onPaste={(e) => {
              const itens = [...e.clipboardData.items].filter((x) => x.type.startsWith("image/"));
              if (itens.length) {
                e.preventDefault();
                escolherFotos(itens.map((x) => x.getAsFile()));
              }
            }}
          >
            <h3 id="importar-titulo" className="flex items-center gap-2 text-h3">
              <Sparkles aria-hidden className="size-5 text-terra-text" />
              Importar com a IA
            </h3>
            <p className="text-body-sm text-ink-muted">
              Foto do cartaz, post do Instagram ou print do WhatsApp (ou cole o texto). Com o anúncio em mais de uma
              imagem, mande até {FOTOS_MAXIMAS}: a IA lê juntas. Ela preenche o formulário; você confere e publica.
            </p>
            <input
              ref={campoFoto}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Fotos do anúncio"
              multiple
              onChange={(e) => escolherFotos([...(e.target.files ?? [])])}
            />
            {fotos.length > 0 && (
              <ul className="flex flex-wrap items-start gap-3" aria-label="Fotos escolhidas">
                {fotos.map((f, i) => (
                  <li key={f.previa} className="flex flex-col items-start gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) */}
                    <img
                      src={f.previa}
                      alt={`Foto ${i + 1} escolhida`}
                      className="max-h-40 rounded-md border border-line object-contain"
                    />
                    <Botao tamanho="sm" variante="fantasma" onClick={() => tirarFoto(i)}>
                      <X aria-hidden />
                      Tirar
                    </Botao>
                  </li>
                ))}
              </ul>
            )}
            {fotos.length < FOTOS_MAXIMAS && (
              <button
                type="button"
                onClick={() => campoFoto.current?.click()}
                className={`flex ${fotos.length ? "min-h-14" : "min-h-24"} flex-col items-center justify-center gap-1 rounded-md border border-dashed border-line-strong px-4 text-label text-ink-muted hover:border-ink hover:text-ink`}
              >
                <ImageUp aria-hidden className="size-6" />
                {fotos.length ? "Pôr mais uma foto do mesmo anúncio" : "Escolher as fotos"}
                <span className="text-body-sm font-normal">ou cole um print aqui (Ctrl+V)</span>
              </button>
            )}
            <label htmlFor={idTexto} className="flex items-center gap-1.5 text-label">
              <ClipboardPaste aria-hidden className="size-4 text-ink-muted" />
              Texto do anúncio <span className="font-normal text-ink-muted">(opcional)</span>
            </label>
            <textarea
              id={idTexto}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={3}
              maxLength={6000}
              placeholder="Cole aqui a mensagem do WhatsApp ou a legenda do post"
              className={classesEntrada}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Botao variante="primario" onClick={ler} disabled={lendo || (!fotos.length && texto.trim().length < 20)}>
                <Sparkles aria-hidden />
                {lendo ? "Lendo… (até 1 minuto)" : "Ler com a IA"}
              </Botao>
            </div>
            {erro && (
              <p role="alert" className="text-body-sm text-danger">
                {erro}
              </p>
            )}
          </section>
        )}

        <section
          aria-labelledby="copiar-titulo"
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4"
        >
          <h3 id="copiar-titulo" className="flex items-center gap-2 text-h3">
            <Copy aria-hidden className="size-5 text-terra-text" />
            Copiar uma vaga
          </h3>
          {vagasDaConta.length > 0 ? (
            <ul aria-label="Vagas desta conta" className="flex flex-col divide-y divide-line">
              {vagasDaConta.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-label">{v.titulo}</span>
                    <span className="block text-body-sm text-ink-muted">
                      {v.situacao}
                      {v.bairro ? ` · ${v.bairro}` : ""}
                    </span>
                  </span>
                  <Link
                    href={`/admin/usuarios/${contaId}/publicar?copiar=${v.id}#formulario-vaga`}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md border border-line-strong px-3 text-label hover:bg-surface-300"
                  >
                    <Copy aria-hidden className="size-4" />
                    Copiar
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-sm text-ink-muted">Esta conta ainda não tem vaga publicada.</p>
          )}
          <form action={`/admin/usuarios/${contaId}/publicar`} className="flex flex-col gap-2">
            <label htmlFor="copiar-link" className="text-label">
              Ou cole o link de qualquer vaga do Publike
            </label>
            <div className="flex gap-2">
              <input
                id="copiar-link"
                name="copiar"
                required
                placeholder="https://publike.com.br/anuncio/…"
                className={classesEntrada}
              />
              <Botao type="submit">Copiar</Botao>
            </div>
          </form>
        </section>

        <section
          aria-labelledby="puxar-titulo"
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4"
        >
          <h3 id="puxar-titulo" className="flex items-center gap-2 text-h3">
            <Link2 aria-hidden className="size-5 text-terra-text" />
            Puxar do link da Gupy
          </h3>
          <p className="text-body-sm text-ink-muted">
            Com o link de uma vaga, o Publike lê o título, a cidade, o endereço, o tipo, o modelo e a descrição e preenche
            o formulário. Com o link da página de vagas da empresa (https://empresa.gupy.io), aparecem todas, para
            publicar de uma vez. As vagas saem com o botão “Candidatar no site da empresa”. Só com as vagas que a
            empresa autorizou.
          </p>
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              puxar();
            }}
          >
            <label htmlFor="puxar-link" className="sr-only">
              Link da vaga ou da página de vagas na Gupy
            </label>
            <div className="flex gap-2">
              <input
                id="puxar-link"
                value={linkGupy}
                onChange={(e) => setLinkGupy(e.target.value)}
                required
                inputMode="url"
                spellCheck={false}
                placeholder="https://empresa.gupy.io ou …/jobs/1234567"
                className={classesEntrada}
              />
              <Botao type="submit" variante="primario" disabled={puxando || !linkGupy.trim()}>
                {puxando ? "Lendo…" : "Puxar"}
              </Botao>
            </div>
          </form>
          {erroPuxar && (
            <p role="alert" className="text-body-sm text-danger">
              {erroPuxar}
            </p>
          )}
        </section>
      </div>

      {listaGupy && (
        <section
          id="vagas-da-gupy"
          aria-label="Vagas da página da Gupy"
          className="flex scroll-mt-24 flex-col gap-3 rounded-lg border border-line p-4"
        >
          <ImportarDaGupy
            key={vezDaLista}
            listaInicial={listaGupy}
            listar={listarVagasDaGupyDaConta.bind(null, contaId)}
            importar={importarVagasDaGupyEmNomeDe.bind(null, contaId)}
            depois={{ href: `/admin/usuarios/${contaId}`, rotulo: "Ver a conta" }}
            equipe
          />
        </section>
      )}

      {importacao && importacao.vagas.length > 1 && (
        <section aria-labelledby="importadas-titulo" className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="importadas-titulo" className="text-h3">
              {importacao.vagas.length} vagas no anúncio
            </h3>
            <Botao tamanho="sm" variante="fantasma" onClick={() => guardar(null)}>
              Limpar a lista
            </Botao>
          </div>
          <p className="text-body-sm text-ink-muted">
            Escolha uma, confira e publique. Depois de publicar, volte em “Publicar vaga” para a próxima: a lista fica
            guardada nesta aba.
          </p>
          <ul className="flex flex-col gap-2">
            {importacao.vagas.map((v, i) => {
              const usada = importacao.usadas.includes(i);
              return (
                <li
                  key={i}
                  className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 ${usando === i ? "border-ink" : "border-line"}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-label">{v.titulo || "Vaga sem título"}</span>
                    <span className="block text-body-sm text-ink-muted">
                      {v.vagas > 1 ? `${v.vagas} vagas · ` : ""}
                      {v.pagamento_valor
                        ? v.pagamento_valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                        : "salário a combinar"}
                      {usada && usando !== i ? " · já publicada" : ""}
                    </span>
                  </span>
                  {usando === i ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-label text-cerrado-text">
                      <Check aria-hidden className="size-4" />
                      No formulário
                    </span>
                  ) : (
                    <Botao tamanho="sm" onClick={() => usar(i, importacao)}>
                      Usar esta
                    </Botao>
                  )}
                </li>
              );
            })}
          </ul>
          {faltam.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-md border-2 border-terra bg-terra-soft p-3">
              <p className="flex flex-wrap items-center gap-2 text-label">
                <Selo variante="novo" desde="2026-11-18">Novo</Selo>
                Publicar todas de uma vez
              </p>
              <p className="text-body-sm">
                Sai a vaga do formulário e mais {plural(faltam.length)}. O salário, os benefícios, o horário, o endereço
                e o contato do formulário valem para todas; de cada uma mudam o título, a descrição, a categoria e
                quantas pessoas.
              </p>
              {salarios.size > 1 && (
                <p className="text-body-sm text-terra-text">
                  Atenção: a IA leu salários diferentes entre as vagas. Todas vão sair com o salário do formulário.
                </p>
              )}
              <div>
                <Botao variante="primario" onClick={publicarTodas} disabled={publicando}>
                  <Layers aria-hidden />
                  {publicando ? "Publicando…" : `Publicar as ${faltam.length + 1} vagas`}
                </Botao>
              </div>
              {resultadoTodas && (
                <p role="alert" className="text-body-sm text-danger">
                  {resultadoTodas}
                </p>
              )}
            </div>
          ) : (
            usando === null &&
            importacao.usadas.length < importacao.vagas.length && (
              <p className="text-body-sm text-ink-muted">
                Para publicar todas de uma vez: clique em “Usar esta” na primeira, confira o formulário (endereço,
                salário, horário) e volte aqui.
              </p>
            )
          )}
        </section>
      )}

      <div
        id="formulario-vaga"
        className="flex scroll-mt-24 flex-col gap-4"
        // ao mandar publicar, a vaga da foto conta como usada (a lista guarda as que faltam)
        onSubmitCapture={() => {
          if (importacao && usando !== null && !importacao.usadas.includes(usando)) {
            const nova = { ...importacao, usadas: [...importacao.usadas, usando] };
            // depois do envio: mexer na tela no meio dele redesenharia o formulário antes de ler os campos
            window.setTimeout(() => guardar(nova), 0);
          }
        }}
      >
        {puxada && usando === null ? (
          <Aviso
            tipo={puxada.avisos.length ? "alerta" : "info"}
            titulo={`Lido da Gupy${puxada.empresa ? ` (${puxada.empresa})` : ""}: confira antes de publicar`}
          >
            {puxada.avisos.length > 0 ? (
              <ul className="mt-1 list-disc pl-5">
                {puxada.avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            ) : (
              "Confira o título, o bairro, a categoria e o salário (a Gupy quase nunca mostra: ficou a combinar)."
            )}
          </Aviso>
        ) : vagaEmUso ? (
          <Aviso tipo="info" titulo="Preenchido pela IA: confira antes de publicar">
            {vagaEmUso.conferir.length > 0 ? (
              <ul className="mt-1 list-disc pl-5">
                {vagaEmUso.conferir.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            ) : (
              "Confira o título, o salário, o bairro e a categoria."
            )}
          </Aviso>
        ) : (
          copiada && (
            <Aviso tipo="info" titulo={`Copiada de “${copiada.titulo}”`}>
              De {copiada.de}. Mude o que precisar (o bairro, o salário, quantas vagas) e publique: sai uma vaga nova.
            </Aviso>
          )
        )}
        <FormAnuncio key={versao} inicial={valores} ia={ia} {...form} />
      </div>
    </div>
  );
}
