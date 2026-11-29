
const {
    Client,
    GatewayIntentBits,
    Partials
} = require('discord.js');

const config = require('./config');

const { loadCommands } = require('./handlers/commandHandler');
const { loadEvents } = require('./handlers/eventHandler');

if (!config.token || !config.clientId || !config.guildId) {
    throw new Error('[NOETICS] Configure as variáveis do arquivo .env.');
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ],
    partials: [
        Partials.Channel
    ]
});

loadCommands(client);
loadEvents(client);

client.login(config.token).catch(error => {
    console.error('[NOETICS] Erro ao conectar:', error);
    process.exitCode = 1;
});
