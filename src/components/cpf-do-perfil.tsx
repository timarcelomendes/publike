import { ShieldCheck } from "lucide-react";
import { BotaoLink } from "@/components/ui/botao";
import { MODO_DEMO } from "@/lib/config";
import { VALOR_DO_CPF } from "@/lib/cpf";
import { criarClienteServidor } from "@/lib/supabase/servidor";

// O CPF na página do perfil (migração 20271101120000): conferido, como as vagas mostram quem as publicou; sem ele, o que
// a pessoa ganha e o caminho para confirmar. Só para quem contrata (empresa, comércio, agência ou quem tem vaga). O
// número do CPF nunca aparece, só os 2 últimos.

const DIA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short" });

type MeuCpf = {
  precisa?: boolean;
  conferido?: boolean;
  final?: string | null;
  nome_curto?: string | null;
  conferido_em?: string | null;
  tipo?: string | null;
  tem_vaga?: boolean;
};

export async function CpfDoPerfil() {
  if (MODO_DEMO) return null;
  const { data, error } = await (await criarClienteServidor()).rpc("meu_cpf");
  if (error || !data) return null;
  const c = data as MeuCpf;
  // quem só procura emprego não vê
  if (c.tipo === "pessoa" && !c.tem_vaga && !c.conferido) return null;
  return (
    <section
      id="perfil-cpf"
      aria-labelledby="perfil-cpf-titulo"
      className="mt-8 flex scroll-mt-24 flex-col gap-3 rounded-lg border border-line bg-surface-200 p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-cerrado-text" />
        <div className="min-w-0">
          <h2 id="perfil-cpf-titulo" className="text-h3">
            {c.conferido ? "CPF conferido" : "CPF de quem publica"}
          </h2>
          {c.conferido ? (
            <p className="mt-1 text-body-sm text-ink-muted">
              CPF terminado em {c.final}
              {c.conferido_em ? `, conferido na Receita em ${DIA.format(new Date(c.conferido_em))}` : ""}.
              {c.nome_curto && (
                <>
                  {" "}
                  Nas suas vagas aparece: <strong className="text-ink">Publicado por {c.nome_curto}</strong>
                  {c.nome_curto.endsWith(".") ? "" : "."}
                </>
              )}{" "}
              O número nunca aparece.
            </p>
          ) : (
            <p className="mt-1 text-body-sm text-ink-muted">
              {VALOR_DO_CPF}
              {c.precisa && " Para publicar e responder os candidatos, confirme o seu CPF."}
            </p>
          )}
        </div>
      </div>
      {!c.conferido && (
        <span>
          <BotaoLink href="/perfil/conferir?next=%2Fperfil" variante={c.precisa ? "primario" : "secundario"} tamanho="sm">
            Confirmar o CPF
          </BotaoLink>
        </span>
      )}
    </section>
  );
}
