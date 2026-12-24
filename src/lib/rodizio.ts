// O rodízio do robô das filas (23/12/2026; Marcelo, da conta da Vercel: "Inadmissível esse gasto"). O /api/filas é
// chamado a cada minuto, e as umas 60 tarefas dele rodavam todas em toda volta: 130 perguntas ao banco e 13 segundos
// por minuto, dia e noite, quase sempre para ouvir "nada a fazer". Agora só o que tem alguém esperando roda em toda
// volta; o resto roda a cada N minutos, cada tarefa num minuto diferente, para uma volta não juntar todas.

/**
 * Devolve `daVez(cada)`: a tarefa que perguntar roda nesta volta? `cada` é de quantos em quantos minutos ela roda. A
 * ordem das perguntas é o que espalha as tarefas pelos minutos: elas precisam ser feitas sempre na mesma ordem.
 * `tudo`: a volta que faz todas (a reserva do GitHub, que roda poucas vezes por dia).
 */
export function rodizio(agora: number, tudo = false) {
  const minuto = Math.floor(agora / 60_000);
  let ordem = 0;
  return (cada: number) => {
    const vez = (minuto + ordem) % Math.max(1, Math.floor(cada)) === 0;
    ordem += 1;
    return tudo || vez;
  };
}
