
const {
    ChannelType,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');

const REVIEW_CATEGORY_ID = '1574042914408108233';
const TEAM_ROLE_ID = '1574055430055796837';

async function createReviewChannel(guild, review) {
    const botMember = await guild.members.fetchMe();

    const player = await guild.members.fetch(review.user_id).catch(() => null);

    if (!player) {
        throw new Error('O jogador não está mais no servidor.');
    }

    const category = await guild.channels.fetch(REVIEW_CATEGORY_ID);

    if (!category || category.type !== ChannelType.GuildCategory) {
        throw new Error('A categoria de revisões não foi encontrada.');
    }

    const evidence = JSON.parse(review.evidence || '[]');

    const evidenceText = evidence.length
        ? evidence.map((url, index) => `**${index + 1}.** ${url}`).join('\n')
        : 'Nenhuma prova fornecida.';

    const channel = await guild.channels.create({
        name: `revisao-${String(review.id).padStart(4, '0')}`,
        type: ChannelType.GuildText,
        parent: REVIEW_CATEGORY_ID,
        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel]
            },
            {
                id: player.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.AttachFiles,
                    PermissionFlagsBits.EmbedLinks
                ]
            },
            {
                id: TEAM_ROLE_ID,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.AttachFiles,
                    PermissionFlagsBits.EmbedLinks
                ]
            },
            {
                id: botMember.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageChannels,
                    PermissionFlagsBits.ManageMessages
                ]
            }
        ]
    });

    try {
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent([
                    '# NOETICS — REVISÃO DE PUNIÇÃO',
                    '',
                    `**Revisão:** #${review.id}`,
                    `**Jogador:** <@${review.user_id}>`,
                    `**Nick:** ${review.minecraft_nick}`,
                    `**ID da punição:** ${review.punishment_id}`,
                    `**Tipo:** ${review.punishment_type}`,
                    '',
                    '## Justificativa',
                    review.reason,
                    '',
                    '## Provas',
                    evidenceText,
                    '',
                    '## Status',
                    'Aguardando um membro da equipe assumir a revisão.',
                    '',
                    'A comunicação deverá ocorrer diretamente neste canal.'
                ].join('\n'))
            )
            .addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`review_claim:${review.id}`)
                        .setLabel('Assumir revisão')
                        .setEmoji('👤')
                        .setStyle(ButtonStyle.Primary),

                    new ButtonBuilder()
                        .setCustomId(`review_request_info:${review.id}`)
                        .setLabel('Solicitar informações')
                        .setEmoji('📝')
                        .setStyle(ButtonStyle.Secondary),

                    new ButtonBuilder()
                        .setCustomId(`review_approve:${review.id}`)
                        .setLabel('Aprovar')
                        .setEmoji('✅')
                        .setStyle(ButtonStyle.Success),

                    new ButtonBuilder()
                        .setCustomId(`review_deny:${review.id}`)
                        .setLabel('Negar')
                        .setEmoji('❌')
                        .setStyle(ButtonStyle.Danger)
                )
            );

        await channel.send({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });

        return channel;

    } catch (error) {
        await channel.delete().catch(() => null);
        throw error;
    }
}

module.exports = { createReviewChannel };
