import { ArrowRight, BadgeCheck, Sparkles } from "lucide-react";
import Link from "@/components/link";
import { MODO_DEMO } from "@/lib/config";
import { formatarLugar, plural, tempoRelativo } from "@/lib/formato";
import { distanciaCurta } from "@/lib/rota-curriculo";
import { estadosDeConexao } from "@/lib/servidor/conexoes";
import { contasPerto, nomeNaLista } from "@/lib/servidor/contas-perto";
import { lugaresDosTalentos } from "@/lib/servidor/mapa-dos-talentos";
import { linkDosProntos, prontosDasMinhasVagas, vagasDeEstagioComProntos } from "@/lib/servidor/prontos";
import { quemEsperaAEmpresa } from "@/lib/servidor/quem-espera";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { BotaoConectarCompacto } from "../conexoes/botao-conectar-compacto";
import { Avatar } from "../ui/basicos";

// As laterais do Início de quem contrata (06/12/2026; Marcelo: "porque removeu quem chegou para quem acessa como quem
// contrata?" e "coloque do lado direito, abaixo das vagas, quem está pronto pra assumir, de acordo com as vagas da
// empresa, se não tiver exibir também"). Em 04/12 o "Chegaram perto" saiu do Início da empresa junto com o que era de
// quem procura trabalho; para quem contrata, quem chega perto é candidato.

const CAIXA = "flex flex-col gap-3 rounded-lg border border-line bg-surface-200 p-4 shadow-card";
const LINK = "inline-flex items-center gap-1.5 self-start text-label text-terra-text hover:text-ink";

/**
 * À esquerda, embaixo do cartão da conta: quem chegou perto nos últimos 30 dias e procura trabalho. Primeiro quem já
 * está em Talentos (com o currículo à mostra: o "Convidar" abre a ficha, com as vagas para escolher); sem ninguém lá,
 * as pessoas que chegaram, com o Conectar.
 */
export async function ChegaramPertoParaQuemContrata() {
  if (MODO_DEMO) return null;
  const { contas, agora } = await contasPerto({ quem: "pessoas", dias: 30, quantos: 24 });
  if (!contas.length) return null;
  const emTalentos = await lugaresDosTalentos(contas.map((c) => c.id)).catch(() => null);
  const comCurriculo = contas.filter((c) => emTalentos?.has(c.id));
  const lista = (comCurriculo.length ? comCurriculo : contas).slice(0, 4);
  const estados = comCurriculo.length ? new Map() : await estadosDeConexao(lista.map((c) => c.id));
  return (
    <section aria-labelledby="chegaram-perto-contrata" className={CAIXA}>
      <div>
        <h2 id="chegaram-perto-contrata" className="flex items-center gap-1.5 text-label">
          <Sparkles aria-hidden className="size-4 text-terra-text" />
          Chegaram perto
        </h2>
        <p className="text-[13px] leading-[18px] text-ink-muted">
          {comCurriculo.length ? "Procuram trabalho e têm o currículo em Talentos" : "Pessoas que entraram no Publike"}
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {lista.map((n) => (
          <li key={n.id} className="flex items-center gap-2">
            <Link
              href={comCurriculo.length ? `/talentos/${n.id}` : `/perfil/${n.id}`}
              title={`Chegou ${tempoRelativo(n.criado_em, agora)}`}
              className="flex min-w-0 flex-1 items-center gap-2.5 hover:underline"
            >
              <Avatar nome={n.nome} foto={n.foto} tamanho={36} forma="redonda" colorida />
              <span className="min-w-0">
                <span className="block truncate text-body-sm font-semibold">{nomeNaLista(n)}</span>
                <span className="block truncate text-[13px] leading-[18px] text-ink-muted">
                  {formatarLugar(n.bairro, n.cidade)}
                </span>
              </span>
            </Link>
            {comCurriculo.length ? (
              <Link
                href={`/talentos/${n.id}`}
                className="inline-flex min-h-9 shrink-0 items-center rounded-pill border border-line-strong px-3 text-[13px] font-semibold hover:bg-surface-300"
              >
                Convidar
              </Link>
            ) : (
              <BotaoConectarCompacto
                outro={{ id: n.id, nome: n.nome, tipo: n.tipo }}
                estado={estados.get(n.id) ?? null}
                voltar="/"
                jeito="icone"
              />
            )}
          </li>
        ))}
      </ul>
      <Link href="/talentos" className={LINK}>
        Ver em Talentos
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}

type Pronto = { perfil_id: string; nome: string; bairro: string | null; cidade: string | null; distancia_m: number | null };

/**
 * À direita, embaixo de "Suas vagas": quem está pronto para assumir as vagas no ar (a leitura do currículo, as mesmas
 * regras de Talentos › Para a sua vaga). As pessoas da vaga com mais prontos e, embaixo, o número das outras vagas.
 * Sem ninguém pronto, o quadro aparece do mesmo jeito e diz por quê e o que fazer: sem vaga no ar, publicar; com
 * vaga e ninguém pronto ainda, buscar em Talentos.
 */
export async function ProntosNoLado() {
  if (MODO_DEMO) return null;
  const [espera, prontos, estagios] = await Promise.all([
    quemEsperaAEmpresa(),
    prontosDasMinhasVagas(),
    vagasDeEstagioComProntos(),
  ]);
  const noAr = espera.vagas.filter((v) => !v.fora);
  const comProntos = noAr
    .filter((v) => (prontos.get(v.id) ?? 0) > 0)
    .sort((a, b) => (prontos.get(b.id) ?? 0) - (prontos.get(a.id) ?? 0));
  const titulo = (
    <h2 id="prontos-no-lado" className="flex items-center gap-1.5 font-display text-[18px] leading-6 font-bold">
      <BadgeCheck aria-hidden className="size-5 text-cerrado-text" />
      Prontos para assumir
    </h2>
  );

  if (!comProntos.length) {
    return (
      <section aria-labelledby="prontos-no-lado" className={CAIXA}>
        {titulo}
        <p className="text-body-sm text-ink-muted">
          {noAr.length
            ? `Ainda ninguém com o currículo pronto para ${noAr.length === 1 ? `“${noAr[0].titulo}”` : "as suas vagas"}. Quando alguém que já fez esse trabalho entrar perto, aparece aqui.`
            : "Publique uma vaga e aqui aparece quem já fez esse trabalho e mora perto, pronto para você convidar."}
        </p>
        <Link href={noAr.length ? `/talentos?vaga=${noAr[0].id}` : "/talentos"} className={LINK}>
          Buscar em Talentos
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </section>
    );
  }

  const primeira = comProntos[0];
  const estagio = estagios.has(primeira.id);
  let pessoas: Pronto[] = [];
  try {
    const { data } = await (await criarClienteServidor()).rpc("prontos_para_a_vaga", { p_anuncio: primeira.id });
    pessoas = ((data as unknown as { prontos?: Pronto[] } | null)?.prontos ?? []).slice(0, 4);
  } catch {
    pessoas = [];
  }
  const total = prontos.get(primeira.id) ?? 0;
  return (
    <section aria-labelledby="prontos-no-lado" className={CAIXA}>
      {titulo}
      <Link href={linkDosProntos(primeira.id)} className="group -mt-1 text-body-sm hover:underline">
        <span className="font-semibold text-cerrado-text">
          {estagio
            ? plural(total, "estudante combina", "estudantes combinam")
            : plural(total, "pessoa pronta", "pessoas prontas")}
        </span>{" "}
        <span className="text-ink-muted">para “{primeira.titulo}”</span>
      </Link>
      {pessoas.length > 0 && (
        <ul className="flex flex-col gap-2.5">
          {pessoas.map((p) => (
            <li key={p.perfil_id}>
              <Link href={linkDosProntos(primeira.id)} className="flex min-w-0 items-center gap-2.5 hover:underline">
                <Avatar nome={p.nome} tamanho={36} forma="redonda" colorida />
                <span className="min-w-0">
                  <span className="block truncate text-body-sm font-semibold">{p.nome}</span>
                  <span className="block truncate text-[13px] leading-[18px] text-ink-muted">
                    {[p.cidade ? formatarLugar(p.bairro, p.cidade) : p.bairro, distanciaCurta(p.distancia_m)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        href={linkDosProntos(primeira.id)}
        className="inline-flex min-h-10 items-center justify-center rounded-md bg-cerrado px-3.5 text-label text-on-cerrado hover:brightness-110"
      >
        Ver e convidar
      </Link>
      {comProntos.length > 1 && (
        <ul className="flex flex-col gap-1.5 border-t border-line pt-3">
          {comProntos.slice(1, 5).map((v) => (
            <li key={v.id}>
              <Link href={linkDosProntos(v.id)} className="flex items-baseline justify-between gap-2 text-body-sm hover:underline">
                <span className="min-w-0 truncate">{v.titulo}</span>
                <span className="shrink-0 font-semibold text-cerrado-text tabular-nums">{prontos.get(v.id)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
