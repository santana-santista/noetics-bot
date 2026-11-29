
const moderationDatabase = require('./moderationDatabase');

const userMessages = new Map();

const CLEANUP_INTERVAL = 60 * 1000;

// ==========================================
// LIMPEZA DE REGISTROS
// ==========================================

setInterval(() => {
    const now = Date.now();

    for (const [key, timestamps] of userMessages.entries()) {
        const recent = timestamps.filter(
            timestamp => now - timestamp < 60 * 1000
        );

        if (recent.length === 0) {
            userMessages.delete(key);
        } else {
            userMessages.set(key, recent);
        }
    }
}, CLEANUP_INTERVAL).unref();

// ==========================================
// ANÁLISE ANTI-FLOOD
// ==========================================

function analyzeMessage(message) {
    const config = moderationDatabase.getAllConfig();

    if (!config.system_enabled || !config.anti_flood_enabled) {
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

    const interval = Math.max(
        1,
        Number(config.flood_interval_seconds) || 3
    ) * 1000;

    const limit = Math.max(
        2,
        Number(config.flood_message_limit) || 5
    );

    const now = Date.now();
    const key = `${message.guild.id}:${message.author.id}`;

    const timestamps = userMessages.get(key) || [];

    const recent = timestamps.filter(
        timestamp => now - timestamp <= interval
    );

    recent.push(now);
    userMessages.set(key, recent);

    if (recent.length >= limit) {
        return {
            detected: true,
            reason: 'Envio excessivo de mensagens em curto intervalo.',
            count: recent.length,
            limit,
            intervalSeconds: interval / 1000
        };
    }

    return {
        detected: false,
        reason: null
    };
}

module.exports = {
    analyzeMessage
};
