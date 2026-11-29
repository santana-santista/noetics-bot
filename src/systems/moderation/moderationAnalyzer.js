
const moderationDatabase = require('./moderationDatabase');

const wordFilter = require('./wordFilter');
const antiSpam = require('./antiSpam');
const antiFlood = require('./antiFlood');
const antiMention = require('./antiMention');
const antiLink = require('./antiLink');
const toxicityFilter = require('./toxicityFilter');

// ==========================================
// ANALISADOR CENTRAL
// ==========================================

function analyzeMessage(message) {
    const config = moderationDatabase.getAllConfig();

    if (!config.system_enabled) {
        return {
            detected: false,
            results: [],
            message: 'Sistema de moderação desativado.'
        };
    }

    if (
        !message.guild ||
        !message.author ||
        message.author.bot
    ) {
        return {
            detected: false,
            results: []
        };
    }

    const member = message.member;

    // ======================================
    // CARGOS PROTEGIDOS
    // ======================================

    if (
        member &&
        member.roles.cache.some(role =>
            config.protected_roles.includes(role.id)
        )
    ) {
        return {
            detected: false,
            protected: true,
            results: []
        };
    }

    const results = [];

    // ======================================
    // FILTRO DE PALAVRAS
    // ======================================

    if (config.word_filter_enabled) {
        const analysis = wordFilter.analyzeMessage(
            message.content
        );

        if (analysis.detected) {
            results.push({
                type: 'word_filter',
                reason: 'Palavra bloqueada detectada.',
                details: analysis
            });
        }
    }

    // ======================================
    // ANTI-SPAM
    // ======================================

    const spamAnalysis = antiSpam.analyzeMessage(message);

    if (spamAnalysis.detected) {
        results.push({
            type: 'anti_spam',
            reason: spamAnalysis.reason,
            details: spamAnalysis
        });
    }

    // ======================================
    // ANTI-FLOOD
    // ======================================

    const floodAnalysis = antiFlood.analyzeMessage(message);

    if (floodAnalysis.detected) {
        results.push({
            type: 'anti_flood',
            reason: floodAnalysis.reason,
            details: floodAnalysis
        });
    }

    // ======================================
    // ANTI-MENÇÃO
    // ======================================

    const mentionAnalysis = antiMention.analyzeMessage(message);

    if (mentionAnalysis.detected) {
        results.push({
            type: 'anti_mention',
            reason: mentionAnalysis.reason,
            details: mentionAnalysis
        });
    }

    // ======================================
    // ANTI-LINK
    // ======================================

    const linkAnalysis = antiLink.analyzeMessage(message);

    if (linkAnalysis.detected) {
        results.push({
            type: 'anti_link',
            reason: linkAnalysis.reason,
            details: linkAnalysis
        });
    }

    // ======================================
    // FILTRO DE TOXICIDADE
    // ======================================

    const toxicityAnalysis = toxicityFilter.analyzeMessage(
        message.content
    );

    if (toxicityAnalysis.detected) {
        results.push({
            type: 'toxicity_filter',
            reason: toxicityAnalysis.reason,
            details: toxicityAnalysis
        });
    }

    return {
        detected: results.length > 0,
        protected: false,
        results,
        totalDetections: results.length,
        userId: message.author.id,
        guildId: message.guild.id,
        channelId: message.channel.id,
        messageId: message.id,
        analyzedAt: new Date().toISOString()
    };
}

module.exports = {
    analyzeMessage
};
