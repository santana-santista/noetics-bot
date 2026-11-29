
const {
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder
} = require('discord.js');

function createTicketModal() {

    const modal = new ModalBuilder()
        .setCustomId('ticket_create')
        .setTitle('Abrir atendimento');

    const minecraftNick = new TextInputBuilder()
        .setCustomId('minecraft_nick')
        .setLabel('Nick do Minecraft')
        .setPlaceholder('Digite seu nick')
        .setStyle(TextInputStyle.Short)
        .setMinLength(3)
        .setMaxLength(16)
        .setRequired(true);

    const subject = new TextInputBuilder()
        .setCustomId('ticket_subject')
        .setLabel('Assunto do atendimento')
        .setPlaceholder('Explique o motivo do contato')
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(5)
        .setMaxLength(500)
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(minecraftNick),
        new ActionRowBuilder().addComponents(subject)
    );

    return modal;
}

module.exports = {
    createTicketModal
};
