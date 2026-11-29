
const fs = require('node:fs');
const path = require('node:path');
const { Collection } = require('discord.js');

const commandsPath = path.join(__dirname, '../commands');

function getCommandFiles(directory = commandsPath) {
    let files = [];

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            files.push(...getCommandFiles(fullPath));
        } else if (entry.isFile() && entry.name.endsWith('.js')) {
            files.push(fullPath);
        }
    }

    return files;
}

function loadCommands(client) {
    client.commands = new Collection();

    for (const file of getCommandFiles()) {
        const command = require(file);

        if (!command.data || !command.execute) {
            console.warn(`[COMMAND] Arquivo inválido: ${file}`);
            continue;
        }

        client.commands.set(command.data.name, command);

        console.log(`[COMMAND] Carregado: /${command.data.name}`);
    }

    console.log(`[NOETICS] ${client.commands.size} comandos carregados.`);
}

module.exports = {
    getCommandFiles,
    loadCommands
};
