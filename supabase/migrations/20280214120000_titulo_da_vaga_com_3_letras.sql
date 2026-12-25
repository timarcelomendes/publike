-- O cargo de 4 letras (25/12/2026, Marcelo, com "Babá" recusada: "Esse limite nao pode existir, talvez 3 caracteres"):
-- o título da vaga passa de 5 para 3 letras. O serviço continua com 2. No código: TITULO_DA_VAGA_MINIMO
-- (src/lib/constantes.ts). Pode rodar de novo.

alter table public.anuncios drop constraint if exists anuncios_titulo_check;
alter table public.anuncios
  add constraint anuncios_titulo_check
    check (char_length(titulo) between 2 and 90 and (tipo <> 'vaga' or char_length(titulo) >= 3));

select privado.migracao_aplicada('20280214120000_titulo_da_vaga_com_3_letras');
