
const ticketDatabase = require('../tickets/ticketDatabase');

const db = ticketDatabase.getDatabase();

// ==========================================
// CRIAÇÃO DAS TABELAS
// ==========================================

db.exec(`
    CREATE TABLE IF NOT EXISTS moderation_config (
        config_key TEXT PRIMARY KEY,
        config_value TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS moderation_infraction (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        moderator_id TEXT,
        infraction_type TEXT NOT NULL,
        reason TEXT NOT NULL,
        message_content TEXT,
        punishment TEXT,
        duration INTEGER,
        created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS moderation_words (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        word TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL DEFAULT 'general',
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_moderation_user
    ON moderation_infraction(user_id);

    CREATE INDEX IF NOT EXISTS idx_moderation_guild
    ON moderation_infraction(guild_id);

    CREATE INDEX IF NOT EXISTS idx_moderation_date
    ON moderation_infraction(created_at);
`);

// ==========================================
// CONFIGURAÇÕES PADRÃO
// ==========================================

const defaultConfig = {
    system_enabled: false,
    word_filter_enabled: false,
    anti_spam_enabled: false,
    anti_flood_enabled: false,
    anti_mention_enabled: false,
    anti_link_enabled: false,
    toxicity_filter_enabled: false,

    spam_message_limit: 5,
    spam_interval_seconds: 5,

    flood_message_limit: 5,
    flood_interval_seconds: 3,

    mention_limit: 5,

    timeout_duration_minutes: 10,

    protected_roles: [
        '1573888410056134666',
        '1574055515850539038'
    ]
};

const insertConfig = db.prepare(`
    INSERT OR IGNORE INTO moderation_config
    (config_key, config_value, updated_at)
    VALUES (?, ?, ?)
`);

const insertDefaults = db.transaction(() => {
    for (const [key, value] of Object.entries(defaultConfig)) {
        insertConfig.run(
            key,
            JSON.stringify(value),
            new Date().toISOString()
        );
    }
});

insertDefaults();

// ==========================================
// CONFIGURAÇÕES
// ==========================================

function getConfig(key) {
    const result = db.prepare(`
        SELECT config_value
        FROM moderation_config
        WHERE config_key = ?
    `).get(key);

    if (!result) return null;

    try {
        return JSON.parse(result.config_value);
    } catch {
        return result.config_value;
    }
}

function getAllConfig() {
    const rows = db.prepare(`
        SELECT config_key, config_value
        FROM moderation_config
    `).all();

    const config = {};

    for (const row of rows) {
        try {
            config[row.config_key] = JSON.parse(row.config_value);
        } catch {
            config[row.config_key] = row.config_value;
        }
    }

    return config;
}

function setConfig(key, value) {
    db.prepare(`
        INSERT INTO moderation_config
        (config_key, config_value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(config_key)
        DO UPDATE SET
            config_value = excluded.config_value,
            updated_at = excluded.updated_at
    `).run(
        key,
        JSON.stringify(value),
        new Date().toISOString()
    );

    return true;
}

// ==========================================
// PALAVRAS BLOQUEADAS
// ==========================================

function addWord(word, category = 'general') {
    return db.prepare(`
        INSERT INTO moderation_words
        (word, category, enabled, created_at)
        VALUES (?, ?, 1, ?)
    `).run(
        word.toLowerCase().trim(),
        category,
        new Date().toISOString()
    );
}

function removeWord(id) {
    return db.prepare(`
        DELETE FROM moderation_words
        WHERE id = ?
    `).run(id);
}

function getWords(enabledOnly = false) {
    if (enabledOnly) {
        return db.prepare(`
            SELECT *
            FROM moderation_words
            WHERE enabled = 1
            ORDER BY category, word
        `).all();
    }

    return db.prepare(`
        SELECT *
        FROM moderation_words
        ORDER BY category, word
    `).all();
}

// ==========================================
// REGISTRO DE INFRAÇÕES
// ==========================================

function addInfraction(data) {
    const result = db.prepare(`
        INSERT INTO moderation_infraction (
            guild_id,
            user_id,
            moderator_id,
            infraction_type,
            reason,
            message_content,
            punishment,
            duration,
            created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        data.guild_id,
        data.user_id,
        data.moderator_id || null,
        data.infraction_type,
        data.reason,
        data.message_content || null,
        data.punishment || 'none',
        data.duration || null,
        new Date().toISOString()
    );

    return result.lastInsertRowid;
}

// ==========================================
// HISTÓRICO DE INFRAÇÕES
// ==========================================

function getUserInfractions(guildId, userId) {
    return db.prepare(`
        SELECT *
        FROM moderation_infraction
        WHERE guild_id = ? AND user_id = ?
        ORDER BY created_at DESC
    `).all(guildId, userId);
}

// ==========================================
// ESTATÍSTICAS
// ==========================================

function getStatistics(guildId) {
    return db.prepare(`
        SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN punishment = 'WARN' THEN 1 ELSE 0 END) AS warnings,
            SUM(CASE WHEN punishment = 'TIMEOUT' THEN 1 ELSE 0 END) AS timeouts,
            SUM(CASE WHEN punishment = 'BAN' THEN 1 ELSE 0 END) AS bans,
            SUM(CASE WHEN punishment = 'KICK' THEN 1 ELSE 0 END) AS kicks
        FROM moderation_infraction
        WHERE guild_id = ?
    `).get(guildId);
}

module.exports = {
    getConfig,
    getAllConfig,
    setConfig,
    addWord,
    removeWord,
    getWords,
    addInfraction,
    getUserInfractions,
    getStatistics
};
