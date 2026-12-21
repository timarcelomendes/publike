-- A vaga de Estoquista da Nepneuro Livraria, a última no ar do @empregoanapolis, que foi bloqueada
-- (20280208130000): sai do ar, como o "Tirar do ar" do admin (Marcelo, 21/12/2026: "pode tirar"). Pode rodar de novo.

update public.anuncios
   set status = 'encerrado'
 where id = '6c66809f-7aae-4e98-bc0b-397751a4cf94'
   and fonte_handle = 'empregoanapolis'
   and status in ('ativo', 'pausado', 'em_analise');

select privado.migracao_aplicada('20280208140000_tirar_estoquista_empregoanapolis');
