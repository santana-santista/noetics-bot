
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Banco de dados compartilhado do NOETICS
const databaseDirectory = path.join(process.cwd(), 'database');

if (!fs.existsSync(databaseDirectory)) {
    fs.mkdirSync(databaseDirectory, { recursive: true });
}

const db = new Database(
    path.join(databaseDirectory, 'noetics.sqlite')
);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Tabela de associação Discord/Minecraft
db.exec(`
    CREATE TABLE IF NOT EXISTS staff_members (
        discord_id TEXT PRIMARY KEY,
        minecraft_nick TEXT NOT NULL,
        minecraft_uuid TEXT,
        registered_by TEXT NOT NULL,
        registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// Registrar ou atualizar nickname
const registerStaff = db.prepare(`
    INSERT INTO staff_members (
        discord_id,
        minecraft_nick,
        registered_by
    )
    VALUES (?, ?, ?)
    ON CONFLICT(discord_id) DO UPDATE SET
        minecraft_nick = excluded.minecraft_nick,
        minecraft_uuid = NULL,
        registered_by = excluded.registered_by,
        updated_at = CURRENT_TIMESTAMP
`);

// Buscar membro registrado
const getStaff = db.prepare(`
    SELECT *
    FROM staff_members
    WHERE discord_id = ?
`);

// Remover associação
const removeStaff = db.prepare(`
    DELETE FROM staff_members
    WHERE discord_id = ?
`);

function register(discordId, minecraftNick, registeredBy) {
    registerStaff.run(discordId, minecraftNick, registeredBy);
    return getStaff.get(discordId);
}

function find(discordId) {
    return getStaff.get(discordId);
}

function remove(discordId) {
    return removeStaff.run(discordId);
}

function updateUUID(discordId, uuid) {
    return db.prepare(`
        UPDATE staff_members
        SET minecraft_uuid = ?, updated_at = CURRENT_TIMESTAMP
        WHERE discord_id = ?
    `).run(uuid, discordId);
}

module.exports = {
    register,
    find,
    remove,
    updateUUID
};
