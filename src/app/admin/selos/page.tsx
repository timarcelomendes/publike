import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { SeloVerificado } from "@/components/admin/acoes-conta";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { AvisarSelosSemBase, DecisaoDoSelo, RecusarPedidoDoSelo } from "@/components/admin/selos";
import { Secao } from "@/components/admin/ui";
import { Aviso, Selo } from "@/components/ui/basicos";
import { selosNoAdmin, type PedidoNoAdmin, type Reincidente } from "@/lib/admin/selos";
import { formatarCnpj, linkReceita } from "@/lib/cnpj";
import { formatarDataCurta, plural, rotuloConta, tempoRelativo } from "@/lib/formato";
import { DIAS_DAS_SUSPENSAS } from "@/lib/selo";
import { exigirAdminLocal } from "@/lib/supabase/admin";
import { agoraDaRequisicao } from "@/lib/tempo";

export const metadata: Metadata = { title: "Selos" };

// Admin › Selos (migração 20271123120000), só no computador do dono. O selo de verificado novo pede o CNPJ e quem
// cuida da conta (o CPF conferido ou o e-mail de domínio próprio), e a equipe aprova. Marcelo (02/12/2026): "Para os
// novos, aceita sem verificado, se quiser verificado, preenche...", "quem tem selo [...] não poderia [perder], pelo
// menos neste momento" e "a empresa que ficar sem responder seus candidatos perde o selo também, se for reincidente..
// passa pelo admin". Aqui: os pedidos, quem tem o selo e teve duas vagas suspensas por falta de resposta em 90 dias
// (tirar ou manter) e quem tem o selo sem a base (o pedido do CPF ou do e-mail, sem tirar nada).

export default function PaginaSelos() {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      <Conteudo />
    </Suspense>
  );
}

/** O motivo que a conta recebe ao perder o selo, já escrito (dá para mudar antes de tirar). */
function motivoDe(r: Reincidente) {
  const vagas = r.vagas.map((v) => `“${v.titulo}” (${formatarDataCurta(v.quando)})`);
  const lista = vagas.length > 1 ? `${vagas.slice(0, -1).join(", ")} e ${vagas[vagas.length - 1]}` : vagas[0];
  return `${r.vagas.length} vagas que passaram o prazo sem retorno aos candidatos (suspensas ou “Responde devagar”) nos últimos ${DIAS_DAS_SUSPENSAS} dias: ${lista}.`.slice(
    0,
    300,
  );
}

function BaseDoPedido({ p }: { p: PedidoNoAdmin }) {
  return (
    <ul className="flex list-disc flex-col gap-0.5 pl-5 text-body-sm">
      {p.cpf && (
        <li>
          CPF conferido: {p.cpf.nome}, final {p.cpf.final}
        </li>
      )}
      {p.emails.length > 0 && <li className="break-words">E-mail da empresa: {p.emails.join(", ")}</li>}
      {p.suspensas > 0 && (
        <li className="text-danger">
          {plural(p.suspensas, "vaga", "vagas")} sem retorno no prazo (suspensa ou “Responde devagar”) nos últimos{" "}
          {DIAS_DAS_SUSPENSAS} dias
        </li>
      )}
    </ul>
  );
}

async function Conteudo() {
  const c = await exigirAdminLocal();
  const [s, agora] = await Promise.all([selosNoAdmin(c), agoraDaRequisicao()]);
  if (!s) {
    return (
      <Aviso tipo="alerta" titulo="Rode a migração dos selos">
        Falta a migração 20271123120000_selo_com_base.sql neste banco.
      </Aviso>
    );
  }
  const avisaveis = s.sem_base.filter(
    (x) => !x.avisado_em || agora - new Date(x.avisado_em).getTime() > 30 * 86_400_000,
  ).length;

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-3xl text-body-sm text-ink-muted">
        O CNPJ mostra que a empresa existe, não quem está por trás da conta. O selo novo pede também quem cuida dela: o
        CPF conferido na Receita ou o e-mail de login com o domínio da empresa. Quem tinha o selo antes de 02/12/2026
        continua com ele.
      </p>

      <Secao
        id="pedidos"
        titulo={`Pedidos de selo${s.pedidos.length ? ` (${s.pedidos.length})` : ""}`}
        descricao="Confira na ficha os dados da Receita e se o nome do CPF ou o domínio do e-mail combinam com a empresa. A conta recebe a resposta no sino e por e-mail."
      >
        {s.pedidos.length === 0 ? (
          <p className="text-body-sm text-ink-muted">Nenhum pedido esperando. Quando uma conta pedir o selo, ele aparece aqui.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {s.pedidos.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/usuarios/${p.id}`} className="text-label underline-offset-2 hover:underline">
                    {p.nome}
                  </Link>
                  <Selo variante="contorno">{rotuloConta(p.tipo)}</Selo>
                  <span className="text-body-sm text-ink-muted">pediu {tempoRelativo(p.pedido_em, agora)}</span>
                </div>
                {p.cnpj && (
                  <p className="text-body-sm text-ink-muted">
                    CNPJ <span className="font-mono text-ink">{formatarCnpj(p.cnpj)}</span>
                    {p.cidade ? ` · ${p.cidade}` : ""} ·{" "}
                    <a href={linkReceita(p.cnpj)} target="_blank" rel="noopener noreferrer" className="underline">
                      Conferir na Receita
                    </a>
                  </p>
                )}
                <BaseDoPedido p={p} />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <SeloVerificado usuarioId={p.id} verificado={false} agencia={p.tipo === "agencia"} />
                  <div className="min-w-0 flex-1">
                    <RecusarPedidoDoSelo usuarioId={p.id} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao
        id="sem-resposta"
        titulo={`Deixaram candidatos sem resposta de novo${s.reincidentes.length ? ` (${s.reincidentes.length})` : ""}`}
        descricao={`Contas com o selo e duas vagas ou mais suspensas por falta de resposta nos últimos ${DIAS_DAS_SUSPENSAS} dias (alguém esperou mais de 5 dias e o prazo de 3 dias do aviso passou). Contam só as de depois de 02/12/2026: na primeira, a conta recebeu o aviso de que o selo podia sair. “Manter” tira a conta da lista até a próxima suspensão.`}
      >
        {s.reincidentes.length === 0 ? (
          <p className="text-body-sm text-ink-muted">Ninguém agora: quem tem o selo está respondendo os candidatos no prazo.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {s.reincidentes.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/usuarios/${r.id}`} className="text-label underline-offset-2 hover:underline">
                    {r.nome}
                  </Link>
                  <Selo variante="contorno">{rotuloConta(r.tipo)}</Selo>
                  {r.mantido_em && (
                    <span className="text-body-sm text-ink-muted">
                      mantido em {formatarDataCurta(r.mantido_em)}; outra vaga foi suspensa depois
                    </span>
                  )}
                </div>
                <ul className="flex list-disc flex-col gap-0.5 pl-5 text-body-sm">
                  {r.vagas.map((v) => (
                    <li key={`${v.id}-${v.quando}`}>
                      <Link href={`/admin/anuncios/${v.id}`} className="underline-offset-2 hover:underline">
                        {v.titulo}
                      </Link>{" "}
                      <span className="text-ink-muted">
                        · suspensa {tempoRelativo(v.quando, agora)}
                        {v.esperando ? ` · ${plural(v.esperando, "pessoa esperando", "pessoas esperando")}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
                <DecisaoDoSelo usuarioId={r.id} motivoPadrao={motivoDe(r)} />
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao
        id="sem-base"
        titulo={`Com o selo, sem mostrar quem cuida da conta${s.sem_base.length ? ` (${s.sem_base.length})` : ""}`}
        descricao={
          <>
            O selo continua. O pedido sai no sino e por e-mail, no máximo um a cada 30 dias, com o link para Perfil ›
            Conta. {plural(s.antigos, "conta tinha", "contas tinham")} o selo antes de 02/12/2026;{" "}
            {s.antigos_com_base} já {s.antigos_com_base === 1 ? "mostrou" : "mostraram"} quem cuida da conta.
            {s.pessoas
              ? ` ${plural(s.pessoas, "conta de pessoa física tem", "contas de pessoa física têm")} o selo, de antes da regra do CNPJ: continuam com ele e ficam fora do pedido.`
              : ""}
          </>
        }
        acoes={<AvisarSelosSemBase quantos={avisaveis} />}
      >
        <details className="rounded-md border border-line px-4 py-3">
          <summary className="cursor-pointer text-label text-ink-muted marker:text-ink-muted">O texto do pedido</summary>
          <div className="mt-2 flex flex-col gap-2 text-body-sm">
            <p className="text-label">Selo de verificado: mostre quem cuida da conta</p>
            <p>
              O selo de verificado agora mostra também quem cuida da conta, e não só o CNPJ: o CNPJ mostra que a empresa
              existe, mas não quem está por trás da conta. Sua conta continua com o selo.
            </p>
            <p>
              Para deixar o selo completo, confirme o CPF de quem cuida da conta (leva 1 minuto e o número nunca aparece)
              ou entre com o e-mail da empresa, em Perfil › Conta › Selo de verificado.
            </p>
          </div>
        </details>
        {s.sem_base.length === 0 ? (
          <p className="text-body-sm text-ink-muted">
            Toda conta com o selo já confirmou o CPF ou entra com o e-mail da empresa.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {s.sem_base.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-body-sm">
                <Link href={`/admin/usuarios/${x.id}`} className="text-label underline-offset-2 hover:underline">
                  {x.nome}
                </Link>
                <span className="text-ink-muted">{rotuloConta(x.tipo)}</span>
                <span className="text-ink-muted">
                  {x.avisado_em
                    ? `pedido mandado ${tempoRelativo(x.avisado_em, agora)}${x.vezes && x.vezes > 1 ? ` (${x.vezes} vezes)` : ""}`
                    : "ainda sem o pedido"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </div>
  );
}
