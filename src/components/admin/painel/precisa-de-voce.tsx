import { CircleCheck, TriangleAlert } from "lucide-react";
import Link from "@/components/link";
import { Suspense } from "react";
import { itensDaSaude } from "@/components/admin/saude";
import { Situacao } from "@/components/admin/ui";
import {
  configDoSite,
  empresasComGenteEsperando,
  listarChavesServidor,
  respostasNovasDaEquipe,
  saudeDoSite,
} from "@/lib/admin/dados";
import { resumoDoAdmin } from "@/lib/admin/painel";
import { selosNoAdmin } from "@/lib/admin/selos";
import { vagasParadas } from "@/lib/admin/vagas-paradas";
import { plural, tempoRelativo } from "@/lib/formato";
import { situacaoFilas } from "@/lib/servidor/filas";
import { itensPagamentos, situacaoPagamentos } from "@/lib/servidor/situacao-pagamentos";
import { criarClienteAdmin, type ClienteBanco } from "@/lib/supabase/admin";

// "Precisa de você" (claude/plano-indicadores-do-admin.md), no alto da Visão geral, só no admin: o que pede ação,
// junto. Com tudo em dia, uma linha verde. A pergunta ao site no ar sobre os pagamentos carrega à parte.

type Item = { chave: string; numero: number | null; titulo: string; apoio: string; href: string };

const HORAS_ESPERA = 48;

type AlertaDoSistema = { chave: string; titulo: string; detalhe: string | null; desde: string; vezes: number };

/**
 * Os alertas do sistema abertos (migração 20270513120000): uma peça de fora mudou e o Publike deixou de entender, como
 * a página de vagas da Gupy. A equipe também recebe o e-mail, na primeira vez.
 */
/** As denúncias abertas nas conversas (migração 20271102120000), com os avisos automáticos do chat. */
async function denunciasDasConversas(c: ClienteBanco): Promise<{ canal: string; criado_em: string }[]> {
  const { data, error } = await c.rpc("admin_denuncias_conversa", { p_status: "aberta" });
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: não deu para ler as denúncias das conversas: ${error.message}`);
    return [];
  }
  return Array.isArray(data) ? (data as { canal: string; criado_em: string }[]) : [];
}

type ComunidadeParaOlhar = { olhar: number; sugeridas: number; esperando: number };

/**
 * A comunidade (migração 20280114120000): o que a IA reteve ou não revisou, as sugeridas da equipe que esperam o OK e
 * as perguntas sem resposta há mais de 48 horas (só a equipe responde onde não tem Referência).
 */
async function comunidadeParaOlhar(c: ClienteBanco, agora: number): Promise<ComunidadeParaOlhar | null> {
  const { data, error } = await c.rpc("admin_comunidade");
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: não deu para ler a comunidade: ${error.message}`);
    return null;
  }
  type P = { estado: string; criada_em: string; respondida_em: string | null; respostas: { estado: string }[] };
  const perguntas = ((data as { perguntas?: P[] } | null)?.perguntas ?? []) as P[];
  const limite = agora - HORAS_ESPERA * 3600e3;
  return {
    olhar: perguntas.filter(
      (p) =>
        p.estado === "retida" ||
        p.estado === "pendente" ||
        p.respostas.some((r) => r.estado === "retida" || r.estado === "pendente"),
    ).length,
    sugeridas: perguntas.filter((p) => p.estado === "sugerida").length,
    esperando: perguntas.filter((p) => p.estado === "no_ar" && !p.respondida_em && Date.parse(p.criada_em) < limite)
      .length,
  };
}

async function alertasDoSistema(c: ClienteBanco): Promise<AlertaDoSistema[]> {
  const { data, error } = await c.rpc("admin_alertas_do_sistema");
  if (error) {
    if (error.code !== "PGRST202") console.error(`Publike: não deu para ler os alertas do sistema: ${error.message}`);
    return [];
  }
  return data ?? [];
}

export async function PrecisaDeVoce({ agora }: { agora: number }) {
  const c = criarClienteAdmin();
  const [saude, respostas, chaves, config, n, esperando, paradas, alertas, selos, conversas, comunidade] =
    await Promise.all([
      saudeDoSite(c),
      respostasNovasDaEquipe(c),
      listarChavesServidor(c),
      configDoSite(c),
      resumoDoAdmin(),
      empresasComGenteEsperando(c, agora).catch(() => null),
      vagasParadas(c, agora).catch(() => null),
      alertasDoSistema(c).catch(() => []),
      selosNoAdmin(c).catch(() => null),
      denunciasDasConversas(c).catch(() => []),
      comunidadeParaOlhar(c, agora).catch(() => null),
    ]);

  const itens: Item[] = [];
  const saudeItens = saude ? itensDaSaude(saude, agora) : [];
  for (const s of saudeItens.filter((i) => !i.ok)) {
    // a moderação vira um item por fila, cada um abrindo a lista já filtrada (com as abas para ver o resto)
    if (s.tema === "Moderação" && saude) {
      const m = saude.moderacao;
      const desde = m.desde ? `O mais antigo chegou ${tempoRelativo(m.desde, agora)}` : "Esperando você";
      const filas: [string, number, string, string][] = [
        [
          "anuncios",
          m.anuncios,
          plural(m.anuncios, "anúncio em análise", "anúncios em análise"),
          "/admin/anuncios?status=em_analise",
        ],
        ["recados", m.recados, plural(m.recados, "post retido", "posts retidos"), "/admin/denuncias?aba=recados"],
        [
          "avaliacoes",
          m.avaliacoes,
          plural(m.avaliacoes, "avaliação retida", "avaliações retidas"),
          "/admin/denuncias?aba=avaliacoes",
        ],
        [
          "denuncias",
          m.denuncias,
          plural(m.denuncias, "denúncia aberta", "denúncias abertas"),
          "/admin/denuncias?aba=anuncios",
        ],
      ];
      for (const [chave, n, titulo, href] of filas.filter((f) => f[1] > 0)) {
        itens.push({ chave: `moderacao-${chave}`, numero: n, titulo, apoio: `Moderação · ${desde}`, href });
      }
      continue;
    }
    itens.push({ chave: s.tema, numero: null, titulo: s.tema, apoio: s.texto, href: s.href });
  }
  if (esperando) {
    const limite = agora - HORAS_ESPERA * 3600e3;
    const empresas = esperando.filter((e) => e.esperando.some((p) => Date.parse(p.desde) < limite));
    const pessoas = empresas.reduce((t, e) => t + e.esperando.filter((p) => Date.parse(p.desde) < limite).length, 0);
    if (pessoas > 0) {
      itens.push({
        chave: "esperando",
        numero: pessoas,
        titulo: `${plural(pessoas, "curtida esperando", "curtidas esperando")} há mais de ${HORAS_ESPERA} h`,
        apoio: `Em ${plural(empresas.length, "empresa", "empresas")}`,
        href: `/admin/esperando?mais_de=${HORAS_ESPERA}`,
      });
    }
  }
  if (paradas?.length) {
    itens.push({
      chave: "paradas",
      numero: paradas.length,
      titulo: plural(paradas.length, "vaga parada", "vagas paradas"),
      apoio: "Sem candidato há mais de 24 h",
      href: "/admin/vagas-paradas",
    });
  }
  // o selo de verificado com base (migração 20271123120000): a agência também pede o selo (com o CPF ou o e-mail da
  // empresa); sem a migração, a lista das agências sem o selo, como antes
  if (selos) {
    if (selos.pedidos.length > 0) {
      const agencias = selos.pedidos.filter((p) => p.tipo === "agencia").length;
      itens.push({
        chave: "pedidos-de-selo",
        numero: selos.pedidos.length,
        titulo: plural(selos.pedidos.length, "pedido de selo", "pedidos de selo"),
        apoio: agencias
          ? `${plural(agencias, "agência", "agências")}: com o selo, publica mais vagas por dia`
          : `O mais antigo chegou ${tempoRelativo(selos.pedidos[0].pedido_em, agora)}`,
        href: "/admin/selos#pedidos",
      });
    }
    if (selos.reincidentes.length > 0) {
      itens.push({
        chave: "selos-sem-resposta",
        numero: selos.reincidentes.length,
        titulo: `${plural(selos.reincidentes.length, "conta com selo deixou", "contas com selo deixaram")} candidatos sem resposta de novo`,
        apoio: "Tirar o selo ou manter",
        href: "/admin/selos#sem-resposta",
      });
    }
  } else if (n.perfis.agencias_a_verificar > 0) {
    itens.push({
      chave: "agencias",
      numero: n.perfis.agencias_a_verificar,
      titulo: `${plural(n.perfis.agencias_a_verificar, "agência espera", "agências esperam")} o CNPJ`,
      apoio: "Verificada, a agência pode ter mais vagas no ar",
      href: "/admin/usuarios?filtro=agencias_a_verificar",
    });
  }
  // a comunidade (migração 20280114120000): um item só, com o que pede a equipe
  if (comunidade && comunidade.olhar + comunidade.sugeridas + comunidade.esperando > 0) {
    const partes = [
      comunidade.olhar ? plural(comunidade.olhar, "retida ou sem revisão", "retidas ou sem revisão") : null,
      comunidade.sugeridas ? plural(comunidade.sugeridas, "sugerida espera o OK", "sugeridas esperam o OK") : null,
      comunidade.esperando
        ? `${plural(comunidade.esperando, "pergunta", "perguntas")} sem resposta há mais de ${HORAS_ESPERA} h`
        : null,
    ].filter(Boolean);
    itens.push({
      chave: "comunidade",
      numero: comunidade.olhar + comunidade.sugeridas + comunidade.esperando,
      titulo: "Comunidade: perguntas para olhar",
      apoio: partes.join("; "),
      href: "/admin/comunidade",
    });
  }
  // as denúncias nas conversas, com os avisos automáticos de golpe no chat (migração 20271124120000)
  if (conversas.length > 0) {
    const automaticas = conversas.filter((d) => d.canal === "automatico").length;
    itens.push({
      chave: "conversas",
      numero: conversas.length,
      titulo: plural(conversas.length, "denúncia numa conversa", "denúncias nas conversas"),
      apoio: automaticas
        ? `${plural(automaticas, "aviso automático", "avisos automáticos")} de pedido de pagamento`
        : `A mais antiga chegou ${tempoRelativo(conversas[conversas.length - 1].criado_em, agora)}`,
      href: "/admin/denuncias?aba=conversas",
    });
  }
  if (respostas && respostas.length > 0) {
    itens.push({
      chave: "respostas",
      numero: respostas.length,
      titulo: plural(respostas.length, "resposta à equipe", "respostas à equipe"),
      apoio: "Ninguém abriu ainda: veja embaixo",
      href: "#responderam",
    });
  }

  const filas = situacaoFilas();
  const temChave = chaves.length > 0;
  const faltando =
    !temChave ||
    !filas.smtp ||
    !filas.enderecoEmails ||
    (config.ia_moderacao && !filas.ia) ||
    config.avisos_para.length === 0;
  const emDia = saudeItens.filter((i) => i.ok).map((i) => i.tema.charAt(0).toLowerCase() + i.tema.slice(1));

  return (
    <section
      aria-labelledby="precisa-titulo"
      className="flex flex-col gap-3 rounded-lg border border-line-strong bg-surface-200 p-4 sm:p-5"
    >
      <h2 id="precisa-titulo" className="text-h3">
        {itens.length || alertas.length ? "Precisa de você" : "Precisa de você: nada agora"}
      </h2>
      {alertas.map((a) => (
        // em cima de tudo e na largura toda: algo de fora parou de funcionar
        <div key={a.chave} role="alert" className="flex gap-3 rounded-md border-2 border-danger bg-surface-100 p-3 sm:p-4">
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-label">{a.titulo}</p>
            {a.detalhe && <p className="text-body-sm break-words">{a.detalhe}</p>}
            <p className="text-body-sm text-ink-muted">
              Começou {tempoRelativo(a.desde, agora)}
              {a.vezes > 1 ? ` · aconteceu ${a.vezes} vezes` : ""}. O e-mail vai uma vez só, para quem recebe os avisos
              da equipe; este aviso sai daqui sozinho quando voltar a funcionar.
            </p>
          </div>
        </div>
      ))}
      {itens.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {itens.map((i) => (
            <li key={i.chave}>
              <Link
                href={i.href}
                className="flex h-full gap-3 rounded-md bg-surface-100 p-3 transition-colors hover:bg-surface-300"
              >
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-terra-soft text-label text-terra-text"
                >
                  {i.numero ?? "!"}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-label">{i.titulo}</span>
                  <span className="text-body-sm text-ink-muted">{i.apoio}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {emDia.length > 0 && (
        <p className="flex items-start gap-2 text-body-sm text-ink-muted">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-cerrado-text" />
          Em dia: {emDia.join(", ")}.
        </p>
      )}
      <Suspense fallback={<p className="text-body-sm text-ink-muted">Conferindo os pagamentos…</p>}>
        <PagamentosNoQuadro />
      </Suspense>
      {faltando && (
        <details className="rounded-md bg-surface-300 p-3 text-body-sm">
          <summary className="cursor-pointer text-label">Falta configurar</summary>
          <div className="mt-2 flex flex-col gap-2">
            <Situacao ok={Boolean(filas.smtp)}>
              E-mail no servidor (SMTP_SERVIDOR, SMTP_USUARIO, SMTP_SENHA e SMTP_REMETENTE).{" "}
              <Link href="/admin/emails?aba=configuracoes" className="underline">
                Ver e-mails
              </Link>
            </Situacao>
            <Situacao ok={Boolean(filas.enderecoEmails)}>
              Endereço do site no ar para os links dos e-mails (PUBLIKE_URL_PUBLICA no seu computador).{" "}
              <Link href="/admin/emails?aba=configuracoes" className="underline">
                Ver e-mails
              </Link>
            </Situacao>
            <Situacao ok={temChave}>
              Chave do servidor, para o site publicado mandar e-mails e rodar a IA.{" "}
              <Link href="/admin/chaves" className="underline">
                Ver chaves
              </Link>
            </Situacao>
            <Situacao ok={config.avisos_para.length > 0}>
              Quem recebe os avisos da equipe (denúncia, cadastro, anúncio tirado do ar).{" "}
              <Link href="/admin/emails?aba=configuracoes#configuracoes" className="underline">
                Escolher
              </Link>
            </Situacao>
            {config.ia_moderacao && (
              <Situacao ok={filas.ia}>
                Chave da IA no servidor (OPENAI_API_KEY ou ANTHROPIC_API_KEY).{" "}
                <Link href="/admin/ia" className="underline">
                  Ver IA
                </Link>
              </Situacao>
            )}
          </div>
        </details>
      )}
      {respostas && respostas.length > 0 && (
        <div id="responderam" className="flex flex-col gap-1 border-t border-line pt-3">
          <h3 className="text-label">Responderam a equipe</h3>
          <p className="text-body-sm text-ink-muted">Abrir a conta marca como vistas.</p>
          <ul className="flex flex-col divide-y divide-line">
            {respostas.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 py-2.5 text-body-sm">
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/admin/usuarios/${r.conta_id}`} className="text-label underline underline-offset-2">
                    {r.nome ?? "Conta sem nome"}
                  </Link>
                  <span className="text-ink-muted">
                    sobre “{r.assunto}” · {tempoRelativo(r.criado_em, agora)}
                  </span>
                </span>
                <span className="line-clamp-3 whitespace-pre-line">{r.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Os pagamentos: em dia numa linha; o que falta, item por item (o resto em Admin › Pagamentos). */
async function PagamentosNoQuadro() {
  const itens = itensPagamentos(await situacaoPagamentos(criarClienteAdmin()));
  const faltam = itens.filter((i) => !i.ok);
  if (!faltam.length) {
    return (
      <p className="flex items-start gap-2 text-body-sm text-ink-muted">
        <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-cerrado-text" />
        Pagamentos em dia: o site no ar fala com o Asaas e os avisos estão chegando.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {faltam.map((i) => (
        <Situacao key={i.texto} ok={false}>
          {i.texto}{" "}
          <Link href="/admin/pagamentos" className="underline">
            Ver pagamentos
          </Link>
        </Situacao>
      ))}
    </div>
  );
}
