
const moderationDatabase = require('./moderationDatabase');
const wordFilter = require('./wordFilter');

// ==========================================
// PADRÕES DE AMEAÇAS EXPLÍCITAS
// ==========================================

const THREAT_PATTERNS = [
    /\b(vou|iremos|vamos)\s+(te\s+)?(matar|machucar|agredir)\b/i,
    /\b(vou|iremos|vamos)\s+(acabar|terminar)\s+com\s+voce\b/i,
    /\b(vou)\s+(te\s+)?(pegar|encontrar)\s+e\s+(matar|bater)\b/i
];

// ==========================================
// PADRÕES DE AGRESSIVIDADE
// ==========================================

const AGGRESSION_PATTERNS = [
    /\b(cala\s+a\s+boca|vai\s+se\s+foder|vai\s+tomar\s+no)\b/i,
    /\b(lixo|inutil|desgracado|idiota)\b/i
];

// ==========================================
// ANÁLISE DE TOXICIDADE
// ==========================================

function analyzeMessage(content) {
    const config = moderationDatabase.getAllConfig();

    if (!config.system_enabled || !config.toxicity_filter_enabled) {
        return {
            detected: false,
            score: 0,
            categories: [],
            reason: null
        };
    }

    if (typeof content !== 'string' || !content.trim()) {
        return {
            detected: false,
            score: 0,
            categories: [],
            reason: null
        };
    }

    let score = 0;
    const categories = [];

    // ======================================
    // PALAVRAS CADASTRADAS
    // ======================================

    const wordAnalysis = wordFilter.analyzeMessage(content);

    if (wordAnalysis.detected) {
        score += Math.min(
            wordAnalysis.matches.length * 20,
            60
        );

        categories.push(...wordAnalysis.categories);
    }

    // ======================================
    // AMEAÇAS
    // ======================================

    const hasThreat = THREAT_PATTERNS.some(pattern =>
        pattern.test(content)
    );

    if (hasThreat) {
        score += 50;
        categories.push('ameaça');
    }

    // ======================================
    // AGRESSIVIDADE
    // ======================================

    const aggressionMatches = AGGRESSION_PATTERNS.filter(
        pattern => pattern.test(content)
    );

    if (aggressionMatches.length > 0) {
        score += aggressionMatches.length * 15;
        categories.push('agressividade');
    }

    // ======================================
    // TEXTO EXCESSIVAMENTE EM CAIXA ALTA
    // ======================================

    const letters = content.match(/[a-zA-ZÀ-ÿ]/g) || [];
    const uppercase = content.match(/[A-ZÀ-Ý]/g) || [];

    if (
        letters.length >= 10 &&
        uppercase.length / letters.length >= 0.8
    ) {
        score += 10;
        categories.push('caixa_alta_excessiva');
    }

    score = Math.min(score, 100);

    return {
        detected: score >= 30,
        score,
        categories: [...new Set(categories)],
        reason: score >= 30
            ? 'Mensagem potencialmente tóxica.'
            : null
    };
}

module.exports = {
    analyzeMessage
};
