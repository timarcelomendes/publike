"use client";

import { useState, useTransition } from "react";
import { mudarConferenciaDoCpf, revelarCpf } from "@/lib/acoes/admin-cpf";
import { Botao } from "../ui/botao";

// Admin › CPF e acessos (migração 20271029120000): ligar a conferência e abrir o CPF de uma conta.

export function ConfigDoCpf({ ligado, escopo }: { ligado: boolean; escopo: "pessoa" | "sem_cnpj" | "todas" }) {
  const [para, setPara] = useState(escopo);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendente, iniciar] = useTransition();
  const salvar = (ligar: boolean) =>
    iniciar(async () => {
      const r = await mudarConferenciaDoCpf(ligar, para);
      setAviso(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro });
    });
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-label">Quem confirma o CPF para publicar e responder candidatos</legend>
        {(
          [
            ["todas", "Toda conta que contrata (com ou sem CNPJ)", "A vaga mostra “Publicado por” com o nome de quem publicou. Fecha o furo do CNPJ digitado: qualquer um põe o CNPJ público de outra empresa."],
            ["sem_cnpj", "Toda conta sem CNPJ (pessoa, comércio e empresa)", "Sem isso, quem quer escapar só escolhe “empresa”. Quem tem CNPJ ou foi verificado pela equipe segue sem o CPF."],
            ["pessoa", "Só pessoa física", "Comércio e empresa sem CNPJ seguem publicando sem o CPF."],
          ] as const
        ).map(([valor, nome, ajuda]) => (
          <label key={valor} className="flex cursor-pointer items-start gap-3 rounded-md border border-line p-3">
            <input
              type="radio"
              name="escopo_cpf"
              value={valor}
              checked={para === valor}
              onChange={() => setPara(valor)}
              className="mt-0.5 size-5 shrink-0 accent-[var(--pk-ink)]"
            />
            <span>
              <span className="block text-label">{nome}</span>
              <span className="block text-body-sm text-ink-muted">{ajuda}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        {ligado ? (
          <>
            <Botao variante="primario" disabled={pendente || para === escopo} onClick={() => salvar(true)}>
              Salvar para quem vale
            </Botao>
            <Botao variante="secundario" disabled={pendente} onClick={() => salvar(false)}>
              Desligar
            </Botao>
          </>
        ) : (
          <Botao variante="primario" disabled={pendente} onClick={() => salvar(true)}>
            Ligar a conferência do CPF
          </Botao>
        )}
      </div>
      {aviso && (
        <p role={aviso.ok ? "status" : "alert"} className={`text-body-sm ${aviso.ok ? "text-cerrado-text" : "text-danger"}`}>
          {aviso.texto}
        </p>
      )}
    </div>
  );
}

export function RevelarCpf({ conta }: { conta: string }) {
  const [cpf, setCpf] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  if (cpf) return <span className="font-mono text-body">{cpf}</span>;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Botao
        tamanho="sm"
        variante="secundario"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await revelarCpf(conta);
            if (r.ok) setCpf(r.cpf);
            else setErro(r.erro);
          })
        }
      >
        Abrir o CPF (fica anotado)
      </Botao>
      {erro && <span className="text-body-sm text-danger">{erro}</span>}
    </span>
  );
}
