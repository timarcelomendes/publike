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
  // logística 1: Faltam 2 caixas (o motorista quer sair)
  "524d4c32-38b6-47c0-b30d-856d21e6079e":
    "Uma boa resposta: mantém a calma e explica ao motorista, com educação, que a carga não pode sair diferente da nota sem autorização; liga na hora para o líder e para o faturamento; as saídas certas são segurar a carga até decidirem ou sair só com a autorização e o documento acertado (o faturamento corrige a nota ou emite outra para o que vai); registra tudo (contagem, fotos do palete, horário, quem autorizou); avisa o vendedor ou o cliente da falta; não assina a conferência como se estivesse completa; e depois procura onde as caixas foram parar.",
  // produção 1: Máquina com barulho (o líder quer ligar de novo)
  "03ddc303-bf44-4577-91fa-a8f76f25ff0e":
    "Uma boa resposta: explica ao líder, com respeito, o risco de ligar uma máquina com barulho anormal e peça com defeito (quebra, acidente e mais refugo); não liga sem a liberação da manutenção; propõe alternativas (outra máquina ou outra linha, inspecionar as peças já feitas, adiantar preparação e limpeza, avisar o planejamento da meta); se for mandado mesmo assim e houver risco grave para a vida ou a saúde, pode interromper a atividade e avisar o superior, como prevê a NR 1; avisa a segurança do trabalho ou a CIPA, se houver; e registra o que aconteceu.",
  // finanças 1: Boleto diferente (um colega já pagou)
  "71e4ebff-bd2b-4fc3-9c2f-10124deae74f":
    "Uma boa resposta: avisa o responsável na hora; liga logo para o banco para contestar e tentar bloquear o valor (quanto antes, mais chance); junta o comprovante, o boleto e o e-mail; faz o boletim de ocorrência (dá para fazer pela internet); avisa o fornecedor, porque o e-mail dele pode ter sido invadido, e quem cuida do e-mail da empresa; não expõe nem culpa o colega; e propõe a regra para todos: conferir o beneficiário no banco e confirmar por telefone antes de pagar boleto que mudou.",
  // administrativo 1: O contrato sumiu (estava solto na mesa de um colega)
  "972f0f37-55e9-4aba-9ea4-f813a8ef8115":
    "Uma boa resposta: entrega o contrato à gerente no prazo; guarda os outros documentos em lugar seguro, porque têm dados pessoais de clientes e não podem ficar expostos (LGPD); conta à gerente o que encontrou, com tato, sem acusar o colega; não fotografa nem manda os documentos por WhatsApp; sugere uma regra simples (pasta ou arquivo com chave, registro de quem retira, digitalização); e conversa com o colega com respeito quando ele voltar.",
};

/** A referência da carta extra da situação (null: sem carta extra; a nota segue a referência da situação). */
export function referenciaDaCartaExtra(situacaoId: string): string | null {
  return REFERENCIAS[situacaoId] ?? null;
}
