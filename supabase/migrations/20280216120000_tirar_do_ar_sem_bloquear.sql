-- "Tirar do ar" na vaga vista (28/12/2026, Marcelo: "pode simplesmente ser por já preencheu e ai a pessoa fica
-- bloqueada"): tirar a vaga punha sempre o WhatsApp dela em "não publicar". Agora só quando quem pede escolhe não
-- aparecer mais no Publike (p_bloquear). A vaga continua saindo na hora. Pode rodar de novo.

drop function if exists public.tirar_vaga_vista(uuid, text);
create or replace function public.tirar_vaga_vista(
  p_anuncio uuid, p_motivo text default null, p_bloquear boolean default false)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  a public.anuncios;
  v_motivo text := left(nullif(btrim(coalesce(p_motivo, '')), ''), 300);
begin
  select * into a from public.anuncios x where x.id = p_anuncio for update;
  if a.id is null or a.fonte_link is null then
    return false;
  end if;
  -- muitos pedidos numa hora: espera (pedido de verdade é raro)
  if (select count(*) from privado.vagas_vistas_pedidos p
       where p.tipo = 'tirar' and p.criado_em > now() - interval '1 hour') >= 30 then
    return false;
  end if;
  if a.status in ('ativo', 'pausado', 'em_analise') then
    update public.anuncios set status = 'encerrado' where id = a.id;
  end if;
  -- só para quem não quer mais aparecer. Sem WhatsApp (a vaga com o link do site), não há número para guardar
  if coalesce(p_bloquear, false) and a.link_candidatura ~ '^https://wa\.me/' then
    insert into privado.nao_publicar (whatsapp, motivo)
    values (privado.chave_do_numero(a.link_candidatura), v_motivo)
    on conflict do nothing;
  end if;
  insert into privado.vagas_vistas_pedidos (anuncio_id, tipo, motivo) values (a.id, 'tirar', v_motivo);
  return true;
end
$$;
revoke execute on function public.tirar_vaga_vista(uuid, text, boolean) from public;
grant execute on function public.tirar_vaga_vista(uuid, text, boolean) to anon, authenticated, service_role;

-- o número que entrou hoje sem ninguém pedir para não aparecer (o motivo foi só ".")
delete from privado.nao_publicar where id = 3 and motivo = '.';

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280216120000_tirar_do_ar_sem_bloquear');
