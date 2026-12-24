import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { PublicarVagaVista } from "@/components/admin/vagas-vistas";
import type { ValoresAnuncio } from "@/components/form-anuncio";
import { Aviso } from "@/components/ui/basicos";
import { TemVoltarProprio } from "@/components/voltar";
import { fichaUsuario } from "@/lib/admin/dados";
import { CIDADES } from "@/lib/constantes";
import { iaConfigurada } from "@/lib/ia/openai";
import { exigirAdminLocal } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Publicar vaga vista" };

// Admin › Vagas vistas › Publicar (migração 20280130120000; claude/plano-vagas-vistas-no-instagram.md): o formulário
// do admin na conta oficial do Publike, com os dados do post no alto. O "Ler da foto" lê a arte do post; a vaga sai
// com os fatos, sem a arte nem o texto do post.

export default function PublicarVagaVistaPagina() {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const c = await exigirAdminLocal();
  const { data, error } = await c.rpc("admin_vagas_vistas");
  if (error || !data) notFound();
  const painel = data as unknown as {
    conta: { id: string } | null;
    fontes: { handle: string; cidade: string; ativa: boolean }[];
  };
  const u = painel.conta ? await fichaUsuario(c, painel.conta.id) : null;

  const voltar = (
    <Link
      href="/admin/vagas-vistas"
      className="inline-flex min-h-11 items-center gap-2 self-start text-label text-ink-muted hover:text-ink"
    >
      <ArrowLeft aria-hidden className="size-4" />
      <TemVoltarProprio />
      Voltar às vagas vistas
    </Link>
  );
  if (!u?.perfil) {
    return (
      <div className="flex max-w-3xl flex-col gap-6">
        {voltar}
        <Aviso tipo="alerta" titulo="Ainda não dá para publicar">
          Falta a conta oficial do Publike, com o perfil feito (privado.config_vagas_vistas).
        </Aviso>
      </div>
    );
  }

  const p = u.perfil;
  const vazio: ValoresAnuncio = {
    contato_direto: false,
    tipo: "vaga",
    titulo: "",
    descricao: "",
    categoria: "",
    regime: null,
    pagamento_valor: null,
    pagamento_unidade: null,
    beneficios: null,
    horario: null,
    vagas: 1,
    cidade: p.cidade,
    bairro: "",
    lat: null,
    lng: null,
  };

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      {voltar}
      <h2 className="text-h2">Publicar vaga vista</h2>
      <PublicarVagaVista
        fontes={painel.fontes.filter((f) => f.ativa).map((f) => ({ handle: f.handle, cidade: f.cidade }))}
        bloqueadas={painel.fontes.filter((f) => !f.ativa).map((f) => f.handle)}
        cidades={CIDADES}
        contaId={u.id}
        inicial={vazio}
        copiada={null}
        vagasDaConta={[]}
        ia={iaConfigurada()}
        agencia={false}
        contatoAgencia={null}
        enderecoPublico
      />
    </div>
  );
}
