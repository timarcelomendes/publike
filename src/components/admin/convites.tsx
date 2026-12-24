"use client";

import {
  Copy,
  Download,
  ExternalLink,
  FileUp,
  ImageIcon,
  Pencil,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Share2,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react";
import Link from "@/components/link";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ChangeEvent,
  type ReactNode,
} from "react";
import {
  ajustarContatoDoConvite,
  configurarConvitesWhatsapp,
  anotarConvite,
  apagarConvite,
  enviarConviteEmail,
  escolherMensagemDoConvite,
  importarConvites,
  lerConviteDaImagem,
  mudarConvite,
  salvarConvitesEmailPorDia,
  salvarLinkDasVagas,
} from "@/lib/acoes/admin-convites";
import {
  ESTADOS_CONVITE,
  formatarFone,
  lerCsv,
  emailDoConvite,
  linkDoConvite,
  linhasParaConvites,
  mensagemConviteAgrupada,
  mensagemConvite,
  mensagemDoConvite,
  mensagensDoConvite,
  nomeDaMensagem,
  porOndeAchouAConta,
  vagasNaGupy,
  type ContaDoConvite,
  type Convite,
  type MensagemConvite,
  type NovoConvite,
  type StatusConvite,
} from "@/lib/convites";
import { Aviso, Selo } from "../ui/basicos";
import { Botao, classesBotao } from "../ui/botao";
import { classesEntrada } from "../ui/campo";
import { useAcao } from "../ui/usar-acao";
import { emailCorrigido } from "@/lib/email-valido";

const CHAVE_ASSINATURA = "publike_admin_assinatura";
const POR_HORA = 10;

const chip = (ativo: boolean) =>
  `inline-flex min-h-10 shrink-0 items-center gap-2 rounded-pill border px-3.5 text-label transition-colors ${
    ativo ? "border-ink bg-ink text-surface-100" : "border-line bg-surface-300 text-ink hover:border-line-strong"
  }`;

/** Lê o arquivo como UTF-8; se vier do Excel antigo (Windows-1252), lê de novo nessa codificação. */
async function lerArquivo(arquivo: File) {
  const bytes = await arquivo.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  return utf8.includes("�") ? new TextDecoder("windows-1252").decode(bytes) : utf8;
}

// ------------------------------------------------------------------ Importar

/** Depois de importar: o atalho para a lista (a sub-aba Empresas). */
function VerLista() {
  return (
    <Link href="/admin/convites" className={`${classesBotao("secundario", "sm")} self-start`}>
      Ver a lista de convidados
    </Link>
  );
}

export function ImportarConvites() {
  const { rodar, pendente, mensagem } = useAcao();
  const [importou, setImportou] = useState(false);
  const [previa, setPrevia] = useState<{
    arquivo: string;
    convites: NovoConvite[];
    ignoradas: { linha: number; motivo: string }[];
  } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    setErro(null);
    setPrevia(null);
    if (!arquivo) return;
    if (/\.(xlsx?|ods|numbers)$/i.test(arquivo.name)) {
      setErro(
        "Este arquivo é de planilha. Salve como CSV antes: no Excel, Arquivo > Salvar como > CSV; no Google Planilhas, Arquivo > Fazer download > CSV.",
      );
      return;
    }
    if (arquivo.size > 2_000_000) {
      setErro("O arquivo passa de 2 MB. Divida a lista em partes.");
      return;
    }
    const r = linhasParaConvites(lerCsv(await lerArquivo(arquivo)));
    if (r.semCabecalho) {
      setErro(
        'Não achei a coluna "empresa" na primeira linha. Use o modelo: a primeira linha tem os nomes das colunas.',
      );
      return;
    }
    setPrevia({ arquivo: arquivo.name, ...r });
  }

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-1.5 text-body-sm text-ink-muted">
        <li>
          1. Baixe o modelo e abra no Excel ou no Google Planilhas. Um convite por linha (empresa ou prestador); vagas
          ou serviços separados por vírgula; mais de um telefone separado por barra.
        </li>
        <li>2. Na coluna “tipo”, escreva empresa, agencia ou prestador. Apague as linhas de exemplo.</li>
        <li>
          3. Vagas na Gupy ou no site da empresa? Ponha a página de vagas em “link_vagas” (https://empresa.gupy.io): o
          convite já sugere a mensagem “Vagas da Gupy”. Quem já foi chamado pode vir com as colunas “situacao” (Enviei)
          e “enviado_em” (o dia, como 25/11/2026).
        </li>
        <li>
          4. Salve como CSV e escolha o arquivo aqui. Quem já está na lista não entra de novo (só ganha o link das
          vagas, se não tinha).
        </li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <a href="/admin/convites/modelo" className={classesBotao("secundario", "sm")}>
          <Download aria-hidden />
          Baixar o modelo
        </a>
        <label
          className={`${classesBotao("secundario", "sm")} cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus`}
        >
          <FileUp aria-hidden />
          Escolher o arquivo
          <input
            ref={campo}
            type="file"
            accept=".csv,.txt,text/csv,text/plain,.xlsx,.xls"
            onChange={escolher}
            className="sr-only"
          />
        </label>
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {previa && (
        <div className="flex flex-col gap-3 rounded-md bg-surface-300 p-4">
          <p className="text-label">
            {previa.arquivo}:{" "}
            {previa.convites.length === 1 ? "1 convite pronto" : `${previa.convites.length} convites prontos`}
            {previa.ignoradas.length > 0 &&
              `, ${previa.ignoradas.length === 1 ? "1 linha ficou de fora" : `${previa.ignoradas.length} linhas ficaram de fora`}`}
          </p>
          {previa.convites.length > 0 && (
            <p className="text-body-sm text-ink-muted">
              {previa.convites
                .slice(0, 6)
                .map((c) => c.nome)
                .join(", ")}
              {previa.convites.length > 6 && ` e mais ${previa.convites.length - 6}`}
            </p>
          )}
          {previa.ignoradas.length > 0 && (
            <ul className="flex flex-col gap-0.5 text-body-sm text-ink-muted">
              {previa.ignoradas.slice(0, 8).map((i) => (
                <li key={i.linha}>
                  Linha {i.linha}: {i.motivo}
                </li>
              ))}
              {previa.ignoradas.length > 8 && <li>e mais {previa.ignoradas.length - 8}</li>}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Botao
              variante="primario"
              tamanho="sm"
              disabled={pendente || !previa.convites.length}
              onClick={() =>
                rodar(
                  () => importarConvites(previa.convites),
                  (r) => {
                    if (r.ok) {
                      setImportou(true);
                      setPrevia(null);
                      if (campo.current) campo.current.value = "";
                    }
                  },
                )
              }
            >
              {pendente
                ? "Importando…"
                : `Importar ${previa.convites.length === 1 ? "1 convite" : `${previa.convites.length} convites`}`}
            </Botao>
            <Botao
              variante="fantasma"
              tamanho="sm"
              onClick={() => {
                setPrevia(null);
                if (campo.current) campo.current.value = "";
              }}
            >
              Cancelar
            </Botao>
          </div>
        </div>
      )}
      {mensagem}
      {importou && <VerLista />}
    </div>
  );
}

// ------------------------------------------------------------------ Importar por imagens

/** Até quantas imagens por vez (cada uma é uma leitura da IA). */
const MAX_IMAGENS = 30;

/** A imagem reduzida (lado maior de 1600 px, JPEG) em data: URL: cabe no pedido ao servidor e a IA lê bem. */
async function reduzirImagem(arquivo: File): Promise<string> {
  const bitmap = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(bitmap.width * escala);
  tela.height = Math.round(bitmap.height * escala);
  tela.getContext("2d")!.drawImage(bitmap, 0, 0, tela.width, tela.height);
  bitmap.close();
  for (const qualidade of [0.85, 0.7, 0.55]) {
    const url = tela.toDataURL("image/jpeg", qualidade);
    if (url.length < 900_000) return url;
  }
  return tela.toDataURL("image/jpeg", 0.4);
}

type LidaDaImagem = { arquivo: string; convite?: NovoConvite; erro?: string; marcada: boolean };

/** Junta as vagas da mesma empresa (várias imagens dela) num convite só. */
function juntarPorEmpresa(lidas: LidaDaImagem[]): LidaDaImagem[] {
  const saida: LidaDaImagem[] = [];
  for (const l of lidas) {
    const igual =
      l.convite && saida.find((s) => s.convite && s.convite.nome.toLowerCase() === l.convite!.nome.toLowerCase());
    if (!igual || !igual.convite || !l.convite) {
      saida.push(l);
      continue;
    }
    const a = igual.convite;
    const b = l.convite;
    igual.convite = {
      ...a,
      vagas: [...new Set([...a.vagas, ...b.vagas])].slice(0, 20),
      whatsapp: [...new Set([...a.whatsapp, ...b.whatsapp])].slice(0, 5),
      telefones: [...new Set([...a.telefones, ...b.telefones])].slice(0, 5),
      email: a.email ?? b.email,
      rascunho: a.rascunho ?? b.rascunho,
    };
    igual.arquivo = `${igual.arquivo}, ${l.arquivo}`;
  }
  return saida;
}

/**
 * Importar pelas imagens dos anúncios (prints ou imagens salvas das vagas que você viu nas redes):
 * a IA lê empresa, cargos, contato e a vaga; você confere e importa. A vaga lida vem pronta
 * no link do convite, para a empresa só conferir e publicar.
 */
export function ImportarPorImagens() {
  const { rodar, pendente, mensagem } = useAcao();
  const [importou, setImportou] = useState(false);
  const [lidas, setLidas] = useState<LidaDaImagem[] | null>(null);
  const [progresso, setProgresso] = useState<{ feitas: number; total: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const arquivos = [...(e.target.files ?? [])].filter((f) => f.type.startsWith("image/"));
    setErro(null);
    setLidas(null);
    if (!arquivos.length) return;
    if (arquivos.length > MAX_IMAGENS) {
      setErro(`Escolha até ${MAX_IMAGENS} imagens por vez.`);
      return;
    }
    const resultado: LidaDaImagem[] = [];
    setProgresso({ feitas: 0, total: arquivos.length });
    // uma de cada vez: a IA lê melhor e o servidor não recebe tudo junto
    for (const arquivo of arquivos) {
      let imagem: string;
      try {
        imagem = await reduzirImagem(arquivo);
      } catch {
        resultado.push({ arquivo: arquivo.name, erro: "Não deu para abrir esta imagem.", marcada: false });
        setProgresso({ feitas: resultado.length, total: arquivos.length });
        continue;
      }
      const r = await lerConviteDaImagem(imagem, arquivo.name).catch(() => ({
        ok: false as const,
        erro: "Falhou a leitura. Tente de novo.",
      }));
      resultado.push(
        r.ok
          ? { arquivo: arquivo.name, convite: r.convite, marcada: true }
          : { arquivo: arquivo.name, erro: r.erro, marcada: false },
      );
      setProgresso({ feitas: resultado.length, total: arquivos.length });
    }
    setProgresso(null);
    setLidas(juntarPorEmpresa(resultado));
  }

  const marcadas = (lidas ?? []).filter((l) => l.convite && l.marcada);
  const limpar = () => {
    setLidas(null);
    if (campo.current) campo.current.value = "";
  };

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-1.5 text-body-sm text-ink-muted">
        <li>1. Salve as imagens (ou tire prints) das vagas e dos serviços que você viu: um anúncio por imagem.</li>
        <li>
          2. Escolha as imagens aqui (até {MAX_IMAGENS} por vez). A IA lê quem anunciou, os cargos (ou o serviço), o
          WhatsApp, o telefone, o e-mail e a vaga.
        </li>
        <li>
          3. Confira e importe. O convite leva o link com a vaga (ou a vitrine de serviços) pronta: é só conferir e
          publicar.
        </li>
      </ol>
      <label
        className={`${classesBotao("secundario", "sm")} cursor-pointer self-start has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus ${progresso ? "pointer-events-none opacity-60" : ""}`}
      >
        <ImageIcon aria-hidden />
        Escolher as imagens
        <input
          ref={campo}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={escolher}
          disabled={Boolean(progresso)}
          className="sr-only"
        />
      </label>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {progresso && (
        <p role="status" className="text-body-sm text-ink-muted">
          Lendo as imagens… {progresso.feitas} de {progresso.total}
        </p>
      )}

      {lidas && (
        <div className="flex flex-col gap-3 rounded-md bg-surface-300 p-4">
          <p className="text-label">
            {marcadas.length === 1 ? "1 convite para importar" : `${marcadas.length} convites para importar`}
            {lidas.some((l) => l.erro) &&
              `, ${lidas.filter((l) => l.erro).length === 1 ? "1 imagem ficou de fora" : `${lidas.filter((l) => l.erro).length} imagens ficaram de fora`}`}
          </p>
          <ul aria-label="Lidas das imagens" className="flex flex-col gap-2">
            {lidas.map((l, i) =>
              l.convite ? (
                <li key={i} className="flex items-start gap-3 rounded-sm bg-surface-200 p-3">
                  <input
                    type="checkbox"
                    checked={l.marcada}
                    aria-label={`Importar ${l.convite.nome}`}
                    onChange={(e) => {
                      const v = e.target.checked;
                      setLidas((atual) => atual && atual.map((x, j) => (j === i ? { ...x, marcada: v } : x)));
                    }}
                    className="mt-1 size-5 accent-[var(--pk-ink)]"
                  />
                  <div className="flex min-w-0 flex-col gap-0.5 text-body-sm">
                    <p className="text-label">
                      {l.convite.nome}
                      {l.convite.tipo === "agencia" && <span className="text-ink-muted"> · agência</span>}
                    </p>
                    {l.convite.vagas.length > 0 && <p>{l.convite.vagas.join(", ")}</p>}
                    <p className="text-ink-muted">
                      {[
                        ...l.convite.whatsapp.map((n) => `WhatsApp ${formatarFone(n)}`),
                        ...l.convite.telefones.map((n) => `Tel. ${formatarFone(n)}`),
                        l.convite.email,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {l.convite.rascunho && (
                      <p className="text-ink-muted">
                        Vaga pronta: {l.convite.rascunho.titulo}
                        {l.convite.rascunho.salario
                          ? ` · R$ ${l.convite.rascunho.salario.toLocaleString("pt-BR")}`
                          : ""}
                      </p>
                    )}
                    <p className="truncate text-caption text-ink-muted">{l.arquivo}</p>
                  </div>
                </li>
              ) : (
                <li key={i} className="rounded-sm px-3 py-2 text-body-sm text-ink-muted">
                  {l.arquivo}: {l.erro}
                </li>
              ),
            )}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Botao
              variante="primario"
              tamanho="sm"
              disabled={pendente || !marcadas.length}
              onClick={() =>
                rodar(
                  () => importarConvites(marcadas.map((l) => l.convite!)),
                  (r) => {
                    if (r.ok) {
                      setImportou(true);
                      limpar();
                    }
                  },
                )
              }
            >
              {pendente
                ? "Importando…"
                : `Importar ${marcadas.length === 1 ? "1 convite" : `${marcadas.length} convites`}`}
            </Botao>
            <Botao variante="fantasma" tamanho="sm" onClick={limpar}>
              Cancelar
            </Botao>
          </div>
        </div>
      )}
      {mensagem}
      {importou && <VerLista />}
    </div>
  );
}

// ------------------------------------------------------------------ Lista

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function ListaConvites({
  convites,
  agora,
  site,
  emailDoDia,
  buscaInicial,
  envio,
  comConta = {},
}: {
  /** o painel do envio pelo WhatsApp do Publike (fica junto dos limites, recolhido) */
  envio?: { painel: ReactNode; ligado: boolean } | null;
  convites: Convite[];
  agora: number;
  site: string;
  /** a busca que já abre preenchida (?busca=, da lista da Receita) */
  buscaInicial?: string;
  /** os convites por e-mail de hoje e o limite (migração 20270913120000; sem ela, null) */
  emailDoDia?: { hoje: number; por_dia: number } | null;
  /** os convites da empresa que já tem conta de quem contrata, pelo id (migração 20271119120000; sem ela, vazio) */
  comConta?: Record<string, ContaDoConvite>;
}) {
  // com convite a mandar, a lista abre neles; senão, em todos
  const [filtro, setFiltro] = useState<StatusConvite | "todos">(() =>
    convites.some((c) => c.status === "a_enviar") ? "a_enviar" : "todos",
  );
  // a ordem: os mais recentes primeiro (pela data em que o convite saiu, ou em que entrou na lista)
  const [ordem, setOrdem] = useState<"recentes" | "antigos" | "nome">("recentes");
  // quantos cartões na tela (28/11/2026: com 1.300 convites, a página desenhava todos de uma vez)
  const [quantos, setQuantos] = useState(POR_VEZ);
  // filtros a mais (juntam com a situação): lida da imagem, agência, só telefone
  const [marcas, setMarcas] = useState<Set<Marca>>(new Set());
  // busca pelo nome (sem acento) ou pelo telefone (só os números, com ou sem o 55)
  const [busca, setBusca] = useState(buscaInicial ?? "");
  const [mudancas, setMudancas] = useState<Record<string, Partial<Convite>>>({});
  const [tocou, setTocou] = useState<Set<string>>(new Set());
  const [assinatura, setAssinatura] = useState("o Marcelo");
  const [erro, setErro] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  useEffect(() => {
    try {
      const salva = localStorage.getItem(CHAVE_ASSINATURA);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência do navegador, só existe no cliente
      if (salva !== null) setAssinatura(salva);
    } catch {}
  }, []);

  const itens = useMemo(() => convites.map((c) => ({ ...c, ...mudancas[c.id] })), [convites, mudancas]);
  const conta = (s: StatusConvite) => contagens.porSituacao.get(s) ?? 0;
  // empresas com o mesmo WhatsApp (ainda a convidar): dá para mandar uma mensagem só
  const grupos = useMemo(() => {
    const porNumero = new Map<string, Convite[]>();
    for (const c of itens) {
      if ((c.status !== "a_enviar" && c.status !== "enviada") || c.tipo === "prestador") continue;
      for (const n of c.whatsapp) porNumero.set(n, [...(porNumero.get(n) ?? []), c]);
    }
    return new Map([...porNumero].filter(([, l]) => l.length > 1));
  }, [itens]);
  const grupoDe = (c: Convite) => {
    const n = c.whatsapp.find((x) => grupos.has(x));
    return n ? { numero: n, convites: grupos.get(n)! } : null;
  };
  const temMarca = (m: Marca, c: Convite) =>
    m === "mesmo_whatsapp" ? Boolean(grupoDe(c)) : m === "com_conta" ? Boolean(comConta[c.id]) : MARCAS[m].tem(c);
  // a busca filtra sem travar a digitação
  const buscaAdiada = useDeferredValue(busca);
  const termo = semAcento(buscaAdiada.trim());
  const digitos = buscaAdiada.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const achou = (c: Convite) =>
    !termo ||
    semAcento(c.nome).includes(termo) ||
    (c.email ?? "").toLowerCase().includes(termo) ||
    (digitos.length >= 3 && [...c.whatsapp, ...c.telefones].some((n) => n.includes(digitos)));
  const visiveis = useMemo(() => {
    const quando = (c: Convite) => Date.parse(c.enviada_em ?? c.criado_em) || 0;
    const lista = itens.filter(
      (c) => (filtro === "todos" || c.status === filtro) && [...marcas].every((m) => temMarca(m, c)) && achou(c),
    );
    return lista.sort((a, b) =>
      ordem === "nome"
        ? a.nome.localeCompare(b.nome, "pt-BR")
        : ordem === "antigos"
          ? quando(a) - quando(b)
          : quando(b) - quando(a),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- temMarca e achou dependem de grupos, marcas e da busca
  }, [itens, filtro, marcas, grupos, termo, digitos, ordem]);
  // as contagens dos filtros, numa passada só
  const contagens = useMemo(() => {
    const porSituacao = new Map<string, number>();
    const porMarca = new Map<Marca, number>();
    for (const c of itens) {
      porSituacao.set(c.status, (porSituacao.get(c.status) ?? 0) + 1);
      for (const m of LISTA_MARCAS) if (temMarca(m, c)) porMarca.set(m, (porMarca.get(m) ?? 0) + 1);
    }
    return { porSituacao, porMarca };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- temMarca depende de grupos
  }, [itens, grupos]);
  const naTela = visiveis.slice(0, quantos);
  // só o WhatsApp (o e-mail sai pela caixa, com o limite do dia; migração 20270913120000)
  const naHora = itens.filter(
    (c) => c.enviada_em && c.enviada_por !== "email" && Date.parse(c.enviada_em) > agora - 3600e3,
  ).length;

  function marcar(c: Convite, status: StatusConvite) {
    if (c.status === status) return;
    const antes = mudancas[c.id];
    setErro(null);
    setMudancas((m) => ({
      ...m,
      [c.id]: {
        ...m[c.id],
        status,
        ...(status === "enviada" && !c.enviada_em ? { enviada_em: new Date().toISOString() } : {}),
        // como no servidor: a mensagem escolhida era para a situação de antes (Enviei sugere retomar a conversa)
        ...(c.mensagem ? { mensagem: null } : {}),
      },
    }));
    iniciar(async () => {
      const r = await mudarConvite(c.id, status);
      if (!r.ok) {
        setErro(r.erro);
        setMudancas((m) => ({ ...m, [c.id]: antes ?? {} }));
      }
    });
  }

  // a mensagem do cartão: a escolha fica na tela na hora (sem a migração, fica só nesta visita, com o aviso)
  function escolherMensagem(c: Convite, qual: MensagemConvite) {
    if (mensagemDoConvite(c) === qual && c.mensagem === qual) return;
    setErro(null);
    setMudancas((m) => ({ ...m, [c.id]: { ...m[c.id], mensagem: qual } }));
    iniciar(async () => {
      const r = await escolherMensagemDoConvite(c.id, qual);
      if (!r.ok) setErro(r.erro);
    });
  }

  if (!convites.length) {
    return (
      <p className="rounded-md border border-dashed border-line-strong p-6 text-center text-body-sm text-ink-muted">
        Ninguém na lista ainda. Importe em “Importar pelas imagens” ou “Importar arquivo”, aqui em cima.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 28/11/2026: o envio e os limites recolhidos numa linha, para a lista vir logo no começo da tela; abre sozinho
          quando o ritmo do WhatsApp passou do limite da hora */}
      <details
        open={naHora >= POR_HORA}
        className="group rounded-md border border-line bg-surface-100 [&_summary::-webkit-details-marker]:hidden"
      >
        <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-body-sm">
          <span className="text-label">Envio e limites</span>
          <span className={naHora >= POR_HORA ? "text-label text-terra" : "text-ink-muted"}>
            WhatsApp: {naHora} de {POR_HORA} na última hora
          </span>
          {emailDoDia && (
            <span className="text-ink-muted">
              E-mail: {emailDoDia.hoje} de {emailDoDia.por_dia} hoje
            </span>
          )}
          {envio && (
            <span className="text-ink-muted">Envio pelo WhatsApp do Publike: {envio.ligado ? "ligado" : "desligado"}</span>
          )}
          <span className="text-ink-muted">Assinatura: {assinatura.trim() || "o Marcelo"}</span>
          <span className="ml-auto text-label text-cerrado-text group-open:hidden">Abrir</span>
          <span className="ml-auto hidden text-label text-cerrado-text group-open:inline">Fechar</span>
        </summary>
        <div className="flex flex-col gap-3 border-t border-line p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div
              className={`flex items-start gap-3 rounded-md border p-4 ${naHora >= POR_HORA ? "border-terra bg-terra-soft" : "border-line bg-surface-100"}`}
            >
              <span className="text-h2 tabular-nums">{naHora}</span>
              <p className="text-body-sm text-ink-muted">
                <span className="block text-label text-ink">
                  {naHora >= POR_HORA
                    ? "Convites pelo WhatsApp na última hora. Faça uma pausa antes dos próximos."
                    : `de uns ${POR_HORA} convites pelo WhatsApp por hora`}
                </span>
                Muitas mensagens para quem não tem o seu número fazem o WhatsApp bloquear a conta. O texto já muda um pouco
                de um convite para outro, mas o que mais conta é o ritmo e quem responde. Telefone fixo sem WhatsApp: ligue
                ou mande e-mail.
              </p>
            </div>
            <label className="flex flex-col gap-1 text-label">
              Como você se apresenta
              <input
                value={assinatura}
                onChange={(e) => {
                  setAssinatura(e.target.value);
                  try {
                    localStorage.setItem(CHAVE_ASSINATURA, e.target.value);
                  } catch {}
                }}
                maxLength={40}
                placeholder="o Marcelo"
                className={`${classesEntrada} sm:w-56`}
              />
              <span className="text-body-sm font-normal text-ink-muted">“Sou {assinatura.trim() || "…"}, do Publike”</span>
            </label>
          </div>

          {emailDoDia && <EmailDoDia hoje={emailDoDia.hoje} porDia={emailDoDia.por_dia} />}
          {envio?.painel}
        </div>
      </details>

      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
        />
        <input
          type="search"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setQuantos(POR_VEZ);
          }}
          aria-label="Buscar por nome ou telefone"
          placeholder="Buscar por nome ou telefone"
          className={`${classesEntrada} pl-9`}
        />
      </div>

      <div role="group" aria-label="Filtrar pela situação" className="sem-barra flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          className={chip(filtro === "todos")}
          aria-pressed={filtro === "todos"}
          onClick={() => {
            setFiltro("todos");
            setQuantos(POR_VEZ);
          }}
        >
          Todos <span className="tabular-nums opacity-70">{itens.length}</span>
        </button>
        {ESTADOS_CONVITE.filter((e) => conta(e.id) > 0 || filtro === e.id).map((e) => (
          <button
            key={e.id}
            type="button"
            className={chip(filtro === e.id)}
            aria-pressed={filtro === e.id}
            onClick={() => {
              setFiltro(e.id);
              setQuantos(POR_VEZ);
            }}
          >
            {e.filtro} <span className="tabular-nums opacity-70">{conta(e.id)}</span>
          </button>
        ))}
      </div>

      {LISTA_MARCAS.some((m) => contagens.porMarca.has(m)) && (
        <div role="group" aria-label="Filtrar por tipo" className="sem-barra -mt-2 flex gap-2 overflow-x-auto pb-1">
          {LISTA_MARCAS.filter((m) => contagens.porMarca.has(m) || marcas.has(m)).map((m) => {
            const ativo = marcas.has(m);
            return (
              <button
                key={m}
                type="button"
                className={chip(ativo)}
                aria-pressed={ativo}
                onClick={() => {
                  setQuantos(POR_VEZ);
                  setMarcas((atual) => {
                    const nova = new Set(atual);
                    if (ativo) nova.delete(m);
                    else nova.add(m);
                    return nova;
                  });
                }}
              >
                {MARCAS[m].nome}{" "}
                <span className="tabular-nums opacity-70">{contagens.porMarca.get(m) ?? 0}</span>
              </button>
            );
          })}
        </div>
      )}

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {visiveis.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-ink-muted">
          <p role="status">
            {visiveis.length === 1 ? "1 convite" : `${visiveis.length.toLocaleString("pt-BR")} convites`}
            {visiveis.length > naTela.length ? `, mostrando ${naTela.length}` : ""}
          </p>
          <label className="flex items-center gap-2">
            Ordem
            <select
              value={ordem}
              onChange={(e) => {
                setOrdem(e.target.value as typeof ordem);
                setQuantos(POR_VEZ);
              }}
              className={`${classesEntrada} h-10 w-auto py-0`}
            >
              <option value="recentes">Mais recentes primeiro</option>
              <option value="antigos">Mais antigos primeiro</option>
              <option value="nome">Pelo nome</option>
            </select>
          </label>
        </div>
      )}

      {visiveis.length === 0 ? (
        <p className="py-6 text-center text-body-sm text-ink-muted">
          {termo
            ? `Ninguém com “${busca.trim()}”${marcas.size || filtro !== "todos" ? " nesses filtros" : ""}.`
            : marcas.size
              ? "Ninguém com esses filtros."
              : "Ninguém nesta situação."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {naTela.map((c) => (
            <CartaoConvite
              key={c.id}
              c={c}
              site={site}
              assinatura={assinatura}
              lembrar={tocou.has(c.id) && c.status === "a_enviar"}
              aoAbrirWhats={() => setTocou((t) => new Set(t).add(c.id))}
              aoMarcar={(s) => marcar(c, s)}
              aoEscolherMensagem={(q) => escolherMensagem(c, q)}
              grupo={grupoDe(c)}
              conta={comConta[c.id] ?? null}
              aoAbrirGrupo={(l) => setTocou((t) => new Set([...t, ...l.map((x) => x.id)]))}
              aoMarcarGrupo={(l) => l.forEach((x) => marcar(x, "enviada"))}
            />
          ))}
        </ul>
      )}
      {visiveis.length > naTela.length && (
        <Botao variante="secundario" onClick={() => setQuantos((q) => q + POR_VEZ)} className="self-center">
          Mostrar mais {Math.min(POR_VEZ, visiveis.length - naTela.length)}
        </Botao>
      )}
    </div>
  );
}

/** Quantos cartões entram na tela por vez. */
const POR_VEZ = 40;

// os filtros a mais da lista (os mesmos selos do cartão)
const MARCAS = {
  imagem: { nome: "Lida da imagem", tem: (c: Convite) => c.origem === "imagem" },
  // a foto da vaga que quem procura trabalho mandou no WhatsApp (migração 20271011120000)
  indicacao: { nome: "Mandada por candidato", tem: (c: Convite) => c.origem === "indicacao" },
  agencia: { nome: "Agência", tem: (c: Convite) => c.tipo === "agencia" },
  prestador: { nome: "Prestador", tem: (c: Convite) => c.tipo === "prestador" },
  so_telefone: { nome: "Só telefone", tem: (c: Convite) => !c.whatsapp.length && !c.email },
  // a página de vagas na Gupy ou no site da empresa (a mensagem "Vagas da Gupy")
  site: { nome: "Com link das vagas", tem: (c: Convite) => Boolean(c.link_vagas) },
  // depende das outras empresas da lista (calculado na lista)
  mesmo_whatsapp: { nome: "Mesmo WhatsApp", tem: () => false },
  // a empresa que já tem conta de quem contrata (migração 20271119120000; calculado na lista)
  com_conta: { nome: "Já tem conta", tem: () => false },
} as const;
type Marca = keyof typeof MARCAS;
const LISTA_MARCAS = Object.keys(MARCAS) as Marca[];

/** Como o e-mail chega: de quem, para quem, o assunto e o corpo, antes de enviar. */
function PreviaEmail({
  c,
  site,
  assinatura,
  qual,
  enviando,
  aoFechar,
  aoEnviar,
}: {
  c: Convite;
  site: string;
  assinatura: string;
  /** a mensagem escolhida no cartão */
  qual: MensagemConvite;
  enviando: boolean;
  aoFechar: () => void;
  aoEnviar: () => void;
}) {
  const e = emailDoConvite(c, assinatura, site, qual);
  return (
    <section
      aria-label={`Prévia do e-mail para ${c.nome}`}
      className="flex flex-col gap-3 rounded-md border border-line-strong bg-surface-200 p-3"
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-body-sm">
        <dt className="text-ink-muted">De</dt>
        <dd>Marcelo, do Publike &lt;marcelo@publike.org&gt;</dd>
        <dt className="text-ink-muted">Para</dt>
        <dd className="break-all">{c.email}</dd>
        <dt className="text-ink-muted">Assunto</dt>
        <dd className="text-label">{e.assunto}</dd>
      </dl>
      {/* o corpo como chega na caixa de entrada (fundo branco, como a maioria dos e-mails) */}
      <iframe
        title={`Corpo do e-mail para ${c.nome}`}
        srcDoc={`<!doctype html><meta charset="utf-8"><body style="margin:0;padding:20px;background:#ffffff">${e.html}</body>`}
        sandbox=""
        className="h-96 w-full rounded-sm border border-line bg-white"
      />
      <div className="flex flex-wrap gap-2">
        <Botao variante="primario" tamanho="sm" disabled={enviando} onClick={aoEnviar}>
          <Mail aria-hidden />
          {enviando ? "Enviando…" : "Enviar agora"}
        </Botao>
        <Botao variante="fantasma" tamanho="sm" onClick={aoFechar}>
          Fechar
        </Botao>
      </div>
    </section>
  );
}

const juntarNomes = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);

// a imagem é da vaga (empresa ou agência); para o prestador, vai só o texto
const imagemDoConvite = (tipo: Convite["tipo"]) =>
  tipo === "prestador" ? null : `/convites/convite-${tipo === "agencia" ? "agencia" : "empresa"}.png`;

/** O navegador sabe compartilhar arquivos (Safari e Chrome no Mac, celulares). Só no cliente. */
function useCompartilhar() {
  return useSyncExternalStore(
    () => () => {},
    () => {
      try {
        const teste = new File([""], "x.png", { type: "image/png" });
        return typeof navigator.canShare === "function" && navigator.canShare({ files: [teste] });
      } catch {
        return false;
      }
    },
    () => false,
  );
}

function CartaoConvite({
  c,
  site,
  assinatura,
  lembrar,
  aoAbrirWhats,
  aoMarcar,
  aoEscolherMensagem,
  grupo,
  conta,
  aoAbrirGrupo,
  aoMarcarGrupo,
}: {
  c: Convite;
  /** o endereço público do site (o link do convite) */
  site: string;
  assinatura: string;
  lembrar: boolean;
  aoAbrirWhats: () => void;
  aoMarcar: (s: StatusConvite) => void;
  aoEscolherMensagem: (q: MensagemConvite) => void;
  /** outras empresas da lista com o mesmo WhatsApp (a convidar): enviar numa mensagem só */
  grupo: { numero: string; convites: Convite[] } | null;
  /** a conta de quem contrata da mesma empresa (o WhatsApp do Publike não manda convite para ela) */
  conta: ContaDoConvite | null;
  aoAbrirGrupo: (l: Convite[]) => void;
  aoMarcarGrupo: (l: Convite[]) => void;
}) {
  const nota = useAcao();
  const apagar = useAcao();
  const email = useAcao();
  const link = useAcao();
  const [previaEmail, setPreviaEmail] = useState(false);
  // o contato digitado errado (o e-mail "gamil.com" da Receita): corrigir aqui
  const [ajustando, setAjustando] = useState(false);
  const sugestao = emailCorrigido(c.email);
  const [copiado, setCopiado] = useState(false);
  const [avisoImagem, setAvisoImagem] = useState<string | null>(null);
  const podeCompartilhar = useCompartilhar();
  const [confirmar, setConfirmar] = useState(false);
  // a mensagem escolhida (ou a sugerida): a de sempre, a das vagas na Gupy ou a de retomar a conversa
  const qual = mensagemDoConvite(c);
  const opcoes = mensagensDoConvite(c);
  const gupy = vagasNaGupy(c);
  const msg = mensagemConvite(c, assinatura, linkDoConvite(site, c.token, c.tipo), Boolean(c.rascunho), qual);
  const texto = encodeURIComponent(msg);
  const apagado = c.status === "recusou" || c.status === "sem_contato";

  const imagem = imagemDoConvite(c.tipo);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(msg);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {}
  }

  // a imagem vai para a área de transferência: na conversa do WhatsApp, é só colar (⌘V)
  async function copiarImagem() {
    setAvisoImagem(null);
    if (!imagem) return;
    try {
      const png = fetch(imagem).then((r) => r.blob());
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      setAvisoImagem("Imagem copiada. Na conversa do WhatsApp, cole com ⌘V (ou Ctrl+V) e mande junto com o texto.");
    } catch {
      setAvisoImagem("Este navegador não deixou copiar a imagem. Use Baixar imagem e anexe na conversa.");
    }
  }

  // no Mac e no celular, abre o compartilhar do sistema com a imagem e o texto juntos
  async function compartilhar() {
    setAvisoImagem(null);
    if (!imagem) return;
    try {
      const blob = await fetch(imagem).then((r) => r.blob());
      const arquivo = new File([blob], `publike-${c.tipo}.png`, { type: "image/png" });
      await navigator.share({ files: [arquivo], text: msg });
    } catch (e) {
      if ((e as Error)?.name !== "AbortError")
        setAvisoImagem("Não deu para compartilhar daqui. Copie a imagem e o texto.");
    }
  }

  return (
    <li
      className={`flex flex-col gap-3 rounded-lg border bg-surface-100 p-4 ${
        c.status === "autorizou" ? "border-cerrado" : "border-line"
      } ${apagado ? "opacity-75" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-h3">{c.nome}</h3>
          {c.vagas.length > 0 && <p className="text-body-sm">{c.vagas.join(" · ")}</p>}
          {c.observacao && <p className="text-body-sm break-words text-ink-muted">{c.observacao}</p>}
          {c.link_vagas && (
            <a
              href={c.link_vagas}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 text-body-sm underline underline-offset-2"
            >
              <ExternalLink aria-hidden className="size-4" />
              {gupy ? "Vagas na Gupy" : "Página de vagas"}
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {c.tipo === "agencia" && <Selo variante="aviso">Agência</Selo>}
          {c.tipo === "prestador" && <Selo variante="aviso">Prestador</Selo>}
          {c.status === "autorizou" && <Selo variante="match">Autorizou</Selo>}
          {conta && <Selo variante="match">Já tem conta</Selo>}
          {c.origem === "imagem" && <Selo variante="contorno">Lida da imagem</Selo>}
          {c.origem === "indicacao" && <Selo variante="contorno">Mandada por candidato</Selo>}
          {c.enviada_por === "whatsapp_oficial" && <Selo variante="contorno">WhatsApp do Publike</Selo>}
          {gupy && <Selo variante="contorno">Gupy</Selo>}
          {!c.whatsapp.length && !c.email && <Selo variante="contorno">Só telefone</Selo>}
        </div>
      </div>

      {conta && (c.status === "a_enviar" || c.status === "enviada") && (
        <Aviso tipo="info" titulo={`Já tem conta no Publike: ${conta.nome || "sem nome"}`}>
          Achada {porOndeAchouAConta(conta.por)}. O WhatsApp do Publike não manda convite para ela. Antes de mandar pelo
          seu celular, confira se não é a mesma empresa.
        </Aviso>
      )}

      {opcoes.length > 1 && (
        <div role="group" aria-label={`Mensagem para ${c.nome}`} className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-label text-ink-muted">Mensagem</span>
          {opcoes.map((q) => {
            const ativa = qual === q;
            return (
              <button
                key={q}
                type="button"
                aria-pressed={ativa}
                onClick={() => aoEscolherMensagem(q)}
                className={`inline-flex min-h-9 items-center rounded-pill border px-3 text-body-sm transition-colors ${
                  ativa
                    ? "border-ink bg-ink text-surface-100"
                    : "border-line bg-surface-300 text-ink hover:border-line-strong"
                }`}
              >
                {nomeDaMensagem(q, c)}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {c.whatsapp.map((n) => (
          <a
            key={n}
            href={`https://wa.me/55${n}?text=${texto}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={aoAbrirWhats}
            className={classesBotao("sucesso", "sm")}
          >
            <MessageCircle aria-hidden />
            WhatsApp {formatarFone(n)}
          </a>
        ))}
        {c.email && (
          // abre a prévia; o envio é pelo Publike (o "mailto:" dependia do programa de e-mail do computador)
          <Botao
            tamanho="sm"
            aria-expanded={previaEmail}
            onClick={() => setPreviaEmail((v) => !v)}
            className="max-w-full"
          >
            <Mail aria-hidden />
            {/* e-mail comprido não estica o cartão no celular */}
            <span className="min-w-0 truncate">E-mail para {c.email}</span>
          </Botao>
        )}
        <Botao tamanho="sm" onClick={copiar}>
          <Copy aria-hidden />
          {copiado ? "Copiada" : "Copiar mensagem"}
        </Botao>
        {c.telefones.map((n) => (
          <a
            key={n}
            href={`tel:+55${n}`}
            className="inline-flex min-h-10 items-center gap-1.5 px-1 text-body-sm text-ink-muted tabular-nums hover:text-ink"
          >
            <Phone aria-hidden className="size-4" />
            {formatarFone(n)}
          </a>
        ))}
        <Botao tamanho="sm" variante="fantasma" aria-expanded={ajustando} onClick={() => setAjustando((v) => !v)}>
          <Pencil aria-hidden />
          Ajustar contato
        </Botao>
      </div>
      {sugestao && !ajustando && <SugestaoDeEmail c={c} sugestao={sugestao} />}
      {ajustando && <AjustarContato c={c} aoFechar={() => setAjustando(false)} />}
      {previaEmail && c.email && (
        <PreviaEmail
          c={c}
          site={site}
          assinatura={assinatura}
          qual={qual}
          enviando={email.pendente}
          aoFechar={() => setPreviaEmail(false)}
          aoEnviar={() =>
            email.rodar(
              () => enviarConviteEmail(c.id, assinatura, qual),
              (r) => {
                if (!r.ok) return;
                setPreviaEmail(false);
                if (c.status === "a_enviar") aoMarcar("enviada");
              },
            )
          }
        />
      )}
      {email.mensagem}

      {grupo && (
        <div className="flex flex-col gap-2 rounded-md border border-line bg-surface-300 p-3 text-body-sm">
          <p>
            <span className="text-label">Mesmo WhatsApp {formatarFone(grupo.numero)}</span> de{" "}
            {juntarNomes(grupo.convites.filter((x) => x.id !== c.id).map((x) => x.nome))}. Mande uma mensagem só, com o
            link de cada vaga.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/55${grupo.numero}?text=${encodeURIComponent(mensagemConviteAgrupada(grupo.convites, assinatura, site))}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => aoAbrirGrupo(grupo.convites)}
              className={classesBotao("sucesso", "sm")}
            >
              <MessageCircle aria-hidden />
              Enviar junto ({grupo.convites.length} empresas)
            </a>
            <Botao
              tamanho="sm"
              disabled={grupo.convites.every((x) => x.status === "enviada")}
              onClick={() => aoMarcarGrupo(grupo.convites)}
            >
              Marcar as {grupo.convites.length} como Enviei
            </Botao>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        {imagem && (
          <a href={imagem} target="_blank" rel="noopener noreferrer" className="shrink-0 self-start">
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de um arquivo estático, sem otimização */}
            <img
              src={imagem}
              alt={`Imagem do convite para ${c.tipo === "agencia" ? "agências" : "empresas"}`}
              width={96}
              height={120}
              loading="lazy"
              className="h-30 w-24 rounded-md border border-line object-cover"
            />
          </a>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {imagem && (
            <div className="flex flex-wrap gap-2">
              <Botao tamanho="sm" onClick={copiarImagem}>
                <ImageIcon aria-hidden />
                Copiar imagem
              </Botao>
              <a href={imagem} download={`publike-convite-${c.tipo}.png`} className={classesBotao("fantasma", "sm")}>
                <Download aria-hidden />
                Baixar imagem
              </a>
              {podeCompartilhar && (
                <Botao tamanho="sm" variante="fantasma" onClick={compartilhar}>
                  <Share2 aria-hidden />
                  Compartilhar imagem e texto
                </Botao>
              )}
            </div>
          )}
          {avisoImagem && (
            <p role="status" className="text-body-sm text-ink-muted">
              {avisoImagem}
            </p>
          )}
          <details className="rounded-md border border-dashed border-line-strong px-3">
            <summary className="flex min-h-10 cursor-pointer items-center text-label">Ver a mensagem</summary>
            <p className="pb-3 text-body-sm whitespace-pre-wrap">{msg}</p>
          </details>
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3"
        role="group"
        aria-label={`Situação do convite para ${c.nome}`}
      >
        {ESTADOS_CONVITE.map((e) => {
          const ativo = c.status === e.id;
          const destaque = lembrar && e.id === "enviada";
          return (
            <button
              key={e.id}
              type="button"
              aria-pressed={ativo}
              onClick={() => aoMarcar(e.id)}
              className={`inline-flex min-h-10 items-center rounded-pill border px-3 text-label transition-colors ${
                ativo
                  ? e.id === "autorizou"
                    ? "border-cerrado bg-cerrado text-on-cerrado"
                    : "border-ink bg-ink text-surface-100"
                  : destaque
                    ? "border-terra bg-terra-soft text-terra-text"
                    : "border-line bg-surface-300 text-ink hover:border-line-strong"
              }`}
            >
              {e.nome}
            </button>
          );
        })}
        {c.enviada_em && (
          <span className="text-body-sm text-ink-muted tabular-nums">
            enviado em{" "}
            {new Date(c.enviada_em).toLocaleString("pt-BR", {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "America/Sao_Paulo",
            })}
          </span>
        )}
      </div>

      {c.aceite_em && (
        <p className="text-body-sm text-cerrado-text">
          Autorizou e a vaga foi publicada em{" "}
          {new Date(c.aceite_em).toLocaleString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "America/Sao_Paulo",
          })}
          {c.anuncio_id && (
            <>
              {" · "}
              <Link href={`/anuncio/${c.anuncio_id}`} className="underline underline-offset-2">
                ver a vaga
              </Link>
            </>
          )}
        </p>
      )}

      {!c.anuncio_id && (c.status === "enviada" || c.status === "autorizou") && gupy && c.tipo !== "prestador" && (
        // as vagas da Gupy: a empresa só responde "sim", e a equipe publica todas pelo "Puxar do link da Gupy"
        <Link
          href={`/admin/convites/${c.id}/gupy`}
          className={`${classesBotao(c.status === "autorizou" ? "primario" : "secundario", "sm")} self-start`}
        >
          <UserPlus aria-hidden />
          Disse sim? Publicar as vagas da Gupy por ela
        </Link>
      )}
      {!c.anuncio_id && (c.status === "enviada" || c.status === "autorizou") && (
        // o foco é a própria empresa publicar pelo link; só se ela pedir, o admin publica por ela
        <Link
          href={`/admin/convites/${c.id}/${c.tipo === "prestador" ? "vitrine" : "publicar"}`}
          className="inline-flex min-h-9 items-center gap-1.5 self-start text-body-sm text-ink-muted underline underline-offset-2 hover:text-ink"
        >
          <UserPlus aria-hidden className="size-4" />
          {c.tipo === "prestador"
            ? "Pediu para a gente montar? Montar a vitrine por ele"
            : gupy
              ? "Ou publicar uma vaga por ela, à mão"
              : "Pediu para a gente publicar? Publicar por ela"}
        </Link>
      )}

      {c.status === "autorizou" && c.usuario_id && (
        <Link href={`/admin/usuarios/${c.usuario_id}`} className={`${classesBotao("secundario", "sm")} self-start`}>
          <UserRound aria-hidden />
          {c.tipo === "prestador" ? "Abrir a conta" : "Abrir a conta da empresa"}
        </Link>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor={`nota-${c.id}`} className="sr-only">
          Anotação sobre {c.nome}
        </label>
        <input
          id={`nota-${c.id}`}
          defaultValue={c.nota ?? ""}
          maxLength={500}
          placeholder="Anote a resposta: WhatsApp ou e-mail para os candidatos, com quem falou…"
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v !== (c.nota ?? "")) nota.rodar(() => anotarConvite(c.id, v));
          }}
          className={classesEntrada}
        />
        {nota.mensagem}
      </div>

      {c.tipo !== "prestador" && (
        // a página de vagas da empresa: com ela, o convite sugere a mensagem das vagas na Gupy (ou no site)
        <details className="rounded-md border border-dashed border-line-strong px-3">
          <summary className="flex min-h-10 cursor-pointer items-center text-label">
            {c.link_vagas ? "Trocar o link das vagas" : "Tem as vagas na Gupy ou no site? Pôr o link"}
          </summary>
          <form
            className="flex flex-col gap-2 pb-3"
            onSubmit={(e) => {
              e.preventDefault();
              const valor = String(new FormData(e.currentTarget).get("link") ?? "");
              link.rodar(() => salvarLinkDasVagas(c.id, valor));
            }}
          >
            <label htmlFor={`link-${c.id}`} className="text-body-sm text-ink-muted">
              A página de vagas da empresa, como https://empresa.gupy.io. Vazio tira o link.
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id={`link-${c.id}`}
                name="link"
                defaultValue={c.link_vagas ?? ""}
                inputMode="url"
                spellCheck={false}
                maxLength={300}
                placeholder="https://empresa.gupy.io"
                className={`${classesEntrada} min-w-0 flex-1`}
              />
              <Botao type="submit" tamanho="sm" disabled={link.pendente}>
                {link.pendente ? "Salvando…" : "Salvar o link"}
              </Botao>
            </div>
            {link.mensagem}
          </form>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {confirmar ? (
          <>
            <span className="text-body-sm">Tirar {c.nome} da lista?</span>
            <Botao
              variante="perigo"
              tamanho="sm"
              disabled={apagar.pendente}
              onClick={() => apagar.rodar(() => apagarConvite(c.id))}
            >
              Tirar da lista
            </Botao>
            <Botao variante="fantasma" tamanho="sm" onClick={() => setConfirmar(false)}>
              Cancelar
            </Botao>
          </>
        ) : (
          <Botao variante="fantasma" tamanho="sm" onClick={() => setConfirmar(true)} className="text-ink-muted">
            <Trash2 aria-hidden />
            Tirar da lista
          </Botao>
        )}
        {apagar.mensagem}
      </div>
    </li>
  );
}

/** Os convites por e-mail de hoje, pela caixa marcelo@publike.org, e o limite do dia (migração 20270913120000). */
function EmailDoDia({ hoje, porDia }: { hoje: number; porDia: number }) {
  const [n, setN] = useState(String(porDia));
  const [pendente, iniciar] = useTransition();
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const cheio = hoje >= porDia;
  return (
    <form
      className={`flex flex-wrap items-end gap-x-4 gap-y-2 rounded-md border p-4 ${cheio ? "border-terra bg-terra-soft" : "border-line bg-surface-100"}`}
      onChange={() => setResposta(null)}
      onSubmit={(ev) => {
        ev.preventDefault();
        iniciar(async () => {
          const r = await salvarConvitesEmailPorDia(n);
          setResposta(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro });
        });
      }}
    >
      <p className="min-w-0 flex-1 basis-72 text-body-sm text-ink-muted">
        <span className="block text-label text-ink">
          <span className="tabular-nums">{hoje}</span> de {porDia} convites por e-mail hoje
          {cheio ? ": o limite do dia chegou" : ""}
        </span>
        Saem pela sua caixa marcelo@publike.org, com a cópia em Enviados, e as respostas chegam para você. A caixa aceita
        até 500 por dia; suba aos poucos e acompanhe as devoluções.
      </p>
      <label className="flex flex-col gap-1 text-label">
        Por dia
        <input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} className={`${classesEntrada} w-24`} />
      </label>
      <button type="submit" disabled={pendente} className={classesBotao("secundario", "sm")}>
        {pendente ? "Salvando…" : "Salvar"}
      </button>
      {resposta && (
        <p role="status" className={`basis-full text-body-sm ${resposta.ok ? "text-cerrado-text" : "text-danger"}`}>
          {resposta.texto}
        </p>
      )}
    </form>
  );
}

/** "Parece erro de digitação": o e-mail com o domínio certo, com um toque. */
function SugestaoDeEmail({ c, sugestao }: { c: Convite; sugestao: string }) {
  const { rodar, pendente, mensagem } = useAcao();
  return (
    <div className="flex flex-col gap-2 rounded-md border border-ipe/50 bg-ipe/10 p-3">
      <p className="text-body-sm">
        O e-mail <span className="break-all font-medium">{c.email}</span> parece ter erro de digitação. Seria{" "}
        <span className="break-all font-medium">{sugestao}</span>?
      </p>
      <Botao
        tamanho="sm"
        variante="primario"
        className="self-start"
        disabled={pendente}
        onClick={() =>
          rodar(() =>
            ajustarContatoDoConvite(c.id, {
              email: sugestao,
              whatsapp: c.whatsapp.join(", "),
              telefones: c.telefones.join(", "),
            }),
          )
        }
      >
        Corrigir para {sugestao}
      </Botao>
      {mensagem}
    </div>
  );
}

/** O e-mail, os WhatsApp e os telefones do convite, para corrigir à mão. */
function AjustarContato({ c, aoFechar }: { c: Convite; aoFechar: () => void }) {
  const { rodar, pendente, mensagem } = useAcao();
  const [email, setEmail] = useState(c.email ?? "");
  const [whatsapp, setWhatsapp] = useState(c.whatsapp.map(formatarFone).join(", "));
  const [telefones, setTelefones] = useState(c.telefones.map(formatarFone).join(", "));
  const sugestao = emailCorrigido(email);
  return (
    <form
      className="flex flex-col gap-3 rounded-md border border-line p-3"
      onSubmit={(e) => {
        e.preventDefault();
        rodar(() => ajustarContatoDoConvite(c.id, { email, whatsapp, telefones }), (r) => r.ok && aoFechar());
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-label">E-mail</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nome@empresa.com.br"
          className={classesEntrada}
        />
        {sugestao && (
          <button
            type="button"
            onClick={() => setEmail(sugestao)}
            className="self-start text-body-sm underline underline-offset-2"
          >
            Seria {sugestao}? Usar este
          </button>
        )}
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-label">WhatsApp</span>
        <input
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          placeholder="(62) 99999-0000"
          inputMode="tel"
          className={classesEntrada}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-label">Telefones</span>
        <input
          value={telefones}
          onChange={(e) => setTelefones(e.target.value)}
          placeholder="(62) 3333-0000"
          inputMode="tel"
          className={classesEntrada}
        />
        <span className="text-caption text-ink-muted">Mais de um: separe por vírgula. Vazio tira.</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" tamanho="sm" variante="primario" disabled={pendente}>
          Salvar contato
        </Botao>
        <Botao type="button" tamanho="sm" variante="fantasma" onClick={aoFechar}>
          Cancelar
        </Botao>
      </div>
      {mensagem}
    </form>
  );
}

export type SituacaoConvitesWhatsapp = {
  ligado: boolean;
  por_dia: number;
  hoje: number;
  total: number;
  contas: number;
  prontos: number;
  indicados: number;
  indicados_semana: number;
  /** migração 20271016120000: o modelo na Meta, o horário, as mudanças e os últimos envios */
  modelo?: string | null;
  no_horario?: boolean;
  /** migração 20271223120000: a nota do número na Meta (GREEN, YELLOW, RED) e desde quando o envio está pausado por ela */
  nota?: string | null;
  pausado_em?: string | null;
  mudancas?: {
    em: string;
    acao: string | null;
    dados: { ligado?: boolean | null; por_dia?: number | null; novo_contato_por_dia?: number | null };
  }[];
  ultimos?: {
    em: string;
    convite: string;
    nome: string;
    vaga: string | null;
    final: string;
    falhou: string | null;
    status: string | null;
    status_erro: string | null;
    virou_conta: boolean;
    /** migração 20271110120000: convite, reenvio ou novo_contato; e se foi com os números */
    motivo?: string | null;
    com_numeros?: boolean | null;
    frase?: string | null;
  }[];
  /** o novo contato com quem já foi convidado e o teste com e sem os números (migração 20271110120000) */
  novo_contato?: {
    ligado: boolean;
    por_dia: number;
    dias: number;
    dias_vaga_nova: number;
    maximo: number;
    hoje: number;
    prontos: number;
    com_vaga_nova: number;
    modelo: string | null;
    teste: { grupo: string; enviados: number; responderam: number; viraram_conta: number }[];
  };
};

const STATUS_DA_META: Record<string, { nome: string; tom: "neutro" | "match" | "perigo" | "contorno" }> = {
  sent: { nome: "Enviada", tom: "contorno" },
  delivered: { nome: "Entregue", tom: "neutro" },
  read: { nome: "Lida", tom: "match" },
  failed: { nome: "Erro na Meta", tom: "perigo" },
  // o banco guarda em português (whatsapp_conversa_mensagens.status); antes, a lista mostrava "Saiu" para a recusada
  // (30/11/2026)
  enviada: { nome: "Enviada", tom: "contorno" },
  entregue: { nome: "Entregue", tom: "neutro" },
  lida: { nome: "Lida", tom: "match" },
  falhou: { nome: "Falhou na Meta", tom: "perigo" },
};

/** "27/11 14h05" (Brasília) */
function quandoCurto(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${d.getUTCHours()}h${p(d.getUTCMinutes())}`;
}

/** Por que os prontos não estão saindo agora (null: estão, ou não há prontos). */
function porQueNaoSai(s: SituacaoConvitesWhatsapp) {
  if (!s.ligado) return null;
  // a nota do número fora do verde pausa o envio sozinha (migração 20271223120000), com ou sem prontos
  if (s.nota && s.nota !== "GREEN")
    return `Pausado sozinho: a nota do número do Publike na Meta está ${s.nota === "RED" ? "vermelha" : "amarela"}${
      s.pausado_em ? ` (desde ${quandoCurto(s.pausado_em)})` : ""
    }. Os convites voltam sozinhos quando ela ficar verde.`;
  if (s.prontos === 0) return null;
  if (s.modelo !== undefined && s.modelo !== "APPROVED")
    return s.modelo === "PENDING" || s.modelo === null
      ? "O modelo da mensagem (publike_convite_vaga_pronta) ainda está em análise na Meta: os prontos esperam e saem sozinhos quando ela aprovar."
      : `A Meta não aprovou o modelo da mensagem (situação: ${s.modelo}). Os prontos esperam: é preciso ajustar o modelo e mandar de novo.`;
  if (s.no_horario === false) return "Fora do horário: os convites saem das 9h às 18h, de segunda a sábado.";
  if (s.hoje >= s.por_dia) return "O teto do dia foi atingido: os próximos saem amanhã.";
  return null;
}

/** A mudança do envio, numa palavra (o envio, o teto, o novo contato). */
function nomeDaMudanca(m: NonNullable<SituacaoConvitesWhatsapp["mudancas"]>[number]) {
  if (m.acao === "ligou") return "ligado";
  if (m.acao === "desligou") return "desligado";
  if (m.acao === "ligou o novo contato") return "novo contato ligado";
  if (m.acao === "desligou o novo contato") return "novo contato desligado";
  if (m.acao === "teto do novo contato") return `teto do novo contato ${m.dados?.novo_contato_por_dia ?? ""}`;
  return `teto ${m.dados?.por_dia ?? ""}`;
}

const GRUPOS_DO_TESTE: Record<string, { nome: string; ajuda: string }> = {
  com_numeros: { nome: "Com os números", ajuda: "receberam a mensagem com os números" },
  sem_numeros: { nome: "Sem os números", ajuda: "receberam a de sempre, mas tinham números para mostrar" },
  sem_numeros_para_mostrar: { nome: "Sem números para mostrar", ajuda: "os números ficaram abaixo do mínimo" },
};

const pctDe = (parte: number, todo: number) => (todo ? `${Math.round((parte / todo) * 100)}%` : "—");

/**
 * O novo contato com quem já foi convidado (migração 20271110120000; 30/11/2026, Marcelo: "gostaria de enviar
 * novamente mensagens, com as vagas novas que eu ver ou as mesmas"), o teto dele e o teste com e sem os números.
 */
function NovoContato({ n }: { n: NonNullable<SituacaoConvitesWhatsapp["novo_contato"]> }) {
  const { rodar, pendente, mensagem } = useAcao();
  const [teto, setTeto] = useState(String(n.por_dia));
  const th = "py-1.5 pr-3 font-medium";
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h4 className="text-label">Novo contato com quem já foi convidado: {n.ligado ? "ligado" : "desligado"}</h4>
          <p className="max-w-2xl text-body-sm text-ink-muted">
            A empresa convidada (pelo seu celular, por e-mail ou pelo WhatsApp do Publike) que ainda não tem conta
            recebe o convite de novo {n.dias} dias depois do último contato, ou {n.dias_vaga_nova} se chegou vaga nova
            dela, até {n.maximo} vezes sem vaga nova. Nunca para quem respondeu, pediu PARAR ou já tem conta, e para
            sozinho se a nota do número na Meta sair do verde.{" "}
            {n.por_dia > 0
              ? `Até ${n.por_dia} por dia, fora do teto dos convites novos.`
              : "Com o teto em 0, nenhum sai."}
          </p>
        </div>
        <Botao
          variante={n.ligado ? "secundario" : "primario"}
          disabled={pendente}
          onClick={() => rodar(() => configurarConvitesWhatsapp({ novoContato: !n.ligado }))}
        >
          {n.ligado ? "Desligar o novo contato" : "Ligar o novo contato"}
        </Botao>
      </div>
      <p className="text-body-sm">
        Prontos para o novo contato: <strong>{n.prontos}</strong>
        {n.com_vaga_nova > 0 && <> ({n.com_vaga_nova} com vaga nova)</>} · enviados hoje: <strong>{n.hoje}</strong>
      </p>
      {n.modelo !== "APPROVED" && (
        <Aviso tipo="info" titulo="A mensagem com os números ainda não foi aprovada">
          <p>
            O modelo <span className="break-all">publike_convite_com_numeros</span> está{" "}
            {n.modelo === "PENDING" || !n.modelo ? "em análise na Meta" : `na situação ${n.modelo}`}. Até ele ser
            aprovado, o novo contato espera (os dois grupos do teste começam juntos); os convites novos continuam
            saindo com a mensagem de sempre.
          </p>
        </Aviso>
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          rodar(() => configurarConvitesWhatsapp({ novoContatoPorDia: Number(teto) }));
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-caption text-ink-muted">Teto do novo contato por dia</span>
          <input
            type="number"
            min={0}
            max={2000}
            value={teto}
            onChange={(e) => setTeto(e.target.value)}
            className={`${classesEntrada} w-28`}
          />
        </label>
        <Botao type="submit" variante="secundario" tamanho="sm" disabled={pendente}>
          Salvar o teto
        </Botao>
      </form>
      {mensagem}
      <div className="flex flex-col gap-1.5">
        <h4 className="text-label">O teste: com e sem os números</h4>
        <p className="max-w-2xl text-caption text-ink-muted">
          Metade das empresas, sorteada uma vez, recebe a mensagem com quantas pessoas se candidataram a vagas parecidas
          e quantas têm experiência; a outra metade, a de sempre. Compare as duas primeiras linhas.
        </p>
        {n.teste.length === 0 ? (
          <p className="text-body-sm text-ink-muted">Nenhum envio do teste ainda.</p>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[30rem] text-left text-body-sm">
              <thead className="text-ink-muted">
                <tr className="border-b border-line">
                  <th scope="col" className={th}>
                    Grupo
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Enviados
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    Responderam
                  </th>
                  <th scope="col" className="py-1.5 text-right font-medium">
                    Viraram conta
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {n.teste.map((t) => (
                  <tr key={t.grupo}>
                    <td className="py-1.5 pr-3">
                      {GRUPOS_DO_TESTE[t.grupo]?.nome ?? t.grupo}
                      <span className="block text-caption text-ink-muted">{GRUPOS_DO_TESTE[t.grupo]?.ajuda}</span>
                    </td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{t.enviados}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">
                      {t.responderam} <span className="text-ink-muted">({pctDe(t.responderam, t.enviados)})</span>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {t.viraram_conta} <span className="text-ink-muted">({pctDe(t.viraram_conta, t.enviados)})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * O envio do convite pelo WhatsApp oficial do Publike (migração 20271011120000): o mesmo convite da vaga pronta, em lote,
 * pelo robô das filas, até o teto do dia, das 9h às 18h de segunda a sábado. Marketing da Meta (uns R$ 0,35 cada).
 */
export function EnvioPeloWhatsappOficial({ s }: { s: SituacaoConvitesWhatsapp }) {
  const { rodar, pendente, mensagem } = useAcao();
  const [teto, setTeto] = useState(String(s.por_dia));
  const custo = (n: number) => (n * 0.35).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-label">Envio pelo WhatsApp do Publike: {s.ligado ? "ligado" : "desligado"}</h3>
          <p className="text-body-sm text-ink-muted">
            O convite com a vaga pronta sai sozinho pelo número do Publike, para quem tem WhatsApp e vaga lida (da foto,
            do arquivo ou mandada por candidato), até {s.por_dia} por dia (uns {custo(s.por_dia)} por dia, no marketing
            da Meta), das 9h às 18h, de segunda a sábado.
          </p>
        </div>
        <Botao
          variante={s.ligado ? "secundario" : "primario"}
          disabled={pendente}
          onClick={() => rodar(() => configurarConvitesWhatsapp({ ligado: !s.ligado }))}
        >
          {s.ligado ? "Desligar o envio" : "Ligar o envio"}
        </Botao>
      </div>
      {!s.ligado && (
        <Aviso tipo="alerta" titulo="Melhor deixar desligado">
          O convite vai para quem nunca falou com o Publike, e os bloqueios baixam a nota do número que atende todo
          mundo. Em dezembro, a nota caiu duas vezes com ele ligado.
        </Aviso>
      )}
      {s.ligado && porQueNaoSai(s) && (
        <Aviso tipo="alerta" titulo="Nada sai agora">
          {porQueNaoSai(s)}
        </Aviso>
      )}
      <p className="text-body-sm">
        Prontos para sair: <strong>{s.prontos}</strong> · enviados hoje: <strong>{s.hoje}</strong> · no total:{" "}
        <strong>{s.total}</strong>, {s.contas} {s.contas === 1 ? "virou conta" : "viraram conta"} · mandados por
        candidatos: <strong>{s.indicados}</strong> ({s.indicados_semana} nesta semana)
      </p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          rodar(() => configurarConvitesWhatsapp({ porDia: Number(teto) }));
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-caption text-ink-muted">Teto por dia</span>
          <input
            type="number"
            min={1}
            max={2000}
            value={teto}
            onChange={(e) => setTeto(e.target.value)}
            className={`${classesEntrada} w-28`}
          />
        </label>
        <Botao type="submit" variante="secundario" tamanho="sm" disabled={pendente}>
          Salvar o teto
        </Botao>
      </form>
      {mensagem}
      {s.novo_contato && <NovoContato n={s.novo_contato} />}
      {s.ultimos && (
        <details className="rounded-md border border-line bg-surface-100 p-3" open={s.ultimos.length > 0}>
          <summary className="cursor-pointer text-label">
            Os envios ({s.ultimos.length === 30 ? "os 30 últimos" : s.ultimos.length})
          </summary>
          {s.ultimos.length === 0 ? (
            <p className="mt-2 text-body-sm text-ink-muted">Nenhum convite saiu pelo WhatsApp do Publike ainda.</p>
          ) : (
            <ul className="mt-2 flex flex-col divide-y divide-line">
              {s.ultimos.map((u) => {
                const meta = u.status ? STATUS_DA_META[u.status] : null;
                return (
                  <li key={`${u.convite}-${u.em}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-body-sm">
                    <span className="tabular-nums text-ink-muted">{quandoCurto(u.em)}</span>
                    <span className="font-semibold">{u.nome}</span>
                    {u.vaga && <span className="text-ink-muted">· {u.vaga}</span>}
                    <span className="text-ink-muted">· final {u.final}</span>
                    {u.falhou ? (
                      <Selo variante="perigo">Não saiu: {u.falhou}</Selo>
                    ) : u.status_erro && !meta ? (
                      <Selo variante="perigo">Falhou na Meta</Selo>
                    ) : meta ? (
                      <Selo variante={meta.tom}>{meta.nome}</Selo>
                    ) : (
                      <Selo variante="contorno">Saiu</Selo>
                    )}
                    {u.status_erro && <span className="text-danger">{u.status_erro}</span>}
                    {u.motivo === "novo_contato" && <Selo variante="contorno">Novo contato</Selo>}
                    {u.motivo === "reenvio" && <Selo variante="contorno">Reenvio</Selo>}
                    {u.com_numeros && (
                      <Selo variante="neutro" title={u.frase ?? undefined}>
                        Com os números
                      </Selo>
                    )}
                    {u.virou_conta && <Selo variante="match">Virou conta</Selo>}
                  </li>
                );
              })}
            </ul>
          )}
        </details>
      )}
      {s.mudancas && s.mudancas.length > 0 && (
        <p className="text-caption text-ink-muted">
          Mudanças:{" "}
          {s.mudancas
            .slice(0, 5)
            .map((m) => `${quandoCurto(m.em)} ${nomeDaMudanca(m)}`)
            .join(" · ")}
        </p>
      )}
    </section>
  );
}
