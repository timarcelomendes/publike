import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Aviso, Container, Esqueleto } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { MODO_DEMO } from "@/lib/config";
import { obterUsuario } from "@/lib/dados";
import { primeiro } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { WHATSAPP_OFICIAL } from "@/lib/whatsapp-oficial";

export const metadata: Metadata = { title: "Assumir a vaga", robots: { index: false, follow: false } };

// A empresa assume a vaga vista no Instagram (migração 20280130120000; claude/plano-vagas-vistas-no-instagram.md): o
// link chega pelo WhatsApp do Publike, só para o mesmo número que está na vaga, e entra com esse número. A vaga passa
// para a conta dela, vira uma vaga comum com o contato direto, e abre o painel da vaga.

const TOKEN = /^[0-9a-f]{64}$/;

const MOTIVO: Record<string, string> = {
  vencido: "Este link venceu (vale 2 dias). Mande de novo a mensagem “Quero assumir a vaga” para o WhatsApp do Publike.",
  usado: "Esta vaga já foi assumida por outra conta. Se não foi você, fale com a equipe pelo WhatsApp do Publike.",
  fora: "Esta vaga já saiu do ar. Para publicar de novo, é grátis: mande a vaga para o WhatsApp do Publike.",
};

export default function AssumirVaga({ searchParams }: PageProps<"/vaga-vista/assumir">) {
  return (
    <Container className="max-w-2xl py-10">
      <Suspense fallback={<Esqueleto className="h-32" />}>
        {searchParams.then((sp) => (
          <Assumir token={primeiro(sp.t) ?? ""} />
        ))}
      </Suspense>
    </Container>
  );
}

async function Assumir({ token }: { token: string }) {
  const aqui = `/vaga-vista/assumir?t=${token}`;
  if (MODO_DEMO || !TOKEN.test(token))
    return <Problema texto="Este link não está completo. Abra de novo pelo WhatsApp." />;
  if (!(await obterUsuario())) redirect(`/entrar?next=${encodeURIComponent(aqui)}`);
  const { data, error } = await (await criarClienteServidor()).rpc("assumir_vaga_vista", { p_token: token });
  if (error) {
    // sem o CPF conferido, quem publica sem CNPJ confirma antes (a vaga passa na volta)
    if (error.hint === "conferir_cpf") redirect(`/perfil/conferir?next=${encodeURIComponent(aqui)}`);
    console.error(`Publike: a vaga vista não passou para a conta: ${error.message}`);
    return <Problema texto="Não deu para passar a vaga agora. Tente de novo em alguns minutos." />;
  }
  const r = (data ?? {}) as { ok?: boolean; erro?: string; anuncio?: string };
  if (r.ok && r.anuncio) redirect(`/painel/anuncio/${r.anuncio}`);
  if (r.erro === "entrar") redirect(`/entrar?next=${encodeURIComponent(aqui)}`);
  // a conta entrou, mas ainda não tem o perfil do negócio: faz e volta
  if (r.erro === "perfil") redirect(`/perfil?next=${encodeURIComponent(aqui)}`);
  return <Problema texto={MOTIVO[r.erro ?? ""] ?? MOTIVO.vencido} />;
}

function Problema({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h2">Assumir a vaga</h1>
      <Aviso tipo="alerta" titulo="A vaga não passou para a sua conta">
        {texto}
      </Aviso>
      <BotaoLink href={`https://wa.me/${WHATSAPP_OFICIAL.numero}`} className="self-start">
        Abrir o WhatsApp do Publike
      </BotaoLink>
    </div>
  );
}
