-- As vagas vistas no Instagram (18/12/2026; claude/plano-vagas-vistas-no-instagram.md). Marcelo: "as empresas entram no
-- Instagram, publicam as vagas, colocam o WhatsApp público para qualquer pessoa [...] a gente só estaria canalizando
-- mais pessoas para o WhatsApp que eles deixaram público", e depois "vou pela recomendação". A equipe colhe à mão a
-- vaga de uma página conhecida (a lista das fontes) e publica pela conta oficial do Publike:
--   * a vaga vista é uma vaga com a candidatura no site da empresa (20270513120000) em que o link é o WhatsApp do post
--     (https://wa.me/55...): sem Curtir, sem currículo, sem contato direto, e cada toque conta (privado.idas_ao_site);
--   * ela mostra de onde veio (anuncios.fonte_handle, o @ da página, e anuncios.fonte_link, o post) e a empresa no
--     campo de quem contrata, sem conta em nome de ninguém;
--   * fica 7 dias no ar (a equipe renova) e fora do aviso de vaga nova pelo WhatsApp, da conferência diária do link,
--     do aviso ao Google e do selo de conta conferida na busca;
--   * "Esta vaga é sua?": qualquer pessoa tira do ar na hora (o número entra em privado.nao_publicar), e a empresa
--     assume pelo WhatsApp do Publike, com a mensagem do mesmo número que está na vaga: o link de entrar abre
--     public.assumir_vaga_vista, que passa a vaga para a conta dela.
-- Pode rodar de novo.

-- 1. a vaga vista -----------------------------------------------------------------------------------------------------

alter table public.anuncios
  add column if not exists fonte_handle text,
  add column if not exists fonte_link text;
comment on column public.anuncios.fonte_handle is
  'Vaga vista no Instagram (20280130120000): o @ da página em que a equipe viu a vaga, sem o @.';
comment on column public.anuncios.fonte_link is
  'Vaga vista no Instagram (20280130120000): o link do post. Com ele, a candidatura é o WhatsApp do post.';

do $$
begin
  alter table public.anuncios add constraint anuncios_vista_check
    check ((fonte_link is null and fonte_handle is null)
           or (tipo = 'vaga' and candidatura = 'site'
               and link_candidatura ~ '^https://wa\.me/55[1-9][0-9]{9,10}$'
               and fonte_link ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9_./?=&%-]+$'
               and char_length(fonte_link) <= 300
               and fonte_handle ~ '^[a-z0-9_.]{1,30}$'));
exception when duplicate_object then null;
end
$$;

-- a conta oficial do Publike, que publica as vagas vistas (no ar, o perfil "Publike")
create table if not exists privado.config_vagas_vistas (
  id boolean primary key default true check (id),
  conta_id uuid references public.perfis (id) on delete set null
);
alter table privado.config_vagas_vistas enable row level security;
revoke all on privado.config_vagas_vistas from public, anon, authenticated;
insert into privado.config_vagas_vistas (id, conta_id)
select true, p.id from public.perfis p where p.id = 'd865e95e-5ca6-4b90-8a4a-62f5ef75b164'
on conflict (id) do nothing;

-- as páginas de onde a equipe colhe (Marcelo: "5 ou 6 páginas locais, conhecidas e engajadas")
create table if not exists privado.fontes_de_vagas (
  handle text primary key check (handle ~ '^[a-z0-9_.]{1,30}$'),
  cidade text not null default 'Goiânia' check (char_length(cidade) between 2 and 60),
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table privado.fontes_de_vagas enable row level security;
revoke all on privado.fontes_de_vagas from public, anon, authenticated;

-- quem pediu para não aparecer: o WhatsApp (como privado.chave_do_numero) ou o @ da página
create table if not exists privado.nao_publicar (
  id bigint generated always as identity primary key,
  whatsapp text,
  handle text,
  motivo text check (char_length(motivo) <= 300),
  criado_em timestamptz not null default now(),
  check (whatsapp is not null or handle is not null)
);
create unique index if not exists nao_publicar_um_so
  on privado.nao_publicar (coalesce(whatsapp, ''), coalesce(handle, ''));
alter table privado.nao_publicar enable row level security;
revoke all on privado.nao_publicar from public, anon, authenticated;

-- os pedidos do "Esta vaga é sua?": tirar do ar (no site) e assumir (pelo WhatsApp do Publike)
create table if not exists privado.vagas_vistas_pedidos (
  id bigint generated always as identity primary key,
  anuncio_id uuid not null references public.anuncios (id) on delete cascade,
  tipo text not null check (tipo in ('tirar', 'assumir')),
  -- assumir: o número que mandou a mensagem e se é o mesmo da vaga
  numero text,
  mesmo_numero boolean,
  motivo text check (char_length(motivo) <= 300),
  -- assumir pelo mesmo número: o link que entra e passa a vaga (vale 2 dias, uma vez)
  token text unique,
  criado_em timestamptz not null default now(),
  usado_em timestamptz,
  resolvido_em timestamptz
);
create index if not exists vagas_vistas_pedidos_da_vaga on privado.vagas_vistas_pedidos (anuncio_id, criado_em desc);
alter table privado.vagas_vistas_pedidos enable row level security;
revoke all on privado.vagas_vistas_pedidos from public, anon, authenticated;

-- 2. as regras da vaga vista, ao gravar ------------------------------------------------------------------------------

create or replace function privado.vaga_vista()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.fonte_link is null then
    new.fonte_handle := null;
    return new;
  end if;
  new.fonte_handle := lower(ltrim(btrim(coalesce(new.fonte_handle, '')), '@'));
  new.fonte_link := btrim(new.fonte_link);
  if tg_op = 'INSERT' or new.fonte_link is distinct from old.fonte_link or new.autor_id is distinct from old.autor_id
     or new.link_candidatura is distinct from old.link_candidatura then
    if new.autor_id is distinct from (select c.conta_id from privado.config_vagas_vistas c) then
      raise exception 'A vaga vista sai pela conta oficial do Publike.' using errcode = 'P0001', hint = 'fonte_link';
    end if;
    if not exists (select 1 from privado.fontes_de_vagas f where f.handle = new.fonte_handle and f.ativa) then
      raise exception 'Essa página não está na lista das fontes (Admin › Vagas vistas).'
        using errcode = 'P0001', hint = 'fonte_handle';
    end if;
    if exists (select 1 from privado.nao_publicar n
                where n.whatsapp = privado.chave_do_numero(new.link_candidatura) or n.handle = new.fonte_handle) then
      raise exception 'Essa empresa ou página pediu para não aparecer no Publike.'
        using errcode = 'P0001', hint = 'fonte_whatsapp';
    end if;
  end if;
  -- 7 dias no ar; para mais, a equipe confere o post e renova
  if new.prazo_dias is null or new.prazo_dias > 7 then
    new.prazo_dias := 7;
  end if;
  return new;
end
$$;
revoke execute on function privado.vaga_vista() from public, anon, authenticated;

-- depois de anuncios_candidatura (o 'site') e antes de anuncios_zz_prazo (o prazo vira a data de saída)
drop trigger if exists anuncios_vista on public.anuncios;
create trigger anuncios_vista
  before insert or update of fonte_link, fonte_handle, autor_id, link_candidatura, prazo_dias on public.anuncios
  for each row execute function privado.vaga_vista();

-- 3. o que é público -------------------------------------------------------------------------------------------------

-- de onde veio a vaga vista: o @, o post e o código que a empresa manda para assumir
create or replace function public.fonte_da_vaga(p_anuncio uuid)
returns table (handle text, link text, codigo text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.fonte_handle, a.fonte_link, upper(left(replace(a.id::text, '-', ''), 6))
    from public.anuncios a
   where a.id = p_anuncio and a.fonte_link is not null and a.status <> 'removido'
$$;
revoke execute on function public.fonte_da_vaga(uuid) from public;
grant execute on function public.fonte_da_vaga(uuid) to anon, authenticated, service_role;

-- "Esta vaga é sua? Tirar do ar": na hora, para quem pedir; o número não volta mais
create or replace function public.tirar_vaga_vista(p_anuncio uuid, p_motivo text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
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
  insert into privado.nao_publicar (whatsapp, motivo)
  values (privado.chave_do_numero(a.link_candidatura), v_motivo)
  on conflict do nothing;
  insert into privado.vagas_vistas_pedidos (anuncio_id, tipo, motivo) values (a.id, 'tirar', v_motivo);
  return true;
end
$$;
revoke execute on function public.tirar_vaga_vista(uuid, text) from public;
grant execute on function public.tirar_vaga_vista(uuid, text) to anon, authenticated, service_role;

-- "Quero assumir a vaga X", no WhatsApp do Publike: do mesmo número da vaga sai o link que passa a vaga
create or replace function public.servidor_vaga_vista_pedido(p_chave text, p_numero text, p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.anuncios;
  v_numero text := privado.chave_do_numero(p_numero);
  v_mesmo boolean;
  v_token text;
  v_chamadas integer;
begin
  perform privado.exigir_servidor(p_chave);
  select * into a from public.anuncios x
   where x.fonte_link is not null
     and upper(left(replace(x.id::text, '-', ''), 6)) = upper(btrim(coalesce(p_codigo, '')))
   order by x.criado_em desc
   limit 1;
  if a.id is null then
    return jsonb_build_object('achou', false);
  end if;
  v_mesmo := privado.chave_do_numero(a.link_candidatura) = v_numero;
  select count(*) into v_chamadas from privado.idas_ao_site i where i.anuncio_id = a.id;
  if a.status <> 'ativo' then
    return jsonb_build_object('achou', true, 'no_ar', false, 'titulo', a.titulo, 'chamadas', v_chamadas);
  end if;
  if v_mesmo then
    v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  end if;
  insert into privado.vagas_vistas_pedidos (anuncio_id, tipo, numero, mesmo_numero, token)
  values (a.id, 'assumir', v_numero, v_mesmo, v_token);
  return jsonb_build_object('achou', true, 'no_ar', true, 'titulo', a.titulo, 'mesmo', v_mesmo, 'token', v_token,
                            'chamadas', v_chamadas);
end
$$;
revoke execute on function public.servidor_vaga_vista_pedido(text, text, text) from public;
grant execute on function public.servidor_vaga_vista_pedido(text, text, text) to anon, authenticated, service_role;

-- o link do WhatsApp (já com a conta de quem entrou pelo número): a vaga passa para essa conta, vira uma vaga comum
-- dela, com o contato direto (quem curtir já chama), e sai da lista das vistas. Sem o CPF, o banco pede antes
-- (privado.cpf_ao_mudar_vaga, hint conferir_cpf), e o site leva para a conferência
create or replace function public.assumir_vaga_vista(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quem uuid := (select auth.uid());
  p privado.vagas_vistas_pedidos;
  a public.anuncios;
begin
  if v_quem is null then
    return jsonb_build_object('ok', false, 'erro', 'entrar');
  end if;
  select * into p from privado.vagas_vistas_pedidos x
   where x.token = p_token and x.tipo = 'assumir' and x.mesmo_numero
   for update;
  if p.id is null or p.criado_em < now() - interval '2 days' then
    return jsonb_build_object('ok', false, 'erro', 'vencido');
  end if;
  select * into a from public.anuncios x where x.id = p.anuncio_id for update;
  if p.usado_em is not null then
    if a.autor_id = v_quem then
      return jsonb_build_object('ok', true, 'anuncio', a.id);
    end if;
    return jsonb_build_object('ok', false, 'erro', 'usado');
  end if;
  if a.id is null or a.fonte_link is null or a.status <> 'ativo' then
    return jsonb_build_object('ok', false, 'erro', 'fora');
  end if;
  if not exists (select 1 from public.perfis pf where pf.id = v_quem) then
    return jsonb_build_object('ok', false, 'erro', 'perfil');
  end if;
  perform set_config('publike.assumir_vaga', a.id::text, true);
  update public.anuncios
     set autor_id = v_quem, contratante = null, fonte_link = null, fonte_handle = null,
         candidatura = 'publike', link_candidatura = null, contato_direto = true, prazo_dias = 30
   where id = a.id;
  perform set_config('publike.assumir_vaga', '', true);
  update privado.vagas_vistas_pedidos set usado_em = now(), resolvido_em = now() where id = p.id;
  return jsonb_build_object('ok', true, 'anuncio', a.id);
end
$$;
revoke execute on function public.assumir_vaga_vista(text) from public, anon;
grant execute on function public.assumir_vaga_vista(text) to authenticated, service_role;

-- 4. Admin › Vagas vistas (o admin, com a chave de serviço) ----------------------------------------------------------

create or replace function public.admin_vagas_vistas()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'conta', (select jsonb_build_object('id', p.id, 'nome', p.nome)
                from privado.config_vagas_vistas c join public.perfis p on p.id = c.conta_id),
    'fontes', coalesce((select jsonb_agg(jsonb_build_object(
                          'handle', f.handle, 'cidade', f.cidade, 'ativa', f.ativa,
                          'vagas', (select count(*) from public.anuncios a where a.fonte_handle = f.handle),
                          'chamadas', (select count(*) from privado.idas_ao_site i join public.anuncios a
                                          on a.id = i.anuncio_id where a.fonte_handle = f.handle))
                        order by f.ativa desc, f.handle)
                 from privado.fontes_de_vagas f), '[]'::jsonb),
    'vagas', coalesce((select jsonb_agg(v order by v.criado_em desc) from (
               select a.id, a.titulo, a.contratante, a.fonte_handle as handle, a.fonte_link as link, a.status,
                      a.bairro, a.cidade, a.criado_em, a.expira_em,
                      substr(a.link_candidatura, 15) as whatsapp,
                      (select count(*) from privado.idas_ao_site i where i.anuncio_id = a.id) as chamadas
                 from public.anuncios a
                where a.fonte_link is not null
                order by a.criado_em desc
                limit 200) v), '[]'::jsonb),
    'pedidos', coalesce((select jsonb_agg(x order by x.criado_em desc) from (
                 select p.id, p.anuncio_id, a.titulo, a.contratante, a.autor_id, p.tipo, p.numero, p.mesmo_numero,
                        p.motivo, p.criado_em, p.usado_em, p.resolvido_em
                   from privado.vagas_vistas_pedidos p
                   join public.anuncios a on a.id = p.anuncio_id
                  order by p.criado_em desc
                  limit 100) x), '[]'::jsonb),
    'nao_publicar', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'whatsapp', n.whatsapp,
                                'handle', n.handle, 'motivo', n.motivo, 'criado_em', n.criado_em)
                              order by n.criado_em desc)
                       from privado.nao_publicar n), '[]'::jsonb))
$$;

create or replace function public.admin_vagas_vistas_fonte(p_handle text, p_cidade text, p_ativa boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_handle text := lower(ltrim(btrim(coalesce(p_handle, '')), '@'));
begin
  if v_handle !~ '^[a-z0-9_.]{1,30}$' then
    raise exception 'Escreva o @ da página, como empregosgoiania.' using errcode = 'P0001';
  end if;
  insert into privado.fontes_de_vagas (handle, cidade, ativa)
  values (v_handle, coalesce(nullif(btrim(p_cidade), ''), 'Goiânia'), coalesce(p_ativa, true))
  on conflict (handle) do update
    set cidade = coalesce(nullif(btrim(p_cidade), ''), privado.fontes_de_vagas.cidade),
        ativa = coalesce(p_ativa, privado.fontes_de_vagas.ativa);
end
$$;

-- mais 7 dias no ar (a equipe conferiu que o post continua)
create or replace function public.admin_vagas_vistas_renovar(p_anuncio uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with feito as (
    update public.anuncios
       set status = 'ativo', expira_em = now() + interval '7 days'
     where id = p_anuncio and fonte_link is not null and status in ('ativo', 'expirado')
    returning id
  )
  select exists (select 1 from feito)
$$;

create or replace function public.admin_vagas_vistas_tirar(p_anuncio uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with feito as (
    update public.anuncios set status = 'encerrado'
     where id = p_anuncio and fonte_link is not null and status in ('ativo', 'pausado', 'em_analise')
    returning id
  )
  select exists (select 1 from feito)
$$;

create or replace function public.admin_vagas_vistas_liberar(p_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from privado.nao_publicar where id = p_id
$$;

create or replace function public.admin_vagas_vistas_resolver(p_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update privado.vagas_vistas_pedidos set resolvido_em = coalesce(resolvido_em, now()) where id = p_id
$$;

revoke execute on function public.admin_vagas_vistas(), public.admin_vagas_vistas_fonte(text, text, boolean),
  public.admin_vagas_vistas_renovar(uuid), public.admin_vagas_vistas_tirar(uuid),
  public.admin_vagas_vistas_liberar(bigint), public.admin_vagas_vistas_resolver(bigint)
  from public, anon, authenticated;
grant execute on function public.admin_vagas_vistas(), public.admin_vagas_vistas_fonte(text, text, boolean),
  public.admin_vagas_vistas_renovar(uuid), public.admin_vagas_vistas_tirar(uuid),
  public.admin_vagas_vistas_liberar(bigint), public.admin_vagas_vistas_resolver(bigint)
  to service_role;

-- 5. Onde a vaga vista é diferente (o texto exato de cada função; se mudou, a migração para e avisa) ----------------
--   * a conta de quem publicou: muda só quando a empresa assume (public.assumir_vaga_vista);
--   * quem contrata: a empresa (ou a página) do post, na conta oficial, que é uma empresa;
--   * a busca: a candidatura 'whatsapp' (o cartão diz "Vista no Instagram"), o nome de quem contrata e sem o selo da
--     conta conferida;
--   * fora da conferência diária do link (o wa.me não é página de vaga), do aviso ao Google e do aviso de vaga nova.

do $$
declare
  t record;
  f text;
  n integer;
begin
  for t in
    select * from (values
      -- a conta de quem publicou não muda, menos quando a empresa assume a vaga vista (public.assumir_vaga_vista)
      ('public.anuncios_antes_de_salvar()',
       '    new.autor_id := old.autor_id;',
       '    if coalesce(current_setting(''publike.assumir_vaga'', true), '''') is distinct from old.id::text then'
         || chr(10) || '      new.autor_id := old.autor_id;' || chr(10) || '    end if;', 1),
      ('public.anuncios_contratante()',
       '  select p.tipo into tipo_autor from public.perfis p where p.id = new.autor_id;',
       '  -- a vaga vista (20280130120000): a empresa ou a página do post, na conta oficial do Publike' || chr(10)
         || '  if new.fonte_link is not null then' || chr(10)
         || '    new.contratante_confidencial := false;' || chr(10)
         || '    if new.contratante is not null and public.tem_contato(new.contratante) then' || chr(10)
         || '      raise exception ''Tire o telefone, e-mail ou link do nome da empresa.'' using errcode = ''P0001'','
         || ' hint = ''contato_no_texto'';' || chr(10)
         || '    end if;' || chr(10)
         || '    return new;' || chr(10)
         || '  end if;' || chr(10)
         || '  select p.tipo into tipo_autor from public.perfis p where p.id = new.autor_id;', 1),
      ('public.buscar_anuncios(double precision,double precision,double precision,text,text,text,text,text,integer,text,text,text[],text,boolean)',
       'x.comissao, x.candidatura' || chr(10) || '    from escolhidos x',
       'x.comissao,' || chr(10)
         || '         case when v.id is not null then ''whatsapp'' else x.candidatura end' || chr(10)
         || '    from escolhidos x' || chr(10)
         || '    left join public.anuncios v on v.id = x.id and v.fonte_link is not null', 1),
      ('public.buscar_anuncios(double precision,double precision,double precision,text,text,text,text,text,integer,text,text,text[],text,boolean)',
       'x.criado_em, x.autor_id, x.autor_nome, x.autor_tipo, x.autor_verificado,',
       'x.criado_em, x.autor_id, coalesce(v.contratante, ''@'' || v.fonte_handle, x.autor_nome), x.autor_tipo,'
         || chr(10) || '         x.autor_verificado and v.id is null,', 1),
      ('public.servidor_links_para_conferir(text,integer)',
       'where a.candidatura = ''site'' and a.status = ''ativo'' and a.expira_em > now()',
       'where a.candidatura = ''site'' and a.status = ''ativo'' and a.expira_em > now() and a.fonte_link is null', 1),
      ('public.servidor_vagas_para_o_google(text,integer)',
       '(g.anuncio_id is null and a.status = ''ativo'' and a.expira_em > now() and a.preenchida_em is null)',
       '(g.anuncio_id is null and a.status = ''ativo'' and a.expira_em > now() and a.preenchida_em is null'
         || ' and a.fonte_link is null)', 1),
      ('public.servidor_avisos_de_vaga_para_mandar(text,integer,boolean)',
       '       and a.criado_em > now() - interval ''3 days''' || chr(10) || '  ),',
       '       and a.criado_em > now() - interval ''3 days''' || chr(10)
         || '       and a.fonte_link is null' || chr(10) || '  ),', 1)
    ) as v(funcao, velho, novo, vezes)
  loop
    f := pg_get_functiondef(t.funcao::regprocedure);
    -- já trocado (rodando de novo)
    if strpos(f, t.novo) > 0 then
      continue;
    end if;
    n := (length(f) - length(replace(f, t.velho, ''))) / length(t.velho);
    if n <> t.vezes then
      raise exception '% mudou: esperava % vez(es) o trecho a trocar, achei %', t.funcao, t.vezes, n;
    end if;
    execute replace(f, t.velho, t.novo);
  end loop;
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280130120000_vagas_vistas');
