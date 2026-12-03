-- O aviso de golpe no chat (02/12/2026; Marcelo, na lista de segurança: "Todos, exceto 1"). O selo e o CPF mostram quem
-- está por trás da conta; o golpe de vaga acontece na conversa: pedem Pix de taxa, curso, uniforme ou exame, ou foto de
-- documento e senha antes de contratar. Pode rodar de novo.
--
-- 1. privado.sinais_de_golpe(texto): 'pagamento' (pede para pagar taxa, curso, uniforme, exame, cadastro...) e
--    'documento' (pede foto de documento, dados do banco, senha ou código)
-- 2. public.mensagens.alerta: os sinais da mensagem de quem contrata (a conta que publicou a vaga que a outra pessoa
--    curtiu, ou alguém da equipe dela). A conversa mostra o aviso a quem recebe; quem mandou não vê
-- 3. o pedido de pagamento vai para a moderação (Admin › Denúncias, canal 'automatico'), no máximo um por conta por dia

-- 1. -------------------------------------------------------------------------------------------------------------------
create or replace function privado.sinais_de_golpe(p_texto text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  -- frase por frase (o "a empresa paga o exame" de uma frase não esconde o "faça um Pix" de outra), sem acento
  with frases as (
    select ' ' || regexp_replace(btrim(f), '\s+', ' ', 'g') || ' ' as f
      from regexp_split_to_table(
             lower(translate(coalesce(p_texto, ''),
                             'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇç',
                             'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCc')),
             '[.!?;\n]+') f
     where btrim(f) <> ''
  )
  select array_remove(array[
    -- pede para a pessoa pagar (e a frase não diz que é grátis ou que a empresa paga)
    case when exists (
      select 1 from frases
       where f ~ ('\m(minha|nossa|a) chave pix'
                  || '|\m(faca|faz|mande|manda|envie|transfira|deposite|pague)\M (um |o |a |seu |sua )?'
                  || '(pix|deposito|transferencia|valor|taxa|boleto)'
                  || '|\m(pagar|pague|pagamento|pix|deposito|deposite|transferencia|transfira|boleto)\M.{0,40}'
                  || '\m(taxa|curso|treinamento|uniforme|exame|kit|material|cracha|cadastro|inscricao|matricula|apostila'
                  || '|certificado|reserva da vaga)'
                  || '|\m(taxa|curso|treinamento|uniforme|exame|kit|material|cracha|cadastro|inscricao|matricula|apostila'
                  || '|certificado)\M.{0,40}(\m(pagar|pague|pagamento|pix|deposito|deposite|transferencia|transfira'
                  || '|boleto|custa)\M|r ?\$ ?[0-9]|[0-9]+ reais)'
                  || '|taxa (de|da|do) (cadastro|inscricao|matricula|adesao|reserva|admissao|contratacao|entrevista|vaga)')
         and f !~ ('\m(nao|nada|nenhum|nenhuma|sem) (precisa|tem que|vai|cobra|cobramos|e cobrad|paga|pagar|custo|taxa'
                   || '|cobranca)|nada a pagar|\mgratis\M|\mgratuit|(a empresa|empresa|nos) (paga|custeia|arca|banca'
                   || '|oferece|fornece)\M|\m(pagamos|custeamos|arcamos|oferecemos|fornecemos)\M|por conta da empresa'
                   || '|por nossa conta'))
      then 'pagamento' end,
    -- pede foto de documento, dados do banco, senha ou código
    case when exists (
      select 1 from frases
       where f ~ ('\m(foto|print|imagem|manda|mande|mandar|envie|enviar|encaminhe)\M.{0,30}'
                  || '(\m(rg|cpf|cnh|ctps)\M|identidade|documento|comprovante de (residencia|endereco)'
                  || '|carteira de trabalho|cartao (do banco|de credito|de debito))'
                  || '|dados bancarios|(numero|dados) (da|do) (sua |seu )?(conta|cartao)|agencia e (a )?conta'
                  || '|\m(sua|a) senha|\msenha (do|da|de)\M'
                  || '|codigo (que (chegou|vai chegar|recebeu)|do sms|de verificacao|de seguranca)'))
      then 'documento' end
  ], null)
$$;
revoke all on function privado.sinais_de_golpe(text) from public;

-- 2. -------------------------------------------------------------------------------------------------------------------
alter table public.mensagens add column if not exists alerta text[];

alter table privado.denuncias_conversa drop constraint if exists denuncias_conversa_canal_check;
alter table privado.denuncias_conversa
  add constraint denuncias_conversa_canal_check check (canal in ('site', 'whatsapp', 'automatico'));

create or replace function privado.alerta_de_golpe()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_outro uuid;
  v_sinais text[];
  v_vaga uuid;
begin
  if coalesce(new.automatica, false) or new.texto is null then
    return new;
  end if;
  -- a outra pessoa da conversa (as mensagens antigas, sem a conversa da dupla: a curtida da vaga)
  if new.conversa_id is not null then
    select case when c.conta_a = new.autor_id then c.conta_b else c.conta_a end into v_outro
      from public.conversas c where c.id = new.conversa_id;
  elsif new.anuncio_id is not null then
    select case when a.autor_id = new.autor_id then new.perfil_id else a.autor_id end into v_outro
      from public.anuncios a where a.id = new.anuncio_id;
  end if;
  if v_outro is null then
    return new;
  end if;
  -- só quem contrata: publicou (ou é da equipe de quem publicou) uma vaga que a outra pessoa curtiu
  select an.id into v_vaga
    from public.curtidas cu
    join public.anuncios an on an.id = cu.anuncio_id
   where an.tipo = 'vaga'
     and cu.perfil_id = v_outro
     and (an.autor_id = new.autor_id
          or exists (select 1 from public.equipe_agencia e where e.agencia_id = an.autor_id and e.membro_id = new.autor_id))
   order by (an.id = new.anuncio_id) desc nulls last, cu.criado_em desc
   limit 1;
  if v_vaga is null then
    return new;
  end if;
  v_sinais := privado.sinais_de_golpe(new.texto);
  if coalesce(array_length(v_sinais, 1), 0) = 0 then
    return new;
  end if;
  new.alerta := v_sinais;
  -- o pedido de pagamento: para a moderação, no máximo um por conta por dia (o aviso para quem recebe sai sempre)
  if 'pagamento' = any (v_sinais)
     and not exists (select 1 from privado.denuncias_conversa d
                      where d.canal = 'automatico' and d.denunciado = new.autor_id
                        and d.criado_em > now() - interval '1 day') then
    insert into privado.denuncias_conversa (canal, denunciante, denunciado, anuncio_id, motivo, detalhes)
    values ('automatico', null, new.autor_id, v_vaga, 'cobra_dinheiro',
            left('A mensagem para um candidato parece pedir pagamento: ' || new.texto, 2000));
  end if;
  return new;
exception
  when others then
    -- o aviso nunca impede a mensagem
    raise warning 'Publike: não deu para conferir a mensagem: %', sqlerrm;
    return new;
end
$$;
revoke all on function privado.alerta_de_golpe() from public, anon, authenticated;

drop trigger if exists mensagens_alerta_de_golpe on public.mensagens;
create trigger mensagens_alerta_de_golpe
  before insert on public.mensagens
  for each row
  execute function privado.alerta_de_golpe();

select privado.migracao_aplicada('20271124120000_golpe_no_chat');
