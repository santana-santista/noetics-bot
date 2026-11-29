
const Database = require('better-sqlite3');
const path = require('node:path');

const databasePath = path.resolve(
    __dirname,
    '../../../database/noetics.sqlite'
);

const db = new Database(databasePath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
    CREATE TABLE IF NOT EXISTS punishment_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        channel_id TEXT,
        minecraft_nick TEXT NOT NULL,
        punishment_id TEXT NOT NULL,
        punishment_type TEXT NOT NULL,
        reason TEXT NOT NULL,
        evidence TEXT,
        status TEXT NOT NULL DEFAULT 'pending'
            CHECK (
                status IN (
                    'pending',
                    'in_review',
                    'waiting_player',
                    'approved',
                    'denied'
                )
            ),
        staff_id TEXT,
        decision_reason TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        closed_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_reviews_user
    ON punishment_reviews(user_id);

    CREATE INDEX IF NOT EXISTS idx_reviews_channel
    ON punishment_reviews(channel_id);

    CREATE INDEX IF NOT EXISTS idx_reviews_status
    ON punishment_reviews(status);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_active_punishment
    ON punishment_reviews(user_id, guild_id, punishment_id)
    WHERE status IN ('pending', 'in_review', 'waiting_player');
`);

function createReview(data) {
    const now = Date.now();

    const insert = db.prepare(`
        INSERT INTO punishment_reviews (
            user_id,
            guild_id,
            minecraft_nick,
            punishment_id,
            punishment_type,
            reason,
            evidence,
            created_at,
            updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = insert.run(
        data.userId,
        data.guildId,
        data.minecraftNick,
        data.punishmentId,
        data.punishmentType,
        data.reason,
        JSON.stringify(data.evidence || []),
        now,
        now
    );

    return getReview(result.lastInsertRowid);
}

function getReview(reviewId) {
    return db.prepare(`
        SELECT *
        FROM punishment_reviews
        WHERE id = ?
    `).get(reviewId);
}

function getReviewByChannel(channelId) {
    return db.prepare(`
        SELECT *
        FROM punishment_reviews
        WHERE channel_id = ?
    `).get(channelId);
}

function getActiveReview(userId, guildId, punishmentId) {
    return db.prepare(`
        SELECT *
        FROM punishment_reviews
        WHERE user_id = ?
          AND guild_id = ?
          AND punishment_id = ?
          AND status IN ('pending', 'in_review', 'waiting_player')
    `).get(userId, guildId, punishmentId);
}

function setChannel(reviewId, channelId) {
    return db.prepare(`
        UPDATE punishment_reviews
        SET channel_id = ?,
            updated_at = ?
        WHERE id = ?
    `).run(channelId, Date.now(), reviewId);
}

function claimReview(reviewId, staffId) {
    return db.prepare(`
        UPDATE punishment_reviews
        SET staff_id = ?,
            status = 'in_review',
            updated_at = ?
        WHERE id = ?
          AND status = 'pending'
          AND staff_id IS NULL
    `).run(staffId, Date.now(), reviewId);
}

function setStatus(reviewId, status) {
    const allowedStatuses = [
        'pending',
        'in_review',
        'waiting_player',
        'approved',
        'denied'
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error('Status de revisão inválido.');
    }

    const closed = ['approved', 'denied'].includes(status);
    const now = Date.now();

    return db.prepare(`
        UPDATE punishment_reviews
        SET status = ?,
            updated_at = ?,
            closed_at = ?
        WHERE id = ?
    `).run(
        status,
        now,
        closed ? now : null,
        reviewId
    );
}

function finalizeReview(reviewId, staffId, status, decisionReason) {
    if (!['approved', 'denied'].includes(status)) {
        throw new Error('Decisão final inválida.');
    }

    const now = Date.now();

    return db.prepare(`
        UPDATE punishment_reviews
        SET status = ?,
            staff_id = ?,
            decision_reason = ?,
            updated_at = ?,
            closed_at = ?
        WHERE id = ?
          AND status IN ('pending', 'in_review', 'waiting_player')
    `).run(
        status,
        staffId,
        decisionReason,
        now,
        now,
        reviewId
    );
}

function getReviewsByStatus(status) {
    return db.prepare(`
        SELECT *
        FROM punishment_reviews
        WHERE status = ?
        ORDER BY created_at DESC
    `).all(status);
}

function deleteReview(reviewId) {
    return db.prepare(`
        DELETE FROM punishment_reviews
        WHERE id = ?
    `).run(reviewId);
}

module.exports = {
    createReview,
    getReview,
    getReviewByChannel,
    getActiveReview,
    setChannel,
    claimReview,
    setStatus,
    finalizeReview,
    getReviewsByStatus,
    deleteReview
};
