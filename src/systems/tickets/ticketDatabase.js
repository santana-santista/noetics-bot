
const Database = require('better-sqlite3');
const path = require('node:path');
const fs = require('node:fs');

// ==========================================
// LOCALIZAÇÃO DO BANCO DE DADOS
// ==========================================

const databasePath = path.join(
    __dirname,
    '../../../database/noetics.sqlite'
);

fs.mkdirSync(path.dirname(databasePath), {
    recursive: true
});

// ==========================================
// CONEXÃO SQLITE
// ==========================================

const db = new Database(databasePath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ==========================================
// CRIAÇÃO DAS TABELAS
// ==========================================

db.exec(`
    CREATE TABLE IF NOT EXISTS tickets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        channel_id TEXT,
        minecraft_nick TEXT NOT NULL,
        subject TEXT NOT NULL,
        staff_id TEXT,
        status TEXT NOT NULL DEFAULT 'open'
            CHECK(status IN ('open', 'claimed', 'closed')),
        created_at TEXT NOT NULL,
        claimed_at TEXT,
        closed_at TEXT
    );

    CREATE UNIQUE INDEX IF NOT EXISTS
        unique_active_user_ticket
    ON tickets(user_id, guild_id)
    WHERE status IN ('open', 'claimed');

    CREATE TABLE IF NOT EXISTS ticket_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id INTEGER NOT NULL,
        sender_id TEXT NOT NULL,
        sender_type TEXT NOT NULL
            CHECK(sender_type IN ('user', 'staff')),
        message TEXT NOT NULL,
        created_at TEXT NOT NULL,

        FOREIGN KEY(ticket_id)
            REFERENCES tickets(id)
    );

    CREATE TABLE IF NOT EXISTS ticket_ratings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id INTEGER NOT NULL UNIQUE,
        user_id TEXT NOT NULL,
        staff_id TEXT NOT NULL,
        rating INTEGER NOT NULL
            CHECK(rating BETWEEN 1 AND 5),
        comment TEXT,
        created_at TEXT NOT NULL,

        FOREIGN KEY(ticket_id)
            REFERENCES tickets(id)
    );
`);

// ==========================================
// OPERAÇÕES DO BANCO DE DADOS
// ==========================================

const statements = {

    create: db.prepare(`
        INSERT INTO tickets (
            user_id,
            guild_id,
            minecraft_nick,
            subject,
            created_at
        )
        VALUES (?, ?, ?, ?, ?)
    `),

    findActive: db.prepare(`
        SELECT *
        FROM tickets
        WHERE user_id = ?
        AND guild_id = ?
        AND status IN ('open', 'claimed')
        ORDER BY created_at DESC
        LIMIT 1
    `),

    findActiveByUser: db.prepare(`
        SELECT *
        FROM tickets
        WHERE user_id = ?
        AND status IN ('open', 'claimed')
        ORDER BY created_at DESC
        LIMIT 1
    `),

    findById: db.prepare(`
        SELECT *
        FROM tickets
        WHERE id = ?
    `),

    findByChannel: db.prepare(`
        SELECT *
        FROM tickets
        WHERE channel_id = ?
        LIMIT 1
    `),

    setChannel: db.prepare(`
        UPDATE tickets
        SET channel_id = ?
        WHERE id = ?
    `),

    claim: db.prepare(`
        UPDATE tickets
        SET staff_id = ?,
            status = 'claimed',
            claimed_at = ?
        WHERE id = ?
        AND status = 'open'
    `),

    close: db.prepare(`
        UPDATE tickets
        SET status = 'closed',
            closed_at = ?
        WHERE id = ?
        AND status IN ('open', 'claimed')
    `),

    saveMessage: db.prepare(`
        INSERT INTO ticket_messages (
            ticket_id,
            sender_id,
            sender_type,
            message,
            created_at
        )
        VALUES (?, ?, ?, ?, ?)
    `),

    saveRating: db.prepare(`
        INSERT INTO ticket_ratings (
            ticket_id,
            user_id,
            staff_id,
            rating,
            comment,
            created_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `),

    // ======================================
    // ESTATÍSTICAS INDIVIDUAIS
    // ======================================

    staffStatistics: db.prepare(`
        SELECT
            COUNT(r.id) AS total_evaluated,

            SUM(CASE
                WHEN r.rating >= 4 THEN 1
                ELSE 0
            END) AS successes,

            SUM(CASE
                WHEN r.rating <= 2 THEN 1
                ELSE 0
            END) AS dissatisfied,

            SUM(CASE
                WHEN r.rating = 3 THEN 1
                ELSE 0
            END) AS neutral,

            COALESCE(AVG(r.rating), 0) AS average_rating,

            COUNT(DISTINCT t.id) AS total_closed,

            COALESCE(AVG(
                CASE
                    WHEN t.claimed_at IS NOT NULL
                    AND t.closed_at IS NOT NULL
                    THEN
                        (julianday(t.closed_at) - julianday(t.claimed_at)) * 86400
                END
            ), 0) AS average_service_seconds

        FROM tickets t

        LEFT JOIN ticket_ratings r
            ON r.ticket_id = t.id
            AND r.staff_id = t.staff_id

        WHERE t.staff_id = ?
        AND t.status = 'closed'
        AND (
            ? IS NULL
            OR r.created_at >= ?
        )
    `),

    // ======================================
    // ESTATÍSTICAS GERAIS
    // ======================================

    generalStatistics: db.prepare(`
        SELECT
            COUNT(r.id) AS total_evaluated,

            SUM(CASE
                WHEN r.rating >= 4 THEN 1
                ELSE 0
            END) AS successes,

            SUM(CASE
                WHEN r.rating <= 2 THEN 1
                ELSE 0
            END) AS dissatisfied,

            SUM(CASE
                WHEN r.rating = 3 THEN 1
                ELSE 0
            END) AS neutral,

            COALESCE(AVG(r.rating), 0) AS average_rating,

            COUNT(DISTINCT t.id) AS total_closed

        FROM tickets t

        LEFT JOIN ticket_ratings r
            ON r.ticket_id = t.id
            AND r.staff_id = t.staff_id

        WHERE t.status = 'closed'
        AND (
            ? IS NULL
            OR r.created_at >= ?
        )
    `),

    // ======================================
    // RANKING DA EQUIPE
    // ======================================

    staffRanking: db.prepare(`
        SELECT
            r.staff_id,

            COUNT(r.id) AS total_evaluated,

            SUM(CASE
                WHEN r.rating >= 4 THEN 1
                ELSE 0
            END) AS successes,

            COALESCE(AVG(r.rating), 0) AS average_rating,

            ROUND(
                100.0 * SUM(CASE
                    WHEN r.rating >= 4 THEN 1
                    ELSE 0
                END) / NULLIF(COUNT(r.id), 0),
                2
            ) AS success_rate

        FROM ticket_ratings r

        INNER JOIN tickets t
            ON t.id = r.ticket_id
            AND t.staff_id = r.staff_id

        WHERE t.status = 'closed'
        AND (
            ? IS NULL
            OR r.created_at >= ?
        )

        GROUP BY r.staff_id

        ORDER BY
            success_rate DESC,
            average_rating DESC,
            total_evaluated DESC
    `),

    // ======================================
    // RANKING MENSAL COM PONTUAÇÃO
    // ======================================

    monthlyStaffRanking: db.prepare(`
        SELECT
            r.staff_id,

            COUNT(r.id) AS total_evaluated,

            SUM(CASE
                WHEN r.rating >= 4 THEN 1
                ELSE 0
            END) AS successes,

            SUM(CASE
                WHEN r.rating <= 2 THEN 1
                ELSE 0
            END) AS dissatisfied,

            SUM(CASE
                WHEN r.rating = 3 THEN 1
                ELSE 0
            END) AS neutral,

            COALESCE(AVG(r.rating), 0) AS average_rating,

            ROUND(
                100.0 * SUM(CASE
                    WHEN r.rating >= 4 THEN 1
                    ELSE 0
                END) / COUNT(r.id),
                2
            ) AS success_rate

        FROM ticket_ratings r

        INNER JOIN tickets t
            ON t.id = r.ticket_id
            AND t.staff_id = r.staff_id

        WHERE t.status = 'closed'
        AND r.created_at >= ?
        AND r.created_at < ?

        GROUP BY r.staff_id

        HAVING COUNT(r.id) > 0

        ORDER BY
            (
                (AVG(r.rating) / 5.0 * 50.0) +
                (
                    SUM(CASE
                        WHEN r.rating >= 4 THEN 1
                        ELSE 0
                    END) * 1.0 / COUNT(r.id) * 30.0
                ) +
                (
                    MIN(COUNT(r.id), 20) * 1.0 / 20.0 * 20.0
                )
            ) DESC,

            AVG(r.rating) DESC,
            COUNT(r.id) DESC

        LIMIT ?
    `),

    // ======================================
    // HISTÓRICO DE AVALIAÇÕES
    // ======================================

    staffHistory: db.prepare(`
        SELECT
            t.id AS ticket_id,
            t.user_id,
            t.minecraft_nick,
            t.subject,
            t.closed_at,

            r.rating,
            r.comment,
            r.created_at AS rated_at

        FROM ticket_ratings r

        INNER JOIN tickets t
            ON t.id = r.ticket_id
            AND t.staff_id = r.staff_id

        WHERE r.staff_id = ?
        AND t.status = 'closed'
        AND (
            ? IS NULL
            OR r.created_at >= ?
        )

        ORDER BY r.created_at DESC
        LIMIT ?
    `),

    // ======================================
    // TOTAL DE ATENDIMENTOS POR STAFF
    // ======================================

    staffClosedTickets: db.prepare(`
        SELECT COUNT(*) AS total
        FROM tickets
        WHERE staff_id = ?
        AND status = 'closed'
        AND (
            ? IS NULL
            OR closed_at >= ?
        )
    `)
};

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

function getPeriodDate(days = null) {
    if (days === null || days === undefined || days === 'all') {
        return null;
    }

    const parsedDays = Number(days);

    if (
        !Number.isInteger(parsedDays) ||
        parsedDays <= 0
    ) {
        throw new Error('Período de estatísticas inválido.');
    }

    const date = new Date();
    date.setDate(date.getDate() - parsedDays);

    return date.toISOString();
}

function normalizeStatistics(data) {
    const total = Number(data.total_evaluated || 0);
    const successes = Number(data.successes || 0);
    const dissatisfied = Number(data.dissatisfied || 0);
    const neutral = Number(data.neutral || 0);

    return {
        totalEvaluated: total,
        successes,
        dissatisfied,
        neutral,

        averageRating: Number(
            Number(data.average_rating || 0).toFixed(2)
        ),

        successRate: total > 0
            ? Number(((successes / total) * 100).toFixed(2))
            : 0,

        dissatisfactionRate: total > 0
            ? Number(((dissatisfied / total) * 100).toFixed(2))
            : 0,

        totalClosed: Number(data.total_closed || 0),

        averageServiceSeconds: Math.round(
            Number(data.average_service_seconds || 0)
        )
    };
}

// ==========================================
// FUNÇÕES PÚBLICAS
// ==========================================

const ticketDatabase = {

    createTicket(userId, guildId, nick, subject) {
        const activeTicket = statements.findActive.get(
            userId,
            guildId
        );

        if (activeTicket) return null;

        const result = statements.create.run(
            userId,
            guildId,
            nick,
            subject,
            new Date().toISOString()
        );

        return statements.findById.get(
            result.lastInsertRowid
        );
    },

    getActiveTicket(userId, guildId) {
        return statements.findActive.get(userId, guildId);
    },

    getActiveTicketByUser(userId) {
        return statements.findActiveByUser.get(userId);
    },

    getTicket(ticketId) {
        return statements.findById.get(ticketId);
    },

    getTicketByChannel(channelId) {
        return statements.findByChannel.get(channelId);
    },

    setChannel(ticketId, channelId) {
        return statements.setChannel.run(channelId, ticketId);
    },

    claimTicket(ticketId, staffId) {
        return statements.claim.run(
            staffId,
            new Date().toISOString(),
            ticketId
        ).changes > 0;
    },

    closeTicket(ticketId) {
        return statements.close.run(
            new Date().toISOString(),
            ticketId
        ).changes > 0;
    },

    saveMessage(ticketId, senderId, senderType, message) {
        return statements.saveMessage.run(
            ticketId,
            senderId,
            senderType,
            message,
            new Date().toISOString()
        );
    },

    saveRating(ticketId, userId, staffId, rating, comment = null) {
        if (
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5
        ) {
            throw new Error('Avaliação deve ser entre 1 e 5.');
        }

        return statements.saveRating.run(
            ticketId,
            userId,
            staffId,
            rating,
            comment,
            new Date().toISOString()
        );
    },

    // ======================================
    // PAINEL DE DESEMPENHO
    // ======================================

    getStaffStatistics(staffId, days = null) {
        const date = getPeriodDate(days);

        const data = statements.staffStatistics.get(
            staffId,
            date,
            date
        );

        const closed = statements.staffClosedTickets.get(
            staffId,
            date,
            date
        );

        return {
            ...normalizeStatistics(data),
            totalClosed: Number(closed.total || 0)
        };
    },

    getGeneralStatistics(days = null) {
        const date = getPeriodDate(days);

        const data = statements.generalStatistics.get(
            date,
            date
        );

        return normalizeStatistics(data);
    },

    getStaffRanking(days = null) {
        const date = getPeriodDate(days);

        return statements.staffRanking.all(
            date,
            date
        ).map((staff, index) => ({
            position: index + 1,
            staffId: staff.staff_id,
            totalEvaluated: Number(staff.total_evaluated || 0),
            successes: Number(staff.successes || 0),
            averageRating: Number(
                Number(staff.average_rating || 0).toFixed(2)
            ),
            successRate: Number(staff.success_rate || 0)
        }));
    },

    // ======================================
    // RANKING MENSAL TOP 5
    // ======================================

    getMonthlyStaffRanking(year, month, limit = 5) {
        const parsedYear = Number(year);
        const parsedMonth = Number(month);
        const parsedLimit = Number(limit);

        if (
            !Number.isInteger(parsedYear) ||
            parsedYear < 2020 ||
            parsedYear > 9999
        ) {
            throw new Error('Ano inválido para o ranking mensal.');
        }

        if (
            !Number.isInteger(parsedMonth) ||
            parsedMonth < 1 ||
            parsedMonth > 12
        ) {
            throw new Error('Mês inválido para o ranking mensal.');
        }

        if (
            !Number.isInteger(parsedLimit) ||
            parsedLimit < 1 ||
            parsedLimit > 100
        ) {
            throw new Error('Limite do ranking inválido.');
        }

        // O mês é calculado no horário de São Paulo.
        const monthString = String(parsedMonth).padStart(2, '0');

        const startDate = new Date(
            `${parsedYear}-${monthString}-01T00:00:00-03:00`
        );

        const endDate = new Date(
            parsedMonth === 12
                ? `${parsedYear + 1}-01-01T00:00:00-03:00`
                : `${parsedYear}-${String(parsedMonth + 1).padStart(2, '0')}-01T00:00:00-03:00`
        );

        const start = startDate.toISOString();
        const end = endDate.toISOString();

        return statements.monthlyStaffRanking.all(
            start,
            end,
            parsedLimit
        ).map((staff, index) => {
            const totalEvaluated = Number(staff.total_evaluated || 0);
            const successes = Number(staff.successes || 0);
            const averageRating = Number(staff.average_rating || 0);
            const successRate = Number(staff.success_rate || 0);

            const ratingPoints = (averageRating / 5) * 50;
            const successPoints = (successRate / 100) * 30;
            const volumePoints = (
                Math.min(totalEvaluated, 20) / 20
            ) * 20;

            const totalPoints = Number(
                (
                    ratingPoints +
                    successPoints +
                    volumePoints
                ).toFixed(2)
            );

            return {
                position: index + 1,
                staffId: staff.staff_id,
                totalEvaluated,
                successes,
                dissatisfied: Number(staff.dissatisfied || 0),
                neutral: Number(staff.neutral || 0),
                averageRating: Number(averageRating.toFixed(2)),
                successRate,
                ratingPoints: Number(ratingPoints.toFixed(2)),
                successPoints: Number(successPoints.toFixed(2)),
                volumePoints: Number(volumePoints.toFixed(2)),
                totalPoints
            };
        });
    },

    // ======================================
    // HISTÓRICO INDIVIDUAL
    // ======================================

    getStaffHistory(staffId, days = null, limit = 10) {
        const date = getPeriodDate(days);
        const parsedLimit = Number(limit);

        if (
            !Number.isInteger(parsedLimit) ||
            parsedLimit <= 0
        ) {
            throw new Error('Limite de histórico inválido.');
        }

        return statements.staffHistory.all(
            staffId,
            date,
            date,
            Math.min(parsedLimit, 100)
        );
    },

    getStaffClosedTickets(staffId, days = null) {
        const date = getPeriodDate(days);

        const result = statements.staffClosedTickets.get(
            staffId,
            date,
            date
        );

        return Number(result.total || 0);
    },

    getDatabase() {
        return db;
    }
};

// ==========================================
// INICIALIZAÇÃO
// ==========================================

console.log('[TICKETS] Banco de dados inicializado.');

module.exports = ticketDatabase;
