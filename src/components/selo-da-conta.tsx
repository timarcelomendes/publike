import { BadgeCheck, Circle, CircleCheck } from "lucide-react";
import { BotaoPedirSelo } from "@/components/pedir-selo";
import { Aviso } from "@/components/ui/basicos";
import { BotaoLink } from "@/components/ui/botao";
import { MODO_DEMO } from "@/lib/config";
import { LIMITES_CONTA } from "@/lib/constantes";
import { DIAS_DAS_SUSPENSAS, REGRA_DO_SELO, type MeuSelo } from "@/lib/selo";
import { criarClienteServidor } from "@/lib/supabase/servidor";

// O selo de verificado em Perfil › Conta (migração 20271123120000), para empresa, comércio e agência. A conta com CNPJ
// começa sem o selo: o CNPJ mostra que a empresa existe, não quem está por trás da conta. Para pedir, mostra quem cuida
// dela (o CPF conferido ou o e-mail da empresa), e a equipe do Publike aprova. Quem tinha o selo continua com ele e vê o
// pedido do CPF ou do e-mail, sem perder nada.

const DIA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short" });
const dia = (iso: string, mais = 0) => DIA.format(new Date(new Date(iso).getTime() + mais * 86_400_000));

function Feito({ ok }: { ok: boolean }) {
  return ok ? (
    <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-cerrado-text" />
  ) : (
    <Circle aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-muted" />
  );
}

/** O CPF ou o e-mail da empresa: o que já está feito e o caminho para o que falta. */
function BaseDoSelo({ s, comTrocaDeEmail }: { s: MeuSelo; comTrocaDeEmail: boolean }) {
  return (
    <ul className="flex flex-col gap-3 rounded-md bg-surface-300 p-4">
      <li className="flex gap-3">
        <Feito ok={s.cpf} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-label">{s.cpf ? "CPF de quem cuida da conta: conferido" : "O CPF de quem cuida da conta"}</p>
          {!s.cpf && (
            <>
              <p className="text-body-sm text-ink-muted">Conferido na Receita em 1 minuto. O número nunca aparece.</p>
              <span>
                <BotaoLink href="/perfil/conferir?next=%2Fperfil%23selo" tamanho="sm">
                  Confirmar o CPF
                </BotaoLink>
              </span>
            </>
          )}
        </div>
      </li>
      <li className="flex gap-3">
        <Feito ok={Boolean(s.dominio)} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-label break-words">
            {s.dominio ? `E-mail da empresa: @${s.dominio}` : "Ou o e-mail da empresa"}
          </p>
          {!s.dominio && (
            <>
              <p className="text-body-sm text-ink-muted">
                Entre no Publike com um e-mail do domínio da empresa. Gmail, Hotmail e outros e-mails grátis não valem.
              </p>
              {comTrocaDeEmail && (
                <span>
                  <BotaoLink href="#email-login" tamanho="sm">
                    Trocar o e-mail de login
                  </BotaoLink>
                </span>
              )}
            </>
          )}
        </div>
      </li>
    </ul>
  );
}

/** `comTrocaDeEmail`: o cartão do e-mail de login está na mesma página (o dono; quem age pela agência não tem). */
export async function SeloDaConta({ comTrocaDeEmail = true }: { comTrocaDeEmail?: boolean }) {
  if (MODO_DEMO) return null;
  const { data, error } = await (await criarClienteServidor()).rpc("meu_selo");
  if (error || !data) return null;
  const s = data as MeuSelo;
  if (s.tipo === "pessoa") return null;

  const base = s.cpf || Boolean(s.dominio);
  const pendente = !s.verificado && s.pedido?.estado === "pendente";
  const recusado = !s.verificado && !pendente && s.pedido?.estado === "recusado" ? s.pedido : null;
  const podePedir = !s.verificado && s.tem_cnpj && !pendente;
  const suspensas = s.suspensas ?? [];

  let resumo: string;
  if (s.verificado) resumo = "Sua conta tem o selo. Ele aparece ao lado do nome, no perfil e nas vagas.";
  else if (!s.tem_cnpj)
    resumo = "O selo é para conta com CNPJ. Ponha o CNPJ da empresa no perfil, no alto desta página, para pedir.";
  else if (pendente)
    resumo = `Pedido enviado em ${dia(s.pedido?.pedido_em ?? "")}. A equipe do Publike confere o CNPJ e quem cuida da conta, e avisa no sino.`;
  else
    resumo =
      "O CNPJ mostra que a empresa existe, mas não garante quem está por trás da conta. Por isso a conta começa sem o selo. Para pedir, mostre quem cuida dela com um destes:";

  return (
    <section
      id="selo"
      aria-labelledby="selo-titulo"
      className="mt-8 flex scroll-mt-24 flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <BadgeCheck
          aria-hidden
          className={`mt-0.5 size-6 shrink-0 ${s.verificado ? "text-cerrado-text" : "text-ink-muted"}`}
        />
        <div className="min-w-0">
          <h2 id="selo-titulo" className="text-h3">
            Selo de verificado
          </h2>
          <p className="mt-1 text-body-sm text-ink-muted">{resumo}</p>
        </div>
      </div>

      {/* quem tinha o selo sem a base: o pedido, sem tirar nada */}
      {s.verificado && !base && (
        <div className="flex flex-col gap-3">
          <p className="text-body-sm">
            <strong className="font-semibold">Mostre quem cuida da conta.</strong> O selo agora mostra também quem está
            por trás da conta, e não só o CNPJ. Sua conta continua com o selo; para deixá-lo completo, faça um destes:
          </p>
          <BaseDoSelo s={s} comTrocaDeEmail={comTrocaDeEmail} />
        </div>
      )}

      {podePedir && (
        <>
          <BaseDoSelo s={s} comTrocaDeEmail={comTrocaDeEmail} />
          {recusado && (
            <Aviso tipo="alerta" titulo={`A equipe não liberou o selo em ${dia(recusado.decidido_em ?? recusado.pedido_em)}`}>
              {recusado.motivo ? `Motivo: ${recusado.motivo}` : "Dá para pedir de novo."}
            </Aviso>
          )}
          <BotaoPedirSelo pode={base && s.pode_pedir} />
          {!s.pode_pedir ? (
            <p className="-mt-2 text-body-sm text-ink-muted">Só quem administra a conta pede o selo.</p>
          ) : (
            !base && (
              <p className="-mt-2 text-body-sm text-ink-muted">
                Confirme o CPF ou entre com o e-mail da empresa para pedir.
              </p>
            )
          )}
          {s.tipo === "agencia" && (
            <p className="text-body-sm text-ink-muted">
              Com o selo, a agência publica até {LIMITES_CONTA.agenciaVerificada.porDia} vagas por dia e pode assinar o
              Plano Agência.
            </p>
          )}
        </>
      )}

      {s.verificado && (
        <>
          {suspensas.length === 1 && (
            <Aviso tipo="alerta" titulo="Uma vaga foi suspensa por falta de resposta">
              “{suspensas[0].titulo}”, em {dia(suspensas[0].quando)}. Se outra vaga (ou esta de novo) for suspensa até{" "}
              {dia(suspensas[0].quando, DIAS_DAS_SUSPENSAS)}, a equipe do Publike pode tirar o selo.
            </Aviso>
          )}
          {suspensas.length > 1 && (
            <Aviso
              tipo="alerta"
              titulo={`${suspensas.length} vagas suspensas por falta de resposta nos últimos ${DIAS_DAS_SUSPENSAS} dias`}
            >
              A equipe do Publike pode tirar o selo. Responda quem está esperando, em Candidatos.
            </Aviso>
          )}
          <p className="text-body-sm text-ink-muted">{REGRA_DO_SELO}</p>
        </>
      )}
    </section>
  );
}
