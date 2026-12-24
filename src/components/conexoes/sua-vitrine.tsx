import { ArrowRight, Eye, FileText, Handshake, PartyPopper, UserPlus } from "lucide-react";
import Link from "@/components/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/basicos";
import { AbertoAPropostas } from "@/components/vitrine/aberto-a-propostas";
import { formatarLugar } from "@/lib/formato";
import type { MinhaVitrine } from "@/lib/servidor/vitrine";

// O alto de Conexões para quem procura trabalho (03/12/2026; Marcelo: "deixá-la mais atraente"): como as empresas veem
// a pessoa (a aba Talentos), o que aconteceu (quem viu, os pedidos, as conexões) e o "Trabalhando, aberto a propostas".

function Numero({ href, n, nome, icone, destaque = false }: {
  href: string;
  n: number;
  nome: string;
  icone: ReactNode;
  destaque?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex min-w-0 flex-col gap-0.5 rounded-md border px-3 py-2.5 transition-colors ${
        destaque ? "border-ipe bg-ipe text-on-ipe hover:opacity-90" : "border-hero-line hover:bg-white/10"
      }`}
    >
      <span className="flex items-center gap-1.5 font-display text-h3 tabular-nums">
        {icone}
        {n}
      </span>
      <span className={`text-body-sm leading-tight ${destaque ? "" : "text-on-hero-muted"}`}>{nome}</span>
    </Link>
  );
}

export function SuaVitrine({
  nome,
  foto,
  bairro,
  cidade,
  oQueFaz,
  vitrine,
  visitas,
  pedidos,
  conexoes,
}: {
  nome: string;
  foto: string | null;
  bairro: string | null;
  cidade: string;
  /** o "o que você faz" do currículo */
  oQueFaz: string | null;
  vitrine: MinhaVitrine | null;
  /** quem viu o perfil nos últimos 7 dias */
  visitas: number;
  /** os pedidos de conexão para responder */
  pedidos: number;
  conexoes: number;
}) {
  const semCurriculo = vitrine ? !vitrine.tem_curriculo : false;
  const escondido = vitrine ? vitrine.tem_curriculo && !vitrine.na_vitrine : false;
  const novo = vitrine?.comecei && !vitrine.comecei.no_curriculo ? vitrine.comecei : null;
  return (
    <section
      aria-labelledby="sua-vitrine"
      className="flex flex-col gap-4 overflow-hidden rounded-lg bg-hero p-4 text-on-hero shadow-card sm:p-5"
    >
      <div className="flex items-center gap-3">
        <Avatar nome={nome} foto={foto} tamanho={52} colorida />
        <div className="min-w-0">
          <h2 id="sua-vitrine" className="font-display text-h3">
            Você na vitrine das empresas
          </h2>
          <p className="truncate text-body-sm text-on-hero-muted">
            {[oQueFaz, formatarLugar(bairro, cidade)].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Numero href="/painel/visitas" n={visitas} nome="viram você em 7 dias" icone={<Eye aria-hidden className="size-5" />} />
        <Numero
          href="/painel/conexoes?aba=conectadas&f=responder"
          n={pedidos}
          nome={pedidos === 1 ? "pedido a responder" : "pedidos a responder"}
          icone={<UserPlus aria-hidden className="size-5" />}
          destaque={pedidos > 0}
        />
        <Numero
          href="/painel/conexoes?aba=conectadas&f=conectadas"
          n={conexoes}
          nome={conexoes === 1 ? "conexão" : "conexões"}
          icone={<Handshake aria-hidden className="size-5" />}
        />
      </div>

      {novo && (
        <Link
          href="/perfil/trabalho-novo"
          className="flex items-center gap-3 rounded-md bg-surface-100 px-3.5 py-3 text-ink transition-colors hover:bg-surface-200"
        >
          <PartyPopper aria-hidden className="size-5 shrink-0 text-cerrado-text" />
          <span className="min-w-0 flex-1 text-body-sm">
            <strong className="font-semibold">Parabéns pelo trabalho novo!</strong> Ponha {novo.cargo}
            {novo.empresa ? ` (${novo.empresa})` : ""} no currículo com um toque.
          </span>
          <ArrowRight aria-hidden className="size-5 shrink-0" />
        </Link>
      )}

      {semCurriculo ? (
        <Link
          href="/perfil/curriculo?para=talentos"
          className="flex items-center gap-3 rounded-md bg-ipe px-3.5 py-3 text-on-ipe transition-opacity hover:opacity-90"
        >
          <FileText aria-hidden className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 text-body-sm">
            <strong className="font-semibold">Faça o seu currículo</strong> e apareça para as empresas da região, mesmo
            sem vaga aberta. Leva uns 3 minutos.
          </span>
          <ArrowRight aria-hidden className="size-5 shrink-0" />
        </Link>
      ) : escondido ? (
        <Link
          href="/perfil/curriculo#quem-acha"
          className="flex items-center gap-3 rounded-md border border-hero-line px-3.5 py-3 transition-colors hover:bg-white/10"
        >
          <FileText aria-hidden className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 text-body-sm">
            <strong className="font-semibold">Seu currículo está escondido da aba Talentos.</strong> Mostre para as
            empresas acharem você.
          </span>
          <ArrowRight aria-hidden className="size-5 shrink-0" />
        </Link>
      ) : (
        vitrine && (
          <div className="rounded-md border border-hero-line px-3.5 py-3">
            <AbertoAPropostas inicial={vitrine.aberto} claro />
          </div>
        )
      )}
    </section>
  );
}
