-- O último acesso de quem entra só pelo WhatsApp (01/12/2026; Marcelo, no "login feito pelo WhatsApp" do Admin: "tem
-- como colocar o horário de último acesso aqui também?"). Pode rodar de novo.
--
-- public.admin_login_pelo_whatsapp passa a dizer também quando a conta usou o Publike pela última vez: o login (pelo
-- link do WhatsApp) ou a última mensagem da pessoa no WhatsApp do Publike, o que for mais recente.

drop function if exists public.admin_login_pelo_whatsapp(uuid[]);

create function public.admin_login_pelo_whatsapp(p_ids uuid[])
returns table (id uuid, ultimo_acesso timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike vê isso.' using errcode = '42501';
  end if;
  return query
  select u.id,
         nullif(greatest(coalesce(u.last_sign_in_at, '-infinity'::timestamptz),
                         coalesce((select max(c.ultima_da_pessoa_em) from privado.whatsapp_conversas c
                                    where right(regexp_replace(c.numero, '\D', '', 'g'), 8)
                                          = right(regexp_replace(u.phone, '\D', '', 'g'), 8)),
                                  '-infinity'::timestamptz)),
                '-infinity'::timestamptz)
    from auth.users u
   where u.id = any ((coalesce(p_ids, '{}'))[1:1000])
     and coalesce(u.phone, '') <> '' and coalesce(u.email, '') = '';
end
$$;

revoke execute on function public.admin_login_pelo_whatsapp(uuid[]) from public, anon;
grant execute on function public.admin_login_pelo_whatsapp(uuid[]) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271114120000_ultimo_acesso_pelo_whatsapp');
