
const moderationDatabase = require('./moderationDatabase');

// ==========================================
// NORMALIZAÇÃO DE TEXTO
// ==========================================

function normalizeText(text) {
    if (typeof text !== 'string') return '';

    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/0/g, 'o')
        .replace(/1/g, 'i')
        .replace(/3/g, 'e')
        .replace(/4/g, 'a')
        .replace(/5/g, 's')
        .replace(/7/g, 't')
        .replace(/@/g, 'a')
        .replace(/\$/g, 's')
        .replace(/[^a-z0-9]/g, '');
}

// ==========================================
// PREPARAÇÃO DE PALAVRAS
// ==========================================

function getNormalizedWords() {
    const words = moderationDatabase.getWords(true);

    return words
        .map(word => ({
            original: word.word,
            normalized: normalizeText(word.word),
            category: word.category
        }))
        .filter(word => word.normalized.length > 0);
}

// ==========================================
// ANÁLISE DA MENSAGEM
// ==========================================

function analyzeMessage(content) {
    if (typeof content !== 'string' || !content.trim()) {
        return {
            detected: false,
            matches: [],
            categories: []
        };
    }

    const normalizedMessage = normalizeText(content);
    const words = getNormalizedWords();

    const matches = [];

    for (const word of words) {
        if (!normalizedMessage.includes(word.normalized)) {
            continue;
        }

        matches.push({
            word: word.original,
            category: word.category
        });
    }

    const categories = [
        ...new Set(matches.map(match => match.category))
    ];

    return {
        detected: matches.length > 0,
        matches,
        categories
    };
}

// ==========================================
// VERIFICAÇÃO SIMPLES
// ==========================================

function containsBlockedWord(content) {
    return analyzeMessage(content).detected;
}

module.exports = {
    normalizeText,
    analyzeMessage,
    containsBlockedWord
};
