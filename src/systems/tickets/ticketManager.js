
const {
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');

const ticketDatabase = require('./ticketDatabase');

const { createTicketModal } = require('./ticketModal');
const { createTicketChannel } = require('./ticketChannel');
const { handleTicketClaim } = require('./ticketClaim');
const { handleTicketClose } = require('./ticketClose');
const { handleTicketRating } = require('./ticketRating');

// ==========================================
// GERENCIADOR DE INTERAÇÕES DOS TICKETS
// ==========================================

async function handleTicketInteraction(interaction) {

    // ==========================================
    // ASSUMIR TICKET
    // ==========================================

    if (
        interaction.isButton() &&
        interaction.customId.startsWith('ticket_claim:')
    ) {
        return handleTicketClaim(interaction);
    }

    // ==========================================
    // ENCERRAR TICKET
    // ==========================================

    if (
        interaction.isButton() &&
        interaction.customId.startsWith('ticket_close:')
    ) {
        return handleTicketClose(interaction);
    }

    // ==========================================
    // AVALIAR TICKET
    // ==========================================

    if (
        interaction.isButton() &&
        interaction.customId.startsWith('ticket_rate:')
    ) {
        return handleTicketRating(interaction);
    }

    // ==========================================
    // ABRIR PAINEL DE TICKETS
    // ==========================================

    if (
        interaction.isButton() &&
        interaction.customId === 'ticket_open'
    ) {

        if (!interaction.inGuild()) {
            return sendV2(
                interaction,
                'Este painel só pode ser utilizado dentro do servidor.'
            );
        }

        const activeTicket = ticketDatabase.getActiveTicket(
            interaction.user.id,
            interaction.guildId
        );

        if (activeTicket) {
            return sendV2(
                interaction,
                [
                    '# ATENDIMENTO EXISTENTE',
                    '',
                    'Você já possui um ticket ativo.',
                    '',
                    'Aguarde a equipe assumir seu atendimento.'
                ].join('\n')
            );
        }

        return interaction.showModal(
            createTicketModal()
        );
    }

    // ==========================================
    // RECEBER FORMULÁRIO
    // ==========================================

    if (
        interaction.isModalSubmit() &&
        interaction.customId === 'ticket_create'
    ) {

        if (!interaction.inGuild()) {
            return sendV2(
                interaction,
                'Não foi possível identificar o servidor.'
            );
        }

        await interaction.deferReply({
            flags: MessageFlags.Ephemeral |
                MessageFlags.IsComponentsV2
        });

        const minecraftNick = interaction.fields
            .getTextInputValue('minecraft_nick')
            .trim();

        const subject = interaction.fields
            .getTextInputValue('ticket_subject')
            .trim();

        // ==========================================
        // VALIDAR NICK
        // ==========================================

        if (
            minecraftNick.length < 3 ||
            minecraftNick.length > 16
        ) {
            return editV2(
                interaction,
                'O nick precisa ter entre 3 e 16 caracteres.'
            );
        }

        // ==========================================
        // VALIDAR ASSUNTO
        // ==========================================

        if (
            subject.length < 5 ||
            subject.length > 500
        ) {
            return editV2(
                interaction,
                'O assunto precisa ter entre 5 e 500 caracteres.'
            );
        }

        // ==========================================
        // VERIFICAR TICKET ATIVO
        // ==========================================

        const activeTicket = ticketDatabase.getActiveTicket(
            interaction.user.id,
            interaction.guildId
        );

        if (activeTicket) {
            return editV2(
                interaction,
                'Você já possui um ticket ativo.'
            );
        }

        let ticket = null;
        let channel = null;

        try {

            // ==========================================
            // CRIAR REGISTRO NO BANCO
            // ==========================================

            ticket = ticketDatabase.createTicket(
                interaction.user.id,
                interaction.guildId,
                minecraftNick,
                subject
            );

            if (!ticket) {
                return editV2(
                    interaction,
                    'Você já possui um ticket ativo.'
                );
            }

            // ==========================================
            // CRIAR CANAL PRIVADO
            // ==========================================

            channel = await createTicketChannel(
                interaction.guild,
                ticket
            );

            // ==========================================
            // SALVAR ID DO CANAL
            // ==========================================

            ticketDatabase.setChannel(
                ticket.id,
                channel.id
            );

            console.log(
                `[TICKETS] Ticket #${ticket.id} criado para ${interaction.user.tag}.`
            );

            // ==========================================
            // CONFIRMAR CRIAÇÃO
            // ==========================================

            return editV2(
                interaction,
                [
                    '# ATENDIMENTO CRIADO',
                    '',
                    'Seu atendimento foi registrado com sucesso!',
                    '',
                    `**Protocolo:** #${ticket.id}`,
                    `**Nick Minecraft:** ${minecraftNick}`,
                    '',
                    'Nossa equipe foi notificada e poderá assumir seu atendimento.',
                    '',
                    'Assim que alguém assumir, você receberá uma mensagem privada do NOETICS.',
                    '',
                    'Mantenha suas mensagens privadas abertas.'
                ].join('\n')
            );

        } catch (error) {

            console.error(
                '[TICKETS] Erro ao criar ticket:',
                error
            );

            // ==========================================
            // LIMPAR CANAL EM CASO DE ERRO
            // ==========================================

            if (channel) {
                await channel.delete().catch(() => null);
            }

            // ==========================================
            // ENCERRAR REGISTRO INCOMPLETO
            // ==========================================

            if (ticket) {
                ticketDatabase.closeTicket(ticket.id);
            }

            return editV2(
                interaction,
                [
                    '# ERRO AO CRIAR ATENDIMENTO',
                    '',
                    'Não foi possível concluir a criação do seu ticket.',
                    '',
                    'Tente novamente em alguns instantes.'
                ].join('\n')
            );
        }
    }

    return;
}

// ==========================================
// ENVIAR RESPOSTA COMPONENTS V2
// ==========================================

async function sendV2(interaction, message) {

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

// ==========================================
// EDITAR RESPOSTA COMPONENTS V2
// ==========================================

async function editV2(interaction, message) {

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
    handleTicketInteraction
};
