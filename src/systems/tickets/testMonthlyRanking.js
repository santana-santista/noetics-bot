
const ticketDatabase = require('./ticketDatabase');

try {
    const now = new Date();

    const ranking = ticketDatabase.getMonthlyStaffRanking(
        now.getFullYear(),
        now.getMonth() + 1,
        5
    );

    console.log('\n================================');
    console.log('      RANKING MENSAL STAFF');
    console.log('================================\n');

    if (ranking.length === 0) {
        console.log('Nenhuma avaliação encontrada neste mês.');
    }

    ranking.forEach(staff => {
        console.log(`#${staff.position} - ${staff.staffId}`);
        console.log(`Pontuação: ${staff.totalPoints}/100`);
        console.log(`Média: ${staff.averageRating}/5`);
        console.log(`Sucessos: ${staff.successes}`);
        console.log(`Avaliações: ${staff.totalEvaluated}`);
        console.log(`Pontos por média: ${staff.ratingPoints}`);
        console.log(`Pontos por sucesso: ${staff.successPoints}`);
        console.log(`Pontos por volume: ${staff.volumePoints}`);
        console.log('--------------------------------');
    });

} catch (error) {
    console.error('[TESTE RANKING] Erro:', error);
}
