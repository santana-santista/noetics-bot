
const moderationDatabase = require('./moderationDatabase');

// ==========================================
// EXPRESSÃO PARA IDENTIFICAR LINKS
// ==========================================

const URL_REGEX =
    /(?:https?:\/\/|www\.)[^\s<]+|(?:discord\.gg\/|discord(?:app)?\.com\/invite\/)[^\s<]+/gi;

// ==========================================
// DOMÍNIOS SUSPEITOS
// ==========================================

const SUSPICIOUS_DOMAINS = [
    'discord-nitro.com',
    'free-nitro.com',
    'discord-gift.com',
    'steamcomunity.com',
    'steancommunity.com',
    'dlscord.com',
    'disc0rd.com'
];

// ==========================================
// EXTRAÇÃO DE LINKS
// ==========================================

function extractLinks(content) {
    if (typeof content !== 'string') return [];

    return content.match(URL_REGEX) || [];
}

// ==========================================
// NORMALIZAÇÃO DE DOMÍNIO
// ==========================================

function getDomain(link) {
    try {
        const normalizedLink = /^https?:\/\//i.test(link)
            ? link
            : `https://${link}`;

        return new URL(normalizedLink).hostname
            .toLowerCase()
            .replace(/^www\./, '');
    } catch {
        return null;
    }
}

// ==========================================
// ANÁLISE DOS LINKS
// ==========================================

function analyzeMessage(message) {
    const config = moderationDatabase.getAllConfig();

    if (!config.system_enabled || !config.anti_link_enabled) {
        return {
            detected: false,
            reason: null,
            links: []
        };
    }

    if (!message.guild || message.author.bot) {
        return {
            detected: false,
            reason: null,
            links: []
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
            reason: null,
            links: []
        };
    }

    const links = extractLinks(message.content);

    if (links.length === 0) {
        return {
            detected: false,
            reason: null,
            links: []
        };
    }

    const suspiciousLinks = [];

    for (const link of links) {
        const domain = getDomain(link);

        if (!domain) continue;

        const suspicious = SUSPICIOUS_DOMAINS.some(
            blockedDomain =>
                domain === blockedDomain ||
                domain.endsWith(`.${blockedDomain}`)
        );

        if (suspicious) {
            suspiciousLinks.push({
                link,
                domain
            });
        }
    }

    if (suspiciousLinks.length > 0) {
        return {
            detected: true,
            reason: 'Divulgação de domínio conhecido por ser suspeito.',
            type: 'suspicious_link',
            links,
            suspiciousLinks
        };
    }

    return {
        detected: false,
        reason: null,
        links
    };
}

module.exports = {
    analyzeMessage,
    extractLinks,
    getDomain
};
