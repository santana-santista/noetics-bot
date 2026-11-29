
const {
    ModalBuilder,
    ActionRowBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');

// ==========================================
// CRIAR FORMULÁRIO DE REVISÃO
// ==========================================

function createReviewModal() {

    const modal = new ModalBuilder()
        .setCustomId('review_create')
        .setTitle('Solicitar revisão de punição');

    // NICK DO MINECRAFT
    const minecraftNick = new TextInputBuilder()
        .setCustomId('minecraft_nick')
        .setLabel('Nick do Minecraft')
        .setPlaceholder('Exemplo: Steve123')
        .setStyle(TextInputStyle.Short)
        .setMinLength(3)
        .setMaxLength(16)
        .setRequired(true);

    // ID DA PUNIÇÃO
    const punishmentId = new TextInputBuilder()
        .setCustomId('punishment_id')
        .setLabel('ID da punição')
        .setPlaceholder('Exemplo: BAN-00042')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(64)
        .setRequired(true);

    // TIPO DA PUNIÇÃO
    const punishmentType = new TextInputBuilder()
        .setCustomId('punishment_type')
        .setLabel('Tipo da punição')
        .setPlaceholder('Banimento, mute, advertência...')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(40)
        .setRequired(true);

    // MOTIVO DA REVISÃO
    const reason = new TextInputBuilder()
        .setCustomId('review_reason')
        .setLabel('Por que deseja revisar a punição?')
        .setPlaceholder('Explique detalhadamente sua situação...')
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(20)
        .setMaxLength(1000)
        .setRequired(true);

    // PROVAS
    const evidence = new TextInputBuilder()
        .setCustomId('review_evidence')
        .setLabel('Links de provas (opcional)')
        .setPlaceholder('Insira links de imagens ou vídeos...')
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(1000)
        .setRequired(false);

    // ADICIONAR CAMPOS
    modal.addComponents(
        new ActionRowBuilder().addComponents(minecraftNick),
        new ActionRowBuilder().addComponents(punishmentId),
        new ActionRowBuilder().addComponents(punishmentType),
        new ActionRowBuilder().addComponents(reason),
        new ActionRowBuilder().addComponents(evidence)
    );

    return modal;
}

// ==========================================
// EXPORTAÇÕES
// ==========================================

module.exports = {
    createReviewModal
};
