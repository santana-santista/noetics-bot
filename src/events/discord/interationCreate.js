
const { handleInteraction } = require('../../handlers/interactionHandler');

module.exports = {
    name: 'interactionCreate',
    once: false,

    async execute(client, interaction) {
        const delay = Date.now() - interaction.createdTimestamp;

        console.log(
            `[INTERACTION] Recebida: ${interaction.commandName || interaction.customId || 'desconhecida'} | ID: ${interaction.id} | Atraso: ${delay}ms | Listeners: ${client.listenerCount('interactionCreate')}`
        );

        await handleInteraction(client, interaction);
    }
};
