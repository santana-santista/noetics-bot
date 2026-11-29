
const {
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');

const ticketManager = require('../systems/tickets/ticketManager');
const reviewManager = require('../systems/punishmentReview/reviewManager');
const staffPerformance = require('../commands/admin/staffPerformance');
const moderation = require('../commands/admin/moderation');

async function handleInteraction(client, interaction) {
    try {

        // ======================================
        // MENUS DE SELEÇÃO
        // ======================================

        if (interaction.isStringSelectMenu()) {

            // PAINEL DE DESEMPENHO STAFF
            if (
                interaction.customId.startsWith('staffperf_period:')
            ) {
                return await staffPerformance.handleInteraction(
                    interaction
                );
            }

            // PAINEL DE MODERAÇÃO
            if (
                interaction.customId.startsWith('moderation_')
            ) {
                return await moderation.handleInteraction(
                    interaction
                );
            }

            return;
        }

        // ======================================
        // BOTÕES E FORMULÁRIOS
        // ======================================

        if (
            interaction.isButton() ||
            interaction.isModalSubmit()
        ) {

            // PAINEL DE MODERAÇÃO
            if (
                interaction.customId.startsWith('moderation_')
            ) {
                return await moderation.handleInteraction(
                    interaction
                );
            }

            // SISTEMA DE REVISÃO DE PUNIÇÕES
            if (interaction.customId.startsWith('review_')) {
                if (
                    !reviewManager ||
                    typeof reviewManager.handleReviewInteraction !== 'function'
                ) {
                    throw new Error(
                        'handleReviewInteraction não foi exportada corretamente pelo reviewManager.js'
                    );
                }

                return await reviewManager.handleReviewInteraction(
                    interaction
                );
            }

            // SISTEMA DE TICKETS
            if (
                !ticketManager ||
                typeof ticketManager.handleTicketInteraction !== 'function'
            ) {
                throw new Error(
                    'handleTicketInteraction não foi exportada corretamente pelo ticketManager.js'
                );
            }

            return await ticketManager.handleTicketInteraction(
                interaction
            );
        }

        // ======================================
        // COMANDOS SLASH
        // ======================================

        if (interaction.isChatInputCommand()) {
            const command = client.commands.get(
                interaction.commandName
            );

            if (!command) {
                return sendError(
                    interaction,
                    'Comando não encontrado.'
                );
            }

            return await command.execute(interaction);
        }

    } catch (error) {
        console.error(
            `[NOETICS] Erro na interação ${interaction.id}:`,
            error
        );

        if (!interaction.isRepliable()) return;

        try {
            if (interaction.deferred || interaction.replied) {
                await sendError(
                    interaction,
                    'Ocorreu um erro inesperado ao processar sua solicitação.',
                    true
                );
            } else {
                await sendError(
                    interaction,
                    'Ocorreu um erro inesperado ao processar sua solicitação.'
                );
            }
        } catch (responseError) {
            console.error(
                '[NOETICS] Erro ao responder interação:',
                responseError
            );
        }
    }
}

// ==========================================
// RESPOSTA DE ERRO COMPONENTS V2
// ==========================================

async function sendError(interaction, message, followUp = false) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(`# NOETICS — ERRO\n${message}`)
        );

    const payload = {
        components: [container],
        flags: MessageFlags.IsComponentsV2 |
            MessageFlags.Ephemeral
    };

    if (followUp) {
        return interaction.followUp(payload);
    }

    return interaction.reply(payload);
}

module.exports = {
    handleInteraction
};
