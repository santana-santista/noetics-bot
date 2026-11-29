
const {
    ChannelType,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');

const TEAM_ROLE_ID = '1574055430055796837';
const TICKET_CATEGORY_ID = '1574042914408108233';

async function createTicketChannel(guild, ticket) {

    const botMember = guild.members.me;

    if (!botMember) {
        throw new Error('[TICKETS] Não foi possível localizar o membro do bot.');
    }

    const category = await guild.channels.fetch(TICKET_CATEGORY_ID);

    if (!category || category.type !== ChannelType.GuildCategory) {
        throw new Error('[TICKETS] Categoria de tickets inválida.');
    }

    const channel = await guild.channels.create({
        name: `ticket-${String(ticket.id).padStart(4, '0')}`,
        type: ChannelType.GuildText,
        parent: category.id,

        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                deny: [
                    PermissionFlagsBits.ViewChannel
                ]
            },
            {
                id: TEAM_ROLE_ID,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            },
            {
                id: botMember.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageChannels
                ]
            }
        ],

        reason: `Ticket #${ticket.id} criado pelo NOETICS`
    });

    try {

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
                            `**ID do usuário:** ${ticket.user_id}`,
                            '',
                            'A equipe pode assumir este atendimento utilizando o botão abaixo.',
                            '',
                            'Após assumir, a comunicação com o usuário será realizada por mensagens privadas.'
                        ].join('\n')
                    )
            )
            .addSeparatorComponents(
                new SeparatorBuilder()
            )
            .addActionRowComponents(
                new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId(`ticket_claim:${ticket.id}`)
                            .setLabel('Assumir atendimento')
                            .setStyle(ButtonStyle.Success),

                        new ButtonBuilder()
                            .setCustomId(`ticket_close:${ticket.id}`)
                            .setLabel('Encerrar ticket')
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

module.exports = {
    createTicketChannel
};
