
const {
    ModalBuilder,
    ActionRowBuilder,
    TextInputBuilder,
    TextInputStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');

const {
    getReview,
    claimReview,
    setStatus,
    finalizeReview
} = require('./reviewDatabase');

const TEAM_ROLE_ID = '1574055430055796837';

function response(message) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(message)
        );

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2 |
            MessageFlags.Ephemeral
    };
}

function isStaff(interaction) {
    return interaction.memberPermissions?.has(
        PermissionFlagsBits.Administrator
    ) || interaction.member?.roles?.cache?.has(TEAM_ROLE_ID);
}

function createInfoModal(reviewId) {
    const modal = new ModalBuilder()
        .setCustomId(`review_info:${reviewId}`)
        .setTitle('Solicitar informações');

    const message = new TextInputBuilder()
        .setCustomId('info_message')
        .setLabel('Quais informações são necessárias?')
        .setPlaceholder('Explique o que o jogador precisa esclarecer...')
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(5)
        .setMaxLength(1000)
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(message)
    );

    return modal;
}

function createDecisionModal(reviewId, decision) {
    const isApproved = decision === 'approved';

    const modal = new ModalBuilder()
        .setCustomId(`review_decision:${reviewId}:${decision}`)
        .setTitle(isApproved ? 'Aprovar revisão' : 'Negar revisão');

    const reason = new TextInputBuilder()
        .setCustomId('decision_reason')
        .setLabel('Justificativa da decisão')
        .setPlaceholder('Explique a decisão tomada pela equipe...')
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(10)
        .setMaxLength(1000)
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(reason)
    );

    return modal;
}

async function handleClaim(interaction, reviewId) {
    if (!isStaff(interaction)) {
        return interaction.reply(
            response('Você não possui permissão para assumir revisões.')
        );
    }

    const review = getReview(reviewId);

    if (!review) {
        return interaction.reply(
            response('Esta revisão não foi encontrada.')
        );
    }

    const result = claimReview(reviewId, interaction.user.id);

    if (result.changes === 0) {
        return interaction.reply(
            response('Esta revisão já foi assumida ou não está mais disponível.')
        );
    }

    await interaction.reply(
        response(`Você assumiu a revisão **#${reviewId}** com sucesso.`)
    );

    await interaction.channel.send({
        components: [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent([
                        '# REVISÃO ASSUMIDA',
                        '',
                        `**Responsável:** <@${interaction.user.id}>`,
                        '**Status:** Em análise.'
                    ].join('\n'))
                )
        ],
        flags: MessageFlags.IsComponentsV2
    });
}

async function handleRequestInfo(interaction, reviewId) {
    if (!isStaff(interaction)) {
        return interaction.reply(
            response('Você não possui permissão para solicitar informações.')
        );
    }

    const review = getReview(reviewId);

    if (!review || !['pending', 'in_review', 'waiting_player'].includes(review.status)) {
        return interaction.reply(
            response('Esta revisão não está disponível para novas solicitações.')
        );
    }

    if (review.staff_id && review.staff_id !== interaction.user.id &&
        !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply(
            response('Somente o responsável pela revisão ou um administrador pode solicitar informações.')
        );
    }

    return interaction.showModal(createInfoModal(reviewId));
}

async function handleInfoSubmit(interaction, reviewId) {
    if (!isStaff(interaction)) {
        return interaction.reply(
            response('Você não possui permissão para realizar esta ação.')
        );
    }

    const review = getReview(reviewId);

    if (!review || !['pending', 'in_review', 'waiting_player'].includes(review.status)) {
        return interaction.reply(
            response('Esta revisão não está mais disponível.')
        );
    }

    if (review.staff_id && review.staff_id !== interaction.user.id &&
        !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply(
            response('Somente o responsável pela revisão ou um administrador pode solicitar informações.')
        );
    }

    const message = interaction.fields
        .getTextInputValue('info_message')
        .trim();

    setStatus(reviewId, 'waiting_player');

    await interaction.reply(
        response('Sua solicitação de informações foi enviada ao jogador.')
    );

    await interaction.channel.send({
        components: [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent([
                        '# NOETICS — INFORMAÇÕES SOLICITADAS',
                        '',
                        `**Solicitado por:** <@${interaction.user.id}>`,
                        '',
                        message,
                        '',
                        'O jogador deve responder diretamente neste canal.'
                    ].join('\n'))
                )
        ],
        flags: MessageFlags.IsComponentsV2
    });
}

async function handleDecisionButton(interaction, reviewId, decision) {
    if (!isStaff(interaction)) {
        return interaction.reply(
            response('Você não possui permissão para decidir esta revisão.')
        );
    }

    const review = getReview(reviewId);

    if (!review || !['pending', 'in_review', 'waiting_player'].includes(review.status)) {
        return interaction.reply(
            response('Esta revisão já foi encerrada ou não existe.')
        );
    }

    if (review.staff_id && review.staff_id !== interaction.user.id &&
        !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply(
            response('Somente o responsável pela revisão ou um administrador pode tomar a decisão final.')
        );
    }

    return interaction.showModal(
        createDecisionModal(reviewId, decision)
    );
}

async function handleDecisionSubmit(interaction, reviewId, decision) {
    if (!isStaff(interaction)) {
        return interaction.reply(
            response('Você não possui permissão para finalizar esta revisão.')
        );
    }

    const review = getReview(reviewId);

    if (!review || !['pending', 'in_review', 'waiting_player'].includes(review.status)) {
        return interaction.reply(
            response('Esta revisão já foi encerrada ou não existe.')
        );
    }

    if (review.staff_id && review.staff_id !== interaction.user.id &&
        !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply(
            response('Somente o responsável pela revisão ou um administrador pode finalizar esta revisão.')
        );
    }

    const reason = interaction.fields
        .getTextInputValue('decision_reason')
        .trim();

    const result = finalizeReview(
        reviewId,
        interaction.user.id,
        decision,
        reason
    );

    if (result.changes === 0) {
        return interaction.reply(
            response('Não foi possível finalizar esta revisão. Ela pode já ter sido encerrada.')
        );
    }

    const approved = decision === 'approved';

    await interaction.reply(
        response(`A revisão **#${reviewId}** foi ${approved ? 'aprovada' : 'negada'} com sucesso.`)
    );

    await interaction.channel.send({
        components: [
            new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent([
                        `# REVISÃO ${approved ? 'APROVADA' : 'NEGADA'}`,
                        '',
                        `**Responsável:** <@${interaction.user.id}>`,
                        `**Jogador:** <@${review.user_id}>`,
                        '',
                        '## Justificativa',
                        reason,
                        '',
                        'Esta revisão foi encerrada. A decisão foi registrada no sistema NOETICS.'
                    ].join('\n'))
                )
        ],
        flags: MessageFlags.IsComponentsV2
    });

    await interaction.channel.permissionOverwrites.edit(
        review.user_id,
        {
            SendMessages: false
        }
    );

    await interaction.channel.setName(
        `encerrada-${String(reviewId).padStart(4, '0')}`
    );
}

async function handleReviewAction(interaction) {
    const parts = interaction.customId.split(':');
    const action = parts[0];
    const reviewId = Number(parts[1]);

    if (!Number.isInteger(reviewId) || reviewId <= 0) {
        return interaction.reply(
            response('Identificador de revisão inválido.')
        );
    }

    if (action === 'review_claim') {
        return handleClaim(interaction, reviewId);
    }

    if (action === 'review_request_info') {
        return handleRequestInfo(interaction, reviewId);
    }

    if (action === 'review_info') {
        return handleInfoSubmit(interaction, reviewId);
    }

    if (action === 'review_approve') {
        return handleDecisionButton(interaction, reviewId, 'approved');
    }

    if (action === 'review_deny') {
        return handleDecisionButton(interaction, reviewId, 'denied');
    }

    if (action === 'review_decision') {
        const decision = parts[2];

        if (!['approved', 'denied'].includes(decision)) {
            return interaction.reply(
                response('Decisão inválida.')
            );
        }

        return handleDecisionSubmit(interaction, reviewId, decision);
    }
}

module.exports = {
    handleReviewAction
};
