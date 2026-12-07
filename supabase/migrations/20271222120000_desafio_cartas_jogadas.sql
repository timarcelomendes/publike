-- Desafio Publike: as cartas jogadas ficam guardadas e viram figurinha no álbum (07/12/2026, Marcelo: "respondi mas não
-- foi para o álbum?", "urgente"). Uma linha por pessoa e situação (a primeira vez vale), com as escolhas e os acertos
-- (a conta é do servidor, pelo gabarito em src/lib/desafio-cartas.ts), só na semana aberta. Também conta quantos jogaram.
-- A dourada fica com a carta extra (a situação complica e a pessoa conta o que faz; o texto e a referência ficam no
-- código, pelo id da situação): as empresas leem a resposta com a pergunta, por isso a lista delas ganha o id da situação.

create table if not exists privado.desafio_cartas (
  situacao_id uuid not null references privado.desafio_situacoes (id) on delete cascade,
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  escolhas boolean[] not null,
  acertos smallint not null,
  total smallint not null,
  criada_em timestamptz not null default now(),
  primary key (situacao_id, perfil_id),
  check (total between 1 and 20 and acertos between 0 and total and cardinality(escolhas) = total)
);
create index if not exists desafio_cartas_perfil on privado.desafio_cartas (perfil_id);
alter table privado.desafio_cartas enable row level security;

-- Guarda as cartas de quem entrou (só situação aprovada; a segunda vez não muda nada). Devolve se ficou guardado.
create or replace function public.desafio_jogar_cartas(p_situacao uuid, p_escolhas boolean[], p_acertos integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_total integer := cardinality(p_escolhas);
begin
  if v_eu is null or p_escolhas is null or v_total not between 1 and 20 or p_acertos is null
     or p_acertos not between 0 and v_total then
    return false;
  end if;
  if not exists (select 1 from privado.desafio_situacoes s
                  where s.id = p_situacao and s.estado = 'aprovada' and privado.desafio_aberto(s.semana))
     or not exists (select 1 from public.perfis p where p.id = v_eu and p.tipo = 'pessoa') then
    return false;
  end if;
  insert into privado.desafio_cartas (situacao_id, perfil_id, escolhas, acertos, total)
  values (p_situacao, v_eu, p_escolhas, p_acertos, v_total)
  on conflict (situacao_id, perfil_id) do nothing;
  return true;
end
$$;
revoke all on function public.desafio_jogar_cartas(uuid, boolean[], integer) from public, anon;
grant execute on function public.desafio_jogar_cartas(uuid, boolean[], integer) to authenticated;

-- As cartas que a pessoa jogou (o álbum mostra como figurinha, com os acertos; em outro aparelho, o resultado).
create or replace function public.desafio_minhas_cartas()
returns table (situacao_id uuid, funcao text, numero smallint, titulo text, semana date, acertos smallint, total smallint,
               escolhas boolean[])
language sql
stable
security definer
set search_path = ''
as $$
  select c.situacao_id, s.funcao, s.numero, s.titulo, s.semana, c.acertos, c.total, c.escolhas
    from privado.desafio_cartas c
    join privado.desafio_situacoes s on s.id = c.situacao_id
   where c.perfil_id = (select auth.uid())
   order by c.criada_em desc
$$;
revoke all on function public.desafio_minhas_cartas() from public, anon;
grant execute on function public.desafio_minhas_cartas() to authenticated;

-- As respostas que a pessoa deixou as empresas lerem, agora com o id da situação (para mostrar a carta extra que ela
-- respondeu). Mudou o que devolve: sai e volta.
drop function if exists public.desafio_respostas_do_candidato(uuid);
create function public.desafio_respostas_do_candidato(p_perfil uuid)
returns table (titulo text, nome_da_funcao text, semana date, nota numeric, dourada boolean, texto text, situacao_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select s.titulo, privado.desafio_nome_da_funcao(s.funcao), r.semana, coalesce(r.nota_final, r.nota), r.dourada, r.texto,
         s.id
    from privado.desafio_respostas r
    join privado.desafio_situacoes s on s.id = r.situacao_id
   where r.perfil_id = p_perfil
     and r.empresas_podem_ver
     and exists (select 1 from public.perfis p where p.id = public.conta_atual() and p.tipo <> 'pessoa')
   order by r.dourada desc, r.semana desc
   limit 6
$$;
revoke all on function public.desafio_respostas_do_candidato(uuid) from public, anon;
grant execute on function public.desafio_respostas_do_candidato(uuid) to authenticated;

select privado.migracao_aplicada('20271222120000_desafio_cartas_jogadas');
