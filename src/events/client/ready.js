
const { startMonthlyRankingScheduler } = require('../../systems/tickets/monthlyRankingScheduler');

module.exports = {
    name: 'ready',
    once: true,

    execute(client) {
        console.log('================================');
        console.log('          NOETICS');
        console.log('================================');
        console.log(`Bot: ${client.user.tag}`);
        console.log(`ID: ${client.user.id}`);
        console.log('Status: ONLINE');
        console.log('================================');

        // Inicia o agendador do ranking mensal.
        startMonthlyRankingScheduler(client);
    }
};
