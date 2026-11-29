
const {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    MessageFlags
} = require('discord.js');

const MODERATION_LOG_CHANNEL_ID = '1574046981800730744';

// ==========================================
// FORMATAR DATA
// ==========================================

function formatDate(date = new Date()) {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'medium',
        timeZone: 'America/Sao_Paulo'
    }).format(date);
}

// ==========================================
// LIMITAR TEXTO
// ==========================================

function truncate(text, limit = 900) {
    if (!text) return 'Nenhum conteúdo disponível.';

    const safeText = String(text)
        .replace(/@/g, '@\u200b');

    if (safeText.length <= limit) {
        return safeText;
    }

    return `${safeText.slice(0, limit)}...`;
}

// ==========================================
// NOMES DOS FILTROS
// ==========================================

function getFilterName(type) {
    const names = {
        word_filter: 'Filtro de palavras',
        anti_spam: 'Anti-Spam',
        anti_flood: 'Anti-Flood',
        anti_mention: 'Anti-Menção',
        anti_link: 'Anti-Link',
        toxicity_filter: 'Filtro de toxicidade'
    };

    return names[type] || type;
}

// ==========================================
// CONSTRUIR LOG
// ==========================================

function buildLog(message, detection) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                '# NOETICS — DETECÇÃO DE MODERAÇÃO'
            )
        )
        .addSeparatorComponents(
            new SeparatorBuilder()
        )
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `**Membro:** ${message.author.tag}\n` +
                `**ID:** \`${message.author.id}\`\n` +
                `**Canal:** <#${message.channel.id}>\n` +
                `**Filtro:** ${getFilterName(detection.type)}`
            )
        )
        .addSeparatorComponents(
            new SeparatorBuilder()
        )
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `**Motivo:** ${detection.reason}\n\n` +
                `**Mensagem identificada:**\n` +
                `\`\`\`\n${truncate(message.content, 900)}\n\`\`\``
            )
        )
        .addSeparatorComponents(
            new SeparatorBuilder()
        )
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `**Data:** ${formatDate()}\n` +
                '**Punição:** Nenhuma (modo de observação)\n' +
                `**Mensagem:** \`${message.id}\``
            )
        );

    return container;
}

// ==========================================
// ENVIAR LOG
// ==========================================

async function logDetection(client, message, detection) {
    const channel = await client.channels.fetch(LOG_CHANNEL_ID)
        .catch(() => null);

    if (!channel || !channel.isTextBased()) {
        console.error(
            '[NOETICS MODERATION] Canal de logs não encontrado ou inválido.'
        );
        return false;
    }

    const container = buildLog(message, detection);

    await channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: {
            parse: []
        }
    });

    return true;
}

// ==========================================
// EXPORTAÇÕES
// ==========================================

module.exports = {
    logDetection,
    buildLog,
    getFilterName
};
