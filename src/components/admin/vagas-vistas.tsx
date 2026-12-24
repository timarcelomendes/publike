"use client";

import { MessageCircle, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ComponentProps, useId, useState, useTransition } from "react";
import { chamarAcao } from "@/lib/acao-segura";
import { publicarVagaVista, publicarVariasVagasVistas } from "@/lib/acoes/admin-contas";
import {
  bloquearEmpresaDaVagaVista,
  liberarNaoPublicar,
  rejeitarPedidoDaVagaVista,
  renovarVagaVista,
  resolverPedidoDaVagaVista,
  salvarEmpresaDaVagaVista,
  salvarFonteDeVagas,
  salvarOrigemDaVagaVista,
  salvarContatoDaVagaVista,
  tirarVagaVistaPeloAdmin,
} from "@/lib/acoes/admin-vagas-vistas";
import {
  handleDoLinkDoPost,
  lerEmailDoPost,
  lerHandle,
  lerLinkDaVagaDoPost,
  lerLinkDoPost,
  lerWhatsappDoPost,
} from "@/lib/candidatura";
import { formatarTelefone, numeroDoWaMe } from "@/lib/formato";
import type { Resultado } from "@/lib/tipos";
import { classesBotao } from "../ui/botao";
import { Campo, classesEntrada } from "../ui/campo";
import { PublicarVagaAdmin } from "./publicar-vaga-admin";

// Admin › Vagas vistas (migração 20280130120000; claude/plano-vagas-vistas-no-instagram.md): os botões da tela e o
// formulário de publicar, com os dados do post no alto.

/** Um botão que chama a ação, atualiza a tela e mostra o erro. */
export function BotaoDaVagaVista({
  acao,
  rotulo,
  variante = "secundario",
}: {
  acao: () => Promise<Resultado>;
  rotulo: string;
  variante?: "primario" | "secundario" | "fantasma";
}) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [indo, iniciar] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={indo}
        className={classesBotao(variante, "sm")}
        onClick={() =>
          iniciar(async () => {
            setErro(null);
            const r = await chamarAcao(acao);
            if (r.ok) router.refresh();
            else setErro(r.erro);
          })
        }
      >
        {rotulo}
      </button>
      {erro && (
        <span role="alert" className="text-caption text-danger">
          {erro}
        </span>
      )}
    </span>
  );
}

export function RenovarVagaVista({ id }: { id: string }) {
  return <BotaoDaVagaVista acao={() => renovarVagaVista(id)} rotulo="Mais 7 dias" />;
}

export function TirarVagaVista({ id }: { id: string }) {
  return <BotaoDaVagaVista acao={() => tirarVagaVistaPeloAdmin(id)} rotulo="Tirar do ar" variante="fantasma" />;
}

/** O nome da empresa da vaga já publicada: "Editar empresa" abre o campo; vazio, a vaga mostra o @ da página. */
export function EditarEmpresaDaVagaVista({ id, empresa }: { id: string; empresa: string | null }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState(empresa ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [indo, iniciar] = useTransition();
  const campo = useId();
  if (!aberto)
    return (
      <button type="button" className={classesBotao("fantasma", "sm")} onClick={() => setAberto(true)}>
        Editar empresa
      </button>
    );
  return (
    <form
      className="flex w-full flex-col gap-2 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          setErro(null);
          const r = await chamarAcao(() => salvarEmpresaDaVagaVista(id, nome));
          if (r.ok) {
            setAberto(false);
            router.refresh();
          } else setErro(r.erro);
        });
      }}
    >
      <Campo rotulo="Empresa" nome={campo} erro={erro ?? undefined}>
        <input
          id={campo}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={120}
          autoFocus
          placeholder="Vazio, a vaga mostra o @ da página"
          className={`${classesEntrada} sm:min-w-72`}
        />
      </Campo>
      <div className="flex gap-2">
        <button type="submit" disabled={indo} className={classesBotao("primario", "sm")}>
          Salvar
        </button>
        <button
          type="button"
          disabled={indo}
          className={classesBotao("fantasma", "sm")}
          onClick={() => {
            setNome(empresa ?? "");
            setErro(null);
            setAberto(false);
          }}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** O WhatsApp, o link da vaga e o e-mail de uma vaga vista já publicada (migrações 20280207130000 e 20280213120000). */
export function EditarContatoDaVagaVista({
  id,
  whatsapp,
  site,
  email,
  assunto,
}: {
  id: string;
  whatsapp: string | null;
  site: string | null;
  email: string | null;
  assunto: string | null;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [zap, setZap] = useState(whatsapp ? formatarTelefone(whatsapp) : "");
  const [link, setLink] = useState(site ?? "");
  const [correio, setCorreio] = useState(email ?? "");
  const [tema, setTema] = useState(assunto ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [indo, iniciar] = useTransition();
  const campo = useId();
  const voltar = () => {
    setZap(whatsapp ? formatarTelefone(whatsapp) : "");
    setLink(site ?? "");
    setCorreio(email ?? "");
    setTema(assunto ?? "");
    setErro(null);
    setAberto(false);
  };
  if (!aberto)
    return (
      <button type="button" className={classesBotao("fantasma", "sm")} onClick={() => setAberto(true)}>
        Editar contato
      </button>
    );
  return (
    <form
      className="flex w-full flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          setErro(null);
          const r = await chamarAcao(() => salvarContatoDaVagaVista(id, zap, link, correio, tema));
          if (r.ok) {
            setAberto(false);
            router.refresh();
          } else setErro(r.erro);
        });
      }}
    >
      <p className="text-body-sm text-ink-muted">
        Preencha tudo o que o post dá: a vaga mostra um botão para cada um (WhatsApp, site e e-mail).
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Campo rotulo="WhatsApp do post" nome={`${campo}-zap`}>
          <input
            id={`${campo}-zap`}
            value={zap}
            onChange={(e) => setZap(e.target.value)}
            inputMode="tel"
            autoFocus
            placeholder="(62) 99999-1234"
            className={classesEntrada}
          />
        </Campo>
        <Campo rotulo="Link da vaga no site da empresa" nome={`${campo}-site`}>
          <input
            id={`${campo}-site`}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            maxLength={500}
            inputMode="url"
            placeholder="empresa.com.br/vagas"
            className={classesEntrada}
          />
        </Campo>
        <Campo rotulo="E-mail para o currículo" nome={`${campo}-email`}>
          <input
            id={`${campo}-email`}
            value={correio}
            onChange={(e) => setCorreio(e.target.value)}
            maxLength={160}
            inputMode="email"
            placeholder="vagas@empresa.com.br"
            className={classesEntrada}
          />
        </Campo>
        <Campo rotulo="Assunto do e-mail (se o post pede)" nome={`${campo}-assunto`}>
          <input
            id={`${campo}-assunto`}
            value={tema}
            onChange={(e) => setTema(e.target.value)}
            maxLength={120}
            placeholder="OPERADOR DE CAIXA"
            className={classesEntrada}
          />
        </Campo>
      </div>
      {erro && (
        <p role="alert" className="text-body-sm text-danger">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={indo} className={classesBotao("primario", "sm")}>
          Salvar
        </button>
        <button type="button" disabled={indo} className={classesBotao("fantasma", "sm")} onClick={voltar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** A página e o post de uma vaga vista já publicada (escolheu a página errada; migração 20280207140000). */
export function EditarOrigemDaVagaVista({
  id,
  handle,
  link,
  paginas,
}: {
  id: string;
  handle: string;
  link: string;
  paginas: string[];
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pagina, setPagina] = useState(handle);
  const [post, setPost] = useState(link);
  const [erro, setErro] = useState<string | null>(null);
  const [indo, iniciar] = useTransition();
  const campo = useId();
  const voltar = () => {
    setPagina(handle);
    setPost(link);
    setErro(null);
    setAberto(false);
  };
  if (!aberto)
    return (
      <button type="button" className={classesBotao("fantasma", "sm")} onClick={() => setAberto(true)}>
        Editar página e post
      </button>
    );
  const opcoes = paginas.includes(handle) ? paginas : [handle, ...paginas];
  return (
    <form
      className="flex w-full flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          setErro(null);
          const r = await chamarAcao(() => salvarOrigemDaVagaVista(id, pagina, post));
          if (r.ok) {
            setAberto(false);
            router.refresh();
          } else setErro(r.erro);
        });
      }}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <Campo rotulo="Página" nome={`${campo}-pagina`}>
          <select
            id={`${campo}-pagina`}
            value={pagina}
            onChange={(e) => setPagina(e.target.value)}
            className={classesEntrada}
          >
            {opcoes.map((h) => (
              <option key={h} value={h}>
                @{h}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Link do post" nome={`${campo}-post`}>
          <input
            id={`${campo}-post`}
            value={post}
            onChange={(e) => setPost(e.target.value)}
            inputMode="url"
            placeholder="instagram.com/p/..."
            className={classesEntrada}
          />
        </Campo>
      </div>
      {erro && (
        <p role="alert" className="text-body-sm text-danger">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={indo} className={classesBotao("primario", "sm")}>
          Salvar
        </button>
        <button type="button" disabled={indo} className={classesBotao("fantasma", "sm")} onClick={voltar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function LiberarNaoPublicar({ id }: { id: number }) {
  return <BotaoDaVagaVista acao={() => liberarNaoPublicar(id)} rotulo="Liberar" variante="fantasma" />;
}

export function ResolverPedido({ id }: { id: number }) {
  return <BotaoDaVagaVista acao={() => resolverPedidoDaVagaVista(id)} rotulo="Visto" variante="fantasma" />;
}

/** O pedido que não é da empresa: rejeita e, se quiser, responde na conversa do WhatsApp com o texto pronto. */
export function RejeitarPedido({
  id,
  conversa,
  titulo,
  anuncioId,
}: {
  id: number;
  conversa: string | null;
  titulo: string;
  anuncioId: string;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState(
    `Oi! Não conseguimos confirmar que você é da empresa que anunciou a vaga de *${titulo}*, então ela continua como ` +
      `está. Se você quer se candidatar, veja aqui como fazer: https://publike.org/anuncio/${anuncioId}\n\nSe você é ` +
      "da empresa, responda com o nome dela e o que você faz lá, e a gente confere de novo.",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [indo, iniciar] = useTransition();
  const campo = useId();
  if (!aberto)
    return (
      <button type="button" className={classesBotao("fantasma", "sm")} onClick={() => setAberto(true)}>
        Rejeitar
      </button>
    );
  const rejeitar = (resposta: string | null) =>
    iniciar(async () => {
      setErro(null);
      const r = await chamarAcao(() => rejeitarPedidoDaVagaVista(id, conversa, resposta));
      if (r.ok) {
        setAberto(false);
        router.refresh();
      } else setErro(r.erro);
    });
  return (
    <div className="flex w-full flex-col gap-2">
      {conversa ? (
        <Campo rotulo="Resposta no WhatsApp" nome={campo} erro={erro ?? undefined}>
          <textarea
            id={campo}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={6}
            maxLength={1500}
            className={classesEntrada}
          />
        </Campo>
      ) : (
        erro && (
          <p role="alert" className="text-body-sm text-danger">
            {erro}
          </p>
        )
      )}
      <p className="text-body-sm text-ink-muted">
        A vaga continua no ar, com o Publike.
        {conversa && " Ao responder, a conversa fica com a equipe até você devolver ao automático."}
      </p>
      <div className="flex flex-wrap gap-2">
        {conversa && (
          <button
            type="button"
            disabled={indo || !texto.trim()}
            className={classesBotao("primario", "sm")}
            onClick={() => rejeitar(texto)}
          >
            {indo ? "Rejeitando…" : "Rejeitar e responder"}
          </button>
        )}
        <button
          type="button"
          disabled={indo}
          className={classesBotao("secundario", "sm")}
          onClick={() => rejeitar(null)}
        >
          Só rejeitar
        </button>
        <button
          type="button"
          disabled={indo}
          className={classesBotao("fantasma", "sm")}
          onClick={() => {
            setErro(null);
            setAberto(false);
          }}
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

export function AtivarFonte({ handle, cidade, ativa }: { handle: string; cidade: string; ativa: boolean }) {
  return (
    <BotaoDaVagaVista
      acao={() => salvarFonteDeVagas(handle, cidade, !ativa)}
      // bloqueada fica na lista, com o selo, e não sai mais vaga dela (21/12/2026: "tem que ficar na lista mas
      // bloqueado"); antes o botão dizia "Tirar da lista", e parecia apagar
      rotulo={ativa ? "Bloquear" : "Desbloquear"}
      variante="fantasma"
    />
  );
}

/** Uma página nova na lista das fontes: o @ e a cidade. */
export function NovaFonte({ cidades }: { cidades: readonly string[] }) {
  const router = useRouter();
  const [handle, setHandle] = useState("");
  const [cidade, setCidade] = useState(cidades[0] ?? "Goiânia");
  const [erro, setErro] = useState<string | null>(null);
  const [indo, iniciar] = useTransition();
  return (
    <form
      className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        setErro(null);
        iniciar(async () => {
          const r = await chamarAcao(() => salvarFonteDeVagas(handle, cidade, true));
          if (r.ok) {
            setHandle("");
            router.refresh();
          } else setErro(r.erro);
        });
      }}
    >
      <Campo rotulo="@ da página" nome="nova_fonte" erro={erro ?? undefined}>
        <input
          id="nova_fonte"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="empregosgoiania"
          className={classesEntrada}
        />
      </Campo>
      <Campo rotulo="Cidade" nome="cidade_fonte">
        <select id="cidade_fonte" value={cidade} onChange={(e) => setCidade(e.target.value)} className={classesEntrada}>
          {cidades.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Campo>
      <button type="submit" disabled={indo || !handle.trim()} className={classesBotao("primario")}>
        <Plus aria-hidden />
        Pôr na lista
      </button>
    </form>
  );
}

/** Bloquear uma empresa pelo nome (migração 20280208150000): a vaga vista com esse nome em quem contrata é recusada. */
export function BloquearEmpresa() {
  const router = useRouter();
  const [empresa, setEmpresa] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [indo, iniciar] = useTransition();
  return (
    <form
      className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        setErro(null);
        iniciar(async () => {
          const r = await chamarAcao(() => bloquearEmpresaDaVagaVista(empresa, motivo));
          if (r.ok) {
            setEmpresa("");
            setMotivo("");
            router.refresh();
          } else setErro(r.erro);
        });
      }}
    >
      <Campo rotulo="Empresa" nome="bloquear_empresa" erro={erro ?? undefined}>
        <input
          id="bloquear_empresa"
          value={empresa}
          onChange={(e) => setEmpresa(e.target.value)}
          maxLength={120}
          placeholder="Mina Consultoria"
          className={classesEntrada}
        />
      </Campo>
      <Campo rotulo="Motivo (só para a equipe)" nome="bloquear_motivo">
        <input
          id="bloquear_motivo"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={300}
          className={classesEntrada}
        />
      </Campo>
      <button type="submit" disabled={indo || empresa.trim().length < 3} className={classesBotao("primario")}>
        Bloquear empresa
      </button>
    </form>
  );
}

type DadosDoPost = {
  handle: string;
  link: string;
  whatsapp: string;
  site: string;
  email: string;
  assunto: string;
  empresa: string;
};

/**
 * Publicar a vaga vista: no alto, de onde veio (a página da lista, o link do post, o WhatsApp do post e a empresa,
 * se o post diz); embaixo, o formulário do admin, com o "Ler da foto" e o "Colar o texto", que vão como os dados da
 * vaga. A conta é a oficial do Publike.
 */
export function PublicarVagaVista({
  fontes,
  bloqueadas,
  cidades,
  ...form
}: {
  fontes: { handle: string; cidade: string }[];
  /** as páginas bloqueadas: continuam na lista, e não sai mais vaga delas */
  bloqueadas: string[];
  cidades: readonly string[];
} & Omit<ComponentProps<typeof PublicarVagaAdmin>, "acaoSalvar" | "extras" | "emNomeDe" | "aoLerVaga">) {
  const [post, setPost] = useState<DadosDoPost>({
    handle: fontes[0]?.handle ?? "",
    link: "",
    whatsapp: "",
    site: "",
    email: "",
    assunto: "",
    empresa: "",
  });
  // as páginas que ainda não estão na lista: entram nela quando a vaga é publicada (a que a IA leu errado não fica)
  const [novas, setNovas] = useState<{ handle: string; cidade: string }[]>([]);
  const [recado, setRecado] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const [paginaNova, setPaginaNova] = useState("");
  const [cidadeNova, setCidadeNova] = useState(cidades[0] ?? "Goiânia");
  // a página escolhida à mão: a leitura da imagem não troca
  const [aMao, setAMao] = useState(false);
  const nova = novas.find((n) => n.handle === post.handle);

  /** Escolhe a página do post: a da lista ou, se não está nela, uma nova. A cidade vazia é a da vaga. */
  function escolherPagina(handle: string, cidade = "") {
    if (bloqueadas.includes(handle)) {
      setRecado({ texto: `@${handle} está bloqueada (aba Páginas): não sai vaga dela.`, erro: true });
      setPost((p) => ({ ...p, handle: "" }));
      return false;
    }
    if (!fontes.some((f) => f.handle === handle))
      setNovas((l) => [...l.filter((n) => n.handle !== handle), { handle, cidade }]);
    setPost((p) => ({ ...p, handle }));
    setRecado(null);
    return true;
  }

  function adicionarPagina() {
    const handle = lerHandle(paginaNova);
    if (!handle) return setRecado({ texto: "Escreva o @ da página, como empregosgoiania.", erro: true });
    if (!escolherPagina(handle, cidadeNova)) return;
    setAMao(true);
    setPaginaNova("");
    setAdicionando(false);
  }
  const id = useId();
  const muda = (k: keyof DadosDoPost) => (e: { target: { value: string } }) =>
    setPost((p) => ({ ...p, [k]: e.target.value }));
  const numero = lerWhatsappDoPost(post.whatsapp);
  const avisos = {
    link: post.link && !lerLinkDoPost(post.link) ? "Use o link do post: instagram.com/p/… ou /reel/…" : null,
    whatsapp:
      post.whatsapp && !lerWhatsappDoPost(post.whatsapp) ? "Escreva o celular com o DDD, como (62) 99999-1234." : null,
    site: post.site && !lerLinkDaVagaDoPost(post.site) ? "Use o endereço do site, como empresa.com.br/vagas." : null,
    email: post.email && !lerEmailDoPost(post.email) ? "Confira o e-mail, como vagas@empresa.com.br." : null,
  };
  const site = numero ? null : lerLinkDaVagaDoPost(post.site);
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="grid gap-3 rounded-lg border border-line bg-surface-100 p-4 sm:grid-cols-2">
        <legend className="px-1 text-label">De onde veio a vaga</legend>
        <div className="flex flex-col gap-2">
          <Campo rotulo="Página" nome={`${id}-handle`}>
            <div className="flex flex-wrap gap-2">
              <select
                id={`${id}-handle`}
                value={post.handle}
                onChange={(e) => {
                  setRecado(null);
                  setAMao(true);
                  muda("handle")(e);
                }}
                className={`${classesEntrada} min-w-48 flex-1`}
              >
                {!post.handle && <option value="">Escolha ou adicione a página</option>}
                {novas.map((f) => (
                  <option key={f.handle} value={f.handle}>
                    @{f.handle} (nova)
                  </option>
                ))}
                {fontes.map((f) => (
                  <option key={f.handle} value={f.handle}>
                    @{f.handle} ({f.cidade})
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-expanded={adicionando}
                onClick={() => {
                  setRecado(null);
                  setAdicionando(!adicionando);
                }}
                className={classesBotao("secundario", "md", "shrink-0")}
              >
                <Plus aria-hidden />
                Adicionar página
              </button>
            </div>
          </Campo>
          {adicionando && (
            <div className="grid gap-2 rounded-md border border-line bg-surface-200 p-3 sm:grid-cols-[1fr_auto]">
              <Campo rotulo="@ da página" nome={`${id}-nova`}>
                <input
                  id={`${id}-nova`}
                  value={paginaNova}
                  onChange={(e) => setPaginaNova(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    adicionarPagina();
                  }}
                  autoFocus
                  placeholder="empregosgoiania"
                  className={classesEntrada}
                />
              </Campo>
              <Campo rotulo="Cidade" nome={`${id}-nova-cidade`}>
                <select
                  id={`${id}-nova-cidade`}
                  value={cidadeNova}
                  onChange={(e) => setCidadeNova(e.target.value)}
                  className={classesEntrada}
                >
                  {cidades.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Campo>
              <button
                type="button"
                disabled={!paginaNova.trim()}
                onClick={adicionarPagina}
                className={classesBotao("primario", "sm", "justify-self-start")}
              >
                Usar esta página
              </button>
            </div>
          )}
          {recado ? (
            <p role={recado.erro ? "alert" : "status"} className={`text-body-sm ${recado.erro ? "text-danger" : ""}`}>
              {recado.texto}
            </p>
          ) : nova ? (
            <p role="status" className="text-body-sm text-ink-muted">
              Página nova: @{nova.handle} entra na lista quando você publicar. Confira se o @ está certo.
            </p>
          ) : null}
        </div>
        <Campo rotulo="Link do post" nome={`${id}-link`} erro={avisos.link ?? undefined}>
          <input
            id={`${id}-link`}
            value={post.link}
            onChange={(e) => {
              muda("link")(e);
              // o link que traz o @ (instagram.com/pagina/p/...) já escolhe a página
              const doLink = handleDoLinkDoPost(e.target.value);
              if (doLink && doLink !== post.handle) escolherPagina(doLink);
            }}
            inputMode="url"
            placeholder="https://www.instagram.com/p/…"
            className={classesEntrada}
          />
        </Campo>
        <Campo rotulo="WhatsApp do post" nome={`${id}-whatsapp`} erro={avisos.whatsapp ?? undefined}>
          {/* o Abrir confere, antes de publicar, que o número está no WhatsApp (o post pode trazer um fixo ou
              um número errado) */}
          <div className="flex gap-2">
            <input
              id={`${id}-whatsapp`}
              value={post.whatsapp}
              onChange={muda("whatsapp")}
              inputMode="tel"
              placeholder="(62) 99999-1234"
              className={`${classesEntrada} min-w-0 flex-1`}
            />
            {numero ? (
              <a
                href={`https://wa.me/${numeroDoWaMe(numero)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir esta conversa no WhatsApp, para conferir o número"
                className={classesBotao("secundario", "md", "shrink-0")}
              >
                <MessageCircle aria-hidden />
                Abrir
              </a>
            ) : null}
          </div>
        </Campo>
        <Campo rotulo="Link da vaga no site da empresa (se o post dá)" nome={`${id}-site`} erro={avisos.site ?? undefined}>
          {/* o post que manda se candidatar num site: sem WhatsApp, o botão leva para lá; com ele, mostra os dois */}
          <div className="flex gap-2">
            <input
              id={`${id}-site`}
              value={post.site}
              onChange={muda("site")}
              inputMode="url"
              placeholder="empresa.com.br/vagas"
              className={`${classesEntrada} min-w-0 flex-1`}
            />
            {site ? (
              <a
                href={site}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir o site, para conferir o link"
                className={classesBotao("secundario", "md", "shrink-0")}
              >
                Abrir
              </a>
            ) : null}
          </div>
        </Campo>
        {/* o post que pede o currículo por e-mail (24/12/2026): aparece junto dos outros ou, sozinho, é o botão */}
        <Campo rotulo="E-mail para o currículo (se o post dá)" nome={`${id}-email`} erro={avisos.email ?? undefined}>
          <input
            id={`${id}-email`}
            value={post.email}
            onChange={muda("email")}
            maxLength={160}
            inputMode="email"
            placeholder="vagas@empresa.com.br"
            className={classesEntrada}
          />
        </Campo>
        <Campo rotulo="Assunto do e-mail (se o post pede)" nome={`${id}-assunto`}>
          <input
            id={`${id}-assunto`}
            value={post.assunto}
            onChange={muda("assunto")}
            maxLength={120}
            placeholder="Vazio, vai “Vaga de” e o cargo"
            className={classesEntrada}
          />
        </Campo>
        <Campo rotulo="Empresa (se o post diz)" nome={`${id}-empresa`}>
          <input
            id={`${id}-empresa`}
            value={post.empresa}
            onChange={muda("empresa")}
            maxLength={120}
            placeholder="Sem o nome, a vaga mostra o @ da página"
            className={classesEntrada}
          />
        </Campo>
        <p className="text-body-sm text-ink-muted sm:col-span-2">
          Mande os prints do post (até 4) em “Importar com a IA”, logo abaixo: a IA preenche a vaga e, se estiverem
          vazios, o WhatsApp, o link, o e-mail e a empresa daqui. A página é a que aparece no print. A vaga sai pela conta oficial do Publike, fica 7 dias
          no ar e mostra um botão para cada jeito que o post dá: o WhatsApp com a mensagem pronta, o site e o e-mail já
          escrito. Só os fatos do post vão para a vaga, sem a arte nem o texto dele.
        </p>
      </fieldset>
      <PublicarVagaAdmin
        {...form}
        // a foto do post lida pela IA: o WhatsApp e a empresa do anúncio vêm para o alto, se ainda estão vazios
        // (a página vem pelo @ do print, se a equipe não escolheu e o link do post não disse outra)
        aoLerVaga={(v) => {
          if (v.pagina && v.pagina !== post.handle && !aMao && !handleDoLinkDoPost(post.link)) escolherPagina(v.pagina);
          setPost((p) => ({
            ...p,
            whatsapp: p.whatsapp || (v.whatsapp ? formatarTelefone(v.whatsapp) : ""),
            site: p.site || (v.site ?? ""),
            // o assunto é o deste e-mail: não entra ao lado de um e-mail que a equipe já escreveu
            email: p.email || (v.email ?? ""),
            assunto: p.assunto || (p.email && p.email !== v.email ? "" : (v.assunto ?? "")),
            empresa: p.empresa || (v.contratante ?? ""),
          }));
        }}
        acaoSalvar={publicarVagaVista}
        publicarVarias={publicarVariasVagasVistas}
        depoisDeTodas={(n) => `/admin/vagas-vistas?publicadas=${n}`}
        extras={{
          fonte_handle: post.handle,
          // da página nova: a cidade dela (vazia, a da vaga)
          fonte_cidade: nova?.cidade ?? "",
          fonte_link: post.link,
          fonte_whatsapp: post.whatsapp,
          fonte_site: post.site,
          fonte_email: post.email,
          fonte_assunto: post.assunto,
          fonte_empresa: post.empresa,
        }}
      />
    </div>
  );
}
