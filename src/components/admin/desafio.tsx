"use client";

import { Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import {
  aprovarSugeridasDaArea,
  decidirDica,
  fixarNaSemana,
  ligarAvisosDoDesafio,
  marcarSugestoesLidas,
  respostasParaPost,
  salvarSituacao,
  sugerirSituacoesComIA,
  type RespostaParaPost,
  type SituacaoNoAdmin,
} from "@/lib/acoes/desafio";
import { FUNCOES_DESAFIO, funcaoDoDesafio, funcaoNaFrase, notaComVirgula } from "@/lib/desafio";
import { Cartaz } from "../desafio/pecas";
import { Aviso } from "../ui/basicos";
import { Botao, classesBotao } from "../ui/botao";
import { classesEntrada, Seletor } from "../ui/campo";

// Admin › Desafio Publike: o liga dos avisos, as situações (conferir, editar, aprovar para o banco, com as cartas e a carta
// extra) e o "Sugerir com IA". Desde 11/12/2026 (o banco de situações), aprovar põe no banco; a da semana sai do sorteio de
// domingo, 18h, ou é fixada aqui.

/** Aprova de uma vez as sugeridas completas da área (com cartas e carta extra). */
export function AprovarSugeridas({ funcao, quantas }: { funcao: string; quantas: number }) {
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  if (!quantas) return null;
  return (
    <div className="flex flex-col gap-2">
      <Botao
        tamanho="sm"
        disabled={ocupado}
        className="self-start"
        onClick={() =>
          iniciar(async () => {
            const r = await aprovarSugeridasDaArea(funcao);
            setMsg(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro });
          })
        }
      >
        Aprovar as {quantas} sugeridas completas
      </Botao>
      {msg && <Aviso tipo={msg.ok ? "sucesso" : "erro"}>{msg.texto}</Aviso>}
    </div>
  );
}

export function LigarAvisosDoDesafio({ ligados }: { ligados: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <Botao
        variante={ligados ? "secundario" : "primario"}
        disabled={ocupado}
        onClick={() =>
          iniciar(async () => {
            const r = await ligarAvisosDoDesafio(!ligados);
            setMsg(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro });
          })
        }
        className="self-start"
      >
        {ligados ? "Desligar os avisos" : "Ligar os avisos"}
      </Botao>
      {msg && <Aviso tipo={msg.ok ? "sucesso" : "erro"}>{msg.texto}</Aviso>}
    </div>
  );
}

type Linha = SituacaoNoAdmin & { respostas?: number; media?: number | null; douradas?: number; jogadas?: number };

/** 5 linhas de carta para editar (as vazias ficam de fora ao salvar). */
const LINHAS_DE_CARTA = 5;
const cartasParaEditar = (c: SituacaoNoAdmin["cartas"]) => {
  const lista = [...(c ?? [])];
  while (lista.length < LINHAS_DE_CARTA) lista.push({ texto: "", faria: true, porque: "" });
  return lista;
};
const dataCurta = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

export function EditorDeSituacao({
  inicial,
  aberto = false,
  proximaSemana = null,
}: {
  inicial: Linha;
  aberto?: boolean;
  /** a segunda da próxima semana: na aprovada do banco, o "Fixar como a da próxima semana" */
  proximaSemana?: string | null;
}) {
  const [s, setS] = useState<Linha>({ ...inicial, cartas: cartasParaEditar(inicial.cartas) });
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  const muda = <K extends keyof Linha>(k: K, v: Linha[K]) => setS((x) => ({ ...x, [k]: v }));
  const mudaCarta = (i: number, campo: "texto" | "faria" | "porque", v: string | boolean) =>
    setS((x) => ({ ...x, cartas: (x.cartas ?? []).map((c, j) => (j === i ? { ...c, [campo]: v } : c)) }));
  const completa = Boolean((s.cartas ?? []).filter((c) => c.texto.trim()).length >= 3 && s.extra.trim());

  function fixar() {
    if (!s.id || !proximaSemana) return;
    iniciar(async () => {
      const r = await fixarNaSemana(s.id as string, proximaSemana);
      if (r.ok) {
        setS((x) => ({ ...x, semana: proximaSemana, sorteada: false }));
        setMsg({ ok: true, texto: r.mensagem ?? "Salvo." });
      } else setMsg({ ok: false, texto: r.erro });
    });
  }

  function salvar(estado?: Linha["estado"]) {
    const dados = { ...s, estado: estado ?? s.estado };
    iniciar(async () => {
      const r = await salvarSituacao(dados);
      if (r.ok) {
        setS({ ...dados, id: r.id ?? dados.id });
        setMsg({ ok: true, texto: r.mensagem ?? "Salvo." });
      } else setMsg({ ok: false, texto: r.erro });
    });
  }

  return (
    <details open={aberto} className="rounded-md border border-line bg-surface-100 p-3">
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-label">
        <span>
          {funcaoDoDesafio(s.funcao).curto} nº {s.numero}: {s.titulo || "nova"}
        </span>
        <span className="text-body-sm font-normal text-ink-muted">
          {s.estado === "aprovada"
            ? s.semana
              ? `a da semana de ${dataCurta(s.semana)}${s.sorteada ? " (sorteada)" : ""}`
              : "no banco"
            : s.estado}
          {completa ? "" : " · sem cartas"}
          {s.jogadas ? ` · ${s.jogadas} jogaram` : ""}
          {s.respostas ? ` · ${s.respostas} respostas, média ${s.media ?? "–"}, ${s.douradas ?? 0} douradas` : ""}
        </span>
      </summary>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_220px]">
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-label">
              Área de atuação
              <Seletor className={classesEntrada} value={s.funcao} onChange={(e) => muda("funcao", e.target.value)}>
                {FUNCOES_DESAFIO.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </Seletor>
            </label>
            <label className="flex flex-col gap-1 text-label">
              Número da figurinha
              <input
                type="number"
                min={1}
                max={99}
                className={classesEntrada}
                value={s.numero}
                onChange={(e) => muda("numero", Number(e.target.value))}
              />
            </label>
            <label className="flex flex-col gap-1 text-label">
              Fixar como a da semana (segunda; opcional)
              <input
                type="date"
                className={classesEntrada}
                value={s.semana ?? ""}
                onChange={(e) => muda("semana", e.target.value || null)}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-label">
            Título (até 40 letras)
            <input className={classesEntrada} maxLength={40} value={s.titulo} onChange={(e) => muda("titulo", e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-label">
            Cartaz (linhas separadas por |, até 80 letras)
            <input className={classesEntrada} maxLength={80} value={s.cartaz} onChange={(e) => muda("cartaz", e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-label">
            Situação (o que a pessoa lê, até 600 letras)
            <textarea
              rows={3}
              maxLength={600}
              className={classesEntrada}
              value={s.texto}
              onChange={(e) => muda("texto", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-label">
            O que uma boa resposta tem (só a IA e a equipe leem; nas de lei, a regra com a fonte)
            <textarea
              rows={4}
              maxLength={2000}
              className={classesEntrada}
              value={s.referencia}
              onChange={(e) => muda("referencia", e.target.value)}
            />
          </label>
          <fieldset className="flex flex-col gap-2 rounded-md border border-line p-3">
            <legend className="px-1 text-label">As cartas (a atitude, se um recrutador faria e o porquê)</legend>
            {(s.cartas ?? []).map((c, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_130px]">
                <input
                  aria-label={`Carta ${i + 1}: a atitude`}
                  placeholder={`Carta ${i + 1}: "Chamo o fiscal para conferir o caixa"`}
                  maxLength={120}
                  className={classesEntrada}
                  value={c.texto}
                  onChange={(e) => mudaCarta(i, "texto", e.target.value)}
                />
                <Seletor
                  aria-label={`Carta ${i + 1}: faria?`}
                  className={classesEntrada}
                  value={c.faria ? "sim" : "nao"}
                  onChange={(e) => mudaCarta(i, "faria", e.target.value === "sim")}
                >
                  <option value="sim">Faria</option>
                  <option value="nao">Não faria</option>
                </Seletor>
                <input
                  aria-label={`Carta ${i + 1}: o porquê`}
                  placeholder="O porquê, numa frase"
                  maxLength={300}
                  className={`${classesEntrada} sm:col-span-2`}
                  value={c.porque}
                  onChange={(e) => mudaCarta(i, "porque", e.target.value)}
                />
              </div>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1 text-label">
            Carta extra: E se…? (a situação complica; até 400 letras)
            <textarea
              rows={2}
              maxLength={400}
              className={classesEntrada}
              value={s.extra}
              onChange={(e) => muda("extra", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-label">
            O que uma boa resposta à carta extra tem (é por ela que a IA dá a nota)
            <textarea
              rows={4}
              maxLength={2000}
              className={classesEntrada}
              value={s.extra_referencia}
              onChange={(e) => muda("extra_referencia", e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Botao variante="primario" tamanho="sm" disabled={ocupado} onClick={() => salvar("aprovada")}>
              {s.estado === "aprovada" ? "Salvar" : "Aprovar"}
            </Botao>
            {s.estado !== "aprovada" && (
              <Botao tamanho="sm" disabled={ocupado} onClick={() => salvar()}>
                Salvar sem aprovar
              </Botao>
            )}
            {s.estado === "aprovada" && (
              <Botao tamanho="sm" disabled={ocupado} onClick={() => salvar("sugerida")}>
                Voltar para sugerida
              </Botao>
            )}
            {s.id && s.estado === "aprovada" && !s.semana && proximaSemana && (
              <Botao tamanho="sm" disabled={ocupado} onClick={fixar}>
                Fixar como a da semana de {dataCurta(proximaSemana)}
              </Botao>
            )}
            {s.id && (
              <Botao variante="fantasma" tamanho="sm" disabled={ocupado} onClick={() => salvar("arquivada")}>
                Arquivar
              </Botao>
            )}
          </div>
          {msg && <Aviso tipo={msg.ok ? "sucesso" : "erro"}>{msg.texto}</Aviso>}
        </div>
        <Cartaz cartaz={s.cartaz || "Cartaz"} funcao={s.funcao} numero={s.numero} tamanho="medio" className="self-start" />
      </div>
    </details>
  );
}

/** A situação nova, em branco ou sugerida pela IA (a equipe confere antes de aprovar). */
export function NovaSituacao({ titulos, proximos }: { titulos: string[]; proximos: Record<string, number> }) {
  const [funcao, setFuncao] = useState<string>(FUNCOES_DESAFIO[0].id);
  const [novas, setNovas] = useState<Linha[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  const numero = (proximos[funcao] ?? 1) + novas.filter((n) => n.funcao === funcao).length;
  const vazia = (): Linha => ({
    id: null,
    funcao,
    numero,
    titulo: "",
    cartaz: "",
    texto: "",
    referencia: "",
    semana: null,
    estado: "sugerida",
    cartas: null,
    extra: "",
    extra_referencia: "",
  });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-label">
          Área de atuação
          <Seletor className={classesEntrada} value={funcao} onChange={(e) => setFuncao(e.target.value)}>
            {FUNCOES_DESAFIO.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </Seletor>
        </label>
        <Botao tamanho="sm" onClick={() => setNovas((n) => [vazia(), ...n])}>
          Escrever uma
        </Botao>
        <Botao
          tamanho="sm"
          disabled={ocupado}
          onClick={() =>
            iniciar(async () => {
              setErro(null);
              const r = await sugerirSituacoesComIA(funcao, titulos);
              if (!r.ok) return setErro(r.erro);
              setNovas((n) => [
                ...r.situacoes.map((x, i) => ({ ...vazia(), ...x, numero: numero + i })),
                ...n,
              ]);
            })
          }
        >
          <Sparkles aria-hidden className="size-4" />
          {ocupado ? "Pensando…" : "Sugerir 3 com IA"}
        </Botao>
      </div>
      <UmaParaCada
        titulos={titulos}
        proximos={proximos}
        jaNaLista={novas}
        onNovas={(l) => setNovas((n) => [...l, ...n])}
      />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {novas.map((n) => (
        <EditorDeSituacao key={`${n.funcao}-${n.numero}-${n.titulo}`} inicial={n} aberto />
      ))}
    </div>
  );
}

/** A segunda-feira da semana da data escolhida ("2026-12-16" vira "2026-12-14"). */
function segundaDaSemana(data: string) {
  const d = new Date(`${data}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * "Uma para cada função, com a semana" (Marcelo, 10/12/2026): a IA sugere uma situação para cada uma das funções, já
 * com a semana escolhida. Nada vai ao ar sozinho: cada uma abre no editor, para conferir e aprovar.
 */
function UmaParaCada({
  titulos,
  proximos,
  jaNaLista,
  onNovas,
}: {
  titulos: string[];
  proximos: Record<string, number>;
  jaNaLista: Linha[];
  onNovas: (l: Linha[]) => void;
}) {
  const [data, setData] = useState("");
  const [feitas, setFeitas] = useState<number | null>(null);
  const [falhas, setFalhas] = useState<string[]>([]);
  const [ocupado, iniciar] = useTransition();
  const semana = data ? segundaDaSemana(data) : null;

  function gerar() {
    if (!semana) return;
    setFalhas([]);
    setFeitas(0);
    iniciar(async () => {
      const novas: Linha[] = [];
      const erros: string[] = [];
      // de 3 em 3, para não esperar uma por uma nem cair no limite da IA
      for (let i = 0; i < FUNCOES_DESAFIO.length; i += 3) {
        const grupo = FUNCOES_DESAFIO.slice(i, i + 3);
        const respostas = await Promise.all(grupo.map((f) => sugerirSituacoesComIA(f.id, titulos, 1)));
        respostas.forEach((r, j) => {
          const f = grupo[j];
          if (!r.ok || !r.situacoes[0]) return erros.push(f.nome);
          const numero = (proximos[f.id] ?? 1) + jaNaLista.filter((n) => n.funcao === f.id).length;
          novas.push({
            id: null,
            funcao: f.id,
            numero,
            estado: "sugerida",
            ...r.situacoes[0],
            semana,
          });
        });
        setFeitas(Math.min(i + 3, FUNCOES_DESAFIO.length));
      }
      setFalhas(erros);
      onNovas(novas);
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-line p-3">
      <p className="text-label">Uma para cada área</p>
      <p className="text-body-sm text-ink-muted">
        A IA sugere uma situação para cada uma das {FUNCOES_DESAFIO.length} áreas, já com a semana. Confira e aprove
        cada uma embaixo.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-label">
          Semana
          <input type="date" className={classesEntrada} value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        <Botao tamanho="sm" disabled={ocupado || !semana} onClick={gerar}>
          <Sparkles aria-hidden className="size-4" />
          {ocupado ? `Pensando… ${feitas ?? 0} de ${FUNCOES_DESAFIO.length}` : "Sugerir uma para cada"}
        </Botao>
      </div>
      {semana && semana !== data && (
        <p className="text-body-sm text-ink-muted">A semana começa na segunda: {semana.split("-").reverse().join("/")}.</p>
      )}
      {falhas.length > 0 && (
        <Aviso tipo="erro">A IA não sugeriu para: {falhas.join(", ")}. Use o Sugerir 3 com IA nessas.</Aviso>
      )}
    </div>
  );
}

/**
 * O post #QuemVocêContrataria (fase 2): a equipe escolhe a situação e duas respostas de quem deixou usar (sem nome),
 * confere a imagem e baixa para postar com a legenda.
 */
export function PostDaSemana({ situacoes }: { situacoes: { id: string; rotulo: string; titulo: string; funcao: string }[] }) {
  const [situacao, setSituacao] = useState(situacoes[0]?.id ?? "");
  const [respostas, setRespostas] = useState<RespostaParaPost[] | null>(null);
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  const s = situacoes.find((x) => x.id === situacao);

  function carregar(id: string) {
    setSituacao(id);
    setEscolhidas([]);
    setRespostas(null);
    iniciar(async () => {
      const r = await respostasParaPost(id);
      if (!r.ok) return setErro(r.erro);
      setErro(null);
      setRespostas(r.respostas);
      // a sugestão: a de nota mais alta e a do meio (a comparação ensina mais que a melhor contra a pior)
      if (r.respostas.length >= 2) setEscolhidas([r.respostas[0].resposta_id, r.respostas[Math.floor(r.respostas.length / 2)].resposta_id].filter((x, i, l) => l.indexOf(x) === i));
    });
  }

  if (!situacoes.length) return <p className="text-body-sm text-ink-muted">Nenhuma situação aprovada ainda.</p>;
  const imagem =
    escolhidas.length === 2 ? `/admin/desafio/post?situacao=${situacao}&a=${escolhidas[0]}&b=${escolhidas[1]}` : null;
  const legenda = s
    ? `#QuemVocêContrataria ${s.titulo}: duas respostas reais de quem procura trabalho em ${funcaoNaFrase(s.funcao)}. Você contrataria a A ou a B? Comente! E você, o que faria? Escolha as cartas e veja na hora se acertou: publike.org/desafio`
    : "";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-label">
          Situação
          <Seletor className={classesEntrada} value={situacao} onChange={(e) => carregar(e.target.value)}>
            {situacoes.map((x) => (
              <option key={x.id} value={x.id}>
                {x.rotulo}
              </option>
            ))}
          </Seletor>
        </label>
        <Botao tamanho="sm" disabled={ocupado} onClick={() => carregar(situacao)}>
          {respostas ? "Atualizar" : "Ver as respostas"}
        </Botao>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {respostas && respostas.length < 2 && (
        <p className="text-body-sm text-ink-muted">
          {respostas.length === 0 ? "Ninguém" : "Só uma pessoa"} deixou usar a resposta desta situação nas redes. O post
          precisa de duas.
        </p>
      )}
      {respostas && respostas.length >= 2 && (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <ul className="flex flex-col gap-2">
            {respostas.map((r) => {
              const marcada = escolhidas.includes(r.resposta_id);
              return (
                <li key={r.resposta_id}>
                  <label className="flex items-start gap-3 rounded-md border border-line p-3">
                    <input
                      type="checkbox"
                      checked={marcada}
                      disabled={!marcada && escolhidas.length >= 2}
                      onChange={() =>
                        setEscolhidas((l) => (marcada ? l.filter((x) => x !== r.resposta_id) : [...l, r.resposta_id]))
                      }
                      className="mt-1 size-5 shrink-0 accent-terra"
                    />
                    <span className="flex flex-col gap-1">
                      <span className="text-body-sm">{r.texto}</span>
                      <span className="text-body-sm text-ink-muted tabular-nums">
                        Nota {notaComVirgula(r.nota)}
                        {r.cidade ? ` · ${r.cidade}` : ""}
                        {r.falada ? " · falada" : ""}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-col gap-2">
            {imagem ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- a imagem desenhada na hora pelo servidor */}
                <img src={imagem} alt="O post com as duas respostas" className="w-full rounded-md border border-line" />
                <a href={imagem} download="quem-voce-contrataria.png" className={classesBotao("primario", "sm")}>
                  Baixar a imagem
                </a>
                <label className="flex flex-col gap-1 text-label">
                  Legenda
                  <textarea readOnly rows={6} value={legenda} className={classesEntrada} />
                </label>
              </>
            ) : (
              <p className="text-body-sm text-ink-muted">Marque duas respostas para montar o post.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** As dicas das Referências que a IA reteve (ou não conseguiu revisar): publicar ou deixar de fora. */
export function DicasParaOlhar({
  dicas,
}: {
  dicas: { id: string; texto: string; estado: string; motivo: string | null; situacao: string; resposta: string }[];
}) {
  const [feitas, setFeitas] = useState<Record<string, string>>({});
  const [ocupado, iniciar] = useTransition();
  if (!dicas.length) return <p className="text-body-sm text-ink-muted">Nenhuma dica para olhar.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {dicas.map((d) => (
        <li key={d.id} className="flex flex-col gap-2 rounded-md border border-line p-3">
          <p className="text-body">“{d.texto}”</p>
          <p className="text-body-sm text-ink-muted">
            {d.estado === "pendente" ? "A IA ainda não revisou" : `Retida: ${d.motivo ?? "sem motivo"}`} · {d.situacao}
          </p>
          <details className="text-body-sm text-ink-muted">
            <summary className="cursor-pointer">A resposta que recebeu a dica</summary>
            <p className="mt-1 whitespace-pre-line">{d.resposta}</p>
          </details>
          {feitas[d.id] ? (
            <p role="status" className="text-body-sm text-cerrado-text">
              {feitas[d.id]}
            </p>
          ) : (
            <div className="flex gap-2">
              {[true, false].map((publicar) => (
                <Botao
                  key={String(publicar)}
                  tamanho="sm"
                  variante={publicar ? "primario" : "secundario"}
                  disabled={ocupado}
                  onClick={() =>
                    iniciar(async () => {
                      const r = await decidirDica(d.id, publicar);
                      setFeitas((f) => ({ ...f, [d.id]: r.ok ? (r.mensagem ?? "Feito.") : r.erro }));
                    })
                  }
                >
                  {publicar ? "Publicar" : "Deixar de fora"}
                </Botao>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export type SugestaoNoAdmin = { id: string; area: string; situacao: string | null; conta: string; criada_em: string };

// a mesma área escrita de jeitos diferentes ("Recepção", "recepcao ") cai no mesmo grupo
const chaveDaArea = (a: string) =>
  a
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

// o nome do grupo: o jeito mais escrito; no empate, o que tem acento e não está todo em maiúsculas ("Recepção", não
// "recepcao" nem "RECEPÇÃO")
function nomeDoGrupo(g: SugestaoNoAdmin[]) {
  const vezes = new Map<string, number>();
  for (const x of g) vezes.set(x.area.trim(), (vezes.get(x.area.trim()) ?? 0) + 1);
  const capricho = (t: string) => (/[À-ÿ]/.test(t) ? 2 : 0) + (t !== t.toUpperCase() ? 1 : 0);
  const nome = [...vezes.entries()].sort((a, b) => b[1] - a[1] || capricho(b[0]) - capricho(a[0]))[0][0];
  const limpo = nome === nome.toUpperCase() ? nome.toLowerCase() : nome;
  return limpo.charAt(0).toUpperCase() + limpo.slice(1);
}

/** As sugestões de quem usa, agrupadas por área (a mais pedida primeiro). "Marcar como lidas" tira da lista. */
export function SugestoesDoDesafio({ sugestoes }: { sugestoes: SugestaoNoAdmin[] }) {
  const [lidas, setLidas] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  const visiveis = sugestoes.filter((x) => !lidas.has(x.id));
  if (!visiveis.length) return <p className="text-body-sm text-ink-muted">{msg ?? "Nenhuma sugestão nova."}</p>;
  const grupos = new Map<string, SugestaoNoAdmin[]>();
  for (const x of visiveis) grupos.set(chaveDaArea(x.area), [...(grupos.get(chaveDaArea(x.area)) ?? []), x]);
  const ordem = [...grupos.values()].sort((a, b) => b.length - a.length);
  const marcar = (ids: string[]) =>
    iniciar(async () => {
      const r = await marcarSugestoesLidas(ids);
      if (r.ok) setLidas((l) => new Set([...l, ...ids]));
      setMsg(r.ok ? (r.mensagem ?? "Feito.") : r.erro);
    });
  return (
    <div className="flex flex-col gap-3">
      {msg && (
        <p role="status" className="text-body-sm text-ink-muted">
          {msg}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {ordem.map((g) => (
          <li key={chaveDaArea(g[0].area)} className="flex flex-col gap-2 rounded-md border border-line p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-label">
                {nomeDoGrupo(g)} <span className="font-normal text-ink-muted">· {g.length === 1 ? "1 pedido" : `${g.length} pedidos`}</span>
              </p>
              <Botao tamanho="sm" variante="fantasma" disabled={ocupado} onClick={() => marcar(g.map((x) => x.id))}>
                Marcar como lidas
              </Botao>
            </div>
            {g.some((x) => x.situacao) && (
              <ul className="flex flex-col gap-1.5">
                {g
                  .filter((x) => x.situacao)
                  .map((x) => (
                    <li key={x.id} className="text-body-sm">
                      “{x.situacao}”{" "}
                      <span className="text-ink-muted">
                        ({x.conta === "pessoa" ? "quem procura trabalho" : "quem contrata"},{" "}
                        {new Date(x.criada_em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })})
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
