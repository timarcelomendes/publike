import "server-only";

/**
 * O que uma boa resposta à carta extra tem (a referência da IA para a nota), pelo id da situação. A pergunta fica em
 * src/lib/desafio-cartas.ts (EXTRAS); esta parte não vai para o navegador, para ninguém ler o gabarito antes de
 * responder. Só cite lei com a fonte certa.
 */
const REFERENCIAS: Record<string, string> = {
  // atendimento 1: Troco errado (a conferência mostrou que não faltou nada)
  "d915a2cc-5847-4c2e-9966-32b307f6326c":
    "Uma boa resposta: mantém a calma e a educação, sem discutir, sem ironia e sem responder à ameaça das redes; explica com respeito o que a conferência mostrou (o fechamento do caixa e, se tiver, a câmera), sem dizer que o cliente está mentindo; não devolve o dinheiro por conta própria só pela pressão (se a empresa quiser devolver para encerrar, quem decide é o fiscal ou o gerente); pede ao fiscal ou ao gerente para continuar a conversa com o cliente num canto, longe da fila; oferece anotar o nome e o telefone para rever a câmera e dar retorno; e volta a atender a fila (ou pede outro caixa), sem deixar os outros clientes esperando.",
  // cozinha 1: Frango estranho (o fornecedor diz que pode usar)
  "07468d34-dc4a-4daa-a364-9fb270930f1c":
    "Uma boa resposta: não usa o frango, porque a palavra do fornecedor não muda o que dá para ver e cheirar (cheiro estranho e textura pegajosa são sinais de estragado; na dúvida, não serve); mantém o frango separado e identificado (“não usar”), longe dos outros alimentos e refrigerado até a devolução, como manda a regra da Anvisa para restaurantes (RDC 216/2004: o que é reprovado no recebimento volta para o fornecedor ou fica identificado e separado); tira foto e guarda a nota, o lote e o horário do recebimento; diz ao fornecedor, com educação, que vai devolver e pede a troca ou o crédito por escrito (por mensagem); continua tentando falar com o dono, ou com quem ele deixou responsável, e conta o que fez; e segue o almoço com o que é seguro, avisando o salão da troca.",
  // dp 1: Pediu demissão (não vai cumprir o aviso)
  "5be0423c-164e-4640-a2a2-65fa899b7ded":
    "Uma boa resposta: explica com clareza que, se ela não cumprir o aviso e a empresa não dispensar, a empresa pode descontar os dias do aviso que faltarem (art. 487, § 2º, da CLT); orienta que ela pode pedir a dispensa do aviso por escrito, de preferência com o comprovante do novo emprego; confere a convenção coletiva da categoria, porque muitas dispensam o aviso quando o empregado comprova o novo emprego; leva o pedido a quem decide na empresa e dá a resposta a ela, também por escrito; se a empresa dispensar, não há desconto; registra o último dia de trabalho e lembra que o acerto sai em até 10 dias depois do fim do contrato (art. 477, § 6º, da CLT); e trata a saída com respeito, sem pressão.",
  // vendas 1: Só olhando (no site está mais barato)
  "cbbd5a33-6b44-440e-a2e6-0371d8bf721c":
    "Uma boa resposta: não fala mal do site e não discute; mostra que ficou feliz por ele ter gostado do tênis; confere o preço e a regra da loja (muitas lojas cobrem o preço do próprio site ou vendem pelo app ali mesmo) e, se precisar, chama o gerente para ver o que dá para fazer; mostra o que a loja dá e o site não: provar o número certo agora, levar hoje sem frete e sem esperar, trocar fácil na loja; oferece o que pode dentro da regra (parcelamento, desconto à vista, cupom, programa de pontos), sem prometer o que não pode; e, se mesmo assim ele preferir o site, atende bem até o fim e deixa a porta aberta para a próxima.",
  // saúde 1: Agulha no chão (o coletor está cheio)
  "9a0b00bb-74a4-407d-9c5d-3b45ec30b07b":
    "Uma boa resposta: não força a agulha no coletor cheio e não empurra o que já está dentro (é assim que as pessoas se furam), porque o coletor é trocado quando chega à linha de enchimento e não se esvazia nem se reaproveita; não reencapa a agulha (a NR 32 proíbe) e não deixa a agulha solta na bancada, no chão ou no bolso; leva a agulha presa na pinça, numa bandeja ou cuba, até o coletor mais perto que tenha espaço, avisando quem estiver no caminho; fecha e lacra o coletor cheio pela tampa dele; pede um coletor novo na hora (à enfermeira responsável ou ao almoxarifado) e avisa a equipe para não usar o cheio; e registra, para não faltar de novo.",
  // tecnologia 1: Sistema fora do ar (todas as lojas pararam)
  "acd69410-2a21-48ea-87e8-ada9df136649":
    "Uma boa resposta: abre um chamado único do problema (incidente), juntando o das lojas, e confirma que a equipe responsável e o seu líder já sabem; manda um aviso único para todas as lojas pelo canal combinado (grupo, e-mail ou mensagem), dizendo o que se sabe, o que fazer enquanto isso e quando vem a próxima notícia; orienta o plano de contingência da empresa, se houver (o modo de contingência do sistema, a maquininha de cartão separada, anotar as vendas para lançar depois), sem inventar procedimento; dá notícia em horários combinados (por exemplo, a cada 15 ou 30 minutos), mesmo sem novidade; não promete prazo que não sabe; e, quando voltar, confere com as lojas se tudo funciona e registra o que aconteceu.",
};

/** A referência da carta extra da situação (null: sem carta extra; a nota segue a referência da situação). */
export function referenciaDaCartaExtra(situacaoId: string): string | null {
  return REFERENCIAS[situacaoId] ?? null;
}
