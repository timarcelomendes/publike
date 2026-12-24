import { UserPlus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { Busca, Filtros, linkCom, Paginacao } from "@/components/admin/ui";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { Aviso, Avatar, Selo, Vazio } from "@/components/ui/basicos";
import { classesBotao } from "@/components/ui/botao";
import { listarUsuarios, POR_PAGINA, type AndamentoSemCurriculo } from "@/lib/admin/dados";
import {
  ehParaSempre,
  formatarDataCurta,
  formatarLugar,
  formatarNumero,
  formatarTelefone,
  nomeDoProvedor,
  primeiro,
  rotuloConta,
  tempoRelativo,
} from "@/lib/formato";
import { exigirAdminLocal } from "@/lib/supabase/admin";
import { agoraDaRequisicao } from "@/lib/tempo";

export const metadata: Metadata = { title: "Usuários" };

const FILTROS = [
  { valor: "todos", nome: "Todos" },
  { valor: "suspensos", nome: "Suspensos" },
  { valor: "banidos", nome: "Banidos" },
  { valor: "moderadores", nome: "Moderadores" },
  { valor: "verificados", nome: "Verificados" },
  { valor: "agencias_a_verificar", nome: "Agências a verificar" },
  { valor: "agencias", nome: "Agências" },
  { valor: "sem_perfil", nome: "Sem perfil" },
];

// Mais filtros (21/11/2026; Marcelo: "quero filtros por tipo, perfil"; migração 20270821120000): cada linha vale junto
// com as outras e com o filtro de cima.
const TIPOS = [
  { valor: "todos", nome: "Todos os tipos" },
  { valor: "pessoa", nome: "Pessoa" },
  { valor: "comercio", nome: "Comércio" },
  { valor: "empresa", nome: "Empresa" },
  { valor: "agencia", nome: "Agência" },
];
const ENTRADAS = [
  { valor: "todas", nome: "Entrou por qualquer forma" },
  { valor: "email", nome: "E-mail" },
  { valor: "phone", nome: "Celular" },
  { valor: "google", nome: "Google" },
  { valor: "facebook", nome: "Facebook" },
  { valor: "linkedin_oidc", nome: "LinkedIn" },
];
const CURRICULOS = [
  { valor: "todos", nome: "Com ou sem currículo" },
  { valor: "com", nome: "Com currículo" },
  { valor: "sem", nome: "Sem currículo" },
];
const PROCURA = [
  { valor: "todos", nome: "Procura qualquer coisa" },
  { valor: "trabalho", nome: "Procura trabalho" },
  { valor: "contrata", nome: "Contrata" },
  { valor: "servico", nome: "Oferece serviço" },
];

/** O valor do endereço, se é uma das opções (a primeira é "todos"). */
function opcao(lista: { valor: string }[], v: string | undefined) {
  return v && lista.some((o, i) => i > 0 && o.valor === v) ? v : null;
}

/** "Curtiu 2 vagas (1 deu match) · lembrete do currículo há 3 horas" (quem está sem currículo). */
function textoDoAndamento(a: AndamentoSemCurriculo, agora: number) {
  const curtidas =
    a.curtidas === 0
      ? "Não curtiu nenhuma vaga"
      : `Curtiu ${a.curtidas === 1 ? "1 vaga" : `${formatarNumero(a.curtidas)} vagas`}${
          a.matches > 0 ? ` (${a.matches === 1 ? "1 deu match" : `${formatarNumero(a.matches)} deram match`})` : ""
        }`;
  const lembrete =
    a.lembretes > 0 && a.lembreteEm
      ? a.lembretes === 1
        ? `lembrete do currículo ${tempoRelativo(a.lembreteEm, agora)}`
        : `${a.lembretes} lembretes do currículo, o último ${tempoRelativo(a.lembreteEm, agora)}`
      : null;
  return [curtidas, lembrete].filter(Boolean).join(" · ");
}

export default function Usuarios({ searchParams }: PageProps<"/admin/usuarios">) {
  return (
    <Suspense fallback={<EsqueletoLista />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/admin/usuarios">["searchParams"] }) {
  const c = await exigirAdminLocal();
  const sp = await searchParams;
  const q = (primeiro(sp.q) ?? "").trim().slice(0, 80);
  const pedido = primeiro(sp.filtro) ?? "todos";
  const filtro = FILTROS.some((f) => f.valor === pedido) ? pedido : "todos";
  const pagina = Math.max(1, Math.floor(Number(primeiro(sp.pagina))) || 1);
  const mais = {
    tipo: opcao(TIPOS, primeiro(sp.tipo)),
    entrada: opcao(ENTRADAS, primeiro(sp.entrada)),
    curriculo: opcao(CURRICULOS, primeiro(sp.curriculo)),
    procura: opcao(PROCURA, primeiro(sp.procura)),
  };
  const [{ itens, total, curriculos, andamento }, agora] = await Promise.all([
    listarUsuarios(c, q || null, filtro, pagina, mais),
    agoraDaRequisicao(),
  ]);
  const atuais = { q: q || null, filtro: filtro === "todos" ? null : filtro, ...mais };
  const linha = (rotulo: string, chave: keyof typeof mais, opcoes: { valor: string; nome: string }[]) => (
    <Filtros
      discreto
      rotulo={rotulo}
      opcoes={opcoes}
      atual={mais[chave] ?? opcoes[0].valor}
      link={(v) => linkCom("/admin/usuarios", atuais, { [chave]: v === opcoes[0].valor ? null : v, pagina: null })}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      {primeiro(sp.excluida) === "1" && <Aviso tipo="sucesso" titulo="Conta apagada." />}
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <Busca
            acao="/admin/usuarios"
            valor={q}
            placeholder="Nome, e-mail ou WhatsApp"
            ocultos={{ filtro: atuais.filtro, ...mais }}
          />
        </div>
        <Link href="/admin/usuarios/nova" className={classesBotao("primario")}>
          <UserPlus aria-hidden />
          Criar conta
        </Link>
      </div>
      <Filtros
        rotulo="Filtrar contas"
        opcoes={FILTROS}
        atual={filtro}
        link={(v) => linkCom("/admin/usuarios", atuais, { filtro: v === "todos" ? null : v, pagina: null })}
      />
      {linha("Tipo da conta", "tipo", TIPOS)}
      {linha("Como entrou", "entrada", ENTRADAS)}
      {linha("Currículo", "curriculo", CURRICULOS)}
      {linha("O que procura", "procura", PROCURA)}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-body-sm text-ink-muted" aria-live="polite">
          {total === 1 ? "1 conta" : `${formatarNumero(total)} contas`}
          {q && ` para “${q}”`}
        </p>
        {/* as que não existem mais: quem apagou, quando e por quê (migração 20270113120000) */}
        <Link href="/admin/usuarios/apagadas" className="text-label text-ink-muted underline underline-offset-2">
          Contas apagadas
        </Link>
      </div>

      {itens.length === 0 ? (
        <Vazio icone={UsersRound} titulo="Nenhuma conta encontrada">
          Tente outro nome, e-mail ou filtro.
        </Vazio>
      ) : (
        <ul className="flex flex-col gap-2">
          {itens.map((u) => {
            const banida = u.suspensao_tipo === "banimento" || ehParaSempre(u.suspenso_ate, agora);
            return (
              <li key={u.id}>
                <Link
                  href={`/admin/usuarios/${u.id}`}
                  className="flex gap-3 rounded-lg border border-line bg-surface-200 p-4 transition-colors hover:bg-surface-300"
                >
                  <Avatar nome={u.nome ?? u.email ?? "?"} foto={u.foto} tamanho={44} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-label">{u.nome ?? "Sem perfil ainda"}</span>
                      {u.moderador && <Selo variante="neutro">Moderador</Selo>}
                      {u.verificado && <Selo variante="match">Verificado</Selo>}
                      {curriculos[u.id] === "salvo" && <Selo variante="contorno">Com currículo</Selo>}
                      {curriculos[u.id] === "pdf" && <Selo variante="perigo">Mandou o PDF e não salvou</Selo>}
                      {curriculos[u.id] === "nao" && <Selo variante="aviso">Sem currículo</Selo>}
                      {u.suspenso_ate &&
                        (banida ? (
                          <Selo variante="perigo">Banida</Selo>
                        ) : (
                          <Selo variante="aviso">Suspensa até {formatarDataCurta(u.suspenso_ate)}</Selo>
                        ))}
                    </div>
                    <p className="truncate text-body-sm text-ink-muted">
                      {[
                        u.email ?? (u.telefone ? formatarTelefone(u.telefone) : null),
                        nomeDoProvedor(u.provedor),
                        u.tipo ? rotuloConta(u.tipo) : null,
                        u.cidade ? formatarLugar(u.bairro, u.cidade) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="text-body-sm text-ink-muted">
                      Entrou {tempoRelativo(u.criado_em, agora)}
                      {u.ultimo_acesso && ` · último acesso ${tempoRelativo(u.ultimo_acesso, agora)}`}
                      {` · ${u.anuncios_total} ${u.anuncios_total === 1 ? "anúncio" : "anúncios"}`}
                      {u.anuncios_no_ar > 0 && ` (${u.anuncios_no_ar} no ar)`}
                      {u.denuncias_recebidas > 0 && (
                        <span className="text-terra-text">
                          {` · ${u.denuncias_recebidas} ${u.denuncias_recebidas === 1 ? "denúncia" : "denúncias"}`}
                        </span>
                      )}
                    </p>
                    {/* sem currículo: onde a pessoa parou e se o lembrete já saiu (claude/plano-mais-curriculos.md) */}
                    {andamento[u.id] && (
                      <p className="text-body-sm text-ink-muted">{textoDoAndamento(andamento[u.id], agora)}</p>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Paginacao
        pagina={pagina}
        total={total}
        porPagina={POR_PAGINA}
        link={(p) => linkCom("/admin/usuarios", atuais, { pagina: p > 1 ? String(p) : null })}
      />
    </div>
  );
}
