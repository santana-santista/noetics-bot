
const {
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder
} = require('discord.js');

const {
    createReview,
    getActiveReview,
    setChannel,
    deleteReview
} = require('./reviewDatabase');

const { createReviewModal } = require('./reviewModal');
const { createReviewChannel } = require('./reviewChannel');
const { handleReviewAction } = require('./reviewActions');

function createResponse(message) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(message)
        );

    return {
        components: [container],
        flags: MessageFlags.Ephemeral |
            MessageFlags.IsComponentsV2
    };
}

function parseEvidence(value) {
    if (!value || !value.trim()) {
        return [];
    }

    const links = value
        .split(/\r?\n/)
        .map(link => link.trim())
        .filter(Boolean);

    if (links.length > 10) {
        throw new Error(
            'Você pode enviar no máximo 10 links de provas.'
        );
    }

    for (const link of links) {
        let parsedUrl;

        try {
            parsedUrl = new URL(link);
        } catch {
            throw new Error(
                `O link informado é inválido: ${link}`
            );
        }

        if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
            throw new Error(
                'Os links devem utilizar HTTP ou HTTPS.'
            );
        }
    }

    return links;
}

async function handleReviewOpen(interaction) {
    if (!interaction.inGuild()) {
        return interaction.reply(
            createResponse(
                'Este sistema só pode ser utilizado dentro do servidor.'
            )
        );
    }

    return interaction.showModal(createReviewModal());
}

async function handleReviewCreate(interaction) {
    if (!interaction.inGuild()) {
        return interaction.reply(
            createResponse(
                'Este sistema só pode ser utilizado dentro do servidor.'
            )
        );
    }

    await interaction.deferReply({
        flags: MessageFlags.Ephemeral |
            MessageFlags.IsComponentsV2
    });

    let review = null;

    try {
        const minecraftNick = interaction.fields
            .getTextInputValue('minecraft_nick')
            .trim();

        const punishmentId = interaction.fields
            .getTextInputValue('punishment_id')
            .trim();

        const punishmentType = interaction.fields
            .getTextInputValue('punishment_type')
            .trim();

        const reason = interaction.fields
            .getTextInputValue('review_reason')
            .trim();

        const evidenceInput = interaction.fields
            .getTextInputValue('review_evidence')
            .trim();

        const evidence = parseEvidence(evidenceInput);

        const existingReview = getActiveReview(
            interaction.user.id,
            interaction.guildId,
            punishmentId
        );

        if (existingReview) {
            return interaction.editReply(
                createResponse([
                    '# NOETICS — REVISÃO EXISTENTE',
                    '',
                    'Você já possui uma revisão ativa para esta punição.',
                    '',
                    `**Revisão:** #${existingReview.id}`,
                    `**Status:** ${existingReview.status}`,
                    existingReview.channel_id
                        ? `**Canal:** <#${existingReview.channel_id}>`
                        : 'O canal ainda está sendo preparado.',
                    '',
                    'Aguarde a equipe analisar sua solicitação.'
                ].join('\n'))
            );
        }

        review = createReview({
            userId: interaction.user.id,
            guildId: interaction.guildId,
            minecraftNick,
            punishmentId,
            punishmentType,
            reason,
            evidence
        });

        const channel = await createReviewChannel(
            interaction.guild,
            review
        );

        setChannel(review.id, channel.id);

        return interaction.editReply(
            createResponse([
                '# NOETICS — REVISÃO ABERTA',
                '',
                'Sua solicitação foi registrada com sucesso!',
                '',
                `**Número:** #${review.id}`,
                `**Nick:** ${minecraftNick}`,
                `**Punição:** ${punishmentId}`,
                '**Status:** Aguardando a equipe',
                '',
                `**Canal:** ${channel}`,
                '',
                'Acompanhe sua solicitação pelo canal privado.',
                'Toda a comunicação será realizada diretamente nele.'
            ].join('\n'))
        );

    } catch (error) {
        console.error(
            '[NOETICS] Erro ao criar revisão:',
            error
        );

        if (review) {
            deleteReview(review.id);
        }

        const message = String(error.message).includes(
            'UNIQUE constraint failed'
        )
            ? 'Já existe uma revisão ativa para esta punição.'
            : error.message ||
                'Ocorreu um erro ao abrir sua revisão.';

        return interaction.editReply(
            createResponse([
                '# NOETICS — ERRO',
                '',
                message,
                '',
                'Se o problema persistir, entre em contato com a equipe.'
            ].join('\n'))
        );
    }
}

async function handleReviewInteraction(interaction) {
    if (!interaction.isButton() && !interaction.isModalSubmit()) {
        return;
    }

    if (interaction.customId === 'review_open') {
        return handleReviewOpen(interaction);
    }

    if (interaction.customId === 'review_create') {
        return handleReviewCreate(interaction);
    }

    return handleReviewAction(interaction);
}

module.exports = {
    handleReviewInteraction
};
