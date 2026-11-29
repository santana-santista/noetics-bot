
const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    MessageFlags
} = require('discord.js');

const ticketDatabase = require('../../systems/tickets/ticketDatabase');

const ADMIN_ROLE_ID = '1573888410056134666';
const COORDINATION_ROLE_ID = '1574055515850539038';

const TEAM_ROLE_IDS = [
    '1574055430055796837',
    '1574055515850539038',
    '1574055014941597828',
    '1574056344883822593',
    '1574055110362009661',
    '1574054966497386666'
];

const VALID_PERIODS = ['7', '30', '90', 'all'];

const data = new SlashCommandBuilder()
    .setName('painel-staff')
    .setDescription('Visualiza suas estatísticas de desempenho.');

function hasRole(member, roleId) {
    return member.roles.cache.has(roleId);
}

function canViewAll(member) {
    return (
        hasRole(member, ADMIN_ROLE_ID) ||
        hasRole(member, COORDINATION_ROLE_ID)
    );
}

function isStaff(member) {
    return (
        canViewAll(member) ||
        TEAM_ROLE_IDS.some(roleId => hasRole(member, roleId))
    );
}

function formatDuration(seconds) {
    if (!seconds || seconds <= 0) return 'Sem dados';

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) return `${hours}h ${minutes}min`;

    return `${minutes}min`;
}

function formatStars(value) {
    const rating = Number(value || 0);

    if (rating <= 0) return 'Sem avaliações';

    return `${rating.toFixed(2)} / 5 ⭐`;
}

function createPerformanceContainer(stats, period, member) {
    const periodNames = {
        '7': 'Últimos 7 dias',
        '30': 'Últimos 30 dias',
        '90': 'Últimos 90 dias',
        'all': 'Todo o período'
    };

    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent([
                '# NOETICS — DESEMPENHO STAFF',
                '',
                `**Integrante:** <@${member.id}>`,
                `**Período:** ${periodNames[period]}`,
                '',
                '## Indicadores',
                '',
                `**Atendimentos encerrados:** ${stats.totalClosed ?? 0}`,
                `**Atendimentos avaliados:** ${stats.totalEvaluated ?? 0}`,
                `**Sucessos (4–5 estrelas):** ${stats.successes ?? 0}`,
                `**Insatisfação (1–2 estrelas):** ${stats.dissatisfied ?? 0}`,
                `**Avaliações neutras (3 estrelas):** ${stats.neutral ?? 0}`,
                '',
                '## Qualidade do atendimento',
                '',
                `**Média:** ${formatStars(stats.averageRating)}`,
                `**Taxa de sucesso:** ${Number(stats.successRate || 0).toFixed(2)}%`,
                `**Taxa de insatisfação:** ${Number(stats.dissatisfactionRate || 0).toFixed(2)}%`,
                '',
                '## Tempo de atendimento',
                '',
                `**Tempo médio:** ${formatDuration(stats.averageServiceSeconds)}`,
                '',
                '-# Estatísticas calculadas com base nos registros do sistema de tickets.'
            ].join('\n'))
        );

    return container;
}

function createPeriodMenu(currentPeriod, targetUserId) {
    const menu = new StringSelectMenuBuilder()
        .setCustomId(`staffperf_period:${targetUserId}`)
        .setPlaceholder('Selecionar período')
        .addOptions(
            {
                label: 'Últimos 7 dias',
                value: '7',
                default: currentPeriod === '7'
            },
            {
                label: 'Últimos 30 dias',
                value: '30',
                default: currentPeriod === '30'
            },
            {
                label: 'Últimos 90 dias',
                value: '90',
                default: currentPeriod === '90'
            },
            {
                label: 'Todo o período',
                value: 'all',
                default: currentPeriod === 'all'
            }
        );

    return new ActionRowBuilder().addComponents(menu);
}

async function updatePerformance(interaction, targetMember, period) {
    const stats = ticketDatabase.getStaffStatistics(
        targetMember.id,
        period === 'all' ? null : Number(period)
    );

    await interaction.update({
        components: [
            createPerformanceContainer(stats, period, targetMember),
            createPeriodMenu(period, targetMember.id)
        ],
        flags: MessageFlags.IsComponentsV2
    });
}

async function execute(interaction) {
    if (!interaction.inGuild()) {
        return interaction.reply({
            content: 'Este comando só pode ser utilizado no servidor.',
            flags: MessageFlags.Ephemeral
        });
    }

    const member = await interaction.guild.members.fetch(
        interaction.user.id
    );

    if (!isStaff(member)) {
        return interaction.reply({
            content: 'Você não possui autorização para acessar este painel.',
            flags: MessageFlags.Ephemeral
        });
    }

    const stats = ticketDatabase.getStaffStatistics(member.id, null);

    return interaction.reply({
        components: [
            createPerformanceContainer(stats, 'all', member),
            createPeriodMenu('all', member.id)
        ],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
    });
}

async function handleInteraction(interaction) {
    if (!interaction.isStringSelectMenu()) return false;

    if (!interaction.customId.startsWith('staffperf_period:')) {
        return false;
    }

    const targetUserId = interaction.customId.split(':')[1];
    const selectedPeriod = interaction.values[0];

    if (!VALID_PERIODS.includes(selectedPeriod)) {
        await interaction.reply({
            content: 'Período inválido.',
            flags: MessageFlags.Ephemeral
        });

        return true;
    }

    if (!interaction.inGuild()) {
        await interaction.reply({
            content: 'Este painel só funciona dentro do servidor.',
            flags: MessageFlags.Ephemeral
        });

        return true;
    }

    const member = await interaction.guild.members.fetch(
        interaction.user.id
    );

    if (!isStaff(member)) {
        await interaction.reply({
            content: 'Você não possui autorização para acessar este painel.',
            flags: MessageFlags.Ephemeral
        });

        return true;
    }

    if (
        targetUserId !== interaction.user.id &&
        !canViewAll(member)
    ) {
        await interaction.reply({
            content: 'Você só pode consultar suas próprias estatísticas.',
            flags: MessageFlags.Ephemeral
        });

        return true;
    }

    const targetMember = await interaction.guild.members.fetch(
        targetUserId
    ).catch(() => null);

    if (!targetMember) {
        await interaction.reply({
            content: 'Não foi possível localizar o integrante.',
            flags: MessageFlags.Ephemeral
        });

        return true;
    }

    await updatePerformance(
        interaction,
        targetMember,
        selectedPeriod
    );

    return true;
}

module.exports = {
    data,
    execute,
    handleInteraction
};
