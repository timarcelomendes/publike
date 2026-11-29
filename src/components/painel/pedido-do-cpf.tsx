import { Aviso } from "@/components/ui/basicos";
import { MODO_DEMO } from "@/lib/config";
import { VALOR_DO_CPF } from "@/lib/cpf";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { LinkDoCpf } from "./link-do-cpf";

// Com a conferência do CPF ligada (migrações 20271029120000 e 20271031120000), quem contrata sem CNPJ e ainda não
// confirmou o CPF não responde candidato, não manda mensagem, não marca entrevista nem muda a vaga. O aviso fica no
// alto do painel, para a pessoa saber antes de tentar, e não pelo erro. Quem só procura emprego não vê (tem_vaga).
export async function PedidoDoCpf() {
  if (MODO_DEMO) return null;
  const { data, error } = await (await criarClienteServidor()).rpc("meu_cpf");
  if (error || !data) return null;
  const c = data as { precisa?: boolean; tem_vaga?: boolean };
  if (!c.precisa || !c.tem_vaga) return null;
  return (
    <Aviso tipo="alerta" className="mb-6" titulo="Confirme o seu CPF para continuar contratando">
      <p>{VALOR_DO_CPF}</p>
      <p>
        Sem ele, suas vagas continuam no ar, mas você não responde os candidatos, não manda mensagem, não marca
        entrevista nem muda a vaga. É uma vez só e leva 1 minuto.
      </p>
      <LinkDoCpf />
    </Aviso>
  );
}
