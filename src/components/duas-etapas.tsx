"use client";

import { ShieldCheck, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { criarClienteNavegador } from "@/lib/supabase/navegador";
import { Aviso } from "./ui/basicos";
import { Botao } from "./ui/botao";
import { Campo, classesEntrada } from "./ui/campo";

// A verificação em duas etapas da equipe (migração 20271126120000; claude/seguranca-o-que-melhorar.md, item 5): o app
// autenticador do celular (o TOTP do Supabase). Quem ativou digita o código de 6 números uma vez em cada entrada, na
// primeira tela da equipe; o banco só libera os poderes da equipe com a sessão que tem o código (o "aal2").

type Cliente = ReturnType<typeof criarClienteNavegador>;
type ErroAuth = { code?: string; message?: string; status?: number } | null;
type Fator = { id: string; friendly_name?: string | null; created_at: string; status: string; factor_type: string };

const SEM_CONEXAO = "Sem conexão agora. Confira sua internet e tente de novo.";

function traduzir(erro: ErroAuth): string {
  const codigo = erro?.code ?? "";
  const msg = (erro?.message ?? "").toLowerCase();
  if (codigo === "mfa_verification_failed" || msg.includes("invalid totp")) {
    return "Código errado ou vencido. Digite o código que está no app agora (ele muda a cada 30 segundos).";
  }
  if (codigo === "mfa_challenge_expired") return "O pedido do código venceu. Digite o código de novo.";
  if (erro?.status === 429 || codigo.includes("rate_limit") || codigo === "too_many_requests") {
    return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
  }
  if (codigo === "insufficient_aal") return "Para mudar a verificação, digite antes o código do app.";
  if (codigo === "too_many_enrolled_mfa_factors") {
    return "Essa conta já tem apps demais. Peça para tirarem a verificação em Admin › Moderadores e ative de novo.";
  }
  if (codigo.startsWith("mfa_") && codigo.endsWith("_not_enabled")) {
    return "A verificação em duas etapas está desligada no Supabase. Avise quem cuida do Publike.";
  }
  if (codigo === "session_not_found" || msg.includes("session")) return "Sua sessão acabou. Entre de novo e tente.";
  return "Não deu certo agora. Tente de novo em instantes.";
}

/** Os apps autenticadores já ativados, o mais novo primeiro. */
async function fatoresAtivos(supabase: Cliente): Promise<{ fatores: Fator[]; erro: ErroAuth }> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) return { fatores: [], erro: error };
  const fatores = [...((data?.totp ?? []) as Fator[])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { fatores, erro: null };
}

/**
 * Confere o código com os apps ativados (o mais novo primeiro: depois de trocar de celular, o antigo pode ficar até
 * a troca terminar). Nulo: deu certo, a sessão agora tem o código.
 */
async function conferirCodigo(supabase: Cliente, codigo: string): Promise<string | null> {
  const { fatores, erro } = await fatoresAtivos(supabase);
  if (erro) return traduzir(erro);
  if (!fatores.length) return "Esta conta não tem app autenticador ativado. Recarregue a página.";
  let ultimo: ErroAuth = null;
  for (const f of fatores) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: f.id, code: codigo });
    if (!error) return null;
    ultimo = error;
    if (error.code !== "mfa_verification_failed") break;
  }
  return traduzir(ultimo);
}

function soNumeros(valor: string) {
  return valor.replace(/\D/g, "").slice(0, 6);
}

/** O campo dos 6 números (o celular abre o teclado de números e pode sugerir o código). */
function CampoDoCodigo({
  id,
  valor,
  aoMudar,
  erro,
  rotulo = "Código do app",
}: {
  id: string;
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
  rotulo?: string;
}) {
  return (
    <Campo rotulo={rotulo} nome={id} erro={erro}>
      <input
        id={id}
        name={id}
        value={valor}
        onChange={(e) => aoMudar(soNumeros(e.target.value))}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        placeholder="000000"
        aria-invalid={Boolean(erro)}
        aria-describedby={erro ? `${id}-erro` : undefined}
        className={`${classesEntrada} max-w-40 text-center font-medium tracking-[0.3em] tabular-nums`}
      />
    </Campo>
  );
}

/**
 * Pede o código do app para abrir as telas da equipe (o /admin no site, com a verificação ativada). Deu certo, a
 * página recarrega com a sessão nova.
 */
export function CodigoDaEquipe() {
  const supabase = useMemo(() => criarClienteNavegador(), []);
  const router = useRouter();
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (codigo.length !== 6) {
      setErro("Digite os 6 números do app.");
      return;
    }
    setEnviando(true);
    setErro(null);
    let falha: string | null;
    try {
      falha = await conferirCodigo(supabase, codigo);
    } catch {
      falha = SEM_CONEXAO;
    }
    setEnviando(false);
    if (falha) {
      setErro(falha);
      setCodigo("");
      return;
    }
    router.refresh();
  }

  return (
    <section
      aria-labelledby="codigo-equipe-titulo"
      className="flex max-w-xl flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-terra-text" />
        <div className="min-w-0">
          <h2 id="codigo-equipe-titulo" className="text-h3">
            Digite o código do app autenticador
          </h2>
          <p className="mt-1 text-body-sm text-ink-muted">
            Sua conta tem a verificação em duas etapas. Abra o app autenticador do celular e digite o código de 6 números
            do Publike.
          </p>
        </div>
      </div>
      <form onSubmit={confirmar} noValidate className="flex flex-col gap-3">
        <CampoDoCodigo id="codigo-equipe" valor={codigo} aoMudar={setCodigo} erro={erro ?? undefined} />
        <Botao type="submit" variante="primario" disabled={enviando} className="self-start">
          {enviando ? "Conferindo…" : "Abrir as telas da equipe"}
        </Botao>
      </form>
      <p className="text-body-sm text-ink-muted">
        Trocou ou perdeu o celular? Quem cuida do Publike tira a verificação da sua conta em Admin › Moderadores, e você
        ativa de novo no seu perfil.
      </p>
    </section>
  );
}

/** A equipe passou a exigir e esta conta ainda não ativou: ativar abre as telas da equipe. */
export function AtivarNaEntradaDaEquipe() {
  const router = useRouter();
  return (
    <section
      aria-labelledby="ativar-equipe-titulo"
      className="flex max-w-xl flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-terra-text" />
        <div className="min-w-0">
          <h2 id="ativar-equipe-titulo" className="text-h3">
            Ative a verificação em duas etapas
          </h2>
          <p className="mt-1 text-body-sm text-ink-muted">
            A equipe do Publike exige a verificação para abrir a moderação e os números. Leva um minuto: você vai precisar
            de um app autenticador no celular.
          </p>
        </div>
      </div>
      <AtivarDuasEtapas aoAtivar={() => router.refresh()} />
    </section>
  );
}

type Leitura = { fatorId: string; qr: string; segredo: string };

/**
 * Ativar (ou trocar de celular): o QR code para o app ler, o código para digitar à mão e a confirmação com o código
 * do app. `aoAtivar` recebe o id do app novo.
 */
export function AtivarDuasEtapas({
  aoAtivar,
  aoCancelar,
  rotulo = "Ativar a verificação em duas etapas",
}: {
  aoAtivar: (fatorId: string) => void | Promise<void>;
  aoCancelar?: () => void;
  rotulo?: string;
}) {
  const supabase = useMemo(() => criarClienteNavegador(), []);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function comecar() {
    setOcupado(true);
    setErro(null);
    try {
      // um começo que ficou pela metade (sem o código) atrapalha o novo: sai antes
      const { data: lista } = await supabase.auth.mfa.listFactors();
      for (const f of (lista?.all ?? []) as Fator[]) {
        if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const quando = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        issuer: "Publike",
        friendlyName: `Celular (${quando})`,
      });
      if (error || !data || data.type !== "totp") {
        setErro(traduzir(error));
        return;
      }
      // o QR vem como SVG cru depois de "data:image/svg+xml;utf-8,": codificado, nenhum caractere quebra o endereço
      const svg = data.totp.qr_code.replace(/^data:image\/svg\+xml;utf-8,/, "");
      setLeitura({
        fatorId: data.id,
        qr: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        segredo: data.totp.secret,
      });
      setCodigo("");
    } catch {
      setErro(SEM_CONEXAO);
    } finally {
      setOcupado(false);
    }
  }

  async function cancelar() {
    if (leitura) await supabase.auth.mfa.unenroll({ factorId: leitura.fatorId }).catch(() => undefined);
    setLeitura(null);
    setErro(null);
    aoCancelar?.();
  }

  async function confirmar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!leitura) return;
    if (codigo.length !== 6) {
      setErro("Digite os 6 números que aparecem no app.");
      return;
    }
    setOcupado(true);
    setErro(null);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: leitura.fatorId, code: codigo });
      if (error) {
        setErro(traduzir(error));
        setCodigo("");
        return;
      }
      const ativado = leitura.fatorId;
      setLeitura(null);
      await aoAtivar(ativado);
    } catch {
      setErro(SEM_CONEXAO);
    } finally {
      setOcupado(false);
    }
  }

  if (!leitura) {
    return (
      <div className="flex flex-col gap-3">
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className="flex flex-wrap gap-2">
          <Botao variante="primario" disabled={ocupado} onClick={comecar}>
            <Smartphone aria-hidden />
            {ocupado ? "Preparando…" : rotulo}
          </Botao>
          {aoCancelar && (
            <Botao variante="fantasma" disabled={ocupado} onClick={aoCancelar}>
              Cancelar
            </Botao>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex list-decimal flex-col gap-4 pl-5 text-body-sm">
        <li className="flex flex-col gap-2">
          <span>
            No celular, abra o app autenticador (Google Authenticator, Microsoft Authenticator, Authy ou 1Password), toque
            em adicionar e leia este QR code.
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={leitura.qr}
            alt="QR code para o app autenticador ler"
            width={176}
            height={176}
            className="size-44 rounded-md border border-line bg-white p-2"
          />
          <span className="text-ink-muted">
            Não dá para ler? No app, escolha digitar a chave e use esta:{" "}
            <code className="rounded-sm bg-surface-300 px-1.5 py-0.5 font-medium break-all text-ink">
              {leitura.segredo.match(/.{1,4}/g)?.join(" ") ?? leitura.segredo}
            </code>
          </span>
        </li>
        <li>
          <form onSubmit={confirmar} noValidate className="flex flex-col gap-3">
            <CampoDoCodigo
              id="codigo-novo"
              rotulo="Digite o código de 6 números que aparece no app"
              valor={codigo}
              aoMudar={setCodigo}
              erro={erro ?? undefined}
            />
            <div className="flex flex-wrap gap-2">
              <Botao type="submit" variante="primario" disabled={ocupado}>
                {ocupado ? "Conferindo…" : "Confirmar"}
              </Botao>
              <Botao variante="fantasma" disabled={ocupado} onClick={cancelar}>
                Cancelar
              </Botao>
            </div>
          </form>
        </li>
      </ol>
    </div>
  );
}

/**
 * A verificação em duas etapas no /perfil (só para quem é da equipe): ativar, ou ver que está ativa, trocar de celular
 * e desativar (desativar some quando a equipe exige). Mudar pede a sessão com o código: sem ele, o código primeiro.
 */
export function DuasEtapasDoPerfil({ exigida }: { exigida: boolean }) {
  const supabase = useMemo(() => criarClienteNavegador(), []);
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);
  const [fatores, setFatores] = useState<Fator[]>([]);
  const [comCodigo, setComCodigo] = useState(false);
  const [modo, setModo] = useState<"ver" | "trocar" | "desativar">("ver");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // muda para ler de novo os apps e o nível da sessão (depois de ativar, trocar ou desativar)
  const [leitura, setLeitura] = useState(0);
  const ler = () => setLeitura((n) => n + 1);

  useEffect(() => {
    let vivo = true;
    Promise.all([fatoresAtivos(supabase), supabase.auth.mfa.getAuthenticatorAssuranceLevel()])
      .then(([{ fatores: lista }, nivel]) => {
        if (!vivo) return;
        setFatores(lista);
        setComCodigo(nivel.data?.currentLevel === "aal2");
      })
      .catch(() => {
        if (vivo) setErro(SEM_CONEXAO);
      })
      .finally(() => {
        if (vivo) setCarregando(false);
      });
    return () => {
      vivo = false;
    };
  }, [supabase, leitura]);

  async function confirmarCodigo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (codigo.length !== 6) {
      setErro("Digite os 6 números do app.");
      return;
    }
    setOcupado(true);
    setErro(null);
    let falha: string | null;
    try {
      falha = await conferirCodigo(supabase, codigo);
    } catch {
      falha = SEM_CONEXAO;
    }
    setOcupado(false);
    setCodigo("");
    if (falha) {
      setErro(falha);
      return;
    }
    setComCodigo(true);
    router.refresh();
  }

  async function aposTrocar(novo: string) {
    // o app novo já vale: os antigos saem
    for (const f of fatores) {
      if (f.id !== novo) await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => undefined);
    }
    setModo("ver");
    setAviso("Pronto: agora vale o código do app do celular novo.");
    ler();
    router.refresh();
  }

  async function aposAtivar() {
    setAviso(
      "Pronto: a verificação em duas etapas está ativa. Cada vez que você entrar no Publike, a primeira tela da equipe pede o código do app.",
    );
    ler();
    router.refresh();
  }

  async function desativar() {
    setOcupado(true);
    setErro(null);
    try {
      for (const f of fatores) {
        const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
        if (error) {
          setErro(traduzir(error));
          return;
        }
      }
      setModo("ver");
      setAviso("A verificação em duas etapas foi desativada. As telas da equipe não pedem mais o código.");
      ler();
      router.refresh();
    } catch {
      setErro(SEM_CONEXAO);
    } finally {
      setOcupado(false);
    }
  }

  const ativa = fatores.length > 0;
  return (
    <section
      id="duas-etapas"
      aria-labelledby="duas-etapas-titulo"
      className="mt-8 flex scroll-mt-24 flex-col gap-4 rounded-lg border border-line bg-surface-200 p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-terra-text" />
        <div className="min-w-0">
          <h2 id="duas-etapas-titulo" className="text-h3">
            Verificação em duas etapas
          </h2>
          <p className="mt-1 text-body-sm text-ink-muted">
            Para a equipe do Publike. Além do link ou da senha, as telas da equipe pedem o código de 6 números do app
            autenticador do seu celular. Quem conseguir entrar com o seu e-mail não abre a moderação nem os números.
          </p>
        </div>
      </div>

      {aviso && <Aviso tipo="sucesso">{aviso}</Aviso>}

      {carregando ? (
        <p className="text-body-sm text-ink-muted">Conferindo…</p>
      ) : !ativa ? (
        <>
          {exigida && (
            <Aviso tipo="alerta">A equipe exige a verificação: sem ela, as telas da equipe ficam fechadas.</Aviso>
          )}
          <AtivarDuasEtapas aoAtivar={aposAtivar} />
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-body-sm">
            <strong>Ativa</strong> desde {new Date(fatores[fatores.length - 1].created_at).toLocaleDateString("pt-BR")}.
          </p>
          {!comCodigo ? (
            <form onSubmit={confirmarCodigo} noValidate className="flex flex-col gap-3">
              <p className="text-body-sm text-ink-muted">Para trocar de celular ou desativar, digite antes o código do app.</p>
              <CampoDoCodigo id="codigo-perfil" valor={codigo} aoMudar={setCodigo} erro={erro ?? undefined} />
              <Botao type="submit" disabled={ocupado} className="self-start">
                {ocupado ? "Conferindo…" : "Confirmar o código"}
              </Botao>
            </form>
          ) : modo === "trocar" ? (
            <AtivarDuasEtapas rotulo="Ler o QR code no celular novo" aoAtivar={aposTrocar} aoCancelar={() => setModo("ver")} />
          ) : modo === "desativar" ? (
            <div className="flex flex-col gap-3">
              <Aviso tipo="alerta" titulo="Desativar a verificação?">
                As telas da equipe deixam de pedir o código do app, e a sua entrada volta a depender só do e-mail.
              </Aviso>
              {erro && <Aviso tipo="erro">{erro}</Aviso>}
              <div className="flex flex-wrap gap-2">
                <Botao variante="perigo" disabled={ocupado} onClick={desativar}>
                  {ocupado ? "Desativando…" : "Desativar"}
                </Botao>
                <Botao variante="fantasma" disabled={ocupado} onClick={() => setModo("ver")}>
                  Manter ativa
                </Botao>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Botao
                onClick={() => {
                  setAviso(null);
                  setModo("trocar");
                }}
              >
                <Smartphone aria-hidden />
                Trocar de celular
              </Botao>
              {!exigida && (
                <Botao
                  variante="fantasma"
                  onClick={() => {
                    setAviso(null);
                    setModo("desativar");
                  }}
                >
                  Desativar
                </Botao>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
