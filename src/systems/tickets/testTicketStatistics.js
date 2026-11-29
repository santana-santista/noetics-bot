
const ticketDatabase = require('./ticketDatabase');

console.log('\n================================');
console.log(' NOETICS — TESTE DE ESTATÍSTICAS');
console.log('================================\n');

try {
    const general = ticketDatabase.getGeneralStatistics();

    console.log('ESTATÍSTICAS GERAIS:');
    console.log(general);

    const ranking = ticketDatabase.getStaffRanking();

    console.log('\nRANKING DA EQUIPE:');
    console.log(ranking);

    console.log('\nTESTE DE PERÍODOS:');

    for (const days of [7, 30, 90]) {
        console.log(`\nÚltimos ${days} dias:`);

        console.log(
            ticketDatabase.getGeneralStatistics(days)
        );
    }

    console.log('\n================================');
    console.log(' TESTE CONCLUÍDO');
    console.log('================================\n');

} catch (error) {
    console.error('\n[ERRO] Falha no teste:', error);
    process.exitCode = 1;
}
