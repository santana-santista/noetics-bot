
const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');

const { sendTicketPanel } = require('../../systems/tickets/ticketPanel');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('painel-tickets')
        .setDescription('Publica o painel de abertura de tickets.')
        .setDefaultMemberPermissions(
            PermissionFlagsBits.Administrator
        ),

    async execute(interaction) {
        await interaction.deferReply({
            flags: MessageFlags.Ephemeral |
                MessageFlags.IsComponentsV2
        });

        try {
            await sendTicketPanel(interaction.client);

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder()
                        .setContent(
                            [
                                '# NOETICS — PAINEL PUBLICADO',
                                '',
                                'O painel de abertura de tickets foi enviado com sucesso!',
                                '',
                                'Confira o canal <#1574043158248038573>.'
                            ].join('\n')
                        )
                );

            return interaction.editReply({
                components: [container],
                flags: MessageFlags.Ephemeral |
                    MessageFlags.IsComponentsV2
            });

        } catch (error) {
            console.error(
                '[NOETICS] Erro ao publicar painel de tickets:',
                error
            );

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder()
                        .setContent(
                            [
                                '# NOETICS — ERRO',
                                '',
                                'Não foi possível publicar o painel de tickets.',
                                '',
                                'Verifique as permissões do bot e o ID do canal.'
                            ].join('\n')
                        )
                );

            return interaction.editReply({
                components: [container],
                flags: MessageFlags.Ephemeral |
                    MessageFlags.IsComponentsV2
            });
        }
    }
};
