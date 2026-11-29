
const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');

const moderationDatabase = require('../../systems/moderation/moderationDatabase');

const ADMIN_ROLE_ID = '1573888410056134666';
const COORDINATION_ROLE_ID = '1574055515850539038';

// ==========================================
// PERMISSÕES
// ==========================================

function hasPermission(member) {
    return (
        member.roles.cache.has(ADMIN_ROLE_ID) ||
        member.roles.cache.has(COORDINATION_ROLE_ID)
    );
}

// ==========================================
// RESPOSTA COMPONENTS V2
// ==========================================

async function respond(interaction, title, content) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `# NOETICS — ${title}\n\n${content}`
            )
        );

    return interaction.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2 |
            MessageFlags.Ephemeral
    });
}

// ==========================================
// COMANDO SLASH
// ==========================================

const data = new SlashCommandBuilder()
    .setName('moderacao-palavras')
    .setDescription('Gerencia as palavras bloqueadas da moderação.')

    .addSubcommand(subcommand =>
        subcommand
            .setName('adicionar')
            .setDescription('Adiciona uma palavra ao filtro.')
            .addStringOption(option =>
                option
                    .setName('palavra')
                    .setDescription('Palavra que será bloqueada.')
                    .setRequired(true)
                    .setMaxLength(100)
            )
            .addStringOption(option =>
                option
                    .setName('categoria')
                    .setDescription('Categoria da palavra.')
                    .setRequired(false)
                    .addChoices(
                        { name: 'Ofensa', value: 'ofensa' },
                        { name: 'Discriminação', value: 'discriminacao' },
                        { name: 'Assédio', value: 'assedio' },
                        { name: 'Ameaça', value: 'ameaca' },
                        { name: 'Geral', value: 'general' }
                    )
            )
    )

    .addSubcommand(subcommand =>
        subcommand
            .setName('remover')
            .setDescription('Remove uma palavra do filtro.')
            .addIntegerOption(option =>
                option
                    .setName('id')
                    .setDescription('ID da palavra exibido na listagem.')
                    .setRequired(true)
                    .setMinValue(1)
            )
    )

    .addSubcommand(subcommand =>
        subcommand
            .setName('listar')
            .setDescription('Lista as palavras cadastradas.')
    );

// ==========================================
// EXECUÇÃO
// ==========================================

async function execute(interaction) {
    if (!interaction.inGuild()) {
        return respond(
            interaction,
            'ACESSO NEGADO',
            'Este comando só pode ser utilizado dentro de um servidor.'
        );
    }

    if (!hasPermission(interaction.member)) {
        return respond(
            interaction,
            'ACESSO NEGADO',
            'Você não possui permissão para gerenciar as palavras bloqueadas.'
        );
    }

    const subcommand = interaction.options.getSubcommand();

    // ======================================
    // ADICIONAR PALAVRA
    // ======================================

    if (subcommand === 'adicionar') {
        const word = interaction.options
            .getString('palavra')
            .trim()
            .toLowerCase();

        const category = interaction.options
            .getString('categoria') || 'general';

        if (!word || /\s/.test(word)) {
            return respond(
                interaction,
                'PALAVRA INVÁLIDA',
                'Cadastre apenas uma palavra ou expressão sem espaços.'
            );
        }

        try {
            moderationDatabase.addWord(word, category);

            return respond(
                interaction,
                'PALAVRA ADICIONADA',
                `**Palavra:** \`${word}\`\n` +
                `**Categoria:** ${category}\n\n` +
                'A palavra foi cadastrada com sucesso.'
            );

        } catch (error) {
            if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                return respond(
                    interaction,
                    'PALAVRA JÁ CADASTRADA',
                    `A palavra \`${word}\` já existe no banco de dados.`
                );
            }

            throw error;
        }
    }

    // ======================================
    // REMOVER PALAVRA
    // ======================================

    if (subcommand === 'remover') {
        const id = interaction.options.getInteger('id');

        const result = moderationDatabase.removeWord(id);

        if (result.changes === 0) {
            return respond(
                interaction,
                'PALAVRA NÃO ENCONTRADA',
                `Não existe uma palavra cadastrada com o ID \`${id}\`.`
            );
        }

        return respond(
            interaction,
            'PALAVRA REMOVIDA',
            `A palavra de ID \`${id}\` foi removida do filtro.`
        );
    }

    // ======================================
    // LISTAR PALAVRAS
    // ======================================

    if (subcommand === 'listar') {
        const words = moderationDatabase.getWords();

        if (words.length === 0) {
            return respond(
                interaction,
                'PALAVRAS CADASTRADAS',
                'Nenhuma palavra foi cadastrada ainda.'
            );
        }

        const displayedWords = words.slice(0, 40);

        const list = displayedWords.map(word => {
            const status = word.enabled ? 'Ativada' : 'Desativada';

            return (
                `**ID:** \`${word.id}\` | ` +
                `**Palavra:** \`${word.word}\` | ` +
                `**Categoria:** ${word.category} | ` +
                `**Status:** ${status}`
            );
        }).join('\n');

        const remaining = words.length - displayedWords.length;

        return respond(
            interaction,
            'PALAVRAS CADASTRADAS',
            `${list}\n\n` +
            `**Total:** ${words.length}` +
            (remaining > 0
                ? `\nMais ${remaining} palavras não exibidas.`
                : '')
        );
    }
}

module.exports = {
    data,
    execute
};
