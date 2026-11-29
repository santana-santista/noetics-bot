
const {
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');

const ticketDatabase = require('./ticketDatabase');

const TEAM_ROLE_ID = '1574055430055796837';

// ==========================================
// CRIAR MENSAGEM COMPONENTS V2
// ==========================================

function createMessageContainer({
    title,
    author,
    content,
    attachments,
    ticketId
}) {
    const lines = [
        `# ${title}`,
        '',
        `**Ticket:** #${ticketId}`,
        `**Remetente:** ${author}`,
        '',
        content || '*Mensagem sem texto.*'
    ];

    if (attachments.length > 0) {
        lines.push('', '**Anexos:**');

        for (const attachment of attachments) {
            lines.push(
                `[${attachment.name || 'Arquivo'}](${attachment.url})`
            );
        }
    }

    lines.push(
        '',
        `-# ${new Date().toLocaleString('pt-BR')}`
    );

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                lines.join('\n').slice(0, 4000)
            )
        );
}

// ==========================================
// EXTRAIR CONTEÚDO E ANEXOS
// ==========================================

function getMessageData(message) {
    const attachments = [...message.attachments.values()].map(file => ({
        name: file.name,
        url: file.url
    }));

    const content = message.content?.trim() || '';

    const savedContent = [
        content,
        ...attachments.map(file => `[${file.name}] ${file.url}`)
    ].filter(Boolean).join('\n');

    return {
        content,
        attachments,
        savedContent: savedContent || '[Mensagem sem conteúdo]'
    };
}

// ==========================================
// MENSAGEM RECEBIDA NA DM DO JOGADOR
// ==========================================

async function handlePlayerMessage(message) {
    const ticket = ticketDatabase.getActiveTicketByUser(
        message.author.id
    );

    if (!ticket) {
        return;
    }

    if (ticket.status !== 'claimed') {
        return;
    }

    if (!ticket.channel_id) {
        console.error(
            `[TICKETS] Ticket #${ticket.id} não possui canal associado.`
        );
        return;
    }

    const guild = await message.client.guilds.fetch(ticket.guild_id)
        .catch(() => null);

    if (!guild) {
        console.error(
            `[TICKETS] Servidor do ticket #${ticket.id} não encontrado.`
        );
        return;
    }

    const channel = await guild.channels.fetch(ticket.channel_id)
        .catch(() => null);

    if (!channel || !channel.isTextBased()) {
        console.error(
            `[TICKETS] Canal do ticket #${ticket.id} não encontrado.`
        );
        return;
    }

    const data = getMessageData(message);

    const container = createMessageContainer({
        title: 'NOETICS — MENSAGEM DO JOGADOR',
        author: message.author.username,
        content: data.content,
        attachments: data.attachments,
        ticketId: ticket.id
    });

    await channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
    });

    ticketDatabase.saveMessage(
        ticket.id,
        message.author.id,
        'user',
        data.savedContent
    );

    console.log(
        `[TICKETS] Mensagem do jogador encaminhada no ticket #${ticket.id}.`
    );
}

// ==========================================
// MENSAGEM RECEBIDA NO CANAL DO TICKET
// ==========================================

async function handleStaffMessage(message) {
    const ticket = ticketDatabase.getTicketByChannel(
        message.channel.id
    );

    if (!ticket || ticket.status !== 'claimed') {
        return;
    }

    // Apenas o responsável pelo atendimento pode responder.
    if (ticket.staff_id !== message.author.id) {
        return;
    }

    const member = await message.guild.members.fetch(
        message.author.id
    ).catch(() => null);

    if (!member || !member.roles.cache.has(TEAM_ROLE_ID)) {
        return;
    }

    const user = await message.client.users.fetch(ticket.user_id)
        .catch(() => null);

    if (!user) {
        console.error(
            `[TICKETS] Usuário do ticket #${ticket.id} não encontrado.`
        );
        return;
    }

    const data = getMessageData(message);

    const container = createMessageContainer({
        title: 'NOETICS — RESPOSTA DA EQUIPE',
        author: message.author.username,
        content: data.content,
        attachments: data.attachments,
        ticketId: ticket.id
    });

    await user.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
    });

    ticketDatabase.saveMessage(
        ticket.id,
        message.author.id,
        'staff',
        data.savedContent
    );

    console.log(
        `[TICKETS] Resposta da equipe encaminhada ao jogador do ticket #${ticket.id}.`
    );
}

// ==========================================
// GERENCIADOR PRINCIPAL
// ==========================================

async function handleTicketMessage(message) {
    if (!message || message.author.bot || message.webhookId) {
        return;
    }

    // Mensagens privadas recebidas do jogador
    if (!message.guild) {
        return handlePlayerMessage(message);
    }

    // Mensagens enviadas no canal privado do ticket
    return handleStaffMessage(message);
}

// ==========================================
// EXPORTAÇÕES
// ==========================================

module.exports = {
    handleTicketMessage
};
