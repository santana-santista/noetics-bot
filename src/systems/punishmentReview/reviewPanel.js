
const {
    ContainerBuilder,
    TextDisplayBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');

async function sendReviewPanel(channel) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent([
                '# NOETICS — CENTRAL DE REVISÕES',
                '',
                '## Revisão de punições',
                '',
                'Acredita que recebeu uma punição injusta ou que houve algum equívoco na aplicação de uma penalidade?',
                '',
                'Você pode solicitar uma análise da equipe através deste painel.',
                '',
                '### Como funciona?',
                '',
                '1. Clique no botão abaixo.',
                '2. Preencha o formulário com os dados da punição.',
                '3. Aguarde a criação do seu canal privado.',
                '4. Converse diretamente com a equipe responsável.',
                '',
                '### Informações importantes',
                '',
                '• Informe corretamente seu nick do Minecraft.',
                '• Tenha em mãos o ID da punição.',
                '• Explique detalhadamente o motivo da revisão.',
                '• Envie provas ou evidências, se disponíveis.',
                '',
                'A abertura de uma revisão não garante o cancelamento da punição.',
                '',
                '||NOETICS — Sistema de administração||'
            ].join('\n'))
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('review_open')
                    .setLabel('Solicitar revisão')
                    .setEmoji('📋')
                    .setStyle(ButtonStyle.Primary)
            )
        );

    return channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2
    });
}

module.exports = {
    sendReviewPanel
};
