-- 21/12/2026: quem tirou a vaga do @empregoanapolis foi a consultoria de RH que anunciava nela (Mina Consultoria), e
-- não a página. Desfaz o bloqueio da página (20280208130000) e põe de volta a vaga de Estoquista da Nepneuro Livraria
-- (20280208140000), que não tem relação com a consultoria. E a lista "não publicar" passa a guardar também o nome da
-- empresa: a vaga vista com esse nome em quem contrata é recusada, mesmo com outro WhatsApp. Pode rodar de novo.

update privado.fontes_de_vagas set ativa = true where handle = 'empregoanapolis';

update public.anuncios
   set status = 'ativo'
 where id = '6c66809f-7aae-4e98-bc0b-397751a4cf94'
   and status = 'encerrado'
   and expira_em > now();

alter table privado.nao_publicar add column if not exists empresa text;
alter table privado.nao_publicar drop constraint if exists nao_publicar_check;
alter table privado.nao_publicar
  add constraint nao_publicar_check check (whatsapp is not null or handle is not null or empresa is not null);
alter table privado.nao_publicar drop constraint if exists nao_publicar_empresa_check;
alter table privado.nao_publicar
  add constraint nao_publicar_empresa_check check (empresa is null or char_length(empresa) between 3 and 120);
-- uma linha por WhatsApp, página ou empresa (antes, duas empresas batiam no mesmo par vazio)
drop index if exists privado.nao_publicar_um_so;
create unique index nao_publicar_um_so on privado.nao_publicar
  (coalesce(whatsapp, ''), coalesce(handle, ''), coalesce(lower(empresa), ''));

-- a Mina Consultoria, pelo nome
insert into privado.nao_publicar (empresa, motivo)
select 'Mina Consultoria', 'Pediu para tirar a vaga do ar (21/12/2026)'
 where not exists (select 1 from privado.nao_publicar where lower(empresa) = 'mina consultoria');

-- o gatilho da vaga vista: recusa a empresa da lista, pelo nome em quem contrata (contém, sem maiúsculas)
do $$
declare
  f text;
  velho text := E'  -- 7 dias no ar; para mais, a equipe confere o post e renova';
  novo text := E'  if new.contratante is not null and (tg_op = ''INSERT'' or new.contratante is distinct from old.contratante)\n'
    || E'     and exists (select 1 from privado.nao_publicar n\n'
    || E'                  where n.empresa is not null\n'
    || E'                    and strpos(lower(new.contratante), lower(n.empresa)) > 0) then\n'
    || E'    raise exception ''Essa empresa pediu para não aparecer no Publike (Admin › Vagas vistas › Não aparecer).''\n'
    || E'      using errcode = ''P0001'', hint = ''contratante'';\n'
    || E'  end if;\n'
    || E'  -- 7 dias no ar; para mais, a equipe confere o post e renova';
  n integer;
begin
  f := pg_get_functiondef('privado.vaga_vista()'::regprocedure);
  if strpos(f, 'n.empresa is not null') > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'privado.vaga_vista mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

-- o gatilho passa a rodar também quando muda quem contrata
drop trigger if exists anuncios_vista on public.anuncios;
create trigger anuncios_vista
  before insert or update of fonte_link, fonte_handle, autor_id, link_candidatura, prazo_dias, contratante
  on public.anuncios
  for each row execute function privado.vaga_vista();

-- o admin: a lista com o nome da empresa
do $$
declare
  f text;
  velho text := E'''handle'', n.handle, ''motivo'', n.motivo,';
  novo text := E'''handle'', n.handle, ''empresa'', n.empresa, ''motivo'', n.motivo,';
  n integer;
begin
  f := pg_get_functiondef('public.admin_vagas_vistas()'::regprocedure);
  if strpos(f, novo) > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'admin_vagas_vistas mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

-- o admin: bloquear uma empresa pelo nome
create or replace function public.admin_vagas_vistas_bloquear_empresa(p_empresa text, p_motivo text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_empresa text := btrim(regexp_replace(coalesce(p_empresa, ''), '\s+', ' ', 'g'));
begin
  if char_length(v_empresa) < 3 or char_length(v_empresa) > 120 then
    raise exception 'Escreva o nome da empresa (de 3 a 120 letras).' using errcode = 'P0001', hint = 'empresa';
  end if;
  if exists (select 1 from privado.nao_publicar where lower(empresa) = lower(v_empresa)) then
    return false;
  end if;
  insert into privado.nao_publicar (empresa, motivo)
  values (v_empresa, nullif(left(btrim(coalesce(p_motivo, '')), 300), ''));
  return true;
end;
$$;
revoke execute on function public.admin_vagas_vistas_bloquear_empresa(text, text) from public, anon, authenticated;
grant execute on function public.admin_vagas_vistas_bloquear_empresa(text, text) to service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280208150000_nao_publicar_empresa');
