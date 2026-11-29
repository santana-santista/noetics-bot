
const moderationDatabase = require('./moderationDatabase');

// ==========================================
// ARMAZENAMENTO TEMPORÁRIO
// ==========================================

const userMessages = new Map();

// Limpeza automática dos registros antigos
const CLEANUP_INTERVAL = 60 * 1000;

setInterval(() => {
    const now = Date.now();

    for (const [key, messages] of userMessages.entries()) {
        const recentMessages = messages.filter(
            message => now - message.timestamp < 60 * 1000
        );

        if (recentMessages.length === 0) {
            userMessages.delete(key);
        } else {
            userMessages.set(key, recentMessages);
        }
    }
}, CLEANUP_INTERVAL).unref();

// ==========================================
// NORMALIZAÇÃO
// ==========================================

function normalizeMessage(content) {
    return String(content || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

// ==========================================
// ANÁLISE ANTI-SPAM
// ==========================================

function analyzeMessage(message) {
    const config = moderationDatabase.getAllConfig();

    if (!config.system_enabled || !config.anti_spam_enabled) {
        return {
            detected: false,
            reason: null
        };
    }

    if (!message.guild || message.author.bot) {
        return {
            detected: false,
            reason: null
        };
    }

    const member = message.member;

    if (
        member &&
        member.roles.cache.some(role =>
            config.protected_roles.includes(role.id)
        )
    ) {
        return {
            detected: false,
            reason: null
        };
    }

    const now = Date.now();

    const interval = Math.max(
        1,
        Number(config.spam_interval_seconds) || 5
    ) * 1000;

    const limit = Math.max(
        2,
        Number(config.spam_message_limit) || 5
    );

    const key = `${message.guild.id}:${message.author.id}`;

    const normalizedContent = normalizeMessage(message.content);

    const messages = userMessages.get(key) || [];

    const recentMessages = messages.filter(
        entry => now - entry.timestamp <= interval
    );

    const identicalMessages = recentMessages.filter(
        entry => entry.content === normalizedContent
    );

    const newEntry = {
        content: normalizedContent,
        channelId: message.channel.id,
        timestamp: now
    };

    recentMessages.push(newEntry);

    userMessages.set(key, recentMessages);

    // Excesso de mensagens
    if (recentMessages.length >= limit) {
        return {
            detected: true,
            reason: 'Excesso de mensagens em pouco tempo.',
            count: recentMessages.length,
            limit
        };
    }

    // Mensagens repetidas
    if (identicalMessages.length >= 2) {
        return {
            detected: true,
            reason: 'Envio repetitivo de mensagens idênticas.',
            count: identicalMessages.length + 1
        };
    }

    return {
        detected: false,
        reason: null
    };
}

module.exports = {
    analyzeMessage,
    normalizeMessage
};
