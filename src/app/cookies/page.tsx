import type { Metadata } from "next";
import { ConsentimentoPropaganda } from "@/components/consentimento-propaganda";
import { Lista, PaginaDoDocumento, Secao } from "@/components/documentos-legais";

export const metadata: Metadata = {
  title: "Cookies",
  description: "Os cookies que o Publike usa, para que servem e como ligar ou desligar os de propaganda (Google e Meta).",
  alternates: { canonical: "/cookies" },
};

export default function Cookies() {
  return (
    <PaginaDoDocumento
      atual="/cookies"
      titulo="Cookies"
      resumo="O que o Publike guarda no seu navegador e para quê. Os de propaganda só com o seu aceite."
    >
      <Secao id="necessarios" titulo="Os necessários">
        <p>
          O Publike usa os cookies necessários para funcionar. Os de propaganda (para o Google Ads e para a Meta) só
          entram se você tocar em “Aceitar” no aviso de cookies ou ligar mais abaixo, nesta página. Não usamos
          ferramentas de análise de audiência de fora, como o Google Analytics.
        </p>
        <Lista
          itens={[
            "Sessão (os cookies que começam com sb-): mantêm você conectado. Sem eles, não dá para entrar.",
            "publike_local: lembra a cidade, o bairro e, se você informou, o CEP de casa de quem está sem conta, por até um ano. “Esquecer onde moro” e sair da conta apagam.",
            "publike_perto: quando você toca em “Perto de mim” e o navegador deixa, guarda a sua posição aproximada (cerca de 100 metros, nunca a exata) por 24 horas, para as próximas visitas já contarem dali. Fica só no seu aparelho e não vai para o banco do Publike. Tocar de novo em “Perto de mim” ou escolher contar de casa apaga.",
            "publike_intencao: lembra o que você quer fazer no Publike (procurar trabalho, contratar, oferecer serviço). Sem conta, some quando você fecha o navegador; com conta, dura até um ano.",
            "publike_pediu_link: marca, por uma hora, que este navegador pediu um link de entrar por e-mail. Com ela, o link entra sozinho aqui; em outro aparelho, a página pergunta antes.",
            "publike_impulso: quando você chega pelo anúncio de uma vaga impulsionada, guarda o código desse anúncio e um número sorteado do seu navegador por até 7 dias. Serve para contar, sem repetir, quantas pessoas o anúncio trouxe, até onde foram no caminho de curtir (tocar em Curtir, entrar, responder) e quantas curtiram a vaga, no relatório de quem contratou e da equipe do Publike. Não guarda seu nome e não vai para o Google.",
            "publike_origem: quando você chega por um anúncio do Publike (no Google ou no Instagram, por exemplo), guarda só o nome da campanha, como google:servicos, por até 7 dias. Se você criar a conta nesse tempo, anotamos de qual campanha veio, para saber se o anúncio funciona. Não vai para o Google nem para ninguém.",
            "publike_chegada e publike_entrada: quando você chega sem conta, guardam por até 7 dias só de onde veio, pelo site que mandou você (por exemplo, busca:google, ia:gemini, rede:instagram ou direto, quando o navegador não diz), e a primeira página que abriu (como /vagas/goiania/frentista; nos links com código, só o começo do endereço). Se você criar a conta nesse tempo, anotamos os dois junto da conta, para saber quais páginas e quais canais trazem gente ao Publike. A equipe vê só os números somados. Não vai para o Google nem para ninguém, e some depois que você entra.",
            "No próprio navegador, fora dos cookies: que você já viu o aviso de cookies e o que escolheu nele, se prefere a lista ou o mapa, se dispensou o convite para instalar o app e, até fechar a aba, a conversa do assistente, a sua última busca, se deixou para depois a pergunta de onde mora e se fechou o aviso de versão nova do site.",
            "Na tela de entrar: a verificação contra robôs da Cloudflare e o botão do Google (se você usar) podem gravar cookies desses serviços.",
            "publike_conversao: dura no máximo 10 minutos e guarda só o nome de um momento, como cadastro, currículo salvo, candidatura ou vaga publicada. Com o aceite, o navegador conta esse momento ao Google Ads; sem o aceite, só apaga.",
            "publike_meta: guarda por até um ano o que você escolheu sobre a Meta (sim ou não), para o servidor do Publike saber se pode avisar a Meta. Sem a escolha, nada vai.",
          ]}
        />
      </Secao>

      <Secao id="propaganda" titulo="Os de propaganda (só com o seu aceite)">
        <p>
          Servem para saber se os anúncios do Publike no Google, no Instagram e no Facebook trazem gente ao site. O
          “Aceitar” do aviso de cookies liga os dois; aqui você liga ou desliga cada um.
        </p>
        <h3 id="google" className="scroll-mt-24 text-h3">
          Google Ads
        </h3>
        <p>
          Com o aceite, o site carrega o código do Google Ads. O Google grava cookies dele para saber se quem clicou num
          anúncio do Publike chegou a criar a conta, salvar o currículo, se candidatar ou publicar uma vaga. O Google
          recebe só o momento e a página, nunca o seu nome, telefone, e-mail ou currículo. Sem o aceite, o código do
          Google não carrega.
        </p>
        <ConsentimentoPropaganda quem="google" />
        <h3 id="meta" className="scroll-mt-24 text-h3">
          Meta (Instagram e Facebook)
        </h3>
        <p>
          O código da Meta não carrega no site: é o servidor do Publike que avisa a Meta, e só nestes momentos: quando
          alguém abre as páginas para empresas (Para empresas, Anunciar vaga, Publicar e Talentos), quando quem contrata
          cria a conta ou publica uma vaga e quando alguém se candidata a uma vaga. Vai junto só o nome do momento, o
          começo do endereço da página (sem o que vem depois do “?”), o endereço de internet (IP), o modelo do navegador
          e dois cookies do Publike, guardados por até 90 dias:
        </p>
        <Lista
          itens={[
            "_fbp: um número sorteado deste navegador, para a Meta saber que dois momentos vieram do mesmo lugar.",
            "_fbc: o código do clique, quando você chega por um anúncio do Publike no Instagram ou no Facebook, para a Meta saber qual anúncio trouxe você.",
          ]}
        />
        <p>
          Nunca vai o seu nome, telefone, e-mail ou currículo. Sem o aceite, nada vai para a Meta, e desligar apaga os
          dois cookies.
        </p>
        <ConsentimentoPropaganda quem="meta" />
      </Secao>

      <Secao id="apagar" titulo="Apagar os cookies">
        <p>
          Dá para apagar os cookies nas configurações do navegador. Aí você sai da conta e o site esquece suas escolhas.
        </p>
      </Secao>
    </PaginaDoDocumento>
  );
}
