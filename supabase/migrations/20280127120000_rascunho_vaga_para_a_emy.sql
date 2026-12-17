-- A resposta pronta para a Emy (17/12/2026): pediu "Outras" e ouviu "não achei vaga no ar" com a vaga de atendente de
-- caixa no ar (o defeito corrigido no commit 7b18034f). Fica na conversa, em Admin › WhatsApp, para a equipe conferir
-- e enviar. Nada sai sozinho.

insert into privado.whatsapp_rascunhos (chave, texto)
select c.chave, v.texto
  from (values
  ('47bddb9336', 'Oi, Emy! Entrou hoje de manhã uma vaga de atendente: Atendente de caixa no Shopping Passeio das Águas, R$ 2.305,80 por mês, com carteira assinada, na escala 12x36, das 10h às 22h20. Fica um pouco longe do Itaipu, no Passeio das Águas. Se quiser, é só abrir e tocar em Curtir: https://publike.org/i/1488f489')
  ) as v (prefixo, texto)
  join privado.whatsapp_conversas c on left(md5(c.chave), 10) = v.prefixo
on conflict (chave) do nothing;

select privado.migracao_aplicada('20280127120000_rascunho_vaga_para_a_emy');
