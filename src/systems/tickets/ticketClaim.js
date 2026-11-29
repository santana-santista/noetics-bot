
const {
    ContainerBuilder,
    TextDisplayBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');

const ticketDatabase = require('./ticketDatabase');

const TEAM_ROLE_ID = '1574055430055796837';

// ==========================================
// ASSUMIR ATENDIMENTO
// ==========================================

async function handleTicketClaim(interaction) {

    const ticketId = Number(
        interaction.customId.split(':')[1]
    );

    if (!Number.isInteger(ticketId) || ticketId <= 0) {
        return respond(interaction, 'Identificação do ticket inválida.');
    }

    // Verifica o cargo da equipe
    const member = await interaction.guild.members.fetch(
        interaction.user.id
    );

    if (!member.roles.cache.has(TEAM_ROLE_ID)) {
        return respond(
            interaction,
            'Você não possui autorização para assumir atendimentos.'
        );
    }

    // Busca o ticket
    const ticket = ticketDatabase.getTicket(ticketId);

    if (!ticket) {
        return respond(interaction, 'Este ticket não existe.');
    }

    if (
        ticket.guild_id !== interaction.guildId ||
        ticket.channel_id !== interaction.channelId
    ) {
        return respond(
            interaction,
            'Este atendimento não pertence a este canal.'
        );
    }

    if (ticket.status !== 'open') {
        return respond(
            interaction,
            'Este ticket já foi assumido ou encerrado.'
        );
    }

    // Registra o responsável no banco
    const claimed = ticketDatabase.claimTicket(
        ticketId,
        interaction.user.id
    );

    if (!claimed) {
        return respond(
            interaction,
            'Outro integrante já assumiu este atendimento.'
        );
    }

    // Atualiza o painel do canal
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(
                    [
                        '# NOETICS — CENTRAL DE ATENDIMENTO',
                        '',
                        `**Ticket:** #${ticket.id}`,
                        `**Nick Minecraft:** ${ticket.minecraft_nick}`,
                        `**Assunto:** ${ticket.subject}`,
                        `**Responsável:** ${interaction.user}`,
                        '',
                        'O atendimento foi assumido.',
                        'A comunicação com o usuário será realizada por mensagens privadas.'
                    ].join('\n')
                )
        )
        .addActionRowComponents(
            new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`ticket_claim:${ticket.id}`)
                        .setLabel('Atendimento assumido')
                        .setStyle(ButtonStyle.Success)
                        .setDisabled(true),

                    new ButtonBuilder()
                        .setCustomId(`ticket_close:${ticket.id}`)
                        .setLabel('Encerrar ticket')
                        .setStyle(ButtonStyle.Danger)
                )
        );

    await interaction.message.edit({
        components: [container],
        flags: MessageFlags.IsComponentsV2
    });

    // Notifica o usuário por DM
    let dmSent = true;

    try {

        const user = await interaction.client.users.fetch(
            ticket.user_id
        );

        const dmContainer = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder()
                    .setContent(
                        [
                            '# NOETICS — ATENDIMENTO INICIADO',
                            '',
                            `Seu ticket **#${ticket.id}** foi assumido pela equipe.`,
                            '',
                            `**Responsável:** ${interaction.user.username}`,
                            '',
                            'A partir de agora, você pode enviar suas mensagens diretamente nesta conversa privada.'
                        ].join('\n')
                    )
            );

        await user.send({
            components: [dmContainer],
            flags: MessageFlags.IsComponentsV2
        });

    } catch (error) {

        dmSent = false;

        console.error(
            `[TICKETS] Não foi possível enviar DM ao usuário do ticket #${ticket.id}:`,
            error
        );
    }

    return respond(
        interaction,
        dmSent
            ? `Você assumiu o ticket #${ticket.id} com sucesso. O usuário foi notificado por mensagem privada.`
            : `Você assumiu o ticket #${ticket.id}, mas não foi possível enviar uma DM ao usuário.`
    );
}

// ==========================================
// RESPOSTA PRIVADA COMPONENTS V2
// ==========================================

async function respond(interaction, message) {

    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(`# NOETICS\n${message}`)
        );

    return interaction.reply({
        components: [container],
        flags: MessageFlags.Ephemeral |
            MessageFlags.IsComponentsV2
    });
}

module.exports = {
    handleTicketClaim
};
