import { Handshake, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { Conversa } from "@/components/conversa/conversa";
import { DenunciarConversa } from "@/components/conversa/denunciar-conversa";
import { LinkVoltar } from "@/components/painel/cabecalho-da-pagina";
import { EsqueletoLista } from "@/components/painel/esqueleto";
import { SemLinhaDoPainel } from "@/components/painel/sem-linha-do-painel";
import { SoComSupabase } from "@/components/so-com-supabase";
import { Aviso, Avatar, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { MODO_DEMO } from "@/lib/config";
import { etapaParaMim, linkDaPessoa, vagaDoCurriculo, type VagaDaConversa } from "@/lib/conversas";
import { conversaCom } from "@/lib/servidor/conversas";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Conversa", robots: { index: false } };

// A conversa com uma pessoa: uma só, com o que veio das vagas em comum e da conexão. O alto mostra
// de onde vem a conversa (cada vaga com a etapa, e a conexão).

export default function PaginaConversa({ params }: PageProps<"/painel/conversas/[outro]">) {
  return (
    <>
      {/* uma página das Mensagens: no celular, sem a linha do menu do painel */}
      <SemLinhaDoPainel />
      <Suspense fallback={<EsqueletoLista />}>
        <Conteudo params={params} />
      </Suspense>
    </>
  );
}

/** "Vaga: Repositor" (quem curtiu) ou "Curtiu: Repositor" (quem publicou), com a etapa. */
function DeOnde({ v }: { v: VagaDaConversa }) {
  const publiquei = v.papel === "publiquei";
  const rotulo = v.tipo === "servico" ? (publiquei ? "Pediu" : "Serviço") : publiquei ? "Curtiu" : "Vaga";
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className="min-w-0 truncate text-body-sm text-ink-muted">
        {rotulo}:{" "}
        <Link
          href={publiquei ? `/painel/anuncio/${v.anuncio_id}` : `/anuncio/${v.anuncio_id}`}
          className="text-ink underline underline-offset-2"
        >
          {v.titulo}
        </Link>
      </span>
      {v.etapa !== "novo" && (
        <Selo
          variante={
            v.etapa === "contratado" || v.etapa === "concluido"
              ? "match"
              : v.etapa === "nao_seguiu"
                ? "contorno"
                : "aviso"
          }
        >
          {etapaParaMim(v)}
        </Selo>
      )}
    </li>
  );
}

async function Conteudo({ params }: { params: PageProps<"/painel/conversas/[outro]">["params"] }) {
  if (MODO_DEMO) return <SoComSupabase />;
  const { outro } = await params;
  const usuario = await exigirUsuario(`/painel/conversas/${outro}`);
  const dados = await conversaCom(outro);

  if (dados === undefined) {
    return (
      <Aviso tipo="alerta" titulo="Não deu para abrir a conversa agora">
        Tente de novo em instantes.
      </Aviso>
    );
  }
  if (!dados) {
    return (
      <Vazio
        icone={ShieldAlert}
        titulo="Esta conversa não está disponível"
        acao={<BotaoLink href="/painel/conversas">Ver minhas conversas</BotaoLink>}
      >
        A conversa abre quando dá match ou quando a conexão é aceita, e some se vocês não tiverem mais nenhum dos dois.
      </Vazio>
    );
  }

  const { conversa: c, conversaId, mensagens } = dados;
  // denunciar (migração 20271102120000): a pessoa, e a vaga dela quando quem denuncia se candidatou; com vaga em comum,
  // dá para parar de negociar junto
  const daOutra = c.vagas.find((v) => v.papel === "curti");
  const denunciar = {
    outroId: c.outro_id,
    outroNome: c.outro_nome,
    anuncioId: daOutra?.anuncio_id ?? null,
    podeBloquear: c.vagas.length > 0,
  };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <LinkVoltar href="/painel/conversas">Conversas</LinkVoltar>
      <div className="flex items-start gap-3">
        <Avatar nome={c.outro_nome} foto={c.outro_foto} tamanho={48} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="truncate text-h3">
            <Link href={linkDaPessoa(c)} className="underline-offset-2 hover:underline">
              {c.outro_nome}
            </Link>
          </h2>
          <ul aria-label="De onde vem a conversa" className="flex flex-col gap-1">
            {c.vagas.map((v) => (
              <DeOnde key={v.anuncio_id} v={v} />
            ))}
            {c.conectados && (
              <li className="flex flex-wrap items-center gap-2 text-body-sm text-ink-muted">
                <Handshake aria-hidden className="size-4 shrink-0" />
                <span>Conectados</span>
                <Link
                  href={`/painel/conexoes/${c.outro_id}`}
                  className="text-ink underline underline-offset-2 hover:text-ink"
                >
                  Ver a conexão e os contatos
                </Link>
              </li>
            )}
            {/* sem vaga nem conexão aceita: o pedido de conexão com o contato liberado (migração 20270626120000) */}
            {!c.conectados && c.vagas.length === 0 && (
              <li className="flex flex-wrap items-center gap-2 text-body-sm text-ink-muted">
                <Handshake aria-hidden className="size-4 shrink-0" />
                <span>Pedido de conexão</span>
                <Link
                  href={`/painel/conexoes/${c.outro_id}`}
                  className="text-ink underline underline-offset-2 hover:text-ink"
                >
                  Ver o pedido e os contatos
                </Link>
              </li>
            )}
          </ul>
        </div>
        <DenunciarConversa {...denunciar} />
      </div>
      <Conversa
        outroId={c.outro_id}
        conversaId={conversaId}
        euId={usuario.id}
        outroNome={c.outro_nome}
        iniciais={mensagens}
        vagaDoCurriculo={vagaDoCurriculo(c)}
        conexao={c.vagas.length === 0}
        verLida={dados.verLida}
      />
      {/* div, e não p: o quadro da denúncia (com o formulário) vem junto do link */}
      <div className="text-body-sm text-ink-muted">
        Só vocês dois leem esta conversa. Nunca pague para conseguir trabalho e não mande senha nem foto de documento
        por aqui. Pediram dinheiro, dados ou houve assédio? <DenunciarConversa {...denunciar} comoLink />.
      </div>
    </div>
  );
}
