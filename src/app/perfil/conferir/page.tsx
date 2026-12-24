import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { SoComSupabase } from "@/components/so-com-supabase";
import { ConferirCpfDaPagina } from "@/components/conferir-cpf-da-pagina";
import { Aviso, Container, Esqueleto } from "@/components/ui/basicos";
import { MODO_DEMO } from "@/lib/config";
import { exigirUsuario } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Confirmar o CPF", robots: { index: false } };

// Confirmar o CPF de quem contrata (migrações 20271029120000 e 20271101120000): o link do pedido no sino, a mensagem do
// WhatsApp e o erro de quem publica por outro caminho chegam aqui; `next` leva de volta (só caminho do próprio site).

type MeuCpf = {
  ligado?: boolean;
  escopo?: "pessoa" | "sem_cnpj";
  precisa?: boolean;
  conferido?: boolean;
  final?: string | null;
  /** como a vaga mostra: "Publicado por Marcelo M." (migração 20271101120000) */
  nome_curto?: string | null;
  conferido_em?: string | null;
  tipo?: string | null;
  tem_cnpj?: boolean;
};

const caminhoSeguro = (v: unknown) =>
  typeof v === "string" && v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v.slice(0, 300) : null;

export default function PaginaConferirCpf({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Container className="max-w-2xl py-8">
      <h1 className="text-h2 sm:text-h1">Confirmar o CPF</h1>
      <Suspense fallback={<Esqueleto className="mt-8 h-96 w-full rounded-lg" />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Conteudo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (MODO_DEMO) return <SoComSupabase />;
  const q = await searchParams;
  const destino = caminhoSeguro(q.next);
  await exigirUsuario(`/perfil/conferir${destino ? `?next=${encodeURIComponent(destino)}` : ""}`);
  const { data, error } = await (await criarClienteServidor()).rpc("meu_cpf");
  if (error) {
    return (
      <Aviso tipo="alerta" className="mt-6" titulo="A conferência do CPF ainda não está disponível">
        Tente de novo mais tarde.
      </Aviso>
    );
  }
  const c = (data ?? {}) as MeuCpf;
  if (c.conferido)
    return (
      <div className="mt-6 flex flex-col gap-4">
        <div role="status" className="flex gap-3 rounded-md bg-surface-300 p-4 text-body-sm">
          <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-cerrado-text" />
          <div className="flex flex-col gap-1">
            <p className="text-label">Seu CPF já está conferido</p>
            <p>
              CPF terminado em {c.final}. Quem se candidata às suas vagas nunca vê o número.
              {c.nome_curto && (
                <>
                  {" "}
                  Nas suas vagas aparece: <strong>Publicado por {c.nome_curto}</strong>
                  {c.nome_curto.endsWith(".") ? "" : "."}
                </>
              )}
            </p>
          </div>
        </div>
        <p>
          <Link href={destino ?? "/publicar"} className="underline underline-offset-2">
            {destino ? "Continuar" : "Publicar uma vaga"}
          </Link>
        </p>
      </div>
    );
  // quem não precisa pode confirmar mesmo assim: as vagas passam a mostrar quem as publicou (migração 20271101120000)
  return (
    <div className="mt-6 flex flex-col gap-4">
      {!c.precisa && (
        <Aviso tipo="info" titulo="Para a sua conta, o CPF é opcional">
          Mas, com ele conferido, as suas vagas mostram quem as publicou
          {/* o selo de verificado pede o CPF ou o e-mail da empresa (migração 20271123120000) */}
          {c.tem_cnpj ? ", e a conta pode pedir o selo de verificado." : "."}
        </Aviso>
      )}
      {/* com o CNPJ no perfil, o "ponha o CNPJ e publique sem o CPF" não serve */}
      <ConferirCpfDaPagina destino={destino} semCnpj={c.tipo !== "pessoa" && !c.tem_cnpj} />
    </div>
  );
}
