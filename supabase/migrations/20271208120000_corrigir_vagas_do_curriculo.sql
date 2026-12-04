-- A correção das vagas do currículo salvo (04/12/2026; Marcelo: "Quero que as pessoas que receberam mensagens
-- equivocadas sejam respondidas, que o próprio chat reconheça o erro e envie a informação correta"). Até 04/12, a
-- mensagem depois do currículo salvo ("Olha as vagas que mais combinam com você agora") vinha só da conta do match e
-- mandou vagas de outra área. Admin › WhatsApp lista as conversas que receberam essa mensagem, ainda na janela das 24
-- horas e sem a correção; a mensagem de cada uma é montada no servidor (correcaoDasVagasDoCurriculo). Pode rodar de
-- novo.

create or replace function public.admin_whatsapp_vagas_do_curriculo_para_corrigir()
returns table (chave text, nome text, final text, em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  return query
  select c.chave, c.nome, right(c.numero, 4), m.em
    from (select x.chave, max(x.criado_em) as em
            from privado.whatsapp_conversa_mensagens x
           where x.de = 'robo' and x.texto like '%Olha as vagas que mais combinam com você agora%'
           group by x.chave) m
    join privado.whatsapp_conversas c on c.chave = m.chave
   where c.ultima_da_pessoa_em > now() - interval '23 hours'
     and not exists (select 1 from privado.whatsapp_conversa_mensagens y
                      where y.chave = m.chave and y.de <> 'pessoa' and y.criado_em > m.em
                        and y.texto like '%Uma correção sobre as vagas%')
   order by c.ultima_da_pessoa_em asc;
end
$$;
revoke execute on function public.admin_whatsapp_vagas_do_curriculo_para_corrigir() from public, anon;
grant execute on function public.admin_whatsapp_vagas_do_curriculo_para_corrigir() to authenticated;

select privado.migracao_aplicada('20271208120000_corrigir_vagas_do_curriculo');
