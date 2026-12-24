"use client";

import { Lock, ShieldCheck } from "lucide-react";
import Link from "@/components/link";
import { useId, useState, useTransition, type KeyboardEvent } from "react";
import { conferirMeuCpf, type CampoDoCpf } from "@/lib/acoes/identidade";
import { formatarCpf, formatarData, POR_QUE_O_CPF, PROTECAO_DO_CPF } from "@/lib/cpf";
import { Botao } from "./ui/botao";
import { classesEntrada } from "./ui/campo";

// O pedido do CPF de quem publica vaga sem CNPJ (migração 20271029120000). Entra no formulário da vaga (depois do
// Publicar) e na página /perfil/conferir. Os campos não têm `name`: não vão junto com o formulário da vaga nem para o
// rascunho guardado no aparelho. O Enter confirma o CPF (não publica a vaga sem ele).

export function ConferirCpf({
  aoConferir,
  titulo = "Confirme o seu CPF para publicar",
  textoDoBotao = "Confirmar CPF",
  semCnpj = true,
  porque,
  semMoldura = false,
}: {
  /** depois de conferido: publicar a vaga de novo, ou seguir para a página de onde veio */
  aoConferir?: () => void;
  titulo?: string;
  textoDoBotao?: string;
  /** lembra que, com o CNPJ no perfil, não precisa do CPF (02/12/2026: empresa com CNPJ nunca confirma o CPF) */
  semCnpj?: boolean;
  /** o porquê, antes do resto (no quadro que abre quando uma ação parou no CPF) */
  porque?: string;
  /** sem a borda e o fundo (dentro de um quadro que já tem os seus) */
  semMoldura?: boolean;
}) {
  const id = useId();
  const [cpf, setCpf] = useState("");
  const [nome, setNome] = useState("");
  const [nascimento, setNascimento] = useState("");
  const [erro, setErro] = useState<{ texto: string; campo?: CampoDoCpf } | null>(null);
  const [conferido, setConferido] = useState(false);
  const [pendente, iniciar] = useTransition();

  function confirmar() {
    setErro(null);
    iniciar(async () => {
      const r = await conferirMeuCpf({ cpf, nome, nascimento });
      if (!r.ok) {
        setErro({ texto: r.erro, campo: r.campo });
        if (r.campo) document.getElementById(`${id}-${r.campo}`)?.focus();
        return;
      }
      setConferido(true);
      aoConferir?.();
    });
  }
  const noEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!pendente) confirmar();
  };
  const invalido = (campo: CampoDoCpf) => (erro?.campo === campo ? true : undefined);

  if (conferido)
    return (
      <div role="status" className="flex gap-3 rounded-md bg-surface-300 p-4 text-body-sm">
        <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-cerrado-text" />
        <p className="text-label">CPF conferido. Obrigado!</p>
      </div>
    );

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className={`flex flex-col gap-4 ${
        semMoldura ? "" : "rounded-md border border-line-strong bg-surface-200 p-4 sm:p-5"
      }`}
    >
      <div className="flex gap-3">
        <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-cerrado-text" />
        <div className="flex flex-col gap-1">
          <h2 id={`${id}-titulo`} className="text-h3">
            {titulo}
          </h2>
          {porque && <p className="text-body-sm font-medium text-ink">{porque}</p>}
        </div>
      </div>
      {/* logo no começo (03/12/2026, Marcelo: "deixar claro que o CPF é verificado apenas para cadastros sem CNPJ"). O
          perfil abre em outra aba, para a vaga escrita aqui não se perder: com o CNPJ salvo, é voltar e publicar */}
      {semCnpj && (
        <div className="flex flex-col gap-1 rounded-md border border-ipe bg-ipe/10 p-3.5 text-body-sm">
          <p className="text-label">O CPF só é pedido de quem publica sem CNPJ.</p>
          <p>
            É uma empresa com CNPJ?{" "}
            <Link href="/perfil#cnpj" target="_blank" className="font-semibold underline underline-offset-2">
              Ponha o CNPJ no seu perfil
            </Link>{" "}
            (abre em outra aba). Com ele salvo, volte aqui e siga sem o CPF.
          </p>
        </div>
      )}
      {/* o porquê e a proteção antes dos campos, à vista (02/12/2026: quem não entende o pedido não confirma) */}
      <div className="flex flex-col gap-3 rounded-md bg-surface-300 p-4 text-body-sm">
        <div className="flex flex-col gap-1">
          <h3 className="text-label">Por que o Publike pede o CPF</h3>
          <p className="text-ink-muted">{POR_QUE_O_CPF}</p>
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-label">Como o seu CPF fica protegido</h3>
          <ul className="flex flex-col gap-1.5 text-ink-muted">
            {PROTECAO_DO_CPF.map((t) => (
              <li key={t} className="flex gap-2">
                <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-cerrado-text" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <p className="text-ink-muted">É uma vez só e leva 1 minuto.</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-cpf`} className="text-label">
            CPF
          </label>
          <input
            id={`${id}-cpf`}
            value={cpf}
            onChange={(e) => setCpf(formatarCpf(e.target.value))}
            onKeyDown={noEnter}
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            maxLength={14}
            aria-invalid={invalido("cpf")}
            className={classesEntrada}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-nascimento`} className="text-label">
            Data de nascimento
          </label>
          <input
            id={`${id}-nascimento`}
            value={nascimento}
            onChange={(e) => setNascimento(formatarData(e.target.value))}
            onKeyDown={noEnter}
            inputMode="numeric"
            autoComplete="bday"
            placeholder="dd/mm/aaaa"
            maxLength={10}
            aria-invalid={invalido("nascimento")}
            className={classesEntrada}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor={`${id}-nome`} className="text-label">
            Nome completo, como no documento
          </label>
          <input
            id={`${id}-nome`}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={noEnter}
            autoComplete="name"
            maxLength={200}
            aria-invalid={invalido("nome")}
            className={classesEntrada}
          />
        </div>
      </div>
      {erro && (
        <p role="alert" className="text-body-sm font-medium text-danger">
          {erro.texto}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Botao type="button" variante="primario" onClick={confirmar} disabled={pendente}>
          {pendente ? "Conferindo…" : textoDoBotao}
        </Botao>
        <Link href="/privacidade#cpf" className="text-body-sm text-ink-muted underline underline-offset-2">
          Como o Publike guarda o CPF
        </Link>
      </div>
    </section>
  );
}
