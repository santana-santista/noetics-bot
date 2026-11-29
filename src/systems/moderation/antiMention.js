
const moderationDatabase = require('./moderationDatabase');

// ==========================================
// ANÁLISE DE MENÇÕES
// ==========================================

function analyzeMessage(message) {
    const config = moderationDatabase.getAllConfig();

    if (!config.system_enabled || !config.anti_mention_enabled) {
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

    const limit = Math.max(
        1,
        Number(config.mention_limit) || 5
    );

    const userMentions = message.mentions.users.size;
    const roleMentions = message.mentions.roles.size;

    const everyoneMention = message.mentions.everyone;

    const totalMentions = userMentions + roleMentions;

    // ======================================
    // @EVERYONE E @HERE
    // ======================================

    if (everyoneMention) {
        return {
            detected: true,
            reason: 'Uso de menção global (@everyone ou @here).',
            type: 'everyone',
            count: totalMentions + 1,
            limit
        };
    }

    // ======================================
    // EXCESSO DE MENÇÕES
    // ======================================

    if (totalMentions > limit) {
        return {
            detected: true,
            reason: 'Excesso de menções em uma única mensagem.',
            type: 'mention_limit',
            userMentions,
            roleMentions,
            count: totalMentions,
            limit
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
