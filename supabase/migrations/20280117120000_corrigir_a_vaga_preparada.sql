-- A correção da vaga preparada (15/12/2026; Marcelo, com a Maria Eduarda do IMD Laboratório e a Kesley, de 09/12: a
-- vaga lida da foto saiu com o horário errado, a pessoa escreveu a correção, e o robô respondeu "Não achei uma vaga
-- nessa mensagem"). O que a pessoa escreve depois da vaga preparada é lido de novo junto com a vaga como ficou (com o
-- lugar e o tipo de contratação que ela já respondeu) e as fotos ou os PDFs que a leitura leu; a vaga corrigida fica no
-- lugar da outra (servidor_whatsapp_vagas_substituidas). Pode rodar de novo.

-- As vagas do último anúncio da conversa ainda sem publicar (das últimas 48 horas, como a resposta escrita do tipo de
-- contratação) e as fotos e os PDFs da leitura delas, que ficam marcados como lidos na mesma hora em que a leitura
-- entra (servidor_whatsapp_leitura). `null`: nenhuma vaga esperando, ou o anúncio já foi ao ar em parte (o resto se
-- acerta no site).
create or replace function public.servidor_whatsapp_vagas_para_corrigir(p_chave text, p_conversa text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_lote uuid;
  v_leitura bigint;
begin
  perform privado.exigir_servidor(p_chave);
  select x.lote, x.leitura_id into v_lote, v_leitura
    from privado.whatsapp_vagas x
   where x.conversa = p_conversa and x.publicada_em is null and x.criado_em > now() - interval '48 hours'
   order by x.criado_em desc, x.ordem
   limit 1;
  if v_lote is null
     or exists (select 1 from privado.whatsapp_vagas x where x.lote = v_lote and x.publicada_em is not null) then
    return null;
  end if;
  return jsonb_build_object(
    'lote', v_lote,
    'empresa', (select x.empresa from privado.whatsapp_vagas x where x.lote = v_lote order by x.ordem limit 1),
    'vagas', (select coalesce(jsonb_agg(jsonb_build_object('token', x.token, 'rascunho', x.rascunho)
                                        order by x.ordem, x.criado_em), '[]'::jsonb)
                from privado.whatsapp_vagas x
               where x.lote = v_lote and x.conversa = p_conversa),
    'midias', (select coalesce(jsonb_agg(jsonb_build_object('wamid', m.wamid, 'tipo', m.tipo, 'midia', m.midia_id,
                                                            'mime', m.mime, 'legenda', m.legenda)
                                         order by m.criado_em, m.n), '[]'::jsonb)
                 from privado.whatsapp_leituras l
                 join privado.whatsapp_midias m on m.conversa = l.conversa and m.lida_em = l.criado_em
                where l.id = v_leitura and l.conversa = p_conversa));
end
$$;
revoke execute on function public.servidor_whatsapp_vagas_para_corrigir(text, text) from public;
grant execute on function public.servidor_whatsapp_vagas_para_corrigir(text, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280117120000_corrigir_a_vaga_preparada');
