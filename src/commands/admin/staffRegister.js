
const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');

const staffDatabase = require('../../systems/staffLogs/staffDatabase');
const staffManager = require('../../systems/staffLogs/staffManager');
const staffHead = require('../../systems/staffLogs/staffHead');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('staff')
        .setDescription('Gerenciamento da equipe NOETICS')
        .addSubcommand(subcommand =>
            subcommand
                .setName('registrar')
                .setDescription('Registrar o nickname Minecraft de um membro da equipe')
                .addUserOption(option =>
                    option
                        .setName('membro')
                        .setDescription('Membro da equipe')
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option
                        .setName('nickname')
                        .setDescription('Nickname do Minecraft')
                        .setRequired(true)
                        .setMinLength(1)
                        .setMaxLength(16)
                )
        ),

    async execute(interaction) {
        // Reconhecer imediatamente a interação
        try {
            await interaction.deferReply({
                flags: MessageFlags.Ephemeral |
                    MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error(
                '[NOETICS] Não foi possível reconhecer o comando /staff:',
                error
            );
            return;
        }

        const respond = async (message) => {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(message)
                );

            return interaction.editReply({
                components: [container],
                flags: MessageFlags.Ephemeral |
                    MessageFlags.IsComponentsV2
            });
        };

        try {
            // Verificar servidor
            if (!interaction.inGuild()) {
                return respond(
                    '# NOETICS — ERRO\nEste comando só pode ser utilizado em um servidor.'
                );
            }

            // Verificar autorização
            const hasStaffRole = staffManager.STAFF_ROLE_IDS.some(
                roleId => interaction.member.roles.cache.has(roleId)
            );

            if (!hasStaffRole) {
                return respond(
                    '# NOETICS — ACESSO NEGADO\nVocê não possui autorização para utilizar este comando.'
                );
            }

            // Verificar subcomando
            const subcommand = interaction.options.getSubcommand();

            if (subcommand !== 'registrar') {
                return respond(
                    '# NOETICS — ERRO\nSubcomando inválido.'
                );
            }

            // Obter informações
            const user = interaction.options.getUser('membro');
            const nickname = interaction.options.getString('nickname').trim();

            // Buscar membro
            const member = await interaction.guild.members.fetch(user.id)
                .catch(() => null);

            if (!member) {
                return respond(
                    '# NOETICS — ERRO\nNão foi possível encontrar esse membro no servidor.'
                );
            }

            // Verificar se pertence à equipe
            if (!staffManager.isStaff(member)) {
                return respond(
                    '# NOETICS — ERRO\nO membro selecionado não possui nenhum cargo da equipe.'
                );
            }

            // Consultar API da Mojang
            let player;

            try {
                player = await staffHead.getPlayerHead(nickname);
            } catch (error) {
                console.error(
                    '[STAFF] Erro ao consultar jogador Minecraft:',
                    error.message
                );

                return respond(
                    '# NOETICS — JOGADOR NÃO ENCONTRADO\nNão foi possível localizar esse nickname na API da Mojang. Confira se ele está correto.'
                );
            }

            // Registrar no banco de dados
            staffDatabase.register(
                member.id,
                player.nickname,
                interaction.user.id
            );

            staffDatabase.updateUUID(
                member.id,
                player.uuid
            );

            // Confirmar registro
            return respond(
                '# NOETICS — REGISTRO CONCLUÍDO\n' +
                'A associação Minecraft foi salva com sucesso.\n\n' +
                `**Membro:** <@${member.id}>\n` +
                `**Nickname:** \`${player.nickname}\`\n` +
                `**UUID:** \`${player.uuid}\`\n\n` +
                'A cabeça do jogador será utilizada nos próximos registros da equipe.'
            );

        } catch (error) {
            console.error(
                '[NOETICS] Erro no comando staff:',
                error
            );

            return respond(
                '# NOETICS — ERRO\nOcorreu um erro ao registrar o membro.'
            ).catch(() => {});
        }
    }
};
