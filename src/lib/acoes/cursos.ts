"use server";

import { refresh } from "next/cache";
import { registrarFunilVisitante } from "@/lib/acoes/funil-visitante";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { MAX_CURSOS } from "@/lib/constantes";
import { cursoGratis, jaNoCurriculo, textoNoCurriculo } from "@/lib/cursos-gratis";
import { obterUsuario } from "@/lib/dados";
import { mensagemDeErro } from "@/lib/erros";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";

// Cursos grátis (claude/plano-cursos-gratis.md): o curso feito entra no currículo com um toque, e os toques contam
// no funil (sem saber quem foi; migração 20271206120000).

/** "Já fiz: pôr no currículo": acrescenta o curso aos cursos do currículo (sem repetir, até 12). */
export async function porCursoNoCurriculo(chave: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const curso = cursoGratis(typeof chave === "string" ? chave : null);
  if (!curso) return { ok: false, erro: "Não achamos esse curso." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para pôr o curso no currículo.", ir: "/entrar?next=/cursos" };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from("curriculos").select("cursos").eq("perfil_id", usuario.id).maybeSingle();
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não deu para abrir o seu currículo agora.") };
  if (!data)
    return {
      ok: false,
      erro: "Primeiro faça o seu currículo (leva uns 3 minutos). Depois é só voltar aqui e pôr o curso.",
      ir: "/perfil/curriculo",
    };
  const cursos = Array.isArray(data.cursos) ? data.cursos : [];
  if (jaNoCurriculo(curso, cursos)) return { ok: true, mensagem: "Esse curso já está no seu currículo." };
  if (cursos.length >= MAX_CURSOS)
    return {
      ok: false,
      erro: `O seu currículo já tem ${MAX_CURSOS} cursos. Tire um em Meu currículo para pôr este.`,
      ir: "/perfil/curriculo#cursos",
    };
  const { error: erroAoSalvar } = await supabase
    .from("curriculos")
    .update({ cursos: [...cursos, textoNoCurriculo(curso, new Date().getFullYear())] })
    .eq("perfil_id", usuario.id);
  if (erroAoSalvar) return { ok: false, erro: mensagemDeErro(erroAoSalvar, "Não deu para pôr o curso agora.") };
  await registrarFunilVisitante("curso_no_curriculo");
  refresh();
  return { ok: true, mensagem: "Pronto: o curso entrou no seu currículo e já conta para as vagas." };
}

/** O toque em "Fazer o curso" (só o número do dia). */
export async function contarToqueNoCurso(): Promise<void> {
  await registrarFunilVisitante("curso_tocou");
}

/** A página aberta (só o número do dia). */
export async function contarPaginaDeCursos(): Promise<void> {
  await registrarFunilVisitante("cursos_pagina");
}
