import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AvisarAindaContratando, ChamarAindaContratando } from "@/components/admin/ainda-contratando";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { Secao } from "@/components/admin/ui";
import { Aviso, Selo, Vazio } from "@/components/ui/basicos";
import {
  aindaContratando,
  type ContaAindaContratando,
  mensagemAindaContratando,
} from "@/lib/admin/ainda-contratando";
import { plural, rotuloConta, tempoRelativo } from "@/lib/formato";
import { urlDosEmails } from "@/lib/servidor/ambiente";
import { acessoDaEquipe } from "@/lib/supabase/admin";
import { agoraDaRequisicao } from "@/lib/tempo";

export const metadata: Metadata = { title: "Ainda contratando?" };

// Quem publicou vaga e parou (16/12/2026; migração 20280120120000; claude/achado-vagas-novas-e-o-cpf.md). O Marcelo
// aprovou chamar pelo WhatsApp dele, com a mensagem pronta ("Maravilha"), com o link do app ("Adicione o link do app
// também"). O número do Publike fica de fora: a nota está Média, a Meta só deixa mandar a quem aceitou e, fora das 24
// horas, só por modelo. O link da mensagem abre a conversa com o WhatsApp do Publike: quem começa é a empresa, e o robô
// responde de graça, com os botões. O sino e o e-mail (uma vez por conta) levam o "Publicar parecida".

export default function AindaContratando() {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  // o admin do computador do dono ou, no site no ar, a equipe publike.org (Admin › Quem vê cada tela)
  const acesso = await acessoDaEquipe("/admin/ainda-contratando");
  if (!acesso) notFound();
  const agora = await agoraDaRequisicao();
  const d = await aindaContratando(acesso.cliente);
  if (!d) {
    return (
      <Aviso tipo="alerta" titulo="Rode a migração do Ainda contratando?">
        Falta a migração 20280120120000_ainda_contratando.sql neste banco.
      </Aviso>
    );
  }
  const site = urlDosEmails() ?? "https://publike.org";
  const paraChamar = d.contas.filter((c) => c.naLista && !c.chamadoEm);
  const chamadas = d.contas.filter((c) => c.chamadoEm);
  const voltaramSemChamar = d.contas.filter((c) => c.voltouEm && !c.chamadoEm);

  return (
    <Secao
      titulo="Ainda contratando?"
      descricao={`Quem publicou vaga nos últimos ${d.diasDesde} dias e está há mais de ${d.diasSemVaga} sem publicar. Chame pelo seu WhatsApp: a mensagem sai pronta, com o link que abre a conversa com o WhatsApp do Publike (o robô prepara a vaga e manda o botão para publicar) e o link do app. Mande umas 25 por dia, para não parecer envio em massa.`}
    >
      <p className="flex flex-wrap items-center gap-2 text-body-sm text-ink-muted">
        <Selo variante="novo" desde="2026-12-16">
          Novo
        </Selo>
        {plural(d.naLista, "conta na lista", "contas na lista")}, {plural(d.chamadas, "chamada", "chamadas")} e{" "}
        {plural(d.voltaram, "que voltou a publicar", "que voltaram a publicar")}.
      </p>

      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-100 p-4 sm:p-5">
        <h3 className="text-label">O sino e o e-mail</h3>
        <p className="text-body-sm text-ink-muted">
          Uma vez por conta, com a última vaga no Publicar parecida. O e-mail só vai para quem tem e-mail confirmado e
          não desligou os Convites do Publike. Nada sai pelo WhatsApp do Publike nem como aviso no celular.
        </p>
        <details>
          <summary className="cursor-pointer text-body-sm font-semibold underline-offset-2 hover:underline">
            Ver o texto
          </summary>
          <div className="mt-2 flex flex-col gap-2 rounded-md border border-line bg-surface-200 p-3 text-body-sm">
            <p>
              <span className="font-semibold">No sino:</span> {d.sino}
            </p>
            {d.email && (
              <>
                <p>
                  <span className="font-semibold">Assunto do e-mail:</span> {d.email.assunto}
                </p>
                <p className="whitespace-pre-wrap">{d.email.corpo}</p>
                <p>
                  <span className="font-semibold">Botão:</span> {d.email.botao}
                </p>
              </>
            )}
          </div>
        </details>
        <AvisarAindaContratando quantas={d.paraAvisar} />
      </div>

      {paraChamar.length === 0 ? (
        <Vazio icone={Sparkles} titulo="Ninguém para chamar agora">
          Quando uma conta ficar mais de {d.diasSemVaga} dias sem publicar vaga, ela aparece aqui.
        </Vazio>
      ) : (
        <div className="flex flex-col gap-3">
          <h3 className="text-label">Para chamar ({paraChamar.length})</h3>
          <ul className="flex flex-col gap-4">
            {paraChamar.map((c) => (
              <Conta key={c.conta} c={c} agora={agora} site={site} />
            ))}
          </ul>
        </div>
      )}

      {chamadas.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-label">Já chamadas ({chamadas.length})</h3>
          <ul className="flex flex-col gap-4">
            {chamadas.map((c) => (
              <Conta key={c.conta} c={c} agora={agora} site={site} />
            ))}
          </ul>
        </div>
      )}

      {voltaramSemChamar.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-label">Voltaram depois do sino e do e-mail ({voltaramSemChamar.length})</h3>
          <ul className="flex flex-col gap-1 text-body-sm">
            {voltaramSemChamar.map((c) => (
              <li key={c.conta}>
                <Link href={`/admin/usuarios/${c.conta}`} className="underline-offset-2 hover:underline">
                  {c.nome}
                </Link>
                <span className="text-ink-muted"> publicou {tempoRelativo(c.voltouEm as string, agora)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Secao>
  );
}

function Conta({ c, agora, site }: { c: ContaAindaContratando; agora: number; site: string }) {
  const mensagem = mensagemAindaContratando(c, site);
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-surface-100 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="flex flex-col">
          <Link href={`/admin/usuarios/${c.conta}`} className="text-label underline-offset-2 hover:underline">
            {c.nome}
          </Link>
          <span className="text-caption text-ink-muted">
            {rotuloConta(c.tipo)}, {plural(c.vagas, "vaga publicada", "vagas publicadas")},{" "}
            {c.noAr ? `${c.noAr} no ar` : "nenhuma no ar"}
          </span>
        </span>
        <span className="flex flex-col items-end gap-1 text-body-sm text-ink-muted">
          {c.ultimoAcesso && <span>entrou {tempoRelativo(c.ultimoAcesso, agora)}</span>}
          {c.chamadoEm && (
            <span className="text-caption text-cerrado-text">chamada {tempoRelativo(c.chamadoEm, agora)}</span>
          )}
          {c.voltouEm && (
            <Selo variante="match">Voltou a publicar {tempoRelativo(c.voltouEm, agora)}</Selo>
          )}
        </span>
      </div>
      <p className="text-body-sm">
        Última vaga:{" "}
        <Link href={`/anuncio/${c.ultima.id}`} className="underline underline-offset-2">
          {c.ultima.titulo}
        </Link>
        , {tempoRelativo(c.ultima.em, agora)}.
        {c.avisadoEm && (
          <span className="text-ink-muted"> Recebeu o sino e o e-mail {tempoRelativo(c.avisadoEm, agora)}.</span>
        )}
      </p>
      <details>
        <summary className="cursor-pointer text-body-sm font-semibold underline-offset-2 hover:underline">
          Ver a mensagem
        </summary>
        <p className="mt-2 rounded-md border border-line bg-surface-200 p-3 text-body-sm whitespace-pre-wrap">
          {mensagem}
        </p>
      </details>
      <ChamarAindaContratando
        contaId={c.conta}
        whatsapp={c.whatsapp}
        mensagem={mensagem}
        deNovo={Boolean(c.chamadoEm)}
      />
    </li>
  );
}
