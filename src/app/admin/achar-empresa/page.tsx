import { Building2, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  AcoesDaEmpresaAchada,
  CamposDaVaga,
  LinkDasUnidades,
  MensagemDaBusca,
  VagaDaBusca,
} from "@/components/admin/achar-empresa";
import { EsqueletoAdmin } from "@/components/admin/esqueleto";
import { Secao } from "@/components/admin/ui";
import { Aviso, Selo, Vazio } from "@/components/ui/basicos";
import { classesBotao } from "@/components/ui/botao";
import { Campo, classesEntrada } from "@/components/ui/campo";
import { acharEmpresas, CONTATO_DE_VARIAS, dddDeFora, type EmpresaAchada } from "@/lib/admin/achar-empresa";
import { CIDADES } from "@/lib/constantes";
import { ONDE_VIU } from "@/lib/email-empresas";
import { formatarData, formatarNumero, formatarTelefone, plural, primeiro, tempoRelativo } from "@/lib/formato";
import { urlDosEmails } from "@/lib/servidor/ambiente";
import { type AcessoEquipe, acessoDaEquipe } from "@/lib/supabase/admin";
import { agoraDaRequisicao } from "@/lib/tempo";
import { whatsappDaReceita } from "@/lib/whatsapp-oficial";

export const metadata: Metadata = { title: "Achar a empresa" };

// O telefone de quem tem vaga (16/12/2026; migração 20280121120000; Marcelo: "precisava de uma maneira de buscar o
// telefone de quem tem vaga mais facilmente, fora do instagram apenas"): viu a vaga na Gupy, no Indeed ou no Instagram,
// acha a empresa pelo nome na Base da Receita e chama pelo próprio WhatsApp, com a mensagem pronta, ou manda o e-mail
// de quem anunciou vaga. Nada de robô lendo site de vagas: a busca é uma por vez, pelo nome que a equipe escreve.

const BASE = "/admin/achar-empresa";
const PORTE: Record<string, string> = { micro: "Micro", pequena: "Pequena", demais: "Média ou grande" };

type Busca = { q: string; cidade: string; vaga: string; onde: string };

export default function AcharEmpresa({ searchParams }: PageProps<"/admin/achar-empresa">) {
  return (
    <Suspense fallback={<EsqueletoAdmin />}>
      {searchParams.then((sp) => {
        const texto = (k: string) => (primeiro(sp[k]) ?? "").trim();
        const cidade = texto("cidade");
        const onde = texto("onde");
        return (
          <Conteudo
            busca={{
              q: texto("q").slice(0, 80),
              cidade: (CIDADES as readonly string[]).includes(cidade) ? cidade : "",
              vaga: texto("vaga").slice(0, 80),
              onde: (ONDE_VIU as readonly string[]).includes(onde) ? onde : "",
            }}
          />
        );
      })}
    </Suspense>
  );
}

async function Conteudo({ busca }: { busca: Busca }) {
  // o admin do computador do dono ou, no site no ar, a equipe publike.org (Admin › Quem vê cada tela)
  const acesso = await acessoDaEquipe(BASE);
  if (!acesso) notFound();
  const site = urlDosEmails() ?? "https://publike.org";

  return (
    <VagaDaBusca inicial={{ vaga: busca.vaga, onde: busca.onde }} site={site}>
      <Secao
        titulo="Achar a empresa"
        descricao="Viu a vaga na Gupy, no Indeed ou no Instagram? Escreva o nome da empresa (ou o CNPJ): sai o telefone, o e-mail e o endereço da Base da Receita. Com a vaga e onde você viu, a mensagem do WhatsApp e o e-mail já citam a vaga."
      >
        <Form action={BASE} role="search" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <Campo rotulo="Empresa" nome="q" className="sm:col-span-2">
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={busca.q}
              maxLength={80}
              placeholder="Nome ou CNPJ, como Assaí ou Unimed"
              className={classesEntrada}
            />
          </Campo>
          <Campo rotulo="Cidade" nome="cidade">
            <select id="cidade" name="cidade" defaultValue={busca.cidade} className={classesEntrada}>
              <option value="">Todas</option>
              {CIDADES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Campo>
          <CamposDaVaga />
          <div className="flex items-end">
            <button type="submit" className={classesBotao("primario", "md")}>
              <Search aria-hidden />
              Buscar
            </button>
          </div>
        </Form>

        <MensagemDaBusca />

        <Resultados busca={busca} acesso={acesso} />
      </Secao>
    </VagaDaBusca>
  );
}

async function Resultados({ busca, acesso }: { busca: Busca; acesso: AcessoEquipe }) {
  if (!busca.q) {
    return (
      <Vazio icone={Building2} titulo="Escreva o nome da empresa">
        Do jeito que aparece no anúncio (como Assaí, Unimed ou Petz) ou o CNPJ, que fica no rodapé do site da empresa.
        Rede grande pode estar com outro nome na Receita (o Assaí está como Sendas Distribuidora): a busca traz as
        unidades da mesma empresa. O telefone e o e-mail da Receita muitas vezes são os da contabilidade ou da sede: a
        busca avisa quando aparecem em várias empresas ou são de outro estado. O MEI fica de fora.
      </Vazio>
    );
  }
  let r: Awaited<ReturnType<typeof acharEmpresas>>;
  try {
    r = await acharEmpresas(acesso.cliente, { texto: busca.q, cidade: busca.cidade || null });
  } catch (e) {
    console.error(`Publike: ${e instanceof Error ? e.message : String(e)}`);
    return (
      <Aviso tipo="alerta" titulo="A busca não abriu">
        Tente de novo em alguns segundos. Se demorar, escreva mais do nome ou escolha a cidade.
      </Aviso>
    );
  }
  if (!r) {
    return (
      <Aviso tipo="alerta" titulo="Rode a migração do Achar a empresa">
        Falta a migração 20280121120000_achar_empresa_e_email_com_imagem.sql neste banco.
      </Aviso>
    );
  }
  if (r.curta) {
    return <Aviso titulo="Escreva mais">Escreva ao menos 3 letras do nome, ou o CNPJ.</Aviso>;
  }
  if (r.linhas.length === 0) {
    return (
      <Vazio icone={Building2} titulo="Nenhuma empresa com esse nome">
        Tente uma palavra só do nome (como Assaí), tire a cidade ou busque pelo CNPJ, que fica no rodapé do site da
        empresa. O MEI fica de fora.
      </Vazio>
    );
  }
  const agora = await agoraDaRequisicao();
  // quantas unidades de cada raiz de CNPJ já estão na lista (o "Ver as unidades" só quando há mais)
  const naLista = new Map<string, number>();
  for (const e of r.linhas) naLista.set(e.raiz, (naLista.get(e.raiz) ?? 0) + 1);
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-label">
        {r.linhas.length === 1 ? "1 empresa" : `${r.linhas.length} empresas`}
        {r.linhas.length === 20 && <span className="font-normal text-ink-muted"> (as 20 mais parecidas)</span>}
      </h3>
      <ul className="flex flex-col gap-4">
        {r.linhas.map((e) => (
          <Empresa
            key={e.cnpj}
            e={e}
            busca={busca}
            agora={agora}
            listadas={naLista.get(e.raiz) ?? 1}
          />
        ))}
      </ul>
    </div>
  );
}

const ENVIO: Record<string, string> = {
  na_fila: "na fila do e-mail",
  enviando: "o e-mail está saindo",
  enviado: "recebeu o e-mail",
  sim: "disse sim no e-mail",
  nao: "pediu para não receber",
  voltou: "o e-mail voltou",
  falhou: "o e-mail não saiu",
  invalido: "o e-mail ficou de fora",
};

const BLOQUEIO: Record<NonNullable<EmpresaAchada["emailBloqueio"]>, string> = {
  invalido: "endereço que não serve",
  saiu: "pediu para não receber",
  ruim: "endereço que já voltou",
};

function Empresa({
  e,
  busca,
  agora,
  listadas,
}: {
  e: EmpresaAchada;
  busca: Busca;
  agora: number;
  /** quantas unidades da mesma raiz já estão na lista */
  listadas: number;
}) {
  const zap = whatsappDaReceita(e.telefone);
  const lugar = [e.endereco, e.bairro, e.cidade].filter(Boolean).join(", ");
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [e.nome, e.bairro, e.cidade].filter(Boolean).join(", "),
  )}`;
  const emailServe = e.email && !e.emailBloqueio && !e.emailEnvio ? e.email : null;
  const ddd = dddDeFora(e.telefone);
  // as unidades da mesma raiz de CNPJ, na cidade da busca: só quando há mais do que as da lista
  const unidades = e.unidades > listadas && busca.q.replace(/[^0-9A-Za-z]/g, "").toUpperCase() !== e.raiz;
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-surface-100 p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-label">{e.nome}</p>
          {!e.matriz && <Selo>Filial</Selo>}
          {e.porte && <Selo variante="contorno">{PORTE[e.porte] ?? e.porte}</Selo>}
          {e.conta && <Selo variante="match">No Publike</Selo>}
          {e.semConvite && <Selo variante="aviso">Pediu para não receber convite</Selo>}
        </div>
        {(e.razaoSocial && e.razaoSocial !== e.nome) || e.ramo ? (
          <p className="text-caption text-ink-muted">
            {[e.razaoSocial !== e.nome ? e.razaoSocial : null, e.ramo].filter(Boolean).join(". ")}
            {e.abertura && `. Aberta em ${new Date(`${e.abertura}T12:00:00Z`).getUTCFullYear()}`}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1 text-body-sm">
        <p>
          {lugar}.{" "}
          <a href={maps} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            Ver no Google Maps
          </a>
        </p>
        {unidades && (
          <p>
            <LinkDasUnidades raiz={e.raiz} unidades={e.unidades} cidade={busca.cidade} />
          </p>
        )}
        <p>
          {e.telefone ? (
            <>
              <a
                href={zap ? `tel:+${zap.numero}` : `tel:${e.telefone.replace(/\D/g, "")}`}
                className="underline underline-offset-2"
              >
                {formatarTelefone(e.telefone)}
              </a>
              {zap && <span className="text-ink-muted">, {zap.celular ? "celular" : "fixo"}</span>}
              {e.telefoneDe >= CONTATO_DE_VARIAS && (
                <span className="text-terra-text">
                  . Está em {formatarNumero(e.telefoneDe)} empresas: pode ser o da contabilidade.
                </span>
              )}
              {ddd && (
                <span className="text-terra-text">
                  . DDD {ddd}, de outro estado: deve ser o da sede ou da contabilidade.
                </span>
              )}
            </>
          ) : (
            <span className="text-ink-muted">Sem telefone na Receita.</span>
          )}
        </p>
        <p className="break-words">
          {e.email ? (
            <>
              {e.email}
              {e.emailBloqueio && <span className="text-ink-muted">, {BLOQUEIO[e.emailBloqueio]}</span>}
              {e.emailEnvio && (
                <span className="text-ink-muted">
                  , {ENVIO[e.emailEnvio.situacao] ?? e.emailEnvio.situacao} em {formatarData(e.emailEnvio.em)}
                </span>
              )}
              {e.emailDe >= CONTATO_DE_VARIAS && (
                <span className="text-terra-text">
                  . Está em {formatarNumero(e.emailDe)} empresas: pode ser o da contabilidade.
                </span>
              )}
            </>
          ) : (
            <span className="text-ink-muted">Sem e-mail na Receita.</span>
          )}
        </p>
        {e.conta && (
          <p>
            Conta no Publike:{" "}
            <Link href={`/admin/usuarios/${e.conta.id}`} className="underline underline-offset-2">
              {e.conta.nome}
            </Link>
            <span className="text-ink-muted">
              , {e.conta.noAr ? plural(e.conta.noAr, "vaga no ar", "vagas no ar") : "nenhuma vaga no ar"}
            </span>
          </p>
        )}
        {e.chamadoEm && (
          <p className="text-cerrado-text">
            Chamada {tempoRelativo(e.chamadoEm, agora)}
            {e.chamadoVaga ? `, pela vaga de ${e.chamadoVaga}` : ""}.
          </p>
        )}
      </div>

      <AcoesDaEmpresaAchada
        cnpj={e.cnpj}
        nome={e.nome}
        telefone={e.telefone}
        email={emailServe}
        chamada={Boolean(e.chamadoEm)}
      />
    </li>
  );
}
