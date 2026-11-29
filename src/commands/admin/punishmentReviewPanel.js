
const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');

const {
    sendReviewPanel
} = require('../../systems/punishmentReview/reviewPanel');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('painel-revisao')
        .setDescription('Publica o painel de revisão de punições.')
        .setDefaultMemberPermissions(
            PermissionFlagsBits.Administrator
        ),

    async execute(interaction) {
        if (!interaction.memberPermissions.has(
            PermissionFlagsBits.Administrator
        )) {
            const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        '# NOETICS — ACESSO NEGADO\nVocê não tem permissão para utilizar este comando.'
                    )
                );

            return interaction.reply({
                components: [errorContainer],
                flags: MessageFlags.IsComponentsV2 |
                    MessageFlags.Ephemeral
            });
        }

        if (!interaction.channel ||
            !interaction.channel.isTextBased() ||
            !interaction.channel.send) {
            const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        '# NOETICS — ERRO\nEste comando precisa ser utilizado em um canal de texto.'
                    )
                );

            return interaction.reply({
                components: [errorContainer],
                flags: MessageFlags.IsComponentsV2 |
                    MessageFlags.Ephemeral
            });
        }

        try {
            await sendReviewPanel(interaction.channel);

            const successContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent([
                        '# NOETICS — PAINEL PUBLICADO',
                        '',
                        'O painel de revisão de punições foi publicado com sucesso.',
                        '',
                        `**Canal:** ${interaction.channel}`
                    ].join('\n'))
                );

            return interaction.reply({
                components: [successContainer],
                flags: MessageFlags.IsComponentsV2 |
                    MessageFlags.Ephemeral
            });

        } catch (error) {
            console.error(
                '[NOETICS] Erro ao publicar painel de revisão:',
                error
            );

            const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        '# NOETICS — ERRO\nNão foi possível publicar o painel de revisão.'
                    )
                );

            if (interaction.replied || interaction.deferred) {
                return interaction.followUp({
                    components: [errorContainer],
                    flags: MessageFlags.IsComponentsV2 |
                        MessageFlags.Ephemeral
                });
            }

            return interaction.reply({
                components: [errorContainer],
                flags: MessageFlags.IsComponentsV2 |
                    MessageFlags.Ephemeral
            });
        }
    }
};
