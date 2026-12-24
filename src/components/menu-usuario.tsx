"use client";

import {
  ChevronDown,
  CreditCard,
  CircleHelp,
  Eye,
  FileText,
  Gem,
  GraduationCap,
  Heart,
  Images as Instagram,
  Link2,
  LogOut,
  Moon,
  Megaphone,
  Newspaper,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  SunMoon,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import Link from "@/components/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { sair } from "@/lib/acoes/perfil";
import { TEMAS, type Tema } from "@/lib/tema";
import { esquecerBusca } from "@/lib/ultima-busca";
import { mudarConversa } from "./assistente/conversa-estado";
import { BotaoInstalarApp } from "./instalar-app";
import { definirTema, useTema } from "./tema";
import { PilulaFaltaCurriculo } from "./curriculo/sem-curriculo";
import { Avatar } from "./ui/basicos";

function Item({ href, icone: Icone, children }: { href: string; icone: LucideIcon; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center gap-3 rounded-sm px-3 text-body-sm text-ink hover:bg-surface-300"
    >
      <Icone aria-hidden className="size-[18px] text-ink-muted" />
      {children}
    </Link>
  );
}

const APARENCIA: Record<Tema, { nome: string; icone: LucideIcon }> = {
  claro: { nome: "Claro", icone: Sun },
  auto: { nome: "Automático", icone: SunMoon },
  escuro: { nome: "Escuro", icone: Moon },
};

/** Claro, automático (igual ao do aparelho) ou escuro: no celular, o tema mora aqui (o topo fica só com o sino e a conta). */
function Aparencia() {
  const tema = useTema();
  return (
    <div className="px-3 py-2">
      <p id="aparencia-titulo" className="text-body-sm text-ink-muted">
        Aparência
      </p>
      <div role="radiogroup" aria-labelledby="aparencia-titulo" className="mt-1.5 grid grid-cols-3 gap-1">
        {TEMAS.map((t) => {
          const { nome, icone: Icone } = APARENCIA[t];
          const marcado = t === tema;
          return (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={marcado}
              onClick={() => definirTema(t)}
              className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-sm border text-caption ${
                marcado ? "border-ink bg-surface-300 text-ink" : "border-line text-ink-muted hover:bg-surface-300"
              }`}
            >
              <Icone aria-hidden className="size-4" />
              {nome}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * O menu da conta: quem é (com o perfil que os outros veem), o que é da conta e as preferências. O dia a
 * dia (Candidaturas ou Candidatos, Mensagens e Painel) fica no topo do computador e na barra de baixo do
 * celular.
 */
export function MenuUsuario({
  nome,
  foto,
  perfilId,
  temPerfil,
  moderador,
  empresa = false,
  novidade = false,
  semCurriculo = false,
}: {
  nome: string;
  foto: string | null;
  perfilId: string;
  temPerfil: boolean;
  moderador: boolean;
  /** comércio, empresa ou agência: a página de vagas no lugar do currículo */
  empresa?: boolean;
  /** tem novidade do Publike que a pessoa ainda não viu em /novidades (o ponto) */
  novidade?: boolean;
  /** conta de pessoa sem currículo: "Falta" no item e o ponto no avatar */
  semCurriculo?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls="menu-conta"
        onClick={() => setAberto((v) => !v)}
        className="flex min-h-11 items-center gap-1 rounded-pill p-1 hover:bg-surface-300"
      >
        <span className="relative">
          <Avatar nome={nome} foto={foto} tamanho={34} />
          {(novidade || semCurriculo) && (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 size-3 rounded-pill bg-terra shadow-[0_0_0_2px_var(--pk-surface-100)]"
            />
          )}
        </span>
        <ChevronDown aria-hidden className="hidden size-4 text-ink-muted sm:block" />
        <span className="sr-only">
          Menu da conta{semCurriculo ? " (falta o seu currículo)" : novidade ? " (tem novidade do Publike)" : ""}
        </span>
      </button>
      {aberto && (
        <div
          id="menu-conta"
          // cabe na tela (o cabeçalho em cima e, no celular, a barra de baixo): o resto, como o Sair, rola dentro
          className="absolute top-full right-0 mt-2 max-h-[calc(100dvh-10rem-env(safe-area-inset-bottom))] w-72 overflow-y-auto overscroll-contain rounded-md border border-line bg-surface-200 p-2 shadow-raised md:max-h-[calc(100dvh-5.5rem)]"
        >
          <nav aria-label="Conta" className="flex flex-col" onClick={() => setAberto(false)}>
            {/* no alto, quem é: o nome leva ao perfil que os outros veem */}
            {temPerfil ? (
              <Link
                href={`/perfil/${perfilId}`}
                className="mb-1 flex min-h-14 items-center gap-3 rounded-sm px-3 py-2 hover:bg-surface-300"
              >
                <Avatar nome={nome} foto={foto} tamanho={40} />
                <span className="min-w-0">
                  <span className="block truncate text-label">{nome}</span>
                  <span className="block text-body-sm text-terra-text">Ver meu perfil</span>
                </span>
              </Link>
            ) : (
              <p className="truncate px-3 pt-1 pb-2 text-label">{nome}</p>
            )}
            <div className="flex flex-col border-t border-line pt-1">
              <Item href="/perfil" icone={UserRound}>
                Editar perfil
              </Item>
              {!empresa ? (
                <Item href="/perfil/curriculo" icone={FileText}>
                  <span className="flex flex-1 items-center justify-between gap-2">
                    Currículo
                    {semCurriculo && <PilulaFaltaCurriculo />}
                  </span>
                </Item>
              ) : (
                temPerfil && (
                  <Item href={`/perfil/${perfilId}/vagas`} icone={Link2}>
                    Sua página de vagas
                  </Item>
                )
              )}
              {/* os cursos grátis (claude/plano-cursos-gratis.md) */}
              {!empresa && (
                <Item href="/cursos" icone={GraduationCap}>
                  Cursos grátis
                </Item>
              )}
              {/* quem contrata: o que era o grupo Conta do menu do painel (10/12/2026, claude/plano-painel-simples-e-
                  completo.md) */}
              {empresa && (
                <Item href="/painel/configuracoes" icone={SlidersHorizontal}>
                  Configurações do painel
                </Item>
              )}
              {empresa && (
                <Item href="/painel/equipe" icone={UsersRound}>
                  Equipe
                </Item>
              )}
              {empresa && (
                <Item href="/painel/planos" icone={Gem}>
                  Planos
                </Item>
              )}
              {empresa && (
                <Item href="/painel/assinatura" icone={CreditCard}>
                  Assinatura e faturas
                </Item>
              )}
              <Item href="/painel/visitas" icone={Eye}>
                Quem viu seu perfil
              </Item>
              <Item href="/perfil/preferencias" icone={Settings}>
                Preferências
              </Item>
              {/* saíram do "Mais" do painel (claude/plano-painel-simples.md): são da conta, não de contratar */}
              <Item href="/painel/curtidas" icone={Heart}>
                O que você curtiu
              </Item>
              {/* o Descobrir saiu da barra de baixo (07/12/2026: o Desafio entrou no lugar) e fica aqui */}
              {!empresa && (
                <Item href="/descobrir" icone={Sparkles}>
                  Descobrir vagas
                </Item>
              )}
              {/* as vagas salvas (a estrela), que antes só se achavam dentro do Descobrir */}
              {!empresa && (
                <Item href="/descobrir?aba=salvas" icone={Star}>
                  Vagas salvas
                </Item>
              )}
              <Item href="/painel/seguindo" icone={UsersRound}>
                Seguindo
              </Item>
              {moderador && (
                <Item href="/admin" icone={ShieldCheck}>
                  Equipe do Publike
                </Item>
              )}
              {moderador && (
                <Item href="/admin/vagas-do-dia" icone={Instagram}>
                  Vagas do dia (Instagram)
                </Item>
              )}
            </div>
          </nav>
          <div className="mt-1 border-t border-line pt-1">
            <Aparencia />
            <BotaoInstalarApp variante="menu" aoClicar={() => setAberto(false)} />
            <div onClick={() => setAberto(false)}>
              {/* as Notícias saíram do topo: ficam aqui e no rodapé */}
              <Item href="/noticias" icone={Newspaper}>
                Notícias
              </Item>
              <Item href="/novidades" icone={Megaphone}>
                <span className="flex flex-1 items-center justify-between gap-2">
                  Novidades do Publike
                  {novidade && (
                    <span className="rounded-pill bg-terra px-2 py-0.5 text-[12px] leading-4 font-bold text-on-terra">
                      Nova
                    </span>
                  )}
                </span>
              </Item>
              <Item href="/ajuda" icone={CircleHelp}>
                Ajuda
              </Item>
            </div>
          </div>
          <form
            action={sair}
            // num aparelho dividido, a conversa do assistente e a última busca não ficam para o próximo
            onSubmit={() => {
              mudarConversa([]);
              esquecerBusca();
            }}
            className="mt-1 border-t border-line pt-1"
          >
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-body-sm text-ink hover:bg-surface-300"
            >
              <LogOut aria-hidden className="size-[18px] text-ink-muted" />
              Sair
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
