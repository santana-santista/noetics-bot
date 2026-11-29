
const {
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');

const ticketDatabase = require('./ticketDatabase');
const { sendRatingPanel } = require('./ticketRating');

const TEAM_ROLE_ID = '1574055430055796837';

// ==========================================
// APAGAR MENSAGENS DO NOETICS NA DM
// ==========================================

async function deleteBotMessagesFromDM(dmChannel, client) {
    let deletedCount = 0;
    let before;

    try {
        while (true) {
            const messages = await dmChannel.messages.fetch({
                limit: 100,
                ...(before ? { before } : {})
            });

            if (messages.size === 0) break;

            // Guarda o ID mais antigo antes de apagar mensagens.
            before = messages.last().id;

            for (const message of messages.values()) {
                if (message.author.id !== client.user.id) {
                    continue;
                }

                try {
                    await message.delete();
                    deletedCount++;
                } catch (error) {
                    console.error(
                        `[TICKETS] Não foi possível apagar a mensagem ${message.id}:`,
                        error.message
                    );
                }
            }

            if (messages.size < 100) break;
        }

        console.log(
            `[TICKETS] ${deletedCount} mensagens do NOETICS apagadas da DM.`
        );

        return true;

    } catch (error) {
        console.error(
            '[TICKETS] Erro ao limpar mensagens da DM:',
            error
        );

        return false;
    }
}

// ==========================================
// ENCERRAR E ARQUIVAR TICKET
// ==========================================

async function handleTicketClose(interaction) {
    await interaction.deferReply({
        flags: MessageFlags.Ephemeral |
            MessageFlags.IsComponentsV2
    });

    try {
        const ticketId = Number(
            interaction.customId.split(':')[1]
        );

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return respond(interaction, 'Identificação do ticket inválida.');
        }

        if (!interaction.inGuild()) {
            return respond(interaction, 'Este comando só pode ser utilizado no servidor.');
        }

        // VERIFICAR EQUIPE
        const member = await interaction.guild.members.fetch(
            interaction.user.id
        );

        if (!member.roles.cache.has(TEAM_ROLE_ID)) {
            return respond(
                interaction,
                'Você não possui autorização para encerrar atendimentos.'
            );
        }

        // LOCALIZAR TICKET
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
                'Este ticket não pertence a este canal.'
            );
        }

        if (ticket.status === 'closed') {
            return respond(interaction, 'Este ticket já foi encerrado.');
        }

        if (!ticket.staff_id) {
            return respond(
                interaction,
                'Este ticket ainda não foi assumido por um integrante da equipe.'
            );
        }

        const channel = interaction.channel;

        // ENCERRAR NO BANCO
        const closed = ticketDatabase.closeTicket(ticketId);

        if (!closed) {
            return respond(
                interaction,
                'Não foi possível encerrar este ticket no banco de dados.'
            );
        }

        // AVISO NO CANAL
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent([
                    '# NOETICS — ATENDIMENTO ENCERRADO',
                    '',
                    `**Ticket:** #${ticket.id}`,
                    `**Responsável:** <@${ticket.staff_id}>`,
                    `**Encerrado por:** ${interaction.user.username}`,
                    '',
                    'Este atendimento foi finalizado e arquivado.',
                    'O histórico permanecerá disponível para consulta pela equipe.'
                ].join('\n'))
            );

        try {
            await channel.send({
                components: [container],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });

            // RENOMEAR CANAL
            await channel.setName(
                `closed-ticket-${String(ticket.id).padStart(4, '0')}`
            );

            // BLOQUEAR NOVAS MENSAGENS DA EQUIPE
            await channel.permissionOverwrites.edit(
                TEAM_ROLE_ID,
                {
                    SendMessages: false,
                    AddReactions: false
                }
            );

        } catch (error) {
            console.error(
                `[TICKETS] Erro ao arquivar ticket #${ticket.id}:`,
                error
            );

            return respond(
                interaction,
                'O ticket foi encerrado no banco de dados, mas ocorreu um erro ao arquivar o canal. Verifique as permissões do bot.'
            );
        }

        // ==========================================
        // NOTIFICAR USUÁRIO E LIMPAR DM
        // ==========================================

        let dmSent = false;
        let dmCleaned = false;
        let ratingSent = false;

        try {
            const user = await interaction.client.users.fetch(
                ticket.user_id
            );

            // ENVIAR NOTIFICAÇÃO DE ENCERRAMENTO
            const dmContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent([
                        '# NOETICS — ATENDIMENTO FINALIZADO',
                        '',
                        `Seu atendimento **#${ticket.id}** foi encerrado.`,
                        '',
                        'Agradecemos por entrar em contato com nossa equipe.',
                        '',
                        'O histórico do atendimento foi preservado.',
                        '',
                        'Obrigado por utilizar o NOETICS!'
                    ].join('\n'))
                );

            const notification = await user.send({
                components: [dmContainer],
                flags: MessageFlags.IsComponentsV2
            });

            dmSent = true;

            // APAGAR MENSAGENS DO NOETICS
            dmCleaned = await deleteBotMessagesFromDM(
                notification.channel,
                interaction.client
            );

            // ENVIAR NOVAMENTE O PAINEL DE AVALIAÇÃO
            ratingSent = await sendRatingPanel(user, ticket);

        } catch (error) {
            console.error(
                `[TICKETS] Erro ao processar DM do ticket #${ticket.id}:`,
                error
            );
        }

        console.log(
            `[TICKETS] Ticket #${ticket.id} encerrado e arquivado.`
        );

        // ==========================================
        // RESPOSTA FINAL
        // ==========================================

        const response = [
            `Ticket #${ticket.id} encerrado e arquivado com sucesso.`
        ];

        if (!dmSent) {
            response.push(
                'Não foi possível enviar a notificação privada ao usuário.'
            );
        } else {
            response.push(
                dmCleaned
                    ? 'As mensagens do NOETICS na DM foram apagadas.'
                    : 'Não foi possível limpar completamente as mensagens da DM.'
            );

            response.push(
                ratingSent
                    ? 'O painel de avaliação foi enviado novamente.'
                    : 'Não foi possível enviar o painel de avaliação.'
            );
        }

        return respond(interaction, response.join('\n\n'));

    } catch (error) {
        console.error(
            '[TICKETS] Erro ao encerrar atendimento:',
            error
        );

        return respond(
            interaction,
            'Ocorreu um erro inesperado ao encerrar este atendimento.'
        );
    }
}

// ==========================================
// RESPOSTA COMPONENTS V2
// ==========================================

async function respond(interaction, message) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(`# NOETICS\n${message}`)
        );

    return interaction.editReply({
        components: [container],
        flags: MessageFlags.Ephemeral |
            MessageFlags.IsComponentsV2
    });
}

// ==========================================
// EXPORTAÇÕES
// ==========================================

module.exports = {
    handleTicketClose
};
