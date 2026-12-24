import { ImageUp, UsersRound } from "lucide-react";
import Link from "@/components/link";
import { iaLigadaNoSite } from "@/lib/dados";
import { cidadeDaVisita } from "@/lib/servidor/cidade";
import { pessoasQueChegaram } from "@/lib/servidor/contas-perto";
import { Container } from "../ui/basicos";

const DIAS = 30;

/**
 * "Tem a arte da vaga? Mande a foto.": leva ao quadro da foto no Publicar (também sem conta: a IA lê a foto e o
 * login só é pedido ao publicar). Só com a leitura por IA ligada.
 * Na home do visitante, com as pessoas que chegaram à praça de quem visita nos últimos 30 dias (03/12/2026, Marcelo:
 * "Talvez dentro do quadro amarelo"): o número era um quadro próprio ("816 pessoas e empresas chegaram") que não
 * levava a nada; aqui ele é o motivo para publicar. Com menos de 20, nada (número pequeno parece vazio). "A maioria
 * procurando trabalho": em 03/12/2026, 443 das 727 pessoas novas de Goiânia e região já tinham se candidatado a vaga.
 */
export async function FaixaArte({ logado }: { logado: boolean }) {
  if (!(await iaLigadaNoSite())) return null;
  const destino = "/publicar#arte";
  const praca = logado ? null : (await cidadeDaVisita()).praca;
  const chegaram = praca ? await pessoasQueChegaram({ dias: DIAS, cidades: praca.cidades }) : null;
  return (
    <Container className="mt-12 sm:mt-16">
      <section
        aria-labelledby="faixa-arte"
        className="flex flex-col gap-4 rounded-lg bg-ipe p-5 text-on-ipe sm:flex-row sm:items-center sm:gap-8 sm:p-8 lg:rounded-[28px] lg:px-10"
      >
        <span className="hidden size-14 shrink-0 items-center justify-center rounded-md bg-on-ipe/10 sm:flex">
          <ImageUp aria-hidden className="size-7" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id="faixa-arte" className="text-h2 sm:text-[32px] sm:leading-[36px]">
            Tem a arte da vaga? Mande a foto.
          </h2>
          <p className="text-body sm:text-body-lg">
            O Publike lê a imagem, preenche a vaga e você só confere. Publicar é grátis.
          </p>
          {praca && chegaram !== null && chegaram >= 20 && (
            <p className="mt-2 flex items-start gap-2 text-body-sm sm:text-body">
              <UsersRound aria-hidden className="mt-0.5 size-4 shrink-0 sm:size-5" />
              <span>
                <strong className="tabular-nums">{chegaram} pessoas</strong> chegaram ao Publike em {praca.nome} nos
                últimos {DIAS} dias, a maioria procurando trabalho.
              </span>
            </p>
          )}
        </div>
        <Link
          href={logado ? destino : `/entrar?next=${encodeURIComponent(destino)}`}
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 self-start rounded-md bg-ink px-5 text-label text-surface-100 transition-opacity hover:opacity-90 sm:self-center"
        >
          <ImageUp aria-hidden className="size-4" />
          Publicar pela foto
        </Link>
      </section>
    </Container>
  );
}
