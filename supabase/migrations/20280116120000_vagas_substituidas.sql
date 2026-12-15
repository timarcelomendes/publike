-- As vagas preparadas que ficaram para trás (15/12/2026; Marcelo, com a Maria Eduarda do IMD Laboratório: o robô cortou
-- as três jornadas da vaga, e a equipe montou as vagas certas na conversa). Quando as vagas da conversa são montadas
-- de novo (Admin › WhatsApp › Conversas › Preparar vaga, ou o robô lendo de novo com o que a pessoa corrigiu), as que
-- ainda não foram publicadas das leituras de antes saem: o lembrete da vaga que não foi ao ar e a pergunta do lugar
-- não voltam à vaga errada (as duas escolhem a vaga sem publicar da conversa, e a do lugar prefere a sem bairro).
-- A leitura de antes fica, para os números do Admin › Publicar pelo WhatsApp. Pode rodar de novo.

create or replace function public.servidor_whatsapp_vagas_substituidas(p_chave text, p_conversa text, p_lote uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_n integer := 0;
begin
  perform privado.exigir_servidor(p_chave);
  -- só com o lote novo guardado nesta conversa: sem ele, nada sai
  if not exists (select 1 from privado.whatsapp_vagas n where n.lote = p_lote and n.conversa = p_conversa) then
    return 0;
  end if;
  delete from privado.whatsapp_vagas x
   where x.conversa = p_conversa and x.lote <> p_lote and x.publicada_em is null;
  get diagnostics v_n = row_count;
  return v_n;
end
$$;
revoke execute on function public.servidor_whatsapp_vagas_substituidas(text, text, uuid) from public;
grant execute on function public.servidor_whatsapp_vagas_substituidas(text, text, uuid)
  to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280116120000_vagas_substituidas');
