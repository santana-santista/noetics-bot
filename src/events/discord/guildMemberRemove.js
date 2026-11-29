
const { Events } = require('discord.js');
const staffManager = require('../../systems/staffLogs/staffManager');

module.exports = {
    name: Events.GuildMemberRemove,
    once: false,

    async execute(client, member) {
        try {
            if (!staffManager.isStaff(member)) {
                return;
            }

            const roleNames = staffManager.getRoleNames(
                member.guild,
                staffManager.getStaffRoles(member)
            );

            await staffManager.sendStaffLog(member.guild, {
                member,
                action: 'SAÍDA DO SERVIDOR',
                description: 'O integrante da equipe saiu do servidor Discord.',
                roleName: roleNames.join(', ')
            });

        } catch (error) {
            console.error(
                '[STAFF LOGS] Erro ao monitorar saída de membro:',
                error
            );
        }
    }
};
