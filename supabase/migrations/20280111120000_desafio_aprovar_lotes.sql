-- Desafio Publike: aprova as situações sugeridas completas (11/12/2026, Marcelo: "pode criar a migração que aprova as
-- sugeridas, subir e rodar em produção"): as 150 do lote 2 e as 41 de antes. Entram no banco (o treino) as que têm
-- cartas, carta extra e a referência dela, sem semana marcada.

update privado.desafio_situacoes
   set estado = 'aprovada', atualizada_em = now()
 where estado = 'sugerida' and cartas is not null and extra <> '' and extra_referencia <> '' and semana is null;

select privado.migracao_aplicada('20280111120000_desafio_aprovar_lotes');
