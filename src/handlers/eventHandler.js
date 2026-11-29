
const fs = require('node:fs');
const path = require('node:path');

const eventsPath = path.join(__dirname, '../events');

function loadEvents(client) {
    function loadDirectory(directory) {
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
            const fullPath = path.join(directory, entry.name);

            if (entry.isDirectory()) {
                loadDirectory(fullPath);
                continue;
            }

            if (!entry.name.endsWith('.js')) continue;

            const event = require(fullPath);

            if (!event.name || typeof event.execute !== 'function') {
                console.warn(`[EVENT] Arquivo inválido: ${fullPath}`);
                continue;
            }

            const handler = (...args) => event.execute(client, ...args);

            client[event.once ? 'once' : 'on'](event.name, handler);

            console.log(`[EVENT] Carregado: ${event.name}`);
        }
    }

    loadDirectory(eventsPath);
}

module.exports = { loadEvents };
