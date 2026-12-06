-- O nome do jogo: "Resolve aí" virou "Desafio Publike" (06/12/2026; Marcelo escolheu o tom "sério, de prova": "Resolve aí"
-- tinha nomes parecidos, como ResolvaAí e ResolveAI, e sem o acento lia como "IA"). Aqui, só o texto dos dois avisos
-- (o da segunda e o do domingo), dentro de public.servidor_desafio_avisos. Depende da 20271214120000.

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('public.servidor_desafio_avisos(text, integer)'::regprocedure);
  if strpos(f, 'Resolve aí') = 0 then
    return;
  end if;
  antes := f;
  f := replace(f, 'Saiu o Resolve aí da semana: uma situação de trabalho para você responder em 1 minuto. A nota sai na hora.',
               'Saiu o Desafio Publike da semana: uma situação de trabalho para você responder em 1 minuto. A nota sai na hora.');
  f := replace(f, 'Saiu o resultado do Resolve aí. Veja a sua posição e o que faltou para a dourada.',
               'Saiu o resultado do Desafio Publike. Veja a sua posição e o que faltou para a dourada.');
  if f = antes or strpos(f, 'Resolve aí') > 0 then
    raise exception 'public.servidor_desafio_avisos mudou: os textos dos avisos não estão como antes';
  end if;
  execute f;
end
$$;

select privado.migracao_aplicada('20271217120000_desafio_publike_nome');
