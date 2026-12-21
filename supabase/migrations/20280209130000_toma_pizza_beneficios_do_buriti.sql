-- 21/12/2026: a vaga do Buriti Shopping da Toma Pizza (20280209120000) saiu da foto, sem os benefícios. Marcelo: "a
-- vaga possui os mesmos benefícios da outra". Fica com os da vaga do Passeio das Águas (vale-transporte, refeição no
-- local e o pedido de currículo); a do Passeio ganha a escala 5x2 nos campos do horário. Pode rodar de novo.

update public.anuncios b
   set beneficios_lista = p.beneficios_lista,
       pede_curriculo = p.pede_curriculo,
       descricao = b.descricao || E'\n\nEscala 5x2, 8 horas por dia. Oferece alimentação e vale-transporte.'
  from public.anuncios p
 where b.id = '2345b63e-748b-41ad-8299-20d70f7faa4c'
   and p.id = '6b681cbd-bb5a-4e78-85ce-9846eb76b384'
   and b.beneficios_lista is distinct from p.beneficios_lista;

update public.anuncios p
   set horario_detalhe = b.horario_detalhe
  from public.anuncios b
 where p.id = '6b681cbd-bb5a-4e78-85ce-9846eb76b384'
   and b.id = '2345b63e-748b-41ad-8299-20d70f7faa4c'
   and p.horario_detalhe is null;

select privado.migracao_aplicada('20280209130000_toma_pizza_beneficios_do_buriti');
