"use server";

import { revalidatePath } from "next/cache";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { cpfValido, limparCpf, nascimentoDoCampo, palavrasDoNome } from "@/lib/cpf";
import { obterUsuario } from "@/lib/dados";
import { chaveDoServidor } from "@/lib/servidor/ambiente";
import { cifrarCpf, codigoDoCpf, conferenciaPronta, conferirNaReceita } from "@/lib/servidor/conferir-cpf";
import { dentroDoLimite, embaralhar, enderecoDeQuemPediu } from "@/lib/servidor/limite";
import { registrarAcesso } from "@/lib/servidor/registro-de-acesso";
import { criarClienteServidor } from "@/lib/supabase/servidor";

// Confirmar o CPF de quem publica vaga sem CNPJ (migração 20271029120000). O CPF, o nome e a data de nascimento são
// conferidos na Receita; o CPF fica cifrado e os candidatos veem só "CPF conferido". Até 5 tentativas por dia por conta
// (cada consulta custa, e o limite impede que o formulário sirva para testar CPF de outras pessoas).

export type CampoDoCpf = "cpf" | "nome" | "nascimento";
export type ResultadoDoCpf = { ok: true } | { ok: false; erro: string; campo?: CampoDoCpf };

const TENTATIVAS_POR_DIA = 5;

export async function conferirMeuCpf(d: { cpf: string; nome: string; nascimento: string }): Promise<ResultadoDoCpf> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para confirmar o CPF." };

  const cpf = limparCpf(typeof d?.cpf === "string" ? d.cpf : "");
  const nome = (typeof d?.nome === "string" ? d.nome : "").replace(/\s+/g, " ").trim().slice(0, 200);
  const nascimento = nascimentoDoCampo(typeof d?.nascimento === "string" ? d.nascimento : "");
  if (!cpfValido(cpf)) return { ok: false, erro: "Confira o CPF: os números não fecham.", campo: "cpf" };
  if (palavrasDoNome(nome).length < 2)
    return { ok: false, erro: "Escreva o nome completo, como no documento.", campo: "nome" };
  if (!nascimento) return { ok: false, erro: "Escreva a data de nascimento assim: 25/03/1990.", campo: "nascimento" };

  const chave = chaveDoServidor();
  if (!conferenciaPronta() || !chave) {
    console.error("Publike: a conferência do CPF foi pedida, mas falta a DIDIT_API_KEY, a CPF_CHAVE ou a chave do servidor.");
    return { ok: false, erro: "Não deu para conferir o CPF agora. Tente de novo mais tarde ou fale com a equipe." };
  }
  // quem dispara em sequência (na memória do servidor; o banco conta as do dia)
  if (!dentroDoLimite(`cpf:${usuario.id}`, 5, 600_000) || !dentroDoLimite(`cpf-ip:${embaralhar(await enderecoDeQuemPediu())}`, 10, 3_600_000))
    return { ok: false, erro: "Espere um minuto e tente de novo." };

  const supabase = await criarClienteServidor();
  const { data: feitas, error: erroFeitas } = await supabase.rpc("servidor_tentativas_cpf", { p_chave: chave });
  if (erroFeitas) {
    console.error("Publike: não deu para contar as tentativas do CPF:", erroFeitas.message);
    return { ok: false, erro: "Não deu para conferir o CPF agora. Tente de novo em alguns minutos." };
  }
  if (Number(feitas) >= TENTATIVAS_POR_DIA)
    return { ok: false, erro: "Você já tentou 5 vezes hoje. Tente de novo amanhã ou fale com a equipe do Publike." };

  const codigo = codigoDoCpf(cpf);
  const r = await conferirNaReceita(cpf, nascimento, nome, usuario.id);
  await registrarAcesso(supabase, "conferir_cpf");

  if (r.resultado === "conferido") {
    const { error } = await supabase.rpc("servidor_guardar_cpf", {
      p_chave: chave,
      p_cpf_cifrado: cifrarCpf(cpf),
      p_cpf_hash: codigo,
      p_cpf_final: cpf.slice(-2),
      p_nome: r.nome ?? nome,
      p_fonte: r.fonte,
      ...(r.pedido ? { p_pedido: r.pedido } : {}),
    });
    if (error) {
      console.error("Publike: o CPF conferido não foi guardado:", error.message);
      return { ok: false, erro: "O CPF bateu, mas não deu para guardar agora. Tente de novo." };
    }
    revalidatePath("/perfil/conferir");
    return { ok: true };
  }

  const { error: erroAnotar } = await supabase.rpc("servidor_anotar_cpf", {
    p_chave: chave,
    p_resultado: r.resultado,
    p_fonte: r.fonte,
    ...(r.pedido ? { p_pedido: r.pedido } : {}),
    p_cpf_hash: codigo,
    ...(r.detalhe ? { p_motivo: r.detalhe } : {}),
  });
  if (erroAnotar) console.warn("Publike: a tentativa do CPF não foi anotada:", erroAnotar.message);

  if (r.resultado === "menor") return { ok: false, erro: "Para publicar vaga, é preciso ter 18 anos ou mais." };
  if (r.resultado === "invalido") return { ok: false, erro: "Confira o CPF e a data de nascimento.", campo: "cpf" };
  if (r.resultado === "indisponivel") {
    // o problema é do Publike (a chave, o saldo na Didit): não é a Receita, e não adianta a pessoa insistir agora
    if (r.falha === "conta")
      return {
        ok: false,
        erro: "Não deu para conferir o CPF agora, por um problema do nosso lado. Tente de novo mais tarde. Se continuar, fale com a equipe do Publike.",
      };
    if (r.falha === "receita")
      return {
        ok: false,
        erro: "A Receita não respondeu agora. Tente de novo em alguns minutos: o que você escreveu continua aqui.",
      };
    return {
      ok: false,
      erro: "Não deu para conferir o CPF agora. Tente de novo em alguns minutos: o que você escreveu continua aqui.",
    };
  }
  if (r.motivo === "nome")
    return {
      ok: false,
      erro: "O nome não bate com o do CPF na Receita. Escreva o nome completo, como no documento.",
      campo: "nome",
    };
  if (r.motivo === "nascimento")
    return { ok: false, erro: "A data de nascimento não bate com a do CPF na Receita.", campo: "nascimento" };
  return { ok: false, erro: "Esse CPF não foi encontrado na Receita. Confira os números.", campo: "cpf" };
}
