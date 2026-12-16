-- Aviso de vaga nova dentro das 24 horas da conversa, mesmo com o freio puxado (claude/plano-engajamento.md,
-- 16/12/2026; Marcelo: "ok" às 3 travas). Até aqui o freio parava todo aviso de vaga nova, também o de graça. Agora,
-- com o freio puxado:
-- - sai só o aviso para quem mandou mensagem nas últimas 23 horas (a janela de 24 horas da Meta, com folga). É de
--   graça e é a resposta ao que a pessoa pediu na conversa;
-- - e só com a nota do número Alta ou Média (GREEN ou YELLOW). Com a nota Baixa (RED), nada sai;
-- - quem mandou PARAR continua fora, como antes.
-- O resto não muda: das 8h às 20h, um por dia por conversa, o teto do dia, e a conversa que andou há pouco não é
-- interrompida. O aviso de fora das 24 horas (pelo modelo) só volta com o Religar, como antes.
-- Rode depois de 20280118120000_noticias_e_desafio_so_no_sino.sql. Pode rodar de novo.

do $$
declare
  t text;
begin
  select pg_get_functiondef('public.servidor_avisos_de_vaga_para_mandar(text,integer,boolean)'::regprocedure) into t;
  -- já rodou
  if strpos(t, 'v_freado') > 0 then
    return;
  end if;
  if strpos(t, E'  v_hoje integer;\nbegin') = 0
     or strpos(t, E'  if privado.avisos_de_vaga_freados() then\n    return;\n  end if;') = 0
     or strpos(t, E'    from uma u\n   order by u.criado_em desc') = 0 then
    raise exception 'servidor_avisos_de_vaga_para_mandar mudou: %', t;
  end if;
  t := replace(t, E'  v_hoje integer;\nbegin', E'  v_hoje integer;\n  v_freado boolean;\nbegin');
  t := replace(t, E'  if privado.avisos_de_vaga_freados() then\n    return;\n  end if;',
               E'  -- freado, sai só o aviso de dentro das 24 horas, e só com a nota Alta ou Média (16/12/2026)\n'
               || E'  v_freado := privado.avisos_de_vaga_freados();\n'
               || E'  if v_freado and coalesce(cfg.numero_qualidade, \'\') not in (\'GREEN\', \'YELLOW\') then\n'
               || E'    return;\n  end if;');
  t := replace(t, E'    from uma u\n   order by u.criado_em desc',
               E'    from uma u\n'
               || E'   where not v_freado or coalesce(u.ultima_da_pessoa_em > now() - interval \'23 hours\', false)\n'
               || E'   order by u.criado_em desc');
  execute t;
end
$$;

select privado.migracao_aplicada('20280119120000_aviso_dentro_das_24_horas');
