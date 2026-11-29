
require('dotenv').config();

const { REST, Routes } = require('discord.js');
const { getCommandFiles } = require('../src/handlers/commandHandler');

const commands = [];

for (const file of getCommandFiles()) {
    delete require.cache[require.resolve(file)];

    const command = require(file);

    if (!command.data || !command.execute) {
        console.warn(`[DEPLOY] Comando ignorado: ${file}`);
        continue;
    }

    commands.push(command.data.toJSON());
}

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

async function deployCommands() {
    try {
        console.log('[DEPLOY] Atualizando comandos...');

        await rest.put(
            Routes.applicationGuildCommands(
                process.env.CLIENT_ID,
                process.env.GUILD_ID
            ),
            { body: commands }
        );

        console.log(`[DEPLOY] ${commands.length} comandos registrados.`);
    } catch (error) {
        console.error('[DEPLOY] Erro:', error);
        process.exitCode = 1;
    }
}

deployCommands();
