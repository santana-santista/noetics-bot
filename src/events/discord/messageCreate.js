
const { Events } = require('discord.js');

const {
    handleTicketMessage
} = require('../../systems/tickets/ticketMessages');

const moderationAnalyzer = require('../../systems/moderation/moderationAnalyzer');
const moderationDatabase = require('../../systems/moderation/moderationDatabase');
const moderationLogger = require('../../systems/moderation/moderationLogger');

// ==========================================
// EVENTO MESSAGE CREATE
// ==========================================

module.exports = {
    name: Events.MessageCreate,
    once: false,

    async execute(client, message) {
        try {
            // Ignora bots e webhooks
            if (message.author.bot || message.webhookId) {
                return;
            }

            // ======================================
            // SISTEMA DE TICKETS
            // ======================================

            await handleTicketMessage(message);

            // ======================================
            // MODERAÇÃO INTELIGENTE
            // ======================================

            if (!message.guild) {
                return;
            }

            const analysis = moderationAnalyzer.analyzeMessage(
                message
            );

            if (!analysis.detected) {
                return;
            }

            // ======================================
            // REGISTRO DAS INFRAÇÕES E LOGS
            // ======================================

            for (const detection of analysis.results) {
                try {
                    moderationDatabase.addInfraction({
                        guild_id: message.guild.id,
                        user_id: message.author.id,
                        moderator_id: client.user.id,
                        infraction_type: detection.type,
                        reason: detection.reason,
                        message_content: message.content || '[Mensagem sem texto]',
                        punishment: 'none',
                        duration: null
                    });

                    await moderationLogger.logDetection(
                        client,
                        message,
                        detection
                    );

                } catch (error) {
                    console.error(
                        '[NOETICS MODERATION] Erro ao registrar detecção:',
                        error
                    );
                }
            }

            console.log(
                `[NOETICS MODERATION] ${analysis.totalDetections} detecção(ões) para ${message.author.tag} (${message.author.id})`
            );

        } catch (error) {
            console.error(
                '[NOETICS] Erro ao processar mensagem:',
                error
            );
        }
    }
};
