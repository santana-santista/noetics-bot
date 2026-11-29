
const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');

const moderationDatabase = require('../../systems/moderation/moderationDatabase');

const ADMIN_ROLE_ID = '1573888410056134666';
const COORDINATION_ROLE_ID = '1574055515850539038';

const FILTERS = [
    {
        key: 'word_filter_enabled',
        label: 'Filtro de palavras',
        description: 'Detecta palavras proibidas.'
    },
    {
        key: 'anti_spam_enabled',
        label: 'Anti-spam',
        description: 'Detecta mensagens repetidas.'
    },
    {
        key: 'anti_flood_enabled',
        label: 'Anti-flood',
        description: 'Detecta excesso de mensagens.'
    },
    {
        key: 'anti_mention_enabled',
        label: 'Anti-mention',
        description: 'Controla excesso de menções.'
    },
    {
        key: 'anti_link_enabled',
        label: 'Anti-link',
        description: 'Detecta links não autorizados.'
    },
    {
        key: 'toxicity_filter_enabled',
        label: 'Filtro de toxicidade',
        description: 'Detecta ofensas e discriminação.'
    }
];

function hasPermission(interaction) {
    const roles = interaction.member?.roles?.cache;

    return roles?.has(ADMIN_ROLE_ID) ||
        roles?.has(COORDINATION_ROLE_ID);
}

function status(value) {
    return value ? '🟢 Ativado' : '🔴 Desativado';
}

function buildPanel() {
    const config = moderationDatabase.getAllConfig();

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            '# 🛡️ NOETICS — MODERAÇÃO INTELIGENTE\n' +
            'Painel administrativo de proteção do servidor.\n\n' +
            `**Sistema geral:** ${status(config.system_enabled)}`
        )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder()
    );

    let filtersText = '';

    for (const filter of FILTERS) {
        filtersText +=
            `**${filter.label}:** ${status(config[filter.key])}\n` +
            `-# ${filter.description}\n`;
    }

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `## Proteções\n${filtersText}`
        )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder()
    );

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            '## Limites configurados\n' +
            `• Spam: ${config.spam_message_limit} mensagens em ${config.spam_interval_seconds}s\n` +
            `• Flood: ${config.flood_message_limit} mensagens em ${config.flood_interval_seconds}s\n` +
            `• Menções: ${config.mention_limit} por mensagem\n` +
            `• Timeout padrão: ${config.timeout_duration_minutes} minutos`
        )
    );

    const filterMenu = new StringSelectMenuBuilder()
        .setCustomId('moderation_toggle_filter')
        .setPlaceholder('Selecione uma proteção para ativar/desativar')
        .addOptions(
            FILTERS.map(filter => ({
                label: filter.label,
                description: filter.description,
                value: filter.key,
                emoji: config[filter.key] ? '🟢' : '🔴'
            }))
        );

    const systemButton = new ButtonBuilder()
        .setCustomId('moderation_toggle_system')
        .setLabel(
            config.system_enabled
                ? 'Desativar sistema'
                : 'Ativar sistema'
        )
        .setStyle(
            config.system_enabled
                ? ButtonStyle.Danger
                : ButtonStyle.Success
        );

    const refreshButton = new ButtonBuilder()
        .setCustomId('moderation_refresh')
        .setLabel('Atualizar painel')
        .setStyle(ButtonStyle.Secondary);

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(filterMenu)
    );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            systemButton,
            refreshButton
        )
    );

    return container;
}

async function updatePanel(interaction) {
    return interaction.update({
        components: [buildPanel()],
        flags: MessageFlags.IsComponentsV2
    });
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('moderacao')
        .setDescription('Abre o painel da moderação inteligente.'),

    async execute(interaction) {
        if (!hasPermission(interaction)) {
            return interaction.reply({
                content: 'Você não tem permissão para acessar este painel.',
                ephemeral: true
            });
        }

        return interaction.reply({
            components: [buildPanel()],
            flags: MessageFlags.IsComponentsV2,
            ephemeral: true
        });
    },

    async handleInteraction(interaction) {
        if (!hasPermission(interaction)) {
            return interaction.reply({
                content: 'Você não tem permissão para alterar a moderação.',
                ephemeral: true
            });
        }

        const customId = interaction.customId;

        if (customId === 'moderation_refresh') {
            return updatePanel(interaction);
        }

        if (customId === 'moderation_toggle_system') {
            const current = moderationDatabase.getConfig('system_enabled');

            moderationDatabase.setConfig(
                'system_enabled',
                !current
            );

            return updatePanel(interaction);
        }

        if (customId === 'moderation_toggle_filter') {
            const selectedKey = interaction.values[0];

            const allowed = FILTERS.some(
                filter => filter.key === selectedKey
            );

            if (!allowed) {
                return interaction.reply({
                    content: 'Proteção inválida.',
                    ephemeral: true
                });
            }

            const current = moderationDatabase.getConfig(selectedKey);

            moderationDatabase.setConfig(
                selectedKey,
                !current
            );

            return updatePanel(interaction);
        }
    }
};
