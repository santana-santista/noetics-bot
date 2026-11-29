
const {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');

const PANEL_CHANNEL_ID = '1574043158248038573';

async function sendTicketPanel(client) {
    const channel = await client.channels.fetch(PANEL_CHANNEL_ID);

    if (!channel || !channel.isTextBased()) {
        throw new Error('[TICKETS] Canal do painel não encontrado.');
    }

    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(
                    '# NOETICS — CENTRAL DE ATENDIMENTO\n' +
                    'Precisa de ajuda? Nossa equipe está pronta para atender você.'
                )
        )
        .addSeparatorComponents(
            new SeparatorBuilder()
        )
        .addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(
                    '**Como abrir um atendimento?**\n' +
                    '1. Clique no botão abaixo.\n' +
                    '2. Informe seu nick do Minecraft.\n' +
                    '3. Descreva o assunto do atendimento.\n' +
                    '4. Aguarde nossa equipe.'
                )
        )
        .addSeparatorComponents(
            new SeparatorBuilder()
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('ticket_open')
                    .setLabel('Abrir Ticket')
                    .setStyle(ButtonStyle.Primary)
                    .setEmoji('🎫')
            )
        );

    return channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2
    });
}

module.exports = { sendTicketPanel };
