
const {
    ContainerBuilder,
    TextDisplayBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');

const ticketDatabase = require('./ticketDatabase');

// ==========================================
// ENVIAR PAINEL DE AVALIAÇÃO
// ==========================================

async function sendRatingPanel(user, ticket) {
    if (!ticket.staff_id) {
        return false;
    }

    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent([
                '# NOETICS — AVALIAÇÃO DO ATENDIMENTO',
                '',
                `Seu atendimento **#${ticket.id}** foi encerrado.`,
                '',
                'Como você avalia o atendimento recebido?',
                '',
                'Selecione uma nota de 1 a 5 estrelas.'
            ].join('\n'))
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`ticket_rate:${ticket.id}:1`)
                    .setLabel('⭐ 1')
                    .setStyle(ButtonStyle.Secondary),

                new ButtonBuilder()
                    .setCustomId(`ticket_rate:${ticket.id}:2`)
                    .setLabel('⭐ 2')
                    .setStyle(ButtonStyle.Secondary),

                new ButtonBuilder()
                    .setCustomId(`ticket_rate:${ticket.id}:3`)
                    .setLabel('⭐ 3')
                    .setStyle(ButtonStyle.Secondary),

                new ButtonBuilder()
                    .setCustomId(`ticket_rate:${ticket.id}:4`)
                    .setLabel('⭐ 4')
                    .setStyle(ButtonStyle.Secondary),

                new ButtonBuilder()
                    .setCustomId(`ticket_rate:${ticket.id}:5`)
                    .setLabel('⭐ 5')
                    .setStyle(ButtonStyle.Success)
            )
        );

    try {
        await user.send({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });

        return true;

    } catch (error) {
        console.error(
            `[TICKETS] Erro ao enviar avaliação do ticket #${ticket.id}:`,
            error
        );

        return false;
    }
}

// ==========================================
// PROCESSAR AVALIAÇÃO
// ==========================================

async function handleTicketRating(interaction) {
    const parts = interaction.customId.split(':');

    const ticketId = Number(parts[1]);
    const rating = Number(parts[2]);

    if (
        !Number.isInteger(ticketId) ||
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5
    ) {
        return respondRating(
            interaction,
            'A avaliação enviada é inválida.'
        );
    }

    const ticket = ticketDatabase.getTicket(ticketId);

    if (!ticket) {
        return respondRating(
            interaction,
            'Este atendimento não foi encontrado.'
        );
    }

    if (ticket.user_id !== interaction.user.id) {
        return respondRating(
            interaction,
            'Você não tem autorização para avaliar este atendimento.'
        );
    }

    if (ticket.status !== 'closed') {
        return respondRating(
            interaction,
            'Este atendimento ainda não foi encerrado.'
        );
    }

    if (!ticket.staff_id) {
        return respondRating(
            interaction,
            'Não foi possível identificar o responsável pelo atendimento.'
        );
    }

    try {
        ticketDatabase.saveRating(
            ticket.id,
            ticket.user_id,
            ticket.staff_id,
            rating
        );

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent([
                    '# NOETICS — AVALIAÇÃO REGISTRADA',
                    '',
                    'Obrigado por avaliar nosso atendimento!',
                    '',
                    `**Sua nota:** ${'⭐'.repeat(rating)}`,
                    '',
                    'Sua avaliação foi registrada com sucesso.'
                ].join('\n'))
            );

        return interaction.update({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });

    } catch (error) {
        if (
            error.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
            error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY'
        ) {
            return respondRating(
                interaction,
                'Você já avaliou este atendimento. Obrigado!'
            );
        }

        console.error(
            '[TICKETS] Erro ao salvar avaliação:',
            error
        );

        return respondRating(
            interaction,
            'Não foi possível registrar sua avaliação. Tente novamente.'
        );
    }
}

// ==========================================
// RESPOSTA DE AVALIAÇÃO
// ==========================================

async function respondRating(interaction, message) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(`# NOETICS\n${message}`)
        );

    if (interaction.replied || interaction.deferred) {
        return interaction.followUp({
            components: [container],
            flags: MessageFlags.Ephemeral |
                MessageFlags.IsComponentsV2
        });
    }

    return interaction.reply({
        components: [container],
        flags: MessageFlags.Ephemeral |
            MessageFlags.IsComponentsV2
    });
}

// ==========================================
// EXPORTAÇÕES
// ==========================================

module.exports = {
    sendRatingPanel,
    handleTicketRating
};
