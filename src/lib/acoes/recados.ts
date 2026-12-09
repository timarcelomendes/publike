"use server";

import { refresh, revalidatePath } from "next/cache";
import { after } from "next/server";
import { MENSAGEM_DEMO, MODO_DEMO } from "@/lib/config";
import { MOTIVOS_DENUNCIA } from "@/lib/constantes";
import { obterMeuPerfil, obterUsuario } from "@/lib/dados";
import { mensagemDeErro, precisaCompletarPerfil } from "@/lib/erros";
import { criarLocal, pontoDoLocal } from "@/lib/regioes";
import { centroDoBairro } from "@/lib/servidor/cep";
import { processarFilas } from "@/lib/servidor/filas";
import { acessoDaEquipe } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import type { Resultado } from "@/lib/tipos";
import { lerRecado, UUID } from "@/lib/validacao";
import { cidadeDaVisita } from "@/lib/servidor/cidade";

/** O meio do bairro do perfil (nunca a casa). Sem o mapa em 3 segundos, o centro da região ou da cidade. */
async function lugarDoRecado(cidade: string, bairro: string | null) {
  const semMapa = new Promise<null>((resolver) => setTimeout(() => resolver(null), 3000));
  const centro = bairro ? await Promise.race([centroDoBairro(bairro, cidade).catch(() => null), semMapa]) : null;
  const local = criarLocal(cidade, bairro ?? "", "perfil", { centro });
  return local ? { ...pontoDoLocal(local), cidade: local.cidade, bairro: local.bairro || null } : null;
}

export type ResultadoRecado = Resultado & { emRevisao?: boolean };

/** Escreve um recado (texto, foto já enviada para recados/<pessoa>/ e, se quiser, a vaga citada). */
export async function escreverRecado(formData: FormData): Promise<ResultadoRecado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para postar.", ir: "/entrar?next=/" };
  const leitura = lerRecado(formData);
  if (!leitura.success) return { ok: false, erro: leitura.error.issues[0]?.message ?? "Confira o post." };
  const d = leitura.data;
  if (d.foto && !d.foto.startsWith(`${usuario.pessoaId}/`)) return { ok: false, erro: "Envie a foto de novo." };

  const perfil = await obterMeuPerfil();
  if (!perfil) return { ok: false, erro: "Complete seu perfil antes de postar.", ir: "/perfil" };
  const lugar = await lugarDoRecado(perfil.cidade, perfil.bairro);
  if (!lugar) return { ok: false, erro: "Complete a cidade e o bairro no seu perfil.", ir: "/perfil" };

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .rpc("escrever_recado", {
      p_texto: d.texto,
      p_foto: d.foto,
      p_anuncio: d.anuncio_id,
      p_lat: lugar.lat,
      p_lng: lugar.lng,
      p_cidade: lugar.cidade,
      p_bairro: lugar.bairro,
      p_talento: d.talento_id,
      // sem a migração 20270323120000, o post "do meu jeito" vai pela assinatura de antes
      ...(d.modelo !== "livre" ? { p_modelo: d.modelo } : {}),
    })
    .maybeSingle();
  if (error) {
    if (precisaCompletarPerfil(error)) return { ok: false, erro: mensagemDeErro(error), ir: "/perfil" };
    return { ok: false, erro: mensagemDeErro(error, "Não foi possível postar agora.") };
  }
  const emRevisao = data?.status === "revisao";
  if (emRevisao) after(processarFilas);
  refresh();
  return {
    ok: true,
    emRevisao,
    mensagem: emRevisao
      ? "Post enviado. Ele aparece para os outros depois da revisão."
      : "Post enviado: já está no feed.",
  };
}

/** Apaga o próprio recado (some de todo lugar) e a foto dele. */
export async function apagarRecado(id: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(id)) return { ok: false, erro: "Post não encontrado." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: "/entrar?next=/" };
  const supabase = await criarClienteServidor();
  const { data: foto, error } = await supabase.rpc("apagar_recado", { p_recado: id });
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não foi possível apagar agora.") };
  if (foto) await supabase.storage.from("recados").remove([foto]);
  revalidatePath(`/post/${id}`);
  refresh();
  return { ok: true, mensagem: "Post apagado." };
}

/** Troca o texto do próprio recado (com a revisão ligada, ele volta para a revisão). */
export async function editarRecado(id: string, texto: string): Promise<ResultadoRecado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(id)) return { ok: false, erro: "Post não encontrado." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta.", ir: "/entrar?next=/" };
  const dados = new FormData();
  dados.set("texto", texto);
  const leitura = lerRecado(dados);
  if (!leitura.success) {
    const problema = leitura.error.issues.find((i) => i.path[0] === "texto");
    if (problema) return { ok: false, erro: problema.message };
  }
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .rpc("editar_recado", { p_recado: id, p_texto: leitura.data?.texto ?? texto })
    .maybeSingle();
  if (error) return { ok: false, erro: mensagemDeErro(error, "Não foi possível editar o post agora.") };
  const emRevisao = data?.status === "revisao";
  if (emRevisao) after(processarFilas);
  revalidatePath(`/post/${id}`);
  refresh();
  return {
    ok: true,
    emRevisao,
    mensagem: emRevisao ? "Post editado. Ele volta a aparecer para os outros depois da revisão." : "Post editado.",
  };
}

/** Dá (ou tira) a Força de um recado. */
export async function darForca(id: string): Promise<{ ok: true; forcas: number; dei: boolean } | Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(id)) return { ok: false, erro: "Post não encontrado." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para dar Força.", ir: "/entrar?next=/" };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("dar_forca", { p_recado: id }).maybeSingle();
  if (error || !data) return { ok: false, erro: mensagemDeErro(error, "Não foi possível agora. Tente de novo.") };
  return { ok: true, forcas: data.forcas, dei: data.dei };
}

const MOTIVOS: readonly string[] = MOTIVOS_DENUNCIA.map((m) => m.valor);

/** Denuncia um recado (os mesmos motivos da denúncia de anúncio). */
export async function denunciarRecado(id: string, motivo: string, detalhes: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(id)) return { ok: false, erro: "Post não encontrado." };
  if (!MOTIVOS.includes(motivo)) return { ok: false, erro: "Escolha o motivo." };
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para denunciar.", ir: "/entrar?next=/" };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("denunciar_recado", {
    p_recado: id,
    p_motivo: motivo,
    p_detalhes: detalhes.trim().slice(0, 1000) || null,
  });
  if (error) {
    if (error.hint === "repetida") return { ok: true, mensagem: error.message };
    return { ok: false, erro: mensagemDeErro(error) };
  }
  refresh();
  return { ok: true, mensagem: "Denúncia enviada. Obrigado por cuidar da comunidade." };
}

export type Citavel = { id: string; tipo: string; titulo: string; autor: string; bairro: string | null };

/**
 * "Citar vaga": as vagas e serviços no ar pelo nome do cargo ou da empresa (na praça de quem escreve). Com
 * `soMinhas`, só os anúncios da própria conta (sem palavra, todos os que estão no ar).
 */
export async function procurarParaCitar(texto: string, soMinhas = false): Promise<Citavel[]> {
  if (MODO_DEMO) return [];
  const termo = String(texto ?? "")
    .trim()
    .slice(0, 60);
  if (!soMinhas && termo.length < 2) return [];
  const usuario = await obterUsuario();
  if (!usuario) return [];
  const supabase = await criarClienteServidor();
  const agora = new Date().toISOString();
  // a palavra entra no "ilike" sem os curingas
  const parecido = `%${termo.replace(/[%_\\]/g, " ")}%`;

  if (soMinhas) {
    let consulta = supabase
      .from("anuncios")
      .select("id, tipo, titulo, bairro, autor:perfis!anuncios_autor_id_fkey(nome)")
      .eq("autor_id", usuario.id)
      .eq("status", "ativo")
      .gt("expira_em", agora)
      .order("criado_em", { ascending: false })
      .limit(20);
    if (termo.length >= 2) consulta = consulta.ilike("titulo", parecido);
    const { data } = await consulta;
    return (data ?? []).map((a) => ({
      id: a.id,
      tipo: a.tipo,
      titulo: a.titulo,
      autor: a.autor?.nome ?? "",
      bairro: a.bairro,
    }));
  }

  const { centro } = (await cidadeDaVisita()).praca;
  const [porTitulo, empresas] = await Promise.all([
    supabase.rpc("buscar_anuncios", {
      p_lat: centro.lat,
      p_lng: centro.lng,
      p_raio_km: 100,
      p_texto: termo,
      p_ordem: "recentes",
      p_limite: 8,
    }),
    // quem publica (comércio, empresa, agência) com a palavra no nome
    supabase.from("perfis").select("id").neq("tipo", "pessoa").ilike("nome", parecido).limit(10),
  ]);
  const idsDasEmpresas = (empresas.data ?? []).map((p) => p.id);
  const daEmpresa = idsDasEmpresas.length
    ? ((
        await supabase
          .from("anuncios")
          .select("id, tipo, titulo, bairro, autor:perfis!anuncios_autor_id_fkey(nome)")
          .in("autor_id", idsDasEmpresas)
          // a vaga confidencial não aparece pelo nome de quem publicou (migração 20271230120000)
          .eq("contratante_confidencial", false)
          .eq("status", "ativo")
          .gt("expira_em", agora)
          .order("criado_em", { ascending: false })
          .limit(10)
      ).data ?? [])
    : [];
  const vistos = new Set<string>();
  const lista: Citavel[] = [];
  for (const a of porTitulo.data ?? []) {
    vistos.add(a.id);
    lista.push({ id: a.id, tipo: a.tipo, titulo: a.titulo, autor: a.autor_nome, bairro: a.bairro });
  }
  for (const a of daEmpresa) {
    if (vistos.has(a.id)) continue;
    vistos.add(a.id);
    lista.push({ id: a.id, tipo: a.tipo, titulo: a.titulo, autor: a.autor?.nome ?? "", bairro: a.bairro });
  }
  return lista.slice(0, 10);
}

export type CurriculoCitavel = {
  id: string;
  nome: string;
  titulo: string | null;
  bairro: string | null;
  /** o currículo de quem está escrevendo */
  seu?: boolean;
};

/**
 * "Compartilhar currículo": as pessoas da aba Talentos pelo nome, cargo ou habilidade (as do bairro de
 * quem escreve primeiro). Sem palavra, o currículo da própria pessoa (se estiver na aba) e os que
 * atualizaram por último.
 */
export async function procurarCurriculoParaCitar(texto: string): Promise<CurriculoCitavel[]> {
  if (MODO_DEMO) return [];
  const termo = String(texto ?? "")
    .trim()
    .slice(0, 60);
  const usuario = await obterUsuario();
  if (!usuario) return [];
  const perfil = await obterMeuPerfil();
  const supabase = await criarClienteServidor();
  const comPalavra = termo.length >= 2;
  const [porCurriculo, porNome, meu] = await Promise.all([
    // o cargo, as habilidades e os cursos do currículo
    supabase.rpc("buscar_talentos", {
      p_texto: comPalavra ? termo : null,
      p_cidade: null,
      p_bairro: perfil?.bairro ?? null,
      p_limite: 10,
      p_deslocamento: 0,
    }),
    // o nome: as pessoas com a palavra no nome, conferidas uma a uma (só vale quem está na aba Talentos)
    comPalavra
      ? supabase
          .from("perfis")
          .select("id")
          .eq("tipo", "pessoa")
          .ilike("nome", `%${termo.replace(/[%_\\]/g, " ")}%`)
          .limit(6)
      : Promise.resolve({ data: [] as { id: string }[] }),
    // o próprio currículo (só se estiver na aba Talentos), primeiro da lista quando não há palavra
    comPalavra ? Promise.resolve(null) : supabase.rpc("talento_resumo", { p_perfil: usuario.id }).maybeSingle(),
  ]);
  const doNome = await Promise.all(
    (porNome.data ?? []).map(
      async ({ id }) => (await supabase.rpc("talento_resumo", { p_perfil: id }).maybeSingle()).data,
    ),
  );
  const vistos = new Set<string>();
  const lista: CurriculoCitavel[] = [];
  for (const t of [meu?.data ?? null, ...doNome, ...(porCurriculo.data ?? [])]) {
    if (!t || vistos.has(t.perfil_id)) continue;
    vistos.add(t.perfil_id);
    lista.push({
      id: t.perfil_id,
      nome: t.nome,
      titulo: t.titulo ?? t.cargos?.[0] ?? null,
      bairro: t.bairro,
      seu: t.perfil_id === usuario.id,
    });
  }
  // o próprio currículo sempre em primeiro
  lista.sort((a, b) => Number(Boolean(b.seu)) - Number(Boolean(a.seu)));
  return lista.slice(0, 10);
}

/** Moderação: liberar (vai ao ar) ou remover (com o motivo para quem escreveu). */
export async function moderarRecado(id: string, decisao: "liberar" | "remover", nota?: string): Promise<Resultado> {
  if (MODO_DEMO) return { ok: false, erro: MENSAGEM_DEMO };
  if (!UUID.test(id) || !["liberar", "remover"].includes(decisao)) return { ok: false, erro: "Pedido inválido." };
  const acesso = await acessoDaEquipe(["/admin/denuncias", "/admin/anuncios"]);
  if (!acesso) return { ok: false, erro: "Só a moderação pode fazer isso.", ir: "/entrar?next=/admin/denuncias" };
  const { error } = await acesso.cliente.rpc("moderar_recado", {
    p_recado: id,
    p_decisao: decisao,
    p_nota: (nota ?? "").trim().slice(0, 500) || null,
  });
  if (error) return { ok: false, erro: mensagemDeErro(error) };
  refresh();
  return {
    ok: true,
    mensagem: decisao === "remover" ? "Post removido. Quem escreveu recebe o aviso." : "Pronto: post no ar.",
  };
}
