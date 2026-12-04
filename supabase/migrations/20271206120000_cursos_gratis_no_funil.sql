-- Cursos grátis (claude/plano-cursos-gratis.md; 04/12/2026): o funil de quem chega também conta a página de cursos, o
-- toque em "Fazer o curso" e o "pôr no currículo". Só o número do dia, sem saber quem foi. Pode rodar de novo.

alter table privado.funil_visitante drop constraint if exists funil_visitante_evento_check;
alter table privado.funil_visitante add constraint funil_visitante_evento_check
  check (evento in ('home', 'curtir', 'publicar', 'curriculo', 'entrar',
                    'toque_mostrou', 'toque_entrou', 'convite_mostrou', 'convite_tocou',
                    'chat_mostrou', 'chat_tocou', 'saida_mostrou', 'saida_tocou',
                    'cursos_pagina', 'curso_tocou', 'curso_no_curriculo'));

create or replace function public.registrar_funil_visitante(p_evento text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into privado.funil_visitante (dia, evento, total)
  select (now() at time zone 'America/Sao_Paulo')::date, p_evento, 1
   where p_evento in ('home', 'curtir', 'publicar', 'curriculo', 'entrar',
                      'toque_mostrou', 'toque_entrou', 'convite_mostrou', 'convite_tocou',
                      'chat_mostrou', 'chat_tocou', 'saida_mostrou', 'saida_tocou',
                      'cursos_pagina', 'curso_tocou', 'curso_no_curriculo')
  on conflict (dia, evento) do update set total = privado.funil_visitante.total + 1;
$$;

select privado.migracao_aplicada('20271206120000_cursos_gratis_no_funil');
