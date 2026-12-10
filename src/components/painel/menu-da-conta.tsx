import { MODO_DEMO } from "@/lib/config";
import { TIPOS_CONTA } from "@/lib/constantes";
import type { TipoConta } from "@/lib/tipos";
import {
  ajudaDaIADisponivel,
  copilotoLiberado,
  obterMeuCurriculo,
  obterMeuPerfil,
  obterUsuario,
  recursosPagos,
} from "@/lib/dados";
import { marcaDoRecurso } from "@/lib/recursos-pagos";
import { vapidPublica } from "@/lib/servidor/ambiente";
import { contadoresDoPainel } from "@/lib/servidor/contadores-do-painel";
import { equipeDaConta, minhasContas } from "@/lib/servidor/equipe";
import { atividadesDoMenu } from "@/lib/servidor/modo";
import { visaoDoPainel } from "@/lib/servidor/visao-do-painel";
import { agoraDaRequisicao } from "@/lib/tempo";
import { MenuPainel } from "./menu-painel";

/**
 * O menu do painel com os números (quem espera resposta, pedidos, mensagens novas e pedidos
 * de conexão, que as Mensagens somam) de todas as atividades da conta. Fica no painel e na página
 * Talentos.
 */
export async function MenuDaConta({ semAConta = false }: { semAConta?: boolean } = {}) {
  if (MODO_DEMO) {
    return (
      <MenuPainel
        atividades={["trabalhar"]}
        contadores={{ responder: 0, pedidos: 0, mensagens: 0 }}
        nome={null}
      />
    );
  }
  const [perfil, atividades, usuario, contas, contadores, copiloto, recursos, agora, curriculo, visao] =
    await Promise.all([
      obterMeuPerfil().catch(() => null),
      atividadesDoMenu(),
      obterUsuario(),
      // a conta da pessoa e as das equipes de que faz parte (com mais de uma, dá para trocar)
      minhasContas().catch(() => []),
      // os mesmos números da grade do painel
      contadoresDoPainel(),
      copilotoLiberado(),
      recursosPagos(),
      agoraDaRequisicao(),
      // undefined: não deu para ler (sem o "Falta")
      obterMeuCurriculo().catch(() => undefined),
      // o painel simples ou o completo de quem contrata (null: a conta não contrata)
      visaoDoPainel(),
    ]);
  // quem contrata: a conta e o "Publicar vaga" no alto do menu (o painel novo, 08/11/2026)
  const contrata = atividades.includes("contratar") && perfil !== null;
  const agencia = perfil?.tipo === "agencia";
  const [equipe, foto] = contrata
    ? await Promise.all([
        agencia ? equipeDaConta().then((l) => l?.length ?? null).catch(() => null) : Promise.resolve(null),
        ajudaDaIADisponivel().catch(() => false),
      ])
    : [null, false];
  // a pílula segue a conta: "15 dias grátis", "faltam N dias" no teste, nada depois de liberado e, sem o recurso,
  // o grátis de cada mês ("5 grátis por mês", "1 grátis por vaga")
  const pilulas = recursos
    ? {
        copiloto: marcaDoRecurso(recursos.copiloto, agora, "copiloto").curto,
        testes: marcaDoRecurso(recursos.testes, agora, "testes").curto,
        // sem a migração 20270104120000, a Entrevista em vídeo não entra no menu (undefined)
        video: recursos.video.indisponivel ? undefined : marcaDoRecurso(recursos.video, agora, "video").curto,
        automacoes: recursos.automacoes.indisponivel
          ? undefined
          : marcaDoRecurso(recursos.automacoes, agora, "automacoes").curto,
      }
    : undefined;
  return (
    <MenuPainel
      atividades={atividades}
      contadores={contadores}
      nome={perfil?.nome ?? null}
      tipoConta={perfil?.tipo ?? null}
      contas={contas}
      papel={usuario?.papel ?? "dono"}
      // o Hoje de quem procura trabalho (a atividade principal) é a grade das seções
      gradeNoHoje={atividades[0] === "trabalhar"}
      copiloto={copiloto}
      pilulas={pilulas}
      semCurriculo={perfil?.tipo === "pessoa" && atividades.includes("trabalhar") && curriculo === null}
      // em Talentos, o cartão da conta já fica em cima do menu: a conta não se repete
      conta={
        contrata && perfil && !semAConta
          ? {
              nome: perfil.nome,
              foto: perfil.foto,
              tipo: TIPOS_CONTA[perfil.tipo as TipoConta]?.nome ?? "Empresa",
              bairro: perfil.bairro,
              verificado: perfil.verificado,
              equipe,
            }
          : null
      }
      publicar={contrata ? { foto, agencia } : null}
      vapid={contrata ? vapidPublica() : undefined}
      visao={visao}
    />
  );
}
