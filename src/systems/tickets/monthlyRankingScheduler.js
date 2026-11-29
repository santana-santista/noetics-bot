
const {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    MessageFlags
} = require('discord.js');

const ticketDatabase = require('./ticketDatabase');

const CHANNEL_ID = '1574046947126546432';
const TIME_ZONE = 'America/Sao_Paulo';
const CHECK_INTERVAL = 60 * 1000;
const PUBLICATION_HOUR = 23;
const PUBLICATION_MINUTE = 55;

let schedulerStarted = false;
let checking = false;
let lastEmptyAttempt = null;

const database = ticketDatabase.getDatabase();

// Tabela própria para controlar publicações pendentes e concluídas.
database.exec(`
    CREATE TABLE IF NOT EXISTS monthly_staff_ranking_publications_v2 (
        month_key TEXT PRIMARY KEY,
        channel_id TEXT NOT NULL,
        message_id TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL,
        published_at TEXT
    )
`);

function getSaoPauloDate() {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(new Date());

    const values = {};

    for (const part of parts) {
        if (part.type !== 'literal') {
            values[part.type] = Number(part.value);
        }
    }

    return {
        year: values.year,
        month: values.month,
        day: values.day,
        hour: values.hour,
        minute: values.minute
    };
}

function getPreviousMonth(year, month) {
    if (month === 1) {
        return { year: year - 1, month: 12 };
    }

    return { year, month: month - 1 };
}

function getMonthKey(year, month) {
    return `${year}-${String(month).padStart(2, '0')}`;
}

function formatMonth(year, month) {
    return new Intl.DateTimeFormat('pt-BR', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC'
    }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function getPublication(monthKey) {
    return database.prepare(`
        SELECT *
        FROM monthly_staff_ranking_publications_v2
        WHERE month_key = ?
    `).get(monthKey);
}

function createPendingPublication(year, month) {
    const monthKey = getMonthKey(year, month);

    database.prepare(`
        INSERT OR IGNORE INTO monthly_staff_ranking_publications_v2
            (month_key, channel_id, status, created_at)
        VALUES (?, ?, 'pending', ?)
    `).run(
        monthKey,
        CHANNEL_ID,
        new Date().toISOString()
    );

    return getPublication(monthKey);
}

function markAsPublished(monthKey, messageId) {
    database.prepare(`
        UPDATE monthly_staff_ranking_publications_v2
        SET status = 'sent',
            message_id = ?,
            published_at = ?
        WHERE month_key = ?
    `).run(
        messageId,
        new Date().toISOString(),
        monthKey
    );
}

function getPosition(position) {
    const medals = ['🥇', '🥈', '🥉'];

    return medals[position - 1] || `**${position}º**`;
}

function buildRankingMessage(ranking, year, month, monthKey) {
    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `# 🏆 RANKING MENSAL — NOETICS\n` +
            `### ${formatMonth(year, month).toUpperCase()}\n` +
            `Confira os cinco melhores desempenhos da equipe neste mês!`
        )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder()
    );

    for (const member of ranking) {
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `${getPosition(member.position)} <@${member.staffId}>\n` +
                `**Pontuação:** ${Number(member.totalPoints).toFixed(1)}/100\n` +
                `**Média:** ${Number(member.averageRating).toFixed(2)}/5\n` +
                `**Sucessos:** ${member.successes} de ${member.totalEvaluated}\n` +
                `**Avaliações:** ${member.totalEvaluated}`
            )
        );

        if (member.position !== ranking.length) {
            container.addSeparatorComponents(
                new SeparatorBuilder()
            );
        }
    }

    container.addSeparatorComponents(
        new SeparatorBuilder()
    );

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            '**Como a pontuação é calculada:**\n' +
            '• Média das avaliações: até 50 pontos\n' +
            '• Taxa de sucesso: até 30 pontos\n' +
            '• Volume de avaliações: até 20 pontos\n\n' +
            `-# NOETICS • RANKING AUTOMÁTICO\n` +
            `-# NOETICS-MONTHLY-RANKING:${monthKey}`
        )
    );

    return container;
}

async function findExistingPublication(channel, monthKey) {
    // Procura o identificador nas últimas 100 mensagens do canal.
    const messages = await channel.messages.fetch({ limit: 100 });
    const marker = `NOETICS-MONTHLY-RANKING:${monthKey}`;

    return messages.find(message =>
        message.author.id === channel.client.user.id &&
        message.components?.some(component =>
            JSON.stringify(component).includes(marker)
        )
    );
}

async function publishRanking(client, year, month) {
    const monthKey = getMonthKey(year, month);

    const ranking = ticketDatabase.getMonthlyStaffRanking(
        year,
        month,
        5
    );

    if (!ranking || ranking.length === 0) {
        const attemptKey = `${monthKey}-${getSaoPauloDate().day}`;

        if (lastEmptyAttempt !== attemptKey) {
            console.log(
                `[NOETICS] Ranking de ${monthKey} ainda sem avaliações.`
            );

            lastEmptyAttempt = attemptKey;
        }

        return false;
    }

    const channel = await client.channels.fetch(CHANNEL_ID);

    if (!channel || !channel.isTextBased() || !channel.messages || !channel.send) {
        throw new Error(
            `Canal de comunicados não encontrado ou sem suporte a mensagens: ${CHANNEL_ID}`
        );
    }

    // Registra a publicação antes de enviar a mensagem.
    const publication = createPendingPublication(year, month);

    if (publication.status === 'sent') {
        return false;
    }

    // Se o bot caiu depois do envio, procura a mensagem antes de reenviar.
    const existingMessage = await findExistingPublication(
        channel,
        monthKey
    );

    if (existingMessage) {
        markAsPublished(monthKey, existingMessage.id);

        console.log(
            `[NOETICS] Publicação de ${monthKey} recuperada. Nenhuma mensagem duplicada foi enviada.`
        );

        return true;
    }

    const message = await channel.send({
        components: [
            buildRankingMessage(ranking, year, month, monthKey)
        ],
        flags: MessageFlags.IsComponentsV2
    });

    markAsPublished(monthKey, message.id);

    console.log(
        `[NOETICS] Ranking mensal de ${monthKey} publicado com ${ranking.length} participantes.`
    );

    return true;
}

async function checkRanking(client) {
    if (checking) return;

    checking = true;

    try {
        const now = getSaoPauloDate();

        const lastDay = new Date(
            Date.UTC(now.year, now.month, 0)
        ).getUTCDate();

        const publicationTimeReached =
            now.hour > PUBLICATION_HOUR ||
            (
                now.hour === PUBLICATION_HOUR &&
                now.minute >= PUBLICATION_MINUTE
            );

        let targetMonth = null;

        if (now.day === lastDay && publicationTimeReached) {
            targetMonth = {
                year: now.year,
                month: now.month
            };
        } else {
            // Recupera o mês anterior caso a publicação tenha sido perdida.
            targetMonth = getPreviousMonth(now.year, now.month);
        }

        await publishRanking(
            client,
            targetMonth.year,
            targetMonth.month
        );
    } catch (error) {
        console.error(
            '[NOETICS] Erro ao verificar/publicar ranking mensal:',
            error
        );
    } finally {
        checking = false;
    }
}

function startMonthlyRankingScheduler(client) {
    if (schedulerStarted) return;

    schedulerStarted = true;

    console.log('[NOETICS] Agendador de ranking mensal iniciado.');
    console.log(`[NOETICS] Fuso horário: ${TIME_ZONE}`);
    console.log(
        `[NOETICS] Horário de publicação: ${String(PUBLICATION_HOUR).padStart(2, '0')}:${String(PUBLICATION_MINUTE).padStart(2, '0')}`
    );

    // Verifica imediatamente ao iniciar.
    checkRanking(client);

    // Verifica novamente a cada minuto.
    setInterval(() => {
        checkRanking(client);
    }, CHECK_INTERVAL);
}

module.exports = {
    startMonthlyRankingScheduler
};
