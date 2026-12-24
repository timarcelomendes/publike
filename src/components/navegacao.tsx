import { Sparkles } from "lucide-react";
import Link from "@/components/link";
import { Suspense } from "react";
import { BarraInferiorAtiva } from "./barra-inferior-ativa";
import { BarraInferiorBase } from "./barra-inferior-base";
import { BotaoInstalarApp } from "./instalar-app";
import { RedesDoPublike } from "./redes-do-publike";
import { caminhoDaBusca, caminhoDeAnunciar, CIDADES_PRINCIPAIS } from "@/lib/paginas-busca";
import { caminhoDaFuncao, comMaiuscula, funcaoDaListaPeloSlug } from "@/lib/funcoes-das-paginas";
import { Container, LARGO_NO_PAINEL, Logo } from "./ui/basicos";
import { obterIntencao } from "@/lib/servidor/intencao";
import { navegacaoDaConta } from "@/lib/servidor/navegacao";
import { semanaDoDesafioNoAr } from "@/lib/servidor/desafio-dados";

export function BarraInferior() {
  return (
    // enquanto carrega, a barra vazia (sem mostrar as abas de outra pessoa)
    <Suspense fallback={<BarraInferiorBase ativo={null} abas={null} />}>
      <BarraDoModo />
    </Suspense>
  );
}

/**
 * A barra de quem tem conta segue o modo (Contratar, Trabalhar ou Serviços), com os números do que
 * espera a pessoa: os candidatos ou os pedidos para responder, as mensagens novas e os pedidos de conexão.
 */
async function BarraDoModo() {
  const conta = await navegacaoDaConta();
  // só depois da conta: junto com ela, o aviso do Desafio punha a validade dele em todas as páginas (cabecalho.tsx)
  const desafioNoAr = await semanaDoDesafioNoAr().catch(() => null);
  // sem conta, o botão do meio segue o que a pessoa disse que quer (o Currículo, para quem procura trabalho)
  const intencao = conta ? null : await obterIntencao().catch(() => null);
  const publica = intencao === "contratar_pessoa" || intencao === "oferecer_servico";
  return (
    <BarraInferiorAtiva
      modo={conta?.modo ?? null}
      numeros={conta?.numeros}
      centroDoVisitante={publica ? "publicar" : "curriculo"}
      desafioNoAr={desafioNoAr}
    />
  );
}

// as funções mais procuradas, com link fixo no rodapé (claude/plano-rodape-e-comunicados-organicos.md)
const FUNCOES_DO_RODAPE = [
  "frentista",
  "auxiliar-de-cozinha",
  "operador-de-empilhadeira",
  "motorista-entregador",
  "manicure",
  "vendedor",
  "operador-de-caixa",
  "repositor",
  "auxiliar-de-producao",
  "faxineira",
  "porteiro",
  "recepcionista",
].flatMap((s) => funcaoDaListaPeloSlug(s) ?? []);

export function Rodape() {
  const link = "text-ink-muted hover:text-ink hover:underline";
  return (
    <footer className="mt-16 border-t border-line bg-surface-200">
      <Container className="flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo altura={32} />
          <p className="mt-3 text-body-sm text-ink-muted">
            Uma ferramenta do povo para gerar emprego: trabalho perto de casa, de graça.
          </p>
          <p className="mt-3 font-display text-h3">Publicou, curtiu, trabalhou.</p>
          <div className="mt-4">
            <RedesDoPublike />
          </div>
        </div>
        <nav aria-label="Rodapé" className="grid grid-cols-2 gap-x-10 gap-y-3 text-body-sm">
          <Link href="/?tipo=vaga" className={link}>
            Vagas
          </Link>
          <Link href="/como-funciona" className={link}>
            Como funciona
          </Link>
          <Link href="/missao" className={link}>
            Nossa missão
          </Link>
          <Link href="/gratis" className={link}>
            É grátis
          </Link>
          <Link href="/conteudos" className={link}>
            Conteúdos sobre trabalho
          </Link>
          <Link href="/curriculo-simples" className={link}>
            Currículo simples grátis
          </Link>
          <Link href="/quem-contrata-perto" className={link}>
            Quem contrata perto
          </Link>
          <Link href="/seguro-desemprego" className={link}>
            Seguro-desemprego: tenho direito?
          </Link>
          <Link href="/comunidade" className={link}>
            Comunidade: dúvidas de trabalho
          </Link>
          <Link href="/calculadora-rescisao" className={link}>
            Calculadora de rescisão
          </Link>
          <Link href="/noticias" className={link}>
            Notícias
          </Link>
          <Link href="/novidades" className={link}>
            Novidades do Publike
          </Link>
          <Link href="/?tipo=servico" className={link}>
            Serviços
          </Link>
          <Link href="/cursos" className={link}>
            Cursos grátis
          </Link>
          <Link href="/como-funciona#seguranca" className={link}>
            Dicas de segurança
          </Link>
          <Link href="/publicar" className={link}>
            Publicar grátis
          </Link>
          <Link href="/empresas" className={link}>
            Para empresas
          </Link>
          <Link href="/profissionais" className={link}>
            Para profissionais
          </Link>
          <Link href="/privacidade" className={link}>
            Privacidade
          </Link>
          <Link href="/cookies" className={link}>
            Cookies
          </Link>
          <Link href="/regras" className={link}>
            Regras
          </Link>
          <Link href="/ajuda" className={link}>
            Ajuda
          </Link>
          <Link href="/sugerir" className={link}>
            Sugestões e erros
          </Link>
          <BotaoInstalarApp className={`${link} text-left`} />
        </nav>
      </Container>
      {/* links das páginas de busca por cidade (ajudam quem procura e o Google) */}
      <Container className="flex flex-col gap-2 border-t border-line py-5 text-body-sm">
        {(["vaga", "servico"] as const).map((tipo) => (
          <nav key={tipo} aria-label={tipo === "vaga" ? "Vagas por cidade" : "Serviços por cidade"}>
            <span className="text-ink">{tipo === "vaga" ? "Vagas de emprego em" : "Profissionais em"}</span>{" "}
            {CIDADES_PRINCIPAIS.map((c, i) => (
              <span key={c}>
                {i > 0 && <span className="text-ink-muted"> · </span>}
                <Link href={caminhoDaBusca(tipo, c)} className={link}>
                  {c}
                </Link>
              </span>
            ))}
          </nav>
        ))}
        <nav aria-label="Anunciar vaga por cidade">
          <span className="text-ink">Anunciar vaga grátis em</span>{" "}
          {CIDADES_PRINCIPAIS.map((c, i) => (
            <span key={c}>
              {i > 0 && <span className="text-ink-muted"> · </span>}
              <Link href={caminhoDeAnunciar(c)} className={link}>
                {c}
              </Link>
            </span>
          ))}
        </nav>
        <nav aria-label="Vagas por função">
          <span className="text-ink">Vagas por função em Goiânia:</span>{" "}
          {FUNCOES_DO_RODAPE.map((f, i) => (
            <span key={f.slug}>
              {i > 0 && <span className="text-ink-muted"> · </span>}
              <Link href={caminhoDaFuncao("Goiânia", f.slug)} className={link}>
                {comMaiuscula(f.nome)}
              </Link>
            </span>
          ))}
        </nav>
      </Container>
      <Container className="border-t border-line py-4 text-body-sm text-ink-muted">
        Feito em Goiânia.{" "}
        <Link href="/gratis" className="underline underline-offset-2 hover:text-ink">
          Grátis
        </Link>{" "}
        para quem trabalha, para quem presta serviço e para empresas de qualquer tamanho.
        {/* quem mantém o Publike, como está na Receita (08/12/2026: a Meta recusou o nome "Publike" no WhatsApp sem o
            vínculo com a empresa verificada) */}
        <span className="mt-1 block">Publike · 69.996.313 MARCELO MESSIAS MENDES · CNPJ 69.996.313/0001-48</span>
      </Container>
    </footer>
  );
}

/** O rodapé das telas que funcionam como app (painel, perfil): uma linha só. */
export function RodapeCurto() {
  const link = "text-ink-muted hover:text-ink hover:underline";
  return (
    <footer className="mt-12 border-t border-line">
      <Container className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-4 text-body-sm ${LARGO_NO_PAINEL}`}>
        <span className="text-ink-muted">Publike · grátis</span>
        <Link href="/ajuda" className={link}>
          Ajuda
        </Link>
        <Link href="/privacidade" className={link}>
          Privacidade e regras
        </Link>
        <Link href="/sugerir" className={link}>
          Sugestões e erros
        </Link>
        <span className="ml-auto">
          <RedesDoPublike curto />
        </span>
      </Container>
    </footer>
  );
}

export function AvisoDemo() {
  return (
    <div className="border-b border-line bg-ipe text-on-ipe">
      <Container className="flex items-start gap-2 py-2 text-body-sm sm:items-center">
        <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 sm:mt-0" />
        <p>
          <strong>Modo demonstração.</strong> Os anúncios são exemplos e nada é salvo. Para publicar de verdade, conecte
          o Supabase (passo a passo no README).
        </p>
      </Container>
    </div>
  );
}
